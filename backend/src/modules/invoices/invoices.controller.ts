import { Controller, Get, Patch, Param, Query, Body, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles, Role } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { InvoicesService } from './invoices.service';

@ApiTags('Invoices')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('invoices')
export class InvoicesController {
  constructor(private readonly service: InvoicesService) {}

  @Get()
  @Roles(Role.ADMIN, Role.MANAGER, Role.ACCOUNTANT)
  @ApiOperation({ summary: 'Danh sách hóa đơn (đơn đã hoàn thành)' })
  findAll(@Query() query: any) {
    return this.service.findAll(query);
  }

  @Patch(':id')
  @Roles(Role.ADMIN, Role.MANAGER, Role.ACCOUNTANT)
  @ApiOperation({ summary: 'Cập nhật hóa đơn (thông tin KH, thanh toán, ghi chú)' })
  updateInvoice(@Param('id') id: string, @Body() body: any) {
    return this.service.updateInvoice(id, body);
  }

  @Get('order/:orderId')
  @Roles(Role.ADMIN, Role.STAFF_SALES, Role.ACCOUNTANT, Role.CUSTOMER)
  @ApiOperation({ summary: 'Hóa đơn theo đơn hàng' })
  getOrderInvoice(
    @Param('orderId') orderId: string,
    @CurrentUser('_id') userId: string,
    @CurrentUser('role') userRole: string,
  ) {
    return this.service.getOrderInvoice(orderId, userId, userRole);
  }
}
