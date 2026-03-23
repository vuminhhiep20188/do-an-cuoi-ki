import { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { Result, Button, Spin, Descriptions, Tag } from 'antd';
import api, { formatPrice } from '../../services/api';

// VNPay response codes
const VNPAY_MESSAGES: Record<string, string> = {
  '00': 'Giao dịch thành công',
  '07': 'Trừ tiền thành công. Giao dịch bị nghi ngờ (liên quan tới lừa đảo, giao dịch bất thường)',
  '09': 'Giao dịch không thành công do: Thẻ/Tài khoản chưa đăng ký dịch vụ Internet Banking',
  '10': 'Giao dịch không thành công do: Khách hàng xác thực thông tin thẻ sai quá 3 lần',
  '11': 'Giao dịch không thành công do: Đã hết hạn chờ thanh toán',
  '12': 'Giao dịch không thành công do: Thẻ/Tài khoản bị khóa',
  '13': 'Giao dịch không thành công do: Quý khách nhập sai mật khẩu OTP',
  '24': 'Giao dịch không thành công do: Khách hàng hủy giao dịch',
  '51': 'Giao dịch không thành công do: Tài khoản không đủ số dư',
  '65': 'Giao dịch không thành công do: Tài khoản vượt quá hạn mức giao dịch trong ngày',
  '75': 'Ngân hàng thanh toán đang bảo trì',
  '79': 'Giao dịch không thành công do: KH nhập sai mật khẩu thanh toán quá số lần quy định',
  '99': 'Lỗi không xác định',
};

export default function VNPayReturnPage() {
  const [searchParams] = useSearchParams();
  const [verifying, setVerifying] = useState(true);
  const [result, setResult] = useState<{ success: boolean; message: string; order?: any } | null>(null);

  const responseCode = searchParams.get('vnp_ResponseCode') || '';
  const txnRef = searchParams.get('vnp_TxnRef') || '';
  const amount = Number(searchParams.get('vnp_Amount') || 0) / 100;
  const transactionNo = searchParams.get('vnp_TransactionNo') || '';
  const bankCode = searchParams.get('vnp_BankCode') || '';
  const payDate = searchParams.get('vnp_PayDate') || '';
  const isSuccess = responseCode === '00';

  useEffect(() => {
    // Gửi toàn bộ query params lên backend để xác minh chữ ký & cập nhật đơn hàng
    const query = Object.fromEntries(searchParams.entries());
    api
      .get('/payments/vnpay/callback', { params: query })
      .then((res) => setResult(res.data))
      .catch(() => setResult({ success: isSuccess, message: VNPAY_MESSAGES[responseCode] || 'Lỗi xác minh' }))
      .finally(() => setVerifying(false));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (verifying) {
    return (
      <div className="flex flex-col items-center justify-center py-32 gap-4">
        <Spin size="large" />
        <p className="text-gray-500">Đang xác minh thanh toán...</p>
      </div>
    );
  }

  const formatPayDate = (raw: string) => {
    if (!raw || raw.length < 14) return raw;
    return `${raw.slice(6, 8)}/${raw.slice(4, 6)}/${raw.slice(0, 4)} ${raw.slice(8, 10)}:${raw.slice(10, 12)}:${raw.slice(12, 14)}`;
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-12">
      <Result
        status={isSuccess ? 'success' : 'error'}
        title={isSuccess ? 'Thanh toán thành công! 🎉' : 'Thanh toán thất bại'}
        subTitle={VNPAY_MESSAGES[responseCode] || result?.message}
        extra={
          isSuccess
            ? [
                <Link to="/tai-khoan/don-hang" key="orders">
                  <Button type="primary" style={{ backgroundColor: '#7c3aed', borderColor: '#7c3aed' }}>
                    Xem đơn hàng của tôi
                  </Button>
                </Link>,
                <Link to="/san-pham" key="shop">
                  <Button>Tiếp tục mua sắm</Button>
                </Link>,
              ]
            : [
                <Link to="/gio-hang" key="cart">
                  <Button type="primary" danger>Quay lại giỏ hàng</Button>
                </Link>,
                <Link to="/san-pham" key="shop">
                  <Button>Tiếp tục mua sắm</Button>
                </Link>,
              ]
        }
      />

      {/* Transaction details */}
      <div className="bg-white rounded-xl shadow-sm p-6 mt-2">
        <h3 className="font-semibold text-gray-700 mb-3">Chi tiết giao dịch</h3>
        <Descriptions column={1} size="small" bordered>
          <Descriptions.Item label="Mã đơn hàng">{txnRef}</Descriptions.Item>
          <Descriptions.Item label="Số tiền">{formatPrice(amount)}</Descriptions.Item>
          <Descriptions.Item label="Ngân hàng">{bankCode}</Descriptions.Item>
          {transactionNo && (
            <Descriptions.Item label="Mã giao dịch VNPay">{transactionNo}</Descriptions.Item>
          )}
          {payDate && (
            <Descriptions.Item label="Thời gian thanh toán">{formatPayDate(payDate)}</Descriptions.Item>
          )}
          <Descriptions.Item label="Trạng thái">
            <Tag color={isSuccess ? 'green' : 'red'}>
              {isSuccess ? 'Thành công' : 'Thất bại'} ({responseCode})
            </Tag>
          </Descriptions.Item>
        </Descriptions>
      </div>
    </div>
  );
}
