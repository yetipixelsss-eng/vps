import { ApiProperty } from '@nestjs/swagger';
import { IsDefined } from 'class-validator';

export class UpdateSystemSettingDto {
  @ApiProperty({ description: 'New JSON value for the system setting' })
  @IsDefined()
  value!: string | number | boolean;
}
