import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MinLength,
} from 'class-validator';
import { RoleCode } from '../../../common/constants/roles.enum';

export class CreateInternalUserDto {
  @ApiProperty({ example: 'Rohan Sharma' })
  @IsString()
  @IsNotEmpty()
  fullName: string;

  @ApiProperty({ example: 'rohan@vps-sourcing.com' })
  @IsEmail()
  email: string;

  @ApiPropertyOptional({ example: '+91 98100 00001' })
  @IsString()
  @IsOptional()
  phone?: string;

  @ApiProperty({ enum: RoleCode, example: RoleCode.SALES_MANAGER })
  @IsEnum(RoleCode)
  role: RoleCode;

  @ApiProperty({ example: 'StaffPass@2026', minLength: 8 })
  @IsString()
  @MinLength(8)
  password: string;

  @ApiPropertyOptional({ description: 'Optional company UUID (defaults to VPS internal company)' })
  @IsUUID()
  @IsOptional()
  companyId?: string;
}

export class UpdateUserRoleDto {
  @ApiProperty({ enum: RoleCode })
  @IsEnum(RoleCode)
  role: RoleCode;
}

export class UpdateUserStatusDto {
  @ApiPropertyOptional()
  @IsBoolean()
  @IsOptional()
  isActive?: boolean;

  @ApiPropertyOptional()
  @IsBoolean()
  @IsOptional()
  isApproved?: boolean;
}
