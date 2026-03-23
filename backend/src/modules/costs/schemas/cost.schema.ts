import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type CostDocument = Cost & Document;

@Schema({ timestamps: true })
export class Cost {
  @Prop({
    type: String,
    enum: ['marketing_ads', 'platform_ads', 'shipping', 'warehouse_rent', 'office_rent', 'packaging', 'salary', 'other'],
    required: true,
  })
  type: string;

  @Prop()
  channel: string;

  @Prop({ required: true })
  amount: number;

  @Prop({ type: { month: Number, year: Number } })
  period: { month: number; year: number };

  @Prop()
  description: string;

  @Prop()
  attachmentUrl: string;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  createdBy: Types.ObjectId;
}

export const CostSchema = SchemaFactory.createForClass(Cost);
CostSchema.index({ type: 1 });
CostSchema.index({ 'period.year': 1, 'period.month': 1 });
