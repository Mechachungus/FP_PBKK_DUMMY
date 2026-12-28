import { Transform } from 'class-transformer';
import { IsString, MaxLength, MinLength } from 'class-validator';
import { sanitizeText } from '../../common/sanitize.util';

export class CreateCategoryDto {
  @Transform(({ value }) => sanitizeText(value))
  @IsString()
  @MinLength(2)
  @MaxLength(60)
  name: string;
}
