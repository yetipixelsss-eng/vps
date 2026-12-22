import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  ValidateNested,
} from 'class-validator';

export const ORDER_STATUSES = [
  'Pending Confirmation',
  'Confirmed',
  'Supplier Assigned',
  'Production Pending',
  'Production Started',
  'Production In Progress',
  'Production Completed',
  'Quality Inspection',
  'Inspection Passed',
  'Rework Required',
  'Packaging',
  'Ready for Dispatch',
  'Dispatched',
  'Delivered',
  'Closed',
] as const;

export const BUYER_VISIBLE_ORDER_STATUSES = new Set<string>([
  'Confirmed',
  'Production Started',
  'Production Completed',
  'Inspection Passed',
  'Packaging',
  'Ready for Dispatch',
  'Dispatched',
  'Delivered',
]);

export class SupplierAllocationDto {
  @ApiProperty() @IsUUID() quotationItemId!: string;
  @ApiPropertyOptional() @IsUUID() @IsOptional() supplierId?: string;
}

export class ConfirmOrderFromQuotationDto {
  @ApiProperty() @IsUUID() quotationId!: string;
  @ApiProperty({ example: 'PO-NL-2026-8841' }) @IsString() @IsNotEmpty() buyerPoReference!: string;
  @ApiProperty({ example: 'Hamburg Port, Germany' }) @IsString() @IsNotEmpty() deliveryDestination!: string;
  @ApiProperty({ example: 'FOB Mundra' }) @IsString() @IsNotEmpty() incoterms!: string;
  @ApiProperty({ example: '30% Advance, 70% against BL' }) @IsString() @IsNotEmpty() paymentTerms!: string;

  @ApiProperty({
    example: true,
    description: 'Mandatory Commercial Control confirmation (BRD §9.6)',
  })
  @IsBoolean()
  commercialTermsConfirmed!: boolean;

  @ApiProperty({
    example: true,
    description: 'Mandatory Supplier availability verification (BRD §9.6)',
  })
  @IsBoolean()
  supplierAvailabilityConfirmed!: boolean;

  @ApiPropertyOptional({ example: '2026-10-15' }) @IsDateString() @IsOptional() productionDeadline?: string;
  @ApiPropertyOptional() @IsString() @IsOptional() orderRemarks?: string;
  @ApiPropertyOptional() @IsString() @IsOptional() internalNotes?: string;
  @ApiPropertyOptional() @IsString() @IsOptional() idempotencyKey?: string;

  @ApiPropertyOptional({ type: [SupplierAllocationDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SupplierAllocationDto)
  @IsOptional()
  supplierAllocations?: SupplierAllocationDto[];
}

export class UpdateOrderStatusDto {
  @ApiProperty({ enum: ORDER_STATUSES })
  @IsIn(ORDER_STATUSES)
  status!: (typeof ORDER_STATUSES)[number];

  @ApiPropertyOptional({ example: 'Production batch started at Jaipur unit' })
  @IsString()
  @IsOptional()
  milestoneTitle?: string;

  @ApiPropertyOptional() @IsString() @IsOptional() notes?: string;
  @ApiPropertyOptional() @IsBoolean() @IsOptional() isBuyerVisible?: boolean;
}

export class AttachOrderDocumentDto {
  @ApiProperty({
    example: 'Commercial Invoice',
    enum: [
      'Commercial Invoice',
      'Packing List',
      'Bill of Lading',
      'Air Waybill',
      'Certificate of Origin',
      'Inspection Certificate',
      'Buyer PO',
      'Other',
    ],
  })
  @IsString()
  @IsNotEmpty()
  documentType!: string;

  @ApiProperty({ example: 'Commercial Invoice #INV-2026-01' })
  @IsString()
  @IsNotEmpty()
  title!: string;

  @ApiProperty() @IsString() @IsNotEmpty() fileUrl!: string;
  @ApiPropertyOptional() @IsString() @IsOptional() mimeType?: string;
  @ApiPropertyOptional({ default: false }) @IsBoolean() @IsOptional() isBuyerVisible?: boolean;
}
