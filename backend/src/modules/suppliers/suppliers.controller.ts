import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { RoleCode } from '../../common/constants/roles.enum';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import {
  CreateSupplierDto,
  CreateSupplierQuotationDto,
  UpdateSupplierDto,
} from './dto/suppliers.dto';
import { SuppliersService } from './suppliers.service';
import type { SupplierPage, SupplierRecord } from './suppliers.service';

/**
 * Strictly internal-only supplier & vendor quotation APIs (BRD §6.6, §11.4, §11.5).
 * Buyers are blocked at the RBAC guard level.
 */
@ApiTags('Suppliers (Internal Only)')
@ApiBearerAuth()
@Roles(
  RoleCode.SUPER_ADMIN,
  RoleCode.ADMIN,
  RoleCode.PROCUREMENT_MANAGER,
  RoleCode.MERCHANDISER,
)
@Controller('suppliers')
export class SuppliersController {
  constructor(private readonly suppliersService: SuppliersService) {}

  @Get()
  @ApiOperation({ summary: 'List internal suppliers (never accessible to buyers)' })
  list(
    @Query() pagination: PaginationQueryDto,
    @Query('search') search?: string,
    @Query('status') status?: string,
  ): Promise<SupplierPage> {
    return this.suppliersService.list(search, status, pagination.page, pagination.limit);
  }

  @Get('me/profile')
  @Roles(RoleCode.SUPPLIER)
  @ApiOperation({ summary: 'Get the authenticated supplier account profile' })
  getOwnProfile(@CurrentUser() user: AuthenticatedUser): Promise<SupplierRecord> {
    return this.suppliersService.getPortalProfile(user.id);
  }

  @Get('me/products')
  @Roles(RoleCode.SUPPLIER)
  @ApiOperation({ summary: 'List products linked to the authenticated supplier' })
  listOwnProducts(
    @CurrentUser() user: AuthenticatedUser,
    @Query() pagination: PaginationQueryDto,
  ): Promise<SupplierPage> {
    return this.suppliersService.listPortalProducts(user.id, pagination.page, pagination.limit);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get internal supplier profile & IP declaration' })
  findOne(@Param('id', ParseUUIDPipe) id: string): Promise<SupplierRecord> {
    return this.suppliersService.findOne(id);
  }

  @Post()
  @ApiOperation({ summary: 'Create internal supplier record' })
  create(
    @Body() dto: CreateSupplierDto,
    @CurrentUser() actor: AuthenticatedUser,
    @Req() req: Request,
  ) {
    return this.suppliersService.create(dto, actor, req.ip);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update internal supplier record' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateSupplierDto,
    @CurrentUser() actor: AuthenticatedUser,
    @Req() req: Request,
  ): Promise<SupplierRecord> {
    return this.suppliersService.update(id, dto, actor, req.ip);
  }

  @Get('products/:productId/quotes')
  @ApiOperation({ summary: 'Compare internal supplier quotations for a product' })
  listProductQuotes(
    @Param('productId', ParseUUIDPipe) productId: string,
  ): Promise<SupplierRecord[]> {
    return this.suppliersService.listProductQuotes(productId);
  }

  @Post('products/:productId/quotes')
  @ApiOperation({ summary: 'Record a supplier quotation against a product' })
  addProductQuote(
    @Param('productId', ParseUUIDPipe) productId: string,
    @Body() dto: CreateSupplierQuotationDto,
    @CurrentUser() actor: AuthenticatedUser,
    @Req() req: Request,
  ) {
    return this.suppliersService.addProductQuote(productId, dto, actor, req.ip);
  }

  @Patch('quotes/:quoteId/prefer')
  @ApiOperation({ summary: 'Select a preferred supplier quotation for a product' })
  markPreferredQuote(
    @Param('quoteId', ParseUUIDPipe) quoteId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.suppliersService.markPreferredQuote(quoteId, actor);
  }
}
