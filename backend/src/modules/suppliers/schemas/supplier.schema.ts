import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type SupplierDocument = Supplier & Document;

@Schema({ timestamps: true })
export class Supplier {
  @Prop({ required: true })
  name: string;

  @Prop({ required: true, unique: true })
  code: string;

  @Prop({
    type: {
      person: String,
      phone: String,
      email: String,
    },
  })
  contact: { person: string; phone: string; email: string };

  @Prop()
  address: string;

  @Prop()
  taxCode: string;

  @Prop({ default: '30 ngày' })
  paymentTerms: string;

  @Prop({ default: true })
  isActive: boolean;
}

export const SupplierSchema = SchemaFactory.createForClass(Supplier);
SupplierSchema.index({ code: 1 }, { unique: true });
SupplierSchema.index({ isActive: 1 });
