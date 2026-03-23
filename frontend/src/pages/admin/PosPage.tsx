import { useState, useRef, useEffect } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import {
  Input, Button, InputNumber, Select, Tag, Divider, Empty, Spin,
  Statistic, Row, Col, Card, Table, Modal, Form, Typography, Space,
} from 'antd';
import {
  SearchOutlined, BarcodeOutlined, DeleteOutlined, PlusOutlined,
  MinusOutlined, ShoppingCartOutlined, PrinterOutlined, CheckOutlined,
  ClearOutlined,
} from '@ant-design/icons';
import api, { formatPrice } from '../../services/api';
import toast from 'react-hot-toast';
import dayjs from 'dayjs';

const { Title, Text } = Typography;

interface CartItem {
  productId: string;
  productName: string;
  sku: string;
  price: number;
  quantity: number;
  subtotal: number;
  image?: string;
  stock: number;
}

// ─── Product Search Panel ──────────────────────────────────────────────────
function ProductSearch({ onAdd }: { onAdd: (p: any) => void }) {
  const [keyword, setKeyword] = useState('');
  const [barcode, setBarcode] = useState('');
  const barcodeRef = useRef<any>(null);

  const { data: searchData, isFetching } = useQuery({
    queryKey: ['pos-search', keyword],
    queryFn: () => api.get('/pos/products/search', { params: { keyword } }).then(r => r.data.data),
    enabled: keyword.length >= 1,
    staleTime: 10_000,
  });

  const handleBarcodeSubmit = async () => {
    if (!barcode.trim()) return;
    try {
      const res = await api.get(`/pos/products/barcode/${barcode.trim()}`);
      onAdd(res.data.data);
      setBarcode('');
    } catch {
      toast.error('Không tìm thấy sản phẩm với barcode này');
    }
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Barcode scanner input */}
      <Input
        ref={barcodeRef}
        prefix={<BarcodeOutlined />}
        placeholder="Quét barcode / mã vạch..."
        value={barcode}
        onChange={e => setBarcode(e.target.value)}
        onPressEnter={handleBarcodeSubmit}
        size="large"
        allowClear
      />

      {/* Keyword search */}
      <Input
        prefix={<SearchOutlined />}
        placeholder="Tìm theo tên, SKU, thương hiệu..."
        value={keyword}
        onChange={e => setKeyword(e.target.value)}
        size="large"
        allowClear
      />

      {/* Results */}
      <div className="overflow-y-auto" style={{ maxHeight: 'calc(100vh - 300px)' }}>
        {isFetching && <div className="flex justify-center py-8"><Spin /></div>}
        {!isFetching && keyword && (!searchData || searchData.length === 0) && (
          <Empty description="Không tìm thấy sản phẩm" image={Empty.PRESENTED_IMAGE_SIMPLE} />
        )}
        <div className="grid grid-cols-2 gap-2">
          {(searchData || []).map((p: any) => {
            const stock = p.inventory?.availableStock ?? 0;
            const price = p.pricing?.retailPrice ?? 0;
            const img = p.images?.[0]?.url;
            return (
              <div
                key={p._id}
                onClick={() => stock > 0 && onAdd(p)}
                className={`border rounded-lg p-2 cursor-pointer hover:shadow-md transition-all ${
                  stock === 0 ? 'opacity-40 cursor-not-allowed bg-gray-50' : 'hover:border-purple-400 bg-white'
                }`}
              >
                <div className="flex gap-2 items-start">
                  {img ? (
                    <img src={img} alt={p.name} className="w-12 h-12 object-cover rounded flex-shrink-0" />
                  ) : (
                    <div className="w-12 h-12 bg-purple-50 rounded flex items-center justify-center flex-shrink-0">
                      <ShoppingCartOutlined className="text-purple-300 text-lg" />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-gray-800 line-clamp-2 leading-tight">{p.name}</p>
                    <p className="text-xs text-gray-400">{p.sku}</p>
                    <p className="text-sm font-bold text-purple-600">{formatPrice(price)}</p>
                    <Tag color={stock > 0 ? 'green' : 'red'} className="text-xs mt-1">
                      {stock > 0 ? `Còn ${stock}` : 'Hết hàng'}
                    </Tag>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ─── Cart Panel ─────────────────────────────────────────────────────────────
function CartPanel({
  items, onUpdateQty, onRemove, onClear, onCheckout,
}: {
  items: CartItem[];
  onUpdateQty: (id: string, qty: number) => void;
  onRemove: (id: string) => void;
  onClear: () => void;
  onCheckout: (discount: number, method: 'cash' | 'bank_transfer', note: string) => void;
}) {
  const [discountAmount, setDiscountAmount] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'bank_transfer'>('cash');
  const [customerPay, setCustomerPay] = useState<number>(0);
  const [note, setNote] = useState('');
  const [checking, setChecking] = useState(false);

  const subtotal = items.reduce((s, i) => s + i.subtotal, 0);
  const total = Math.max(0, subtotal - discountAmount);
  const change = Math.max(0, customerPay - total);

  const handleCheckout = async () => {
    if (items.length === 0) { toast.error('Giỏ hàng trống'); return; }
    setChecking(true);
    try {
      await onCheckout(discountAmount, paymentMethod, note);
      setDiscountAmount(0);
      setCustomerPay(0);
      setNote('');
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <Title level={5} className="!mb-0 flex items-center gap-2">
          <ShoppingCartOutlined /> Đơn hàng ({items.length} sản phẩm)
        </Title>
        {items.length > 0 && (
          <Button size="small" danger icon={<ClearOutlined />} onClick={onClear}>Xóa tất cả</Button>
        )}
      </div>

      {/* Items list */}
      <div className="flex-1 overflow-y-auto" style={{ maxHeight: '40vh' }}>
        {items.length === 0 ? (
          <Empty description="Chưa có sản phẩm" image={Empty.PRESENTED_IMAGE_SIMPLE} className="py-8" />
        ) : (
          <div className="flex flex-col gap-2">
            {items.map(item => (
              <div key={item.productId} className="flex items-center gap-2 p-2 bg-gray-50 rounded-lg">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-800 truncate">{item.productName}</p>
                  <p className="text-xs text-gray-400">{item.sku} · {formatPrice(item.price)}/cái</p>
                </div>
                <div className="flex items-center gap-1 flex-shrink-0">
                  <Button
                    size="small" icon={<MinusOutlined />}
                    onClick={() => onUpdateQty(item.productId, item.quantity - 1)}
                  />
                  <InputNumber
                    size="small" min={1} max={item.stock} value={item.quantity}
                    onChange={v => onUpdateQty(item.productId, v || 1)}
                    style={{ width: 52 }}
                  />
                  <Button
                    size="small" icon={<PlusOutlined />}
                    onClick={() => onUpdateQty(item.productId, item.quantity + 1)}
                    disabled={item.quantity >= item.stock}
                  />
                </div>
                <div className="w-20 text-right flex-shrink-0">
                  <p className="text-sm font-bold text-purple-600">{formatPrice(item.subtotal)}</p>
                </div>
                <Button
                  size="small" type="text" danger icon={<DeleteOutlined />}
                  onClick={() => onRemove(item.productId)}
                />
              </div>
            ))}
          </div>
        )}
      </div>

      <Divider className="!my-3" />

      {/* Pricing */}
      <div className="space-y-2">
        <div className="flex justify-between text-sm">
          <span className="text-gray-500">Tạm tính</span>
          <span>{formatPrice(subtotal)}</span>
        </div>
        <div className="flex justify-between items-center text-sm">
          <span className="text-gray-500">Giảm giá</span>
          <InputNumber
            size="small" min={0} max={subtotal}
            value={discountAmount}
            onChange={v => setDiscountAmount(v || 0)}
            formatter={v => `${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
            parser={v => Number(v!.replace(/,/g, '')) as any}
            style={{ width: 110 }}
            addonAfter="đ"
          />
        </div>
        <div className="flex justify-between text-base font-bold border-t pt-2 mt-2">
          <span>Tổng cộng</span>
          <span className="text-purple-600 text-lg">{formatPrice(total)}</span>
        </div>
      </div>

      {/* Payment */}
      <div className="mt-3 space-y-2">
        <Select
          value={paymentMethod}
          onChange={v => setPaymentMethod(v)}
          className="w-full"
          options={[
            { value: 'cash', label: '💵 Tiền mặt' },
            { value: 'bank_transfer', label: '🏦 Chuyển khoản' },
          ]}
        />

        {paymentMethod === 'cash' && (
          <div className="flex items-center gap-2">
            <InputNumber
              placeholder="Khách đưa"
              min={0} value={customerPay || undefined}
              onChange={v => setCustomerPay(v || 0)}
              formatter={v => `${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
              parser={v => Number(v!.replace(/,/g, '')) as any}
              className="flex-1"
              addonAfter="đ"
            />
            {customerPay >= total && total > 0 && (
              <Text className="text-green-600 font-bold whitespace-nowrap">
                Thối: {formatPrice(change)}
              </Text>
            )}
          </div>
        )}

        <Input.TextArea
          placeholder="Ghi chú..."
          rows={1} value={note}
          onChange={e => setNote(e.target.value)}
          size="small"
        />
      </div>

      <Button
        type="primary"
        size="large"
        block
        className="mt-3 !bg-purple-600 !border-purple-600 hover:!bg-purple-700"
        icon={<CheckOutlined />}
        loading={checking}
        onClick={handleCheckout}
        disabled={items.length === 0}
      >
        Thanh toán {total > 0 ? formatPrice(total) : ''}
      </Button>
    </div>
  );
}

// ─── Daily Summary ──────────────────────────────────────────────────────────
function DailySummary() {
  const { data, isLoading } = useQuery({
    queryKey: ['pos-summary'],
    queryFn: () => api.get('/pos/summary/today').then(r => r.data.data),
    refetchInterval: 30_000,
  });

  const columns = [
    { title: 'Mã đơn', dataIndex: 'orderCode', key: 'code', render: (v: string) => <Tag color="purple">{v}</Tag> },
    {
      title: 'Sản phẩm', key: 'items',
      render: (_: any, r: any) => r.items?.length > 0
        ? r.items.map((i: any) => `${i.productName} x${i.quantity}`).join(', ')
        : '—',
      ellipsis: true,
    },
    { title: 'Tổng tiền', dataIndex: ['pricing', 'total'], key: 'total', render: (v: number) => formatPrice(v) },
    {
      title: 'Thanh toán', key: 'payment',
      render: (_: any, r: any) => (
        <Tag color={r.payment?.method === 'cash' ? 'green' : 'blue'}>
          {r.payment?.method === 'cash' ? '💵 Tiền mặt' : '🏦 Chuyển khoản'}
        </Tag>
      ),
    },
    {
      title: 'Thời gian', dataIndex: 'createdAt', key: 'time',
      render: (v: string) => dayjs(v).format('HH:mm:ss'),
    },
  ];

  return (
    <div>
      <Row gutter={16} className="mb-4">
        <Col span={8}>
          <Card>
            <Statistic
              title="Số đơn hôm nay"
              value={data?.totalOrders ?? 0}
              suffix="đơn"
              loading={isLoading}
            />
          </Card>
        </Col>
        <Col span={8}>
          <Card>
            <Statistic
              title="Doanh thu hôm nay"
              value={data?.totalRevenue ?? 0}
              formatter={v => formatPrice(Number(v))}
              loading={isLoading}
            />
          </Card>
        </Col>
        <Col span={8}>
          <Card>
            <Statistic
              title="TB mỗi đơn"
              value={data?.totalOrders ? Math.round((data.totalRevenue || 0) / data.totalOrders) : 0}
              formatter={v => formatPrice(Number(v))}
              loading={isLoading}
            />
          </Card>
        </Col>
      </Row>
      <Table
        dataSource={data?.orders ?? []}
        columns={columns}
        rowKey="_id"
        size="small"
        loading={isLoading}
        pagination={{ pageSize: 10 }}
      />
    </div>
  );
}

// ─── Receipt Modal ──────────────────────────────────────────────────────────
function ReceiptModal({ order, onClose }: { order: any; onClose: () => void }) {
  return (
    <Modal
      open={!!order}
      title="Hóa đơn bán hàng"
      onCancel={onClose}
      footer={[
        <Button key="print" icon={<PrinterOutlined />} onClick={() => window.print()}>In hóa đơn</Button>,
        <Button key="close" type="primary" onClick={onClose}>Đóng</Button>,
      ]}
    >
      {order && (
        <div className="font-mono text-sm">
          <div className="text-center mb-3">
            <p className="font-bold text-lg">PERFUME SHOP</p>
            <p className="text-gray-500 text-xs">Mã đơn: {order.orderCode}</p>
            <p className="text-gray-500 text-xs">{dayjs(order.createdAt).format('DD/MM/YYYY HH:mm:ss')}</p>
          </div>
          <Divider className="!my-2" />
          {order.items?.map((item: any, i: number) => (
            <div key={i} className="flex justify-between text-xs py-0.5">
              <span className="flex-1">{item.productName} x{item.quantity}</span>
              <span>{formatPrice(item.subtotal)}</span>
            </div>
          ))}
          <Divider className="!my-2" />
          <div className="flex justify-between text-xs">
            <span>Tạm tính</span>
            <span>{formatPrice(order.pricing?.subtotal)}</span>
          </div>
          {(order.pricing?.discountAmount > 0) && (
            <div className="flex justify-between text-xs">
              <span>Giảm giá</span>
              <span>-{formatPrice(order.pricing.discountAmount)}</span>
            </div>
          )}
          <div className="flex justify-between font-bold mt-1">
            <span>Tổng cộng</span>
            <span>{formatPrice(order.pricing?.total)}</span>
          </div>
          <div className="flex justify-between text-xs text-gray-500 mt-1">
            <span>Thanh toán</span>
            <span>{order.payment?.method === 'cash' ? 'Tiền mặt' : 'Chuyển khoản'}</span>
          </div>
          <Divider className="!my-2" />
          <p className="text-center text-xs text-gray-400">Cảm ơn quý khách! Hẹn gặp lại.</p>
        </div>
      )}
    </Modal>
  );
}

// ─── Main POS Page ──────────────────────────────────────────────────────────
export default function PosPage() {
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [activeTab, setActiveTab] = useState<'cashier' | 'summary'>('cashier');
  const [lastOrder, setLastOrder] = useState<any>(null);

  const createMutation = useMutation({
    mutationFn: (payload: any) => api.post('/pos/orders', payload).then(r => r.data),
    onSuccess: (data) => {
      setLastOrder(data.data);
      setCartItems([]);
      toast.success('Thanh toán thành công!');
    },
    onError: (e: any) => {
      toast.error(e.response?.data?.message || 'Tạo đơn thất bại');
    },
  });

  const handleAddProduct = (product: any) => {
    const stock = product.inventory?.availableStock ?? 0;
    if (stock <= 0) { toast.error('Sản phẩm hết hàng'); return; }
    const price = product.pricing?.retailPrice ?? 0;

    setCartItems(prev => {
      const existing = prev.find(i => i.productId === product._id);
      if (existing) {
        if (existing.quantity >= stock) { toast.error(`Chỉ còn ${stock} sản phẩm`); return prev; }
        return prev.map(i =>
          i.productId === product._id
            ? { ...i, quantity: i.quantity + 1, subtotal: (i.quantity + 1) * i.price }
            : i
        );
      }
      return [...prev, {
        productId: product._id,
        productName: product.name,
        sku: product.sku,
        price,
        quantity: 1,
        subtotal: price,
        image: product.images?.[0]?.url,
        stock,
      }];
    });
  };

  const handleUpdateQty = (productId: string, qty: number) => {
    if (qty <= 0) {
      setCartItems(prev => prev.filter(i => i.productId !== productId));
      return;
    }
    setCartItems(prev =>
      prev.map(i =>
        i.productId === productId
          ? { ...i, quantity: Math.min(qty, i.stock), subtotal: Math.min(qty, i.stock) * i.price }
          : i
      )
    );
  };

  const handleCheckout = async (discountAmount: number, paymentMethod: 'cash' | 'bank_transfer', note: string) => {
    await createMutation.mutateAsync({
      items: cartItems.map(i => ({ productId: i.productId, quantity: i.quantity, price: i.price })),
      discountAmount,
      paymentMethod,
      note,
    });
  };

  return (
    <div className="h-full flex flex-col">
      {/* Top tab bar */}
      <div className="flex gap-2 mb-4">
        <Button
          type={activeTab === 'cashier' ? 'primary' : 'default'}
          icon={<ShoppingCartOutlined />}
          onClick={() => setActiveTab('cashier')}
          className={activeTab === 'cashier' ? '!bg-purple-600 !border-purple-600' : ''}
        >
          Bán hàng
        </Button>
        <Button
          type={activeTab === 'summary' ? 'primary' : 'default'}
          onClick={() => setActiveTab('summary')}
          className={activeTab === 'summary' ? '!bg-purple-600 !border-purple-600' : ''}
        >
          Tổng kết hôm nay
        </Button>
      </div>

      {activeTab === 'summary' ? (
        <DailySummary />
      ) : (
        <div className="flex gap-4 flex-1 overflow-hidden">
          {/* Left — Product search */}
          <div className="flex-1 bg-white rounded-xl shadow-sm p-4 overflow-hidden flex flex-col">
            <Title level={5} className="!mb-3">Tìm sản phẩm</Title>
            <ProductSearch onAdd={handleAddProduct} />
          </div>

          {/* Right — Cart */}
          <div className="w-96 bg-white rounded-xl shadow-sm p-4 flex flex-col">
            <CartPanel
              items={cartItems}
              onUpdateQty={handleUpdateQty}
              onRemove={id => setCartItems(prev => prev.filter(i => i.productId !== id))}
              onClear={() => setCartItems([])}
              onCheckout={handleCheckout}
            />
          </div>
        </div>
      )}

      {/* Receipt modal */}
      <ReceiptModal order={lastOrder} onClose={() => setLastOrder(null)} />
    </div>
  );
}
