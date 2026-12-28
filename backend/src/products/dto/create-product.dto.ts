import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { sanitizeText } from '../../common/sanitize.util';

export class CreateProductDto {
  @Transform(({ value }) => sanitizeText(value))
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  name: string;

  @Transform(({ value }) => sanitizeText(value, true))
  @IsString()
  @MinLength(5)
  @MaxLength(3000)
  description: string;

  @Type(() => Number)
  @IsInt({ message: 'priceIdr must be a whole integer (IDR)' })
  @Min(1, { message: 'priceIdr must be at least 1' })
  priceIdr: number;

  @Type(() => Number)
  @IsInt({ message: 'stock must be a whole integer' })
  @Min(0, { message: 'stock cannot be negative' })
  stock: number;

  @IsString()
  @MinLength(1)
  categoryId: string;

  @IsOptional()
  @Transform(({ value }) => {
    if (value === 'true' || value === true) return true;
    if (value === 'false' || value === false) return false;
    return value;
  })
  @IsBoolean()
  isAvailable?: boolean;
}
