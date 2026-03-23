import { Injectable, NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Order, OrderDocument } from '../orders/schemas/order.schema';
import { Product, ProductDocument } from '../products/schemas/product.schema';
import { getPaginationOptions, getPaginationMeta } from '../../common/utils/pagination';

@Injectable()
export class InvoicesService {
  constructor(
    @InjectModel(Order.name) private orderModel: Model<OrderDocument>,
    @InjectModel(Product.name) private productModel: Model<ProductDocument>,
  ) {}

  async findAll(query: any) {
    const { page, limit, skip, sort } = getPaginationOptions(query);
    const filter: any = { status: 'completed' };
    if (query.channel) filter.channel = query.channel;
    if (query.paymentStatus) filter['payment.status'] = query.paymentStatus;
    if (query.keyword) {
      filter.$or = [
        { orderCode: { $regex: query.keyword, $options: 'i' } },
        { 'customerInfo.name': { $regex: query.keyword, $options: 'i' } },
        { 'customerInfo.phone': { $regex: query.keyword, $options: 'i' } },
      ];
    }
    if (query.from || query.to) {
      filter.createdAt = {};
      if (query.from) filter.createdAt.$gte = new Date(query.from);
      if (query.to) filter.createdAt.$lte = new Date(query.to);
    }
    const [items, total] = await Promise.all([
      this.orderModel
        .find(filter)
        .select('orderCode channel customerInfo customerId items pricing payment note createdAt updatedAt')
        .populate('customerId', 'profile email phone')
        .sort(sort as any).skip(skip).limit(limit),
      this.orderModel.countDocuments(filter),
    ]);
    return { data: { items, ...getPaginationMeta(total, page, limit) } };
  }

