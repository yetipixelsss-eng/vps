import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request, Response } from 'express';
import { RoleCode } from '../../common/constants/roles.enum';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { StorageService } from '../../core/storage/storage.service';
import {
  CreateQuotationDto,
  RespondQuotationDto,
  ReviseQuotationDto,
} from './dto/quotations.dto';
import { QuotationsService } from './quotations.service';
import type {
  AdminQuotationListItem,
  BuyerQuotationListItem,
  QuotationPage,
} from './quotations.service';

@ApiTags('Quotations')
@ApiBearerAuth()
@Controller('quotations')
export class QuotationsController {
  constructor(
    private readonly quotationsService: QuotationsService,
    private readonly storage: StorageService,
  ) {}

  // ---------- Buyer Portal Endpoints ----------

  @Roles(RoleCode.BUYER)
  @Get('my')
  @ApiOperation({ summary: 'List quotations issued to logged-in buyer company' })
  listMy(
    @CurrentUser() buyer: AuthenticatedUser,
    @Query() pagination: PaginationQueryDto,
  ): Promise<QuotationPage<BuyerQuotationListItem>> {
    return this.quotationsService.listBuyerQuotations(
      buyer,
      pagination.page,
      pagination.limit,
    );
  }

  @Roles(RoleCode.BUYER)
  @Get('my/:id')
  @ApiOperation({ summary: 'View quotation details & versions (marks Viewed)' })
  getMy(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() buyer: AuthenticatedUser,
  ) {
    return this.quotationsService.getBuyerQuotation(id, buyer);
  }

  @Roles(RoleCode.BUYER)
  @Post(':id/respond')
  @ApiOperation({ summary: 'Approve, reject, or request revision per line item' })
  respond(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RespondQuotationDto,
    @CurrentUser() buyer: AuthenticatedUser,
  ) {
    return this.quotationsService.buyerRespond(id, dto, buyer);
  }

  @Roles(
    RoleCode.BUYER,
    RoleCode.SUPER_ADMIN,
    RoleCode.ADMIN,
    RoleCode.SALES_MANAGER,
    RoleCode.PROCUREMENT_MANAGER,
  )
  @Get(':id/pdf')
  @ApiOperation({ summary: 'Download 12-column Quotation Sheet PDF' })
  async downloadPdf(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() caller: AuthenticatedUser,
    @Res() res: Response,
  ) {
    const { filename, buffer } = await this.quotationsService.generatePdf(id, caller);
    await this.storage.storeGeneratedFile(buffer, filename, 'application/pdf', 'quotations');
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(buffer);
  }

  // ---------- Internal CRM Quotation Endpoints ----------

  @Roles(
    RoleCode.SUPER_ADMIN,
    RoleCode.ADMIN,
    RoleCode.SALES_MANAGER,
    RoleCode.PROCUREMENT_MANAGER,
  )
  @Post()
  @ApiOperation({ summary: 'Create a quotation (v1) from an RFQ or custom request' })
  create(
    @Body() dto: CreateQuotationDto,
    @CurrentUser() actor: AuthenticatedUser,
    @Req() req: Request,
  ) {
    return this.quotationsService.create(dto, actor, req.ip);
  }

  @Roles(
    RoleCode.SUPER_ADMIN,
    RoleCode.ADMIN,
    RoleCode.SALES_MANAGER,
    RoleCode.PROCUREMENT_MANAGER,
  )
  @Get()
  @ApiOperation({ summary: 'List all quotations in VPS CRM' })
  listAdmin(
    @Query() pagination: PaginationQueryDto,
    @Query('status') status?: string,
  ): Promise<QuotationPage<AdminQuotationListItem>> {
    return this.quotationsService.listAdmin(status, pagination.page, pagination.limit);
  }

  @Roles(
    RoleCode.SUPER_ADMIN,
    RoleCode.ADMIN,
    RoleCode.SALES_MANAGER,
    RoleCode.PROCUREMENT_MANAGER,
  )
  @Get(':id')
  @ApiOperation({ summary: 'Get quotation with full version history' })
  getOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.quotationsService.getById(id);
  }

  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN, RoleCode.SALES_MANAGER)
  @Post(':id/send')
  @ApiOperation({ summary: 'Send quotation to buyer' })
  send(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.quotationsService.send(id, actor);
  }

  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN, RoleCode.SALES_MANAGER)
  @Post(':id/withdraw')
  @ApiOperation({ summary: 'Withdraw quotation' })
  withdraw(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.quotationsService.withdraw(id, actor);
  }

  @Roles(
    RoleCode.SUPER_ADMIN,
    RoleCode.ADMIN,
    RoleCode.SALES_MANAGER,
    RoleCode.PROCUREMENT_MANAGER,
  )
  @Post(':id/revise')
  @ApiOperation({ summary: 'Create a new revision version of a quotation' })
  revise(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReviseQuotationDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.quotationsService.revise(id, dto, actor);
  }

  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN, RoleCode.SALES_MANAGER)
  @Post(':id/duplicate')
  @ApiOperation({ summary: 'Duplicate an existing quotation into a new Draft' })
  duplicate(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.quotationsService.duplicate(id, actor);
  }
}
