import {
  IsEmail,
  IsString,
  Length,
  MaxLength,
  MinLength,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class ResetPasswordDto {
  @ApiProperty()
  @IsEmail()
  @MaxLength(255)
  email: string;

  @ApiProperty({ example: '000000' })
  @IsString()
  @Length(6, 6)
  resetToken: string;

  @ApiProperty()
  @IsString()
  @MinLength(6)
  @MaxLength(128)
  newPassword: string;
}
