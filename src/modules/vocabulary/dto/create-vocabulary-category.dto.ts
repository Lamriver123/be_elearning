import { IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateVocabularyCategoryDto {
  @IsString()
  @MaxLength(120)
  name: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;
}
