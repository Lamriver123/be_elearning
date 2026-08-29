import { IsOptional, IsString, MaxLength } from 'class-validator';

export class ReviewVocabularySentenceDto {
  @IsOptional()
  @IsString()
  @MaxLength(1200)
  feedback?: string | null;
}
