import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Order, OrderDocument } from '../orders/schemas/order.schema';
import { Product, ProductDocument } from '../products/schemas/product.schema';
import { User, UserDocument } from '../users/schemas/user.schema';

@Injectable()
export class DashboardService {
  constructor(
    @InjectModel(Order.name) private orderModel: Model<OrderDocument>,
    @InjectModel(Product.name) private productModel: Model<ProductDocument>,
    @InjectModel(User.name) private userModel: Model<UserDocument>,
  ) {}

  async getSummary() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(today.getDate() + 1);

    const [
      todayOrders,
      todayRevenue,
      totalProducts,
      totalCustomers,
      pendingOrders,
      lowStockCount,
      recentOrders,
    ] = await Promise.all([
      this.orderModel.countDocuments({ createdAt: { $gte: today, $lt: tomorrow } }),
      this.orderModel.aggregate([
        { $match: { createdAt: { $gte: today, $lt: tomorrow }, status: 'completed' } },
        { $group: { _id: null, total: { $sum: '$pricing.total' } } },
      ]),
      this.productModel.countDocuments({ isDeleted: false, status: 'active' }),
      this.userModel.countDocuments({ role: 'customer' }),
      this.orderModel.countDocuments({ status: 'pending' }),
      this.productModel.countDocuments({
        isDeleted: false,
        $expr: { $lte: ['$inventory.availableStock', '$inventory.lowStockAlert'] },
      }),
      this.orderModel
        .find()
        .sort({ createdAt: -1 })
        .limit(5)
        .populate('customerId', 'email profile.fullName'),
    ]);

    return {
      todayOrders,
      todayRevenue: todayRevenue[0]?.total || 0,
      totalProducts,
      totalCustomers,
      pendingOrders,
      lowStockCount,
      recentOrders,
    };
  }
}
