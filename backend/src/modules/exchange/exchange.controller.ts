import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Query,
  Body,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { ExchangeService } from './exchange.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles, Role } from '../../common/decorators/roles.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@ApiTags('Exchange')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('exchange')
export class ExchangeController {
  constructor(private readonly exchangeService: ExchangeService) {}

  // ─── Admin endpoints ────────────────────────────────────────────────────────

  @Roles(Role.ADMIN, Role.MANAGER)
  @Get('admin/posts')
  adminGetAllPosts(@Query() query: any) {
    return this.exchangeService.adminGetAllPosts(query);
  }

  @Roles(Role.ADMIN, Role.MANAGER)
  @Get('admin/requests')
  adminGetAllRequests(@Query() query: any) {
    return this.exchangeService.adminGetAllRequests(query);
  }

  // ─── Exchange Posts ─────────────────────────────────────────────────────────

  /** Danh sách bài đăng trao đổi công khai */
  @Public()
  @Get('posts')
  findAllPosts(@Query() query: any) {
    return this.exchangeService.findAllPosts(query);
  }

  /** Bài đăng của tôi */
  @Get('posts/me')
  getMyPosts(@CurrentUser('_id') userId: string, @Query() query: any) {
    return this.exchangeService.getMyPosts(userId, query);
  }

  /** Chi tiết bài đăng */
  @Public()
  @Get('posts/:id')
  findPost(@Param('id') id: string) {
    return this.exchangeService.findPostById(id);
  }

  /** Tạo bài đăng trao đổi */
  @Post('posts')
  createPost(@Body() body: any, @CurrentUser('_id') userId: string) {
    return this.exchangeService.createPost(body, userId);
  }

  /** Đóng bài đăng */
  @Patch('posts/:id/close')
  closePost(@Param('id') id: string, @CurrentUser('_id') userId: string) {
    return this.exchangeService.closePost(id, userId);
  }

  // ─── Exchange Requests ──────────────────────────────────────────────────────

  /** Gửi đề nghị trao đổi */
  @Post('posts/:postId/requests')
  sendRequest(
    @Param('postId') postId: string,
    @Body() body: any,
    @CurrentUser('_id') userId: string,
  ) {
    return this.exchangeService.sendRequest(postId, body, userId);
  }

  /** Xem danh sách đề nghị nhận được cho bài đăng (có filter postId) */
  @Get('posts/:postId/requests')
  getRequestsForPost(
    @Param('postId') postId: string,
    @CurrentUser('_id') userId: string,
  ) {
    return this.exchangeService.getReceivedRequests(userId, { postId });
  }

  /** Các đề nghị tôi đã gửi */
  @Get('requests/me/sent')
  getMyRequests(@CurrentUser('_id') userId: string, @Query() query: any) {
    return this.exchangeService.getMyRequests(userId, query);
  }

  /** Các đề nghị tôi nhận được (tổng hợp theo user, không phải theo post) */
  @Get('requests/me/received')
  getReceivedRequests(@CurrentUser('_id') userId: string, @Query() query: any) {
    return this.exchangeService.getReceivedRequests(userId, query);
  }

  /** Chấp nhận đề nghị */
  @Patch('requests/:id/accept')
  acceptRequest(@Param('id') id: string, @CurrentUser('_id') userId: string) {
    return this.exchangeService.respondRequest(id, 'accept', userId);
  }

  /** Từ chối đề nghị */
  @Patch('requests/:id/reject')
  rejectRequest(@Param('id') id: string, @CurrentUser('_id') userId: string) {
    return this.exchangeService.respondRequest(id, 'reject', userId);
  }

  /** Hủy đề nghị (người gửi hủy) */
  @Delete('requests/:id')
  cancelRequest(@Param('id') id: string, @CurrentUser('_id') userId: string) {
    return this.exchangeService.cancelRequest(id, userId);
  }

  /** Xác nhận hoàn tất trao đổi */
  @Patch('requests/:id/complete')
  completeRequest(@Param('id') id: string, @CurrentUser('_id') userId: string) {
    return this.exchangeService.completeRequest(id, userId);
  }
}
