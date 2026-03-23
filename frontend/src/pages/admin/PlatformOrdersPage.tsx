import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Table, Tabs, Button, Tag, Modal, Form, Input, InputNumber,
  Select, Tooltip, AutoComplete, Alert,
} from 'antd';
import {
  PlusOutlined, PrinterOutlined, SearchOutlined,
  ShoppingOutlined, DeleteOutlined, InfoCircleOutlined,
} from '@ant-design/icons';
import api, { formatPrice } from '../../services/api';
import dayjs from 'dayjs';
import toast from 'react-hot-toast';

// ─── Cấu hình phí cố định theo sàn ────────────────────────────────────────
const PLATFORM_CONFIG: Record<string, {
  label: string;
  color: string;
  tagColor: string;
  feeRate: number;       // % tổng phí sàn
  shippingDefault: number;
  feeBreakdown: { label: string; rate: number }[];
}> = {
  shopee: {
    label: '🛒 Shopee',
    color: '#ee4d2d',
    tagColor: 'volcano',
    feeRate: 10,
    shippingDefault: 30000,
    feeBreakdown: [
      { label: 'Phí hoa hồng (sàn)', rate: 5 },
      { label: 'Phí thanh toán', rate: 5 },
      { label: 'Thuế (TNCN/VAT)', rate: 1.5 },
    ],
  },
  lazada: {
    label: '🔵 Lazada',
    color: '#0f146d',
    tagColor: 'geekblue',
    feeRate: 8,
    shippingDefault: 25000,
    feeBreakdown: [
      { label: 'Phí hoa hồng', rate: 4 },
      { label: 'Phí xử lý đơn', rate: 3 },
      { label: 'Thuế', rate: 1 },
    ],
  },
  tiktok: {
    label: '🎵 TikTok Shop',
    color: '#010101',
    tagColor: 'default',
    feeRate: 10,
    shippingDefault: 25000,
    feeBreakdown: [
      { label: 'Phí hoa hồng', rate: 4 },
      { label: 'Phí giao dịch', rate: 5 },
      { label: 'Thuế', rate: 1 },
    ],
  },
  other_platform: {
    label: '📦 Sàn khác',
    color: '#6b7280',
    tagColor: 'default',
    feeRate: 0,
    shippingDefault: 0,
    feeBreakdown: [],
  },
};

interface OrderItem {
  productId: string;
  productName: string;
  sku: string;
  price: number;
  quantity: number;
  subtotal: number;
  stock: number;
}

