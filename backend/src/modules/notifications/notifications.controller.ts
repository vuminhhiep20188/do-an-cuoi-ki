import { Controller, Get, Put, Delete, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles, Role } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { NotificationsService } from './notifications.service';

@ApiTags('Notifications')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly service: NotificationsService) {}

  @Get('me')
  @ApiOperation({ summary: 'Thông báo của tôi [all]' })
  getMyNotifications(@CurrentUser('_id') userId: string, @Query() query: any) {
    return this.service.getMyNotifications(userId, query);
  }

  @Get('me/unread-count')
  @ApiOperation({ summary: 'Số thông báo chưa đọc [all]' })
  getUnreadCount(@CurrentUser('_id') userId: string) {
    return this.service.getUnreadCount(userId);
  }

  @Put('me/read-all')
  @ApiOperation({ summary: 'Đánh dấu tất cả đã đọc [all]' })
  markAllAsRead(@CurrentUser('_id') userId: string) {
    return this.service.markAllAsRead(userId);
  }

  @Put(':id/read')
  @ApiOperation({ summary: 'Đánh dấu đã đọc [all]' })
  markAsRead(@Param('id') id: string, @CurrentUser('_id') userId: string) {
    return this.service.markAsRead(id, userId);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Xóa thông báo của mình [all]' })
  delete(@Param('id') id: string, @CurrentUser('_id') userId: string) {
    return this.service.deleteNotification(id, userId);
  }

  @Get()
  @Roles(Role.ADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Tất cả thông báo [admin, manager]' })
  getAll(@Query() query: any) {
    return this.service.getAll(query);
  }
}
