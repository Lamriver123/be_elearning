import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import * as ExcelJS from 'exceljs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { DeepPartial } from 'typeorm';
import { Exam } from '../entities/exam.entity.js';
import { ExamClass } from '../entities/exam-class.entity.js';
import { ExamSection } from '../entities/exam-section.entity.js';
import { Question } from '../entities/question.entity.js';
import { QuestionOption } from '../entities/question-option.entity.js';
import { ExamFile } from '../entities/exam-file.entity.js';
import { CreateExamDto, AssignExamDto } from '../dto/create-exam.dto.js';
import { UpdateExamDto } from '../dto/update-exam.dto.js';
import { UpdateSectionDto } from '../dto/update-section.dto.js';
import { UpdateQuestionDto } from '../dto/update-question.dto.js';
import { CreateSectionDto } from '../dto/create-section.dto.js';
import { CreateQuestionDto } from '../dto/create-question.dto.js';
import {
  ConfirmExcelImportDto,
  ParsedQuestionDto,
} from '../dto/import-excel.dto.js';
import {
  ExamStatus,
  FilePurpose,
  FileType,
  QuestionType,
} from '../entities/exam.enums.js';
import { EXAM_MESSAGES } from '../../../common/constants/messages.constants.js';
import { Role } from '../../users/domain/user.enums.js';
import { CloudinaryService } from '../../../common/cloudinary/cloudinary.service.js';
import { ExamsRepositoryPort } from '../domain/exams.repository.js';

import { StudentAnswer } from '../entities/student-answer.entity.js';
import { StudentExamAttempt } from '../entities/student-exam-attempt.entity.js';
import { SubmitAnswerDto } from '../dto/submit-answer.dto.js';
import { GradeAnswerDto } from '../dto/grade-answer.dto.js';

type SubmittedExamClassRow = {
  examClassId: string;
};

type ParsedExamSection = Pick<CreateSectionDto, 'title' | 'orderIndex'>;

type ParsedExamOption = {
  label: string;
  content: string;
  isCorrect: boolean;
  orderIndex: number;
};

type ParsedExamQuestion = Pick<
  ParsedQuestionDto,
  'sectionTitle' | 'questionType' | 'content' | 'points' | 'explanation'
> & {
  orderIndex: number;
  options: ParsedExamOption[];
};

type ExamSubmissionRow = {
  studentId: string;
  studentName: string;
  studentEmail: string;
  totalScore: string | number | null;
  maxScore: string | number | null;
  answerCount: string | number | null;
  manualAnswerCount: string | number | null;
  pendingManualCount: string | number | null;
  submittedAt: Date | string | null;
};

@Injectable()
export class TypeOrmExamsRepository implements ExamsRepositoryPort {
  constructor(
    @InjectRepository(Exam)
    private examRepository: Repository<Exam>,
    @InjectRepository(ExamClass)
    private examClassRepository: Repository<ExamClass>,
    @InjectRepository(ExamSection)
    private sectionRepository: Repository<ExamSection>,
    @InjectRepository(Question)
    private questionRepository: Repository<Question>,
    @InjectRepository(QuestionOption)
    private optionRepository: Repository<QuestionOption>,
    @InjectRepository(ExamFile)
    private fileRepository: Repository<ExamFile>,
    @InjectRepository(StudentAnswer)
    private studentAnswerRepository: Repository<StudentAnswer>,
    @InjectRepository(StudentExamAttempt)
    private examAttemptRepository: Repository<StudentExamAttempt>,
    private cloudinaryService: CloudinaryService,
  ) {}

  private getSecureUrl(uploadResult: unknown): string {
    if (typeof uploadResult === 'object' && uploadResult !== null) {
      const secureUrl = (uploadResult as { secure_url?: unknown }).secure_url;
      if (typeof secureUrl === 'string' && secureUrl.length > 0) {
        return secureUrl;
      }
    }

    throw new Error('Cloudinary upload did not return a secure URL');
  }

  private getErrorMessage(error: unknown): string {
    if (error instanceof Error) return error.message;
    if (typeof error === 'string') return error;
    return 'Unknown error';
  }

  private getStringProperty(
    value: object,
    property: string,
  ): string | undefined {
    const propertyValue = (value as Record<string, unknown>)[property];
    return typeof propertyValue === 'string' ? propertyValue : undefined;
  }

