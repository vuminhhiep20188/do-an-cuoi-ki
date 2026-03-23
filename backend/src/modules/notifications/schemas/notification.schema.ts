import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type NotificationDocument = Notification & Document;

@Schema({ timestamps: true })
export class Notification {
  @Prop({ type: String, enum: ['user', 'role', 'broadcast'], required: true })
  targetType: string;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  targetId: Types.ObjectId;

  @Prop()
  targetRole: string;

  @Prop({
    type: String,
    enum: ['new_order', 'order_status', 'low_stock', 'return_request', 'payment_received', 'system'],
    default: 'system',
  })
  type: string;

  @Prop({ required: true })
  title: string;

  @Prop({ required: true })
  body: string;

  @Prop({ type: Object })
  data: Record<string, any>;

  @Prop({ type: [String], default: ['inapp'] })
  channels: string[];

  @Prop({ default: false })
  isRead: boolean;
}

export const NotificationSchema = SchemaFactory.createForClass(Notification);
NotificationSchema.index({ targetId: 1, isRead: 1 });
NotificationSchema.index({ createdAt: -1 });
