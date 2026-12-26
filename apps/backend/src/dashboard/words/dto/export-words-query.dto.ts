import { Transform } from 'class-transformer';
import { IsEnum, IsIn, IsInt, IsOptional, IsString } from 'class-validator';
import { ModerationStatus } from '@prisma/client';

export class ExportWordsQueryDto {
  @IsOptional()
  @IsIn(['csv', 'json'])
  format?: 'csv' | 'json';

  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsString()
  type?: string;

  @IsOptional()
  @Transform((params) =>
    params.value !== undefined && params.value !== null && params.value !== ''
      ? Number(params.value)
      : undefined,
  )
  @IsInt()
  ownerId?: number;

  @IsOptional()
  @IsEnum(ModerationStatus)
  moderationStatus?: ModerationStatus;
}
