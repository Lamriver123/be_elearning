import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
  Res,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import type { AuthenticatedRequest } from '../../common/types/request.types.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Role } from '../users/domain/user.enums.js';
import { VocabularyUseCases } from './application/vocabulary.use-cases.js';
import { AssignVocabularyClassesDto } from './dto/assign-vocabulary-classes.dto.js';
import { CreateVocabularyCategoryDto } from './dto/create-vocabulary-category.dto.js';
import { CreateVocabularyWordDto } from './dto/create-vocabulary-word.dto.js';
import { ReviewVocabularyDto } from './dto/review-vocabulary.dto.js';
import { ReviewVocabularySentenceDto } from './dto/review-vocabulary-sentence.dto.js';
import { SubmitVocabularySentenceDto } from './dto/submit-vocabulary-sentence.dto.js';
import { UpdateVocabularyCategoryDto } from './dto/update-vocabulary-category.dto.js';
import { UpdateVocabularyWordDto } from './dto/update-vocabulary-word.dto.js';

@ApiTags('Vocabulary')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('vocabulary')
export class VocabularyController {
  constructor(private readonly vocabularyUseCases: VocabularyUseCases) {}

  @Post('audio')
  @Roles(Role.TEACHER)
  @UseInterceptors(FileInterceptor('file'))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Upload audio từ vựng lên Cloudinary' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary' },
      },
    },
  })
  @ApiResponse({ status: 201, description: 'Trả về URL audio đã upload' })
  uploadAudio(
    @Req() req: AuthenticatedRequest,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.vocabularyUseCases.uploadAudio(req.user.id, file);
  }

  @Get('template')
  @Roles(Role.TEACHER)
  @ApiOperation({ summary: 'Tải file Excel mẫu import từ vựng' })
  @ApiResponse({ status: 200, description: 'File Excel mẫu import từ vựng' })
  async downloadTemplate(
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) response: Response,
  ) {
    const buffer = await this.vocabularyUseCases.buildImportTemplate(
      req.user.id,
    );

    response.set({
      'Content-Type':
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': 'attachment; filename="mau-import-tu-vung.xlsx"',
      'Content-Length': buffer.length,
    });

    return new StreamableFile(buffer);
  }

  @Get('student/categories')
  @Roles(Role.STUDENT)
  @ApiOperation({ summary: 'Danh mục từ vựng học sinh được học' })
  listStudentCategories(
    @Req() req: AuthenticatedRequest,
    @Query('classId') classId?: string,
  ) {
    return this.vocabularyUseCases.listStudentCategories(req.user.id, classId);
  }

  @Get('student/classes/:classId/categories')
  @Roles(Role.STUDENT)
  @ApiOperation({ summary: 'Danh mục từ vựng theo lớp học của học sinh' })
  listStudentClassCategories(
    @Req() req: AuthenticatedRequest,
    @Param('classId') classId: string,
  ) {
    return this.vocabularyUseCases.listStudentCategories(req.user.id, classId);
  }

  @Post('student/words/:wordId/review')
  @Roles(Role.STUDENT)
  @ApiOperation({ summary: 'Lưu mức độ ghi nhớ từ vựng của học sinh' })
  reviewWord(
    @Req() req: AuthenticatedRequest,
    @Param('wordId') wordId: string,
    @Body() reviewDto: ReviewVocabularyDto,
  ) {
    return this.vocabularyUseCases.reviewWord(
      req.user.id,
      wordId,
      reviewDto.difficulty,
      reviewDto.sentence,
    );
  }

  @Post('student/words/:wordId/sentence-submissions')
  @Roles(Role.STUDENT)
  @ApiOperation({ summary: 'Học sinh đặt câu với một từ vựng' })
  submitSentence(
    @Req() req: AuthenticatedRequest,
    @Param('wordId') wordId: string,
    @Body() submitDto: SubmitVocabularySentenceDto,
  ) {
    return this.vocabularyUseCases.submitSentence(
      req.user.id,
      wordId,
      submitDto.sentence,
    );
  }

  @Get('student/categories/:categoryId/sentence-submissions')
  @Roles(Role.STUDENT)
  @ApiOperation({
    summary: 'Các câu đặt và nhận xét của học sinh theo danh mục',
  })
  listStudentSentenceSubmissions(
    @Req() req: AuthenticatedRequest,
    @Param('categoryId') categoryId: string,
  ) {
    return this.vocabularyUseCases.listStudentSentenceSubmissions(
      req.user.id,
      categoryId,
    );
  }

  @Post('categories')
  @Roles(Role.TEACHER)
  @ApiOperation({ summary: 'Tạo danh mục từ vựng' })
  createCategory(
    @Req() req: AuthenticatedRequest,
    @Body() createCategoryDto: CreateVocabularyCategoryDto,
  ) {
    return this.vocabularyUseCases.createCategory(
      req.user.id,
      createCategoryDto,
    );
  }

  @Get('categories')
  @Roles(Role.TEACHER)
  @ApiOperation({ summary: 'Danh mục từ vựng của giáo viên' })
  listTeacherCategories(@Req() req: AuthenticatedRequest) {
    return this.vocabularyUseCases.listTeacherCategories(req.user.id);
  }

  @Get('categories/:categoryId')
  @Roles(Role.TEACHER, Role.STUDENT)
  @ApiOperation({ summary: 'Chi tiết danh mục từ vựng' })
  getCategoryDetail(
    @Req() req: AuthenticatedRequest,
    @Param('categoryId') categoryId: string,
  ) {
    return this.vocabularyUseCases.getCategoryDetail(
      req.user.id,
      req.user.role,
      categoryId,
    );
  }

  @Get('categories/:categoryId/sentence-interactions')
  @Roles(Role.TEACHER)
  @ApiOperation({ summary: 'Tương tác đặt câu của học sinh trong danh mục' })
  listTeacherSentenceInteractions(
    @Req() req: AuthenticatedRequest,
    @Param('categoryId') categoryId: string,
  ) {
    return this.vocabularyUseCases.listTeacherSentenceInteractions(
      req.user.id,
      categoryId,
    );
  }

  @Patch('categories/:categoryId')
  @Roles(Role.TEACHER)
  @ApiOperation({ summary: 'Cập nhật danh mục từ vựng' })
  updateCategory(
    @Req() req: AuthenticatedRequest,
    @Param('categoryId') categoryId: string,
    @Body() updateCategoryDto: UpdateVocabularyCategoryDto,
  ) {
    return this.vocabularyUseCases.updateCategory(
      req.user.id,
      categoryId,
      updateCategoryDto,
    );
  }

  @Delete('categories/:categoryId')
  @Roles(Role.TEACHER)
  @ApiOperation({ summary: 'Xóa danh mục từ vựng' })
  deleteCategory(
    @Req() req: AuthenticatedRequest,
    @Param('categoryId') categoryId: string,
  ) {
    return this.vocabularyUseCases.deleteCategory(req.user.id, categoryId);
  }

  @Put('categories/:categoryId/classes')
  @Roles(Role.TEACHER)
  @ApiOperation({ summary: 'Cập nhật lớp học được học danh mục từ vựng' })
  assignClasses(
    @Req() req: AuthenticatedRequest,
    @Param('categoryId') categoryId: string,
    @Body() assignDto: AssignVocabularyClassesDto,
  ) {
    return this.vocabularyUseCases.assignClasses(
      req.user.id,
      categoryId,
      assignDto.classIds,
    );
  }

  @Post('categories/:categoryId/import')
  @Roles(Role.TEACHER)
  @UseInterceptors(FileInterceptor('file'))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Import danh sách từ vựng từ Excel' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary' },
      },
    },
  })
  importWords(
    @Req() req: AuthenticatedRequest,
    @Param('categoryId') categoryId: string,
    @UploadedFile() file: Express.Multer.File,
    @Body('duplicateMode') duplicateMode?: string,
  ) {
    if (!file) {
      throw new BadRequestException('Vui lòng chọn file Excel');
    }

    return this.vocabularyUseCases.importWords(
      req.user.id,
      categoryId,
      file,
      duplicateMode,
    );
  }

  @Post('categories/:categoryId/words')
  @Roles(Role.TEACHER)
  @ApiOperation({ summary: 'Tạo một từ vựng trong danh mục' })
  createWord(
    @Req() req: AuthenticatedRequest,
    @Param('categoryId') categoryId: string,
    @Body() createWordDto: CreateVocabularyWordDto,
  ) {
    return this.vocabularyUseCases.createWord(
      req.user.id,
      categoryId,
      createWordDto,
    );
  }

  @Patch('words/:wordId')
  @Roles(Role.TEACHER)
  @ApiOperation({ summary: 'Cập nhật một từ vựng đã import' })
  updateWord(
    @Req() req: AuthenticatedRequest,
    @Param('wordId') wordId: string,
    @Body() updateWordDto: UpdateVocabularyWordDto,
  ) {
    return this.vocabularyUseCases.updateWord(
      req.user.id,
      wordId,
      updateWordDto,
    );
  }

  @Patch('sentence-submissions/:submissionId/review')
  @Roles(Role.TEACHER)
  @ApiOperation({ summary: 'Giáo viên nhận xét câu đặt của học sinh' })
  reviewSentenceSubmission(
    @Req() req: AuthenticatedRequest,
    @Param('submissionId') submissionId: string,
    @Body() reviewDto: ReviewVocabularySentenceDto,
  ) {
    return this.vocabularyUseCases.reviewSentenceSubmission(
      req.user.id,
      submissionId,
      reviewDto.feedback,
    );
  }
}
