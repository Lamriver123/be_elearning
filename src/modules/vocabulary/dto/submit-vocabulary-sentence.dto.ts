import { IsString, MaxLength, MinLength } from 'class-validator';

export class SubmitVocabularySentenceDto {
  @IsString()
  @MinLength(3)
  @MaxLength(1000)
  sentence: string;
}
