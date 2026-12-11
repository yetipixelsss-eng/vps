import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsIn, IsOptional, IsString, IsUUID } from 'class-validator';
import { BUYER_BUSINESS_TYPES } from '../../auth/dto/register-buyer.dto';

export class UpdateMyBuyerProfileDto {
  @ApiPropertyOptional() @IsString() @IsOptional() companyName?: string;
  @ApiPropertyOptional() @IsString() @IsOptional() website?: string;
  @ApiPropertyOptional() @IsString() @IsOptional() address?: string;
  @ApiPropertyOptional() @IsString() @IsOptional() country?: string;
  @ApiPropertyOptional() @IsString() @IsOptional() productInterest?: string;
  @ApiPropertyOptional({ enum: BUYER_BUSINESS_TYPES })
  @IsIn(BUYER_BUSINESS_TYPES)
  @IsOptional()
  businessType?: (typeof BUYER_BUSINESS_TYPES)[number];
}

export class UpdateBuyerCrmDto extends UpdateMyBuyerProfileDto {
  @ApiPropertyOptional({ description: 'Assigned VPS account manager user UUID' })
  @IsUUID()
  @IsOptional()
  accountManagerId?: string;

  @ApiPropertyOptional({ description: 'Internal CRM notes (never visible to buyers)' })
  @IsString()
  @IsOptional()
  internalNotes?: string;

  @ApiPropertyOptional()
  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}
