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

export class CreateVocabularyWordDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  orderIndex: number;

  @IsString()
  @MaxLength(255)
  term: string;

  @IsString()
  @MaxLength(120)
  wordType: string;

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

  @IsString()
  meaning: string;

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
