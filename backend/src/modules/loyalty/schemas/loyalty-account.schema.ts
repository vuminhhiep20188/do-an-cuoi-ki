import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type LoyaltyAccountDocument = LoyaltyAccount & Document;

@Schema({ timestamps: true })
export class LoyaltyAccount {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, unique: true })
  userId: Types.ObjectId;

  @Prop({ default: 0 })
  points: number;

  @Prop({ default: 0 })
  totalEarned: number;

  @Prop({ default: 0 })
  totalRedeemed: number;

  @Prop({ default: 0 })
  totalSpent: number;

  @Prop({ type: String, enum: ['bronze', 'silver', 'gold', 'diamond'], default: 'bronze' })
  tier: string;

  @Prop()
  tierUpdatedAt: Date;

  @Prop({
    type: [
      {
        type: { type: String, enum: ['earn', 'redeem', 'expire', 'adjust'] },
        points: Number,
        refOrderId: { type: Types.ObjectId, ref: 'Order' },
        note: String,
        createdAt: { type: Date, default: Date.now },
      },
    ],
    default: [],
  })
  transactions: Array<{
    type: string;
    points: number;
    refOrderId: Types.ObjectId;
    note: string;
    createdAt: Date;
  }>;
}

export const LoyaltyAccountSchema = SchemaFactory.createForClass(LoyaltyAccount);
LoyaltyAccountSchema.index({ userId: 1 }, { unique: true });
