import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Auction, AuctionDocument } from './schemas/auction.schema';
import { NotificationsService } from '../notifications/notifications.service';
import { getPaginationOptions, getPaginationMeta } from '../../common/utils/pagination';

@Injectable()
export class AuctionService {
  constructor(
    @InjectModel(Auction.name) private auctionModel: Model<AuctionDocument>,
    private readonly notificationsService: NotificationsService,
  ) {}

  private generateCode(): string {
    const ts = Date.now().toString(36).toUpperCase();
    const rand = Math.random().toString(36).substring(2, 5).toUpperCase();
    return `AUC-${ts}-${rand}`;
  }

  async findAll(query: any) {
    const { page, limit, skip } = getPaginationOptions(query);
    const filter: any = {};

    if (query.status) {
      filter.status = query.status;
    } else {
      filter.status = 'active';
    }

    if (query.brand) filter.productBrand = { $regex: query.brand, $options: 'i' };
    if (query.condition) filter.productCondition = query.condition;

    if (query.minPrice || query.maxPrice) {
      filter.currentPrice = {};
      if (query.minPrice) filter.currentPrice.$gte = Number(query.minPrice);
      if (query.maxPrice) filter.currentPrice.$lte = Number(query.maxPrice);
    }

    let sort: any = { endTime: 1 };
    if (query.sortBy === 'newest') sort = { createdAt: -1 };
    if (query.sortBy === 'highest_price') sort = { currentPrice: -1 };
    if (query.sortBy === 'most_bids') sort = { bidsCount: -1 };

    const [items, total] = await Promise.all([
      this.auctionModel
        .find(filter)
        .populate('sellerId', 'profile.fullName email')
        .populate('currentBidderId', 'profile.fullName')
        .sort(sort)
        .skip(skip)
        .limit(limit),
      this.auctionModel.countDocuments(filter),
    ]);

    return { data: { items, ...getPaginationMeta(total, page, limit) } };
  }

  async findById(id: string) {
    const auction = await this.auctionModel
      .findById(id)
      .populate('sellerId', 'profile.fullName email')
      .populate('currentBidderId', 'profile.fullName')
      .populate('winnerId', 'profile.fullName email')
      .populate('bids.bidderId', 'profile.fullName');
    if (!auction) throw new NotFoundException('Không tìm thấy phiên đấu giá');
    return { data: auction };
  }

  async create(body: any, userId: string) {
    const {
      productId,
      productName,
      productBrand,
      productVolume,
      productImage,
      productCondition,
      productDescription,
      startingPrice,
      minBidStep,
      startTime,
      endTime,
    } = body;

    if (!productName) throw new BadRequestException('Tên sản phẩm là bắt buộc');
    if (Number(startingPrice) <= 0) throw new BadRequestException('Giá khởi điểm phải lớn hơn 0');
    if (new Date(startTime) >= new Date(endTime)) {
      throw new BadRequestException('Thời gian bắt đầu phải trước thời gian kết thúc');
    }

    const now = new Date();
    const status = new Date(startTime) <= now ? 'active' : 'pending';

    const auction = await this.auctionModel.create({
      auctionCode: this.generateCode(),
      productId: productId ? new Types.ObjectId(productId) : undefined,
      productName,
      productBrand,
      productVolume,
      productImage,
      productCondition,
      productDescription,
      sellerId: new Types.ObjectId(userId),
      startingPrice: Number(startingPrice),
      currentPrice: Number(startingPrice),
      minBidStep: minBidStep ? Number(minBidStep) : 50000,
      startTime: new Date(startTime),
      endTime: new Date(endTime),
      status,
    });

    return { data: auction, message: 'Tạo phiên đấu giá thành công' };
  }

  async placeBid(id: string, body: { amount: number }, userId: string, userFullName: string) {
    const auction = await this.auctionModel.findById(id);
    if (!auction) throw new NotFoundException('Không tìm thấy phiên đấu giá');
    if (auction.status !== 'active') {
      throw new BadRequestException('Phiên đấu giá không đang diễn ra');
    }
    if (new Date() > auction.endTime) {
      throw new BadRequestException('Phiên đấu giá đã hết thời gian');
    }
    if (auction.sellerId.toString() === userId.toString()) {
      throw new ForbiddenException('Người bán không thể tự đặt giá');
    }

    const minAmount = auction.currentPrice + auction.minBidStep;
    if (Number(body.amount) < minAmount) {
      throw new BadRequestException(
        `Giá đặt phải từ ${minAmount.toLocaleString('vi-VN')} VND trở lên (giá hiện tại + bước giá tối thiểu)`,
      );
    }

    const previousBidderId = auction.currentBidderId?.toString();

    auction.currentPrice = Number(body.amount);
    auction.currentBidderId = new Types.ObjectId(userId) as any;
    auction.bids.push({
      bidderId: new Types.ObjectId(userId) as any,
      bidderName: userFullName,
      amount: Number(body.amount),
      bidTime: new Date(),
    });

    await auction.save();

    // Thông báo cho người bán
    this.notificationsService
      .createNotification({
        targetType: 'user',
        targetId: auction.sellerId.toString(),
        type: 'auction_bid',
        title: 'Có người đặt giá mới',
        body: `${userFullName} đặt ${Number(body.amount).toLocaleString('vi-VN')} VND cho phiên ${auction.auctionCode}`,
        data: { auctionId: auction._id, auctionCode: auction.auctionCode },
      })
      .catch(() => {});

    // Thông báo cho người bị vượt giá
    if (previousBidderId && previousBidderId !== userId) {
      this.notificationsService
        .createNotification({
          targetType: 'user',
          targetId: previousBidderId,
          type: 'auction_outbid',
          title: 'Bạn vừa bị vượt giá',
          body: `Phiên ${auction.auctionCode}: có người đặt ${Number(body.amount).toLocaleString('vi-VN')} VND`,
          data: { auctionId: auction._id, auctionCode: auction.auctionCode },
        })
        .catch(() => {});
    }

    return { data: auction, message: 'Đặt giá thành công' };
  }

