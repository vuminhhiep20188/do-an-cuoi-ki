import { Controller, Get, Post, Put, Delete, Param, Body, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles, Role } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { PurchaseOrdersService } from './purchase-orders.service';

@ApiTags('PurchaseOrders')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('purchase-orders')
export class PurchaseOrdersController {
  constructor(private readonly service: PurchaseOrdersService) {}

  @Get()
  @Roles(Role.ADMIN, Role.MANAGER, Role.STAFF_WAREHOUSE)
  @ApiOperation({ summary: 'Danh sách đơn nhập hàng' })
  findAll(@Query() query: any) {
    return this.service.findAll(query);
  }

  @Get(':id')
  @Roles(Role.ADMIN, Role.MANAGER, Role.STAFF_WAREHOUSE)
  @ApiOperation({ summary: 'Chi tiết đơn nhập hàng' })
  findById(@Param('id') id: string) {
    return this.service.findById(id);
  }

  @Post()
  @Roles(Role.ADMIN, Role.STAFF_WAREHOUSE)
  @ApiOperation({ summary: 'Tạo đơn nhập hàng' })
  create(@Body() body: any, @CurrentUser('_id') userId: string) {
    return this.service.create(body, userId);
  }

  @Put(':id')
  @Roles(Role.ADMIN, Role.STAFF_WAREHOUSE)
  @ApiOperation({ summary: 'Cập nhật đơn nhập hàng (chỉ khi draft)' })
  update(@Param('id') id: string, @Body() body: any) {
    return this.service.update(id, body);
  }

  @Post(':id/receive')
  @Roles(Role.STAFF_WAREHOUSE, Role.ADMIN)
  @ApiOperation({ summary: 'Xác nhận nhận hàng, cộng tồn kho' })
  receive(@Param('id') id: string, @CurrentUser('_id') userId: string) {
    return this.service.receive(id, userId);
  }

  @Delete(':id')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Hủy đơn nhập hàng' })
  cancel(@Param('id') id: string) {
    return this.service.cancel(id);
  }
}
