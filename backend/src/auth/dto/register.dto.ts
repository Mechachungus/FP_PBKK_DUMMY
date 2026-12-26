import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { ROLES, UserRole } from '../../common/constants';
import { sanitizeEmail, sanitizeText } from '../../common/sanitize.util';

export class RegisterDto {
  @Transform(({ value }) => sanitizeEmail(value))
  @IsEmail({}, { message: 'Please provide a valid email address' })
  @MaxLength(255)
  email: string;

  @Transform(({ value }) => sanitizeText(value))
  @IsString()
  @MinLength(2, { message: 'Name must be at least 2 characters' })
  @MaxLength(100)
  name: string;

  @IsString()
  @MinLength(8, { message: 'Password must be at least 8 characters' })
  @MaxLength(128)
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/, {
    message:
      'Password must contain at least one uppercase letter, one lowercase letter, and one number',
  })
  password: string;

  @IsOptional()
  @IsIn(ROLES, { message: 'Role must be either SELLER or CUSTOMER' })
  role?: UserRole;
}