  private cellValueToString(value: ExcelJS.CellValue): string {
    if (value === null || value === undefined) return '';
    if (value instanceof Date) return value.toISOString();
    if (typeof value === 'string') return value;
    if (typeof value === 'number' || typeof value === 'boolean') {
      return String(value);
    }

    if (typeof value === 'object') {
      const richText = (value as { richText?: unknown }).richText;
      if (Array.isArray(richText)) {
        const richTextParts = richText as unknown[];
        return richTextParts
          .map((part) =>
            typeof part === 'object' && part !== null
              ? (this.getStringProperty(part, 'text') ?? '')
              : '',
          )
          .join('');
      }

      const text = this.getStringProperty(value, 'text');
      if (text) return text;

      const result = (value as { result?: ExcelJS.CellValue }).result;
      if (result !== undefined) return this.cellValueToString(result);

      return JSON.stringify(value) ?? '';
    }

    return '';
  }

  async createExam(
    teacherId: string,
    classId: string,
    createExamDto: CreateExamDto,
  ) {
    const exam = this.examRepository.create({
      ...createExamDto,
      createdBy: { id: teacherId },
    });

    const savedExam = await this.examRepository.save(exam);

    const examClass = this.examClassRepository.create({
      exam: { id: savedExam.id },
      class: { id: classId },
      // Mặc định cho phép review, không giới hạn thời gian (null)
      allowReview: true,
      durationMinutes: createExamDto.durationMinutes,
    });

    await this.examClassRepository.save(examClass);

    return savedExam;
  }

  async assignToClass(
    teacherId: string,
    examId: string,
    assignDto: AssignExamDto,
  ) {
    const exam = await this.examRepository.findOne({
      where: { id: examId, createdBy: { id: teacherId } },
    });

    if (!exam) {
      throw new NotFoundException(EXAM_MESSAGES.NOT_FOUND);
    }

    const examClass = this.examClassRepository.create({
      exam: { id: examId },
      class: { id: assignDto.classId },
      durationMinutes: assignDto.durationMinutes,
      allowReview: assignDto.allowReview ?? true,
      startTime: assignDto.startTime,
      endTime: assignDto.endTime,
    });

    await this.examClassRepository.save(examClass);
    return { message: EXAM_MESSAGES.ASSIGN_SUCCESS };
  }

  async updateExam(
    teacherId: string,
    examId: string,
    updateDto: UpdateExamDto,
  ) {
    const exam = await this.examRepository.findOne({
      where: { id: examId, createdBy: { id: teacherId } },
    });

    if (!exam) {
      throw new NotFoundException(EXAM_MESSAGES.NOT_FOUND);
    }

    Object.assign(exam, updateDto);
    const updatedExam = await this.examRepository.save(exam);

    if (updateDto.durationMinutes !== undefined) {
      // Find the corresponding examClass
      const examClasses = await this.examClassRepository.find({
        where: { exam: { id: examId } },
      });
      for (const ec of examClasses) {
        ec.durationMinutes = updateDto.durationMinutes;
        await this.examClassRepository.save(ec);
      }
    }

    return updatedExam;
  }

  async deleteExam(teacherId: string, examId: string) {
    const exam = await this.examRepository.findOne({
      where: { id: examId, createdBy: { id: teacherId } },
    });

    if (!exam) {
      throw new NotFoundException(EXAM_MESSAGES.NOT_FOUND);
    }

    await this.examRepository.remove(exam);
    return { message: EXAM_MESSAGES.DELETE_SUCCESS };
  }

  async publishExam(teacherId: string, examId: string) {
    const exam = await this.examRepository.findOne({
      where: { id: examId, createdBy: { id: teacherId } },
      relations: {
        sections: {
          questions: true,
        },
      },
    });

    if (!exam) {
      throw new NotFoundException(EXAM_MESSAGES.NOT_FOUND);
    }

    if (exam.status === ExamStatus.PUBLISHED) {
      throw new BadRequestException(EXAM_MESSAGES.ALREADY_PUBLISHED);
    }

    let totalPoints = 0;
    if (exam.sections) {
      exam.sections.forEach((sec) => {
        if (sec.questions) {
          sec.questions.forEach((q) => {
            totalPoints += q.points || 0;
          });
        }
      });
    }
    exam.totalPoints = totalPoints;
    exam.status = ExamStatus.PUBLISHED;

    await this.examRepository.save(exam);
    return { message: EXAM_MESSAGES.PUBLISH_SUCCESS };
  }

