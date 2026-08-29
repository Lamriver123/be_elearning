import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { VocabularyReviewDifficulty } from '../domain/vocabulary.enums.js';

export class ReviewVocabularyDto {
  @IsEnum(VocabularyReviewDifficulty)
  difficulty: VocabularyReviewDifficulty;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  sentence?: string;
}
