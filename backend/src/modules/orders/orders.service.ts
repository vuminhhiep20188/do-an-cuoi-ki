import { Injectable, NotFoundException, BadRequestException, ForbiddenException, Optional } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Order, OrderDocument } from './schemas/order.schema';
import { Product, ProductDocument } from '../products/schemas/product.schema';
import { Return, ReturnDocument } from '../returns/schemas/return.schema';
import { NotificationsService } from '../notifications/notifications.service';
import { MailerService } from '../mailer/mailer.service';
import { SmsService } from '../sms/sms.service';
import { MarketingService } from '../marketing/marketing.service';
import { getPaginationOptions, getPaginationMeta } from '../../common/utils/pagination';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class OrdersService {
  constructor(
    @InjectModel(Order.name) private orderModel: Model<OrderDocument>,
    @InjectModel(Product.name) private productModel: Model<ProductDocument>,
    @InjectModel(Return.name) private returnModel: Model<ReturnDocument>,
    @Optional() private readonly notificationsService: NotificationsService,
    @Optional() private readonly mailerService: MailerService,
    @Optional() private readonly smsService: SmsService,
    @Optional() private readonly marketingService: MarketingService,
  ) {}

  private generateOrderCode(): string {
    const timestamp = Date.now().toString().slice(-6);
    const random = Math.random().toString(36).substring(2, 6).toUpperCase();
    return `ORD-${timestamp}-${random}`;
  }

  async findAll(query: any) {
    const { page, limit, skip, sort } = getPaginationOptions(query);
    const filter: any = {};
    if (query.status) filter.status = query.status;
    if (query.channel) filter.channel = query.channel;
    if (query.customerId) filter.customerId = query.customerId;
    if (query.keyword) {
      filter.$or = [
        { orderCode: new RegExp(query.keyword, 'i') },
        { 'customerInfo.name': new RegExp(query.keyword, 'i') },
        { 'customerInfo.phone': new RegExp(query.keyword, 'i') },
      ];
    }

    const [items, total] = await Promise.all([
      this.orderModel.find(filter).sort(sort as any).skip(skip).limit(limit)
        .populate('customerId', 'email profile.fullName')
        .populate('staffId', 'email profile.fullName'),
      this.orderModel.countDocuments(filter),
    ]);
    return { items, total, meta: getPaginationMeta(total, page, limit) };
  }

  async findById(id: string, userId?: string, userRole?: string) {
    const order = await this.orderModel.findById(id)
      .populate('customerId', 'email profile.fullName phone')
      .populate('staffId', 'email profile.fullName');
    if (!order) throw new NotFoundException('Không tìm thấy đơn hàng');

    // Customer chỉ xem đơn của mình
    if (userRole === 'customer' && order.customerId?.toString() !== userId) {
      throw new ForbiddenException('Không có quyền xem đơn hàng này');
    }

    // Lấy tất cả phiếu hoàn liên quan đến đơn hàng này
    const returns = await this.returnModel.find({ orderId: id })
      .select('returnCode status items refundAmount note processedAt createdAt')
      .lean();

    // Tính tổng đã hoàn (chỉ tính phiếu completed)
    const totalRefunded = returns
      .filter((r) => r.status === 'completed')
      .reduce((sum, r) => sum + (r.refundAmount || 0), 0);

    const orderTotal = order.pricing?.total || 0;
    const remainingAmount = Math.max(0, orderTotal - totalRefunded);

    return {
      ...order.toObject(),
      returns,
      returnSummary: {
        totalRefunded,
        remainingAmount,
        hasReturns: returns.length > 0,
      },
    };
  }

  async findMyOrders(userId: string, query: any) {
    const { page, limit, skip, sort } = getPaginationOptions(query);
    const filter: any = { customerId: userId };
    if (query.status) filter.status = query.status;

    const [items, total] = await Promise.all([
      this.orderModel.find(filter).sort(sort as any).skip(skip).limit(limit),
      this.orderModel.countDocuments(filter),
    ]);
    return { items, total, meta: getPaginationMeta(total, page, limit) };
  }

  async create(dto: any, userId: string) {
    // Atomic stock reservation — check & deduct in single query to prevent race conditions
    const reserved: Array<{ productId: string; quantity: number }> = [];
    try {
      for (const item of dto.items) {
        const updated = await this.productModel.findOneAndUpdate(
          { _id: item.productId, isDeleted: false, 'inventory.availableStock': { $gte: item.quantity } },
          { $inc: { 'inventory.availableStock': -item.quantity, 'inventory.reservedStock': item.quantity } },
        );
        if (!updated) {
          const product = await this.productModel.findById(item.productId);
          const msg = product
            ? `Sản phẩm "${product.name}" không đủ hàng`
            : `Sản phẩm ${item.productId} không tồn tại`;
          throw new BadRequestException(msg);
        }
        reserved.push({ productId: item.productId, quantity: item.quantity });
      }
    } catch (err) {
      // Rollback already-reserved stock
      for (const r of reserved) {
        await this.productModel.findByIdAndUpdate(r.productId, {
          $inc: { 'inventory.availableStock': r.quantity, 'inventory.reservedStock': -r.quantity },
        });
      }
      throw err;
    }

    // Calculate pricing
    const subtotal = dto.items.reduce((sum: number, item: any) => sum + item.price * item.quantity, 0);
    const shippingFee = dto.shippingFee || 0;
    const discountAmount = dto.discountAmount || 0;
    const total = subtotal + shippingFee - discountAmount;

    const order = await this.orderModel.create({
      orderCode: this.generateOrderCode(),
      channel: dto.channel || 'website',
      customerId: userId,
      customerInfo: dto.customerInfo,
      shippingAddress: dto.shippingAddress,
      items: dto.items.map((item: any) => ({
        ...item,
        subtotal: item.price * item.quantity,
      })),
      pricing: { subtotal, discountCode: dto.discountCode, discountAmount, shippingFee, total },
      payment: { method: dto.paymentMethod || 'cod', status: 'pending' },
      status: 'pending',
      statusHistory: [{ status: 'pending', note: 'Đơn hàng được tạo', changedAt: new Date() }],
      note: dto.note,
    });

    // Ghi nhận sử dụng coupon
    if (dto.discountCode) {
      this.marketingService?.useCoupon(dto.discountCode).catch(() => {});
    }

    // Thông báo realtime cho admin/staff
    this.notificationsService?.notifyNewOrder({ ...order.toObject(), _id: order._id.toString() }).catch(() => {});

    // Email xác nhận đơn hàng cho customer
    if (order.customerInfo?.email) {
      this.mailerService?.sendOrderConfirm(order.customerInfo.email, {
        orderCode: order.orderCode,
        customerName: order.customerInfo.name || 'Quý khách',
        items: order.items.map((i: any) => ({
          productName: i.productName,
          sku: i.sku,
          quantity: i.quantity,
          subtotal: i.subtotal,
        })),
        pricing: order.pricing,
        shippingAddress: order.shippingAddress || { street: '', ward: '', district: '', province: '' },
        paymentMethod: order.payment?.method || 'cod',
      }).catch(() => {});
    }

    // SMS xác nhận đơn
    if (order.customerInfo?.phone) {
      this.smsService?.sendOrderConfirm(
        order.customerInfo.phone,
        order.orderCode,
        order.pricing?.total || 0,
      ).catch(() => {});
    }

    return order;
  }

  async updateStatus(id: string, status: string, note: string, staffId: string) {
    const order = await this.orderModel.findById(id);
    if (!order) throw new NotFoundException('Không tìm thấy đơn hàng');

    const validTransitions: Record<string, string[]> = {
      pending: ['confirmed', 'cancelled'],
      confirmed: ['packing', 'cancelled'],
      packing: ['shipping', 'cancelled'],
      shipping: ['completed', 'returning'],
      completed: [],
      cancelled: [],
      returning: ['cancelled'],
    };

    if (!validTransitions[order.status]?.includes(status)) {
      throw new BadRequestException(`Không thể chuyển từ "${order.status}" sang "${status}"`);
    }

    order.status = status;
    order.statusHistory.push({ status, note, changedBy: staffId as any, changedAt: new Date() });

    // Restore stock if cancelled
    if (status === 'cancelled') {
      for (const item of order.items) {
        await this.productModel.findByIdAndUpdate(item.productId, {
          $inc: {
            'inventory.availableStock': item.quantity,
            'inventory.reservedStock': -item.quantity,
          },
        });
      }
    }

    // Finalize stock if completed
    if (status === 'completed') {
      for (const item of order.items) {
        await this.productModel.findByIdAndUpdate(item.productId, {
          $inc: {
            'inventory.totalStock': -item.quantity,
            'inventory.reservedStock': -item.quantity,
          },
        });
      }
      if (order.payment.method === 'cod') {
        order.payment.status = 'paid';
        order.payment.paidAt = new Date();
      }
    }

    await order.save();

    // Thông báo cho customer về thay đổi trạng thái (kèm customerInfo để gửi email/SMS)
    this.notificationsService?.notifyOrderStatus({
      ...order.toObject(),
      _id: order._id.toString(),
      customerInfo: order.customerInfo,
    }).catch(() => {});

    return order;
  }

  async payDebt(orderId: string, dto: { amount: number; paymentMethod?: string; note?: string }, staffId: string) {
    const order = await this.orderModel.findById(orderId);
    if (!order) throw new NotFoundException('Không tìm thấy đơn hàng');
    if (!['partial', 'unpaid'].includes(order.payment.status)) {
      throw new BadRequestException('Đơn hàng này không có công nợ');
    }

    const currentPaid = order.payment.paidAmount || 0;
    const currentDebt = order.payment.debtAmount || 0;
    if (dto.amount <= 0) throw new BadRequestException('Số tiền thanh toán phải lớn hơn 0');
    if (dto.amount > currentDebt) throw new BadRequestException(`Số tiền vượt quá công nợ (${currentDebt.toLocaleString('vi-VN')}đ)`);

    const newPaid = currentPaid + dto.amount;
    const newDebt = currentDebt - dto.amount;
    const newPaymentStatus = newDebt <= 0 ? 'paid' : 'partial';

    order.payment.paidAmount = newPaid;
    order.payment.debtAmount = Math.max(0, newDebt);
    order.payment.status = newPaymentStatus;
    if (newPaymentStatus === 'paid') order.payment.paidAt = new Date();

    const noteText = `Thanh toán công nợ: +${dto.amount.toLocaleString('vi-VN')}đ${dto.paymentMethod ? ` (${dto.paymentMethod})` : ''}${dto.note ? ' — ' + dto.note : ''}. Còn nợ: ${Math.max(0, newDebt).toLocaleString('vi-VN')}đ`;
    order.statusHistory.push({
      status: order.status,
      note: noteText,
      changedBy: new Types.ObjectId(staffId) as any,
      changedAt: new Date(),
    });

    await order.save();
    return { data: order, message: 'Ghi nhận thanh toán thành công' };
  }

  async cancel(id: string, userId: string, userRole: string) {
    const order = await this.orderModel.findById(id);
    if (!order) throw new NotFoundException('Không tìm thấy đơn hàng');

    if (userRole === 'customer' && order.customerId?.toString() !== userId) {
      throw new ForbiddenException('Không có quyền hủy đơn này');
    }
    if (!['pending', 'confirmed'].includes(order.status)) {
      throw new BadRequestException('Chỉ có thể hủy đơn ở trạng thái chờ xác nhận');
    }

    return this.updateStatus(id, 'cancelled', 'Khách hàng hủy đơn', userId);
  }
}
