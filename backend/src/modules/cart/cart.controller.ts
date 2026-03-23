import { Controller, Get, Post, Put, Delete, Body, Param, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { CartService } from './cart.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@ApiTags('Cart')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('cart')
export class CartController {
  constructor(private readonly cartService: CartService) {}

  @Get()
  getCart(@CurrentUser('_id') userId: string) {
    return this.cartService.getCart(userId);
  }

  @Post('items')
  addItem(@CurrentUser('_id') userId: string, @Body() body: { productId: string; quantity: number }) {
    return this.cartService.addItem(userId, body.productId, body.quantity || 1);
  }

  @Put('items/:productId')
  updateItem(
    @CurrentUser('_id') userId: string,
    @Param('productId') productId: string,
    @Body() body: { quantity: number },
  ) {
    return this.cartService.updateItem(userId, productId, body.quantity);
  }

  @Delete('items/:productId')
  removeItem(@CurrentUser('_id') userId: string, @Param('productId') productId: string) {
    return this.cartService.removeItem(userId, productId);
  }

  @Delete()
  clearCart(@CurrentUser('_id') userId: string) {
    return this.cartService.clearCart(userId);
  }

  @Post('merge')
  mergeCart(
    @CurrentUser('_id') userId: string,
    @Body() body: { items: Array<{ productId: string; quantity: number }> },
  ) {
    return this.cartService.mergeCart(userId, body.items || []);
  }
}
