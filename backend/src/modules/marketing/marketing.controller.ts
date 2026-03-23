import { Controller, Get, Post, Put, Delete, Param, Body, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles, Role } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { MarketingService } from './marketing.service';

@ApiTags('Coupons')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('coupons')
export class MarketingController {
  constructor(private readonly service: MarketingService) {}

  @Get()
  @Roles(Role.ADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Danh sách mã giảm giá [admin, manager]' })
  findAll(@Query() query: any) {
    return this.service.findAll(query);
  }

  @Public()
  @Get('public')
  @ApiOperation({ summary: 'Danh sách mã giảm giá công khai [public]' })
  findPublic() {
    return this.service.findPublic();
  }

  @Get(':id')
  @Roles(Role.ADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Chi tiết mã giảm giá' })
  findById(@Param('id') id: string) {
    return this.service.findById(id);
  }

  @Post()
  @Roles(Role.ADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Tạo mã giảm giá' })
  create(@Body() body: any, @CurrentUser('_id') userId: string) {
    return this.service.create(body, userId);
  }

  @Put(':id')
  @Roles(Role.ADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Cập nhật mã giảm giá' })
  update(@Param('id') id: string, @Body() body: any) {
    return this.service.update(id, body);
  }

  @Delete(':id')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Vô hiệu hóa mã giảm giá' })
  remove(@Param('id') id: string) {
    return this.service.remove(id);
  }

  @Public()
  @Post('validate')
  @ApiOperation({ summary: 'Kiểm tra mã giảm giá [public]' })
  validate(@Body('code') code: string, @Body('orderTotal') orderTotal: number) {
    return this.service.validateCoupon(code, orderTotal);
  }
}
