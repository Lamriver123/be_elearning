import {
  Body,
  Controller,
  Post,
  Req,
  Res,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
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
import { AiService } from './ai.service';
import { GenerateVocabularyDto } from './dto/generate-vocabulary.dto.js';

@ApiTags('AI')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Post('generate-vocabulary-excel')
  @Roles(Role.TEACHER)
  @ApiOperation({
    summary: 'AI tạo file Excel danh sách từ vựng theo mẫu import',
  })
  @ApiResponse({
    status: 200,
    description: 'File Excel chứa từ vựng đã được AI tra cứu',
  })
  async generateVocabularyExcel(
    @Req() _req: AuthenticatedRequest,
    @Body() dto: GenerateVocabularyDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const buffer = await this.aiService.generateVocabularyExcel(dto.words);

    response.set({
      'Content-Type':
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition':
        'attachment; filename="ai-vocabulary-list.xlsx"',
      'Content-Length': buffer.length,
    });

    return new StreamableFile(buffer);
  }
}
