import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type PayrollDocument = Payroll & Document;

@Schema({ timestamps: true })
export class Payroll {
  @Prop({ type: Types.ObjectId, ref: 'Employee', required: true })
  employeeId: Types.ObjectId;

  @Prop({ type: { month: Number, year: Number } })
  period: { month: number; year: number };

  @Prop({ default: 0 })
  baseSalary: number;

  @Prop({ default: 0 })
  allowance: number;

  @Prop({ default: 0 })
  bonus: number;

  @Prop({ default: 0 })
  deduction: number;

  @Prop({ default: 0 })
  netSalary: number;

  @Prop({ type: String, enum: ['draft', 'approved', 'paid'], default: 'draft' })
  status: string;

  @Prop()
  note: string;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  approvedBy: Types.ObjectId;

  @Prop()
  paidAt: Date;
}

export const PayrollSchema = SchemaFactory.createForClass(Payroll);
PayrollSchema.index({ employeeId: 1 });
PayrollSchema.index({ 'period.month': 1, 'period.year': 1 });
PayrollSchema.index({ status: 1 });
PayrollSchema.index({ employeeId: 1, 'period.month': 1, 'period.year': 1 }, { unique: true });
