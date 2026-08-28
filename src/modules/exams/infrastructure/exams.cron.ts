import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { LessThanOrEqual, Repository } from 'typeorm';
import { StudentExamAttempt } from '../entities/student-exam-attempt.entity.js';
import { ExamClass } from '../entities/exam-class.entity.js';
import { ExamStatus } from '../entities/exam.enums.js';
import { ExamsUseCases } from '../application/exams.use-cases.js';
import {
  ClassMember,
  MemberStatus,
} from '../../classes/entities/class-member.entity.js';

@Injectable()
export class ExamsCronService {
  private readonly logger = new Logger(ExamsCronService.name);

  constructor(
    @InjectRepository(StudentExamAttempt)
    private examAttemptRepository: Repository<StudentExamAttempt>,
    @InjectRepository(ExamClass)
    private examClassRepository: Repository<ExamClass>,
    @InjectRepository(ClassMember)
    private classMemberRepository: Repository<ClassMember>,
    private examsUseCases: ExamsUseCases,
  ) {}

  @Cron(CronExpression.EVERY_MINUTE)
  async handleAutoSubmit() {
    this.logger.debug('Running auto-submit job for exams...');

    const now = new Date();

    // 1. Lấy các bài thi (ExamClass) đã hết hạn (endTime <= NOW) và chưa được xử lý chốt sổ
    const expiredExamClasses = await this.examClassRepository.find({
      where: { endTime: LessThanOrEqual(now), isDeadlineProcessed: false },
      relations: { exam: true, class: true },
    });

    for (const examClass of expiredExamClasses) {
      if (examClass.exam.status !== ExamStatus.PUBLISHED) continue;

      // Lấy tất cả học sinh trong lớp
      const students = await this.classMemberRepository.find({
        where: {
          classInfo: { id: examClass.class.id },
          status: MemberStatus.APPROVED,
        },
        relations: { student: true },
      });

      for (const studentMember of students) {
        const studentId = studentMember.student.id;

        let attempt = await this.examAttemptRepository.findOne({
          where: {
            student: { id: studentId },
            examClass: { id: examClass.id },
          },
        });

        if (!attempt) {
          // Học sinh chưa từng vào thi -> Tạo attempt rỗng và submit
          attempt = this.examAttemptRepository.create({
            student: { id: studentId },
            examClass: { id: examClass.id },
            startTime: examClass.endTime, // hoặc lúc nào cũng được
            isSubmitted: false,
            autoSavedAnswers: {},
          });
          await this.examAttemptRepository.save(attempt);
        }

        if (!attempt.isSubmitted) {
          this.logger.log(
            `Auto submitting for student ${studentId} on examClass ${examClass.id} due to deadline.`,
          );
          await this.processSubmission(
            studentId,
            examClass.class.id,
            examClass.exam.id,
            attempt,
          );
        }
      }

      // Đánh dấu bài thi đã được xử lý chốt sổ (không lặp lại vào phút tiếp theo)
      examClass.isDeadlineProcessed = true;
      await this.examClassRepository.save(examClass);
    }

    // 2. Lấy các attempt chưa submit nhưng đã hết thời gian làm bài (dựa vào startTime + duration)
    const inProgressAttempts = await this.examAttemptRepository.find({
      where: { isSubmitted: false },
      relations: { examClass: { exam: true, class: true }, student: true },
    });

    for (const attempt of inProgressAttempts) {
      const durationMinutes = attempt.examClass.durationMinutes;
      if (!durationMinutes) continue; // Không giới hạn thời gian

      const deadline = new Date(
        attempt.startTime.getTime() + durationMinutes * 60000,
      );
      // Thêm 1 phút gia hạn (grace period) để tránh đua tranh với FE
      deadline.setMinutes(deadline.getMinutes() + 1);

      if (now >= deadline) {
        this.logger.log(
          `Auto submitting for student ${attempt.student.id} on examClass ${attempt.examClass.id} due to time limit.`,
        );
        await this.processSubmission(
          attempt.student.id,
          attempt.examClass.class.id,
          attempt.examClass.exam.id,
          attempt,
        );
      }
    }
  }

  private async processSubmission(
    studentId: string,
    classId: string,
    examId: string,
    attempt: StudentExamAttempt,
  ) {
    const autoSaved = attempt.autoSavedAnswers || {};

    // Chuyển đổi format autoSaved (Record<questionId, any>) sang mảng answers
    const formattedAnswers = Object.keys(autoSaved).map((questionId) => {
      const val = this.toAnswerValue(autoSaved[questionId]);
      // Nếu là boolean/string/uuid, cần xác định kiểu.
      // Dựa vào logic FE hiện tại, textAnswer và selectedOptionId được phân loại ở FE.
      // Vì autoSave chỉ lưu giá trị thô, ta cần format lại chuẩn SubmitAnswerDto.
      // May mắn thay, nếu ta xem lại hàm autoSaveExam ở FE, nó có thể đã format hoặc chỉ lưu val.
      // Để đơn giản và chính xác, BE nên parse val. Nếu là UUID (độ dài > 30), có thể là optionId.
      // Tuy nhiên an toàn nhất là ta submit luôn theo định dạng DTO nếu FE gửi đúng.

      // Chú ý: Ở FE, localStorage format là { questionId: val }. Val có thể là uuid hoặc text.
      const isUuid =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
          val,
        );
      if (isUuid) {
        return { questionId, selectedOptionId: val };
      } else {
        return { questionId, textAnswer: val };
      }
    });

    try {
      await this.examsUseCases.submitExam(studentId, classId, examId, {
        answers: formattedAnswers,
      });
    } catch (error) {
      this.logger.error(
        `Failed to auto-submit for student ${studentId}: ${this.getErrorMessage(error)}`,
      );
      // Dù lỗi vẫn đánh dấu là submitted để tránh loop
      attempt.isSubmitted = true;
      await this.examAttemptRepository.save(attempt);
    }
  }

  private toAnswerValue(value: unknown): string {
    if (typeof value === 'string') return value;
    if (typeof value === 'number' || typeof value === 'boolean') {
      return String(value);
    }
    return '';
  }

  private getErrorMessage(error: unknown): string {
    if (error instanceof Error) return error.message;
    if (typeof error === 'string') return error;
    return 'Unknown error';
  }
}
