import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Form, Input, Button, Radio, Steps, Card, Divider, Alert, Tag, Space } from 'antd';
import { BankOutlined, CreditCardOutlined, DollarOutlined, TagOutlined, CheckCircleOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import { useCartStore } from '../../store/cart.store';
import { useAuthStore } from '../../store/auth.store';
import api, { formatPrice } from '../../services/api';
import toast from 'react-hot-toast';

// Thông tin tài khoản ngân hàng cửa hàng
const BANK_INFO = {
  bankName: 'Agribank',
  accountNumber: '1904206433619',
  accountName: 'NGUYEN NHUT CUONG',
  branch: 'Chi nhánh Miền Đông',
};

export default function CheckoutPage() {
  const { t } = useTranslation();
  const [current, setCurrent] = useState(0);
  const [address, setAddress] = useState<any>(null);
  const [paymentMethod, setPaymentMethod] = useState('cod');
  const [loading, setLoading] = useState(false);
  const [form] = Form.useForm();

  // Coupon state
  const [couponInput, setCouponInput] = useState('');
  const [couponResult, setCouponResult] = useState<{
    code: string; type: string; discountAmount: number; freeShip: boolean;
  } | null>(null);
  const [couponLoading, setCouponLoading] = useState(false);

  const { items, getTotal, clearCart } = useCartStore();
  const { user } = useAuthStore();
  const navigate = useNavigate();

  const subtotal = getTotal();
  const baseFee = subtotal >= 500000 ? 0 : 30000;
  const shippingFee = couponResult?.freeShip ? 0 : baseFee;
  const discountAmount = couponResult?.discountAmount || 0;
  const total = subtotal + shippingFee - discountAmount;

  const PAYMENT_METHODS = [
    {
      value: 'cod',
      label: t('checkout.codLabel'),
      icon: <DollarOutlined />,
      desc: t('checkout.codDesc'),
    },
    {
      value: 'bank_transfer',
      label: t('checkout.bankLabel'),
      icon: <BankOutlined />,
      desc: `${BANK_INFO.bankName} - ${BANK_INFO.accountNumber} - ${BANK_INFO.accountName}`,
    },
    {
      value: 'vnpay',
      label: t('checkout.vnpayLabel'),
      icon: <CreditCardOutlined />,
      desc: t('checkout.vnpayDesc'),
    },
  ];

  const handleApplyCoupon = async () => {
    if (!couponInput.trim()) return;
    setCouponLoading(true);
    try {
      const res = await api.post('/coupons/validate', {
        code: couponInput.trim().toUpperCase(),
        orderTotal: subtotal,
      });
      const result = res.data;
      setCouponResult(result);
      toast.success(t('checkout.couponApplied', { code: result.code }));
    } catch (e: any) {
      toast.error(e.response?.data?.message || t('checkout.couponInvalid'));
      setCouponResult(null);
    } finally {
      setCouponLoading(false);
    }
  };

  const handleRemoveCoupon = () => {
    setCouponResult(null);
    setCouponInput('');
  };

  const handleAddressNext = (values: any) => {
    setAddress(values);
    setCurrent(1);
  };

  const handleSubmitOrder = async () => {
    setLoading(true);
    try {
      const orderData = {
        customerInfo: {
          name: address.fullName,
          phone: address.phone,
          email: user?.email,
        },
        shippingAddress: {
          province: address.province,
          district: address.district,
          ward: address.ward,
          street: address.street,
        },
        items: items.map((i) => ({
          productId: i.productId,
          productName: i.productName,
          sku: i.sku,
          price: i.price,
          quantity: i.quantity,
        })),
        paymentMethod,
        shippingFee,
        discountCode: couponResult?.code,
        discountAmount,
        note: address.note,
        channel: 'website',
      };

      const res = await api.post('/orders', orderData);
      const order = res.data;
      clearCart();

      if (paymentMethod === 'vnpay') {
        const returnUrl = `${window.location.origin}/thanh-toan/vnpay-return`;
        const payRes = await api.post('/payments/vnpay/create', {
          orderId: order._id,
          returnUrl,
        });
        window.location.href = payRes.data.paymentUrl;
      } else {
        toast.success(t('checkout.orderSuccess'));
        navigate(`/dat-hang-thanh-cong/${order._id}`);
      }
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message || t('checkout.orderFailed'));
    } finally {
      setLoading(false);
    }
  };

  if (items.length === 0) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center">
        <p className="text-gray-500 text-lg mb-4">{t('checkout.emptyCart')}</p>
        <Button type="primary" onClick={() => navigate('/san-pham')} style={{ backgroundColor: '#7c3aed', borderColor: '#7c3aed' }}>
          {t('checkout.continueShopping')}
        </Button>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold mb-6">{t('checkout.title')}</h1>

      <Steps
        current={current}
        className="mb-8"
        items={[
          { title: t('checkout.step1') },
          { title: t('checkout.step2') },
          { title: t('checkout.step3') },
        ]}
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Steps */}
        <div className="lg:col-span-2">
          {/* STEP 0: Address */}
          {current === 0 && (
            <Card title={t('checkout.shippingInfo')}>
              <Form form={form} layout="vertical" onFinish={handleAddressNext} size="large">
                <div className="grid grid-cols-2 gap-3">
                  <Form.Item name="fullName" label={t('checkout.fullName')} rules={[{ required: true }]}>
                    <Input placeholder="Nguyễn Văn A" />
                  </Form.Item>
                  <Form.Item name="phone" label={t('checkout.phone')} rules={[{ required: true }]}>
                    <Input placeholder="0901234567" />
                  </Form.Item>
                </div>
                <Form.Item name="province" label={t('checkout.province')} rules={[{ required: true }]}>
                  <Input placeholder="Hà Nội" />
                </Form.Item>
                <div className="grid grid-cols-2 gap-3">
                  <Form.Item name="district" label={t('checkout.district')} rules={[{ required: true }]}>
                    <Input placeholder="Hoàn Kiếm" />
                  </Form.Item>
                  <Form.Item name="ward" label={t('checkout.ward')} rules={[{ required: true }]}>
                    <Input placeholder="Hàng Bài" />
                  </Form.Item>
                </div>
                <Form.Item name="street" label={t('checkout.address')} rules={[{ required: true }]}>
                  <Input placeholder="Số nhà, tên đường..." />
                </Form.Item>
                <Form.Item name="note" label={t('checkout.noteLabel')}>
                  <Input.TextArea rows={2} placeholder={t('checkout.notePlaceholder')} />
                </Form.Item>
                <Button type="primary" htmlType="submit" size="large" style={{ backgroundColor: '#7c3aed', borderColor: '#7c3aed' }}>
                  {t('checkout.next')}
                </Button>
              </Form>
            </Card>
          )}

          {/* STEP 1: Payment method */}
          {current === 1 && (
            <Card title={t('checkout.paymentMethod')}>
              <Radio.Group
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-full"
              >
                <div className="space-y-3">
                  {PAYMENT_METHODS.map((m) => (
                    <label
                      key={m.value}
                      className={`flex items-start gap-3 border rounded-xl p-4 cursor-pointer transition-all ${
                        paymentMethod === m.value
                          ? 'border-purple-500 bg-purple-50'
                          : 'border-gray-200 hover:border-purple-300'
                      }`}
                    >
                      <Radio value={m.value} className="mt-0.5" />
                      <div className="flex-1">
                        <div className="flex items-center gap-2 font-medium text-gray-800">
                          <span className="text-purple-600">{m.icon}</span>
                          {m.label}
                        </div>
                        <div className="text-xs text-gray-500 mt-1">{m.desc}</div>
                      </div>
                    </label>
                  ))}
                </div>
              </Radio.Group>

              {paymentMethod === 'bank_transfer' && (
                <Alert
                  className="mt-4"
                  type="info"
                  showIcon
                  message={t('checkout.bankTransferTitle')}
                  description={
                    <div className="text-sm space-y-1 mt-1">
                      <p><strong>{t('checkout.bankLabel2')}</strong> {BANK_INFO.bankName} — {BANK_INFO.branch}</p>
                      <p><strong>{t('checkout.accountNumberLabel')}</strong> <span className="font-mono font-bold text-blue-700">{BANK_INFO.accountNumber}</span></p>
                      <p><strong>{t('checkout.accountHolderLabel')}</strong> {BANK_INFO.accountName}</p>
                      <p className="text-orange-600 text-xs mt-2">{t('checkout.bankTransferNote')}</p>
                    </div>
                  }
                />
              )}

              {paymentMethod === 'vnpay' && (
                <Alert
                  className="mt-4"
                  type="info"
                  showIcon
                  message={t('checkout.vnpayInfo')}
                  description={t('checkout.vnpaySupport')}
                />
              )}

              <div className="flex gap-3 mt-6">
                <Button onClick={() => setCurrent(0)}>{t('checkout.back')}</Button>
                <Button type="primary" onClick={() => setCurrent(2)} style={{ backgroundColor: '#7c3aed', borderColor: '#7c3aed' }}>
                  {t('checkout.next')}
                </Button>
              </div>
            </Card>
          )}

          {/* STEP 2: Confirm */}
          {current === 2 && (
            <Card title={t('checkout.confirmTitle')}>
              <div className="space-y-1 text-sm mb-4">
                <p><strong>{t('checkout.deliverTo')}</strong> {address?.fullName} — {address?.phone}</p>
                <p><strong>{t('checkout.addressLabel')}</strong> {address?.street}, {address?.ward}, {address?.district}, {address?.province}</p>
                {address?.note && <p><strong>{t('checkout.noteConfirm')}</strong> {address.note}</p>}
                <p><strong>{t('checkout.paymentLabel')}</strong> {PAYMENT_METHODS.find((m) => m.value === paymentMethod)?.label}</p>
              </div>
              <Divider />
              {items.map((item) => (
                <div key={item.productId} className="flex justify-between text-sm mb-2">
                  <span>{item.productName} × {item.quantity}</span>
                  <span>{formatPrice(item.price * item.quantity)}</span>
                </div>
              ))}
              <Divider />
              <div className="flex justify-between text-sm mb-1">
                <span>{t('checkout.subtotal')}</span>
                <span>{formatPrice(subtotal)}</span>
              </div>
              <div className="flex justify-between text-sm mb-1">
                <span>{t('checkout.shippingFee')}</span>
                <span>
                  {shippingFee === 0
                    ? <span className="text-green-600 font-medium">{couponResult?.freeShip ? t('checkout.freeCoupon') : t('checkout.freeShipping')}</span>
                    : formatPrice(shippingFee)}
                </span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-sm mb-1 text-green-600">
                  <span>{t('checkout.discount', { code: couponResult?.code })}</span>
                  <span>-{formatPrice(discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between font-bold text-lg mt-2">
                <span>{t('checkout.total')}</span>
                <span className="text-purple-700">{formatPrice(total)}</span>
              </div>

              {paymentMethod === 'vnpay' && (
                <Alert
                  className="mt-4"
                  type="warning"
                  showIcon
                  message={t('checkout.vnpayWarning')}
                />
              )}

              <div className="flex gap-3 mt-6">
                <Button onClick={() => setCurrent(1)}>{t('checkout.back')}</Button>
                <Button
                  type="primary"
                  loading={loading}
                  onClick={handleSubmitOrder}
                  size="large"
                  style={{ backgroundColor: '#7c3aed', borderColor: '#7c3aed', flex: 1 }}
                >
                  {paymentMethod === 'vnpay' ? t('checkout.placeOrderVNPay') : t('checkout.placeOrder')}
                </Button>
              </div>
            </Card>
          )}
        </div>

        {/* Right: Order summary */}
        <div className="space-y-3">
          <Card title={t('checkout.orderSummary')} size="small">
            {items.map((item) => (
              <div key={item.productId} className="flex gap-2 mb-3">
                <img
                  src={item.image || `https://picsum.photos/seed/${item.productId}/50`}
                  alt=""
                  className="w-10 h-10 object-cover rounded"
                />
                <div className="flex-1 text-xs">
                  <div className="font-medium line-clamp-2">{item.productName}</div>
                  <div className="text-gray-500">× {item.quantity}</div>
                </div>
                <div className="text-xs font-semibold">{formatPrice(item.price * item.quantity)}</div>
              </div>
            ))}
            <Divider className="my-2" />
            <div className="flex justify-between text-xs mb-1 text-gray-500">
              <span>{t('checkout.subtotalLabel')}</span>
              <span>{formatPrice(subtotal)}</span>
            </div>
            <div className="flex justify-between text-xs mb-1 text-gray-500">
              <span>{t('checkout.shippingLabel')}</span>
              <span>{shippingFee === 0 ? <span className="text-green-600">{t('checkout.freeShipping')}</span> : formatPrice(shippingFee)}</span>
            </div>
            {discountAmount > 0 && (
              <div className="flex justify-between text-xs mb-1 text-green-600">
                <span>{t('checkout.discountLabel')}</span>
                <span>-{formatPrice(discountAmount)}</span>
              </div>
            )}
            <div className="flex justify-between text-sm font-bold mt-1">
              <span>{t('checkout.totalLabel')}</span>
              <span className="text-purple-700">{formatPrice(total)}</span>
            </div>
          </Card>

          {/* Coupon */}
          <Card size="small" title={<span><TagOutlined className="mr-1" />{t('checkout.couponTitle')}</span>}>
            {couponResult ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Space>
                    <CheckCircleOutlined className="text-green-500" />
                    <Tag color="green">{couponResult.code}</Tag>
                    <span className="text-xs text-green-600">
                      {couponResult.freeShip
                        ? t('checkout.freeShipCoupon')
                        : `-${formatPrice(couponResult.discountAmount)}`}
                    </span>
                  </Space>
                  <Button size="small" type="text" danger onClick={handleRemoveCoupon}>{t('checkout.removeCoupon')}</Button>
                </div>
              </div>
            ) : (
              <div className="flex gap-2">
                <Input
                  placeholder={t('checkout.couponPlaceholder')}
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  onPressEnter={handleApplyCoupon}
                  size="small"
                />
                <Button
                  size="small"
                  type="primary"
                  loading={couponLoading}
                  onClick={handleApplyCoupon}
                  style={{ backgroundColor: '#7c3aed', borderColor: '#7c3aed' }}
                >
                  {t('checkout.apply')}
                </Button>
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
