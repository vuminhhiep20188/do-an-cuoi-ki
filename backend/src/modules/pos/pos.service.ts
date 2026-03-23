import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Product, ProductDocument } from '../products/schemas/product.schema';
import { Order, OrderDocument } from '../orders/schemas/order.schema';

@Injectable()
export class PosService {
  constructor(
    @InjectModel(Product.name) private productModel: Model<ProductDocument>,
    @InjectModel(Order.name) private orderModel: Model<OrderDocument>,
  ) {}

  private generatePosOrderCode(): string {
    const ts = Date.now().toString().slice(-6);
    const rand = Math.random().toString(36).slice(2, 5).toUpperCase();
    return `POS-${ts}-${rand}`;
  }

  async searchProduct(keyword: string) {
    if (!keyword) return { data: [] };
    const products = await this.productModel.find({
      isDeleted: false,
      status: 'active',
      'channels.pos': true,
      $or: [
        { name: new RegExp(keyword, 'i') },
        { sku: new RegExp(keyword, 'i') },
        { barcode: new RegExp(keyword, 'i') },
        { brand: new RegExp(keyword, 'i') },
      ],
    }).select('name sku barcode brand images pricing inventory attributes.concentration attributes.gender status').limit(20);
    return { data: products };
  }

  async getProductByBarcode(barcode: string) {
    const product = await this.productModel.findOne({ barcode, isDeleted: false, status: 'active', 'channels.pos': true })
      .select('name sku barcode brand images pricing inventory');
    if (!product) throw new NotFoundException(`Không tìm thấy sản phẩm với barcode: ${barcode}`);
    return { data: product };
  }

  async createPosOrder(dto: {
    items: Array<{ productId: string; quantity: number; price?: number }>;
    paymentMethod: 'cash' | 'bank_transfer';
    customerId?: string;
    discountAmount?: number;
    note?: string;
  }, staffId: string) {
    // Validate và lấy thông tin sản phẩm
    const orderItems: any[] = [];
    for (const item of dto.items) {
      const product = await this.productModel.findById(item.productId);
      if (!product) throw new NotFoundException(`Sản phẩm ${item.productId} không tồn tại`);
      if (product.inventory.availableStock < item.quantity) {
        throw new BadRequestException(`Sản phẩm "${product.name}" không đủ hàng (còn ${product.inventory.availableStock})`);
      }
      const price = item.price || product.pricing.retailPrice;
      orderItems.push({
        productId: item.productId,
        productName: product.name,
        sku: product.sku,
        price,
        quantity: item.quantity,
        subtotal: price * item.quantity,
      });
    }

    const subtotal = orderItems.reduce((s, i) => s + i.subtotal, 0);
    const discountAmount = dto.discountAmount || 0;
    const total = subtotal - discountAmount;

    const order = await this.orderModel.create({
      orderCode: this.generatePosOrderCode(),
      channel: 'pos',
      customerId: dto.customerId ? new Types.ObjectId(dto.customerId) : null,
      items: orderItems,
      pricing: { subtotal, discountAmount, shippingFee: 0, total },
      payment: {
        method: dto.paymentMethod,
        status: 'paid',
        paidAt: new Date(),
      },
      status: 'completed',
      statusHistory: [{ status: 'completed', note: 'Bán tại quầy POS', changedAt: new Date() }],
      staffId,
      note: dto.note,
    });

    // Trừ tồn kho ngay
    for (const item of dto.items) {
      await this.productModel.findByIdAndUpdate(item.productId, {
        $inc: {
          'inventory.totalStock': -item.quantity,
          'inventory.availableStock': -item.quantity,
        },
      });
    }

    return { data: order, message: 'Tạo đơn POS thành công' };
  }

  private readonly PLATFORM_FEE_RATES: Record<string, number> = {
    shopee: 10,       // ~10% (hoa hồng ~5% + thanh toán ~5%)
    tiktok: 10,       // ~10% (hoa hồng ~4% + giao dịch ~5% + thuế ~1%)
    lazada: 8,        // ~8%
    other_platform: 0,
  };

