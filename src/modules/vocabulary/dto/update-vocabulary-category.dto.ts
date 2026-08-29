import { PartialType } from '@nestjs/mapped-types';
import { CreateVocabularyCategoryDto } from './create-vocabulary-category.dto.js';

export class UpdateVocabularyCategoryDto extends PartialType(
  CreateVocabularyCategoryDto,
) {}
