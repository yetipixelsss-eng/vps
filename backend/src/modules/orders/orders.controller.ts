import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { RoleCode } from '../../common/constants/roles.enum';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import {
  AttachOrderDocumentDto,
  ConfirmOrderFromQuotationDto,
  UpdateOrderStatusDto,
} from './dto/orders.dto';
import { OrdersService } from './orders.service';
import type {
  AdminOrderDetails,
  BuyerOrderDetails,
  OrderDocument,
  OrderPage,
  AdminOrderListItem,
  BuyerOrderListItem,
} from './orders.service';

@ApiTags('Orders')
@ApiBearerAuth()
@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  // ---------- Buyer Portal Endpoints ----------

  @Roles(RoleCode.BUYER)
  @Get('my')
  @ApiOperation({ summary: 'List confirmed orders for logged-in buyer company' })
  listMy(
    @CurrentUser() buyer: AuthenticatedUser,
    @Query() pagination: PaginationQueryDto,
  ): Promise<OrderPage<BuyerOrderListItem>> {
    return this.ordersService.listBuyerOrders(
      buyer,
      pagination.page,
      pagination.limit,
    );
  }

  @Roles(RoleCode.BUYER)
  @Get('my/:id')
  @ApiOperation({ summary: 'Track buyer-authorized milestones and order documents' })
  getMy(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() buyer: AuthenticatedUser,
  ): Promise<BuyerOrderDetails> {
    return this.ordersService.getBuyerOrder(id, buyer);
  }

  // ---------- Internal VPS Order Management ----------

  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN, RoleCode.SALES_MANAGER)
  @Post('confirm-from-quotation')
  @ApiHeader({ name: 'Idempotency-Key', required: false })
  @ApiOperation({
    summary: 'Confirm and create order after VPS Commercial Control Gate checks (BRD §9.6)',
  })
  confirmFromQuotation(
    @Body() dto: ConfirmOrderFromQuotationDto,
    @CurrentUser() actor: AuthenticatedUser,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Req() req: Request,
  ): Promise<AdminOrderDetails> {
    return this.ordersService.confirmFromQuotation(dto, actor, idempotencyKey, req.ip);
  }

  @Roles(
    RoleCode.SUPER_ADMIN,
    RoleCode.ADMIN,
    RoleCode.SALES_MANAGER,
    RoleCode.MERCHANDISER,
    RoleCode.QC_STAFF,
    RoleCode.LOGISTICS_STAFF,
  )
  @Get()
  @ApiOperation({ summary: 'List all orders in VPS CRM' })
  listAdmin(
    @Query() pagination: PaginationQueryDto,
    @Query('status') status?: string,
  ): Promise<OrderPage<AdminOrderListItem>> {
    return this.ordersService.listAdminOrders(status, pagination.page, pagination.limit);
  }

  @Roles(
    RoleCode.SUPER_ADMIN,
    RoleCode.ADMIN,
    RoleCode.SALES_MANAGER,
    RoleCode.MERCHANDISER,
    RoleCode.QC_STAFF,
    RoleCode.LOGISTICS_STAFF,
  )
  @Get(':id')
  @ApiOperation({ summary: 'Get full CRM order with supplier allocations and all milestones' })
  getAdmin(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<AdminOrderDetails> {
    return this.ordersService.getAdminOrder(id);
  }

  @Roles(
    RoleCode.SUPER_ADMIN,
    RoleCode.ADMIN,
    RoleCode.SALES_MANAGER,
    RoleCode.MERCHANDISER,
    RoleCode.QC_STAFF,
    RoleCode.LOGISTICS_STAFF,
  )
  @Patch(':id/status')
  @ApiOperation({ summary: 'Update order status across 15 BRD stages and add milestone' })
  updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateOrderStatusDto,
    @CurrentUser() actor: AuthenticatedUser,
    @Req() req: Request,
  ): Promise<AdminOrderDetails> {
    return this.ordersService.updateStatus(id, dto, actor, req.ip);
  }

  @Roles(
    RoleCode.SUPER_ADMIN,
    RoleCode.ADMIN,
    RoleCode.SALES_MANAGER,
    RoleCode.MERCHANDISER,
    RoleCode.QC_STAFF,
    RoleCode.LOGISTICS_STAFF,
  )
  @Post(':id/documents')
  @ApiOperation({ summary: 'Attach shipping/commercial document to order' })
  attachDocument(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AttachOrderDocumentDto,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<OrderDocument> {
    return this.ordersService.attachDocument(id, dto, actor);
  }
}
