import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RoleCode } from '../../common/constants/roles.enum';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { UpdateEmailTemplateDto } from './dto/mail.dto';
import { MailService } from './mail.service';
import type { NotificationPage, NotificationRecord } from './mail.service';

@ApiTags('Notifications & Templates')
@ApiBearerAuth()
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly mailService: MailService) {}

  @Get('my')
  @ApiOperation({ summary: 'List in-platform notifications for the logged-in user' })
  listMy(
    @CurrentUser() user: AuthenticatedUser,
    @Query() pagination: PaginationQueryDto,
  ): Promise<NotificationPage> {
    return this.mailService.listMyNotifications(
      user.id,
      pagination.page,
      pagination.limit,
    );
  }

  @Patch(':id/read')
  @ApiOperation({ summary: 'Mark a notification as read' })
  markRead(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<NotificationRecord> {
    return this.mailService.markRead(id, user.id);
  }

  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN)
  @Get('templates')
  @ApiOperation({ summary: 'List editable email notification templates (Admin)' })
  listTemplates(): Promise<NotificationRecord[]> {
    return this.mailService.listTemplates();
  }

  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN)
  @Patch('templates/:triggerKey')
  @ApiOperation({ summary: 'Edit an email notification template (Admin)' })
  updateTemplate(
    @Param('triggerKey') triggerKey: string,
    @Body() dto: UpdateEmailTemplateDto,
  ): Promise<NotificationRecord> {
    return this.mailService.updateTemplate(triggerKey, dto);
  }
}