function BillPrint({ order }: { order: any }) {
  const cfg = PLATFORM_CONFIG[order.channel];
  const feeRate = order.pricing?.feeRate ?? cfg?.feeRate ?? 0;
  const netRevenue = (order.pricing?.total || 0) - (order.pricing?.platformFee || 0);

  return (
    <div className="text-sm font-sans" id="bill-print-area">
      <div className="text-center mb-4 border-b pb-4">
        <div className="text-lg font-bold">🌸 PERFUME SHOP</div>
        <div className="text-xs text-gray-500">Luxury Fragrance Store</div>
        <div className="mt-2 font-bold text-base uppercase">
          Phiếu xuất hàng — {cfg?.label || order.channel}
        </div>
        <div className="text-gray-500 text-xs">Mã: {order.orderCode}</div>
        {order.note && <div className="text-gray-600 text-xs mt-1">{order.note}</div>}
        <div className="text-gray-500 text-xs">{dayjs(order.createdAt).format('HH:mm DD/MM/YYYY')}</div>
      </div>

      <table className="w-full text-xs border-collapse mb-4">
        <thead>
          <tr className="bg-gray-100">
            <th className="border border-gray-300 py-1 px-2 text-left">Sản phẩm</th>
            <th className="border border-gray-300 py-1 px-2 text-center w-10">SL</th>
            <th className="border border-gray-300 py-1 px-2 text-right w-24">Đơn giá</th>
            <th className="border border-gray-300 py-1 px-2 text-right w-24">Thành tiền</th>
          </tr>
        </thead>
        <tbody>
          {order.items?.map((item: any, i: number) => (
            <tr key={i} className={i % 2 === 0 ? '' : 'bg-gray-50'}>
              <td className="border border-gray-300 py-1 px-2">
                <div>{item.productName}</div>
                <div className="text-gray-400">SKU: {item.sku}</div>
              </td>
              <td className="border border-gray-300 py-1 px-2 text-center">{item.quantity}</td>
              <td className="border border-gray-300 py-1 px-2 text-right">{formatPrice(item.price)}</td>
              <td className="border border-gray-300 py-1 px-2 text-right font-medium">{formatPrice(item.subtotal)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Tính phí */}
      <div className="text-xs border rounded p-3 mb-3 bg-orange-50">
        <div className="font-medium mb-2 text-orange-700">📊 Chi phí sàn ({cfg?.label}):</div>
        <div className="space-y-1">
          <div className="flex justify-between">
            <span className="text-gray-600">Doanh thu gộp:</span>
            <span className="font-medium">{formatPrice(order.pricing?.subtotal)}</span>
          </div>
          {order.pricing?.shippingFee > 0 && (
            <div className="flex justify-between">
              <span className="text-gray-600">+ Phí ship (sàn thu hộ):</span>
              <span>{formatPrice(order.pricing.shippingFee)}</span>
            </div>
          )}
          {order.pricing?.discountAmount > 0 && (
            <div className="flex justify-between text-green-600">
              <span>- Giảm giá / Voucher:</span>
              <span>{formatPrice(order.pricing.discountAmount)}</span>
            </div>
          )}
          {cfg?.feeBreakdown?.map((fee, i) => (
            <div key={i} className="flex justify-between text-orange-600">
              <span>- {fee.label} ({fee.rate}%):</span>
              <span>{formatPrice(Math.round((order.pricing?.subtotal || 0) * fee.rate / 100))}</span>
            </div>
          ))}
          <div className="flex justify-between font-bold text-red-600 border-t pt-1">
            <span>Tổng phí sàn ({feeRate}%):</span>
            <span>- {formatPrice(order.pricing?.platformFee || 0)}</span>
          </div>
          <div className="flex justify-between font-bold text-green-700 text-sm border-t pt-1">
            <span>💵 DOANH THU THỰC NHẬN:</span>
            <span>{formatPrice(netRevenue)}</span>
          </div>
        </div>
      </div>

      <div className="text-center text-xs text-gray-400 border-t pt-2">
        Phiếu xuất hàng sàn TMĐT — In lúc {dayjs().format('HH:mm DD/MM/YYYY')}
      </div>
    </div>
  );
}

// ─── Wholesale Bill Component ──────────────────────────────────────────────
function WholesaleBillPrint({ order }: { order: any }) {
  const customer = order.customerId || order.customerInfo || {};
  const name = customer.profile?.fullName || customer.name || 'Khách hàng';
  const phone = customer.profile?.phone || customer.phone || '';
  const address = customer.address || '';
  const company = customer.companyName || '';
  const taxCode = customer.taxCode || '';
  const paidAmount = order.payment?.paidAmount || 0;
  const debtAmount = order.payment?.debtAmount || 0;
  const payStatus: Record<string, string> = { paid: '✅ Đã thanh toán đủ', partial: '⚠️ Thanh toán một phần', unpaid: '❌ Công nợ (chưa thanh toán)' };

  return (
    <div id="ws-bill-print-area" className="text-sm font-sans">
      <div className="text-center mb-3 border-b pb-3">
        <div className="text-lg font-bold">🌸 PERFUME SHOP</div>
        <div className="text-xs text-gray-500">Luxury Fragrance Store</div>
        <div className="mt-1 font-bold text-base">HÓA ĐƠN BÁN SỈ</div>
        <div className="text-xs text-gray-500">Số: {order.orderCode} | {dayjs(order.createdAt).format('HH:mm DD/MM/YYYY')}</div>
      </div>

      {/* Thông tin khách */}
      <div className="border rounded p-3 mb-3 bg-blue-50 text-xs">
        <div className="font-semibold text-blue-700 mb-1">👤 Thông tin khách hàng:</div>
        <div className="grid grid-cols-2 gap-1">
          <div><span className="text-gray-500">Khách hàng:</span> <strong>{name}</strong></div>
          {phone && <div><span className="text-gray-500">SĐT:</span> <strong>{phone}</strong></div>}
          {company && <div><span className="text-gray-500">Công ty:</span> <strong>{company}</strong></div>}
          {taxCode && <div><span className="text-gray-500">MST:</span> <strong>{taxCode}</strong></div>}
          {address && <div className="col-span-2"><span className="text-gray-500">Địa chỉ:</span> {address}</div>}
        </div>
      </div>

      {/* Bảng sản phẩm */}
      <table className="w-full text-xs border-collapse mb-3">
        <thead>
          <tr className="bg-gray-100">
            <th className="border border-gray-300 py-1 px-2 text-left">Sản phẩm / SKU</th>
            <th className="border border-gray-300 py-1 px-2 text-center w-10">SL</th>
            <th className="border border-gray-300 py-1 px-2 text-right w-24">Đơn giá sỉ</th>
            <th className="border border-gray-300 py-1 px-2 text-right w-24">Thành tiền</th>
          </tr>
        </thead>
        <tbody>
          {order.items?.map((item: any, i: number) => (
            <tr key={i} className={i % 2 === 0 ? '' : 'bg-gray-50'}>
              <td className="border border-gray-300 py-1 px-2">
                <div>{item.productName}</div>
                <div className="text-gray-400">SKU: {item.sku}</div>
              </td>
              <td className="border border-gray-300 py-1 px-2 text-center font-medium">{item.quantity}</td>
              <td className="border border-gray-300 py-1 px-2 text-right">{formatPrice(item.price)}</td>
              <td className="border border-gray-300 py-1 px-2 text-right font-medium">{formatPrice(item.subtotal)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Tổng tiền */}
      <div className="text-xs space-y-1 text-right mb-3">
        <div className="flex justify-between"><span className="text-gray-500">Tạm tính:</span><span>{formatPrice(order.pricing?.subtotal)}</span></div>
        {order.pricing?.discountAmount > 0 && <div className="flex justify-between text-green-600"><span>Chiết khấu:</span><span>- {formatPrice(order.pricing.discountAmount)}</span></div>}
        {order.pricing?.shippingFee > 0 && <div className="flex justify-between"><span className="text-gray-500">Phí vận chuyển:</span><span>{formatPrice(order.pricing.shippingFee)}</span></div>}
        <div className="flex justify-between font-bold text-sm border-t pt-1"><span>TỔNG CỘNG:</span><span>{formatPrice(order.pricing?.total)}</span></div>
      </div>

      {/* Thanh toán */}
      <div className={`text-xs border rounded p-3 ${order.payment?.status === 'paid' ? 'bg-green-50 border-green-200' : 'bg-orange-50 border-orange-200'}`}>
        <div className="font-semibold mb-1">{payStatus[order.payment?.status] || order.payment?.status}</div>
        {order.payment?.status !== 'paid' && (
          <div className="space-y-1">
            <div className="flex justify-between"><span>Đã thanh toán:</span><span className="text-green-700 font-medium">{formatPrice(paidAmount)}</span></div>
            <div className="flex justify-between"><span>Còn nợ:</span><span className="text-red-600 font-bold">{formatPrice(debtAmount)}</span></div>
          </div>
        )}
      </div>

      {order.note && <div className="mt-2 text-xs text-gray-500 italic">Ghi chú: {order.note}</div>}

      <div className="mt-4 border-t pt-2 text-center text-xs text-gray-400">
        Cảm ơn quý khách! | In lúc {dayjs().format('HH:mm DD/MM/YYYY')}
      </div>
    </div>
  );
}


const PRINT_STYLES = `
  body{font-family:Arial,sans-serif;font-size:11px;margin:20px;color:#111}
  table{width:100%;border-collapse:collapse;margin-bottom:12px}
  th,td{border:1px solid #ccc;padding:4px 8px}
  th{background:#f5f5f5;font-weight:600}
  .text-right{text-align:right}.text-center{text-align:center}
  .font-bold{font-weight:700}.line-through{text-decoration:line-through}
  @media print{body{margin:10px}}
`;

function printElement(elementId: string, title: string) {
  const content = document.getElementById(elementId)?.innerHTML;
  if (!content) return;
  const html = `<html><head><title>${title}</title><style>${PRINT_STYLES}</style></head><body>${content}</body></html>`;
  const blob = new Blob([html], { type: 'text/html' });
  const url = URL.createObjectURL(blob);
  const win = window.open(url, '_blank');
  if (win) win.addEventListener('load', () => { win.print(); URL.revokeObjectURL(url); });
}

export default function PlatformOrdersPage() {
  const [activeTab, setActiveTab] = useState('list');
  const [platform, setPlatform] = useState('');
  const [page, setPage] = useState(1);
  const [importForm] = Form.useForm();
  const [items, setItems] = useState<OrderItem[]>([]);
  const [selectedPlatform, setSelectedPlatform] = useState('shopee');
  const [customFeeRate, setCustomFeeRate] = useState<number | null>(null);
  const [customShipping, setCustomShipping] = useState<number | null>(null);
  const [searchKeyword, setSearchKeyword] = useState('');
  const [productOptions, setProductOptions] = useState<any[]>([]);
  const [billOrder, setBillOrder] = useState<any>(null);

  // Wholesale state
  const [wsForm] = Form.useForm();
  const [wsItems, setWsItems] = useState<OrderItem[]>([]);
  const [wsCustomer, setWsCustomer] = useState<any>(null);
  const [wsCustomerKeyword, setWsCustomerKeyword] = useState('');
  const [wsCustomerOptions, setWsCustomerOptions] = useState<any[]>([]);
  const [wsProductKeyword, setWsProductKeyword] = useState('');
  const [wsProductOptions, setWsProductOptions] = useState<any[]>([]);
  const [wsBillOrder, setWsBillOrder] = useState<any>(null);
  const [wsPageNum, setWsPageNum] = useState(1);
  const [wsPayFilter, setWsPayFilter] = useState('');
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['platform-orders', platform, page],
    queryFn: () =>
      api.get(`/pos/platform-orders?page=${page}&limit=15${platform ? `&platform=${platform}` : ''}`).then((r) => r.data),
  });

  const orders = data?.items || [];
  const total = data?.total || 0;

  const activeCfg = PLATFORM_CONFIG[selectedPlatform] || PLATFORM_CONFIG.other_platform;
  const effectiveFeeRate = customFeeRate ?? activeCfg.feeRate;
  const effectiveShipping = customShipping ?? activeCfg.shippingDefault;
  const subtotal = items.reduce((s, i) => s + i.subtotal, 0);
  const platformFee = Math.round(subtotal * effectiveFeeRate / 100);
  const netRevenue = subtotal - platformFee;

  // Wholesale queries
  const { data: wsData, isLoading: wsLoading } = useQuery({
    queryKey: ['wholesale-orders', wsPageNum, wsPayFilter],
    queryFn: () =>
      api.get(`/pos/wholesale-orders?page=${wsPageNum}&limit=15${wsPayFilter ? `&paymentStatus=${wsPayFilter}` : ''}`).then((r) => r.data),
  });
  const wsOrders = wsData?.items || [];
  const wsTotal = wsData?.total || 0;

  const wsSubtotal = wsItems.reduce((s, i) => s + i.subtotal, 0);

  const wsMutation = useMutation({
    mutationFn: (values: any) => {
      const payload: any = {
        items: wsItems.map(({ productId, quantity, price }) => ({ productId, quantity, price })),
        paymentStatus: values.paymentStatus || 'paid',
        discountAmount: values.discountAmount || 0,
        shippingFee: values.shippingFee || 0,
        note: values.note,
      };
      if (values.paymentStatus === 'partial') payload.paidAmount = values.paidAmount || 0;

      if (wsCustomer?._id) {
        // Khách hàng hệ thống — lấy thông tin TỪ wsCustomer, không phụ thuộc form fields
        payload.customerId = wsCustomer._id;
        payload.customerInfo = {
          name: wsCustomer.profile?.fullName || wsCustomer.email,
          phone: wsCustomer.profile?.phone || wsCustomer.phone || '',
          address: values.customerAddress || (() => {
            const addr = wsCustomer.address?.find((a: any) => a.isDefault) || wsCustomer.address?.[0];
            return addr ? formatAddress(addr) : '';
          })(),
          companyName: values.companyName || '',
          taxCode: values.taxCode || '',
        };
      } else {
        // Khách nhập tay
        payload.customerInfo = {
          name: values.customerName?.trim() || 'Khách lẻ',
          phone: values.customerPhone || '',
          address: values.customerAddress || '',
          companyName: values.companyName || '',
          taxCode: values.taxCode || '',
        };
      }

      return api.post('/pos/wholesale-orders', payload).then((r) => r.data);
    },
    onSuccess: (res) => {
      toast.success('Tạo đơn bán sỉ thành công!');
      qc.invalidateQueries({ queryKey: ['wholesale-orders'] });
      wsForm.resetFields();
      setWsItems([]);
      setWsCustomer(null);
      setWsCustomerKeyword('');
      setWsBillOrder(res);
      setActiveTab('ws-list');
    },
    onError: (e: any) => toast.error(e.response?.data?.message || 'Lỗi tạo đơn bán sỉ'),
  });

  const formatAddress = (addr: any) =>
    [addr?.street, addr?.ward, addr?.district, addr?.province].filter(Boolean).join(', ');

  const searchWsCustomers = async (keyword: string) => {
    if (keyword.length < 2) return;
    try {
      const res = await api.get(`/users?keyword=${keyword}&limit=10&role=customer`);
      const users: any[] = res.data?.items || [];
      setWsCustomerOptions(users.map((u) => {
        const defaultAddr = u.address?.find((a: any) => a.isDefault) || u.address?.[0];
        return {
          value: u._id,
          label: (
            <div className="py-0.5">
              <div className="font-medium">{u.profile?.fullName || u.email}</div>
              <div className="text-xs text-gray-400 flex gap-3 flex-wrap">
                {u.profile?.phone && <span>📞 {u.profile.phone}</span>}
                {u.email && <span>✉️ {u.email}</span>}
              </div>
              {defaultAddr && (
                <div className="text-xs text-gray-400 truncate">📍 {formatAddress(defaultAddr)}</div>
              )}
            </div>
          ),
          user: u,
        };
      }));
    } catch {}
  };

  const addWsItem = (productId: string, opt: any) => {
    const p = opt?.product;
    if (!p) return;
    setWsProductKeyword('');
    setWsItems((prev) => {
      const exists = prev.find((i) => i.productId === productId);
      if (exists) return prev.map((i) => i.productId === productId
        ? { ...i, quantity: i.quantity + 1, subtotal: (i.quantity + 1) * i.price }
        : i);
      // Giá sỉ mặc định = 80% giá lẻ
      const wsPrice = Math.round((p.pricing?.retailPrice || 0) * 0.8);
      return [...prev, {
        productId: p._id,
        productName: p.name,
        sku: p.sku,
        price: wsPrice,
        quantity: 1,
        subtotal: wsPrice,
        stock: p.inventory?.availableStock || 0,
        retailPrice: p.pricing?.retailPrice || 0,
      }];
    });
  };

  const searchWsProducts = async (keyword: string) => {
    if (keyword.length < 2) return;
    try {
      const res = await api.get(`/pos/products/search?keyword=${keyword}`);
      const products: any[] = res.data || [];
      setWsProductOptions(products.map((p) => ({
        value: p._id,
        label: (
          <div className="flex justify-between items-center gap-2">
            <div className="flex-1 min-w-0">
              <div className="font-medium truncate">{p.name}</div>
              <div className="text-xs text-gray-400">SKU: {p.sku} | Tồn: {p.inventory?.availableStock}</div>
            </div>
            <div className="text-right text-xs">
              <div className="text-gray-400 line-through">{formatPrice(p.pricing?.retailPrice)}</div>
              <div className="text-blue-600 font-medium">{formatPrice(Math.round((p.pricing?.retailPrice || 0) * 0.8))} sỉ</div>
            </div>
          </div>
        ),
        product: p,
      })));
    } catch {}
  };

  const importMutation = useMutation({
    mutationFn: () =>
      api.post('/pos/platform-orders', {
        platform: selectedPlatform,
        items: items.map(({ productId, quantity, price }) => ({ productId, quantity, price })),
        shippingFee: effectiveShipping,
        platformFeePercent: effectiveFeeRate,
        note: importForm.getFieldValue('note'),
      }).then((r) => r.data),
    onSuccess: (res) => {
      toast.success('Nhập đơn sàn thành công! Kho đã được trừ tự động.');
      qc.invalidateQueries({ queryKey: ['platform-orders'] });
      importForm.resetFields();
      setItems([]);
      setCustomFeeRate(null);
      setCustomShipping(null);
      setBillOrder(res);
      setActiveTab('list');
    },
    onError: (e: any) => toast.error(e.response?.data?.message || 'Lỗi nhập đơn'),
  });

  const searchProducts = async (keyword: string) => {
    if (keyword.length < 2) return;
    try {
      const res = await api.get(`/pos/products/search?keyword=${keyword}`);
      const products = res.data || [];
      setProductOptions(products.map((p: any) => ({
        value: p._id,
        label: (
          <div className="flex justify-between items-center gap-2">
            <div className="flex-1 min-w-0">
              <div className="font-medium truncate">{p.name}</div>
              <div className="text-xs text-gray-400">SKU: {p.sku} · {p.brand}</div>
            </div>
            <div className="text-right flex-shrink-0">
              <div className="text-purple-700 font-medium text-xs">{formatPrice(p.pricing?.retailPrice)}</div>
              <div className={`text-xs ${p.inventory?.availableStock <= 5 ? 'text-red-500 font-medium' : 'text-gray-400'}`}>
                Tồn: {p.inventory?.availableStock}
              </div>
            </div>
          </div>
        ),
        product: p,
      })));
    } catch {}
  };

  const addItem = (_: string, option: any) => {
    const p = option.product;
    if (!p) return;
    const existing = items.find((i) => i.productId === p._id);
    if (existing) {
      setItems(items.map((i) =>
        i.productId === p._id
          ? { ...i, quantity: i.quantity + 1, subtotal: (i.quantity + 1) * i.price }
          : i
      ));
    } else {
      setItems([...items, {
        productId: p._id,
        productName: p.name,
        sku: p.sku,
        price: p.pricing?.retailPrice || 0,
        quantity: 1,
        subtotal: p.pricing?.retailPrice || 0,
        stock: p.inventory?.availableStock || 0,
      }]);
    }
    setSearchKeyword('');
    setProductOptions([]);
  };

  const updateQty = (id: string, qty: number) =>
    setItems(items.map((i) => i.productId === id ? { ...i, quantity: qty, subtotal: qty * i.price } : i));

  const updatePrice = (id: string, price: number) =>
    setItems(items.map((i) => i.productId === id ? { ...i, price, subtotal: i.quantity * price } : i));

  const removeItem = (id: string) => setItems(items.filter((i) => i.productId !== id));

  const handlePlatformChange = (val: string) => {
    setSelectedPlatform(val);
    setCustomFeeRate(null);
    setCustomShipping(null);
  };

  const columns = [
    {
      title: 'Mã hệ thống', dataIndex: 'orderCode', key: 'code',
      render: (c: string) => <span className="font-mono text-xs">{c}</span>,
    },
    {
      title: 'Sàn', dataIndex: 'channel', key: 'channel',
      render: (ch: string) => (
        <Tag color={PLATFORM_CONFIG[ch]?.tagColor || 'default'}>
          {PLATFORM_CONFIG[ch]?.label || ch}
        </Tag>
      ),
    },
    {
      title: 'Mã đơn sàn', dataIndex: 'note', key: 'platformCode',
      render: (note: string) => {
        const m = note?.match(/Mã đơn sàn: ([^\s|]+)/);
        return m ? <span className="font-mono text-xs text-blue-600">{m[1]}</span> : '—';
      },
    },
    {
      title: 'Sản phẩm', key: 'items',
      render: (_: any, r: any) => (
        <Tooltip title={r.items?.map((i: any) => `${i.productName} ×${i.quantity}`).join('\n')}>
          <span className="cursor-help underline decoration-dashed text-gray-600">{r.items?.length} SP</span>
        </Tooltip>
      ),
    },
    {
      title: 'Doanh thu gộp', key: 'gross',
      render: (_: any, r: any) => <span className="font-medium">{formatPrice(r.pricing?.subtotal)}</span>,
    },
    {
      title: 'Phí sàn', key: 'fee',
      render: (_: any, r: any) => (
        <span className="text-orange-600 text-xs">
          -{formatPrice(r.pricing?.platformFee || 0)}
          {r.pricing?.feeRate ? ` (${r.pricing.feeRate}%)` : ''}
        </span>
      ),
    },
    {
      title: 'Thực nhận', key: 'net',
      render: (_: any, r: any) => (
        <span className="font-bold text-green-700">
          {formatPrice((r.pricing?.total || 0) - (r.pricing?.platformFee || 0))}
        </span>
      ),
    },
    {
      title: 'Ngày', dataIndex: 'createdAt', key: 'date',
      render: (d: string) => dayjs(d).format('DD/MM/YYYY HH:mm'),
    },
    {
      title: '', key: 'actions',
      render: (_: any, r: any) => (
        <Button size="small" icon={<PrinterOutlined />} onClick={() => setBillOrder(r)}>Bill</Button>
      ),
    },
  ];

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-bold text-gray-800">🛍️ Sàn Thương mại Điện tử</h1>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setActiveTab('import')} style={{ backgroundColor: '#7c3aed' }}>
          Nhập đơn sàn
        </Button>
      </div>

      <Tabs activeKey={activeTab} onChange={setActiveTab} items={[
        {
          key: 'list',
          label: '📋 Danh sách đơn',
          children: (
            <div>
              <div className="flex gap-2 mb-4 flex-wrap">
                {[{ value: '', label: 'Tất cả sàn' }, ...Object.entries(PLATFORM_CONFIG).map(([v, c]) => ({ value: v, label: c.label }))].map((p) => (
                  <Button
                    key={p.value}
                    size="small"
                    type={platform === p.value ? 'primary' : 'default'}
                    onClick={() => { setPlatform(p.value); setPage(1); }}
                    style={platform === p.value ? { backgroundColor: p.value ? PLATFORM_CONFIG[p.value]?.color : '#7c3aed' } : {}}
                  >
                    {p.label}
                  </Button>
                ))}
              </div>
              <Table
                dataSource={orders}
                columns={columns}
                rowKey="_id"
                loading={isLoading}
                pagination={{ current: page, pageSize: 15, total, onChange: setPage }}
                locale={{ emptyText: 'Chưa có đơn sàn nào' }}
                size="middle"
                scroll={{ x: 900 }}
              />
            </div>
          ),
        },
        {
          key: 'import',
          label: '➕ Nhập đơn mới',
          children: (
            <div className="max-w-4xl">
              {/* Chọn sàn */}
              <div className="mb-6">
                <div className="font-medium mb-2">Chọn sàn thương mại điện tử:</div>
                <div className="flex gap-3 flex-wrap">
                  {Object.entries(PLATFORM_CONFIG).map(([key, cfg]) => (
                    <button
                      key={key}
                      onClick={() => handlePlatformChange(key)}
                      className={`px-4 py-3 rounded-xl border-2 font-medium text-sm transition-all ${
                        selectedPlatform === key
                          ? 'border-purple-500 bg-purple-50 text-purple-700 shadow-sm'
                          : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300'
                      }`}
                    >
                      <div className="text-base">{cfg.label}</div>
                      {cfg.feeRate > 0 && (
                        <div className="text-xs mt-0.5 text-orange-500">~{cfg.feeRate}% phí sàn</div>
                      )}
                    </button>
                  ))}
                </div>
              </div>

              {/* Phí sàn info */}
              {activeCfg.feeBreakdown.length > 0 && (
                <Alert
                  type="warning"
                  className="mb-4"
                  icon={<InfoCircleOutlined />}
                  showIcon
                  message={
                    <div>
                      <span className="font-medium">Phí {activeCfg.label} (tự động áp dụng):</span>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1 text-xs">
                        {activeCfg.feeBreakdown.map((fee, i) => (
                          <span key={i} className="text-orange-700">{fee.label}: <strong>{fee.rate}%</strong></span>
                        ))}
                        <span className="text-red-700 font-semibold">Tổng: {activeCfg.feeRate}%</span>
                      </div>
                    </div>
                  }
                />
              )}

              {/* Tìm sản phẩm */}
              <div className="mb-4">
                <div className="font-medium mb-2">Thêm sản phẩm:</div>
                <AutoComplete
                  options={productOptions}
                  onSearch={searchProducts}
                  onSelect={addItem}
                  value={searchKeyword}
                  onChange={setSearchKeyword}
                  style={{ width: '100%' }}
                  popupMatchSelectWidth={false}
                  notFoundContent={searchKeyword.length >= 2 ? 'Không tìm thấy' : null}
                >
                  <Input
                    prefix={<SearchOutlined />}
                    placeholder="Tìm theo tên / SKU / barcode..."
                    size="large"
                    allowClear
                  />
                </AutoComplete>
              </div>

              {/* Danh sách sản phẩm */}
              {items.length === 0 ? (
                <div className="border-2 border-dashed border-gray-200 rounded-xl p-8 text-center text-gray-400 mb-4">
                  <ShoppingOutlined style={{ fontSize: 32 }} />
                  <p className="mt-2">Tìm và thêm sản phẩm ở trên</p>
                </div>
              ) : (
                <div className="border rounded-xl overflow-hidden mb-4">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50 border-b">
                      <tr>
                        <th className="text-left py-2 px-3 font-medium">Sản phẩm</th>
                        <th className="text-center py-2 px-3 w-32 font-medium">Giá bán (sàn)</th>
                        <th className="text-center py-2 px-3 w-24 font-medium">Số lượng</th>
                        <th className="text-right py-2 px-3 w-28 font-medium">Thành tiền</th>
                        <th className="w-10"></th>
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((item) => (
                        <tr key={item.productId} className="border-t hover:bg-gray-50">
                          <td className="py-2 px-3">
                            <div className="font-medium">{item.productName}</div>
                            <div className="text-xs text-gray-400">SKU: {item.sku} · Tồn kho: {item.stock}</div>
                          </td>
                          <td className="py-2 px-3 text-center">
                            <InputNumber
                              min={0}
                              value={item.price}
                              onChange={(v) => updatePrice(item.productId, v || 0)}
                              formatter={(v) => `${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
                              size="small"
                              style={{ width: 110 }}
                            />
                          </td>
                          <td className="py-2 px-3 text-center">
                            <InputNumber
                              min={1} max={item.stock}
                              value={item.quantity}
                              onChange={(v) => updateQty(item.productId, v || 1)}
                              size="small"
                              style={{ width: 70 }}
                            />
                          </td>
                          <td className="py-2 px-3 text-right font-semibold text-purple-700">
                            {formatPrice(item.subtotal)}
                          </td>
                          <td className="py-2 px-3 text-center">
                            <Button type="text" danger size="small" icon={<DeleteOutlined />} onClick={() => removeItem(item.productId)} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Tùy chỉnh phí (có thể override) */}
              <div className="grid grid-cols-2 gap-4 mb-4">
                <div>
                  <div className="text-sm font-medium mb-1 flex items-center gap-1">
                    Phí sàn (%)
                    <Tooltip title="Mặc định theo sàn, có thể điều chỉnh nếu tham gia thêm chương trình">
                      <InfoCircleOutlined className="text-gray-400" />
                    </Tooltip>
                  </div>
                  <InputNumber
                    min={0} max={30} step={0.5}
                    value={effectiveFeeRate}
                    onChange={(v) => setCustomFeeRate(v)}
                    className="w-full"
                    addonAfter="%"
                  />
                  <div className="text-xs text-gray-400 mt-1">Mặc định: {activeCfg.feeRate}%</div>
                </div>
                <div>
                  <div className="text-sm font-medium mb-1 flex items-center gap-1">
                    Phí vận chuyển
                    <Tooltip title="Phí ship sàn thu hộ">
                      <InfoCircleOutlined className="text-gray-400" />
                    </Tooltip>
                  </div>
                  <InputNumber
                    min={0}
                    value={effectiveShipping}
                    onChange={(v) => setCustomShipping(v ?? 0)}
                    formatter={(v) => `${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
                    className="w-full"
                    addonAfter="đ"
                  />
                  <div className="text-xs text-gray-400 mt-1">Mặc định: {formatPrice(activeCfg.shippingDefault)}</div>
                </div>
              </div>

              <Form form={importForm} layout="vertical">
                <Form.Item name="note" label="Ghi chú thêm">
                  <Input.TextArea rows={2} placeholder="Ghi chú nội bộ..." />
                </Form.Item>
              </Form>

              {/* Tổng kết */}
              {items.length > 0 && (
                <div className="bg-gradient-to-r from-purple-50 to-orange-50 border border-purple-200 rounded-xl p-4 mb-4">
                  <div className="font-semibold text-gray-700 mb-3">📊 Tổng kết đơn hàng</div>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-gray-600">Doanh thu gộp ({items.reduce((s, i) => s + i.quantity, 0)} SP):</span>
                      <span className="font-semibold">{formatPrice(subtotal)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">+ Phí ship (sàn thu hộ):</span>
                      <span>{formatPrice(effectiveShipping)}</span>
                    </div>
                    <div className="flex justify-between text-orange-600">
                      <span>- Phí sàn {activeCfg.label} ({effectiveFeeRate}%):</span>
                      <span className="font-medium">- {formatPrice(platformFee)}</span>
                    </div>
                    {activeCfg.feeBreakdown.length > 0 && (
                      <div className="pl-4 space-y-1">
                        {activeCfg.feeBreakdown.map((fee, i) => (
                          <div key={i} className="flex justify-between text-xs text-orange-400">
                            <span>{fee.label} ({fee.rate}%):</span>
                            <span>{formatPrice(Math.round(subtotal * fee.rate / 100))}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    <div className="flex justify-between font-bold text-base text-green-700 border-t pt-2">
                      <span>💵 Doanh thu thực nhận:</span>
                      <span>{formatPrice(netRevenue)}</span>
                    </div>
                    <div className="flex justify-between text-xs text-blue-600">
                      <span>✅ Xuất kho tự động sau khi nhập</span>
                      <span>Mã đơn: Auto-generated</span>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex gap-3">
                <Button
                  type="primary"
                  size="large"
                  loading={importMutation.isPending}
                  disabled={items.length === 0}
                  onClick={() => importMutation.mutate()}
                  style={{ backgroundColor: '#7c3aed' }}
                >
                  Nhập đơn & Xuất kho
                </Button>
                <Button size="large" onClick={() => { importForm.resetFields(); setItems([]); setCustomFeeRate(null); setCustomShipping(null); }}>
                  Làm mới
                </Button>
              </div>
            </div>
          ),
        },
        // ─── Tab: Bán sỉ - Danh sách ──────────────────────────────────────
        {
          key: 'ws-list',
          label: '📦 Bán sỉ — Danh sách',
          children: (
            <div>
              <div className="flex gap-3 mb-4 items-center flex-wrap">
                <Select
                  placeholder="Trạng thái thanh toán"
                  allowClear
                  style={{ width: 200 }}
                  value={wsPayFilter || undefined}
                  onChange={(v) => { setWsPayFilter(v || ''); setWsPageNum(1); }}
                  options={[
                    { value: 'paid', label: '✅ Đã thanh toán' },
                    { value: 'partial', label: '⚠️ Thanh toán một phần' },
                    { value: 'unpaid', label: '❌ Còn nợ' },
                  ]}
                />
                <Button type="primary" onClick={() => setActiveTab('ws-new')} style={{ backgroundColor: '#2563eb' }}>
                  + Tạo đơn bán sỉ
                </Button>
              </div>
              <Table
                rowKey="_id"
                loading={wsLoading}
                dataSource={wsOrders}
                pagination={{ current: wsPageNum, total: wsTotal, pageSize: 15, onChange: setWsPageNum, showTotal: (t) => `${t} đơn` }}
                columns={[
                  { title: 'Mã đơn', dataIndex: 'orderCode', width: 150, render: (v: string) => <span className="font-mono text-blue-700 font-medium">{v}</span> },
                  {
                    title: 'Khách hàng', width: 180, render: (_: any, r: any) => {
                      const cu = r.customerId || r.customerInfo || {};
                      return (
                        <div>
                          <div className="font-medium">{cu.profile?.fullName || cu.name || 'Khách lẻ'}</div>
                          <div className="text-xs text-gray-400">{cu.profile?.phone || cu.phone || cu.email || ''}</div>
                          {(cu.companyName || cu.profile?.companyName) && <div className="text-xs text-blue-500">{cu.companyName || cu.profile?.companyName}</div>}
                        </div>
                      );
                    }
                  },
                  { title: 'Tổng tiền', dataIndex: ['pricing', 'total'], render: (v: number) => <span className="font-semibold text-blue-700">{formatPrice(v)}</span> },
                  {
                    title: 'Thanh toán', width: 160, render: (_: any, r: any) => {
                      const s = r.payment?.status;
                      const colorMap: Record<string, string> = { paid: 'success', partial: 'warning', unpaid: 'error' };
                      const labelMap: Record<string, string> = { paid: 'Đã TT', partial: 'Một phần', unpaid: 'Còn nợ' };
                      return (
                        <div>
                          <Tag color={colorMap[s] || 'default'}>{labelMap[s] || s}</Tag>
                          {s !== 'paid' && <div className="text-xs text-red-500">Nợ: {formatPrice(r.payment?.debtAmount)}</div>}
                        </div>
                      );
                    }
                  },
                  { title: 'SP', dataIndex: 'items', render: (v: any[]) => v?.length || 0, width: 60 },
                  { title: 'Ngày', dataIndex: 'createdAt', width: 130, render: (v: string) => dayjs(v).format('HH:mm DD/MM/YY') },
                  {
                    title: '', width: 80, render: (_: any, r: any) => (
                      <Button size="small" icon={<PrinterOutlined />} onClick={() => setWsBillOrder(r)}>Bill</Button>
                    )
                  },
                ]}
              />
            </div>
          ),
        },
        // ─── Tab: Bán sỉ - Tạo đơn mới ──────────────────────────────────
        {
          key: 'ws-new',
          label: '➕ Tạo đơn bán sỉ',
          children: (
            <div className="max-w-3xl">
              <Form form={wsForm} layout="vertical" onFinish={wsMutation.mutate}>

                {/* Thông tin khách hàng */}
                <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 mb-5">
                  <div className="font-semibold text-blue-700 mb-3">👤 Khách hàng</div>

                  {/* Tìm khách hàng đã có */}
                  <div className="mb-3">
                    <div className="text-sm font-medium mb-1">Tìm khách hàng đã lưu:</div>

                    {/* Khi đã chọn khách → ẩn autocomplete, hiện card để tránh bug onChange ghi đè */}
                    {wsCustomer ? (
                      <div className="bg-white border-2 border-blue-400 rounded-lg p-3">
                        <div className="flex justify-between items-start">
                          <div className="flex-1 space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded font-medium">Khách hàng hệ thống</span>
                            </div>
                            <div className="font-semibold text-blue-900 text-base">
                              {wsCustomer.profile?.fullName || wsCustomer.email}
                            </div>
                            {(wsCustomer.profile?.phone || wsCustomer.phone) && (
                              <div className="text-sm text-gray-700">📞 {wsCustomer.profile?.phone || wsCustomer.phone}</div>
                            )}
                            <div className="text-xs text-gray-500">✉️ {wsCustomer.email}</div>
                            {wsCustomer.address?.length > 0 && (() => {
                              const addr = wsCustomer.address.find((a: any) => a.isDefault) || wsCustomer.address[0];
                              return <div className="text-xs text-gray-600">📍 {formatAddress(addr)}</div>;
                            })()}
                            {wsCustomer.adminNote && (
                              <div className="text-xs text-orange-500 italic">📝 {wsCustomer.adminNote}</div>
                            )}
                          </div>
                          <Button
                            size="small"
                            danger
                            onClick={() => {
                              setWsCustomer(null);
                              setWsCustomerKeyword('');
                              wsForm.setFieldsValue({ customerName: '', customerPhone: '', customerAddress: '', companyName: '', taxCode: '' });
                            }}
                          >
                            Đổi khách
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <AutoComplete
                        options={wsCustomerOptions}
                        onSearch={searchWsCustomers}
                        onSelect={(_id: string, opt: any) => {
                          const u = opt.user;
                          setWsCustomer(u);
                          setWsCustomerKeyword(''); // clear — autocomplete sẽ ẩn
                          setWsCustomerOptions([]);
                          const defaultAddr = u?.address?.find((a: any) => a.isDefault) || u?.address?.[0];
                          wsForm.setFieldsValue({
                            customerName: u?.profile?.fullName || u?.email || '',
                            customerPhone: u?.profile?.phone || u?.phone || '',
                            customerAddress: defaultAddr ? formatAddress(defaultAddr) : '',
                            companyName: '',
                            taxCode: '',
                          });
                        }}
                        value={wsCustomerKeyword}
                        onChange={(v) => { setWsCustomerKeyword(v); }}
                        style={{ width: '100%' }}
                        notFoundContent={wsCustomerKeyword.length >= 2 ? 'Không tìm thấy' : null}
                      >
                        <Input prefix={<SearchOutlined />} placeholder="Tìm theo tên, email, SĐT..." allowClear />
                      </AutoComplete>
                    )}
                  </div>

                  {/* Nhập thủ công nếu không có trong hệ thống */}
                  <div className="grid grid-cols-2 gap-3">
                    <Form.Item name="customerName" label="Tên khách / Công ty" className="mb-2">
                      <Input placeholder="Nguyễn Văn A / Công ty ABC" />
                    </Form.Item>
                    <Form.Item name="customerPhone" label="Số điện thoại" className="mb-2">
                      <Input placeholder="0901234567" />
                    </Form.Item>
                    <Form.Item name="companyName" label="Tên công ty (nếu có)" className="mb-2">
                      <Input placeholder="Công ty TNHH..." />
                    </Form.Item>
                    <Form.Item name="taxCode" label="Mã số thuế (xuất HĐ)" className="mb-2">
                      <Input placeholder="0123456789" />
                    </Form.Item>
                    <Form.Item name="customerAddress" label="Địa chỉ" className="mb-0 col-span-2">
                      <Input placeholder="Số nhà, phường/xã, quận/huyện, tỉnh/thành" />
                    </Form.Item>
                  </div>
                </div>

                {/* Tìm sản phẩm */}
                <div className="mb-3">
                  <div className="font-medium mb-2">Thêm sản phẩm (giá sỉ mặc định = 80% giá lẻ, có thể chỉnh):</div>
                  <AutoComplete
                    options={wsProductOptions}
                    onSearch={searchWsProducts}
                    onSelect={addWsItem}
                    value={wsProductKeyword}
                    onChange={setWsProductKeyword}
                    style={{ width: '100%' }}
                    popupMatchSelectWidth={false}
                    notFoundContent={wsProductKeyword.length >= 2 ? 'Không tìm thấy' : null}
                  >
                    <Input prefix={<SearchOutlined />} placeholder="Tìm theo tên / SKU..." size="large" allowClear />
                  </AutoComplete>
                </div>

                {/* Bảng sản phẩm */}
                {wsItems.length > 0 && (
                  <div className="border rounded-xl overflow-hidden mb-4">
                    <table className="w-full text-sm">
                      <thead className="bg-blue-50 border-b">
                        <tr>
                          <th className="text-left py-2 px-3 font-medium">Sản phẩm</th>
                          <th className="text-center py-2 px-3 w-32 font-medium">Giá lẻ</th>
                          <th className="text-center py-2 px-3 w-32 font-medium">Giá sỉ</th>
                          <th className="text-center py-2 px-3 w-24 font-medium">SL</th>
                          <th className="text-right py-2 px-3 w-28 font-medium">Thành tiền</th>
                          <th className="w-10"></th>
                        </tr>
                      </thead>
                      <tbody>
                        {wsItems.map((item) => (
                          <tr key={item.productId} className="border-t hover:bg-gray-50">
                            <td className="py-2 px-3">
                              <div className="font-medium">{item.productName}</div>
                              <div className="text-xs text-gray-400">SKU: {item.sku} · Tồn: {item.stock}</div>
                            </td>
                            <td className="py-2 px-3 text-center text-xs text-gray-400 line-through">
                              {formatPrice((item as any).retailPrice)}
                            </td>
                            <td className="py-2 px-3 text-center">
                              <InputNumber
                                min={0}
                                value={item.price}
                                onChange={(v) => setWsItems((prev) => prev.map((i) => i.productId === item.productId
                                  ? { ...i, price: v || 0, subtotal: (v || 0) * i.quantity } : i))}
                                formatter={(v) => `${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
                                size="small"
                                style={{ width: 110 }}
                              />
                            </td>
                            <td className="py-2 px-3 text-center">
                              <InputNumber
                                min={1} max={item.stock}
                                value={item.quantity}
                                onChange={(v) => setWsItems((prev) => prev.map((i) => i.productId === item.productId
                                  ? { ...i, quantity: v || 1, subtotal: i.price * (v || 1) } : i))}
                                size="small"
                                style={{ width: 70 }}
                              />
                            </td>
                            <td className="py-2 px-3 text-right font-semibold text-blue-700">
                              {formatPrice(item.subtotal)}
                            </td>
                            <td className="py-2 px-3 text-center">
                              <Button type="text" danger size="small" icon={<DeleteOutlined />}
                                onClick={() => setWsItems((prev) => prev.filter((i) => i.productId !== item.productId))} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {wsItems.length === 0 && (
                  <div className="border-2 border-dashed border-blue-200 rounded-xl p-8 text-center text-gray-400 mb-4">
                    <ShoppingOutlined style={{ fontSize: 32 }} />
                    <p className="mt-2">Tìm và thêm sản phẩm ở trên</p>
                  </div>
                )}

                {/* Chiết khấu, ship, thanh toán */}
                <div className="grid grid-cols-3 gap-4 mb-4">
                  <Form.Item name="discountAmount" label="Chiết khấu (đ)">
                    <InputNumber min={0} style={{ width: '100%' }} formatter={(v) => `${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')} placeholder="0" />
                  </Form.Item>
                  <Form.Item name="shippingFee" label="Phí vận chuyển (đ)">
                    <InputNumber min={0} style={{ width: '100%' }} formatter={(v) => `${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')} placeholder="0" />
                  </Form.Item>
                  <Form.Item name="paymentStatus" label="Trạng thái thanh toán" initialValue="paid">
                    <Select
                      options={[
                        { value: 'paid', label: '✅ Thanh toán đủ' },
                        { value: 'partial', label: '⚠️ Thanh toán một phần' },
                        { value: 'debt', label: '❌ Ghi nợ (chưa TT)' },
                      ]}
                    />
                  </Form.Item>
                </div>

                <Form.Item noStyle shouldUpdate>
                  {({ getFieldValue }) =>
                    getFieldValue('paymentStatus') === 'partial' && (
                      <Form.Item name="paidAmount" label="Số tiền đã nhận (đ)" rules={[{ required: true, message: 'Nhập số tiền đã nhận' }]}>
                        <InputNumber min={0} style={{ width: '100%' }} formatter={(v) => `${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')} />
                      </Form.Item>
                    )
                  }
                </Form.Item>

                <Form.Item name="note" label="Ghi chú">
                  <Input.TextArea rows={2} placeholder="Ghi chú đơn hàng..." />
                </Form.Item>

                {/* Tổng kết */}
                {wsItems.length > 0 && (
                  <Form.Item noStyle shouldUpdate>
                    {({ getFieldValue }) => {
                      const disc = getFieldValue('discountAmount') || 0;
                      const ship = getFieldValue('shippingFee') || 0;
                      const total = wsSubtotal - disc + ship;
                      const payStatus = getFieldValue('paymentStatus') || 'paid';
                      const paid = payStatus === 'paid' ? total : (getFieldValue('paidAmount') || 0);
                      const debt = total - paid;
                      return (
                        <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 mb-4">
                          <div className="font-semibold text-blue-700 mb-2">💰 Tổng kết đơn bán sỉ</div>
                          <div className="space-y-1.5 text-sm">
                            <div className="flex justify-between"><span>Tạm tính ({wsItems.reduce((s, i) => s + i.quantity, 0)} SP):</span><span className="font-medium">{formatPrice(wsSubtotal)}</span></div>
                            {disc > 0 && <div className="flex justify-between text-green-600"><span>- Chiết khấu:</span><span>- {formatPrice(disc)}</span></div>}
                            {ship > 0 && <div className="flex justify-between"><span>+ Phí vận chuyển:</span><span>{formatPrice(ship)}</span></div>}
                            <div className="flex justify-between font-bold text-base border-t pt-2"><span>TỔNG CỘNG:</span><span>{formatPrice(total)}</span></div>
                            {payStatus !== 'paid' && (
                              <div className="flex justify-between text-red-600 font-medium"><span>Còn nợ:</span><span>{formatPrice(debt)}</span></div>
                            )}
                          </div>
                        </div>
                      );
                    }}
                  </Form.Item>
                )}

                <div className="flex gap-3">
                  <Button
                    type="primary"
                    htmlType="submit"
                    size="large"
                    loading={wsMutation.isPending}
                    disabled={wsItems.length === 0}
                    style={{ backgroundColor: '#2563eb' }}
                  >
                    Tạo đơn & Xuất kho
                  </Button>
                  <Button size="large" onClick={() => { wsForm.resetFields(); setWsItems([]); setWsCustomer(null); setWsCustomerKeyword(''); }}>
                    Làm mới
                  </Button>
                </div>
              </Form>
            </div>
          ),
        },
      ]} />

      {/* Bill Modal */}
      <Modal
        title={
          <div className="flex items-center justify-between pr-8">
            <span>🧾 Phiếu xuất hàng — {PLATFORM_CONFIG[billOrder?.channel]?.label || billOrder?.channel}</span>
            <Button
              icon={<PrinterOutlined />}
              size="small"
              onClick={() => printElement('bill-print-area', 'Phiếu xuất hàng')}
            >
              In phiếu
            </Button>
          </div>
        }
        open={!!billOrder}
        onCancel={() => setBillOrder(null)}
        footer={null}
        width={580}
      >
        {billOrder && <BillPrint order={billOrder} />}
      </Modal>

      {/* Wholesale Bill Modal */}
      <Modal
        title={
          <div className="flex items-center justify-between pr-8">
            <span>🧾 Hóa đơn bán sỉ — {wsBillOrder?.orderCode}</span>
            <Button
              icon={<PrinterOutlined />}
              size="small"
              onClick={() => printElement('ws-bill-print-area', 'Hóa đơn bán sỉ')}
            >
              In hóa đơn
            </Button>
          </div>
        }
        open={!!wsBillOrder}
        onCancel={() => setWsBillOrder(null)}
        footer={null}
        width={600}
      >
        {wsBillOrder && <WholesaleBillPrint order={wsBillOrder} />}
      </Modal>
    </div>
  );
}
