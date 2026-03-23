import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Employee, EmployeeDocument } from './schemas/employee.schema';
import { getPaginationOptions, getPaginationMeta } from '../../common/utils/pagination';

@Injectable()
export class HrService {
  constructor(@InjectModel(Employee.name) private employeeModel: Model<EmployeeDocument>) {}

  async findAll(query: any) {
    const { page, limit, skip, sort } = getPaginationOptions(query);
    const filter: any = {};
    if (query.isActive !== undefined) filter.isActive = query.isActive === 'true';
    if (query.department) filter.department = new RegExp(query.department, 'i');
    if (query.keyword) {
      filter.$or = [
        { employeeCode: new RegExp(query.keyword, 'i') },
        { department: new RegExp(query.keyword, 'i') },
        { position: new RegExp(query.keyword, 'i') },
      ];
    }
    const [items, total] = await Promise.all([
      this.employeeModel.find(filter).populate('userId', 'email profile.fullName phone').sort(sort as any).skip(skip).limit(limit),
      this.employeeModel.countDocuments(filter),
    ]);
    return { data: { items, ...getPaginationMeta(total, page, limit) } };
  }

  async findById(id: string) {
    const emp = await this.employeeModel.findById(id).populate('userId', 'email profile phone');
    if (!emp) throw new NotFoundException('Không tìm thấy nhân viên');
    return { data: emp };
  }

  async create(dto: any) {
    const existing = await this.employeeModel.findOne({ userId: dto.userId });
    if (existing) throw new ConflictException('Người dùng này đã có hồ sơ nhân viên');

    const count = await this.employeeModel.countDocuments();
    const employeeCode = dto.employeeCode || `NV${String(count + 1).padStart(3, '0')}`;

    const emp = await this.employeeModel.create({ ...dto, employeeCode });
    return { data: emp, message: 'Tạo hồ sơ nhân viên thành công' };
  }

  async update(id: string, dto: any) {
    const emp = await this.employeeModel.findByIdAndUpdate(id, dto, { new: true }).populate('userId', 'email profile.fullName');
    if (!emp) throw new NotFoundException('Không tìm thấy nhân viên');
    return { data: emp, message: 'Cập nhật thành công' };
  }

  async deactivate(id: string) {
    const emp = await this.employeeModel.findByIdAndUpdate(id, { isActive: false }, { new: true });
    if (!emp) throw new NotFoundException('Không tìm thấy nhân viên');
    return { data: emp, message: 'Đã vô hiệu hóa nhân viên' };
  }

  async getStats() {
    const [total, active, byDept] = await Promise.all([
      this.employeeModel.countDocuments(),
      this.employeeModel.countDocuments({ isActive: true }),
      this.employeeModel.aggregate([
        { $group: { _id: '$department', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
    ]);
    return { data: { total, active, inactive: total - active, byDepartment: byDept } };
  }

  async findActiveEmployees() {
    return this.employeeModel.find({ isActive: true });
  }
}
