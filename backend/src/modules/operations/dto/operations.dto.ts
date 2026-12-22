import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Min,
} from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination.dto';

export const DEVELOPMENT_STATUSES = [
  'New Requirement',
  'Research',
  'Supplier Identified',
  'Development Started',
  'Sample in Progress',
  'Sample Submitted',
  'Buyer Review',
  'Approved',
  'Rejected',
  'On Hold',
] as const;

export const INSPECTION_OUTCOMES = [
  'Pending',
  'Passed',
  'Passed with Observations',
  'Failed',
  'Reinspection Required',
] as const;

export const SHIPMENT_STATUSES = [
  'Pending',
  'Booked',
  'Dispatched',
  'In Transit',
  'Arrived',
  'Delivered',
] as const;

export class DashboardFilterDto {
  @ApiPropertyOptional({ example: '2026-01-01' }) @IsDateString() @IsOptional() from?: string;
  @ApiPropertyOptional({ example: '2026-12-31' }) @IsDateString() @IsOptional() to?: string;
}

export class OperationsOrderListQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional()
  @IsUUID()
  @IsOptional()
  orderId?: string;
}

export class CreateDevelopmentDto {
  @ApiProperty({ example: 'Custom Fluted Brass Planter' }) @IsString() @IsNotEmpty() title!: string;
  @ApiPropertyOptional() @IsUUID() @IsOptional() buyerCompanyId?: string;
  @ApiPropertyOptional() @IsUUID() @IsOptional() referenceProductId?: string;
  @ApiPropertyOptional() @IsUUID() @IsOptional() merchandiserUserId?: string;
  @ApiPropertyOptional() @IsUUID() @IsOptional() supplierId?: string;
  @ApiPropertyOptional() @IsString() @IsOptional() material?: string;
  @ApiPropertyOptional() @IsString() @IsOptional() finish?: string;
  @ApiPropertyOptional() @IsString() @IsOptional() dimensions?: string;
  @ApiPropertyOptional() @IsString() @IsOptional() specifications?: string;
  @ApiPropertyOptional({ type: [String] }) @IsArray() @IsString({ each: true }) @IsOptional() drawingsImages?: string[];
  @ApiPropertyOptional() @IsString() @IsOptional() sampleStatus?: string;
}

export class UpdateDevelopmentDto {
  @ApiPropertyOptional({ enum: DEVELOPMENT_STATUSES })
  @IsIn(DEVELOPMENT_STATUSES)
  @IsOptional()
  status?: (typeof DEVELOPMENT_STATUSES)[number];

  @IsString() @IsOptional() sampleStatus?: string;
  @IsBoolean() @IsOptional() buyerApproved?: boolean;
  @IsString() @IsOptional() supplierCommunication?: string;
  @IsUUID() @IsOptional() merchandiserUserId?: string;
  @IsUUID() @IsOptional() supplierId?: string;
}

export class ConvertDevToProductDto {
  @ApiProperty({ example: 'VPS-DEV-001' }) @IsString() @IsNotEmpty() vpsSku!: string;
  @ApiProperty() @IsUUID() categoryId!: string;
}

export class CreateInspectionDto {
  @ApiProperty() @IsUUID() orderId!: string;
  @ApiPropertyOptional() @IsUUID() @IsOptional() productId?: string;
  @ApiPropertyOptional() @IsDateString() @IsOptional() inspectionDate?: string;
  @ApiProperty({ example: 100 }) @Type(() => Number) @IsInt() @Min(1) inspectedQuantity!: number;
  @ApiPropertyOptional() @IsString() @IsOptional() defectsFound?: string;
  @ApiPropertyOptional() @IsString() @IsOptional() correctiveActions?: string;
  @ApiPropertyOptional({ enum: INSPECTION_OUTCOMES, default: 'Pending' }) @IsIn(INSPECTION_OUTCOMES) @IsOptional() outcome?: (typeof INSPECTION_OUTCOMES)[number];
  @ApiPropertyOptional({ type: [String] }) @IsArray() @IsString({ each: true }) @IsOptional() images?: string[];
  @ApiPropertyOptional() @IsString() @IsOptional() reportUrl?: string;
  @ApiPropertyOptional() @IsString() @IsOptional() notes?: string;
}

export class UpdateInspectionDto {
  @IsIn(INSPECTION_OUTCOMES) @IsOptional() outcome?: (typeof INSPECTION_OUTCOMES)[number];
  @IsString() @IsOptional() defectsFound?: string;
  @IsString() @IsOptional() correctiveActions?: string;
  @IsString() @IsOptional() reportUrl?: string;
  @IsString() @IsOptional() notes?: string;
}

export class CreateShipmentDto {
  @ApiProperty() @IsUUID() orderId!: string;
  @ApiProperty({ example: 'Hamburg Port, Germany' }) @IsString() @IsNotEmpty() destination!: string;
  @ApiPropertyOptional() @IsDateString() @IsOptional() estimatedDispatchDate?: string;
  @ApiPropertyOptional() @IsDateString() @IsOptional() actualDispatchDate?: string;
  @ApiPropertyOptional({ example: 'Maersk Line' }) @IsString() @IsOptional() carrierName?: string;
  @ApiPropertyOptional({ example: 'MSKU9021844' }) @IsString() @IsOptional() trackingNumber?: string;
  @ApiPropertyOptional({ enum: SHIPMENT_STATUSES, default: 'Pending' }) @IsIn(SHIPMENT_STATUSES) @IsOptional() status?: (typeof SHIPMENT_STATUSES)[number];
  @ApiPropertyOptional() @IsString() @IsOptional() notes?: string;
}

export class UpdateShipmentDto {
  @IsIn(SHIPMENT_STATUSES) @IsOptional() status?: (typeof SHIPMENT_STATUSES)[number];
  @IsDateString() @IsOptional() actualDispatchDate?: string;
  @IsString() @IsOptional() carrierName?: string;
  @IsString() @IsOptional() trackingNumber?: string;
  @IsString() @IsOptional() notes?: string;
}
