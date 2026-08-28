import { AssignExamDto, CreateExamDto } from '../dto/create-exam.dto.js';
import { CreateQuestionDto } from '../dto/create-question.dto.js';
import { CreateSectionDto } from '../dto/create-section.dto.js';
import { GradeAnswerDto } from '../dto/grade-answer.dto.js';
import { ConfirmExcelImportDto } from '../dto/import-excel.dto.js';
import { SubmitAnswerDto } from '../dto/submit-answer.dto.js';
import { UpdateExamDto } from '../dto/update-exam.dto.js';
import { UpdateQuestionDto } from '../dto/update-question.dto.js';
import { UpdateSectionDto } from '../dto/update-section.dto.js';
import { FilePurpose } from '../entities/exam.enums.js';
import { Role } from '../../users/domain/user.enums.js';

export const EXAMS_REPOSITORY = Symbol('EXAMS_REPOSITORY');

export interface ExamsRepositoryPort {
  createExam(
    teacherId: string,
    classId: string,
    createExamDto: CreateExamDto,
  ): Promise<unknown>;
  assignToClass(
    teacherId: string,
    examId: string,
    assignDto: AssignExamDto,
  ): Promise<unknown>;
  updateExam(
    teacherId: string,
    examId: string,
    updateDto: UpdateExamDto,
  ): Promise<unknown>;
  deleteExam(teacherId: string, examId: string): Promise<unknown>;
  publishExam(teacherId: string, examId: string): Promise<unknown>;
  getExamsByClass(
    classId: string,
    role: Role,
    userId: string,
  ): Promise<unknown>;
  getExamDetail(examId: string, classId: string, role: Role): Promise<unknown>;
  addSection(
    teacherId: string,
    examId: string,
    createSectionDto: CreateSectionDto,
  ): Promise<unknown>;
  updateSection(
    teacherId: string,
    examId: string,
    sectionId: string,
    updateSectionDto: UpdateSectionDto,
  ): Promise<unknown>;
  deleteSection(
    teacherId: string,
    examId: string,
    sectionId: string,
  ): Promise<unknown>;
  addQuestion(
    teacherId: string,
    examId: string,
    sectionId: string,
    createQuestionDto: CreateQuestionDto,
  ): Promise<unknown>;
  updateQuestion(
    teacherId: string,
    examId: string,
    sectionId: string,
    questionId: string,
    updateQuestionDto: UpdateQuestionDto,
  ): Promise<unknown>;
  deleteQuestion(
    teacherId: string,
    examId: string,
    sectionId: string,
    questionId: string,
  ): Promise<unknown>;
  uploadStudentAudio(
    examId: string,
    file: Express.Multer.File,
  ): Promise<string>;
  uploadExamFile(
    teacherId: string,
    examId: string,
    file: Express.Multer.File,
    purpose: FilePurpose,
    sectionId?: string,
    questionId?: string,
  ): Promise<unknown>;
  deleteExamFile(
    teacherId: string,
    examId: string,
    fileId: string,
  ): Promise<unknown>;
  parseExcelImport(file: Express.Multer.File): Promise<unknown>;
  confirmExcelImport(
    teacherId: string,
    confirmDto: ConfirmExcelImportDto,
  ): Promise<unknown>;
  startExam(
    studentId: string,
    classId: string,
    examId: string,
  ): Promise<unknown>;
  autoSaveExam(
    studentId: string,
    classId: string,
    examId: string,
    data: Record<string, unknown>,
  ): Promise<unknown>;
  submitExam(
    studentId: string,
    classId: string,
    examId: string,
    submitDto: SubmitAnswerDto,
  ): Promise<unknown>;
  gradeExam(
    teacherId: string,
    classId: string,
    examId: string,
    studentId: string,
    gradeDto: GradeAnswerDto,
  ): Promise<unknown>;
  getExamSubmissions(
    classId: string,
    examId: string,
    teacherId: string,
  ): Promise<unknown>;
  getExamResult(
    classId: string,
    examId: string,
    studentId: string,
  ): Promise<unknown>;
}
