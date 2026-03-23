import { Controller, Get, Post, Delete, Param, Body, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { WishlistService } from './wishlist.service';

@ApiTags('Wishlist')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('wishlist')
export class WishlistController {
  constructor(private readonly service: WishlistService) {}

  @Get()
  @ApiOperation({ summary: 'Danh sách yêu thích [customer]' })
  getWishlist(@CurrentUser('_id') userId: string) {
    return this.service.getWishlist(userId);
  }

  @Get('ids')
  @ApiOperation({ summary: 'Chỉ lấy danh sách productId yêu thích (dùng cho UI check icon)' })
  getWishlistIds(@CurrentUser('_id') userId: string) {
    return this.service.getWishlistIds(userId);
  }

  @Post(':productId')
  @ApiOperation({ summary: 'Thêm vào yêu thích [customer]' })
  add(@CurrentUser('_id') userId: string, @Param('productId') productId: string) {
    return this.service.addToWishlist(userId, productId);
  }

  @Delete(':productId')
  @ApiOperation({ summary: 'Xóa khỏi yêu thích [customer]' })
  remove(@CurrentUser('_id') userId: string, @Param('productId') productId: string) {
    return this.service.removeFromWishlist(userId, productId);
  }

  @Public()
  @Post('/compare')
  @ApiOperation({ summary: 'So sánh sản phẩm tối đa 4 SP [public]' })
  compare(@Body('productIds') productIds: string[]) {
    return this.service.compare(productIds);
  }
}
