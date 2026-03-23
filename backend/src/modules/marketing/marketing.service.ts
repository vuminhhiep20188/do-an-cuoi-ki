import { Injectable, NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Coupon, CouponDocument } from './schemas/coupon.schema';
import { getPaginationOptions, getPaginationMeta } from '../../common/utils/pagination';

@Injectable()
export class MarketingService {
  constructor(@InjectModel(Coupon.name) private couponModel: Model<CouponDocument>) {}

  async findAll(query: any) {
    const { page, limit, skip, sort } = getPaginationOptions(query);
    const filter: any = {};
    if (query.isActive !== undefined) filter.isActive = query.isActive === 'true';
    if (query.keyword) filter.code = new RegExp(query.keyword, 'i');
    const [items, total] = await Promise.all([
      this.couponModel.find(filter).sort(sort as any).skip(skip).limit(limit),
      this.couponModel.countDocuments(filter),
    ]);
    return { data: { items, ...getPaginationMeta(total, page, limit) } };
  }

  async findById(id: string) {
    const coupon = await this.couponModel.findById(id);
    if (!coupon) throw new NotFoundException('Không tìm thấy mã giảm giá');
    return { data: coupon };
  }

  async create(dto: any, userId: string) {
    const existing = await this.couponModel.findOne({ code: dto.code?.toUpperCase() });
    if (existing) throw new ConflictException('Mã giảm giá đã tồn tại');
    const coupon = await this.couponModel.create({ ...dto, code: dto.code?.toUpperCase(), createdBy: userId });
    return { data: coupon, message: 'Tạo mã giảm giá thành công' };
  }

  async update(id: string, dto: any) {
    const coupon = await this.couponModel.findByIdAndUpdate(id, dto, { new: true });
    if (!coupon) throw new NotFoundException('Không tìm thấy mã giảm giá');
    return { data: coupon, message: 'Cập nhật thành công' };
  }

  async remove(id: string) {
    const coupon = await this.couponModel.findByIdAndUpdate(id, { isActive: false }, { new: true });
    if (!coupon) throw new NotFoundException('Không tìm thấy mã giảm giá');
    return { data: coupon, message: 'Đã vô hiệu hóa mã giảm giá' };
  }

  async findPublic() {
    const now = new Date();
    const items = await this.couponModel.find({
      isActive: true,
      $and: [
        { $or: [{ startDate: { $lte: now } }, { startDate: null }, { startDate: { $exists: false } }] },
        { $or: [{ endDate: { $gte: now } }, { endDate: null }, { endDate: { $exists: false } }] },
      ],
    }).select('code type value minOrderValue maxDiscount endDate startDate usageLimit usedCount').sort({ createdAt: -1 });
    return { data: { items } };
  }

  async validateCoupon(code: string, orderTotal: number) {
    const coupon = await this.couponModel.findOne({ code: code.toUpperCase(), isActive: true });
    if (!coupon) throw new BadRequestException('Mã giảm giá không tồn tại hoặc đã hết hiệu lực');

    const now = new Date();
    if (coupon.startDate && coupon.startDate > now) throw new BadRequestException('Mã giảm giá chưa có hiệu lực');
    if (coupon.endDate && coupon.endDate < now) throw new BadRequestException('Mã giảm giá đã hết hạn');
    if (coupon.usageLimit > 0 && coupon.usedCount >= coupon.usageLimit) {
      throw new BadRequestException('Mã giảm giá đã hết lượt sử dụng');
    }
    if (orderTotal < coupon.minOrderValue) {
      throw new BadRequestException(`Đơn hàng tối thiểu ${coupon.minOrderValue.toLocaleString('vi-VN')}đ`);
    }

    let discountAmount = 0;
    let freeShip = false;

    if (coupon.type === 'percent') {
      discountAmount = (coupon.value / 100) * orderTotal;
      if (coupon.maxDiscount > 0) discountAmount = Math.min(discountAmount, coupon.maxDiscount);
    } else if (coupon.type === 'fixed') {
      discountAmount = Math.min(coupon.value, orderTotal);
    } else if (coupon.type === 'free_ship') {
      freeShip = true;
      discountAmount = 0;
    }

    return { data: { valid: true, code: coupon.code, type: coupon.type, discountAmount: Math.floor(discountAmount), freeShip } };
  }

  async useCoupon(code: string) {
    await this.couponModel.updateOne({ code: code.toUpperCase() }, { $inc: { usedCount: 1 } });
  }
}
