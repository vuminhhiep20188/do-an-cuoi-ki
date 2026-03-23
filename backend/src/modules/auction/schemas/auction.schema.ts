import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type AuctionDocument = Auction & Document;

@Schema({ timestamps: true })
export class Auction {
  @Prop({ required: true, unique: true })
  auctionCode: string;

  // Thông tin sản phẩm (denormalized để hiển thị không cần join)
  @Prop({ type: Types.ObjectId, ref: 'Product', default: null })
  productId: Types.ObjectId;

  @Prop({ required: true })
  productName: string;

  @Prop()
  productBrand: string;

  @Prop()
  productVolume: string;

  @Prop()
  productImage: string;

  @Prop({ type: String, enum: ['new', 'like_new', 'good', 'fair'], default: 'good' })
  productCondition: string;

  @Prop()
  productDescription: string;

  // Người bán
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  sellerId: Types.ObjectId;

  // Tham số đấu giá
  @Prop({ required: true, min: 1 })
  startingPrice: number;

  @Prop({ required: true, default: 50000 })
  minBidStep: number;

  @Prop({ required: true })
  startTime: Date;

  @Prop({ required: true })
  endTime: Date;

  // Trạng thái hiện tại
  @Prop({ default: 0 })
  currentPrice: number;

  @Prop({ type: Types.ObjectId, ref: 'User', default: null })
  currentBidderId: Types.ObjectId;

  @Prop({
    type: String,
    enum: ['pending', 'active', 'completed', 'cancelled'],
    default: 'pending',
  })
  status: string;

  // Lịch sử đặt giá (embedded)
  @Prop({
    type: [
      {
        bidderId: { type: Types.ObjectId, ref: 'User' },
        bidderName: String,
        amount: Number,
        bidTime: { type: Date, default: Date.now },
      },
    ],
    default: [],
  })
  bids: Array<{
    bidderId: Types.ObjectId;
    bidderName: string;
    amount: number;
    bidTime: Date;
  }>;

  // Kết quả (sau khi kết thúc)
  @Prop({ type: Types.ObjectId, ref: 'User', default: null })
  winnerId: Types.ObjectId;

  @Prop({ default: 0 })
  winningPrice: number;
}

export const AuctionSchema = SchemaFactory.createForClass(Auction);
AuctionSchema.index({ auctionCode: 1 }, { unique: true });
AuctionSchema.index({ status: 1 });
AuctionSchema.index({ endTime: 1 });
AuctionSchema.index({ sellerId: 1 });
AuctionSchema.index({ currentBidderId: 1 });
AuctionSchema.index({ createdAt: -1 });