  async getMyAuctions(userId: string, query: any) {
    const { page, limit, skip } = getPaginationOptions(query);
    const filter: any = { sellerId: new Types.ObjectId(userId) };
    if (query.status) filter.status = query.status;

    const [items, total] = await Promise.all([
      this.auctionModel
        .find(filter)
        .populate('currentBidderId', 'profile.fullName')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      this.auctionModel.countDocuments(filter),
    ]);

    return { data: { items, ...getPaginationMeta(total, page, limit) } };
  }

  async getMyBids(userId: string, query: any) {
    const { page, limit, skip } = getPaginationOptions(query);
    const filter: any = { 'bids.bidderId': new Types.ObjectId(userId) };
    if (query.status) filter.status = query.status;

    const [items, total] = await Promise.all([
      this.auctionModel
        .find(filter)
        .populate('sellerId', 'profile.fullName')
        .populate('currentBidderId', 'profile.fullName')
        .sort({ updatedAt: -1 })
        .skip(skip)
        .limit(limit),
      this.auctionModel.countDocuments(filter),
    ]);

    return { data: { items, ...getPaginationMeta(total, page, limit) } };
  }

  async cancelAuction(id: string, userId: string, userRole: string) {
    const auction = await this.auctionModel.findById(id);
    if (!auction) throw new NotFoundException('Không tìm thấy phiên đấu giá');

    const isOwner = auction.sellerId.toString() === userId.toString();
    const isAdmin = ['admin', 'manager'].includes(userRole);
    if (!isOwner && !isAdmin) throw new ForbiddenException('Không có quyền hủy phiên đấu giá này');
    if (auction.status === 'completed') {
      throw new BadRequestException('Phiên đấu giá đã hoàn thành, không thể hủy');
    }

    auction.status = 'cancelled';
    await auction.save();

    if (auction.currentBidderId) {
      this.notificationsService
        .createNotification({
          targetType: 'user',
          targetId: auction.currentBidderId.toString(),
          type: 'auction_cancelled',
          title: 'Phiên đấu giá bị hủy',
          body: `Phiên đấu giá ${auction.auctionCode} đã bị hủy`,
          data: { auctionId: auction._id, auctionCode: auction.auctionCode },
        })
        .catch(() => {});
    }

    return { data: auction, message: 'Đã hủy phiên đấu giá' };
  }

  /** Kích hoạt các phiên pending đã đến giờ bắt đầu */
  async activatePendingAuctions(): Promise<number> {
    const now = new Date();
    const result = await this.auctionModel.updateMany(
      { status: 'pending', startTime: { $lte: now } },
      { $set: { status: 'active' } },
    );
    return result.modifiedCount;
  }

  /** Kết thúc các phiên đã hết giờ */
  async finalizeExpiredAuctions(): Promise<number> {
    const now = new Date();
    const expiredAuctions = await this.auctionModel.find({
      status: 'active',
      endTime: { $lte: now },
    });

    for (const auction of expiredAuctions) {
      auction.status = 'completed';

      if (auction.currentBidderId) {
        auction.winnerId = auction.currentBidderId as any;
        auction.winningPrice = auction.currentPrice;

        this.notificationsService
          .createNotification({
            targetType: 'user',
            targetId: auction.currentBidderId.toString(),
            type: 'auction_won',
            title: 'Bạn đã thắng đấu giá!',
            body: `Phiên ${auction.auctionCode} — giá thắng: ${auction.currentPrice.toLocaleString('vi-VN')} VND`,
            data: { auctionId: auction._id, auctionCode: auction.auctionCode, winningPrice: auction.currentPrice },
          })
          .catch(() => {});

        this.notificationsService
          .createNotification({
            targetType: 'user',
            targetId: auction.sellerId.toString(),
            type: 'auction_ended',
            title: 'Phiên đấu giá đã kết thúc',
            body: `Phiên ${auction.auctionCode} kết thúc với giá ${auction.currentPrice.toLocaleString('vi-VN')} VND`,
            data: { auctionId: auction._id, auctionCode: auction.auctionCode, winningPrice: auction.currentPrice },
          })
          .catch(() => {});
      }

      await auction.save();
    }

    return expiredAuctions.length;
  }

  async adminFindAll(query: any) {
    const { page, limit, skip } = getPaginationOptions(query);
    const filter: any = {};
    if (query.status) filter.status = query.status;
    if (query.search) {
      filter.$or = [
        { productName: { $regex: query.search, $options: 'i' } },
        { auctionCode: { $regex: query.search, $options: 'i' } },
      ];
    }

    const [items, total] = await Promise.all([
      this.auctionModel
        .find(filter)
        .populate('sellerId', 'profile.fullName email')
        .populate('currentBidderId', 'profile.fullName')
        .populate('winnerId', 'profile.fullName email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      this.auctionModel.countDocuments(filter),
    ]);

    return { data: { items, ...getPaginationMeta(total, page, limit) } };
  }
}