  async getExamsByClass(classId: string, role: Role, userId: string) {
    const query = this.examClassRepository
      .createQueryBuilder('ec')
      .leftJoinAndSelect('ec.exam', 'exam')
      .where('ec.class_id = :classId', { classId })
      .orderBy('exam.created_at', 'DESC');

    if (role === Role.STUDENT) {
      query.andWhere('exam.status = :status', { status: ExamStatus.PUBLISHED });
    }

    const examClasses = await query.getMany();

    // If student, check if they have submitted any answers for each exam
    const submittedExamClassIds = new Set<string>();
    if (role === Role.STUDENT && examClasses.length > 0) {
      const examClassIds = examClasses.map((ec) => ec.id);
      const studentAnswers = await this.studentAnswerRepository
        .createQueryBuilder('sa')
        .select('sa.examClass.id', 'examClassId')
        .addSelect('SUM(sa.score)', 'totalScore')
        .where('sa.examClass.id IN (:...examClassIds)', { examClassIds })
        .andWhere('sa.student.id = :userId', { userId })
        .groupBy('sa.examClass.id')
        .getRawMany<SubmittedExamClassRow>();

      studentAnswers.forEach((ans) => {
        // ans has examClassId and totalScore
        submittedExamClassIds.add(ans.examClassId);
      });
    }

    return examClasses.map((ec) => ({
      ...ec.exam,
      classSettings: {
        id: ec.id,
        durationMinutes: ec.durationMinutes,
        allowReview: ec.allowReview,
        startTime: ec.startTime,
        endTime: ec.endTime,
      },
      isSubmitted: submittedExamClassIds.has(ec.id),
    }));
  }

  async getExamDetail(examId: string, classId: string, role: Role) {
    const examClass = await this.examClassRepository.findOne({
      where: { exam: { id: examId }, class: { id: classId } },
      relations: {
        exam: {
          files: true,
          sections: {
            files: true,
            questions: {
              options: true,
              files: true,
            },
          },
        },
      },
    });

    if (!examClass) {
      throw new NotFoundException(EXAM_MESSAGES.NOT_FOUND_IN_CLASS);
    }

    if (
      role === Role.STUDENT &&
      examClass.exam.status !== ExamStatus.PUBLISHED
    ) {
      throw new ForbiddenException(EXAM_MESSAGES.NOT_FOUND);
    }

    const examData = examClass.exam;

    // TODO: Ẩn đáp án đúng (isCorrect) đối với học sinh
    if (role === Role.STUDENT) {
      examData.sections.forEach((section) => {
        section.questions.forEach((question) => {
          question.options.forEach((option) => {
            delete (option as Partial<QuestionOption>).isCorrect;
          });
        });
      });
    }

    return {
      ...examData,
      classSettings: {
        id: examClass.id,
        durationMinutes: examClass.durationMinutes,
        allowReview: examClass.allowReview,
        startTime: examClass.startTime,
        endTime: examClass.endTime,
      },
    };
  }

  async addSection(
    teacherId: string,
    examId: string,
    createSectionDto: CreateSectionDto,
  ) {
    const exam = await this.examRepository.findOne({
      where: { id: examId, createdBy: { id: teacherId } },
    });

    if (!exam) {
      throw new NotFoundException(EXAM_MESSAGES.NOT_FOUND);
    }

    const section = this.sectionRepository.create({
      ...createSectionDto,
      exam: { id: examId },
    });

    return await this.sectionRepository.save(section);
  }

  async updateSection(
    teacherId: string,
    examId: string,
    sectionId: string,
    updateSectionDto: UpdateSectionDto,
  ) {
    const section = await this.sectionRepository.findOne({
      where: {
        id: sectionId,
        exam: { id: examId, createdBy: { id: teacherId } },
      },
      relations: { exam: true },
    });

    if (!section) {
      throw new NotFoundException(
        'Không tìm thấy phần thi hoặc không có quyền',
      );
    }

    Object.assign(section, updateSectionDto);
    return await this.sectionRepository.save(section);
  }

  async deleteSection(teacherId: string, examId: string, sectionId: string) {
    const section = await this.sectionRepository.findOne({
      where: {
        id: sectionId,
        exam: { id: examId, createdBy: { id: teacherId } },
      },
      relations: { exam: true },
    });

    if (!section) {
      throw new NotFoundException(
        'Không tìm thấy phần thi hoặc không có quyền',
      );
    }

    await this.sectionRepository.remove(section);
    return { message: 'Xóa phần thi thành công' };
  }

