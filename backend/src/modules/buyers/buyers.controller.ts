import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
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
import { StorageService } from '../../core/storage/storage.service';
import { BuyersService } from './buyers.service';
import type {
  BuyerCrmPage,
  BuyerCrmProfile,
  BuyerSavedProductsPage,
  BuyerSelfProfile,
  BuyerSelfProfileUpdate,
} from './buyers.service';
import { UpdateBuyerCrmDto, UpdateMyBuyerProfileDto } from './dto/buyers.dto';

@ApiTags('Buyers & Portal')
@ApiBearerAuth()
@Controller('buyers')
export class BuyersController {
  constructor(
    private readonly buyersService: BuyersService,
    private readonly storage: StorageService,
  ) {}

  // ---------- Buyer Self-Service Routes ----------

  @Roles(RoleCode.BUYER)
  @Get('me/profile')
  @ApiOperation({ summary: 'Get logged-in buyer company profile' })
  getMyProfile(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<BuyerSelfProfile> {
    return this.buyersService.getMyProfile(user);
  }

  @Roles(RoleCode.BUYER)
  @Patch('me/profile')
  @ApiOperation({ summary: 'Update logged-in buyer company profile' })
  updateMyProfile(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateMyBuyerProfileDto,
  ): Promise<BuyerSelfProfileUpdate> {
    return this.buyersService.updateMyProfile(user, dto);
  }

  @Roles(RoleCode.BUYER)
  @Get('me/saved-products')
  @ApiOperation({ summary: 'List buyer shortlisted / saved products' })
  listSaved(
    @CurrentUser() user: AuthenticatedUser,
    @Query() pagination: PaginationQueryDto,
  ): Promise<BuyerSavedProductsPage> {
    return this.buyersService.listSavedProducts(
      user,
      pagination.page,
      pagination.limit,
    );
  }

  @Roles(RoleCode.BUYER)
  @Post('me/saved-products/:productId')
  @ApiOperation({ summary: 'Save a product to buyer shortlist (idempotent)' })
  saveProduct(
    @CurrentUser() user: AuthenticatedUser,
    @Param('productId', ParseUUIDPipe) productId: string,
  ) {
    return this.buyersService.saveProduct(user, productId);
  }

  @Roles(RoleCode.BUYER)
  @Delete('me/saved-products/:productId')
  @ApiOperation({ summary: 'Remove a product from buyer shortlist' })
  removeSaved(
    @CurrentUser() user: AuthenticatedUser,
    @Param('productId', ParseUUIDPipe) productId: string,
  ) {
    return this.buyersService.removeSavedProduct(user, productId);
  }

  // ---------- VPS CRM Buyer Management ----------

  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN, RoleCode.SALES_MANAGER)
  @Get('export-csv')
  @Header('Content-Type', 'text/csv')
  @Header('Content-Disposition', 'attachment; filename="vps-buyers.csv"')
  @ApiOperation({ summary: 'Export buyer database as CSV (CRM)' })
  async exportCsv(): Promise<string> {
    const csv = await this.buyersService.exportBuyersCsv();
    await this.storage.storeGeneratedFile(
      Buffer.from(csv, 'utf8'),
      'vps-buyers.csv',
      'text/csv',
      'general',
    );
    return csv;
  }

  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN, RoleCode.SALES_MANAGER)
  @Get()
  @ApiOperation({ summary: 'List buyer companies in VPS CRM' })
  listBuyers(
    @Query() pagination: PaginationQueryDto,
    @Query('search') search?: string,
    @Query('country') country?: string,
    @Query('activeOnly') activeOnly?: string,
  ): Promise<BuyerCrmPage> {
    return this.buyersService.listBuyersCrm(
      search,
      country,
      activeOnly === 'true',
      pagination.page,
      pagination.limit,
    );
  }

  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN, RoleCode.SALES_MANAGER)
  @Get('countries')
  @ApiOperation({ summary: 'List countries used by active buyer companies' })
  listBuyerCountries(): Promise<string[]> {
    return this.buyersService.listBuyerCountries();
  }

  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN, RoleCode.SALES_MANAGER)
  @Get(':companyId')
  @ApiOperation({ summary: 'Get full buyer CRM profile & contacts' })
  getBuyer(
    @Param('companyId', ParseUUIDPipe) companyId: string,
  ): Promise<BuyerCrmProfile> {
    return this.buyersService.getBuyerCrm(companyId);
  }

  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN, RoleCode.SALES_MANAGER)
  @Patch(':companyId')
  @ApiOperation({ summary: 'Update buyer CRM record, account manager, or internal notes' })
  updateBuyer(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Body() dto: UpdateBuyerCrmDto,
    @CurrentUser() actor: AuthenticatedUser,
    @Req() req: Request,
  ) {
    return this.buyersService.updateBuyerCrm(companyId, dto, actor, req.ip);
  }
}
