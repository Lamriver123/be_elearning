import { Inject, Injectable } from '@nestjs/common';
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
import { EXAMS_REPOSITORY } from '../domain/exams.repository.js';
import type { ExamsRepositoryPort } from '../domain/exams.repository.js';
import { Role } from '../../users/domain/user.enums.js';

@Injectable()
export class ExamsUseCases {
  constructor(
    @Inject(EXAMS_REPOSITORY)
    private readonly examsRepository: ExamsRepositoryPort,
  ) {}

  createExam(teacherId: string, classId: string, createExamDto: CreateExamDto) {
    return this.examsRepository.createExam(teacherId, classId, createExamDto);
  }

  assignToClass(teacherId: string, examId: string, assignDto: AssignExamDto) {
    return this.examsRepository.assignToClass(teacherId, examId, assignDto);
  }

  updateExam(teacherId: string, examId: string, updateDto: UpdateExamDto) {
    return this.examsRepository.updateExam(teacherId, examId, updateDto);
  }

  deleteExam(teacherId: string, examId: string) {
    return this.examsRepository.deleteExam(teacherId, examId);
  }

  publishExam(teacherId: string, examId: string) {
    return this.examsRepository.publishExam(teacherId, examId);
  }

  getExamsByClass(classId: string, role: Role, userId: string) {
    return this.examsRepository.getExamsByClass(classId, role, userId);
  }

  getExamDetail(examId: string, classId: string, role: Role) {
    return this.examsRepository.getExamDetail(examId, classId, role);
  }

  addSection(
    teacherId: string,
    examId: string,
    createSectionDto: CreateSectionDto,
  ) {
    return this.examsRepository.addSection(teacherId, examId, createSectionDto);
  }

  updateSection(
    teacherId: string,
    examId: string,
    sectionId: string,
    updateSectionDto: UpdateSectionDto,
  ) {
    return this.examsRepository.updateSection(
      teacherId,
      examId,
      sectionId,
      updateSectionDto,
    );
  }

  deleteSection(teacherId: string, examId: string, sectionId: string) {
    return this.examsRepository.deleteSection(teacherId, examId, sectionId);
  }

  addQuestion(
    teacherId: string,
    examId: string,
    sectionId: string,
    createQuestionDto: CreateQuestionDto,
  ) {
    return this.examsRepository.addQuestion(
      teacherId,
      examId,
      sectionId,
      createQuestionDto,
    );
  }

  updateQuestion(
    teacherId: string,
    examId: string,
    sectionId: string,
    questionId: string,
    updateQuestionDto: UpdateQuestionDto,
  ) {
    return this.examsRepository.updateQuestion(
      teacherId,
      examId,
      sectionId,
      questionId,
      updateQuestionDto,
    );
  }

  deleteQuestion(
    teacherId: string,
    examId: string,
    sectionId: string,
    questionId: string,
  ) {
    return this.examsRepository.deleteQuestion(
      teacherId,
      examId,
      sectionId,
      questionId,
    );
  }

  uploadStudentAudio(examId: string, file: Express.Multer.File) {
    return this.examsRepository.uploadStudentAudio(examId, file);
  }

  uploadExamFile(
    teacherId: string,
    examId: string,
    file: Express.Multer.File,
    purpose: FilePurpose,
    sectionId?: string,
    questionId?: string,
  ) {
    return this.examsRepository.uploadExamFile(
      teacherId,
      examId,
      file,
      purpose,
      sectionId,
      questionId,
    );
  }

  deleteExamFile(teacherId: string, examId: string, fileId: string) {
    return this.examsRepository.deleteExamFile(teacherId, examId, fileId);
  }

  parseExcelImport(file: Express.Multer.File) {
    return this.examsRepository.parseExcelImport(file);
  }

  confirmExcelImport(teacherId: string, confirmDto: ConfirmExcelImportDto) {
    return this.examsRepository.confirmExcelImport(teacherId, confirmDto);
  }

  startExam(studentId: string, classId: string, examId: string) {
    return this.examsRepository.startExam(studentId, classId, examId);
  }

  autoSaveExam(
    studentId: string,
    classId: string,
    examId: string,
    data: Record<string, unknown>,
  ) {
    return this.examsRepository.autoSaveExam(studentId, classId, examId, data);
  }

  submitExam(
    studentId: string,
    classId: string,
    examId: string,
    submitDto: SubmitAnswerDto,
  ) {
    return this.examsRepository.submitExam(
      studentId,
      classId,
      examId,
      submitDto,
    );
  }

  gradeExam(
    teacherId: string,
    classId: string,
    examId: string,
    studentId: string,
    gradeDto: GradeAnswerDto,
  ) {
    return this.examsRepository.gradeExam(
      teacherId,
      classId,
      examId,
      studentId,
      gradeDto,
    );
  }

  getExamSubmissions(classId: string, examId: string, teacherId: string) {
    return this.examsRepository.getExamSubmissions(classId, examId, teacherId);
  }

  getExamResult(classId: string, examId: string, studentId: string) {
    return this.examsRepository.getExamResult(classId, examId, studentId);
  }
}
