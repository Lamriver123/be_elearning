import { IsArray, IsUUID } from 'class-validator';

export class AssignVocabularyClassesDto {
  @IsArray()
  @IsUUID('4', { each: true })
  classIds: string[];
}
