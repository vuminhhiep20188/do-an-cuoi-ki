import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type PurchaseOrderDocument = PurchaseOrder & Document;

@Schema({ timestamps: true })
export class PurchaseOrder {
  @Prop({ required: true, unique: true })
  poCode: string;

  @Prop({ type: Types.ObjectId, ref: 'Supplier' })
  supplierId: Types.ObjectId;

  @Prop()
  supplierName: string;

  @Prop({
    type: [
      {
        productId: { type: Types.ObjectId, ref: 'Product' },
        productName: String,
        sku: String,
        quantity: Number,
        unitCost: Number,
        subtotal: Number,
      },
    ],
    default: [],
  })
  items: Array<{
    productId: Types.ObjectId;
    productName: string;
    sku: string;
    quantity: number;
    unitCost: number;
    subtotal: number;
  }>;

  @Prop({ default: 0 })
  totalAmount: number;

  @Prop({
    type: String,
    enum: ['draft', 'ordered', 'received', 'partial', 'cancelled'],
    default: 'draft',
  })
  status: string;

  @Prop()
  receivedAt: Date;

  @Prop()
  note: string;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  createdBy: Types.ObjectId;
}

export const PurchaseOrderSchema = SchemaFactory.createForClass(PurchaseOrder);
PurchaseOrderSchema.index({ poCode: 1 }, { unique: true });
PurchaseOrderSchema.index({ supplierId: 1 });
PurchaseOrderSchema.index({ status: 1 });
PurchaseOrderSchema.index({ createdAt: -1 });
