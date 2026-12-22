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
  AssignRfqDto,
  ConvertCustomSourcingDto,
  CreateCustomSourcingDto,
  CreateRfqDto,
  UpdateCustomSourcingCrmDto,
  UpdateRfqStatusDto,
} from './dto/rfqs.dto';
import { RfqsService } from './rfqs.service';

type RfqRecord = Record<string, unknown>;

interface RfqPage {
  items: RfqRecord[];
  total: number;
  page: number;
  limit: number;
}

interface RfqDetails extends RfqRecord {
  items: RfqRecord[];
  statusHistory: RfqRecord[];
}

@ApiTags('RFQs & Custom Sourcing')
@ApiBearerAuth()
@Controller('rfqs')
export class RfqsController {
  constructor(private readonly rfqsService: RfqsService) {}

  // ---------- Buyer Portal Endpoints ----------

  @Roles(RoleCode.BUYER)
  @Post()
  @ApiHeader({ name: 'Idempotency-Key', required: false })
  @ApiOperation({ summary: 'Submit a multi-product RFQ (idempotent)' })
  createRfq(
    @Body() dto: CreateRfqDto,
    @CurrentUser() buyer: AuthenticatedUser,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Req() req: Request,
  ): Promise<RfqDetails> {
    return this.rfqsService.createRfq(dto, buyer, idempotencyKey, req.ip);
  }

  @Roles(RoleCode.BUYER)
  @Get('my')
  @ApiOperation({ summary: 'List logged-in buyer company RFQs' })
  listMyRfqs(
    @CurrentUser() buyer: AuthenticatedUser,
    @Query() pagination: PaginationQueryDto,
  ): Promise<RfqPage> {
    return this.rfqsService.listBuyerRfqs(buyer, pagination.page, pagination.limit);
  }

  @Roles(RoleCode.BUYER)
  @Get('my/:id')
  @ApiOperation({ summary: 'Get single buyer RFQ detail & status history' })
  getMyRfq(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() buyer: AuthenticatedUser,
  ): Promise<RfqDetails> {
    return this.rfqsService.getBuyerRfq(id, buyer);
  }

  @Roles(RoleCode.BUYER)
  @Post('custom-sourcing')
  @ApiHeader({ name: 'Idempotency-Key', required: false })
  @ApiOperation({ summary: 'Submit an off-catalogue Custom Sourcing request' })
  createCustomSourcing(
    @Body() dto: CreateCustomSourcingDto,
    @CurrentUser() buyer: AuthenticatedUser,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
  ): Promise<RfqRecord> {
    return this.rfqsService.createCustomSourcing(dto, buyer, idempotencyKey);
  }

  @Roles(RoleCode.BUYER)
  @Get('custom-sourcing/my')
  @ApiOperation({ summary: 'List logged-in buyer Custom Sourcing requests' })
  listMyCustomSourcing(
    @CurrentUser() buyer: AuthenticatedUser,
    @Query() pagination: PaginationQueryDto,
  ): Promise<RfqPage> {
    return this.rfqsService.listBuyerCustomSourcing(
      buyer,
      pagination.page,
      pagination.limit,
    );
  }

  // ---------- Internal CRM Endpoints ----------

  @Roles(
    RoleCode.SUPER_ADMIN,
    RoleCode.ADMIN,
    RoleCode.SALES_MANAGER,
    RoleCode.PROCUREMENT_MANAGER,
    RoleCode.MERCHANDISER,
  )
  @Get('custom-sourcing')
  @ApiOperation({ summary: 'List all Custom Sourcing requests in CRM' })
  listAdminCustomSourcing(@Query() pagination: PaginationQueryDto): Promise<RfqPage> {
    return this.rfqsService.listAdminCustomSourcing(pagination.page, pagination.limit);
  }

  @Roles(
    RoleCode.SUPER_ADMIN,
    RoleCode.ADMIN,
    RoleCode.SALES_MANAGER,
    RoleCode.PROCUREMENT_MANAGER,
    RoleCode.MERCHANDISER,
  )
  @Patch('custom-sourcing/:id')
  @ApiOperation({ summary: 'Update Custom Sourcing status, supplier candidates & notes' })
  updateAdminCustomSourcing(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCustomSourcingCrmDto,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<RfqRecord> {
    return this.rfqsService.updateAdminCustomSourcing(id, dto, actor);
  }

  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN, RoleCode.SALES_MANAGER, RoleCode.PROCUREMENT_MANAGER)
  @Post('custom-sourcing/:id/convert-to-rfq')
  @ApiOperation({ summary: 'Convert a Custom Sourcing request into a formal RFQ' })
  convertCustomSourcing(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ConvertCustomSourcingDto,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<RfqDetails> {
    return this.rfqsService.convertCustomSourcingToRfq(id, dto, actor);
  }

  @Roles(
    RoleCode.SUPER_ADMIN,
    RoleCode.ADMIN,
    RoleCode.SALES_MANAGER,
    RoleCode.PROCUREMENT_MANAGER,
    RoleCode.MERCHANDISER,
  )
  @Get()
  @ApiOperation({ summary: 'List all RFQs in VPS CRM' })
  listAdminRfqs(
    @Query() pagination: PaginationQueryDto,
    @Query('status') status?: string,
    @Query('assignedTo') assignedTo?: string,
  ): Promise<RfqPage> {
    return this.rfqsService.listAdminRfqs(status, assignedTo, pagination.page, pagination.limit);
  }

  @Roles(
    RoleCode.SUPER_ADMIN,
    RoleCode.ADMIN,
    RoleCode.SALES_MANAGER,
    RoleCode.PROCUREMENT_MANAGER,
    RoleCode.MERCHANDISER,
  )
  @Get(':id')
  @ApiOperation({ summary: 'Get full CRM RFQ details' })
  getAdminRfq(@Param('id', ParseUUIDPipe) id: string): Promise<RfqDetails> {
    return this.rfqsService.getAdminRfq(id);
  }

  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN, RoleCode.SALES_MANAGER)
  @Patch(':id/assign')
  @ApiOperation({ summary: 'Assign RFQ to a VPS employee' })
  assignRfq(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AssignRfqDto,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<{
    message: string;
    id: string;
    rfqNumber: string;
    assignedTo: RfqRecord;
  }> {
    return this.rfqsService.assignRfq(id, dto.assignedToUserId, actor);
  }

  @Roles(
    RoleCode.SUPER_ADMIN,
    RoleCode.ADMIN,
    RoleCode.SALES_MANAGER,
    RoleCode.PROCUREMENT_MANAGER,
  )
  @Patch(':id/status')
  @ApiOperation({ summary: 'Update RFQ status and log status history' })
  updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateRfqStatusDto,
    @CurrentUser() actor: AuthenticatedUser,
    @Req() req: Request,
  ): Promise<RfqDetails> {
    return this.rfqsService.updateRfqStatus(id, dto, actor, req.ip);
  }
}