  async addQuestion(
    teacherId: string,
    examId: string,
    sectionId: string,
    createQuestionDto: CreateQuestionDto,
  ) {
    const section = await this.sectionRepository.findOne({
      where: { id: sectionId, exam: { id: examId } },
      relations: {
        exam: {
          createdBy: true,
        },
      },
    });

    if (!section || section.exam.createdBy.id !== teacherId) {
      throw new NotFoundException(
        'Không tìm thấy phần thi hoặc không có quyền',
      );
    }

    const { options, ...questionData } = createQuestionDto;

    const question = this.questionRepository.create({
      ...questionData,
      section: { id: sectionId },
    });

    const savedQuestion = await this.questionRepository.save(question);

    if (options && options.length > 0) {
      const questionOptions = options.map((opt) =>
        this.optionRepository.create({
          ...opt,
          question: { id: savedQuestion.id },
        }),
      );
      await this.optionRepository.save(questionOptions);
    }

    return await this.questionRepository.findOne({
      where: { id: savedQuestion.id },
      relations: {
        options: true,
      },
    });
  }

  async updateQuestion(
    teacherId: string,
    examId: string,
    sectionId: string,
    questionId: string,
    updateQuestionDto: UpdateQuestionDto,
  ) {
    const question = await this.questionRepository.findOne({
      where: {
        id: questionId,
        section: {
          id: sectionId,
          exam: { id: examId, createdBy: { id: teacherId } },
        },
      },
      relations: { section: { exam: true }, options: true },
    });

    if (!question) {
      throw new NotFoundException('Không tìm thấy câu hỏi hoặc không có quyền');
    }

    const { options, ...questionData } = updateQuestionDto;
    Object.assign(question, questionData);

    await this.questionRepository.save(question);

    if (options) {
      // Xóa options cũ
      if (question.options && question.options.length > 0) {
        await this.optionRepository.remove(question.options);
      }
      // Tạo options mới
      if (options.length > 0) {
        const newOptions = options.map((opt) =>
          this.optionRepository.create({
            ...opt,
            question: { id: questionId },
          } as DeepPartial<QuestionOption>),
        );
        await this.optionRepository.save(newOptions);
      }
    }

    return await this.questionRepository.findOne({
      where: { id: questionId },
      relations: { options: true },
    });
  }

  async deleteQuestion(
    teacherId: string,
    examId: string,
    sectionId: string,
    questionId: string,
  ) {
    const question = await this.questionRepository.findOne({
      where: {
        id: questionId,
        section: {
          id: sectionId,
          exam: { id: examId, createdBy: { id: teacherId } },
        },
      },
      relations: { section: { exam: true } },
    });

    if (!question) {
      throw new NotFoundException('Không tìm thấy câu hỏi hoặc không có quyền');
    }

    await this.questionRepository.remove(question);
    return { message: 'Xóa câu hỏi thành công' };
  }

  async uploadStudentAudio(
    examId: string,
    file: Express.Multer.File,
  ): Promise<string> {
    return this.getSecureUrl(
      await this.cloudinaryService.uploadFile(
        file,
        `e-learning/exams/${examId}/student_audios`,
        'video',
      ),
    );
  }

  async uploadExamFile(
    teacherId: string,
    examId: string,
    file: Express.Multer.File,
    purpose: FilePurpose,
    sectionId?: string,
    questionId?: string,
  ) {
    const exam = await this.examRepository.findOne({
      where: { id: examId, createdBy: { id: teacherId } },
    });

    if (!exam) {
      throw new NotFoundException(EXAM_MESSAGES.NOT_FOUND);
    }

    // Upload to Cloudinary
    let fileType = FileType.DOCUMENT;
    if (file.mimetype.includes('image')) fileType = FileType.IMAGE;
    else if (file.mimetype.includes('audio')) fileType = FileType.AUDIO;
    else if (file.mimetype.includes('video')) fileType = FileType.VIDEO;
    else if (file.mimetype.includes('pdf')) fileType = FileType.PDF;

    let secureUrl: string;
    try {
      const resourceType =
        fileType === FileType.IMAGE
          ? 'image'
          : fileType === FileType.AUDIO || fileType === FileType.VIDEO
            ? 'video'
            : 'raw';
      secureUrl = this.getSecureUrl(
        await this.cloudinaryService.uploadFile(
          file,
          `e-learning/exams/${examId}`,
          resourceType,
        ),
      );
    } catch (error) {
      throw new BadRequestException(
        `Cloudinary upload failed: ${this.getErrorMessage(error)}`,
      );
    }

    const examFile = this.fileRepository.create({
      exam: { id: examId },
      section: sectionId ? { id: sectionId } : undefined,
      question: questionId ? { id: questionId } : undefined,
      fileUrl: secureUrl,
      fileName: file.originalname,
      fileType,
      purpose,
      fileSize: file.size,
    });

    return await this.fileRepository.save(examFile);
  }

