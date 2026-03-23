import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Order, OrderDocument } from '../orders/schemas/order.schema';
import { Product, ProductDocument } from '../products/schemas/product.schema';

@Injectable()
export class ReportsService {
  constructor(
    @InjectModel(Order.name) private orderModel: Model<OrderDocument>,
    @InjectModel(Product.name) private productModel: Model<ProductDocument>,
  ) {}

  private buildDateFilter(from?: string, to?: string) {
    const dateFilter: any = {};
    if (from) dateFilter.$gte = new Date(from);
    if (to) dateFilter.$lte = new Date(to);
    return Object.keys(dateFilter).length ? dateFilter : null;
  }

  async getRevenueReport(query: { from?: string; to?: string; channel?: string; groupBy?: string }) {
    const matchStage: any = { status: 'completed' };
    const dateFilter = this.buildDateFilter(query.from, query.to);
    if (dateFilter) matchStage.createdAt = dateFilter;
    if (query.channel) matchStage.channel = query.channel;

    const groupFormat = query.groupBy === 'month' ? '%Y-%m' : query.groupBy === 'quarter' ? '%Y-Q%q' : '%Y-%m-%d';

    const data = await this.orderModel.aggregate([
      { $match: matchStage },
      {
        $group: {
          _id: { $dateToString: { format: groupFormat, date: '$createdAt' } },
          revenue: { $sum: '$pricing.total' },
          orders: { $sum: 1 },
          avgOrderValue: { $avg: '$pricing.total' },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    const totalRevenue = data.reduce((s, d) => s + d.revenue, 0);
    const totalOrders = data.reduce((s, d) => s + d.orders, 0);
    return {
      data: {
        items: data,
        totalRevenue,
        totalOrders,
        avgOrderValue: totalOrders ? Math.round(totalRevenue / totalOrders) : 0,
      },
    };
  }

  async getInventoryReport() {
    const products = await this.productModel.find({ isDeleted: false })
      .select('name sku brand inventory pricing.retailPrice status');
    const totalProducts = products.length;
    const totalStockValue = products.reduce((s, p) => s + p.inventory.totalStock * (p.pricing?.retailPrice || 0), 0);
    const lowStockProducts = products.filter(p => p.inventory.availableStock <= p.inventory.lowStockAlert && p.inventory.availableStock > 0);
    const outOfStockProducts = products.filter(p => p.inventory.availableStock === 0);
    return {
      data: {
        products,
        totalProducts,
        totalStockValue,
        lowStockCount: lowStockProducts.length,
        outOfStockCount: outOfStockProducts.length,
        lowStockProducts,
        outOfStockProducts,
      },
    };
  }

  async getProfitReport(query: { from?: string; to?: string }) {
    const matchStage: any = { status: 'completed' };
    const dateFilter = this.buildDateFilter(query.from, query.to);
    if (dateFilter) matchStage.createdAt = dateFilter;

    const [revenueResult] = await this.orderModel.aggregate([
      { $match: matchStage },
      { $group: { _id: null, revenue: { $sum: '$pricing.total' }, orders: { $sum: 1 } } },
    ]);
    const revenue = revenueResult?.revenue || 0;
    const orders = revenueResult?.orders || 0;
    // Ước tính lợi nhuận (cần tích hợp chi phí thực tế sau)
    return {
      data: {
        revenue,
        orders,
        estimatedCOGS: Math.round(revenue * 0.55),
        estimatedGrossProfit: Math.round(revenue * 0.45),
        note: 'Lợi nhuận ước tính (COGS 55%). Tích hợp module Costs để có số liệu chính xác.',
      },
    };
  }

  async getOrdersReport(query: { from?: string; to?: string; channel?: string }) {
    const matchStage: any = {};
    const dateFilter = this.buildDateFilter(query.from, query.to);
    if (dateFilter) matchStage.createdAt = dateFilter;
    if (query.channel) matchStage.channel = query.channel;

    const [byStatus, byChannel] = await Promise.all([
      this.orderModel.aggregate([
        { $match: matchStage },
        { $group: { _id: '$status', count: { $sum: 1 }, revenue: { $sum: '$pricing.total' } } },
        { $sort: { count: -1 } },
      ]),
      this.orderModel.aggregate([
        { $match: { ...matchStage, status: 'completed' } },
        { $group: { _id: '$channel', count: { $sum: 1 }, revenue: { $sum: '$pricing.total' } } },
        { $sort: { revenue: -1 } },
      ]),
    ]);
    return { data: { byStatus, byChannel } };
  }

  async getChannelsReport(query: { from?: string; to?: string }) {
    const matchStage: any = { status: 'completed' };
    const dateFilter = this.buildDateFilter(query.from, query.to);
    if (dateFilter) matchStage.createdAt = dateFilter;

    const data = await this.orderModel.aggregate([
      { $match: matchStage },
      { $group: { _id: '$channel', orders: { $sum: 1 }, revenue: { $sum: '$pricing.total' }, avgOrder: { $avg: '$pricing.total' } } },
      { $sort: { revenue: -1 } },
    ]);
    return { data };
  }
}
