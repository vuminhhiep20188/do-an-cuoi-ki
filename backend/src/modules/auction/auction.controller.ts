import {
  Controller,
  Get,
  Post,
  Delete,
  Param,
  Query,
  Body,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { AuctionService } from './auction.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles, Role } from '../../common/decorators/roles.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@ApiTags('Auctions')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('auctions')
export class AuctionController {
  constructor(private readonly auctionService: AuctionService) {}

  /** Danh sách đấu giá công khai */
  @Public()
  @Get()
  findAll(@Query() query: any) {
    return this.auctionService.findAll(query);
  }

  /** Chi tiết phiên đấu giá (đặt trước :id để tránh conflict) */
  @Get('me/selling')
  getMyAuctions(@CurrentUser('_id') userId: string, @Query() query: any) {
    return this.auctionService.getMyAuctions(userId, query);
  }

  @Get('me/bidding')
  getMyBids(@CurrentUser('_id') userId: string, @Query() query: any) {
    return this.auctionService.getMyBids(userId, query);
  }

  /** Admin: xem tất cả */
  @Roles(Role.ADMIN, Role.MANAGER)
  @Get('admin/all')
  adminFindAll(@Query() query: any) {
    return this.auctionService.adminFindAll(query);
  }

  /** Admin: kích hoạt phiên pending */
  @Roles(Role.ADMIN, Role.MANAGER)
  @Post('admin/activate')
  activatePending() {
    return this.auctionService.activatePendingAuctions();
  }

  /** Admin: kết thúc phiên hết giờ */
  @Roles(Role.ADMIN, Role.MANAGER)
  @Post('admin/finalize')
  finalizeExpired() {
    return this.auctionService.finalizeExpiredAuctions();
  }

  @Public()
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.auctionService.findById(id);
  }

  /** Tạo phiên đấu giá mới */
  @Post()
  create(@Body() body: any, @CurrentUser('_id') userId: string) {
    return this.auctionService.create(body, userId);
  }

  /** Đặt giá */
  @Post(':id/bid')
  placeBid(
    @Param('id') id: string,
    @Body() body: { amount: number },
    @CurrentUser('_id') userId: string,
    @CurrentUser('profile') profile: any,
  ) {
    const fullName = profile?.fullName || 'Ẩn danh';
    return this.auctionService.placeBid(id, body, userId, fullName);
  }

  /** Hủy phiên đấu giá */
  @Delete(':id')
  cancel(
    @Param('id') id: string,
    @CurrentUser('_id') userId: string,
    @CurrentUser('role') role: string,
  ) {
    return this.auctionService.cancelAuction(id, userId, role);
  }
}
