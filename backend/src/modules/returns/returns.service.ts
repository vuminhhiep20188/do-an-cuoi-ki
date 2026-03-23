import { Injectable, NotFoundException, BadRequestException, Optional } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Return, ReturnDocument } from './schemas/return.schema';
import { Product, ProductDocument } from '../products/schemas/product.schema';
import { Order, OrderDocument } from '../orders/schemas/order.schema';
import { NotificationsService } from '../notifications/notifications.service';
import { getPaginationOptions, getPaginationMeta } from '../../common/utils/pagination';

@Injectable()
export class ReturnsService {
  constructor(
    @InjectModel(Return.name) private returnModel: Model<ReturnDocument>,
    @InjectModel(Product.name) private productModel: Model<ProductDocument>,
    @InjectModel(Order.name) private orderModel: Model<OrderDocument>,
    @Optional() private readonly notificationsService: NotificationsService,
  ) {}

  private generateReturnCode(): string {
    const d = new Date();
    const date = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
    const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
    return `RET-${date}-${rand}`;
  }

  async findAll(query: any) {
    const { page, limit, skip, sort } = getPaginationOptions(query);
    const filter: any = {};
    if (query.status) filter.status = query.status;
    if (query.type) filter.type = query.type;
    if (query.keyword) filter.returnCode = new RegExp(query.keyword, 'i');

    const [items, total] = await Promise.all([
      this.returnModel.find(filter)
        .populate('customerId', 'email profile.fullName')
        .populate('orderId', 'orderCode customerInfo status')
        .populate('supplierId', 'name code')
        .sort(sort as any).skip(skip).limit(limit),
      this.returnModel.countDocuments(filter),
    ]);
    return { data: { items, ...getPaginationMeta(total, page, limit) } };
  }

  async findById(id: string) {
    const ret = await this.returnModel.findById(id)
      .populate('customerId', 'email profile.fullName')
      .populate('orderId', 'orderCode customerInfo items pricing status payment')
      .populate('supplierId', 'name code');
    if (!ret) throw new NotFoundException('Không tìm thấy yêu cầu trả hàng');
    return { data: ret };
  }

  async create(dto: any, userId: string) {
    const type = dto.type || 'customer_return';

    // customer_return: bắt buộc phải có đơn hàng gốc
    if (type === 'customer_return') {
      if (!dto.orderId) throw new BadRequestException('Trả hàng từ khách phải chọn đơn hàng gốc');

      const order = await this.orderModel.findById(dto.orderId);
      if (!order) throw new NotFoundException('Không tìm thấy đơn hàng');

      const allowedStatuses = ['completed', 'returning', 'shipping'];
      if (!allowedStatuses.includes(order.status)) {
        throw new BadRequestException(`Đơn hàng "${order.orderCode}" không ở trạng thái hợp lệ để trả hàng (cần: hoàn thành / đang hoàn / đang giao)`);
      }

      // Tự điền items từ đơn nếu không truyền
      if (!dto.items || dto.items.length === 0) {
        dto.items = order.items.map((item: any) => ({
          productId: item.productId,
          productName: item.productName,
          sku: item.sku,
          quantity: item.quantity,
          reason: '',
          condition: 'good',
        }));
      }

      // Chuyển đơn sang trạng thái "returning" nếu chưa
      if (order.status !== 'returning') {
        order.status = 'returning';
        order.statusHistory.push({
          status: 'returning',
          note: 'Đơn hàng đang trong quá trình trả hàng',
          changedBy: userId as any,
          changedAt: new Date(),
        });
        await order.save();
      }
    }

    const ret = await this.returnModel.create({
      returnCode: this.generateReturnCode(),
      type,
      orderId: type === 'customer_return' ? dto.orderId : undefined,
      supplierId: type === 'supplier_return' ? dto.supplierId : undefined,
      customerId: type === 'customer_return' ? (dto.customerId || userId) : undefined,
      items: dto.items,
      refundAmount: dto.refundAmount || 0,
      note: dto.note,
      createdBy: userId,
    });

    // Thông báo admin/manager có yêu cầu trả hàng mới
    this.notificationsService?.notifyReturnRequest({ ...ret.toObject(), _id: ret._id.toString() }).catch(() => {});

    return { data: ret, message: 'Tạo yêu cầu trả hàng thành công' };
  }

