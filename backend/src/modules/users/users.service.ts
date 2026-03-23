import {
  Injectable,
  NotFoundException,
  ConflictException,
  UnauthorizedException,
  BadRequestException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import * as bcrypt from 'bcrypt';
import { User, UserDocument } from './schemas/user.schema';
import { Order, OrderDocument } from '../orders/schemas/order.schema';
import { getPaginationOptions, getPaginationMeta } from '../../common/utils/pagination';

@Injectable()
export class UsersService {
  constructor(
    @InjectModel(User.name) private userModel: Model<UserDocument>,
    @InjectModel(Order.name) private orderModel: Model<OrderDocument>,
  ) {}

  async findAll(query: any) {
    const { page, limit, skip, sort } = getPaginationOptions(query);
    const filter: any = {};
    if (query.role) filter.role = query.role;
    if (query.keyword) {
      filter.$or = [
        { email: { $regex: query.keyword, $options: 'i' } },
        { 'profile.fullName': { $regex: query.keyword, $options: 'i' } },
        { phone: { $regex: query.keyword, $options: 'i' } },
      ];
    }

    const [items, total] = await Promise.all([
      this.userModel.find(filter).select('-passwordHash').sort(sort as any).skip(skip).limit(limit),
      this.userModel.countDocuments(filter),
    ]);

    // Gắn thêm thông tin công nợ nếu đang lọc role=customer
    let enriched: any[] = items.map((u) => u.toObject());
    if (query.role === 'customer' && enriched.length > 0) {
      const customerIds = enriched.map((u) => u._id);
      const debtAggr = await this.orderModel.aggregate([
        { $match: { customerId: { $in: customerIds }, 'payment.status': { $in: ['partial', 'unpaid'] } } },
        { $group: { _id: '$customerId', totalDebt: { $sum: '$payment.debtAmount' } } },
      ]);
      const debtMap = Object.fromEntries(debtAggr.map((d) => [d._id.toString(), d.totalDebt]));
      enriched = enriched.map((u) => ({ ...u, _debtAmount: debtMap[u._id.toString()] || 0 }));
    }

    return { data: { items: enriched, ...getPaginationMeta(total, page, limit) } };
  }

  async findById(id: string) {
    const user = await this.userModel.findById(id).select('-passwordHash');
    if (!user) throw new NotFoundException('Khong tim thay nguoi dung');
    return { data: user };
  }

  async updateStatus(id: string, isActive: boolean) {
    const user = await this.userModel.findByIdAndUpdate(id, { isActive }, { new: true }).select('-passwordHash');
    if (!user) throw new NotFoundException('Khong tim thay nguoi dung');
    return { data: user, message: 'Cap nhat thanh cong' };
  }

  async updateRole(id: string, role: string) {
    const user = await this.userModel.findByIdAndUpdate(id, { role }, { new: true }).select('-passwordHash');
    if (!user) throw new NotFoundException('Không tìm thấy người dùng');
    return user;
  }

  async createStaff(dto: { email: string; password: string; fullName: string; phone?: string; role: string }) {
    const existing = await this.userModel.findOne({ email: dto.email.toLowerCase() });
    if (existing) throw new ConflictException('Email đã tồn tại');

    const passwordHash = await bcrypt.hash(dto.password, 12);
    const user = await this.userModel.create({
      email: dto.email.toLowerCase(),
      passwordHash,
      phone: dto.phone || undefined,
      role: dto.role,
      profile: { fullName: dto.fullName },
      isActive: true,
    });
    const { passwordHash: _, ...result } = user.toObject();
    return result;
  }

  async getStats() {
    const [total, customers, staff] = await Promise.all([
      this.userModel.countDocuments(),
      this.userModel.countDocuments({ role: 'customer' }),
      this.userModel.countDocuments({ role: { $ne: 'customer' } }),
    ]);
    return { data: { total, customers, staff } };
  }

  // ─── Me endpoints ───────────────────────────────────────────────────────────

  async getMyProfile(userId: string) {
    const user = await this.userModel.findById(userId).select('-passwordHash');
    if (!user) throw new NotFoundException('Khong tim thay nguoi dung');
    return { data: user };
  }

  async updateMyProfile(userId: string, dto: { fullName?: string; phone?: string; dateOfBirth?: string; gender?: string; avatar?: string }) {
    const updateFields: any = {};
    if (dto.fullName !== undefined) updateFields['profile.fullName'] = dto.fullName;
    if (dto.dateOfBirth !== undefined) updateFields['profile.dateOfBirth'] = new Date(dto.dateOfBirth);
    if (dto.gender !== undefined) updateFields['profile.gender'] = dto.gender;
    if (dto.avatar !== undefined) updateFields['profile.avatar'] = dto.avatar;

    if (dto.phone !== undefined) {
      const existing = await this.userModel.findOne({ phone: dto.phone, _id: { $ne: userId } });
      if (existing) throw new ConflictException('So dien thoai da duoc su dung');
      updateFields['phone'] = dto.phone;
    }

    const user = await this.userModel
      .findByIdAndUpdate(userId, { $set: updateFields }, { new: true })
      .select('-passwordHash');
    if (!user) throw new NotFoundException('Khong tim thay nguoi dung');
    return { data: user, message: 'Cap nhat thong tin thanh cong' };
  }

  async changePassword(userId: string, dto: { currentPassword: string; newPassword: string }) {
    const user = await this.userModel.findById(userId);
    if (!user) throw new NotFoundException('Khong tim thay nguoi dung');

    const isMatch = await bcrypt.compare(dto.currentPassword, user.passwordHash);
    if (!isMatch) throw new UnauthorizedException('Mat khau hien tai khong dung');

    user.passwordHash = await bcrypt.hash(dto.newPassword, 12);
    await user.save();
    return { message: 'Doi mat khau thanh cong' };
  }

  // ─── Address endpoints ───────────────────────────────────────────────────────

  async getMyAddresses(userId: string) {
    const user = await this.userModel.findById(userId).select('address');
    if (!user) throw new NotFoundException('Khong tim thay nguoi dung');
    return { data: user.address };
  }

  async addAddress(userId: string, dto: { label: string; province: string; district: string; ward: string; street: string; isDefault?: boolean }) {
    const user = await this.userModel.findById(userId);
    if (!user) throw new NotFoundException('Khong tim thay nguoi dung');

    if (dto.isDefault) {
      user.address.forEach((a: any) => (a.isDefault = false));
    }

    user.address.push({
      label: dto.label,
      province: dto.province,
      district: dto.district,
      ward: dto.ward,
      street: dto.street,
      isDefault: dto.isDefault ?? user.address.length === 0,
    });

    await user.save();
    return { data: user.address, message: 'Them dia chi thanh cong' };
  }

  async updateAddress(userId: string, addressId: string, dto: { label?: string; province?: string; district?: string; ward?: string; street?: string; isDefault?: boolean }) {
    const user = await this.userModel.findById(userId);
    if (!user) throw new NotFoundException('Khong tim thay nguoi dung');

    const addr = user.address.find((a: any) => a._id.toString() === addressId);
    if (!addr) throw new NotFoundException('Khong tim thay dia chi');

    if (dto.isDefault) {
      user.address.forEach((a: any) => (a.isDefault = false));
    }

    Object.assign(addr, dto);
    await user.save();
    return { data: user.address, message: 'Cap nhat dia chi thanh cong' };
  }

  // ─── Admin customer management ──────────────────────────────────────────────

  async adminUpdateCustomer(id: string, dto: {
    fullName?: string;
    phone?: string;
    gender?: string;
    dateOfBirth?: string;
    adminNote?: string;
  }) {
    const update: any = {};
    if (dto.fullName !== undefined) update['profile.fullName'] = dto.fullName;
    if (dto.phone !== undefined) update.phone = dto.phone || undefined;
    if (dto.gender !== undefined) update['profile.gender'] = dto.gender;
    if (dto.dateOfBirth !== undefined) update['profile.dateOfBirth'] = dto.dateOfBirth;
    if (dto.adminNote !== undefined) update.adminNote = dto.adminNote;
    const user = await this.userModel
      .findByIdAndUpdate(id, { $set: update }, { new: true })
      .select('-passwordHash');
    if (!user) throw new NotFoundException('Không tìm thấy khách hàng');
    return { data: user, message: 'Cập nhật thành công' };
  }

  async adminAddAddress(id: string, dto: {
    label?: string; province: string; district: string; ward: string; street: string; isDefault?: boolean;
  }) {
    const user = await this.userModel.findById(id);
    if (!user) throw new NotFoundException('Không tìm thấy khách hàng');
    if (dto.isDefault) {
      user.address.forEach((a: any) => { a.isDefault = false; });
    }
    if (user.address.length === 0) dto.isDefault = true;
    user.address.push(dto as any);
    await user.save();
    return { data: user.address, message: 'Thêm địa chỉ thành công' };
  }

  async adminUpdateAddress(id: string, addressId: string, dto: {
    label?: string; province?: string; district?: string; ward?: string; street?: string; isDefault?: boolean;
  }) {
    const user = await this.userModel.findById(id);
    if (!user) throw new NotFoundException('Không tìm thấy khách hàng');
    const addr = user.address.find((a: any) => a._id.toString() === addressId) as any;
    if (!addr) throw new NotFoundException('Không tìm thấy địa chỉ');
    if (dto.isDefault) {
      user.address.forEach((a: any) => { a.isDefault = false; });
    }
    Object.assign(addr, dto);
    await user.save();
    return { data: user.address, message: 'Cập nhật địa chỉ thành công' };
  }

  async adminDeleteAddress(id: string, addressId: string) {
    const user = await this.userModel.findById(id);
    if (!user) throw new NotFoundException('Không tìm thấy khách hàng');
    const idx = user.address.findIndex((a: any) => a._id.toString() === addressId);
    if (idx === -1) throw new NotFoundException('Không tìm thấy địa chỉ');
    const wasDefault = (user.address[idx] as any).isDefault;
    user.address.splice(idx, 1);
    if (wasDefault && user.address.length > 0) (user.address[0] as any).isDefault = true;
    await user.save();
    return { data: user.address, message: 'Xóa địa chỉ thành công' };
  }

  async getCustomerOrders(id: string, query: { page?: number; limit?: number }) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(50, Number(query.limit) || 10);
    const skip = (page - 1) * limit;
    const oid = new Types.ObjectId(id);

    // Tìm kiếm đơn theo customerId HOẶC customerInfo.phone/name (cho đơn cũ chưa có customerId)
    const user = await this.userModel.findById(id).select('phone profile').lean();
    const matchConditions: any[] = [{ customerId: oid }];
    if (user?.phone) matchConditions.push({ 'customerInfo.phone': user.phone, customerId: null });
    const fullName = (user as any)?.profile?.fullName;
    if (fullName) matchConditions.push({ 'customerInfo.name': fullName, customerId: null });
    const baseFilter = matchConditions.length > 1 ? { $or: matchConditions } : { customerId: oid };

    const [items, total, aggr] = await Promise.all([
      this.orderModel.find(baseFilter)
        .sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      this.orderModel.countDocuments(baseFilter),
      this.orderModel.aggregate([
        { $match: baseFilter },
        {
          $group: {
            _id: null,
            totalSpent:   { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, '$pricing.total', 0] } },
            totalDebt:    { $sum: { $ifNull: ['$payment.debtAmount', 0] } },
            totalOrders:  { $sum: 1 },
            completedOrders: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } },
            cancelledOrders: { $sum: { $cond: [{ $eq: ['$status', 'cancelled'] }, 1, 0] } },
          },
        },
      ]),
    ]);
    const s = aggr[0] || {};
    return {
      data: {
        items,
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
        totalSpent:      s.totalSpent      || 0,
        totalDebt:       s.totalDebt       || 0,
        completedOrders: s.completedOrders || 0,
        cancelledOrders: s.cancelledOrders || 0,
      },
    };
  }

  async getCustomerDebt(id: string) {
    const oid = new Types.ObjectId(id);
    const user = await this.userModel.findById(id).select('phone profile').lean();
    const matchConditions: any[] = [{ customerId: oid }];
    if (user?.phone) matchConditions.push({ 'customerInfo.phone': user.phone, customerId: null });
    const fullName = (user as any)?.profile?.fullName;
    if (fullName) matchConditions.push({ 'customerInfo.name': fullName, customerId: null });
    const baseFilter: any = {
      $and: [
        matchConditions.length > 1 ? { $or: matchConditions } : { customerId: oid },
        { 'payment.status': { $in: ['partial', 'unpaid'] } },
      ],
    };
    const debtOrders = await this.orderModel.find(baseFilter).sort({ createdAt: -1 }).lean();

    const totalDebt = debtOrders.reduce((s, o: any) => s + (o.payment?.debtAmount || 0), 0);
    const totalPaid = debtOrders.reduce((s, o: any) => s + (o.payment?.paidAmount || 0), 0);

    return {
      data: {
        orders: debtOrders,
        totalDebt,
        totalPaid,
        count: debtOrders.length,
      },
    };
  }

  async deleteAddress(userId: string, addressId: string) {
    const user = await this.userModel.findById(userId);
    if (!user) throw new NotFoundException('Khong tim thay nguoi dung');

    const idx = user.address.findIndex((a: any) => a._id.toString() === addressId);
    if (idx === -1) throw new NotFoundException('Khong tim thay dia chi');

    const wasDefault = (user.address[idx] as any).isDefault;
    user.address.splice(idx, 1);

    if (wasDefault && user.address.length > 0) {
      (user.address[0] as any).isDefault = true;
    }

    await user.save();
    return { data: user.address, message: 'Xoa dia chi thanh cong' };
  }
}
