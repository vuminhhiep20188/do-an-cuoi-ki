import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type EmployeeDocument = Employee & Document;

@Schema({ timestamps: true })
export class Employee {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, unique: true })
  userId: Types.ObjectId;

  @Prop({ required: true, unique: true })
  employeeCode: string;

  @Prop({ required: true })
  department: string;

  @Prop({ required: true })
  position: string;

  @Prop()
  startDate: Date;

  @Prop({
    type: {
      base: { type: Number, default: 0 },
      allowance: { type: Number, default: 0 },
    },
  })
  salary: { base: number; allowance: number };

  @Prop({
    type: {
      bankName: String,
      accountNumber: String,
      accountName: String,
    },
  })
  bankAccount: { bankName: string; accountNumber: string; accountName: string };

  @Prop({ default: true })
  isActive: boolean;
}

export const EmployeeSchema = SchemaFactory.createForClass(Employee);
EmployeeSchema.index({ userId: 1 }, { unique: true });
EmployeeSchema.index({ employeeCode: 1 }, { unique: true });
EmployeeSchema.index({ department: 1 });
EmployeeSchema.index({ isActive: 1 });
