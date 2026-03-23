import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Cost, CostDocument } from './schemas/cost.schema';
import { getPaginationOptions, getPaginationMeta } from '../../common/utils/pagination';

@Injectable()
export class CostsService {
  constructor(@InjectModel(Cost.name) private costModel: Model<CostDocument>) {}

  async findAll(query: any) {
    const { page, limit, skip, sort } = getPaginationOptions(query);
    const filter: any = {};
    if (query.type) filter.type = query.type;
    if (query.channel) filter.channel = new RegExp(query.channel, 'i');
    if (query.month) filter['period.month'] = Number(query.month);
    if (query.year) filter['period.year'] = Number(query.year);
    if (query.keyword) filter.description = new RegExp(query.keyword, 'i');

    const [items, total] = await Promise.all([
      this.costModel.find(filter).sort({ createdAt: -1, ...sort }).skip(skip).limit(limit),
      this.costModel.countDocuments(filter),
    ]);
    return { data: { items, ...getPaginationMeta(total, page, limit) } };
  }

  async findById(id: string) {
    const cost = await this.costModel.findById(id);
    if (!cost) throw new NotFoundException('Không tìm thấy chi phí');
    return { data: cost };
  }

  async create(dto: any, userId: string) {
    const cost = await this.costModel.create({ ...dto, createdBy: userId });
    return { data: cost, message: 'Tạo chi phí thành công' };
  }

  async update(id: string, dto: any) {
    const cost = await this.costModel.findByIdAndUpdate(id, dto, { new: true });
    if (!cost) throw new NotFoundException('Không tìm thấy chi phí');
    return { data: cost, message: 'Cập nhật thành công' };
  }

  async remove(id: string) {
    const cost = await this.costModel.findByIdAndDelete(id);
    if (!cost) throw new NotFoundException('Không tìm thấy chi phí');
    return { message: 'Đã xóa chi phí' };
  }

  async getSummary(month: number, year: number) {
    const result = await this.costModel.aggregate([
      { $match: { 'period.month': month, 'period.year': year } },
      { $group: { _id: '$type', total: { $sum: '$amount' }, count: { $sum: 1 } } },
      { $sort: { total: -1 } },
    ]);
    const grandTotal = result.reduce((s, r) => s + r.total, 0);
    return { data: { items: result, grandTotal, month, year } };
  }
}
