import { Body, Controller, Get, Param, Patch, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { RoleCode } from '../../common/constants/roles.enum';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { UpdateSystemSettingDto } from './dto/system-settings.dto';
import { SystemSettingsService } from './system-settings.service';
import type { SystemSettingRecord } from './system-settings.service';

@ApiTags('System Settings')
@ApiBearerAuth()
@Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN)
@Controller('system-settings')
export class SystemSettingsController {
  constructor(private readonly settings: SystemSettingsService) {}

  @Get()
  @ApiOperation({ summary: 'List configurable system settings' })
  list(): Promise<SystemSettingRecord[]> {
    return this.settings.list();
  }

  @Patch(':key')
  @ApiOperation({ summary: 'Update a supported system setting' })
  update(
    @Param('key') key: string,
    @Body() dto: UpdateSystemSettingDto,
    @CurrentUser() actor: AuthenticatedUser,
    @Req() req: Request,
  ): Promise<SystemSettingRecord> {
    return this.settings.update(key, dto, actor, req.ip);
  }
}
