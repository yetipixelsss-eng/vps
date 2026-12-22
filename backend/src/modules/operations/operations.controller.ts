import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RoleCode } from '../../common/constants/roles.enum';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import {
  ConvertDevToProductDto,
  CreateDevelopmentDto,
  CreateInspectionDto,
  CreateShipmentDto,
  DashboardFilterDto,
  OperationsOrderListQueryDto,
  UpdateDevelopmentDto,
  UpdateInspectionDto,
  UpdateShipmentDto,
} from './dto/operations.dto';
import { OperationsService } from './operations.service';
import type {
  DevelopmentRecord,
  DevelopmentListRecord,
  InspectionRecord,
  InspectionListRecord,
  OperationsPage,
  ShipmentRecord,
  ShipmentListRecord,
} from './operations.service';

@ApiTags('CRM Dashboard & P1 Operations')
@ApiBearerAuth()
@Controller('operations')
export class OperationsController {
  constructor(private readonly opsService: OperationsService) {}

  // ---------- 11-KPI CRM Dashboard ----------

  @Roles(
    RoleCode.SUPER_ADMIN,
    RoleCode.ADMIN,
    RoleCode.SALES_MANAGER,
    RoleCode.MERCHANDISER,
    RoleCode.PROCUREMENT_MANAGER,
    RoleCode.QC_STAFF,
    RoleCode.LOGISTICS_STAFF,
  )
  @Get('dashboard')
  @ApiOperation({ summary: 'Get 11 BRD CRM dashboard KPIs (filterable by date range)' })
  dashboard(@Query() filter: DashboardFilterDto) {
    return this.opsService.getDashboardMetrics(filter);
  }

  // ---------- Merchandising & Product Development (P1) ----------

  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN, RoleCode.MERCHANDISER)
  @Get('development')
  listDevelopment(
    @Query() pagination: PaginationQueryDto,
  ): Promise<OperationsPage<DevelopmentListRecord>> {
    return this.opsService.listDevelopment(pagination.page, pagination.limit);
  }

  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN, RoleCode.MERCHANDISER)
  @Post('development')
  createDevelopment(
    @Body() dto: CreateDevelopmentDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.opsService.createDevelopment(dto, actor);
  }

  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN, RoleCode.MERCHANDISER)
  @Patch('development/:id')
  updateDevelopment(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateDevelopmentDto,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<DevelopmentRecord> {
    return this.opsService.updateDevelopment(id, dto, actor);
  }

  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN, RoleCode.MERCHANDISER)
  @Post('development/:id/convert-to-product')
  @ApiOperation({ summary: 'Convert approved development record into a catalogue product' })
  convertDevToProduct(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ConvertDevToProductDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.opsService.convertDevelopmentToProduct(id, dto, actor);
  }

  // ---------- Quality Control Inspections (P1) ----------

  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN, RoleCode.QC_STAFF, RoleCode.MERCHANDISER)
  @Get('inspections')
  listInspections(
    @Query() query: OperationsOrderListQueryDto,
  ): Promise<OperationsPage<InspectionListRecord>> {
    return this.opsService.listInspections(
      query.orderId,
      query.page,
      query.limit,
    );
  }

  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN, RoleCode.QC_STAFF)
  @Post('inspections')
  createInspection(
    @Body() dto: CreateInspectionDto,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<InspectionRecord> {
    return this.opsService.createInspection(dto, actor);
  }

  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN, RoleCode.QC_STAFF)
  @Patch('inspections/:id')
  updateInspection(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateInspectionDto,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<InspectionRecord> {
    return this.opsService.updateInspection(id, dto, actor);
  }

  // ---------- Logistics & Shipments (P1) ----------

  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN, RoleCode.LOGISTICS_STAFF, RoleCode.MERCHANDISER)
  @Get('shipments')
  listShipments(
    @Query() query: OperationsOrderListQueryDto,
  ): Promise<OperationsPage<ShipmentListRecord>> {
    return this.opsService.listShipments(
      query.orderId,
      query.page,
      query.limit,
    );
  }

  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN, RoleCode.LOGISTICS_STAFF)
  @Post('shipments')
  createShipment(
    @Body() dto: CreateShipmentDto,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<ShipmentRecord> {
    return this.opsService.createShipment(dto, actor);
  }

  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN, RoleCode.LOGISTICS_STAFF)
  @Patch('shipments/:id')
  updateShipment(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateShipmentDto,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<ShipmentRecord> {
    return this.opsService.updateShipment(id, dto, actor);
  }
}
