import { Controller, Get, Post, Param, Body, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles, Role } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { PosService } from './pos.service';

@ApiTags('POS')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('pos')
export class PosController {
  constructor(private readonly service: PosService) {}

  @Get('products/search')
  @Roles(Role.ADMIN, Role.STAFF_SALES, Role.MANAGER)
  @ApiOperation({ summary: 'Tìm sản phẩm POS theo tên/sku/barcode' })
  search(@Query('keyword') keyword: string) {
    return this.service.searchProduct(keyword);
  }

  @Get('products/barcode/:barcode')
  @Roles(Role.ADMIN, Role.STAFF_SALES, Role.MANAGER)
  @ApiOperation({ summary: 'Tìm sản phẩm theo barcode' })
  getByBarcode(@Param('barcode') barcode: string) {
    return this.service.getProductByBarcode(barcode);
  }

  @Post('orders')
  @Roles(Role.ADMIN, Role.STAFF_SALES)
  @ApiOperation({ summary: 'Tạo đơn bán tại quầy POS' })
  createOrder(@Body() body: any, @CurrentUser('_id') staffId: string) {
    return this.service.createPosOrder(body, staffId);
  }

  @Post('platform-orders')
  @Roles(Role.ADMIN, Role.STAFF_SALES, Role.MANAGER)
  @ApiOperation({ summary: 'Nhập đơn sàn TMĐT (Shopee/Lazada/TikTok) — tự động trừ kho' })
  createPlatformOrder(@Body() body: any, @CurrentUser('_id') staffId: string) {
    return this.service.createPlatformOrder(body, staffId);
  }

  @Get('platform-orders')
  @Roles(Role.ADMIN, Role.STAFF_SALES, Role.MANAGER, Role.ACCOUNTANT)
  @ApiOperation({ summary: 'Danh sách đơn sàn TMĐT ?platform=shopee&page=&limit=' })
  getPlatformOrders(@Query() query: any) {
    return this.service.getPlatformOrders(query);
  }

  @Post('wholesale-orders')
  @Roles(Role.ADMIN, Role.STAFF_SALES, Role.MANAGER)
  @ApiOperation({ summary: 'Tạo đơn bán sỉ — gắn khách hàng, điều chỉnh giá, công nợ' })
  createWholesaleOrder(@Body() body: any, @CurrentUser('_id') staffId: string) {
    return this.service.createWholesaleOrder(body, staffId);
  }

  @Get('wholesale-orders')
  @Roles(Role.ADMIN, Role.STAFF_SALES, Role.MANAGER, Role.ACCOUNTANT)
  @ApiOperation({ summary: 'Danh sách đơn bán sỉ ?paymentStatus=paid|partial|unpaid' })
  getWholesaleOrders(@Query() query: any) {
    return this.service.getWholesaleOrders(query);
  }

  @Get('summary/today')
  @Roles(Role.ADMIN, Role.MANAGER, Role.STAFF_SALES)
  @ApiOperation({ summary: 'Tổng kết bán hàng POS hôm nay' })
  getDailySummary() {
    return this.service.getDailySummary();
  }
}
