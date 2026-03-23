import { Injectable, NotFoundException, Optional } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Order, OrderDocument } from '../orders/schemas/order.schema';
import { NotificationsService } from '../notifications/notifications.service';
import * as crypto from 'crypto';

@Injectable()
export class PaymentsService {
  constructor(
    @InjectModel(Order.name) private orderModel: Model<OrderDocument>,
    @Optional() private readonly notificationsService: NotificationsService,
  ) {}

  async createVnpayUrl(orderId: string, returnUrl: string, ipAddr?: string) {
    const order = await this.orderModel.findById(orderId);
    if (!order) throw new NotFoundException('Không tìm thấy đơn hàng');

    const vnpUrl = process.env.VNPAY_URL || 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html';
    const tmnCode = process.env.VNPAY_TMN_CODE || 'DEMO';
    const hashSecret = process.env.VNPAY_HASH_SECRET || 'secret';
    const amount = Math.round(order.pricing.total) * 100;
    const txnRef = order.orderCode;

    // Format: YYYYMMDDHHmmss
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const createDate = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;

    const params: Record<string, string> = {
      vnp_Version: '2.1.0',
      vnp_Command: 'pay',
      vnp_TmnCode: tmnCode,
      vnp_Amount: String(amount),
      vnp_CurrCode: 'VND',
      vnp_TxnRef: txnRef,
      vnp_OrderInfo: `Thanh toan don hang ${txnRef}`,
      vnp_OrderType: 'other',
      vnp_Locale: 'vn',
      vnp_ReturnUrl: returnUrl || process.env.VNPAY_RETURN_URL || '',
      vnp_IpAddr: ipAddr || '127.0.0.1',
      vnp_CreateDate: createDate,
    };

    const sortedParams = new URLSearchParams(Object.entries(params).sort());
    const signData = sortedParams.toString();
    const hmac = crypto.createHmac('sha512', hashSecret);
    const signed = hmac.update(Buffer.from(signData, 'utf-8')).digest('hex');
    sortedParams.append('vnp_SecureHash', signed);

    return { paymentUrl: `${vnpUrl}?${sortedParams}` };
  }

  async handleVnpayCallback(query: any) {
    const secureHash = query.vnp_SecureHash;
    const params = { ...query };
    delete params.vnp_SecureHash;
    delete params.vnp_SecureHashType;

    const sortedParams = new URLSearchParams(Object.entries(params).sort() as string[][]);
    const signData = sortedParams.toString();
    const hmac = crypto.createHmac('sha512', process.env.VNPAY_HASH_SECRET || 'secret');
    const signed = hmac.update(Buffer.from(signData, 'utf-8')).digest('hex');

    if (signed !== secureHash) {
      return { success: false, message: 'Chữ ký không hợp lệ' };
    }

    if (query.vnp_ResponseCode === '00') {
      const order = await this.orderModel.findOneAndUpdate(
        { orderCode: query.vnp_TxnRef },
        {
          'payment.status': 'paid',
          'payment.transactionId': query.vnp_TransactionNo,
          'payment.bankCode': query.vnp_BankCode,
          'payment.paidAt': new Date(),
          status: 'confirmed',
          $push: {
            statusHistory: {
              status: 'confirmed',
              note: `Thanh toán VNPay thành công. Mã GD: ${query.vnp_TransactionNo}`,
              changedAt: new Date(),
            },
          },
        },
        { new: true },
      );

      if (order) {
        this.notificationsService?.notifyOrderStatus({
          ...order.toObject(),
          _id: order._id.toString(),
          customerInfo: order.customerInfo,
        }).catch(() => {});
      }

      return { success: true, order };
    }

    return { success: false, message: 'Thanh toán thất bại', responseCode: query.vnp_ResponseCode };
  }

  /** IPN — server-to-server callback VNPay gọi trực tiếp (không qua trình duyệt) */
  async handleVnpayIpn(query: any) {
    const secureHash = query.vnp_SecureHash;
    const params = { ...query };
    delete params.vnp_SecureHash;
    delete params.vnp_SecureHashType;

    const sortedParams = new URLSearchParams(Object.entries(params).sort() as string[][]);
    const signData = sortedParams.toString();
    const hmac = crypto.createHmac('sha512', process.env.VNPAY_HASH_SECRET || 'secret');
    const signed = hmac.update(Buffer.from(signData, 'utf-8')).digest('hex');

    // VNPay expects JSON response: { RspCode, Message }
    if (signed !== secureHash) {
      return { RspCode: '97', Message: 'Invalid signature' };
    }

    const order = await this.orderModel.findOne({ orderCode: query.vnp_TxnRef });
    if (!order) {
      return { RspCode: '01', Message: 'Order not found' };
    }

    // Kiểm tra số tiền khớp
    const vnpAmount = Number(query.vnp_Amount);
    const orderAmount = Math.round(order.pricing.total) * 100;
    if (vnpAmount !== orderAmount) {
      return { RspCode: '04', Message: 'Invalid amount' };
    }

    // Tránh xử lý 2 lần
    if (order.payment.status === 'paid') {
      return { RspCode: '02', Message: 'Order already confirmed' };
    }

    if (query.vnp_ResponseCode === '00' && query.vnp_TransactionStatus === '00') {
      order.payment.status = 'paid';
      order.payment.transactionId = query.vnp_TransactionNo;
      (order.payment as any).bankCode = query.vnp_BankCode;
      order.payment.paidAt = new Date();
      order.status = 'confirmed';
      order.statusHistory.push({
        status: 'confirmed',
        note: `Thanh toán VNPay thành công (IPN). Mã GD: ${query.vnp_TransactionNo}`,
        changedAt: new Date(),
      } as any);
      await order.save();

      this.notificationsService?.notifyOrderStatus({
        ...order.toObject(),
        _id: order._id.toString(),
        customerInfo: order.customerInfo,
      }).catch(() => {});

      return { RspCode: '00', Message: 'Confirm success' };
    }

    return { RspCode: '00', Message: 'Confirm success' };
  }

  async confirmBankTransfer(orderId: string, transactionId: string, staffId?: string) {
    const order = await this.orderModel.findById(orderId);
    if (!order) throw new NotFoundException('Không tìm thấy đơn hàng');

    order.payment.status = 'paid';
    order.payment.transactionId = transactionId;
    order.payment.paidAt = new Date();
    order.status = 'confirmed';
    order.statusHistory.push({
      status: 'confirmed',
      note: `Xác nhận chuyển khoản thủ công. Mã GD: ${transactionId}`,
      changedBy: staffId as any,
      changedAt: new Date(),
    } as any);
    await order.save();

    this.notificationsService?.notifyOrderStatus({
      ...order.toObject(),
      _id: order._id.toString(),
      customerInfo: order.customerInfo,
    }).catch(() => {});

    return order;
  }
}
