import { Injectable, NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { User, UserDocument } from '../users/schemas/user.schema';
import { Product, ProductDocument } from '../products/schemas/product.schema';

@Injectable()
export class WishlistService {
  constructor(
    @InjectModel(User.name) private userModel: Model<UserDocument>,
    @InjectModel(Product.name) private productModel: Model<ProductDocument>,
  ) {}

  async getWishlist(userId: string) {
    const user = await this.userModel.findById(userId).select('wishlist').lean();
    const productIds = user?.wishlist || [];
    if (productIds.length === 0) return { data: [], count: 0 };

    const products = await this.productModel
      .find({ _id: { $in: productIds }, isDeleted: false })
      .select('name slug sku brand images pricing ratings inventory.availableStock attributes.gender attributes.concentration status');

    return { data: products, count: products.length };
  }

  async addToWishlist(userId: string, productId: string) {
    const product = await this.productModel.findById(productId);
    if (!product || product.isDeleted) throw new NotFoundException('Sản phẩm không tồn tại');

    const user = await this.userModel.findById(userId).select('wishlist');
    if (!user) throw new NotFoundException('Không tìm thấy người dùng');

    const alreadyIn = user.wishlist.some((id) => id.toString() === productId);
    if (alreadyIn) throw new ConflictException('Sản phẩm đã có trong danh sách yêu thích');

    user.wishlist.push(productId as any);
    await user.save();

    return { message: 'Đã thêm vào yêu thích', data: { count: user.wishlist.length } };
  }

  async removeFromWishlist(userId: string, productId: string) {
    const user = await this.userModel.findById(userId).select('wishlist');
    if (!user) throw new NotFoundException('Không tìm thấy người dùng');

    const before = user.wishlist.length;
    user.wishlist = user.wishlist.filter((id) => id.toString() !== productId) as any;
    if (user.wishlist.length === before) throw new NotFoundException('Sản phẩm không có trong danh sách yêu thích');

    await user.save();
    return { message: 'Đã xóa khỏi yêu thích', data: { count: user.wishlist.length } };
  }

  async getWishlistIds(userId: string): Promise<string[]> {
    const user = await this.userModel.findById(userId).select('wishlist').lean();
    return (user?.wishlist || []).map((id) => id.toString());
  }

  async compare(productIds: string[]) {
    if (!productIds || productIds.length === 0) throw new BadRequestException('Cần ít nhất 1 sản phẩm để so sánh');
    if (productIds.length > 4) throw new BadRequestException('Tối đa 4 sản phẩm khi so sánh');
    const products = await this.productModel
      .find({ _id: { $in: productIds }, isDeleted: false })
      .select('name slug sku brand images pricing ratings inventory.availableStock attributes channels status');
    return { data: products };
  }
}
