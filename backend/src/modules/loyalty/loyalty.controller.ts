import { Controller, Get, Post, Body, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles, Role } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { LoyaltyService } from './loyalty.service';

@ApiTags('Loyalty')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('loyalty')
export class LoyaltyController {
  constructor(private readonly service: LoyaltyService) {}

  @Public()
  @Get('tiers')
  @ApiOperation({ summary: 'Thông tin các hạng thành viên [public]' })
  getTiers() {
    return this.service.getTiers();
  }

  @Get('me')
  @ApiOperation({ summary: 'Tài khoản loyalty của tôi [customer]' })
  getMyAccount(@CurrentUser('_id') userId: string) {
    return this.service.getMyAccount(userId);
  }

  @Get('me/history')
  @ApiOperation({ summary: 'Lịch sử điểm thưởng [customer]' })
  getHistory(@CurrentUser('_id') userId: string) {
    return this.service.getHistory(userId);
  }

  @Post('me/redeem')
  @ApiOperation({ summary: 'Đổi điểm lấy ưu đãi [customer]' })
  redeem(
    @CurrentUser('_id') userId: string,
    @Body('points') points: number,
    @Body('orderId') orderId?: string,
  ) {
    return this.service.redeemPoints(userId, points, orderId);
  }

  @Get('admin/user')
  @Roles(Role.ADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Loyalty của 1 khách hàng theo userId [admin, manager]' })
  getByUser(@Query('userId') userId: string) {
    return this.service.getMyAccount(userId);
  }

  @Get()
  @Roles(Role.ADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Danh sách tài khoản loyalty [admin, manager]' })
  getAll(@Query() query: any) {
    return this.service.getAll(query);
  }
}
