import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Supplier, SupplierDocument } from './schemas/supplier.schema';
import { getPaginationOptions, getPaginationMeta } from '../../common/utils/pagination';

@Injectable()
export class SuppliersService {
  constructor(@InjectModel(Supplier.name) private supplierModel: Model<SupplierDocument>) {}

  async findAll(query: any) {
    const { page, limit, skip, sort } = getPaginationOptions(query);
    const filter: any = {};
    if (query.isActive !== undefined) filter.isActive = query.isActive === 'true';
    if (query.keyword) {
      filter.$or = [
        { name: new RegExp(query.keyword, 'i') },
        { code: new RegExp(query.keyword, 'i') },
        { 'contact.phone': new RegExp(query.keyword, 'i') },
      ];
    }
    const [items, total] = await Promise.all([
      this.supplierModel.find(filter).sort(sort as any).skip(skip).limit(limit),
      this.supplierModel.countDocuments(filter),
    ]);
    return { data: { items, ...getPaginationMeta(total, page, limit) } };
  }

  async findById(id: string) {
    const supplier = await this.supplierModel.findById(id);
    if (!supplier) throw new NotFoundException('Không tìm thấy nhà cung cấp');
    return { data: supplier };
  }

  async create(dto: any) {
    const existing = await this.supplierModel.findOne({ code: dto.code });
    if (existing) throw new ConflictException('Mã nhà cung cấp đã tồn tại');
    const supplier = await this.supplierModel.create(dto);
    return { data: supplier, message: 'Tạo nhà cung cấp thành công' };
  }

  async update(id: string, dto: any) {
    const supplier = await this.supplierModel.findByIdAndUpdate(id, dto, { new: true });
    if (!supplier) throw new NotFoundException('Không tìm thấy nhà cung cấp');
    return { data: supplier, message: 'Cập nhật thành công' };
  }

  async remove(id: string) {
    const supplier = await this.supplierModel.findByIdAndUpdate(id, { isActive: false }, { new: true });
    if (!supplier) throw new NotFoundException('Không tìm thấy nhà cung cấp');
    return { data: supplier, message: 'Đã vô hiệu hóa nhà cung cấp' };
  }
}
