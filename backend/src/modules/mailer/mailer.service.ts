import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import {
  welcomeTemplate,
  orderConfirmTemplate,
  orderStatusTemplate,
  resetPasswordTemplate,
} from './email.templates';

@Injectable()
export class MailerService {
  private readonly logger = new Logger(MailerService.name);
  private transporter: nodemailer.Transporter | null = null;
  private fromAddress: string;

  constructor(private readonly config: ConfigService) {
    const user = config.get<string>('MAIL_USER');
    const pass = config.get<string>('MAIL_PASSWORD');

    if (user && pass) {
      this.transporter = nodemailer.createTransport({
        host: config.get<string>('MAIL_HOST', 'smtp.gmail.com'),
        port: config.get<number>('MAIL_PORT', 587),
        secure: false,
        auth: { user, pass },
      });
      this.fromAddress = `"Perfume Shop 🌸" <${user}>`;
      this.logger.log(`Mailer configured: ${user}`);
    } else {
      this.logger.warn('MAIL_USER/MAIL_PASSWORD chưa cấu hình — email bị tắt');
    }
  }

  private async send(to: string, subject: string, html: string): Promise<void> {
    if (!this.transporter) {
      this.logger.debug(`[MAIL SKIP] To: ${to} | Subject: ${subject}`);
      return;
    }
    try {
      await this.transporter.sendMail({ from: this.fromAddress, to, subject, html });
      this.logger.log(`Email sent → ${to} | ${subject}`);
    } catch (err: any) {
      this.logger.error(`Email error → ${to}: ${err.message}`);
    }
  }

  // ─── Public API ────────────────────────────────────────────────────────────

  async sendWelcome(to: string, name: string) {
    await this.send(to, '🌸 Chào mừng bạn đến với Perfume Shop!', welcomeTemplate(name));
  }

  async sendOrderConfirm(to: string, order: Parameters<typeof orderConfirmTemplate>[0]) {
    await this.send(
      to,
      `✅ Xác nhận đơn hàng ${order.orderCode}`,
      orderConfirmTemplate(order),
    );
  }

  async sendOrderStatus(to: string, params: Parameters<typeof orderStatusTemplate>[0]) {
    await this.send(
      to,
      `📦 Đơn hàng ${params.orderCode} — ${params.statusLabel}`,
      orderStatusTemplate(params),
    );
  }

  async sendResetPassword(to: string, params: Parameters<typeof resetPasswordTemplate>[0]) {
    await this.send(to, '🔐 Đặt lại mật khẩu Perfume Shop', resetPasswordTemplate(params));
  }
}
