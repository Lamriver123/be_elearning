import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class SearchClassStudentsDto {
  @ApiProperty({
    description: 'Email hoặc user name của học sinh',
    example: 'student@example.com',
    required: false,
  })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  q?: string;
}
