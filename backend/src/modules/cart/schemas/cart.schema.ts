import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type CartDocument = Cart & Document;

@Schema({ timestamps: true })
export class Cart {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, unique: true })
  userId: Types.ObjectId;

  @Prop({
    type: [
      {
        productId: { type: Types.ObjectId, ref: 'Product' },
        productName: String,
        sku: String,
        price: Number,
        quantity: { type: Number, min: 1, default: 1 },
        image: String,
      },
    ],
    default: [],
  })
  items: Array<{
    productId: Types.ObjectId;
    productName: string;
    sku: string;
    price: number;
    quantity: number;
    image: string;
  }>;

  @Prop({ type: String, default: null })
  coupon: string;
}

export const CartSchema = SchemaFactory.createForClass(Cart);
CartSchema.index({ userId: 1 }, { unique: true });
