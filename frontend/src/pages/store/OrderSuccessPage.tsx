import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Button, Result, Spin, Tag, Alert, Divider } from 'antd';
import { CopyOutlined, CheckCircleOutlined } from '@ant-design/icons';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import api, { formatPrice } from '../../services/api';
import toast from 'react-hot-toast';

const STATUS_COLORS: Record<string, string> = {
  pending: 'orange', confirmed: 'blue', packing: 'cyan',
  shipping: 'purple', completed: 'green', cancelled: 'red',
};

// Thông tin ngân hàng cửa hàng
const BANK_INFO = {
  bankName: 'Agribank',
  accountNumber: '1904206433619',
  accountName: 'NGUYEN NHUT CUONG',
  branch: 'Chi nhánh Miền Đông',
};

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const { t } = useTranslation();
  const handleCopy = () => {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      toast.success(t('orderSuccess.copiedSuccess'));
      setTimeout(() => setCopied(false), 2000);
    });
  };
  return (
    <button
      type="button"
      onClick={handleCopy}
      className="ml-2 text-blue-500 hover:text-blue-700 text-xs inline-flex items-center gap-1"
    >
      {copied ? <CheckCircleOutlined /> : <CopyOutlined />}
      {copied ? t('orderSuccess.copied') : t('orderSuccess.copy')}
    </button>
  );
}

export default function OrderSuccessPage() {
  const { orderId } = useParams<{ orderId: string }>();
  const { t } = useTranslation();

  const { data, isLoading } = useQuery({
    queryKey: ['order', orderId],
    queryFn: () => api.get(`/orders/${orderId}`).then((r) => r.data),
    enabled: !!orderId,
  });

  if (isLoading) return <div className="flex justify-center py-20"><Spin size="large" /></div>;

  const order = data;
  const isBankTransfer = order?.payment?.method === 'bank_transfer';
  const isPaid = order?.payment?.status === 'paid';
  const transferContent = order?.orderCode || '';

  const statusLabel = (s: string) => t(`orderSuccess.${s}` as any, s);

  const paymentMethodLabel: Record<string, string> = {
    cod: t('orderSuccess.codMethod'),
    bank_transfer: t('orderSuccess.bankMethod'),
    vnpay: t('orderSuccess.vnpayMethod'),
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-12">
      <Result
        status="success"
        title={t('orderSuccess.title')}
        subTitle={t('orderSuccess.subTitle', { code: order?.orderCode || orderId })}
        extra={[
          <Link to="/tai-khoan/don-hang" key="orders">
            <Button type="primary" style={{ backgroundColor: '#7c3aed', borderColor: '#7c3aed' }}>
              {t('orderSuccess.viewOrders')}
            </Button>
          </Link>,
          <Link to="/san-pham" key="shop">
            <Button>{t('orderSuccess.continueShopping')}</Button>
          </Link>,
        ]}
      />

      {/* Bank transfer instructions */}
      {isBankTransfer && !isPaid && (
        <Alert
          type="warning"
          showIcon
          className="mb-4"
          message={t('orderSuccess.bankTransferAlert')}
          description={
            <div className="mt-2 space-y-2 text-sm">
              <div className="bg-white rounded-lg p-4 border border-yellow-200 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-gray-600">{t('orderSuccess.bankLabel')}</span>
                  <span className="font-semibold">{BANK_INFO.bankName} — {BANK_INFO.branch}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-gray-600">{t('orderSuccess.accountNumberLabel')}</span>
                  <span className="flex items-center font-mono font-bold text-blue-700 text-base">
                    {BANK_INFO.accountNumber}
                    <CopyButton text={BANK_INFO.accountNumber} />
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-gray-600">{t('orderSuccess.accountHolderLabel')}</span>
                  <span className="font-semibold">{BANK_INFO.accountName}</span>
                </div>
                <Divider className="my-2" />
                <div className="flex items-center justify-between">
                  <span className="text-gray-600">{t('orderSuccess.amountLabel')}</span>
                  <span className="font-bold text-red-600 text-base">{formatPrice(order?.pricing?.total)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-gray-600">{t('orderSuccess.transferContentLabel')}</span>
                  <span className="flex items-center font-mono font-bold text-green-700">
                    {transferContent}
                    <CopyButton text={transferContent} />
                  </span>
                </div>
              </div>
              <p className="text-xs text-gray-500 mt-2">
                {t('orderSuccess.transferWarning')}
              </p>
            </div>
          }
        />
      )}

      {/* Order details */}
      {order && (
        <div className="bg-white rounded-xl shadow-sm p-6 mt-2">
          <div className="flex justify-between items-center mb-4">
            <span className="font-semibold">{t('orderSuccess.orderCodeLabel')} {order.orderCode}</span>
            <Tag color={STATUS_COLORS[order.status] || 'default'}>
              {statusLabel(order.status)}
            </Tag>
          </div>
          <div className="space-y-2 mb-4">
            {order.items?.map((item: any) => (
              <div key={item.productId} className="flex justify-between text-sm">
                <span>{item.productName} × {item.quantity}</span>
                <span>{formatPrice(item.subtotal)}</span>
              </div>
            ))}
          </div>
          <div className="border-t pt-3 space-y-1">
            {order.pricing?.shippingFee > 0 && (
              <div className="flex justify-between text-sm text-gray-500">
                <span>{t('orderSuccess.shippingFeeLabel')}</span>
                <span>{formatPrice(order.pricing.shippingFee)}</span>
              </div>
            )}
            <div className="flex justify-between font-bold">
              <span>{t('orderSuccess.totalLabel')}</span>
              <span className="text-purple-700">{formatPrice(order.pricing?.total)}</span>
            </div>
          </div>
          <div className="mt-4 pt-3 border-t text-sm text-gray-500 space-y-1">
            <p>
              <strong>{t('orderSuccess.paymentLabel')}</strong>{' '}
              {paymentMethodLabel[order.payment?.method] || order.payment?.method}
              {' — '}
              <Tag color={isPaid ? 'green' : 'orange'} className="ml-1">
                {isPaid ? t('orderSuccess.paid') : t('orderSuccess.unpaid')}
              </Tag>
            </p>
            <p>
              <strong>{t('orderSuccess.deliverToLabel')}</strong> {order.shippingAddress?.street}, {order.shippingAddress?.ward},{' '}
              {order.shippingAddress?.district}, {order.shippingAddress?.province}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
