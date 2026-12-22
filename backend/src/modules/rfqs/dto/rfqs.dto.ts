import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsEmail,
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

export const RFQ_STATUSES = [
  'Draft',
  'Submitted',
  'Under Review',
  'Supplier Enquiry',
  'Quotation Preparation',
  'Quotation Sent',
  'Revision Requested',
  'Approved',
  'Rejected',
  'Converted',
  'Closed',
] as const;

export const CUSTOM_SOURCING_STATUSES = [
  'Submitted',
  'Under Review',
  'Sourcing in Progress',
  'Supplier Identified',
  'Sample / Development',
  'Quotation Preparation',
  'Quotation Sent',
  'Closed',
] as const;

export class RfqItemInputDto {
  @ApiProperty()
  @IsUUID()
  productId!: string;

  @ApiProperty({ example: 250 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  quantity!: number;

  @ApiPropertyOptional({ example: 14.5 })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @IsOptional()
  targetPrice?: number;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  notes?: string;
}

export class ReferenceFileDto {
  @ApiProperty() @IsString() @IsNotEmpty() url!: string;
  @ApiProperty() @IsString() @IsNotEmpty() originalName!: string;
  @ApiPropertyOptional() @IsString() @IsOptional() mimeType?: string;
}

export class CreateRfqDto {
  @ApiPropertyOptional({ example: 'Elena Rostova' })
  @IsString()
  @IsOptional()
  contactPerson?: string;

  @ApiPropertyOptional({ example: 'elena@nordicliving.de' })
  @IsEmail()
  @IsOptional()
  email?: string;

  @ApiProperty({ example: 'Germany' })
  @IsString()
  @IsNotEmpty()
  destinationCountry!: string;

  @ApiPropertyOptional({ example: '2026-09-30' })
  @IsDateString()
  @IsOptional()
  requiredDeliveryDate?: string;

  @ApiPropertyOptional() @IsString() @IsOptional() customizationRequirements?: string;
  @ApiPropertyOptional() @IsString() @IsOptional() packagingRequirements?: string;
  @ApiPropertyOptional() @IsString() @IsOptional() comments?: string;

  @ApiPropertyOptional({ enum: ['Draft', 'Submitted'], default: 'Submitted' })
  @IsIn(['Draft', 'Submitted'])
  @IsOptional()
  status?: 'Draft' | 'Submitted';

  @ApiProperty({ type: [RfqItemInputDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => RfqItemInputDto)
  items!: RfqItemInputDto[];

  @ApiPropertyOptional({ type: [ReferenceFileDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ReferenceFileDto)
  @IsOptional()
  referenceFiles?: ReferenceFileDto[];

  @ApiPropertyOptional({ description: 'Optional idempotency key to prevent duplicate RFQs' })
  @IsString()
  @IsOptional()
  idempotencyKey?: string;
}

export class AssignRfqDto {
  @ApiProperty()
  @IsUUID()
  assignedToUserId!: string;
}

export class UpdateRfqStatusDto {
  @ApiProperty({ enum: RFQ_STATUSES })
  @IsIn(RFQ_STATUSES)
  status!: (typeof RFQ_STATUSES)[number];

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  remarks?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  internalNotes?: string;
}

export class CreateCustomSourcingDto {
  @ApiProperty({ example: 'Hand-woven rattan pendant light 45cm diameter' })
  @IsString()
  @IsNotEmpty()
  productDescription!: string;

  @ApiPropertyOptional({ example: 'Natural Cane / Rattan' })
  @IsString()
  @IsOptional()
  materialPreference?: string;

  @ApiPropertyOptional({ example: '45 x 45 x 35 cm' })
  @IsString()
  @IsOptional()
  dimensions?: string;

  @ApiPropertyOptional({ example: 'Matte Natural Lacquer' })
  @IsString()
  @IsOptional()
  finishPreference?: string;

  @ApiPropertyOptional({ example: 300 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @IsOptional()
  estimatedQuantity?: number;

  @ApiPropertyOptional({ example: 18.0 })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @IsOptional()
  targetPrice?: number;

  @ApiProperty({ example: 'Netherlands' })
  @IsString()
  @IsNotEmpty()
  destinationCountry!: string;

  @ApiPropertyOptional() @IsString() @IsOptional() additionalRequirements?: string;

  @ApiPropertyOptional({ type: [ReferenceFileDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ReferenceFileDto)
  @IsOptional()
  referenceFiles?: ReferenceFileDto[];

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  idempotencyKey?: string;
}

export class UpdateCustomSourcingCrmDto {
  @ApiPropertyOptional({ enum: CUSTOM_SOURCING_STATUSES })
  @IsIn(CUSTOM_SOURCING_STATUSES)
  @IsOptional()
  status?: (typeof CUSTOM_SOURCING_STATUSES)[number];

  @ApiPropertyOptional() @IsUUID() @IsOptional() assignedToUserId?: string;
  @ApiPropertyOptional({ type: [String] }) @IsArray() @IsUUID('4', { each: true }) @IsOptional() supplierCandidateIds?: string[];
  @ApiPropertyOptional({ type: [ReferenceFileDto] }) @IsArray() @IsOptional() supplierQuoteFiles?: ReferenceFileDto[];
  @ApiPropertyOptional() @IsString() @IsOptional() internalNotes?: string;
}

export class ConvertCustomSourcingDto {
  @ApiProperty({ description: 'Existing or newly created catalogue product ID to link in the RFQ' })
  @IsUUID()
  productId!: string;

  @ApiPropertyOptional({ example: 300 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @IsOptional()
  quantity?: number;
}
