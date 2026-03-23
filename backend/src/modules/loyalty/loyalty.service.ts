import { Injectable, BadRequestException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { LoyaltyAccount, LoyaltyAccountDocument } from './schemas/loyalty-account.schema';
import { getPaginationOptions, getPaginationMeta } from '../../common/utils/pagination';

const TIERS = [
  { tier: 'bronze', minSpent: 0, maxSpent: 999999, discount: 0, description: 'Hạng Đồng' },
  { tier: 'silver', minSpent: 1000000, maxSpent: 4999999, discount: 3, description: 'Hạng Bạc — Giảm 3%' },
  { tier: 'gold', minSpent: 5000000, maxSpent: 19999999, discount: 5, description: 'Hạng Vàng — Giảm 5%' },
  { tier: 'diamond', minSpent: 20000000, maxSpent: null, discount: 8, description: 'Hạng Kim Cương — Giảm 8%' },
];

@Injectable()
export class LoyaltyService {
  constructor(@InjectModel(LoyaltyAccount.name) private loyaltyModel: Model<LoyaltyAccountDocument>) {}

  getTiers() {
    return { data: TIERS };
  }

  async getMyAccount(userId: string) {
    const account = await this.getOrCreate(userId);
    return { data: account };
  }

  async getAll(query: any) {
    const { page, limit, skip, sort } = getPaginationOptions(query);
    const [items, total] = await Promise.all([
      this.loyaltyModel.find().populate('userId', 'email profile.fullName').sort(sort as any).skip(skip).limit(limit),
      this.loyaltyModel.countDocuments(),
    ]);
    return { data: { items, ...getPaginationMeta(total, page, limit) } };
  }

  async getHistory(userId: string) {
    const account = await this.getOrCreate(userId);
    const history = [...account.transactions].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, 20);
    return { data: history };
  }

  async earnPoints(userId: string, orderId: string, orderTotal: number) {
    const account = await this.getOrCreate(userId);
    const earned = Math.floor(orderTotal / 1000);
    if (earned <= 0) return account;

    account.points += earned;
    account.totalEarned += earned;
    account.totalSpent += orderTotal;
    this.updateTier(account);
    account.transactions.push({ type: 'earn', points: earned, refOrderId: orderId as any, note: 'Tích điểm từ đơn hàng', createdAt: new Date() });
    await account.save();
    return account;
  }

  async redeemPoints(userId: string, points: number, orderId?: string) {
    const account = await this.getOrCreate(userId);
    if (account.points < points) throw new BadRequestException('Điểm tích lũy không đủ');
    if (points <= 0) throw new BadRequestException('Số điểm không hợp lệ');

    account.points -= points;
    account.totalRedeemed += points;
    account.transactions.push({ type: 'redeem', points: -points, refOrderId: orderId as any, note: 'Đổi điểm', createdAt: new Date() });
    await account.save();

    return { data: { discountAmount: points * 100, remainingPoints: account.points } };
  }

  async getOrCreate(userId: string): Promise<LoyaltyAccountDocument> {
    let account = await this.loyaltyModel.findOne({ userId });
    if (!account) {
      account = await this.loyaltyModel.create({ userId, tier: 'bronze', tierUpdatedAt: new Date() });
    }
    return account;
  }

  private updateTier(account: LoyaltyAccountDocument) {
    const spent = account.totalSpent;
    let newTier = 'bronze';
    if (spent >= 20000000) newTier = 'diamond';
    else if (spent >= 5000000) newTier = 'gold';
    else if (spent >= 1000000) newTier = 'silver';

    if (newTier !== account.tier) {
      account.tier = newTier;
      account.tierUpdatedAt = new Date();
    }
  }
}
