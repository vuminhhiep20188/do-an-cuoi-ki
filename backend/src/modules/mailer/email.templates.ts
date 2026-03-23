const BASE_STYLE = `
  font-family: 'Segoe UI', Arial, sans-serif;
  background: #f5f3ff;
  margin: 0; padding: 0;
`;

const CARD_STYLE = `
  max-width: 560px; margin: 32px auto; background: #fff;
  border-radius: 16px; overflow: hidden;
  box-shadow: 0 4px 24px rgba(124,58,237,0.10);
`;

const HEADER_STYLE = `
  background: linear-gradient(135deg,#7c3aed 0%,#a855f7 100%);
  padding: 32px 32px 24px; text-align: center; color: #fff;
`;

const BODY_STYLE = `padding: 32px;`;

const FOOTER_STYLE = `
  background: #f9f7ff; padding: 20px 32px;
  text-align: center; font-size: 12px; color: #9ca3af;
  border-top: 1px solid #ede9fe;
`;

const BTN_STYLE = `
  display: inline-block; background: #7c3aed; color: #fff !important;
  text-decoration: none; padding: 12px 32px; border-radius: 8px;
  font-weight: 600; font-size: 15px; margin: 8px 0;
`;

const TABLE_STYLE = `
  width: 100%; border-collapse: collapse; margin: 16px 0; font-size: 14px;
`;

function wrap(title: string, body: string): string {
  return `<!DOCTYPE html><html><head><meta charset="UTF-8"></head>
<body style="${BASE_STYLE}">
<div style="${CARD_STYLE}">
  <div style="${HEADER_STYLE}">
    <div style="font-size:36px;margin-bottom:8px">🌸</div>
    <h1 style="margin:0;font-size:22px;font-weight:700">${title}</h1>
  </div>
  <div style="${BODY_STYLE}">${body}</div>
  <div style="${FOOTER_STYLE}">
    © ${new Date().getFullYear()} Perfume Shop — Không trả lời email này.<br>
    <a href="#" style="color:#7c3aed;text-decoration:none">Huỷ đăng ký</a>
  </div>
</div>
</body></html>`;
}

// ─── Chào mừng đăng ký ───────────────────────────────────────────────────────
export function welcomeTemplate(name: string): string {
  const body = `
    <p style="font-size:16px;color:#374151">Xin chào <strong>${name}</strong>!</p>
    <p style="color:#6b7280;line-height:1.6">
      Cảm ơn bạn đã đăng ký tài khoản tại <strong>Perfume Shop</strong>.
      Chúng tôi rất vui được đồng hành cùng bạn trên hành trình khám phá thế giới nước hoa.
    </p>
    <div style="text-align:center;margin:24px 0">
      <a href="${process.env.FRONTEND_URL || 'http://localhost:5173'}/san-pham" style="${BTN_STYLE}">
        Khám phá sản phẩm →
      </a>
    </div>
    <p style="color:#9ca3af;font-size:13px">
      Nếu bạn không đăng ký tài khoản này, vui lòng bỏ qua email.
    </p>
  `;
  return wrap('Chào mừng bạn đến với Perfume Shop!', body);
}

// ─── Xác nhận đặt hàng ───────────────────────────────────────────────────────
export function orderConfirmTemplate(order: {
  orderCode: string;
  customerName: string;
  items: Array<{ productName: string; sku: string; quantity: number; subtotal: number }>;
  pricing: { subtotal: number; shippingFee: number; discountAmount: number; total: number };
  shippingAddress: { street: string; ward: string; district: string; province: string };
  paymentMethod: string;
}): string {
  const itemRows = order.items.map(
    (i) => `<tr>
      <td style="padding:8px 4px;border-bottom:1px solid #f3f4f6">${i.productName}<br>
        <span style="color:#9ca3af;font-size:12px">${i.sku}</span></td>
      <td style="padding:8px 4px;border-bottom:1px solid #f3f4f6;text-align:center">${i.quantity}</td>
      <td style="padding:8px 4px;border-bottom:1px solid #f3f4f6;text-align:right;font-weight:600">
        ${formatVND(i.subtotal)}
      </td>
    </tr>`,
  ).join('');

  const payLabels: Record<string, string> = {
    cod: 'Tiền mặt khi nhận hàng (COD)',
    bank_transfer: 'Chuyển khoản ngân hàng',
    vnpay: 'VNPay',
    cash: 'Tiền mặt',
  };

  const body = `
    <p style="color:#374151">Xin chào <strong>${order.customerName}</strong>,</p>
    <p style="color:#6b7280">Đơn hàng <strong style="color:#7c3aed">${order.orderCode}</strong> của bạn đã được đặt thành công!</p>

    <table style="${TABLE_STYLE}">
      <thead>
        <tr style="background:#f5f3ff">
          <th style="padding:10px 4px;text-align:left;font-size:13px;color:#7c3aed">Sản phẩm</th>
          <th style="padding:10px 4px;text-align:center;font-size:13px;color:#7c3aed">SL</th>
          <th style="padding:10px 4px;text-align:right;font-size:13px;color:#7c3aed">Thành tiền</th>
        </tr>
      </thead>
      <tbody>${itemRows}</tbody>
    </table>

    <table style="width:100%;font-size:14px">
      ${order.pricing.shippingFee > 0 ? `<tr><td style="color:#6b7280;padding:4px 0">Phí vận chuyển</td><td style="text-align:right;padding:4px 0">${formatVND(order.pricing.shippingFee)}</td></tr>` : ''}
      ${order.pricing.discountAmount > 0 ? `<tr><td style="color:#059669;padding:4px 0">Giảm giá</td><td style="text-align:right;color:#059669;padding:4px 0">-${formatVND(order.pricing.discountAmount)}</td></tr>` : ''}
      <tr style="border-top:2px solid #ede9fe">
        <td style="font-weight:700;font-size:16px;padding:8px 0">Tổng cộng</td>
        <td style="font-weight:700;font-size:16px;text-align:right;color:#7c3aed;padding:8px 0">${formatVND(order.pricing.total)}</td>
      </tr>
    </table>

    <div style="background:#f9f7ff;border-radius:8px;padding:16px;margin:16px 0;font-size:14px">
      <div><strong>Địa chỉ giao hàng:</strong></div>
      <div style="color:#6b7280;margin-top:4px">${order.shippingAddress.street}, ${order.shippingAddress.ward}, ${order.shippingAddress.district}, ${order.shippingAddress.province}</div>
      <div style="margin-top:8px"><strong>Thanh toán:</strong> <span style="color:#6b7280">${payLabels[order.paymentMethod] || order.paymentMethod}</span></div>
    </div>

    <div style="text-align:center;margin:24px 0">
      <a href="${process.env.FRONTEND_URL || 'http://localhost:5173'}/tai-khoan/don-hang" style="${BTN_STYLE}">
        Xem đơn hàng →
      </a>
    </div>
  `;
  return wrap(`Xác nhận đơn hàng ${order.orderCode}`, body);
}

