import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type ExchangePostDocument = ExchangePost & Document;

@Schema({ timestamps: true })
export class ExchangePost {
  @Prop({ required: true, unique: true })
  postCode: string;

  // Chủ bài đăng
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  ownerId: Types.ObjectId;

  // Sản phẩm người đăng có
  @Prop({ required: true })
  productName: string;

  @Prop()
  productBrand: string;

  @Prop()
  productVolume: string;

  @Prop({ type: String, enum: ['new', 'like_new', 'good', 'fair'], default: 'good' })
  productCondition: string;

  @Prop()
  productImage: string;

  @Prop()
  productDescription: string;

  // Sản phẩm mong muốn đổi
  @Prop({ required: true })
  wantedDescription: string;

  @Prop()
  wantedBrand: string;

  @Prop()
  wantedVolume: string;

  @Prop({ type: String, enum: ['open', 'closed'], default: 'open' })
  status: string;

  @Prop({ default: 0 })
  proposalCount: number;
}

export const ExchangePostSchema = SchemaFactory.createForClass(ExchangePost);
ExchangePostSchema.index({ postCode: 1 }, { unique: true });
ExchangePostSchema.index({ ownerId: 1 });
ExchangePostSchema.index({ status: 1 });
ExchangePostSchema.index({ createdAt: -1 });
