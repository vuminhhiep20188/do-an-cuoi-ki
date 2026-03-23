import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type ExchangeRequestDocument = ExchangeRequest & Document;

@Schema({ timestamps: true })
export class ExchangeRequest {
  @Prop({ required: true, unique: true })
  requestCode: string;

  @Prop({ type: Types.ObjectId, ref: 'ExchangePost', required: true })
  postId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  proposerId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  ownerId: Types.ObjectId;

  // Sản phẩm người đề nghị đưa ra
  @Prop({ required: true })
  offeredProductName: string;

  @Prop()
  offeredProductBrand: string;

  @Prop()
  offeredProductVolume: string;

  @Prop({ type: String, enum: ['new', 'like_new', 'good', 'fair'], default: 'good' })
  offeredProductCondition: string;

  @Prop()
  offeredProductImage: string;

  @Prop()
  message: string;

  @Prop({
    type: String,
    enum: ['pending', 'accepted', 'rejected', 'cancelled', 'completed'],
    default: 'pending',
  })
  status: string;
}

export const ExchangeRequestSchema = SchemaFactory.createForClass(ExchangeRequest);
ExchangeRequestSchema.index({ requestCode: 1 }, { unique: true });
ExchangeRequestSchema.index({ postId: 1 });
ExchangeRequestSchema.index({ proposerId: 1 });
ExchangeRequestSchema.index({ ownerId: 1 });
ExchangeRequestSchema.index({ status: 1 });
ExchangeRequestSchema.index({ createdAt: -1 });
