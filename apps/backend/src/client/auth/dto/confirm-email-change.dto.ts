import {
  IsEmail,
  IsOptional,
  IsString,
  Length,
  MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ConfirmEmailChangeDto {
  @ApiProperty({ example: 'new-email@example.com' })
  @IsEmail({}, { message: 'Invalid email address' })
  @MaxLength(255)
  newEmail: string;

  @ApiProperty({ example: '123456' })
  @IsString()
  @Length(6, 6)
  token: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  refreshToken?: string;
}
