import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ExamsUseCases } from './application/exams.use-cases.js';
import { ExamsController } from './exams.controller.js';
import { Exam } from './entities/exam.entity.js';
import { ExamClass } from './entities/exam-class.entity.js';
import { ExamSection } from './entities/exam-section.entity.js';
import { Question } from './entities/question.entity.js';
import { QuestionOption } from './entities/question-option.entity.js';
import { ExamFile } from './entities/exam-file.entity.js';
import { StudentAnswer } from './entities/student-answer.entity.js';
import { StudentExamAttempt } from './entities/student-exam-attempt.entity.js';
import { ExamsCronService } from './infrastructure/exams.cron.js';
import { ClassMember } from '../classes/entities/class-member.entity.js';
import { CloudinaryModule } from '../../common/cloudinary/cloudinary.module.js';
import { EXAMS_REPOSITORY } from './domain/exams.repository.js';
import { TypeOrmExamsRepository } from './infrastructure/typeorm-exams.repository.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Exam,
      ExamClass,
      ExamSection,
      Question,
      QuestionOption,
      ExamFile,
      StudentAnswer,
      StudentExamAttempt,
      ClassMember,
    ]),
    CloudinaryModule,
  ],
  controllers: [ExamsController],
  providers: [
    ExamsUseCases,
    {
      provide: EXAMS_REPOSITORY,
      useClass: TypeOrmExamsRepository,
    },
    ExamsCronService,
  ],
  exports: [ExamsUseCases],
})
export class ExamsModule {}
