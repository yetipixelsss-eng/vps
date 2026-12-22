import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Min,
  ValidateNested,
} from 'class-validator';

export class QuotationItemInputDto {
  @ApiPropertyOptional() @IsUUID() @IsOptional() rfqItemId?: string;
  @ApiPropertyOptional() @IsUUID() @IsOptional() productId?: string;
  @ApiProperty({ example: 'VPS-HD-001' }) @IsString() @IsNotEmpty() vpsSku!: string;
  @ApiProperty({ example: 'Hand-Hammered Brass Vase' }) @IsString() @IsNotEmpty() productDescription!: string;
  @ApiPropertyOptional() @IsString() @IsOptional() material?: string;
  @ApiPropertyOptional() @IsString() @IsOptional() dimensions?: string;
  @ApiPropertyOptional() @IsString() @IsOptional() thumbnailUrl?: string;
  @ApiProperty({ example: 250 }) @Type(() => Number) @IsInt() @Min(1) quotedQuantity!: number;
  @ApiPropertyOptional({ example: 100 }) @Type(() => Number) @IsInt() @Min(1) @IsOptional() moq?: number;
  @ApiProperty({ example: 16.5 }) @Type(() => Number) @IsNumber() @Min(0) unitPrice!: number;
  @ApiPropertyOptional({ default: 'USD' }) @IsString() @IsOptional() currency?: string;
  @ApiPropertyOptional({ example: '35-45 days' }) @IsString() @IsOptional() leadTime?: string;
  @ApiPropertyOptional() @IsString() @IsOptional() remarks?: string;
}

export class CreateQuotationDto {
  @ApiPropertyOptional() @IsUUID() @IsOptional() rfqId?: string;
  @ApiPropertyOptional() @IsUUID() @IsOptional() customSourcingId?: string;
  @ApiProperty() @IsUUID() buyerCompanyId!: string;
  @ApiPropertyOptional({ default: 'USD' }) @IsString() @IsOptional() currency?: string;
  @ApiPropertyOptional({ example: 'FOB Mundra' }) @IsString() @IsOptional() incoterms?: string;
  @ApiPropertyOptional({ example: '30% Advance, 70% against BL' }) @IsString() @IsOptional() paymentTerms?: string;
  @ApiPropertyOptional({ example: 'Export worthy 5-ply master cartons' }) @IsString() @IsOptional() packagingConditions?: string;
  @ApiPropertyOptional() @IsString() @IsOptional() generalRemarks?: string;
  @ApiPropertyOptional({ example: '2027-01-15' }) @IsDateString() @IsOptional() validUntil?: string;

  @ApiProperty({ type: [QuotationItemInputDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => QuotationItemInputDto)
  items!: QuotationItemInputDto[];
}

export class ReviseQuotationDto {
  @ApiPropertyOptional({ example: 'Updated FOB pricing for 500 units tier' })
  @IsString()
  @IsOptional()
  revisionReason?: string;

  @ApiPropertyOptional() @IsString() @IsOptional() currency?: string;
  @ApiPropertyOptional() @IsString() @IsOptional() incoterms?: string;
  @ApiPropertyOptional() @IsString() @IsOptional() paymentTerms?: string;
  @ApiPropertyOptional() @IsString() @IsOptional() packagingConditions?: string;
  @ApiPropertyOptional() @IsString() @IsOptional() generalRemarks?: string;
  @ApiPropertyOptional() @IsDateString() @IsOptional() validUntil?: string;

  @ApiProperty({ type: [QuotationItemInputDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => QuotationItemInputDto)
  items!: QuotationItemInputDto[];
}

export class BuyerQuotationLineResponseDto {
  @ApiProperty() @IsUUID() itemId!: string;

  @ApiProperty({ enum: ['Approved', 'Rejected', 'Revision Requested'] })
  @IsIn(['Approved', 'Rejected', 'Revision Requested'])
  decision!: 'Approved' | 'Rejected' | 'Revision Requested';

  @ApiPropertyOptional() @Type(() => Number) @IsInt() @Min(1) @IsOptional() confirmedQuantity?: number;
  @ApiPropertyOptional() @IsString() @IsOptional() comment?: string;
}

export class RespondQuotationDto {
  @ApiProperty({ type: [BuyerQuotationLineResponseDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => BuyerQuotationLineResponseDto)
  decisions!: BuyerQuotationLineResponseDto[];
}
