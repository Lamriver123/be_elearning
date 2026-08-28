import {
  Controller,
  Post,
  Body,
  Patch,
  Param,
  Get,
  Delete,
  UseGuards,
  Req,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ExamsUseCases } from './application/exams.use-cases.js';
import { CreateExamDto, AssignExamDto } from './dto/create-exam.dto.js';
import { UpdateExamDto } from './dto/update-exam.dto.js';
import { CreateSectionDto } from './dto/create-section.dto.js';
import { CreateQuestionDto } from './dto/create-question.dto.js';
import { UpdateSectionDto } from './dto/update-section.dto.js';
import { UpdateQuestionDto } from './dto/update-question.dto.js';
import { ConfirmExcelImportDto } from './dto/import-excel.dto.js';
import { SubmitAnswerDto } from './dto/submit-answer.dto.js';
import { GradeAnswerDto } from './dto/grade-answer.dto.js';
import { FilePurpose } from './entities/exam.enums.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { Role } from '../users/domain/user.enums.js';
import type { AuthenticatedRequest } from '../../common/types/request.types.js';
import {
  ApiBearerAuth,
  ApiConsumes,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';

@ApiTags('Exams')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('classes/:classId/exams')
export class ExamsController {
  constructor(private readonly examsUseCases: ExamsUseCases) {}

  @Post()
  @Roles(Role.TEACHER)
  @ApiOperation({ summary: 'Tạo đề thi mới trong lớp (Chỉ Teacher)' })
  @ApiResponse({ status: 201, description: 'Tạo đề thi thành công' })
  create(
    @Req() req: AuthenticatedRequest,
    @Param('classId') classId: string,
    @Body() createExamDto: CreateExamDto,
  ) {
    return this.examsUseCases.createExam(req.user.id, classId, createExamDto);
  }

  @Get()
  @ApiOperation({ summary: 'Lấy danh sách đề thi của lớp' })
  @ApiResponse({ status: 200, description: 'Danh sách đề thi' })
  findAll(@Req() req: AuthenticatedRequest, @Param('classId') classId: string) {
    return this.examsUseCases.getExamsByClass(
      classId,
      req.user.role,
      req.user.id,
    );
  }

  @Get(':examId')
  @ApiOperation({ summary: 'Lấy chi tiết 1 đề thi' })
  @ApiResponse({ status: 200, description: 'Chi tiết đề thi' })
  findOne(
    @Req() req: AuthenticatedRequest,
    @Param('classId') classId: string,
    @Param('examId') examId: string,
  ) {
    return this.examsUseCases.getExamDetail(examId, classId, req.user.role);
  }

  @Patch(':examId')
  @Roles(Role.TEACHER)
  @ApiOperation({ summary: 'Sửa thông tin đề thi (khi DRAFT) (Chỉ Teacher)' })
  @ApiResponse({ status: 200, description: 'Cập nhật thành công' })
  update(
    @Req() req: AuthenticatedRequest,
    @Param('examId') examId: string,
    @Body() updateExamDto: UpdateExamDto,
  ) {
    return this.examsUseCases.updateExam(req.user.id, examId, updateExamDto);
  }

  @Delete(':examId')
  @Roles(Role.TEACHER)
  @ApiOperation({ summary: 'Xóa đề thi (khi DRAFT) (Chỉ Teacher)' })
  @ApiResponse({ status: 200, description: 'Xóa thành công' })
  remove(@Req() req: AuthenticatedRequest, @Param('examId') examId: string) {
    return this.examsUseCases.deleteExam(req.user.id, examId);
  }

  @Patch(':examId/publish')
  @Roles(Role.TEACHER)
  @ApiOperation({ summary: 'Xuất bản đề thi (DRAFT -> PUBLISHED)' })
  @ApiResponse({ status: 200, description: 'Xuất bản thành công' })
  publish(@Req() req: AuthenticatedRequest, @Param('examId') examId: string) {
    return this.examsUseCases.publishExam(req.user.id, examId);
  }

  @Post(':examId/assign')
  @Roles(Role.TEACHER)
  @ApiOperation({ summary: 'Giao đề thi đã có cho lớp khác' })
  @ApiResponse({ status: 201, description: 'Giao đề thành công' })
  assign(
    @Req() req: AuthenticatedRequest,
    @Param('examId') examId: string,
    @Body() assignDto: AssignExamDto,
  ) {
    return this.examsUseCases.assignToClass(req.user.id, examId, assignDto);
  }

  @Post(':examId/sections')
  @Roles(Role.TEACHER)
  @ApiOperation({ summary: 'Thêm phần thi (Section) vào đề thi' })
  @ApiResponse({ status: 201, description: 'Thêm phần thi thành công' })
  createSection(
    @Req() req: AuthenticatedRequest,
    @Param('examId') examId: string,
    @Body() createSectionDto: CreateSectionDto,
  ) {
    return this.examsUseCases.addSection(req.user.id, examId, createSectionDto);
  }

  @Patch(':examId/sections/:sectionId')
  @Roles(Role.TEACHER)
  @ApiOperation({ summary: 'Sửa phần thi (Section)' })
  @ApiResponse({ status: 200, description: 'Cập nhật thành công' })
  updateSection(
    @Req() req: AuthenticatedRequest,
    @Param('examId') examId: string,
    @Param('sectionId') sectionId: string,
    @Body() updateSectionDto: UpdateSectionDto,
  ) {
    return this.examsUseCases.updateSection(
      req.user.id,
      examId,
      sectionId,
      updateSectionDto,
    );
  }

  @Delete(':examId/sections/:sectionId')
  @Roles(Role.TEACHER)
  @ApiOperation({ summary: 'Xóa phần thi (Section)' })
  @ApiResponse({ status: 200, description: 'Xóa thành công' })
  deleteSection(
    @Req() req: AuthenticatedRequest,
    @Param('examId') examId: string,
    @Param('sectionId') sectionId: string,
  ) {
    return this.examsUseCases.deleteSection(req.user.id, examId, sectionId);
  }

  @Post(':examId/sections/:sectionId/questions')
  @Roles(Role.TEACHER)
  @ApiOperation({ summary: 'Thêm câu hỏi vào phần thi' })
  @ApiResponse({ status: 201, description: 'Thêm câu hỏi thành công' })
  createQuestion(
    @Req() req: AuthenticatedRequest,
    @Param('examId') examId: string,
    @Param('sectionId') sectionId: string,
    @Body() createQuestionDto: CreateQuestionDto,
  ) {
    return this.examsUseCases.addQuestion(
      req.user.id,
      examId,
      sectionId,
      createQuestionDto,
    );
  }

  @Patch(':examId/sections/:sectionId/questions/:questionId')
  @Roles(Role.TEACHER)
  @ApiOperation({ summary: 'Sửa câu hỏi' })
  @ApiResponse({ status: 200, description: 'Cập nhật thành công' })
  updateQuestion(
    @Req() req: AuthenticatedRequest,
    @Param('examId') examId: string,
    @Param('sectionId') sectionId: string,
    @Param('questionId') questionId: string,
    @Body() updateQuestionDto: UpdateQuestionDto,
  ) {
    return this.examsUseCases.updateQuestion(
      req.user.id,
      examId,
      sectionId,
      questionId,
      updateQuestionDto,
    );
  }

  @Delete(':examId/sections/:sectionId/questions/:questionId')
  @Roles(Role.TEACHER)
  @ApiOperation({ summary: 'Xóa câu hỏi' })
  @ApiResponse({ status: 200, description: 'Xóa thành công' })
  deleteQuestion(
    @Req() req: AuthenticatedRequest,
    @Param('examId') examId: string,
    @Param('sectionId') sectionId: string,
    @Param('questionId') questionId: string,
  ) {
    return this.examsUseCases.deleteQuestion(
      req.user.id,
      examId,
      sectionId,
      questionId,
    );
  }

  @Post(':examId/files')
  @Roles(Role.TEACHER)
  @UseInterceptors(FileInterceptor('file'))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Upload file cho đề thi' })
  @ApiResponse({ status: 201, description: 'Upload thành công' })
  uploadFile(
    @Req() req: AuthenticatedRequest,
    @Param('examId') examId: string,
    @Body('purpose') purpose: FilePurpose,
    @Body('sectionId') sectionId: string,
    @Body('questionId') questionId: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file) {
      throw new BadRequestException('File is required');
    }
    return this.examsUseCases.uploadExamFile(
      req.user.id,
      examId,
      file,
      purpose,
      sectionId,
      questionId,
    );
  }

  @Delete(':examId/files/:fileId')
  @Roles(Role.TEACHER)
  @ApiOperation({ summary: 'Xóa file đính kèm (audio/pdf)' })
  @ApiResponse({ status: 200, description: 'Xóa thành công' })
  deleteFile(
    @Req() req: AuthenticatedRequest,
    @Param('examId') examId: string,
    @Param('fileId') fileId: string,
  ) {
    return this.examsUseCases.deleteExamFile(req.user.id, examId, fileId);
  }

  @Post(':examId/upload-audio')
  @Roles(Role.STUDENT, Role.TEACHER)
  @UseInterceptors(FileInterceptor('file'))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Upload file audio (ví dụ cho bài Speaking)' })
  @ApiResponse({ status: 201, description: 'Trả về URL của file đã upload' })
  async uploadAudio(
    @Req() req: AuthenticatedRequest,
    @Param('examId') examId: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file) {
      throw new BadRequestException('File is required');
    }
    // We can reuse examsService but let's just make it upload directly or add a small helper in ExamsService
    // Wait, ExamsService has this.cloudinaryService.uploadFile
    const url = await this.examsUseCases.uploadStudentAudio(examId, file);
    return { url };
  }

  @Post('import/excel/preview')
  @Roles(Role.TEACHER)
  @UseInterceptors(FileInterceptor('file'))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Preview import đề thi từ Excel' })
  @ApiResponse({ status: 200, description: 'Trả về dữ liệu JSON để review' })
  previewExcel(@UploadedFile() file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('File is required');
    }
    return this.examsUseCases.parseExcelImport(file);
  }

  @Post('import/excel/confirm')
  @Roles(Role.TEACHER)
  @ApiOperation({ summary: 'Xác nhận import đề thi từ Excel' })
  @ApiResponse({ status: 201, description: 'Import thành công' })
  confirmExcel(
    @Req() req: AuthenticatedRequest,
    @Body() confirmDto: ConfirmExcelImportDto,
  ) {
    return this.examsUseCases.confirmExcelImport(req.user.id, confirmDto);
  }

  @Post(':examId/start')
  @Roles(Role.STUDENT)
  @ApiOperation({ summary: 'Bắt đầu làm bài thi' })
  startExam(
    @Req() req: AuthenticatedRequest,
    @Param('classId') classId: string,
    @Param('examId') examId: string,
  ) {
    return this.examsUseCases.startExam(req.user.id, classId, examId);
  }

  @Post(':examId/auto-save')
  @Roles(Role.STUDENT)
  @ApiOperation({ summary: 'Lưu tạm đáp án' })
  autoSaveExam(
    @Req() req: AuthenticatedRequest,
    @Param('classId') classId: string,
    @Param('examId') examId: string,
    @Body() data: Record<string, unknown>,
  ) {
    return this.examsUseCases.autoSaveExam(req.user.id, classId, examId, data);
  }

  @Post(':examId/submit')
  @Roles(Role.STUDENT)
  @ApiOperation({ summary: 'Nộp bài thi' })
  @ApiResponse({ status: 201, description: 'Nộp bài thành công' })
  submitExam(
    @Req() req: AuthenticatedRequest,
    @Param('classId') classId: string,
    @Param('examId') examId: string,
    @Body() submitDto: SubmitAnswerDto,
  ) {
    return this.examsUseCases.submitExam(
      req.user.id,
      classId,
      examId,
      submitDto,
    );
  }

  @Post(':examId/grade/:studentId')
  @Roles(Role.TEACHER)
  @ApiOperation({ summary: 'Chấm điểm bài thi tự luận/nói' })
  @ApiResponse({ status: 200, description: 'Chấm điểm thành công' })
  gradeExam(
    @Req() req: AuthenticatedRequest,
    @Param('classId') classId: string,
    @Param('examId') examId: string,
    @Param('studentId') studentId: string,
    @Body() gradeDto: GradeAnswerDto,
  ) {
    return this.examsUseCases.gradeExam(
      req.user.id,
      classId,
      examId,
      studentId,
      gradeDto,
    );
  }

  @Get(':examId/submissions')
  @Roles(Role.TEACHER)
  @ApiOperation({ summary: 'Lấy danh sách học sinh đã nộp bài' })
  @ApiResponse({ status: 200, description: 'Danh sách bài nộp' })
  getSubmissions(
    @Req() req: AuthenticatedRequest,
    @Param('classId') classId: string,
    @Param('examId') examId: string,
  ) {
    return this.examsUseCases.getExamSubmissions(classId, examId, req.user.id);
  }

  @Get(':examId/results/:studentId')
  @ApiOperation({ summary: 'Xem kết quả bài thi' })
  @ApiResponse({ status: 200, description: 'Kết quả bài thi' })
  getExamResult(
    @Req() req: AuthenticatedRequest,
    @Param('classId') classId: string,
    @Param('examId') examId: string,
    @Param('studentId') studentId: string,
  ) {
    // Nếu là student thì chỉ được xem của chính mình
    if (req.user.role === Role.STUDENT && req.user.id !== studentId) {
      throw new BadRequestException(
        'Bạn chỉ có thể xem kết quả của chính mình',
      );
    }
    return this.examsUseCases.getExamResult(classId, examId, studentId);
  }
}
