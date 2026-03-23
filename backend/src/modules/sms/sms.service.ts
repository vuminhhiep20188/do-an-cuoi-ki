import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';

@Injectable()
export class SmsService {
  private readonly logger = new Logger(SmsService.name);
  private readonly apiKey: string;
  private readonly secretKey: string;
  private readonly brandName: string;
  private readonly enabled: boolean;

  constructor(private readonly config: ConfigService) {
    this.apiKey = config.get<string>('SMS_API_KEY', '');
    this.secretKey = config.get<string>('SMS_SECRET_KEY', '');
    this.brandName = config.get<string>('SMS_BRAND_NAME', 'PerfumeShop');
    this.enabled = !!(this.apiKey && this.secretKey);

    if (this.enabled) {
      this.logger.log(`SMS configured (ESMS) — brand: ${this.brandName}`);
    } else {
      this.logger.warn('SMS_API_KEY/SMS_SECRET_KEY chưa cấu hình — SMS bị tắt');
    }
  }

  /** Chuẩn hoá số điện thoại VN về định dạng 84xxxxxxxxx */
  private normalizePhone(phone: string): string {
    const digits = phone.replace(/\D/g, '');
    if (digits.startsWith('84')) return digits;
    if (digits.startsWith('0')) return '84' + digits.slice(1);
    return '84' + digits;
  }

  async send(phone: string, content: string): Promise<void> {
    if (!this.enabled) {
      this.logger.debug(`[SMS SKIP] ${phone}: ${content}`);
      return;
    }

    const normalizedPhone = this.normalizePhone(phone);

    try {
      const res = await axios.get(
        'https://rest.esms.vn/MainService.svc/json/SendMultipleMessage_V4_get/',
        {
          params: {
            ApiKey: this.apiKey,
            SecretKey: this.secretKey,
            Phone: normalizedPhone,
            Content: content,
            SmsType: 4, // 4 = Brandname OTP/transaction
            Brandname: this.brandName,
            IsUnicode: 0,
          },
          timeout: 10000,
        },
      );

      const data = res.data;
      if (data?.CodeResult === '100') {
        this.logger.log(`SMS sent → ${normalizedPhone}`);
      } else {
        this.logger.warn(`SMS failed → ${normalizedPhone}: ${data?.ErrorMessage || JSON.stringify(data)}`);
      }
    } catch (err: any) {
      this.logger.error(`SMS error → ${normalizedPhone}: ${err.message}`);
    }
  }

  // ─── Template helpers ──────────────────────────────────────────────────────

  async sendOrderConfirm(phone: string, orderCode: string, total: number) {
    const content = `[PerfumeShop] Don hang ${orderCode} da dat thanh cong. Tong tien: ${this.formatVND(total)}. Cam on ban!`;
    await this.send(phone, content);
  }

  async sendOrderShipping(phone: string, orderCode: string) {
    const content = `[PerfumeShop] Don hang ${orderCode} dang duoc giao. Vui long chu y dien thoai de nhan hang!`;
    await this.send(phone, content);
  }

  async sendOrderDelivered(phone: string, orderCode: string) {
    const content = `[PerfumeShop] Don hang ${orderCode} da giao thanh cong. Cam on ban da tin tuong chung toi!`;
    await this.send(phone, content);
  }

  async sendOtp(phone: string, otp: string) {
    const content = `[PerfumeShop] Ma OTP cua ban la: ${otp}. Co hieu luc trong 5 phut. Khong chia se ma nay!`;
    await this.send(phone, content);
  }

  private formatVND(amount: number): string {
    return new Intl.NumberFormat('vi-VN').format(amount) + 'đ';
  }
}
