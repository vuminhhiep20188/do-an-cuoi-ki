import { Controller, Get, Post, Put, Delete, Param, Body, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles, Role } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { CostsService } from './costs.service';

@ApiTags('Costs - Chi phí')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('costs')
export class CostsController {
  constructor(private readonly service: CostsService) {}

  @Get()
  @Roles(Role.ADMIN, Role.MANAGER, Role.ACCOUNTANT)
  @ApiOperation({ summary: 'Danh sách chi phí' })
  findAll(@Query() query: any) {
    return this.service.findAll(query);
  }

  @Get('summary')
  @Roles(Role.ADMIN, Role.ACCOUNTANT)
  @ApiOperation({ summary: 'Tổng hợp chi phí theo tháng ?month=&year=' })
  getSummary(@Query('month') month: string, @Query('year') year: string) {
    return this.service.getSummary(Number(month), Number(year));
  }

  @Get(':id')
  @Roles(Role.ADMIN, Role.ACCOUNTANT)
  @ApiOperation({ summary: 'Chi tiết chi phí' })
  findById(@Param('id') id: string) {
    return this.service.findById(id);
  }

  @Post()
  @Roles(Role.ADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Thêm chi phí' })
  create(@Body() body: any, @CurrentUser('_id') userId: string) {
    return this.service.create(body, userId);
  }

  @Put(':id')
  @Roles(Role.ADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Cập nhật chi phí' })
  update(@Param('id') id: string, @Body() body: any) {
    return this.service.update(id, body);
  }

  @Delete(':id')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Xóa chi phí' })
  remove(@Param('id') id: string) {
    return this.service.remove(id);
  }
}
