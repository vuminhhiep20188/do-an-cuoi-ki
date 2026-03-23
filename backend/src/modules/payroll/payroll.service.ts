import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Payroll, PayrollDocument } from './schemas/payroll.schema';
import { Employee, EmployeeDocument } from '../hr/schemas/employee.schema';
import { getPaginationOptions, getPaginationMeta } from '../../common/utils/pagination';

@Injectable()
export class PayrollService {
  constructor(
    @InjectModel(Payroll.name) private payrollModel: Model<PayrollDocument>,
    @InjectModel(Employee.name) private employeeModel: Model<EmployeeDocument>,
  ) {}

  async findAll(query: any) {
    const { page, limit, skip, sort } = getPaginationOptions(query);
    const filter: any = {};
    if (query.status) filter.status = query.status;
    if (query.month) filter['period.month'] = Number(query.month);
    if (query.year) filter['period.year'] = Number(query.year);
    if (query.employeeId) filter.employeeId = query.employeeId;

    const [items, total] = await Promise.all([
      this.payrollModel.find(filter).populate('employeeId').sort(sort as any).skip(skip).limit(limit),
      this.payrollModel.countDocuments(filter),
    ]);
    return { data: { items, ...getPaginationMeta(total, page, limit) } };
  }

  async findById(id: string) {
    const payroll = await this.payrollModel.findById(id).populate('employeeId');
    if (!payroll) throw new NotFoundException('Không tìm thấy bảng lương');
    return { data: payroll };
  }

  async generateBulk(month: number, year: number) {
    const employees = await this.employeeModel.find({ isActive: true });
    let created = 0;
    let skipped = 0;

    for (const emp of employees) {
      const existing = await this.payrollModel.findOne({ employeeId: emp._id, 'period.month': month, 'period.year': year });
      if (existing) { skipped++; continue; }

      const netSalary = (emp.salary?.base || 0) + (emp.salary?.allowance || 0);
      await this.payrollModel.create({
        employeeId: emp._id,
        period: { month, year },
        baseSalary: emp.salary?.base || 0,
        allowance: emp.salary?.allowance || 0,
        netSalary,
      });
      created++;
    }

    return { data: { created, skipped, total: employees.length }, message: `Đã tạo ${created} bảng lương tháng ${month}/${year}` };
  }

  async create(dto: any) {
    const netSalary = (dto.baseSalary || 0) + (dto.allowance || 0) + (dto.bonus || 0) - (dto.deduction || 0);
    const payroll = await this.payrollModel.create({ ...dto, netSalary });
    return { data: payroll, message: 'Tạo bảng lương thành công' };
  }

  async update(id: string, dto: any) {
    const payroll = await this.payrollModel.findById(id);
    if (!payroll) throw new NotFoundException('Không tìm thấy bảng lương');
    if (payroll.status !== 'draft') throw new BadRequestException('Chỉ có thể sửa bảng lương ở trạng thái nháp');

    const updated = { ...dto };
    const base = dto.baseSalary ?? payroll.baseSalary;
    const allowance = dto.allowance ?? payroll.allowance;
    const bonus = dto.bonus ?? payroll.bonus;
    const deduction = dto.deduction ?? payroll.deduction;
    updated.netSalary = base + allowance + bonus - deduction;

    const result = await this.payrollModel.findByIdAndUpdate(id, updated, { new: true });
    return { data: result, message: 'Cập nhật thành công' };
  }

  async approve(id: string, adminId: string) {
    const payroll = await this.payrollModel.findById(id);
    if (!payroll) throw new NotFoundException('Không tìm thấy bảng lương');
    if (payroll.status !== 'draft') throw new BadRequestException('Chỉ có thể duyệt bảng lương ở trạng thái nháp');
    payroll.status = 'approved';
    payroll.approvedBy = adminId as any;
    await payroll.save();
    return { data: payroll, message: 'Đã duyệt bảng lương' };
  }

  async markPaid(id: string) {
    const payroll = await this.payrollModel.findById(id);
    if (!payroll) throw new NotFoundException('Không tìm thấy bảng lương');
    if (payroll.status !== 'approved') throw new BadRequestException('Bảng lương cần được duyệt trước khi đánh dấu đã trả');
    payroll.status = 'paid';
    payroll.paidAt = new Date();
    await payroll.save();
    return { data: payroll, message: 'Đã đánh dấu đã thanh toán lương' };
  }

  async getSummary(month: number, year: number) {
    const result = await this.payrollModel.aggregate([
      { $match: { 'period.month': month, 'period.year': year } },
      { $group: { _id: '$status', count: { $sum: 1 }, totalSalary: { $sum: '$netSalary' } } },
    ]);
    const grandTotal = result.reduce((s, r) => s + r.totalSalary, 0);
    return { data: { month, year, byStatus: result, grandTotal } };
  }
}
