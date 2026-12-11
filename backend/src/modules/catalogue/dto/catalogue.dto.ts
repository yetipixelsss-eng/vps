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
import { PaginationQueryDto } from '../../../common/dto/pagination.dto';

export const PRODUCT_STATUSES = [
  'Draft',
  'Active',
  'Inactive',
  'Discontinued',
  'Under Review',
] as const;

export const DIMENSION_UNITS = ['cm', 'mm', 'inches'] as const;

export class CreateCategoryDto {
  @ApiProperty({ example: 'Table Lamps' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiPropertyOptional({ example: 'table-lamps' })
  @IsString()
  @IsOptional()
  slug?: string;

  @ApiPropertyOptional({ description: 'Parent category UUID for subcategories' })
  @IsUUID()
  @IsOptional()
  parentId?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  description?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  imageUrl?: string;

  @ApiPropertyOptional({ default: 0 })
  @Type(() => Number)
  @IsInt()
  @IsOptional()
  sortOrder?: number;
}

export class UpdateCategoryDto {
  @IsString() @IsOptional() name?: string;
  @IsUUID() @IsOptional() parentId?: string;
  @IsString() @IsOptional() description?: string;
  @IsString() @IsOptional() imageUrl?: string;
  @Type(() => Number) @IsInt() @IsOptional() sortOrder?: number;
  @IsBoolean() @IsOptional() isActive?: boolean;
}

export class PublicProductQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'Keyword search across name, SKU, description, material' })
  @IsString()
  @IsOptional()
  search?: string;

  @ApiPropertyOptional()
  @IsUUID()
  @IsOptional()
  categoryId?: string;

  @ApiPropertyOptional()
  @IsUUID()
  @IsOptional()
  subcategoryId?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  material?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  finish?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  colour?: string;

  @ApiPropertyOptional()
  @Type(() => Boolean)
  @IsBoolean()
  @IsOptional()
  featured?: boolean;

  @ApiPropertyOptional({ enum: ['newest', 'name_asc', 'name_desc', 'moq_asc'], default: 'newest' })
  @IsIn(['newest', 'name_asc', 'name_desc', 'moq_asc'])
  @IsOptional()
  sort?: 'newest' | 'name_asc' | 'name_desc' | 'moq_asc' = 'newest';
}

export class AdminProductQueryDto extends PublicProductQueryDto {
  @ApiPropertyOptional({ enum: PRODUCT_STATUSES })
  @IsIn(PRODUCT_STATUSES)
  @IsOptional()
  status?: (typeof PRODUCT_STATUSES)[number];
}

export class CreateProductDto {
  @ApiProperty({ example: 'VPS-HD-001' })
  @IsString()
  @IsNotEmpty()
  vpsSku: string;