  private readonly PLATFORM_SHIPPING_DEFAULTS: Record<string, number> = {
    shopee: 30000,
    tiktok: 25000,
    lazada: 25000,
    other_platform: 0,
  };

  async createPlatformOrder(dto: {
    platform: string;
    platformOrderCode?: string;
    items: Array<{ productId: string; quantity: number; price: number }>;
    shippingFee?: number;
    platformFeePercent?: number;
    discountAmount?: number;
    note?: string;
  }, staffId: string) {
    const orderItems: any[] = [];
    for (const item of dto.items) {
      const product = await this.productModel.findById(item.productId);
      if (!product) throw new NotFoundException(`Sản phẩm ${item.productId} không tồn tại`);
      if (product.inventory.availableStock < item.quantity) {
        throw new BadRequestException(`"${product.name}" không đủ hàng (còn ${product.inventory.availableStock})`);
      }
      orderItems.push({
        productId: item.productId,
        productName: product.name,
        sku: product.sku,
        price: item.price,
        quantity: item.quantity,
        subtotal: item.price * item.quantity,
      });
    }

    const subtotal = orderItems.reduce((s, i) => s + i.subtotal, 0);
    const discountAmount = dto.discountAmount || 0;
    const shippingFee = dto.shippingFee ?? this.PLATFORM_SHIPPING_DEFAULTS[dto.platform] ?? 0;
    const feeRate = dto.platformFeePercent ?? this.PLATFORM_FEE_RATES[dto.platform] ?? 0;
    const platformFee = Math.round(subtotal * feeRate / 100);
    const total = subtotal - discountAmount + shippingFee;

    const ts = Date.now().toString().slice(-6);
    const rand = Math.random().toString(36).slice(2, 5).toUpperCase();
    const orderCode = `${dto.platform.toUpperCase().replace('_PLATFORM', '')}-${ts}-${rand}`;
    const platformOrderCode = dto.platformOrderCode || orderCode;

    const order = await this.orderModel.create({
      orderCode,
      channel: dto.platform,
      items: orderItems,
      pricing: { subtotal, discountAmount, shippingFee, platformFee, feeRate, total },
      payment: { method: 'platform', status: 'paid', paidAt: new Date() },
      status: 'completed',
      statusHistory: [{ status: 'completed', note: `Đơn ${dto.platform} — ${platformOrderCode}`, changedAt: new Date() }],
      staffId,
      note: `Mã đơn sàn: ${platformOrderCode}${dto.note ? ' | ' + dto.note : ''}`,
    });

    for (const item of dto.items) {
      await this.productModel.findByIdAndUpdate(item.productId, {
        $inc: { 'inventory.totalStock': -item.quantity, 'inventory.availableStock': -item.quantity },
      });
    }

    return { data: order, message: 'Nhập đơn sàn thành công' };
  }

