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
  CreateInternalUserDto,
  UpdateUserRoleDto,
  UpdateUserStatusDto,
} from './dto/users.dto';
import { UsersService } from './users.service';
import type {
  AuditLogRecord,
  UserListRecord,
  UserPage,
  UserRoleRecord,
  UserStatusRecord,
} from './users.service';

@ApiTags('Users & RBAC')
@ApiBearerAuth()
@Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN)
@Controller('users')
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly storage: StorageService,
  ) {}

  @Get('roles')
  @ApiOperation({ summary: 'List all 9 BRD roles and permission definitions' })
  listRoles(): Promise<UserRoleRecord[]> {
    return this.usersService.listRoles();
  }

  @Get('audit-logs/export-pdf')
  @ApiOperation({ summary: 'Generate and download a private PDF audit report' })
  async exportAuditReport(@Res() res: Response): Promise<void> {
    const { filename, buffer } = await this.usersService.generateAuditReportPdf();
    await this.storage.storeGeneratedFile(buffer, filename, 'application/pdf', 'general');
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(buffer);
  }

  @Get('audit-logs')
  @ApiOperation({ summary: 'View security and administrative audit logs' })
  listAuditLogs(
    @Query() query: PaginationQueryDto,
  ): Promise<UserPage<AuditLogRecord>> {
    return this.usersService.listAuditLogs(query.page, query.limit);
  }

  @Get()
  @ApiOperation({ summary: 'List platform users with their role and company' })
  listUsers(@Query() query: PaginationQueryDto): Promise<UserPage<UserListRecord>> {
    return this.usersService.listUsers(query.page, query.limit);
  }

  @Post()
  @ApiOperation({ summary: 'Create an employee or user account with a role' })
  createUser(
    @Body() dto: CreateInternalUserDto,
    @CurrentUser() actor: AuthenticatedUser,
    @Req() req: Request,
  ) {
    return this.usersService.createUser(dto, actor, req.ip);
  }

  @Patch(':id/role')
  @ApiOperation({ summary: 'Assign or change a user role (audited)' })
  updateRole(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserRoleDto,
    @CurrentUser() actor: AuthenticatedUser,
    @Req() req: Request,
  ) {
    return this.usersService.updateRole(id, dto, actor, req.ip);
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'Activate/deactivate or approve a user account (audited)' })
  updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserStatusDto,
    @CurrentUser() actor: AuthenticatedUser,
    @Req() req: Request,
  ): Promise<UserStatusRecord> {
    return this.usersService.updateStatus(id, dto, actor, req.ip);
  }
}
