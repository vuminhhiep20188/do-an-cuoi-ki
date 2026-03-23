import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type ReturnDocument = Return & Document;

@Schema({ timestamps: true })
export class Return {
  @Prop({ required: true, unique: true })
  returnCode: string;

  @Prop({ type: String, enum: ['customer_return', 'supplier_return'], default: 'customer_return' })
  type: string;

  @Prop({ type: Types.ObjectId, ref: 'Order' })
  orderId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Supplier' })
  supplierId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  customerId: Types.ObjectId;

  @Prop({
    type: [
      {
        productId: { type: Types.ObjectId, ref: 'Product' },
        productName: String,
        sku: String,
        quantity: Number,
        reason: String,
        condition: { type: String, enum: ['good', 'damaged'], default: 'good' },
      },
    ],
    default: [],
  })
  items: Array<{
    productId: Types.ObjectId;
    productName: string;
    sku: string;
    quantity: number;
    reason: string;
    condition: string;
  }>;

  @Prop({ type: String, enum: ['pending', 'approved', 'completed', 'rejected'], default: 'pending' })
  status: string;

  @Prop({ default: 0 })
  refundAmount: number;

  @Prop()
  note: string;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  processedBy: Types.ObjectId;

  @Prop()
  processedAt: Date;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  createdBy: Types.ObjectId;
}

export const ReturnSchema = SchemaFactory.createForClass(Return);
ReturnSchema.index({ returnCode: 1 }, { unique: true });
ReturnSchema.index({ orderId: 1 });
ReturnSchema.index({ customerId: 1 });
ReturnSchema.index({ status: 1 });
ReturnSchema.index({ type: 1 });