  async deleteExamFile(teacherId: string, examId: string, fileId: string) {
    const file = await this.fileRepository.findOne({
      where: { id: fileId, exam: { id: examId, createdBy: { id: teacherId } } },
      relations: { exam: true },
    });

    if (!file) {
      throw new NotFoundException('Không tìm thấy file hoặc không có quyền');
    }

    // Optional: Call Cloudinary to delete the file here if desired.
    // For now we just remove it from our DB.
    await this.fileRepository.remove(file);
    return { message: 'Xóa file thành công' };
  }

  async parseExcelImport(file: Express.Multer.File) {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(file.buffer as any as ExcelJS.Buffer);

    const worksheet = workbook.worksheets[0]; // Lấy sheet đầu tiên
    const sectionsMap = new Map<string, ParsedExamSection>();
    const questions: ParsedExamQuestion[] = [];

    // Giả sử cột:
    // A: Tên Phần (Section)
    // B: Loại câu hỏi (MULTIPLE_CHOICE, ESSAY...)
    // C: Nội dung câu hỏi
    // D: Điểm
    // E, F, G, H: Option A, B, C, D
    // I: Đáp án đúng (A/B/C/D)
    // J: Giải thích

    worksheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return; // Bỏ qua header

      const sectionTitle =
        this.cellValueToString(row.getCell(1).value) || 'Phần chung';
      const questionTypeStr =
        this.cellValueToString(row.getCell(2).value) || 'MULTIPLE_CHOICE';
      let questionType = QuestionType.MULTIPLE_CHOICE;
      if (
        Object.values(QuestionType).includes(questionTypeStr as QuestionType)
      ) {
        questionType = questionTypeStr as QuestionType;
      }

      const content = this.cellValueToString(row.getCell(3).value);
      const points = parseInt(
        this.cellValueToString(row.getCell(4).value) || '1',
      );

      if (!sectionsMap.has(sectionTitle)) {
        sectionsMap.set(sectionTitle, {
          title: sectionTitle,
          orderIndex: sectionsMap.size,
        });
      }

      const options: ParsedExamOption[] = [];
      const correctOptionLetter =
        this.cellValueToString(row.getCell(9).value).toUpperCase() || 'A';

      const labels = ['A', 'B', 'C', 'D'];
      for (let i = 0; i < 4; i++) {
        const optContent = this.cellValueToString(row.getCell(5 + i).value);
        if (optContent) {
          options.push({
            label: labels[i],
            content: optContent,
            isCorrect: correctOptionLetter === labels[i],
            orderIndex: i,
          });
        }
      }

      questions.push({
        sectionTitle,
        questionType,
        content,
        points,
        explanation: this.cellValueToString(row.getCell(10).value),
        orderIndex: questions.length,
        options,
      });
    });

    return {
      sections: Array.from(sectionsMap.values()),
      questions,
    };
  }

  async confirmExcelImport(
    teacherId: string,
    confirmDto: ConfirmExcelImportDto,
  ) {
    const { examId, sections, questions } = confirmDto;

    const exam = await this.examRepository.findOne({
      where: { id: examId, createdBy: { id: teacherId } },
    });

    if (!exam || exam.status !== ExamStatus.DRAFT) {
      throw new BadRequestException(
        'Không tìm thấy đề thi hoặc đề thi không ở trạng thái DRAFT',
      );
    }

    // Save sections mapping
    const savedSectionsMap = new Map<string, string>(); // sectionTitle -> sectionId

    for (const sec of sections) {
      const secData: DeepPartial<ExamSection> = {
        ...sec,
        exam: { id: exam.id },
      };
      const section = this.sectionRepository.create(secData);
      const savedSection = await this.sectionRepository.save(section);
      savedSectionsMap.set(sec.title, savedSection.id);
    }

    // Save questions
    for (const q of questions) {
      const sectionId = savedSectionsMap.get(q.sectionTitle);
      if (!sectionId) continue;

      const { options = [] } = q;
      const qData: DeepPartial<Question> = {
        questionType: q.questionType,
        content: q.content,
        explanation: q.explanation,
        points: q.points,
        orderIndex: q.orderIndex,
        section: { id: sectionId },
      };
      const question = this.questionRepository.create(qData);

      const savedQuestion = await this.questionRepository.save(question);

      if (options.length > 0) {
        const questionOptions = options.map((opt) =>
          this.optionRepository.create({
            ...opt,
            question: { id: savedQuestion.id },
          } as DeepPartial<QuestionOption>),
        );
        await this.optionRepository.save(questionOptions);
      }
    }

    return { message: 'Import từ Excel thành công' };
  }

  async startExam(studentId: string, classId: string, examId: string) {
    const examClass = await this.examClassRepository.findOne({
      where: { class: { id: classId }, exam: { id: examId } },
      relations: { exam: true },
    });

    if (!examClass || examClass.exam.status !== ExamStatus.PUBLISHED) {
      throw new NotFoundException(
        'Không tìm thấy bài thi hoặc bài thi chưa mở',
      );
    }

    let attempt = await this.examAttemptRepository.findOne({
      where: { student: { id: studentId }, examClass: { id: examClass.id } },
    });

    if (!attempt) {
      attempt = this.examAttemptRepository.create({
        student: { id: studentId },
        examClass: { id: examClass.id },
        startTime: new Date(),
        isSubmitted: false,
        autoSavedAnswers: {},
      });
      await this.examAttemptRepository.save(attempt);
    }

    return {
      startTime: attempt.startTime,
      isSubmitted: attempt.isSubmitted,
      autoSavedAnswers: attempt.autoSavedAnswers || {},
    };
  }

  async autoSaveExam(
    studentId: string,
    classId: string,
    examId: string,
    data: Record<string, unknown>,
  ) {
    const examClass = await this.examClassRepository.findOne({
      where: { class: { id: classId }, exam: { id: examId } },
    });
    if (!examClass) return { success: false };

    const attempt = await this.examAttemptRepository.findOne({
      where: { student: { id: studentId }, examClass: { id: examClass.id } },
    });

    if (!attempt || attempt.isSubmitted) return { success: false };

    attempt.autoSavedAnswers = data;
    await this.examAttemptRepository.save(attempt);
    return { success: true };
  }

  async submitExam(
    studentId: string,
    classId: string,
    examId: string,
    submitDto: SubmitAnswerDto,
  ) {
    const examClass = await this.examClassRepository.findOne({
      where: { class: { id: classId }, exam: { id: examId } },
      relations: { exam: true },
    });

    if (!examClass || examClass.exam.status !== ExamStatus.PUBLISHED) {
      throw new NotFoundException(
        'Không tìm thấy bài thi hoặc bài thi chưa mở',
      );
    }

    const examClassId = examClass.id;
    const { answers } = submitDto;

    // Mark attempt as submitted
    const attempt = await this.examAttemptRepository.findOne({
      where: { student: { id: studentId }, examClass: { id: examClassId } },
    });
    if (attempt) {
      attempt.isSubmitted = true;
      attempt.autoSavedAnswers = {}; // Clear to save space
      await this.examAttemptRepository.save(attempt);
    }

    // Xóa các câu trả lời cũ nếu có (cho phép nộp lại hoặc nộp lần đầu tùy logic)
    await this.studentAnswerRepository.delete({
      examClass: { id: examClassId },
      student: { id: studentId },
    });

    const studentAnswersToSave: StudentAnswer[] = [];

    for (const ans of answers) {
      const question = await this.questionRepository.findOne({
        where: { id: ans.questionId },
        relations: { options: true },
      });

      if (!question) continue;

      let score = 0;
      let isAutoGraded = false;

      // Chấm điểm tự động cho trắc nghiệm
      if (question.questionType === QuestionType.MULTIPLE_CHOICE) {
        isAutoGraded = true;
        const correctOption = question.options.find((opt) => opt.isCorrect);
        if (correctOption && ans.selectedOptionId === correctOption.id) {
          score = question.points ?? 1;
        }
      }

      const answerData: DeepPartial<StudentAnswer> = {
        examClass: { id: examClassId },
        question: { id: ans.questionId },
        student: { id: studentId },
        selectedOption: ans.selectedOptionId
          ? { id: ans.selectedOptionId }
          : undefined,
        textAnswer: ans.textAnswer,
        fileUrl: ans.audioUrl,
        score,
        isAutoGraded,
        submittedAt: new Date(),
      };

      const ansEntity = this.studentAnswerRepository.create(answerData);
      studentAnswersToSave.push(ansEntity);
    }

    await this.studentAnswerRepository.save(studentAnswersToSave);
    return { message: 'Nộp bài thành công' };
  }

  async gradeExam(
    teacherId: string,
    classId: string,
    examId: string,
    studentId: string,
    gradeDto: GradeAnswerDto,
  ) {
    const examClass = await this.examClassRepository.findOne({
      where: {
        class: { id: classId },
        exam: { id: examId, createdBy: { id: teacherId } },
      },
      relations: { exam: { createdBy: true } },
    });

    if (!examClass) {
      throw new ForbiddenException('Không có quyền chấm điểm lớp này');
    }

    const examClassId = examClass.id;
    const { grades } = gradeDto;

    for (const grade of grades) {
      const answer = await this.studentAnswerRepository.findOne({
        where: {
          id: grade.answerId,
          examClass: { id: examClassId },
          student: { id: studentId },
        },
      });

      if (answer) {
        answer.score = grade.score;
        answer.teacherComment = grade.teacherComment ?? '';
        await this.studentAnswerRepository.save(answer);
      }
    }

    return { message: 'Chấm điểm thành công' };
  }

  async getExamSubmissions(classId: string, examId: string, teacherId: string) {
    const examClass = await this.examClassRepository.findOne({
      where: {
        class: { id: classId },
        exam: { id: examId, createdBy: { id: teacherId } },
      },
    });

    if (!examClass) {
      throw new NotFoundException('Không tìm thấy bài thi trong lớp');
    }

    // Lấy điểm tổng của mỗi học sinh đã nộp
    const submissions = await this.studentAnswerRepository
      .createQueryBuilder('sa')
      .leftJoinAndSelect('sa.student', 'student')
      .leftJoin('sa.question', 'question')
      .select('student.id', 'studentId')
      .addSelect('student.fullName', 'studentName')
      .addSelect('student.email', 'studentEmail')
      .addSelect('SUM(sa.score)', 'totalScore')
      .addSelect('COALESCE(SUM(question.points), 0)', 'maxScore')
      .addSelect('COUNT(sa.id)', 'answerCount')
      .addSelect(
        'SUM(CASE WHEN sa.is_auto_graded = false THEN 1 ELSE 0 END)',
        'manualAnswerCount',
      )
      .addSelect(
        'SUM(CASE WHEN sa.is_auto_graded = false AND sa.teacher_comment IS NULL THEN 1 ELSE 0 END)',
        'pendingManualCount',
      )
      .addSelect('MAX(sa.submitted_at)', 'submittedAt')
      .where('sa.examClass.id = :examClassId', { examClassId: examClass.id })
      .groupBy('student.id')
      .addGroupBy('student.fullName')
      .addGroupBy('student.email')
      .getRawMany<ExamSubmissionRow>();

    return submissions.map((submission) => {
      const pendingManualCount = Number(submission.pendingManualCount ?? 0);
      const manualAnswerCount = Number(submission.manualAnswerCount ?? 0);

      return {
        ...submission,
        totalScore: Number(submission.totalScore ?? 0),
        maxScore: Number(submission.maxScore ?? 0),
        answerCount: Number(submission.answerCount ?? 0),
        manualAnswerCount,
        pendingManualCount,
        status: pendingManualCount > 0 ? 'SUBMITTED' : 'GRADED',
      };
    });
  }

  async getExamResult(classId: string, examId: string, studentId: string) {
    const examClass = await this.examClassRepository.findOne({
      where: { class: { id: classId }, exam: { id: examId } },
    });

    if (!examClass) {
      throw new NotFoundException('Không tìm thấy bài thi trong lớp');
    }

    const studentAnswers = await this.studentAnswerRepository.find({
      where: { examClass: { id: examClass.id }, student: { id: studentId } },
      relations: { question: true, selectedOption: true },
    });

    const totalScore = studentAnswers.reduce(
      (acc, ans) => acc + (ans.score || 0),
      0,
    );

    return {
      totalScore,
      answers: studentAnswers,
    };
  }
}
