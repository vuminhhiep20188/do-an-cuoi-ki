import { Controller, Get, Post, Put, Param, Body, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles, Role } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ReturnsService } from './returns.service';

@ApiTags('Returns')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('returns')
export class ReturnsController {
  constructor(private readonly service: ReturnsService) {}

  @Get()
  @Roles(Role.ADMIN, Role.MANAGER, Role.STAFF_SALES, Role.STAFF_WAREHOUSE)
  @ApiOperation({ summary: 'Danh sách yêu cầu trả hàng' })
  findAll(@Query() query: any) {
    return this.service.findAll(query);
  }

  @Get(':id')
  @Roles(Role.ADMIN, Role.STAFF_SALES, Role.STAFF_WAREHOUSE)
  @ApiOperation({ summary: 'Chi tiết yêu cầu trả hàng' })
  findById(@Param('id') id: string) {
    return this.service.findById(id);
  }

  @Post()
  @Roles(Role.ADMIN, Role.STAFF_SALES, Role.CUSTOMER)
  @ApiOperation({ summary: 'Tạo yêu cầu trả hàng' })
  create(@Body() body: any, @CurrentUser('_id') userId: string) {
    return this.service.create(body, userId);
  }

  @Put(':id/approve')
  @Roles(Role.ADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Duyệt yêu cầu trả hàng' })
  approve(@Param('id') id: string, @CurrentUser('_id') userId: string) {
    return this.service.approve(id, userId);
  }

  @Put(':id/complete')
  @Roles(Role.ADMIN, Role.STAFF_WAREHOUSE)
  @ApiOperation({ summary: 'Hoàn tất trả hàng, cập nhật tồn kho' })
  complete(@Param('id') id: string, @CurrentUser('_id') userId: string) {
    return this.service.complete(id, userId);
  }

  @Put(':id/reject')
  @Roles(Role.ADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Từ chối yêu cầu trả hàng' })
  reject(@Param('id') id: string, @Body('note') note: string, @CurrentUser('_id') userId: string) {
    return this.service.reject(id, note, userId);
  }
}
