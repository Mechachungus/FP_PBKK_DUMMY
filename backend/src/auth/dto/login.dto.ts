import { Transform } from 'class-transformer';
import { IsEmail, IsString, MinLength } from 'class-validator';
import { sanitizeEmail } from '../../common/sanitize.util';

export class LoginDto {
  @Transform(({ value }) => sanitizeEmail(value))
  @IsEmail({}, { message: 'Please provide a valid email address' })
  email: string;

  @IsString()
  @MinLength(1, { message: 'Password is required' })
  password: string;
}