// ─── Cập nhật trạng thái đơn ─────────────────────────────────────────────────
export function orderStatusTemplate(params: {
  customerName: string;
  orderCode: string;
  status: string;
  statusLabel: string;
  note?: string;
}): string {
  const statusColor: Record<string, string> = {
    confirmed: '#2563eb', packing: '#0891b2', shipping: '#7c3aed',
    completed: '#059669', cancelled: '#dc2626', returning: '#d97706',
  };

  const statusIcon: Record<string, string> = {
    confirmed: '✅', packing: '📦', shipping: '🚚',
    completed: '🎉', cancelled: '❌', returning: '🔄',
  };

  const color = statusColor[params.status] || '#7c3aed';
  const icon = statusIcon[params.status] || '📋';

  const body = `
    <p style="color:#374151">Xin chào <strong>${params.customerName}</strong>,</p>
    <div style="text-align:center;margin:24px 0">
      <div style="font-size:48px">${icon}</div>
      <div style="display:inline-block;background:${color};color:#fff;padding:8px 24px;border-radius:24px;font-weight:600;margin-top:12px">
        ${params.statusLabel}
      </div>
    </div>
    <p style="color:#6b7280;text-align:center">
      Đơn hàng <strong style="color:#7c3aed">${params.orderCode}</strong> của bạn đã được cập nhật trạng thái.
    </p>
    ${params.note ? `<p style="color:#6b7280;text-align:center;font-style:italic">${params.note}</p>` : ''}
    <div style="text-align:center;margin:24px 0">
      <a href="${process.env.FRONTEND_URL || 'http://localhost:5173'}/tai-khoan/don-hang" style="${BTN_STYLE}">
        Xem chi tiết đơn hàng →
      </a>
    </div>
  `;
  return wrap(`Đơn hàng ${params.orderCode} — ${params.statusLabel}`, body);
}

// ─── Đặt lại mật khẩu ────────────────────────────────────────────────────────
export function resetPasswordTemplate(params: {
  name: string;
  resetToken: string;
  email: string;
}): string {
  const resetUrl = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/dat-lai-mat-khau?token=${params.resetToken}&email=${encodeURIComponent(params.email)}`;

  const body = `
    <p style="color:#374151">Xin chào <strong>${params.name || 'bạn'}</strong>,</p>
    <p style="color:#6b7280;line-height:1.6">
      Chúng tôi nhận được yêu cầu đặt lại mật khẩu cho tài khoản gắn với email này.
      Link có hiệu lực trong <strong>15 phút</strong>.
    </p>
    <div style="text-align:center;margin:32px 0">
      <a href="${resetUrl}" style="${BTN_STYLE}">
        Đặt lại mật khẩu →
      </a>
    </div>
    <p style="color:#9ca3af;font-size:13px">
      Nếu bạn không yêu cầu đặt lại mật khẩu, hãy bỏ qua email này. Tài khoản của bạn vẫn an toàn.
    </p>
    <div style="background:#fef2f2;border-radius:8px;padding:12px 16px;margin-top:16px;font-size:13px;color:#dc2626">
      ⚠️ Không chia sẻ link này với bất kỳ ai.
    </div>
  `;
  return wrap('Đặt lại mật khẩu', body);
}

function formatVND(amount: number): string {
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount || 0);
}
