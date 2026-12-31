import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MinLength,
} from 'class-validator';
import { RoleCode } from '../../../common/constants/roles.enum';
import {
  PASSWORD_MIN_LENGTH,
  PASSWORD_PATTERN,
} from '../../../common/validation/password-policy';

export class CreateInternalUserDto {
  @ApiProperty({ example: 'Rohan Sharma' })
  @IsString()
  @IsNotEmpty()
  fullName!: string;

  @ApiProperty({ example: 'rohan@vps-sourcing.com' })
  @IsEmail()
  email!: string;

  @ApiPropertyOptional({ example: '+91 98100 00001' })
  @IsString()
  @IsOptional()
  phone?: string;

  @ApiProperty({ enum: RoleCode, example: RoleCode.SALES_MANAGER })
  @IsEnum(RoleCode)
  role!: RoleCode;

  @ApiProperty({ example: 'StaffPass@2026', minLength: PASSWORD_MIN_LENGTH })
  @IsString()
  @MinLength(PASSWORD_MIN_LENGTH)
  @Matches(PASSWORD_PATTERN, {
    message: 'password must contain at least one letter and one number',
  })
  password!: string;

  @ApiPropertyOptional({ description: 'Optional company UUID (defaults to VPS internal company)' })
  @IsUUID()
  @IsOptional()
  companyId?: string;

  @ApiPropertyOptional({ description: 'Required supplier UUID when creating a supplier account' })
  @IsUUID()
  @IsOptional()
  supplierId?: string;
}

export class UpdateUserRoleDto {
  @ApiProperty({ enum: RoleCode })
  @IsEnum(RoleCode)
  role!: RoleCode;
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
