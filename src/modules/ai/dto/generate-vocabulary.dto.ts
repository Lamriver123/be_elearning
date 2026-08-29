import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsString,
} from 'class-validator';

export class GenerateVocabularyDto {
  @ApiProperty({
    description: 'Danh sách từ vựng cần AI tra cứu và tạo Excel',
    example: ['apple', 'book', 'characteristic'],
    minItems: 1,
    maxItems: 50,
  })
  @IsArray()
  @ArrayMinSize(1, { message: 'Vui lòng nhập ít nhất 1 từ vựng' })
  @ArrayMaxSize(50, { message: 'Tối đa 50 từ mỗi lần tạo' })
  @IsString({ each: true, message: 'Mỗi từ vựng phải là chuỗi văn bản' })
  words: string[];
}
