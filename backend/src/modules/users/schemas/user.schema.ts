import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type UserDocument = User & Document;

@Schema({ timestamps: true })
export class User {
  @Prop({ required: true, unique: true, lowercase: true })
  email: string;

  @Prop({ unique: true, sparse: true })
  phone: string;

  @Prop({ required: true })
  passwordHash: string;

  @Prop({
    type: String,
    enum: ['admin', 'manager', 'staff_sales', 'staff_warehouse', 'accountant', 'customer'],
    default: 'customer',
  })
  role: string;

  @Prop({
    type: {
      fullName: String,
      avatar: String,
      dateOfBirth: Date,
      gender: { type: String, enum: ['male', 'female', 'other'] },
    },
  })
  profile: {
    fullName: string;
    avatar: string;
    dateOfBirth: Date;
    gender: string;
  };

  @Prop({
    type: [
      {
        label: String,
        province: String,
        district: String,
        ward: String,
        street: String,
        isDefault: { type: Boolean, default: false },
      },
    ],
    default: [],
  })
  address: Array<{
    label: string;
    province: string;
    district: string;
    ward: string;
    street: string;
    isDefault: boolean;
  }>;

  @Prop({ type: [{ type: Types.ObjectId, ref: 'Product' }], default: [] })
  wishlist: Types.ObjectId[];

  @Prop({ type: Types.ObjectId, ref: 'LoyaltyAccount' })
  loyaltyId: Types.ObjectId;

  @Prop({ type: String, default: '' })
  adminNote: string;

  @Prop({ default: true })
  isActive: boolean;

  @Prop()
  lastLoginAt: Date;
}

export const UserSchema = SchemaFactory.createForClass(User);
UserSchema.index({ email: 1 }, { unique: true });
UserSchema.index({ phone: 1 }, { unique: true, sparse: true });
UserSchema.index({ role: 1 });
