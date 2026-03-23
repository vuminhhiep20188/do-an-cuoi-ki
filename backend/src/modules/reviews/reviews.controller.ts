import { Controller, Get, Post, Put, Delete, Param, Body, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles, Role } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { ReviewsService } from './reviews.service';

@ApiTags('Reviews')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('reviews')
export class ReviewsController {
  constructor(private readonly service: ReviewsService) {}

  @Public()
  @Get('product/:productId')
  @ApiOperation({ summary: 'Đánh giá theo sản phẩm [public]' })
  findByProduct(@Param('productId') productId: string, @Query() query: any) {
    return this.service.findByProduct(productId, query);
  }

  @Get()
  @Roles(Role.ADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Tất cả đánh giá [admin, manager]' })
  findAll(@Query() query: any) {
    return this.service.findAll(query);
  }

  @Post()
  @Roles(Role.CUSTOMER, Role.ADMIN, Role.MANAGER, Role.STAFF_SALES, Role.STAFF_WAREHOUSE, Role.ACCOUNTANT)
  @ApiOperation({ summary: 'Gửi đánh giá [logged in users]' })
  create(@Body() body: any, @CurrentUser('_id') userId: string) {
    return this.service.create(body, userId);
  }

  @Put(':id/approve')
  @Roles(Role.ADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Duyệt đánh giá [admin, manager]' })
  approve(@Param('id') id: string, @CurrentUser('_id') adminId: string) {
    return this.service.approve(id, adminId);
  }

  @Put(':id/reject')
  @Roles(Role.ADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Từ chối đánh giá [admin, manager]' })
  reject(@Param('id') id: string, @CurrentUser('_id') adminId: string) {
    return this.service.reject(id, adminId);
  }

  @Delete(':id')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Xóa đánh giá [admin]' })
  remove(@Param('id') id: string) {
    return this.service.remove(id);
  }
}
