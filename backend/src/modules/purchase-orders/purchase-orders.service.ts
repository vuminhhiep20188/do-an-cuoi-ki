import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { PurchaseOrder, PurchaseOrderDocument } from './schemas/purchase-order.schema';
import { Product, ProductDocument } from '../products/schemas/product.schema';
import { getPaginationOptions, getPaginationMeta } from '../../common/utils/pagination';

@Injectable()
export class PurchaseOrdersService {
  constructor(
    @InjectModel(PurchaseOrder.name) private poModel: Model<PurchaseOrderDocument>,
    @InjectModel(Product.name) private productModel: Model<ProductDocument>,
  ) {}

  private generatePoCode(): string {
    const d = new Date();
    const date = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
    const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
    return `PO-${date}-${rand}`;
  }

  async findAll(query: any) {
    const { page, limit, skip, sort } = getPaginationOptions(query);
    const filter: any = {};
    if (query.status) filter.status = query.status;
    if (query.supplierId) filter.supplierId = query.supplierId;
    if (query.keyword) {
      filter.$or = [
        { poCode: new RegExp(query.keyword, 'i') },
        { supplierName: new RegExp(query.keyword, 'i') },
      ];
    }
    const [items, total] = await Promise.all([
      this.poModel.find(filter).populate('supplierId', 'name code').sort(sort as any).skip(skip).limit(limit),
      this.poModel.countDocuments(filter),
    ]);
    return { data: { items, ...getPaginationMeta(total, page, limit) } };
  }

  async findById(id: string) {
    const po = await this.poModel.findById(id).populate('supplierId').populate('createdBy', 'email profile.fullName');
    if (!po) throw new NotFoundException('Không tìm thấy đơn nhập hàng');
    return { data: po };
  }

  async create(dto: any, userId: string) {
    const items = dto.items.map((item: any) => ({
      ...item,
      subtotal: item.quantity * item.unitCost,
    }));
    const totalAmount = items.reduce((s: number, i: any) => s + i.subtotal, 0);

    const po = await this.poModel.create({
      poCode: this.generatePoCode(),
      supplierId: dto.supplierId,
      supplierName: dto.supplierName,
      items,
      totalAmount,
      note: dto.note,
      createdBy: userId,
    });
    return { data: po, message: 'Tạo đơn nhập hàng thành công' };
  }

  async update(id: string, dto: any) {
    const po = await this.poModel.findById(id);
    if (!po) throw new NotFoundException('Không tìm thấy đơn nhập hàng');
    if (po.status !== 'draft') throw new BadRequestException('Chỉ có thể sửa đơn ở trạng thái nháp');

    if (dto.items) {
      dto.items = dto.items.map((item: any) => ({ ...item, subtotal: item.quantity * item.unitCost }));
      dto.totalAmount = dto.items.reduce((s: number, i: any) => s + i.subtotal, 0);
    }

    const updated = await this.poModel.findByIdAndUpdate(id, dto, { new: true });
    return { data: updated, message: 'Cập nhật thành công' };
  }

  async receive(id: string, userId: string) {
    const po = await this.poModel.findById(id);
    if (!po) throw new NotFoundException('Không tìm thấy đơn nhập hàng');
    if (!['draft', 'ordered'].includes(po.status)) {
      throw new BadRequestException('Đơn này không thể nhận hàng');
    }

    // Cộng tồn kho
    for (const item of po.items) {
      await this.productModel.findByIdAndUpdate(item.productId, {
        $inc: {
          'inventory.totalStock': item.quantity,
          'inventory.availableStock': item.quantity,
        },
      });
    }

    po.status = 'received';
    po.receivedAt = new Date();
    await po.save();
    return { data: po, message: 'Xác nhận nhận hàng thành công, đã cập nhật tồn kho' };
  }

  async cancel(id: string) {
    const po = await this.poModel.findById(id);
    if (!po) throw new NotFoundException('Không tìm thấy đơn nhập hàng');
    if (!['draft', 'ordered'].includes(po.status)) {
      throw new BadRequestException('Không thể hủy đơn ở trạng thái này');
    }
    po.status = 'cancelled';
    await po.save();
    return { data: po, message: 'Đã hủy đơn nhập hàng' };
  }
}
