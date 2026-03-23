import { Controller, Get, Post, Put, Param, Body, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles, Role } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { PayrollService } from './payroll.service';

@ApiTags('Payroll - Bảng lương')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('payroll')
export class PayrollController {
  constructor(private readonly service: PayrollService) {}

  @Get()
  @Roles(Role.ADMIN, Role.MANAGER, Role.ACCOUNTANT)
  @ApiOperation({ summary: 'Danh sách bảng lương' })
  findAll(@Query() query: any) {
    return this.service.findAll(query);
  }

  @Get('summary')
  @Roles(Role.ADMIN, Role.ACCOUNTANT)
  @ApiOperation({ summary: 'Tổng hợp lương tháng ?month=&year=' })
  getSummary(@Query('month') month: string, @Query('year') year: string) {
    return this.service.getSummary(Number(month), Number(year));
  }

  @Get(':id')
  @Roles(Role.ADMIN, Role.MANAGER, Role.ACCOUNTANT)
  @ApiOperation({ summary: 'Chi tiết bảng lương' })
  findById(@Param('id') id: string) {
    return this.service.findById(id);
  }

  @Post('generate')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Tạo bảng lương tháng cho tất cả NV ?month=&year=' })
  generate(@Query('month') month: string, @Query('year') year: string) {
    return this.service.generateBulk(Number(month), Number(year));
  }

  @Post()
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Tạo bảng lương thủ công' })
  create(@Body() body: any) {
    return this.service.create(body);
  }

  @Put(':id')
  @Roles(Role.ADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Cập nhật bảng lương (bonus/deduction)' })
  update(@Param('id') id: string, @Body() body: any) {
    return this.service.update(id, body);
  }

  @Put(':id/approve')
  @Roles(Role.ADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Duyệt bảng lương' })
  approve(@Param('id') id: string, @CurrentUser('_id') adminId: string) {
    return this.service.approve(id, adminId);
  }

  @Put(':id/paid')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Đánh dấu đã thanh toán lương' })
  markPaid(@Param('id') id: string) {
    return this.service.markPaid(id);
  }
}
