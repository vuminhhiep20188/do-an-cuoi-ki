import { Injectable, NotFoundException, ForbiddenException, Optional } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Notification, NotificationDocument } from './schemas/notification.schema';
import { getPaginationOptions, getPaginationMeta } from '../../common/utils/pagination';
import { NotificationsGateway } from './notifications.gateway';
import { MailerService } from '../mailer/mailer.service';
import { SmsService } from '../sms/sms.service';

@Injectable()
export class NotificationsService {
  constructor(
    @InjectModel(Notification.name) private notificationModel: Model<NotificationDocument>,
    @Optional() private readonly gateway: NotificationsGateway,
    @Optional() private readonly mailerService: MailerService,
    @Optional() private readonly smsService: SmsService,
  ) {}

  async getMyNotifications(userId: string, query: any) {
    const { page, limit, skip } = getPaginationOptions(query);
    const filter: any = { targetType: 'user', targetId: userId };
    if (query.isRead !== undefined) filter.isRead = query.isRead === 'true';
    const [items, total] = await Promise.all([
      this.notificationModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
      this.notificationModel.countDocuments(filter),
    ]);
    return { data: { items, ...getPaginationMeta(total, page, limit) } };
  }

  async getUnreadCount(userId: string) {
    const count = await this.notificationModel.countDocuments({
      targetType: 'user',
      targetId: userId,
      isRead: false,
    });
    return { data: { count } };
  }

  async markAsRead(id: string, userId: string) {
    const notif = await this.notificationModel.findById(id);
    if (!notif) throw new NotFoundException('Không tìm thấy thông báo');
    if (notif.targetId?.toString() !== userId) throw new ForbiddenException('Không có quyền');
    notif.isRead = true;
    await notif.save();
    return { data: notif, message: 'Đã đánh dấu đã đọc' };
  }

  async markAllAsRead(userId: string) {
    await this.notificationModel.updateMany(
      { targetType: 'user', targetId: userId, isRead: false },
      { isRead: true },
    );
    return { message: 'Đã đánh dấu tất cả đã đọc' };
  }

  async deleteNotification(id: string, userId: string) {
    const notif = await this.notificationModel.findById(id);
    if (!notif) throw new NotFoundException('Không tìm thấy thông báo');
    if (notif.targetId?.toString() !== userId) throw new ForbiddenException('Không có quyền');
    await notif.deleteOne();
    return { message: 'Đã xóa thông báo' };
  }

  async getAll(query: any) {
    const { page, limit, skip, sort } = getPaginationOptions(query);
    const [items, total] = await Promise.all([
      this.notificationModel.find().sort(sort as any).skip(skip).limit(limit),
      this.notificationModel.countDocuments(),
    ]);
    return { data: { items, ...getPaginationMeta(total, page, limit) } };
  }

  async createNotification(dto: {
    targetType: 'user' | 'role' | 'broadcast';
    targetId?: string;
    targetRole?: string;
    type: string;
    title: string;
    body: string;
    data?: any;
    channels?: string[];
  }) {
    const notif = await this.notificationModel.create({
      targetType: dto.targetType,
      targetId: dto.targetId,
      targetRole: dto.targetRole,
      type: dto.type,
      title: dto.title,
      body: dto.body,
      data: dto.data,
      channels: dto.channels || ['inapp'],
    });

    // Gửi WebSocket realtime
    if (this.gateway) {
      const payload = notif.toObject();
      if (dto.targetType === 'user' && dto.targetId) {
        this.gateway.emitToUser(dto.targetId, payload);
      } else if (dto.targetType === 'role' && dto.targetRole) {
        this.gateway.emitToRole(dto.targetRole, payload);
      } else if (dto.targetType === 'broadcast') {
        this.gateway.emitBroadcast(payload);
      }
    }

    return notif;
  }

  // ─── Shortcut helpers ─────────────────────────────────────────────────────

