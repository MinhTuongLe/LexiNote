import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
  Validate,
  ValidateNested,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export interface CustomWordTypeItem {
  value: string;
  label: string;
  color?: string;
}

function isValidCustomWordTypeList(items: unknown): boolean {
  if (!Array.isArray(items) || items.length > 50) return false;
  return items.every((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return false;
    const candidate = item as Record<string, unknown>;
    const validValue =
      typeof candidate.value === 'string' &&
      candidate.value.trim().length > 0 &&
      candidate.value.length <= 50;
    const validLabel =
      typeof candidate.label === 'string' &&
      candidate.label.trim().length > 0 &&
      candidate.label.length <= 100;
    const validColor =
      candidate.color === undefined ||
      (typeof candidate.color === 'string' && candidate.color.length <= 50);
    return validValue && validLabel && validColor;
  });
}

@ValidatorConstraint({ name: 'isValidWordTypes', async: false })
class IsValidWordTypesConstraint implements ValidatorConstraintInterface {
  validate(value: unknown): boolean {
    if (Array.isArray(value)) {
      return isValidCustomWordTypeList(value);
    }
    if (value && typeof value === 'object') {
      const candidate = value as Record<string, unknown>;
      if (candidate.custom === undefined) return true;
      return isValidCustomWordTypeList(candidate.custom);
    }
    return false;
  }

  defaultMessage(): string {
    return 'wordTypes must be an array of { value, label } objects (max 50)';
  }
}

export class AudioSettingsDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  autoSpeak?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  voiceLang?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0.1)
  @Max(3)
  rate?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(2)
  pitch?: number;
}

export class LearningSettingsDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 31 })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(31)
  monthlyGoalDays?: number;
}

export class NotificationSettingsDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  pushEnabled?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  studyReminderEnabled?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  streakWarningEnabled?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  achievementEnabled?: boolean;

  @ApiPropertyOptional({ minimum: 0, maximum: 23 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(23)
  reminderHour?: number;

  @ApiPropertyOptional({ example: 'Asia/Ho_Chi_Minh' })
  @IsOptional()
  @IsString()
  timezone?: string;
}

export class UpdateSettingsDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  darkTheme?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  soundEnabled?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  flashcardFront?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  language?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  hasSeenGuide?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @Validate(IsValidWordTypesConstraint)
  wordTypes?: CustomWordTypeItem[] | { custom?: CustomWordTypeItem[] };

  @ApiPropertyOptional({ type: AudioSettingsDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => AudioSettingsDto)
  audio?: AudioSettingsDto;

  @ApiPropertyOptional({ type: LearningSettingsDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => LearningSettingsDto)
  learning?: LearningSettingsDto;

  @ApiPropertyOptional({ type: NotificationSettingsDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => NotificationSettingsDto)
  notifications?: NotificationSettingsDto;
}
