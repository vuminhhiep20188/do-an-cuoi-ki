import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type ProductDocument = Product & Document;

@Schema({ timestamps: true })
export class Product {
  @Prop({ required: true })
  name: string;

  @Prop({ required: true, unique: true })
  slug: string;

  @Prop({ required: true, unique: true })
  sku: string;

  @Prop()
  barcode: string;

  @Prop({ type: Types.ObjectId, ref: 'Category' })
  categoryId: Types.ObjectId;

  @Prop()
  brand: string;

  @Prop()
  description: string;

  @Prop()
  shortDesc: string;

  @Prop({ type: [String], default: [] })
  images: string[];

  @Prop({ type: [String], default: [] })
  tags: string[];

  @Prop({
    type: {
      scentFamily: String,
      topNotes: [String],
      middleNotes: [String],
      baseNotes: [String],
      concentration: { type: String, enum: ['EDT', 'EDP', 'Parfum', 'EDC', 'Cologne'] },
      volume: [Number],
      gender: { type: String, enum: ['male', 'female', 'unisex'] },
      season: [String],
      occasion: [String],
      longevity: { type: String, enum: ['Kém (<2h)', 'Trung bình (2-4h)', 'Khá (4-6h)', 'Tốt (6-8h)', 'Rất tốt (8h+)'] },
      origin: String,
    },
  })
  attributes: {
    scentFamily: string;
    topNotes: string[];
    middleNotes: string[];
    baseNotes: string[];
    concentration: string;
    volume: number[];
    gender: string;
    season: string[];
    occasion: string[];
    longevity: string;
    origin: string;
  };

  @Prop({
    type: {
      retailPrice: Number,
      wholesalePrice: Number,
      floorPrice: Number,
      platformPrice: {
        shopee: Number,
        lazada: Number,
        tiktok: Number,
      },
    },
  })
  pricing: {
    retailPrice: number;
    wholesalePrice: number;
    floorPrice: number;
    platformPrice: { shopee: number; lazada: number; tiktok: number };
  };

  @Prop({
    type: {
      totalStock: { type: Number, default: 0 },
      availableStock: { type: Number, default: 0 },
      reservedStock: { type: Number, default: 0 },
      lowStockAlert: { type: Number, default: 10 },
      warehouseLocation: String,
    },
  })
  inventory: {
    totalStock: number;
    availableStock: number;
    reservedStock: number;
    lowStockAlert: number;
    warehouseLocation: string;
  };

  @Prop({
    type: {
      website: { type: Boolean, default: true },
      shopee: { type: Boolean, default: false },
      lazada: { type: Boolean, default: false },
      tiktok: { type: Boolean, default: false },
      pos: { type: Boolean, default: true },
    },
    default: () => ({ website: true, shopee: false, lazada: false, tiktok: false, pos: true }),
  })
  channels: {
    website: boolean;
    shopee: boolean;
    lazada: boolean;
    tiktok: boolean;
    pos: boolean;
  };

  @Prop({
    type: {
      average: { type: Number, default: 0 },
      count: { type: Number, default: 0 },
    },
  })
  ratings: { average: number; count: number };

  @Prop({
    type: String,
    enum: ['active', 'inactive', 'discontinued'],
    default: 'active',
  })
  status: string;

  @Prop({ default: false })
  isDeleted: boolean;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  createdBy: Types.ObjectId;
}

export const ProductSchema = SchemaFactory.createForClass(Product);
ProductSchema.index({ slug: 1 }, { unique: true });
ProductSchema.index({ sku: 1 }, { unique: true });
ProductSchema.index({ barcode: 1 });
ProductSchema.index({ brand: 1 });
ProductSchema.index({ categoryId: 1 });
ProductSchema.index({ 'attributes.gender': 1 });
ProductSchema.index({ 'attributes.concentration': 1 });
ProductSchema.index({ status: 1 });
