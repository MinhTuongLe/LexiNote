import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateDashboardWordDto {
  @ApiProperty({ example: 'serendipity' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  word!: string;

  @ApiProperty({ example: 'sự tình cờ may mắn' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  meaningVi!: string;

  @ApiPropertyOptional({ example: 'noun' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  type?: string;

  @ApiPropertyOptional({ example: 'They met by serendipity.' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  example?: string;

  @ApiPropertyOptional({ example: '/ˌser.ənˈdip.ə.ti/' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  phonetic?: string;

  @ApiPropertyOptional({
    example: 'https://cdn.example.com/audio/serendipity.mp3',
  })
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  audioUrl?: string;

  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  ownerId?: number;
}

export class UpdateDashboardWordDto {
  @ApiPropertyOptional({ example: 'serendipity' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  word?: string;

  @ApiPropertyOptional({ example: 'sự tình cờ may mắn' })
  @IsOptional()
  @IsString()
  meaningVi?: string;

  @ApiPropertyOptional({ example: 'noun' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  type?: string;

  @ApiPropertyOptional({ example: 'They met by serendipity.' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  example?: string;

  @ApiPropertyOptional({ example: '/ˌser.ənˈdip.ə.ti/' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  phonetic?: string;

  @ApiPropertyOptional({
    example: 'https://cdn.example.com/audio/serendipity.mp3',
  })
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  audioUrl?: string;
}
