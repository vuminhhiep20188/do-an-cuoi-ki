import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Cart, CartDocument } from './schemas/cart.schema';
import { Product, ProductDocument } from '../products/schemas/product.schema';

@Injectable()
export class CartService {
  constructor(
    @InjectModel(Cart.name) private cartModel: Model<CartDocument>,
    @InjectModel(Product.name) private productModel: Model<ProductDocument>,
  ) {}

  private calcSubtotal(items: any[]): number {
    return items.reduce((sum, i) => sum + i.price * i.quantity, 0);
  }

  async getCart(userId: string) {
    const cart = await this.cartModel.findOne({ userId }).lean();
    const items = cart?.items || [];
    return { items, coupon: cart?.coupon ?? null, subtotal: this.calcSubtotal(items) };
  }

  async addItem(userId: string, productId: string, quantity: number) {
    const product = await this.productModel.findById(productId);
    if (!product || product.isDeleted || product.status !== 'active') {
      throw new NotFoundException('Sản phẩm không tồn tại hoặc đã ngừng bán');
    }
    if (product.inventory.availableStock < quantity) {
      throw new BadRequestException('Không đủ hàng tồn kho');
    }

    let cart = await this.cartModel.findOne({ userId });
    if (!cart) {
      cart = await this.cartModel.create({ userId, items: [] });
    }

    const existingIdx = cart.items.findIndex((i: any) => i.productId.toString() === productId);
    if (existingIdx >= 0) {
      cart.items[existingIdx].quantity += quantity;
    } else {
      cart.items.push({
        productId: productId as any,
        productName: product.name,
        sku: product.sku,
        price: product.pricing.retailPrice,
        quantity,
        image: product.images?.[0] || null,
      } as any);
    }

    await cart.save();
    return this.getCart(userId);
  }

  async updateItem(userId: string, productId: string, quantity: number) {
    const cart = await this.cartModel.findOne({ userId });
    if (!cart) return this.getCart(userId);

    if (quantity <= 0) {
      cart.items = cart.items.filter((i: any) => i.productId.toString() !== productId) as any;
    } else {
      const item = cart.items.find((i: any) => i.productId.toString() === productId);
      if (item) item.quantity = quantity;
    }

    await cart.save();
    return this.getCart(userId);
  }

  async removeItem(userId: string, productId: string) {
    const cart = await this.cartModel.findOne({ userId });
    if (!cart) return this.getCart(userId);

    cart.items = cart.items.filter((i: any) => i.productId.toString() !== productId) as any;
    await cart.save();
    return this.getCart(userId);
  }

  async clearCart(userId: string) {
    await this.cartModel.findOneAndUpdate(
      { userId },
      { $set: { items: [], coupon: null } },
      { upsert: true },
    );
    return { items: [], coupon: null, subtotal: 0 };
  }

  /**
   * Merge giỏ hàng guest (localStorage) vào giỏ hàng server khi đăng nhập.
   * Rule: nếu sản phẩm đã có trên server → lấy số lượng lớn hơn.
   */
  async mergeCart(userId: string, guestItems: Array<{ productId: string; quantity: number }>) {
    if (!guestItems || guestItems.length === 0) return this.getCart(userId);

    let cart = await this.cartModel.findOne({ userId });
    if (!cart) {
      cart = await this.cartModel.create({ userId, items: [] });
    }

    for (const guestItem of guestItems) {
      const product = await this.productModel.findById(guestItem.productId).lean();
      if (!product || (product as any).isDeleted || (product as any).status !== 'active') continue;

      const existingIdx = cart.items.findIndex(
        (i: any) => i.productId.toString() === guestItem.productId,
      );
      if (existingIdx >= 0) {
        cart.items[existingIdx].quantity = Math.max(
          cart.items[existingIdx].quantity,
          guestItem.quantity,
        );
      } else {
        cart.items.push({
          productId: guestItem.productId as any,
          productName: (product as any).name,
          sku: (product as any).sku,
          price: (product as any).pricing.retailPrice,
          quantity: guestItem.quantity,
          image: (product as any).images?.[0] || null,
        } as any);
      }
    }

    await cart.save();
    return this.getCart(userId);
  }
}
