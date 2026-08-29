import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';
import { VocabularySentenceRequirement } from '../domain/vocabulary.enums.js';

export class UpdateVocabularyWordDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  orderIndex?: number;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  term?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  wordType?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  phoneticUs?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  phoneticUk?: string | null;

  @IsOptional()
  @IsString()
  audioUsUrl?: string | null;

  @IsOptional()
  @IsString()
  audioUkUrl?: string | null;

  @IsOptional()
  @IsString()
  meaning?: string;

  @IsOptional()
  @IsString()
  example?: string | null;

  @IsOptional()
  @IsString()
  exampleMeaning?: string | null;

  @IsOptional()
  @IsString()
  synonyms?: string | null;

  @IsOptional()
  @IsString()
  antonyms?: string | null;

  @IsOptional()
  @IsEnum(VocabularySentenceRequirement)
  sentenceRequirement?: VocabularySentenceRequirement;
}
