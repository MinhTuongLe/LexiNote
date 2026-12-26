import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class AddWordRelationDto {
  @ApiProperty({
    description: 'Relation type',
    enum: ['synonym', 'antonym', 'collocation'],
    example: 'synonym',
  })
  @IsString()
  @IsIn(['synonym', 'antonym', 'collocation'])
  type: string;

  @ApiProperty({
    description: 'Related word or phrase',
    example: 'persevering',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  value: string;
}