  async updateInvoice(id: string, dto: {
    items?: Array<{ productId: string; productName?: string; sku?: string; price: number; quantity: number }>;
    pricing?: { discountAmount?: number; shippingFee?: number };
    customerInfo?: { name?: string; phone?: string; address?: string; companyName?: string; taxCode?: string; email?: string };
    payment?: { method?: string; status?: string; paidAmount?: number };
    note?: string;
  }) {
    const order = await this.orderModel.findById(id);
    if (!order) throw new NotFoundException('Không tìm thấy hóa đơn');
    if (order.status !== 'completed') throw new BadRequestException('Chỉ cập nhật được đơn đã hoàn thành');

    const update: any = {};

    // ── Cập nhật danh sách sản phẩm ──────────────────────────────────────────
    if (dto.items !== undefined) {
      if (dto.items.length === 0) throw new BadRequestException('Đơn phải có ít nhất 1 sản phẩm');

      const oldItems = order.items;
      const newItems: any[] = [];

      // Điều chỉnh tồn kho: hoàn lại hàng cũ, trừ hàng mới
      const stockChanges: Map<string, number> = new Map();

      // Hoàn lại toàn bộ hàng cũ
      for (const old of oldItems) {
        const pid = old.productId.toString();
        stockChanges.set(pid, (stockChanges.get(pid) || 0) + old.quantity);
      }

      // Trừ hàng mới
      for (const ni of dto.items) {
        stockChanges.set(ni.productId, (stockChanges.get(ni.productId) || 0) - ni.quantity);

        // Lấy tên sản phẩm nếu không truyền
        let productName = ni.productName;
        let sku = ni.sku;
        if (!productName) {
          const p = await this.productModel.findById(ni.productId).select('name sku').lean();
          if (!p) throw new NotFoundException(`Sản phẩm ${ni.productId} không tồn tại`);
          productName = p.name;
          sku = p.sku;
        }

        newItems.push({
          productId: new Types.ObjectId(ni.productId),
          productName,
          sku: sku || '',
          price: ni.price,
          quantity: ni.quantity,
          subtotal: ni.price * ni.quantity,
          discount: 0,
        });
      }

      // Áp dụng thay đổi tồn kho
      for (const [pid, delta] of stockChanges.entries()) {
        if (delta !== 0) {
          await this.productModel.findByIdAndUpdate(pid, {
            $inc: { 'inventory.totalStock': delta, 'inventory.availableStock': delta },
          });
        }
      }

      update.items = newItems;

      // Tính lại subtotal
      const subtotal = newItems.reduce((s, i) => s + i.subtotal, 0);
      const discountAmount = dto.pricing?.discountAmount ?? order.pricing.discountAmount ?? 0;
      const shippingFee = dto.pricing?.shippingFee ?? order.pricing.shippingFee ?? 0;
      const total = subtotal - discountAmount + shippingFee;

      update['pricing.subtotal'] = subtotal;
      update['pricing.discountAmount'] = discountAmount;
      update['pricing.shippingFee'] = shippingFee;
      update['pricing.total'] = total;

      // Cập nhật lại công nợ theo total mới
      const paidAmount = order.payment.paidAmount || 0;
      const newDebt = Math.max(0, total - paidAmount);
      update['payment.debtAmount'] = newDebt;
      if (newDebt <= 0 && order.payment.status !== 'paid') {
        update['payment.status'] = 'paid';
        update['payment.paidAmount'] = total;
        update['payment.paidAt'] = new Date();
      } else if (newDebt > 0) {
        update['payment.status'] = paidAmount > 0 ? 'partial' : 'unpaid';
      }
    } else if (dto.pricing) {
      // Chỉ cập nhật giảm giá / phí ship mà không đổi items
      const discountAmount = dto.pricing.discountAmount ?? order.pricing.discountAmount ?? 0;
      const shippingFee = dto.pricing.shippingFee ?? order.pricing.shippingFee ?? 0;
      const total = order.pricing.subtotal - discountAmount + shippingFee;
      update['pricing.discountAmount'] = discountAmount;
      update['pricing.shippingFee'] = shippingFee;
      update['pricing.total'] = total;
    }

    // ── Thông tin khách hàng ──────────────────────────────────────────────────
    if (dto.customerInfo) {
      for (const [k, v] of Object.entries(dto.customerInfo)) {
        if (v !== undefined) update[`customerInfo.${k}`] = v;
      }
    }

    if (dto.note !== undefined) update.note = dto.note;

    // ── Thanh toán ────────────────────────────────────────────────────────────
    if (dto.payment) {
      const { method, status, paidAmount } = dto.payment;
      const currentTotal = update['pricing.total'] ?? order.pricing.total;
      if (method !== undefined) update['payment.method'] = method;
      if (status !== undefined) {
        update['payment.status'] = status;
        if (status === 'paid') {
          update['payment.paidAmount'] = currentTotal;
          update['payment.debtAmount'] = 0;
          update['payment.paidAt'] = new Date();
        } else {
          const paid = paidAmount ?? order.payment.paidAmount ?? 0;
          update['payment.paidAmount'] = paid;
          update['payment.debtAmount'] = Math.max(0, currentTotal - paid);
          if (status === 'unpaid') update['payment.paidAt'] = null;
        }
      } else if (paidAmount !== undefined) {
        const currentTotal2 = update['pricing.total'] ?? order.pricing.total;
        const debt = Math.max(0, currentTotal2 - paidAmount);
        update['payment.paidAmount'] = paidAmount;
        update['payment.debtAmount'] = debt;
        update['payment.status'] = debt <= 0 ? 'paid' : paidAmount > 0 ? 'partial' : 'unpaid';
        if (debt <= 0) update['payment.paidAt'] = new Date();
      }
    }

    const updated = await this.orderModel
      .findByIdAndUpdate(id, { $set: update }, { new: true })
      .populate('customerId', 'profile email phone');
    return { data: updated, message: 'Cập nhật hóa đơn thành công' };
  }

  async getOrderInvoice(orderId: string, userId: string, userRole: string) {
    const order = await this.orderModel.findById(orderId).populate('customerId', 'profile email phone');
    if (!order) throw new NotFoundException('Không tìm thấy đơn hàng');

    if (userRole === 'customer' && order.customerId?.toString() !== userId) {
      throw new ForbiddenException('Không có quyền xem hóa đơn này');
    }

    return {
      data: {
        invoiceCode: `INV-${order.orderCode}`,
        orderCode: order.orderCode,
        channel: order.channel,
        customerInfo: order.customerInfo,
        customer: order.customerId,
        shippingAddress: order.shippingAddress,
        items: order.items,
        pricing: order.pricing,
        payment: order.payment,
        status: order.status,
        createdAt: (order as any).createdAt,
      },
    };
  }
}
