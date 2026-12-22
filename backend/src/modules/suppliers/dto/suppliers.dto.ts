import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Min,
} from 'class-validator';

export class CreateSupplierDto {
  @ApiProperty({ example: 'Jaipur Artisans Exports Pvt. Ltd.' })
  @IsString()
  @IsNotEmpty()
  companyName!: string;

  @ApiProperty({ example: 'Vikram Singh' })
  @IsString()
  @IsNotEmpty()
  contactPerson!: string;

  @ApiPropertyOptional({ example: 'vikram@jaipurartisans.in' })
  @IsString()
  @IsOptional()
  email?: string;

  @ApiPropertyOptional({ example: '+91 98290 11223' })
  @IsString()
  @IsOptional()
  phone?: string;

  @ApiPropertyOptional({ example: 'Sitapura Industrial Area, Phase II' })
  @IsString()
  @IsOptional()
  address?: string;

  @ApiPropertyOptional({ example: 'Jaipur' })
  @IsString()
  @IsOptional()
  city?: string;

  @ApiPropertyOptional({ example: 'Rajasthan' })
  @IsString()
  @IsOptional()
  state?: string;

  @ApiPropertyOptional({ default: 'India' })
  @IsString()
  @IsOptional()
  country?: string;

  @ApiPropertyOptional({ type: [String], example: ['Home Décor', 'Lighting'] })
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  productCategories?: string[];

  @ApiPropertyOptional({ example: '15,000 units/month' })
  @IsString()
  @IsOptional()
  manufacturingCapacity?: string;

  @ApiPropertyOptional({ example: 100 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @IsOptional()
  moq?: number;

  @ApiPropertyOptional({ example: '30% Advance, 70% against BL' })
  @IsString()
  @IsOptional()
  paymentTerms?: string;

  @ApiPropertyOptional({ example: 45 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @IsOptional()
  leadTimeDays?: number;

  @ApiPropertyOptional({ enum: ['Active', 'Inactive'], default: 'Active' })
  @IsIn(['Active', 'Inactive'])
  @IsOptional()
  status?: 'Active' | 'Inactive';

  @ApiPropertyOptional({ example: 'Verified brass & wood handicraft factory' })
  @IsString()
  @IsOptional()
  internalRemarks?: string;

  @ApiPropertyOptional({ description: 'Uploaded Supplier IP declaration document URL' })
  @IsString()
  @IsOptional()
  ipDeclarationUrl?: string;
}

export class UpdateSupplierDto {
  @IsString() @IsOptional() companyName?: string;
  @IsString() @IsOptional() contactPerson?: string;
  @IsString() @IsOptional() email?: string;
  @IsString() @IsOptional() phone?: string;
  @IsString() @IsOptional() address?: string;
  @IsString() @IsOptional() city?: string;
  @IsString() @IsOptional() state?: string;
  @IsString() @IsOptional() country?: string;
  @IsArray() @IsString({ each: true }) @IsOptional() productCategories?: string[];
  @IsString() @IsOptional() manufacturingCapacity?: string;
  @Type(() => Number) @IsInt() @Min(1) @IsOptional() moq?: number;
  @IsString() @IsOptional() paymentTerms?: string;
  @Type(() => Number) @IsInt() @Min(1) @IsOptional() leadTimeDays?: number;
  @IsIn(['Active', 'Inactive']) @IsOptional() status?: 'Active' | 'Inactive';
  @IsString() @IsOptional() internalRemarks?: string;
  @IsString() @IsOptional() ipDeclarationUrl?: string;
}

export class CreateSupplierQuotationDto {
  @ApiProperty()
  @IsUUID()
  supplierId!: string;

  @ApiProperty({ example: 12.5 })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  sourcePrice!: number;

  @ApiPropertyOptional({ example: 11.2 })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @IsOptional()
  negotiatedPrice?: number;

  @ApiPropertyOptional({ default: 'USD' })
  @IsString()
  @IsOptional()
  currency?: string;

  @ApiPropertyOptional({ example: 200 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @IsOptional()
  moq?: number;

  @ApiPropertyOptional({ example: 35 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @IsOptional()
  leadTimeDays?: number;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  documentUrl?: string;

  @ApiPropertyOptional({ default: false })
  @IsBoolean()
  @IsOptional()
  isPreferred?: boolean;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  notes?: string;
}