  async approve(id: string, userId: string) {
    const ret = await this.returnModel.findById(id);
    if (!ret) throw new NotFoundException('Không tìm thấy yêu cầu trả hàng');
    if (ret.status !== 'pending') throw new BadRequestException('Chỉ có thể duyệt yêu cầu ở trạng thái chờ');
    ret.status = 'approved';
    ret.processedBy = userId as any;
    await ret.save();
    return { data: ret, message: 'Đã duyệt yêu cầu trả hàng' };
  }

  async complete(id: string, userId: string) {
    const ret = await this.returnModel.findById(id);
    if (!ret) throw new NotFoundException('Không tìm thấy yêu cầu trả hàng');
    if (ret.status !== 'approved') throw new BadRequestException('Cần duyệt yêu cầu trước khi hoàn tất');

    // Chỉ cộng lại tồn kho cho hàng còn tốt
    for (const item of ret.items) {
      if (item.condition === 'good') {
        await this.productModel.findByIdAndUpdate(item.productId, {
          $inc: {
            'inventory.totalStock': item.quantity,
            'inventory.availableStock': item.quantity,
          },
        });
      }
    }

    ret.status = 'completed';
    ret.processedAt = new Date();
    ret.processedBy = userId as any;
    await ret.save();

    // Cập nhật đơn hàng gốc (nếu là customer_return)
    if (ret.type === 'customer_return' && ret.orderId) {
      const order = await this.orderModel.findById(ret.orderId);
      if (order) {
        const note = `Trả hàng hoàn tất (${ret.returnCode})${ret.refundAmount > 0 ? ` — Hoàn tiền: ${ret.refundAmount.toLocaleString('vi-VN')}đ` : ''}`;
        order.statusHistory.push({
          status: 'returning',
          note,
          changedBy: userId as any,
          changedAt: new Date(),
        });

        // Cập nhật trạng thái thanh toán nếu có hoàn tiền
        if (ret.refundAmount > 0 && order.payment.status === 'paid') {
          order.payment.status = 'refunded';
        }

        await order.save();
      }
    }

    return { data: ret, message: 'Hoàn tất trả hàng, đã cập nhật tồn kho và đơn hàng gốc' };
  }

  async reject(id: string, note: string, userId: string) {
    const ret = await this.returnModel.findById(id);
    if (!ret) throw new NotFoundException('Không tìm thấy yêu cầu trả hàng');
    if (ret.status !== 'pending') throw new BadRequestException('Chỉ có thể từ chối yêu cầu ở trạng thái chờ');
    ret.status = 'rejected';
    ret.note = note || ret.note;
    ret.processedBy = userId as any;
    await ret.save();

    // Nếu từ chối, khôi phục đơn hàng về completed nếu không còn phiếu trả nào pending/approved
    if (ret.type === 'customer_return' && ret.orderId) {
      const pendingReturns = await this.returnModel.countDocuments({
        orderId: ret.orderId,
        status: { $in: ['pending', 'approved'] },
      });
      if (pendingReturns === 0) {
        const order = await this.orderModel.findById(ret.orderId);
        if (order && order.status === 'returning') {
          order.status = 'completed';
          order.statusHistory.push({
            status: 'completed',
            note: `Yêu cầu trả hàng bị từ chối (${ret.returnCode})`,
            changedBy: userId as any,
            changedAt: new Date(),
          });
          await order.save();
        }
      }
    }

    return { data: ret, message: 'Đã từ chối yêu cầu trả hàng' };
  }
}
