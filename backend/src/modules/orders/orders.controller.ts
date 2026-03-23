import { Controller, Get, Post, Put, Patch, Body, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { OrdersService } from './orders.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles, Role } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@ApiTags('Orders')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Roles(Role.ADMIN, Role.MANAGER, Role.STAFF_SALES, Role.STAFF_WAREHOUSE)
  @Get()
  findAll(@Query() query: any) {
    return this.ordersService.findAll(query);
  }

  @Get('me')
  findMyOrders(@CurrentUser('_id') userId: string, @Query() query: any) {
    return this.ordersService.findMyOrders(userId, query);
  }

  @Get(':id')
  findOne(
    @Param('id') id: string,
    @CurrentUser('_id') userId: string,
    @CurrentUser('role') role: string,
  ) {
    return this.ordersService.findById(id, userId, role);
  }

  @Post()
  create(@Body() body: any, @CurrentUser('_id') userId: string) {
    return this.ordersService.create(body, userId);
  }

  @Roles(Role.ADMIN, Role.MANAGER, Role.STAFF_SALES)
  @Put(':id/status')
  updateStatus(
    @Param('id') id: string,
    @Body() body: { status: string; note?: string },
    @CurrentUser('_id') staffId: string,
  ) {
    return this.ordersService.updateStatus(id, body.status, body.note || '', staffId);
  }

  @Roles(Role.ADMIN, Role.MANAGER, Role.ACCOUNTANT)
  @Patch(':id/pay-debt')
  payDebt(
    @Param('id') id: string,
    @Body() body: { amount: number; paymentMethod?: string; note?: string },
    @CurrentUser('_id') staffId: string,
  ) {
    return this.ordersService.payDebt(id, body, staffId);
  }

  @Put(':id/cancel')
  cancel(
    @Param('id') id: string,
    @CurrentUser('_id') userId: string,
    @CurrentUser('role') role: string,
  ) {
    return this.ordersService.cancel(id, userId, role);
  }
}
