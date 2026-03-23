import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Review, ReviewDocument } from './schemas/review.schema';
import { Product, ProductDocument } from '../products/schemas/product.schema';
import { getPaginationOptions, getPaginationMeta } from '../../common/utils/pagination';

@Injectable()
export class ReviewsService {
  constructor(
    @InjectModel(Review.name) private reviewModel: Model<ReviewDocument>,
    @InjectModel(Product.name) private productModel: Model<ProductDocument>,
  ) {}

  async findByProduct(productId: string, query: any) {
    const { page, limit, skip } = getPaginationOptions(query);
    const [items, total] = await Promise.all([
      this.reviewModel.find({ productId, status: 'approved' })
        .populate('userId', 'profile.fullName profile.avatar')
        .sort({ createdAt: -1 }).skip(skip).limit(limit),
      this.reviewModel.countDocuments({ productId, status: 'approved' }),
    ]);
    return { data: { items, ...getPaginationMeta(total, page, limit) } };
  }

  async findAll(query: any) {
    const { page, limit, skip, sort } = getPaginationOptions(query);
    const filter: any = {};
    if (query.status) filter.status = query.status;
    if (query.productId) filter.productId = query.productId;
    const [items, total] = await Promise.all([
      this.reviewModel.find(filter).populate('userId', 'email profile.fullName').sort(sort as any).skip(skip).limit(limit),
      this.reviewModel.countDocuments(filter),
    ]);
    return { data: { items, ...getPaginationMeta(total, page, limit) } };
  }

  async create(dto: any, userId: string) {
    const review = await this.reviewModel.findOneAndUpdate(
      { productId: dto.productId, userId },
      { ...dto, userId, status: 'approved' },
      { upsert: true, new: true },
    );
    await this.recalculateProductRating(dto.productId);
    return { data: review, message: 'Gửi đánh giá thành công' };
  }

  async approve(id: string, adminId: string) {
    const review = await this.reviewModel.findByIdAndUpdate(id, { status: 'approved', approvedBy: adminId }, { new: true });
    if (!review) throw new NotFoundException('Không tìm thấy đánh giá');
    await this.recalculateProductRating(review.productId.toString());
    return { data: review, message: 'Đã duyệt đánh giá' };
  }

  async reject(id: string, adminId: string) {
    const review = await this.reviewModel.findByIdAndUpdate(id, { status: 'rejected', approvedBy: adminId }, { new: true });
    if (!review) throw new NotFoundException('Không tìm thấy đánh giá');
    return { data: review, message: 'Đã từ chối đánh giá' };
  }

  async remove(id: string) {
    const review = await this.reviewModel.findByIdAndDelete(id);
    if (!review) throw new NotFoundException('Không tìm thấy đánh giá');
    if (review.status === 'approved') {
      await this.recalculateProductRating(review.productId.toString());
    }
    return { message: 'Đã xóa đánh giá' };
  }

  private async recalculateProductRating(productId: string) {
    const result = await this.reviewModel.aggregate([
      { $match: { productId: productId as any, status: 'approved' } },
      { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } },
    ]);
    const avg = result[0]?.avg || 0;
    const count = result[0]?.count || 0;
    await this.productModel.findByIdAndUpdate(productId, {
      'ratings.average': Math.round(avg * 10) / 10,
      'ratings.count': count,
    });
  }
}
