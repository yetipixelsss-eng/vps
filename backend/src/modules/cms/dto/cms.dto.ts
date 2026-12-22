import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsEmail,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
} from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination.dto';

export const CMS_PAGE_TYPES = [
  'page',
  'homepage',
  'blog',
  'legal',
  'country_landing',
] as const;

export class CmsPageListQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  pageType?: string;
}

export const CONTACT_ENQUIRY_STATUSES = ['New', 'In Progress', 'Closed'] as const;

export class ContactEnquiryListQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: CONTACT_ENQUIRY_STATUSES })
  @IsIn(CONTACT_ENQUIRY_STATUSES)
  @IsOptional()
  status?: (typeof CONTACT_ENQUIRY_STATUSES)[number];
}

export class UpdateContactEnquiryDto {
  @ApiProperty({ enum: CONTACT_ENQUIRY_STATUSES })
  @IsIn(CONTACT_ENQUIRY_STATUSES)
  status!: (typeof CONTACT_ENQUIRY_STATUSES)[number];
}

export class CreateCmsPageDto {
  @ApiProperty({ example: 'india-brass-sourcing-guide' }) @IsString() @IsNotEmpty() slug!: string;
  @ApiPropertyOptional({ enum: CMS_PAGE_TYPES, default: 'page' }) @IsIn(CMS_PAGE_TYPES) @IsOptional() pageType?: (typeof CMS_PAGE_TYPES)[number];
  @ApiProperty({ example: 'Brass Handicraft Sourcing from India' }) @IsString() @IsNotEmpty() title!: string;
  @ApiPropertyOptional() @IsString() @IsOptional() summary?: string;
  @ApiPropertyOptional({ type: Object }) @IsObject() @IsOptional() content?: Record<string, unknown>;
  @ApiPropertyOptional() @IsString() @IsOptional() seoTitle?: string;
  @ApiPropertyOptional() @IsString() @IsOptional() seoDescription?: string;
  @ApiPropertyOptional() @IsString() @IsOptional() canonicalUrl?: string;
  @ApiPropertyOptional() @IsString() @IsOptional() ogImageUrl?: string;
  @ApiPropertyOptional({ default: false }) @IsBoolean() @IsOptional() noIndex?: boolean;
}

export class UpdateCmsPageDto {
  @IsString() @IsOptional() title?: string;
  @IsString() @IsOptional() summary?: string;
  @IsObject() @IsOptional() content?: Record<string, unknown>;
  @IsString() @IsOptional() seoTitle?: string;
  @IsString() @IsOptional() seoDescription?: string;
  @IsString() @IsOptional() canonicalUrl?: string;
  @IsString() @IsOptional() ogImageUrl?: string;
  @IsBoolean() @IsOptional() noIndex?: boolean;
}

export class UpdateMenuDto {
  @ApiProperty({ description: 'Header array or Footer object JSON' })
  @IsNotEmpty()
  items!: unknown;
}

export class CreateRedirectDto {
  @ApiProperty({ example: '/old-catalogue' }) @IsString() @IsNotEmpty() fromPath!: string;
  @ApiProperty({ example: '/catalogue' }) @IsString() @IsNotEmpty() toPath!: string;
  @ApiPropertyOptional({ enum: [301, 302], default: 301 }) @Type(() => Number) @IsInt() @IsIn([301, 302]) @IsOptional() statusCode?: 301 | 302;
}

export class SubmitContactDto {
  @ApiProperty({ example: 'Marcus Weber' }) @IsString() @IsNotEmpty() fullName!: string;
  @ApiPropertyOptional({ example: 'Weber Home GmbH' }) @IsString() @IsOptional() companyName?: string;
  @ApiProperty({ example: 'marcus@weberhome.de' }) @IsEmail() email!: string;
  @ApiPropertyOptional() @IsString() @IsOptional() phone?: string;
  @ApiPropertyOptional({ example: 'Germany' }) @IsString() @IsOptional() country?: string;
  @ApiPropertyOptional({ example: 'Lighting sourcing consultation' }) @IsString() @IsOptional() subject?: string;
  @ApiProperty({ example: 'Looking for brass pendant lighting manufacturer.' }) @IsString() @IsNotEmpty() message!: string;
}

export class SubmitIpComplaintDto {
  @ApiPropertyOptional() @IsUUID() @IsOptional() productId?: string;
  @ApiProperty({ example: 'https://vps-sourcing.com/catalogue/VPS-HD-001' }) @IsString() @IsNotEmpty() productReference!: string;
  @ApiProperty({ example: 'Clara Jensen' }) @IsString() @IsNotEmpty() complainantName!: string;
  @ApiProperty({ example: 'legal@designstudio.dk' }) @IsEmail() complainantEmail!: string;
  @ApiPropertyOptional({ example: 'Nordic Design Studio' }) @IsString() @IsOptional() complainantCompany?: string;
  @ApiProperty({ example: 'Registered industrial design #EU-2024-991' }) @IsString() @IsNotEmpty() description!: string;
  @ApiPropertyOptional({ type: [String] }) @IsArray() @IsString({ each: true }) @IsOptional() evidenceFiles?: string[];
}

export class ResolveIpComplaintDto {
  @ApiProperty({ enum: ['Submitted', 'Under Investigation', 'Product Suspended', 'Resolved', 'Rejected'] })
  @IsIn(['Submitted', 'Under Investigation', 'Product Suspended', 'Resolved', 'Rejected'])
  status!: 'Submitted' | 'Under Investigation' | 'Product Suspended' | 'Resolved' | 'Rejected';

  @ApiPropertyOptional() @IsString() @IsOptional() investigationNotes?: string;
  @ApiPropertyOptional() @IsString() @IsOptional() resolutionNotes?: string;
  @ApiPropertyOptional({ default: false, description: 'Automatically move linked product to Inactive' })
  @IsBoolean()
  @IsOptional()
  suspendProduct?: boolean;
}
