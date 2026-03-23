import { Controller, Get, Post, Put, Patch, Delete, Param, Body, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { UsersService } from './users.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles, Role } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@ApiTags('Users')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  // ─── Admin/Manager endpoints ─────────────────────────────────────────────────

  @Get()
  @Roles(Role.ADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Danh sách người dùng [admin, manager]' })
  findAll(@Query() query: any) {
    return this.usersService.findAll(query);
  }

  @Get('stats')
  @Roles(Role.ADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Thống kê người dùng [admin, manager]' })
  getStats() {
    return this.usersService.getStats();
  }

  @Post('staff')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Tạo tài khoản nhân viên [admin]' })
  createStaff(@Body() body: any) {
    return this.usersService.createStaff(body);
  }

  @Get(':id')
  @Roles(Role.ADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Chi tiết người dùng [admin, manager]' })
  findById(@Param('id') id: string) {
    return this.usersService.findById(id);
  }

  @Patch(':id/info')
  @Roles(Role.ADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Admin sửa thông tin khách hàng [admin, manager]' })
  adminUpdateCustomer(@Param('id') id: string, @Body() body: any) {
    return this.usersService.adminUpdateCustomer(id, body);
  }

  @Get(':id/orders')
  @Roles(Role.ADMIN, Role.MANAGER, Role.STAFF_SALES)
  @ApiOperation({ summary: 'Lịch sử đơn hàng của khách [admin, manager, staff_sales]' })
  getCustomerOrders(@Param('id') id: string, @Query() query: any) {
    return this.usersService.getCustomerOrders(id, query);
  }

  @Get(':id/debt')
  @Roles(Role.ADMIN, Role.MANAGER, Role.ACCOUNTANT)
  @ApiOperation({ summary: 'Công nợ của khách hàng [admin, manager, accountant]' })
  getCustomerDebt(@Param('id') id: string) {
    return this.usersService.getCustomerDebt(id);
  }

  @Post(':id/addresses')
  @Roles(Role.ADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Admin thêm địa chỉ khách hàng' })
  adminAddAddress(@Param('id') id: string, @Body() body: any) {
    return this.usersService.adminAddAddress(id, body);
  }

  @Patch(':id/addresses/:addressId')
  @Roles(Role.ADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Admin sửa địa chỉ khách hàng' })
  adminUpdateAddress(@Param('id') id: string, @Param('addressId') addressId: string, @Body() body: any) {
    return this.usersService.adminUpdateAddress(id, addressId, body);
  }

  @Delete(':id/addresses/:addressId')
  @Roles(Role.ADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Admin xóa địa chỉ khách hàng' })
  adminDeleteAddress(@Param('id') id: string, @Param('addressId') addressId: string) {
    return this.usersService.adminDeleteAddress(id, addressId);
  }

  @Patch(':id/status')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Cập nhật trạng thái tài khoản [admin]' })
  updateStatus(@Param('id') id: string, @Body('isActive') isActive: boolean) {
    return this.usersService.updateStatus(id, isActive);
  }

  @Patch(':id/role')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Cập nhật vai trò [admin]' })
  updateRole(@Param('id') id: string, @Body('role') role: string) {
    return this.usersService.updateRole(id, role);
  }

  // ─── Me endpoints (tất cả roles) ────────────────────────────────────────────

  @Get('me/profile')
  @ApiOperation({ summary: 'Xem profile cá nhân [all]' })
  getMyProfile(@CurrentUser('_id') userId: string) {
    return this.usersService.getMyProfile(userId);
  }

  @Put('me/profile')
  @ApiOperation({ summary: 'Cập nhật profile cá nhân [all]' })
  updateMyProfile(@CurrentUser('_id') userId: string, @Body() body: any) {
    return this.usersService.updateMyProfile(userId, body);
  }

  @Put('me/password')
  @ApiOperation({ summary: 'Đổi mật khẩu [all]' })
  changePassword(@CurrentUser('_id') userId: string, @Body() body: { currentPassword: string; newPassword: string }) {
    return this.usersService.changePassword(userId, body);
  }

  // ─── Address endpoints ───────────────────────────────────────────────────────

  @Get('me/addresses')
  @ApiOperation({ summary: 'Danh sách địa chỉ [customer]' })
  getMyAddresses(@CurrentUser('_id') userId: string) {
    return this.usersService.getMyAddresses(userId);
  }

  @Post('me/addresses')
  @ApiOperation({ summary: 'Thêm địa chỉ [customer]' })
  addAddress(@CurrentUser('_id') userId: string, @Body() body: any) {
    return this.usersService.addAddress(userId, body);
  }

  @Put('me/addresses/:addressId')
  @ApiOperation({ summary: 'Cập nhật địa chỉ [customer]' })
  updateAddress(
    @CurrentUser('_id') userId: string,
    @Param('addressId') addressId: string,
    @Body() body: any,
  ) {
    return this.usersService.updateAddress(userId, addressId, body);
  }

  @Delete('me/addresses/:addressId')
  @ApiOperation({ summary: 'Xóa địa chỉ [customer]' })
  deleteAddress(
    @CurrentUser('_id') userId: string,
    @Param('addressId') addressId: string,
  ) {
    return this.usersService.deleteAddress(userId, addressId);
  }
}