  /** Thông báo đơn hàng mới → gửi đến admin + manager + staff_sales */
  async notifyNewOrder(order: { orderCode: string; _id: string; customerInfo?: any }) {
    const body = `Đơn ${order.orderCode} — ${order.customerInfo?.name || 'Khách vãng lai'}`;
    await Promise.all([
      this.createNotification({ targetType: 'role', targetRole: 'admin', type: 'new_order', title: 'Đơn hàng mới', body, data: { orderId: order._id, orderCode: order.orderCode } }),
      this.createNotification({ targetType: 'role', targetRole: 'manager', type: 'new_order', title: 'Đơn hàng mới', body, data: { orderId: order._id, orderCode: order.orderCode } }),
      this.createNotification({ targetType: 'role', targetRole: 'staff_sales', type: 'new_order', title: 'Đơn hàng mới', body, data: { orderId: order._id, orderCode: order.orderCode } }),
    ]);
  }

  /** Thông báo thay đổi trạng thái đơn → gửi đến customer (in-app + email + SMS) */
  async notifyOrderStatus(order: {
    orderCode: string; _id: string; status: string;
    customerId?: any; customerInfo?: any;
  }) {
    if (!order.customerId) return;
    const statusLabels: Record<string, string> = {
      confirmed: 'Đã xác nhận',
      packing: 'Đang đóng gói',
      shipping: 'Đang giao hàng',
      completed: 'Giao thành công',
      cancelled: 'Đã hủy',
      returning: 'Đang xử lý hoàn hàng',
    };
    const label = statusLabels[order.status] || order.status;

    // In-app
    await this.createNotification({
      targetType: 'user',
      targetId: order.customerId.toString(),
      type: 'order_status',
      title: `Đơn hàng ${label.toLowerCase()}`,
      body: `Đơn ${order.orderCode} — ${label}`,
      data: { orderId: order._id, orderCode: order.orderCode, status: order.status },
    });

    // Email — chỉ gửi cho các trạng thái quan trọng
    const emailStatuses = ['confirmed', 'shipping', 'completed', 'cancelled'];
    if (emailStatuses.includes(order.status) && order.customerInfo?.email) {
      this.mailerService?.sendOrderStatus(order.customerInfo.email, {
        customerName: order.customerInfo.name || 'Quý khách',
        orderCode: order.orderCode,
        status: order.status,
        statusLabel: label,
      }).catch(() => {});
    }

    // SMS — chỉ gửi khi đang giao và giao thành công
    const smsStatuses: Record<string, (phone: string) => Promise<void>> = {
      shipping: (phone) => this.smsService!.sendOrderShipping(phone, order.orderCode),
      completed: (phone) => this.smsService!.sendOrderDelivered(phone, order.orderCode),
    };
    if (this.smsService && smsStatuses[order.status] && order.customerInfo?.phone) {
      smsStatuses[order.status](order.customerInfo.phone).catch(() => {});
    }
  }

  /** Thông báo trả hàng mới → gửi đến admin + manager */
  async notifyReturnRequest(ret: { returnCode: string; _id: string }) {
    await Promise.all([
      this.createNotification({ targetType: 'role', targetRole: 'admin', type: 'return_request', title: 'Yêu cầu trả hàng mới', body: `Phiếu ${ret.returnCode} cần xử lý`, data: { returnId: ret._id, returnCode: ret.returnCode } }),
      this.createNotification({ targetType: 'role', targetRole: 'manager', type: 'return_request', title: 'Yêu cầu trả hàng mới', body: `Phiếu ${ret.returnCode} cần xử lý`, data: { returnId: ret._id, returnCode: ret.returnCode } }),
    ]);
  }

  /** Thông báo tồn kho thấp → gửi đến staff_warehouse + manager */
  async notifyLowStock(product: { name: string; _id: string; availableStock: number }) {
    const body = `${product.name} còn ${product.availableStock} sản phẩm`;
    await Promise.all([
      this.createNotification({ targetType: 'role', targetRole: 'staff_warehouse', type: 'low_stock', title: 'Cảnh báo tồn kho thấp', body, data: { productId: product._id, productName: product.name, availableStock: product.availableStock } }),
      this.createNotification({ targetType: 'role', targetRole: 'manager', type: 'low_stock', title: 'Cảnh báo tồn kho thấp', body, data: { productId: product._id, productName: product.name, availableStock: product.availableStock } }),
    ]);
  }
}
