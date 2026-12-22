import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  MinLength,
} from 'class-validator';
import {
  PASSWORD_MIN_LENGTH,
  PASSWORD_PATTERN,
} from '../../../common/validation/password-policy';

export const BUYER_BUSINESS_TYPES = [
  'Importer',
  'Wholesaler',
  'Retailer',
  'Distributor',
  'Brand Owner',
  'Interior Designer',
  'Hospitality Business',
  'Other',
] as const;

export class RegisterBuyerDto {
  @ApiProperty({ example: 'Nordic Living GmbH' })
  @IsString()
  @IsNotEmpty()
  companyName!: string;

  @ApiProperty({ example: 'Elena Rostova' })
  @IsString()
  @IsNotEmpty()
  contactPerson!: string;

  @ApiProperty({ example: 'elena@nordicliving.de' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: '+49 30 1234567' })
  @IsString()
  @IsNotEmpty()
  phone!: string;

  @ApiProperty({ example: 'Germany' })
  @IsString()
  @IsNotEmpty()
  country!: string;

  @ApiPropertyOptional({ example: 'https://nordicliving.de' })
  @IsUrl({ require_tld: true }, { message: 'website must be a valid URL' })
  @IsOptional()
  website?: string;

  @ApiProperty({ enum: BUYER_BUSINESS_TYPES, example: 'Importer' })
  @IsIn(BUYER_BUSINESS_TYPES)
  businessType!: (typeof BUYER_BUSINESS_TYPES)[number];

  @ApiPropertyOptional({ example: 'Home Décor, Lighting' })
  @IsString()
  @IsOptional()
  productInterest?: string;

  @ApiPropertyOptional({ example: 'Friedrichstrasse 10, Berlin' })
  @IsString()
  @IsOptional()
  address?: string;

  @ApiProperty({ example: 'BuyerPass@2026', minLength: 8 })
  @IsString()
  @MinLength(PASSWORD_MIN_LENGTH)
  @Matches(PASSWORD_PATTERN, {
    message: 'password must contain at least one letter and one number',
  })
  password!: string;

  @ApiProperty({ example: true })
  @IsBoolean()
  termsAccepted!: boolean;

  @ApiProperty({ example: true })
  @IsBoolean()
  privacyAccepted!: boolean;
}
