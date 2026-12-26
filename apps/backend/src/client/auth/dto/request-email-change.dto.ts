import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class RequestEmailChangeDto {
  @ApiProperty({ example: 'new-email@example.com' })
  @IsEmail({}, { message: 'Invalid email address' })
  @MaxLength(255)
  newEmail: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  currentPassword: string;
}