  async getPlatformOrders(query: { platform?: string; page?: number; limit?: number }) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(50, Number(query.limit) || 20);
    const skip = (page - 1) * limit;
    const PLATFORM_CHANNELS = ['shopee', 'lazada', 'tiktok', 'other_platform'];
    const filter: any = { channel: query.platform ? query.platform : { $in: PLATFORM_CHANNELS }, status: 'completed' };
    const [items, total] = await Promise.all([
      this.orderModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
      this.orderModel.countDocuments(filter),
    ]);
    return { data: { items, total, page, limit, totalPages: Math.ceil(total / limit) } };
  }

  async createWholesaleOrder(dto: {
    customerId?: string;
    customerInfo?: {
      name: string; phone?: string; address?: string;
      taxCode?: string; companyName?: string;
    };
    items: Array<{ productId: string; quantity: number; price: number }>;
    paymentStatus: 'paid' | 'partial' | 'debt';
    paidAmount?: number;
    discountAmount?: number;
    shippingFee?: number;
    note?: string;
  }, staffId: string) {
    const orderItems: any[] = [];
    for (const item of dto.items) {
      const product = await this.productModel.findById(item.productId);
      if (!product) throw new NotFoundException(`Sản phẩm ${item.productId} không tồn tại`);
      if (product.inventory.availableStock < item.quantity) {
        throw new BadRequestException(`"${product.name}" không đủ hàng (còn ${product.inventory.availableStock})`);
      }
      orderItems.push({
        productId: item.productId,
        productName: product.name,
        sku: product.sku,
        price: item.price,
        quantity: item.quantity,
        subtotal: item.price * item.quantity,
      });
    }

    const subtotal = orderItems.reduce((s, i) => s + i.subtotal, 0);
    const discountAmount = dto.discountAmount || 0;
    const shippingFee = dto.shippingFee || 0;
    const total = subtotal - discountAmount + shippingFee;
    const paidAmount = dto.paymentStatus === 'paid' ? total : (dto.paidAmount || 0);
    const debtAmount = total - paidAmount;

    const ts = Date.now().toString().slice(-6);
    const rand = Math.random().toString(36).slice(2, 4).toUpperCase();
    const orderCode = `WS-${ts}-${rand}`;

    const orderStatus = dto.paymentStatus === 'debt' || dto.paymentStatus === 'partial'
      ? 'completed'
      : 'completed';

    const order = await this.orderModel.create({
      orderCode,
      channel: 'wholesale',
      customerId: dto.customerId ? new Types.ObjectId(dto.customerId) : null,
      customerInfo: dto.customerInfo,
      items: orderItems,
      pricing: { subtotal, discountAmount, shippingFee, total },
      payment: {
        method: 'cash',
        status: dto.paymentStatus === 'paid' ? 'paid' : dto.paymentStatus === 'partial' ? 'partial' : 'unpaid',
        paidAmount,
        debtAmount,
        paidAt: dto.paymentStatus === 'paid' ? new Date() : undefined,
      },
      status: orderStatus,
      statusHistory: [{ status: 'completed', note: 'Đơn bán sỉ', changedAt: new Date() }],
      staffId,
      note: dto.note,
    });

    for (const item of dto.items) {
      await this.productModel.findByIdAndUpdate(item.productId, {
        $inc: { 'inventory.totalStock': -item.quantity, 'inventory.availableStock': -item.quantity },
      });
    }

    // Gắn customerId cho các đơn cũ cùng SĐT chưa có customerId
    if (dto.customerId && dto.customerInfo?.phone) {
      await this.orderModel.updateMany(
        { 'customerInfo.phone': dto.customerInfo.phone, customerId: null },
        { $set: { customerId: new Types.ObjectId(dto.customerId) } },
      );
    }

    return { data: order, message: 'Tạo đơn bán sỉ thành công' };
  }

  async getWholesaleOrders(query: { page?: number; limit?: number; paymentStatus?: string }) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(50, Number(query.limit) || 20);
    const skip = (page - 1) * limit;
    const filter: any = { channel: 'wholesale' };
    if (query.paymentStatus) filter['payment.status'] = query.paymentStatus;
    const [items, total] = await Promise.all([
      this.orderModel.find(filter)
        .populate('customerId', 'email profile.fullName profile.phone')
        .sort({ createdAt: -1 }).skip(skip).limit(limit),
      this.orderModel.countDocuments(filter),
    ]);
    return { data: { items, total, page, limit, totalPages: Math.ceil(total / limit) } };
  }

  async getDailySummary() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const orders = await this.orderModel.find({ channel: 'pos', status: 'completed', createdAt: { $gte: today } });
    const totalRevenue = orders.reduce((s, o) => s + o.pricing.total, 0);
    return {
      data: {
        date: today.toISOString().split('T')[0],
        totalOrders: orders.length,
        totalRevenue,
        orders,
      },
    };
  }
}