  @ApiProperty({ example: 'Hand-Hammered Brass Table Vase' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty()
  @IsUUID()
  categoryId: string;

  @ApiPropertyOptional()
  @IsUUID()
  @IsOptional()
  subcategoryId?: string;

  @ApiPropertyOptional() @IsString() @IsOptional() shortDescription?: string;
  @ApiPropertyOptional() @IsString() @IsOptional() fullDescription?: string;
  @ApiPropertyOptional({ example: 'Solid Brass' }) @IsString() @IsOptional() material?: string;
  @ApiPropertyOptional({ example: 'Antique Brushed' }) @IsString() @IsOptional() finish?: string;
  @ApiPropertyOptional({ example: 'Warm Gold' }) @IsString() @IsOptional() colour?: string;

  @ApiPropertyOptional() @Type(() => Number) @IsNumber() @Min(0) @IsOptional() length?: number;
  @ApiPropertyOptional() @Type(() => Number) @IsNumber() @Min(0) @IsOptional() width?: number;
  @ApiPropertyOptional() @Type(() => Number) @IsNumber() @Min(0) @IsOptional() height?: number;
  @ApiPropertyOptional({ enum: DIMENSION_UNITS }) @IsIn(DIMENSION_UNITS) @IsOptional() dimensionUnit?: 'cm' | 'mm' | 'inches';
  @ApiPropertyOptional() @Type(() => Number) @IsNumber() @Min(0) @IsOptional() weight?: number;
  @ApiPropertyOptional({ example: 50 }) @Type(() => Number) @IsInt() @Min(1) @IsOptional() moq?: number;

  @ApiPropertyOptional({ enum: PRODUCT_STATUSES, default: 'Draft' })
  @IsIn(PRODUCT_STATUSES)
  @IsOptional()
  status?: (typeof PRODUCT_STATUSES)[number];

  @ApiPropertyOptional({ default: false }) @IsBoolean() @IsOptional() isFeatured?: boolean;
  @ApiPropertyOptional() @IsString() @IsOptional() seoTitle?: string;
  @ApiPropertyOptional() @IsString() @IsOptional() seoDescription?: string;

  @ApiPropertyOptional({ type: [String], description: 'Initial image URLs' })
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  imageUrls?: string[];

  // Restricted internal fields (Admin/Procurement only)
  @ApiPropertyOptional() @IsUUID() @IsOptional() supplierId?: string;
  @ApiPropertyOptional() @IsString() @IsOptional() supplierReference?: string;
  @ApiPropertyOptional() @Type(() => Number) @IsNumber() @Min(0) @IsOptional() sourceCost?: number;
  @ApiPropertyOptional() @IsString() @IsOptional() sourceCurrency?: string;
  @ApiPropertyOptional() @Type(() => Number) @IsNumber() @Min(0) @IsOptional() internalMargin?: number;
  @ApiPropertyOptional() @IsString() @IsOptional() internalRemarks?: string;
}

export class UpdateProductDto {
  @IsString() @IsOptional() name?: string;
  @IsUUID() @IsOptional() categoryId?: string;
  @IsUUID() @IsOptional() subcategoryId?: string;
  @IsString() @IsOptional() shortDescription?: string;
  @IsString() @IsOptional() fullDescription?: string;
  @IsString() @IsOptional() material?: string;
  @IsString() @IsOptional() finish?: string;
  @IsString() @IsOptional() colour?: string;
  @Type(() => Number) @IsNumber() @Min(0) @IsOptional() length?: number;
  @Type(() => Number) @IsNumber() @Min(0) @IsOptional() width?: number;
  @Type(() => Number) @IsNumber() @Min(0) @IsOptional() height?: number;
  @IsIn(DIMENSION_UNITS) @IsOptional() dimensionUnit?: 'cm' | 'mm' | 'inches';
  @Type(() => Number) @IsNumber() @Min(0) @IsOptional() weight?: number;
  @Type(() => Number) @IsInt() @Min(1) @IsOptional() moq?: number;
  @IsIn(PRODUCT_STATUSES) @IsOptional() status?: (typeof PRODUCT_STATUSES)[number];
  @IsBoolean() @IsOptional() isFeatured?: boolean;
  @IsString() @IsOptional() seoTitle?: string;
  @IsString() @IsOptional() seoDescription?: string;
  @IsUUID() @IsOptional() supplierId?: string;
  @IsString() @IsOptional() supplierReference?: string;
  @Type(() => Number) @IsNumber() @Min(0) @IsOptional() sourceCost?: number;
  @IsString() @IsOptional() sourceCurrency?: string;
  @Type(() => Number) @IsNumber() @Min(0) @IsOptional() internalMargin?: number;
  @IsString() @IsOptional() internalRemarks?: string;
}

export class UpdateProductStatusDto {
  @ApiProperty({ enum: PRODUCT_STATUSES })
  @IsIn(PRODUCT_STATUSES)
  status: (typeof PRODUCT_STATUSES)[number];
}

export class AddProductImageDto {
  @ApiProperty() @IsString() @IsNotEmpty() imageUrl: string;
  @ApiPropertyOptional() @IsString() @IsOptional() altText?: string;
  @ApiPropertyOptional({ default: false }) @IsBoolean() @IsOptional() isPrimary?: boolean;
}

export class ReorderProductImagesDto {
  @ApiProperty({ type: [String], description: 'Image IDs in desired display order' })
  @IsArray()
  @IsUUID('4', { each: true })
  imageIds: string[];
}
