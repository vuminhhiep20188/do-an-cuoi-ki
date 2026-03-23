import { Controller, Get, Query, Res, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { Response } from 'express';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles, Role } from '../../common/decorators/roles.decorator';
import { ReportsService } from './reports.service';
import { ExportService } from './export.service';

@ApiTags('Reports - Báo cáo')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('reports')
export class ReportsController {
  constructor(
    private readonly service: ReportsService,
    private readonly exportService: ExportService,
  ) {}

  @Get('revenue')
  @Roles(Role.ADMIN, Role.MANAGER, Role.ACCOUNTANT)
  @ApiOperation({ summary: 'Báo cáo doanh thu ?from=&to=&channel=&groupBy=day|month' })
  getRevenue(@Query() query: any) {
    return this.service.getRevenueReport(query);
  }

  @Get('inventory')
  @Roles(Role.ADMIN, Role.MANAGER, Role.STAFF_WAREHOUSE, Role.ACCOUNTANT)
  @ApiOperation({ summary: 'Báo cáo tồn kho' })
  getInventory() {
    return this.service.getInventoryReport();
  }

  @Get('profit')
  @Roles(Role.ADMIN, Role.ACCOUNTANT)
  @ApiOperation({ summary: 'Báo cáo lợi nhuận ước tính ?from=&to=' })
  getProfit(@Query() query: any) {
    return this.service.getProfitReport(query);
  }

  @Get('orders')
  @Roles(Role.ADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Báo cáo đơn hàng theo trạng thái và kênh ?from=&to=&channel=' })
  getOrders(@Query() query: any) {
    return this.service.getOrdersReport(query);
  }

  @Get('channels')
  @Roles(Role.ADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Báo cáo doanh thu theo kênh ?from=&to=' })
  getChannels(@Query() query: any) {
    return this.service.getChannelsReport(query);
  }

  // ─── Export Endpoints ──────────────────────────────────────────────────────

  @Get('export/revenue')
  @Roles(Role.ADMIN, Role.MANAGER, Role.ACCOUNTANT)
  @ApiOperation({ summary: 'Xuất báo cáo doanh thu ?from=&to=&groupBy=&format=pdf|excel' })
  async exportRevenue(@Query() query: any, @Res() res: Response) {
    const reportData = (await this.service.getRevenueReport(query)).data;
    const fmt = query.format === 'pdf' ? 'pdf' : 'excel';
    const filename = `doanh-thu-${query.from || 'all'}`;

    if (fmt === 'pdf') {
      const buf = await this.exportService.revenueToPdf(reportData, query.from, query.to);
      res.set({
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${filename}.pdf"`,
        'Content-Length': buf.length,
      }).end(buf);
    } else {
      const buf = await this.exportService.revenueToExcel(reportData, query.from, query.to);
      res.set({
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${filename}.xlsx"`,
        'Content-Length': buf.length,
      }).end(buf);
    }
  }

  @Get('export/inventory')
  @Roles(Role.ADMIN, Role.MANAGER, Role.STAFF_WAREHOUSE, Role.ACCOUNTANT)
  @ApiOperation({ summary: 'Xuất báo cáo tồn kho ?format=pdf|excel' })
  async exportInventory(@Query() query: any, @Res() res: Response) {
    const reportData = (await this.service.getInventoryReport()).data;
    const fmt = query.format === 'pdf' ? 'pdf' : 'excel';

    if (fmt === 'pdf') {
      const buf = await this.exportService.inventoryToPdf(reportData);
      res.set({
        'Content-Type': 'application/pdf',
        'Content-Disposition': 'attachment; filename="ton-kho.pdf"',
        'Content-Length': buf.length,
      }).end(buf);
    } else {
      const buf = await this.exportService.inventoryToExcel(reportData);
      res.set({
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': 'attachment; filename="ton-kho.xlsx"',
        'Content-Length': buf.length,
      }).end(buf);
    }
  }

  @Get('export/orders')
  @Roles(Role.ADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Xuất báo cáo đơn hàng ?from=&to=&format=pdf|excel' })
  async exportOrders(@Query() query: any, @Res() res: Response) {
    const reportData = (await this.service.getOrdersReport(query)).data;
    const fmt = query.format === 'pdf' ? 'pdf' : 'excel';
    const filename = `don-hang-${query.from || 'all'}`;

    if (fmt === 'pdf') {
      const buf = await this.exportService.ordersToPdf(reportData, query.from, query.to);
      res.set({
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${filename}.pdf"`,
        'Content-Length': buf.length,
      }).end(buf);
    } else {
      const buf = await this.exportService.ordersToExcel(reportData, query.from, query.to);
      res.set({
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${filename}.xlsx"`,
        'Content-Length': buf.length,
      }).end(buf);
    }
  }
}
