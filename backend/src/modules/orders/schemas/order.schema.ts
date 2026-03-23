import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type OrderDocument = Order & Document;

@Schema({ timestamps: true })
export class Order {
  @Prop({ required: true, unique: true })
  orderCode: string;

  @Prop({
    type: String,
    enum: ['website', 'shopee', 'lazada', 'tiktok', 'pos', 'phone', 'wholesale'],
    default: 'website',
  })
  channel: string;

  @Prop({ type: Types.ObjectId, ref: 'User', default: null })
  customerId: Types.ObjectId;

  @Prop({
    type: {
      name: String,
      phone: String,
      email: String,
      address: String,
      companyName: String,
      taxCode: String,
    },
  })
  customerInfo: { name: string; phone: string; email: string; address?: string; companyName?: string; taxCode?: string };

  @Prop({
    type: {
      province: String,
      district: String,
      ward: String,
      street: String,
    },
  })
  shippingAddress: { province: string; district: string; ward: string; street: string };

  @Prop({
    type: [
      {
        productId: { type: Types.ObjectId, ref: 'Product' },
        productName: String,
        sku: String,
        price: Number,
        quantity: Number,
        subtotal: Number,
        discount: { type: Number, default: 0 },
      },
    ],
  })
  items: Array<{
    productId: Types.ObjectId;
    productName: string;
    sku: string;
    price: number;
    quantity: number;
    subtotal: number;
    discount: number;
  }>;

  @Prop({
    type: {
      subtotal: Number,
      discountCode: String,
      discountAmount: { type: Number, default: 0 },
      shippingFee: { type: Number, default: 0 },
      shippingPaidBy: { type: String, enum: ['customer', 'shop'], default: 'customer' },
      platformFee: { type: Number, default: 0 },
      feeRate: { type: Number, default: 0 },
      total: Number,
    },
  })
  pricing: {
    subtotal: number;
    discountCode: string;
    discountAmount: number;
    shippingFee: number;
    shippingPaidBy: string;
    platformFee: number;
    feeRate: number;
    total: number;
  };

  @Prop({
    type: {
      method: { type: String, enum: ['cod', 'bank_transfer', 'vnpay', 'cash', 'platform'] },
      status: { type: String, enum: ['pending', 'paid', 'refunded', 'partial', 'unpaid'], default: 'pending' },
      transactionId: String,
      paidAt: Date,
      paidAmount: { type: Number, default: 0 },
      debtAmount: { type: Number, default: 0 },
    },
  })
  payment: {
    method: string;
    status: string;
    transactionId: string;
    paidAt: Date;
    paidAmount: number;
    debtAmount: number;
  };

  @Prop({
    type: {
      carrier: String,
      trackingCode: String,
      estimatedAt: Date,
      shippedAt: Date,
      deliveredAt: Date,
    },
  })
  shipping: {
    carrier: string;
    trackingCode: string;
    estimatedAt: Date;
    shippedAt: Date;
    deliveredAt: Date;
  };

  @Prop({
    type: String,
    enum: ['pending', 'confirmed', 'packing', 'shipping', 'completed', 'cancelled', 'returning'],
    default: 'pending',
  })
  status: string;

  @Prop({
    type: [
      {
        status: String,
        note: String,
        changedBy: { type: Types.ObjectId, ref: 'User' },
        changedAt: { type: Date, default: Date.now },
      },
    ],
    default: [],
  })
  statusHistory: Array<{
    status: string;
    note: string;
    changedBy: Types.ObjectId;
    changedAt: Date;
  }>;

  @Prop({
    type: {
      earned: { type: Number, default: 0 },
      redeemed: { type: Number, default: 0 },
    },
  })
  loyaltyPoints: { earned: number; redeemed: number };

  @Prop()
  note: string;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  staffId: Types.ObjectId;
}

export const OrderSchema = SchemaFactory.createForClass(Order);
OrderSchema.index({ orderCode: 1 }, { unique: true });
OrderSchema.index({ customerId: 1 });
OrderSchema.index({ channel: 1 });
OrderSchema.index({ status: 1 });
OrderSchema.index({ createdAt: -1 });
