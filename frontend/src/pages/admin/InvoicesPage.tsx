import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Table, Input, Modal, Descriptions, Divider, Tag, Button,
  Form, Select, InputNumber, Space, Tabs, Tooltip, AutoComplete,
} from 'antd';
import {
  SearchOutlined, PrinterOutlined, EditOutlined,
  CheckCircleOutlined, WarningOutlined, PlusOutlined, DeleteOutlined,
} from '@ant-design/icons';
import api, { formatPrice } from '../../services/api';
import dayjs from 'dayjs';
import toast from 'react-hot-toast';

const PAYMENT_LABELS: Record<string, string> = {
  cod: 'COD', bank_transfer: 'Chuyển khoản', vnpay: 'VNPay', cash: 'Tiền mặt', platform: 'Thanh toán sàn',
};
const PAYMENT_STATUS: Record<string, { label: string; color: string }> = {
  paid:    { label: 'Đã thanh toán', color: 'green' },
  partial: { label: 'Thanh toán 1 phần', color: 'orange' },
  unpaid:  { label: 'Chưa thanh toán', color: 'red' },
  pending: { label: 'Chờ thanh toán', color: 'default' },
};

function printInvoice(html: string) {
  const full = `<!DOCTYPE html><html><head><meta charset="utf-8"/>
    <style>body{font-family:Arial,sans-serif;font-size:13px;padding:20px;max-width:600px;margin:auto}
    table{width:100%;border-collapse:collapse}th,td{border:1px solid #ddd;padding:6px 8px}
    th{background:#f5f5f5}.total{font-weight:bold;font-size:15px;color:#6d28d9}
    @media print{button{display:none}}</style></head>
    <body>${html}</body></html>`;
  const blob = new Blob([full], { type: 'text/html' });
  const url = URL.createObjectURL(blob);
  const w = window.open(url, '_blank');
  if (w) { w.onload = () => { w.print(); URL.revokeObjectURL(url); }; }
}

function buildInvoiceHtml(inv: any) {
  const customer = inv.customerId?.profile?.fullName || inv.customerInfo?.name || 'Khách vãng lai';
  const phone = inv.customerId?.phone || inv.customerInfo?.phone || '';
  const address = inv.customerInfo?.address || '';
  const rows = (inv.items || []).map((it: any) =>
    `<tr><td>${it.productName}</td><td align="center">${it.quantity}</td>
     <td align="right">${formatPrice(it.price)}</td><td align="right">${formatPrice(it.subtotal)}</td></tr>`
  ).join('');
  const ps = PAYMENT_STATUS[inv.payment?.status] || { label: inv.payment?.status || '', color: '' };
  return `
    <div style="text-align:center;margin-bottom:16px;border-bottom:1px solid #eee;padding-bottom:12px">
      <div style="font-size:18px;font-weight:bold;color:#6d28d9">🌸 PERFUME SHOP</div>
      <div style="color:#888;font-size:11px">Luxury Fragrance Store</div>
      <div style="font-weight:bold;margin-top:8px">HÓA ĐƠN BÁN HÀNG</div>
      <div style="color:#666">Mã: ${inv.orderCode}</div>
    </div>
    <table style="border:none;margin-bottom:12px"><tbody>
      <tr><td style="border:none;color:#666;width:120px">Ngày:</td><td style="border:none">${dayjs(inv.createdAt).format('DD/MM/YYYY HH:mm')}</td>
          <td style="border:none;color:#666;width:100px">Kênh:</td><td style="border:none">${inv.channel}</td></tr>
      <tr><td style="border:none;color:#666">Khách hàng:</td><td style="border:none;font-weight:bold" colspan="3">${customer}${phone ? ' — ' + phone : ''}</td></tr>
      ${address ? `<tr><td style="border:none;color:#666">Địa chỉ:</td><td style="border:none" colspan="3">${address}</td></tr>` : ''}
      <tr><td style="border:none;color:#666">Thanh toán:</td><td style="border:none">${PAYMENT_LABELS[inv.payment?.method] || inv.payment?.method || '—'}</td>
          <td style="border:none;color:#666">TT:</td><td style="border:none">${ps.label}</td></tr>
    </tbody></table>
    <div style="font-weight:bold;margin-bottom:6px">Sản phẩm:</div>
    <table><thead><tr><th align="left">Sản phẩm</th><th>SL</th><th align="right">Đơn giá</th><th align="right">Thành tiền</th></tr></thead>
    <tbody>${rows}</tbody></table>
    <hr style="margin:12px 0"/>
    <div style="text-align:right">
      <div>Tạm tính: ${formatPrice(inv.pricing?.subtotal)}</div>
      ${(inv.pricing?.discountAmount > 0) ? `<div style="color:green">Giảm giá: -${formatPrice(inv.pricing.discountAmount)}</div>` : ''}
      ${(inv.pricing?.shippingFee > 0) ? `<div>Phí vận chuyển: ${formatPrice(inv.pricing.shippingFee)}</div>` : ''}
      ${(inv.pricing?.platformFee > 0) ? `<div style="color:#d97706">Phí sàn (${inv.pricing.feeRate}%): -${formatPrice(inv.pricing.platformFee)}</div>` : ''}
      <div class="total">TỔNG CỘNG: ${formatPrice(inv.pricing?.total)}</div>
      ${(inv.payment?.debtAmount > 0) ? `<div style="color:red">Còn nợ: ${formatPrice(inv.payment.debtAmount)}</div>` : ''}
    </div>
    ${inv.note ? `<div style="margin-top:8px;color:#666;font-size:11px">Ghi chú: ${inv.note}</div>` : ''}
    <div style="text-align:center;color:#aaa;font-size:11px;margin-top:16px;border-top:1px solid #eee;padding-top:10px">
      Cảm ơn quý khách đã mua hàng tại Perfume Shop!
    </div>`;
}

// ─── Editable items table ────────────────────────────────────────────────────
function EditableItems({
  items, onChange,
}: {
  items: any[];
  onChange: (items: any[]) => void;
}) {
  const [keyword, setKeyword] = useState('');
  const [options, setOptions] = useState<any[]>([]);

  const searchProducts = async (kw: string) => {
    if (kw.length < 1) { setOptions([]); return; }
    try {
      const res = await api.get(`/pos/search?keyword=${kw}`);
      const products = res.data || [];
      setOptions(products.map((p: any) => ({
        value: p._id,
        label: (
          <div className="flex justify-between text-xs">
            <span>{p.name}</span>
            <span className="text-gray-400">{p.sku} — {formatPrice(p.pricing?.retailPrice)}</span>
          </div>
        ),
        product: p,
      })));
    } catch { setOptions([]); }
  };

  const addProduct = (productId: string, opt: any) => {
    const p = opt.product;
    const existing = items.find((i) => i.productId === productId);
    if (existing) {
      onChange(items.map((i) => i.productId === productId
        ? { ...i, quantity: i.quantity + 1, subtotal: (i.quantity + 1) * i.price }
        : i
      ));
    } else {
      onChange([...items, {
        productId,
        productName: p.name,
        sku: p.sku,
        price: p.pricing?.retailPrice || 0,
        quantity: 1,
        subtotal: p.pricing?.retailPrice || 0,
      }]);
    }
    setKeyword('');
    setOptions([]);
  };

  const updateItem = (idx: number, field: 'quantity' | 'price', value: number) => {
    onChange(items.map((item, i) => {
      if (i !== idx) return item;
      const updated = { ...item, [field]: value };
      updated.subtotal = updated.price * updated.quantity;
      return updated;
    }));
  };

  const removeItem = (idx: number) => {
    onChange(items.filter((_, i) => i !== idx));
  };

  const subtotal = items.reduce((s, i) => s + (i.subtotal || 0), 0);

  return (
    <div>
      {/* Tìm và thêm sản phẩm */}
      <div className="mb-3">
        <AutoComplete
          style={{ width: '100%' }}
          options={options}
          onSearch={searchProducts}
          onSelect={addProduct}
          value={keyword}
          onChange={setKeyword}
          placeholder="🔍 Tìm sản phẩm để thêm vào đơn..."
        />
      </div>

      {/* Bảng sản phẩm */}
      <div className="border rounded-lg overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50">
            <tr>
              <th className="text-left py-2 px-3">Sản phẩm</th>
              <th className="text-center py-2 px-2 w-24">Đơn giá</th>
              <th className="text-center py-2 px-2 w-16">SL</th>
              <th className="text-right py-2 px-3 w-28">Thành tiền</th>
              <th className="w-8"></th>
            </tr>
          </thead>
          <tbody>
            {items.map((item, idx) => (
              <tr key={idx} className="border-t hover:bg-gray-50">
                <td className="py-2 px-3">
                  <div className="font-medium text-xs">{item.productName}</div>
                  <div className="text-xs text-gray-400">{item.sku}</div>
                </td>
                <td className="py-1 px-2">
                  <InputNumber
                    size="small"
                    min={0}
                    value={item.price}
                    onChange={(v) => updateItem(idx, 'price', v || 0)}
                    formatter={(v) => `${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, '.')}
                    parser={(v) => Number(v!.replace(/\./g, ''))}
                    style={{ width: '100%' }}
                    className="text-xs"
                  />
                </td>
                <td className="py-1 px-2">
                  <InputNumber
                    size="small"
                    min={1}
                    value={item.quantity}
                    onChange={(v) => updateItem(idx, 'quantity', v || 1)}
                    style={{ width: '100%' }}
                  />
                </td>
                <td className="py-2 px-3 text-right font-semibold text-xs">
                  {formatPrice(item.subtotal)}
                </td>
                <td className="py-2 px-1 text-center">
                  <Button
                    size="small"
                    danger
                    type="text"
                    icon={<DeleteOutlined />}
                    onClick={() => removeItem(idx)}
                  />
                </td>
              </tr>
            ))}
            {items.length === 0 && (
              <tr><td colSpan={5} className="text-center py-4 text-gray-400 text-xs">Chưa có sản phẩm nào</td></tr>
            )}
          </tbody>
          <tfoot className="bg-gray-50 border-t">
            <tr>
              <td colSpan={3} className="py-2 px-3 text-right text-sm text-gray-500">Tạm tính:</td>
              <td className="py-2 px-3 text-right font-bold text-sm">{formatPrice(subtotal)}</td>
              <td></td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}

// ─── Main Page ───────────────────────────────────────────────────────────────
export default function InvoicesPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [channelFilter, setChannelFilter] = useState('');
  const [payFilter, setPayFilter] = useState('');
  const [detail, setDetail] = useState<any>(null);
  const [editMode, setEditMode] = useState(false);
  const [editForm] = Form.useForm();
  const [editItems, setEditItems] = useState<any[]>([]);
  const [editDiscount, setEditDiscount] = useState(0);
  const [editShipping, setEditShipping] = useState(0);
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['invoices', page, search, channelFilter, payFilter],
    queryFn: () =>
      api.get(`/invoices?page=${page}&limit=15${search ? `&keyword=${search}` : ''}${channelFilter ? `&channel=${channelFilter}` : ''}${payFilter ? `&paymentStatus=${payFilter}` : ''}`).then((r) => r.data),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, values }: any) => api.patch(`/invoices/${id}`, values).then((r) => r.data),
    onSuccess: (res) => {
      toast.success('Đã cập nhật hóa đơn');
      setDetail(res);
      setEditMode(false);
      qc.invalidateQueries({ queryKey: ['invoices'] });
    },
    onError: (e: any) => toast.error(e.response?.data?.message || 'Lỗi cập nhật'),
  });

  const openEdit = (inv: any) => {
    setEditItems(inv.items?.map((i: any) => ({ ...i, productId: i.productId?._id || i.productId })) || []);
    setEditDiscount(inv.pricing?.discountAmount || 0);
    setEditShipping(inv.pricing?.shippingFee || 0);
    editForm.setFieldsValue({
      customerName: inv.customerInfo?.name || inv.customerId?.profile?.fullName || '',
      customerPhone: inv.customerInfo?.phone || inv.customerId?.phone || '',
      customerAddress: inv.customerInfo?.address || '',
      companyName: inv.customerInfo?.companyName || '',
      taxCode: inv.customerInfo?.taxCode || '',
      paymentMethod: inv.payment?.method || 'cash',
      paymentStatus: inv.payment?.status || 'paid',
      paidAmount: inv.payment?.paidAmount ?? inv.pricing?.total,
      note: inv.note || '',
    });
    setEditMode(true);
  };

  const handleEditSave = (values: any) => {
    const subtotal = editItems.reduce((s, i) => s + i.subtotal, 0);
    const total = subtotal - editDiscount + editShipping;
    const payload: any = {
      items: editItems.map((i) => ({
        productId: i.productId,
        productName: i.productName,
        sku: i.sku,
        price: i.price,
        quantity: i.quantity,
      })),
      pricing: { discountAmount: editDiscount, shippingFee: editShipping },
      customerInfo: {
        name: values.customerName,
        phone: values.customerPhone,
        address: values.customerAddress,
        companyName: values.companyName,
        taxCode: values.taxCode,
      },
      payment: {
        method: values.paymentMethod,
        status: values.paymentStatus,
        paidAmount: values.paymentStatus === 'paid' ? total : (values.paidAmount || 0),
      },
      note: values.note,
    };
    updateMutation.mutate({ id: detail._id, values: payload });
  };

  // Tính tổng tiền preview trong form sửa
  const editSubtotal = editItems.reduce((s, i) => s + (i.subtotal || 0), 0);
  const editTotal = editSubtotal - editDiscount + editShipping;

  const invoices = data?.items || [];
  const total = data?.total || 0;

  const paymentStatusWatch = Form.useWatch('paymentStatus', editForm);

  const columns = [
    {
      title: 'Mã đơn / Hóa đơn', dataIndex: 'orderCode', key: 'code',
      render: (c: string, r: any) => (
        <Button type="link" className="p-0 font-mono text-xs" onClick={() => { setDetail(r); setEditMode(false); }}>{c}</Button>
      ),
    },
    {
      title: 'Khách hàng', key: 'customer',
      render: (_: any, r: any) => {
        const name = r.customerId?.profile?.fullName || r.customerInfo?.name || 'Khách vãng lai';
        const phone = r.customerId?.phone || r.customerInfo?.phone;
        return (
          <div>
            <div className="text-sm font-medium">{name}</div>
            {phone && <div className="text-xs text-gray-400">{phone}</div>}
          </div>
        );
      },
    },
    {
      title: 'Kênh', dataIndex: 'channel', key: 'channel',
      render: (c: string) => <Tag color="purple">{c || 'website'}</Tag>,
    },
    {
      title: 'Thanh toán', key: 'payment',
      render: (_: any, r: any) => {
        const ps = PAYMENT_STATUS[r.payment?.status] || { label: r.payment?.status || '—', color: 'default' };
        return (
          <div>
            <div className="text-xs text-gray-500">{PAYMENT_LABELS[r.payment?.method] || r.payment?.method || '—'}</div>
            <Tag color={ps.color} className="text-xs mt-0.5">{ps.label}</Tag>
            {r.payment?.debtAmount > 0 && (
              <div className="text-xs text-red-500 font-semibold">Nợ: {formatPrice(r.payment.debtAmount)}</div>
            )}
          </div>
        );
      },
    },
    {
      title: 'Tổng tiền', key: 'total',
      render: (_: any, r: any) => <span className="font-semibold text-purple-700">{formatPrice(r.pricing?.total)}</span>,
    },
    {
      title: 'Ngày', dataIndex: 'createdAt', key: 'date',
      render: (d: string) => <span className="text-xs">{dayjs(d).format('DD/MM/YYYY HH:mm')}</span>,
    },
    {
      title: 'Thao tác', key: 'actions',
      render: (_: any, r: any) => (
        <Space size="small">
          <Button size="small" onClick={() => { setDetail(r); setEditMode(false); }}>Xem</Button>
          <Tooltip title="Chỉnh sửa">
            <Button size="small" icon={<EditOutlined />} onClick={() => { setDetail(r); openEdit(r); }} />
          </Tooltip>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-xl font-bold text-gray-800">🧾 Hóa đơn</h1>
      </div>

      <div className="flex flex-wrap gap-3 mb-4">
        <Input
          prefix={<SearchOutlined />}
          placeholder="Tìm mã đơn, tên, SĐT..."
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          allowClear style={{ width: 240 }}
        />
        <Select placeholder="Kênh bán hàng" allowClear style={{ width: 160 }}
          value={channelFilter || undefined} onChange={(v) => { setChannelFilter(v || ''); setPage(1); }}
          options={[
            { value: 'pos', label: '🏪 POS' },
            { value: 'wholesale', label: '📦 Bán sỉ' },
            { value: 'shopee', label: '🛒 Shopee' },
            { value: 'tiktok', label: '🎵 TikTok' },
            { value: 'lazada', label: '🔵 Lazada' },
            { value: 'website', label: '🌐 Website' },
          ]}
        />
        <Select placeholder="Trạng thái TT" allowClear style={{ width: 180 }}
          value={payFilter || undefined} onChange={(v) => { setPayFilter(v || ''); setPage(1); }}
          options={[
            { value: 'paid',    label: '✅ Đã thanh toán' },
            { value: 'partial', label: '🟡 Thanh toán 1 phần' },
            { value: 'unpaid',  label: '🔴 Chưa thanh toán' },
          ]}
        />
      </div>

      <Table
        dataSource={invoices} columns={columns} rowKey="_id" loading={isLoading}
        pagination={{ current: page, pageSize: 15, total, onChange: setPage, showTotal: (t) => `${t} hóa đơn` }}
        locale={{ emptyText: 'Chưa có hóa đơn' }} size="middle"
      />

      <Modal
        title={<span>🧾 Hóa đơn: <span className="font-mono text-purple-700">{detail?.orderCode}</span></span>}
        open={!!detail}
        onCancel={() => { setDetail(null); setEditMode(false); }}
        footer={null}
        width={700}
        destroyOnHidden
      >
        {detail && (
          <Tabs
            activeKey={editMode ? 'edit' : 'view'}
            onChange={(k) => { if (k === 'edit') openEdit(detail); else setEditMode(false); }}
            items={[
              // ── Tab xem ──────────────────────────────────────────────────
              {
                key: 'view',
                label: '📄 Xem hóa đơn',
                children: (
                  <div className="text-sm">
                    <div className="text-center mb-4 border-b pb-4">
                      <div className="text-xl font-bold text-purple-700">🌸 PERFUME SHOP</div>
                      <div className="text-gray-500 text-xs">Luxury Fragrance Store</div>
                      <div className="mt-2 font-semibold">HÓA ĐƠN BÁN HÀNG</div>
                      <div className="text-gray-500">Mã: {detail.orderCode}</div>
                    </div>
                    <Descriptions bordered size="small" column={2} className="mb-4">
                      <Descriptions.Item label="Ngày">{dayjs(detail.createdAt).format('DD/MM/YYYY HH:mm')}</Descriptions.Item>
                      <Descriptions.Item label="Kênh"><Tag color="purple">{detail.channel}</Tag></Descriptions.Item>
                      <Descriptions.Item label="Khách hàng" span={2}>
                        <div className="font-medium">{detail.customerId?.profile?.fullName || detail.customerInfo?.name || 'Khách vãng lai'}</div>
                        {(detail.customerId?.phone || detail.customerInfo?.phone) && <div className="text-xs text-gray-500">📞 {detail.customerId?.phone || detail.customerInfo?.phone}</div>}
                        {detail.customerInfo?.companyName && <div className="text-xs text-gray-500">🏢 {detail.customerInfo.companyName}{detail.customerInfo?.taxCode ? ` — MST: ${detail.customerInfo.taxCode}` : ''}</div>}
                        {detail.customerInfo?.address && <div className="text-xs text-gray-500">📍 {detail.customerInfo.address}</div>}
                      </Descriptions.Item>
                      <Descriptions.Item label="Hình thức TT">{PAYMENT_LABELS[detail.payment?.method] || detail.payment?.method || '—'}</Descriptions.Item>
                      <Descriptions.Item label="TT thanh toán">
                        {(() => { const ps = PAYMENT_STATUS[detail.payment?.status] || { label: detail.payment?.status, color: 'default' }; return <Tag color={ps.color}>{ps.label}</Tag>; })()}
                      </Descriptions.Item>
                      {detail.payment?.debtAmount > 0 && (
                        <Descriptions.Item label="Công nợ" span={2}>
                          <span className="text-red-600 font-semibold"><WarningOutlined className="mr-1" />
                            Còn nợ {formatPrice(detail.payment.debtAmount)}
                            {detail.payment?.paidAmount > 0 && ` (đã trả ${formatPrice(detail.payment.paidAmount)})`}
                          </span>
                        </Descriptions.Item>
                      )}
                      {detail.note && <Descriptions.Item label="Ghi chú" span={2}><span className="italic text-gray-600">{detail.note}</span></Descriptions.Item>}
                    </Descriptions>

                    <div className="font-semibold mb-2">Sản phẩm:</div>
                    <table className="w-full text-sm mb-3">
                      <thead><tr className="border-b bg-gray-50">
                        <th className="text-left py-1.5 px-2">Sản phẩm</th>
                        <th className="text-center py-1.5 px-2">SL</th>
                        <th className="text-right py-1.5 px-2">Đơn giá</th>
                        <th className="text-right py-1.5 px-2">Thành tiền</th>
                      </tr></thead>
                      <tbody>
                        {detail.items?.map((item: any, i: number) => (
                          <tr key={i} className="border-b hover:bg-gray-50">
                            <td className="py-1.5 px-2">{item.productName}</td>
                            <td className="text-center py-1.5 px-2">{item.quantity}</td>
                            <td className="text-right py-1.5 px-2">{formatPrice(item.price)}</td>
                            <td className="text-right py-1.5 px-2">{formatPrice(item.subtotal)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <Divider className="my-2" />
                    <div className="space-y-1 text-right text-sm">
                      <div className="flex justify-between"><span className="text-gray-500">Tạm tính:</span><span>{formatPrice(detail.pricing?.subtotal)}</span></div>
                      {detail.pricing?.discountAmount > 0 && <div className="flex justify-between text-green-600"><span>Giảm giá:</span><span>- {formatPrice(detail.pricing.discountAmount)}</span></div>}
                      {detail.pricing?.shippingFee > 0 && <div className="flex justify-between"><span className="text-gray-500">Phí vận chuyển:</span><span>{formatPrice(detail.pricing.shippingFee)}</span></div>}
                      {detail.pricing?.platformFee > 0 && <div className="flex justify-between text-amber-600"><span>Phí sàn ({detail.pricing.feeRate}%):</span><span>- {formatPrice(detail.pricing.platformFee)}</span></div>}
                      <div className="flex justify-between font-bold text-base border-t pt-2 mt-1">
                        <span>TỔNG CỘNG:</span><span className="text-purple-700">{formatPrice(detail.pricing?.total)}</span>
                      </div>
                    </div>
                    <div className="mt-4 flex justify-end gap-2 border-t pt-3">
                      <Button icon={<EditOutlined />} onClick={() => openEdit(detail)}>Chỉnh sửa</Button>
                      <Button type="primary" icon={<PrinterOutlined />} style={{ backgroundColor: '#6d28d9' }}
                        onClick={() => printInvoice(buildInvoiceHtml(detail))}>In hóa đơn</Button>
                    </div>
                  </div>
                ),
              },

              // ── Tab sửa ──────────────────────────────────────────────────
              {
                key: 'edit',
                label: <span><EditOutlined /> Chỉnh sửa</span>,
                children: (
                  <Form form={editForm} layout="vertical" onFinish={handleEditSave}>
                    {/* Sản phẩm */}
                    <div className="font-semibold text-gray-700 mb-2">Danh sách sản phẩm</div>
                    <EditableItems items={editItems} onChange={setEditItems} />

                    {/* Phí & giảm giá */}
                    <div className="grid grid-cols-2 gap-x-4 mt-3">
                      <div>
                        <label className="text-xs text-gray-500 block mb-1">Giảm giá (đ)</label>
                        <InputNumber
                          style={{ width: '100%' }}
                          min={0}
                          value={editDiscount}
                          onChange={(v) => setEditDiscount(v || 0)}
                          formatter={(v) => `${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, '.')}
                          parser={(v) => Number(v!.replace(/\./g, ''))}
                        />
                      </div>
                      <div>
                        <label className="text-xs text-gray-500 block mb-1">Phí vận chuyển (đ)</label>
                        <InputNumber
                          style={{ width: '100%' }}
                          min={0}
                          value={editShipping}
                          onChange={(v) => setEditShipping(v || 0)}
                          formatter={(v) => `${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, '.')}
                          parser={(v) => Number(v!.replace(/\./g, ''))}
                        />
                      </div>
                    </div>

                    {/* Tổng tiền preview */}
                    <div className="bg-purple-50 border border-purple-200 rounded-lg p-3 mt-3 text-sm">
                      <div className="flex justify-between text-gray-500"><span>Tạm tính:</span><span>{formatPrice(editSubtotal)}</span></div>
                      {editDiscount > 0 && <div className="flex justify-between text-green-600"><span>Giảm giá:</span><span>- {formatPrice(editDiscount)}</span></div>}
                      {editShipping > 0 && <div className="flex justify-between text-gray-500"><span>Phí ship:</span><span>{formatPrice(editShipping)}</span></div>}
                      <div className="flex justify-between font-bold text-base border-t mt-1 pt-1">
                        <span>TỔNG CỘNG:</span><span className="text-purple-700">{formatPrice(editTotal)}</span>
                      </div>
                    </div>

                    <Divider className="my-3" />

                    {/* Thông tin khách hàng */}
                    <div className="font-semibold text-gray-700 mb-2">Thông tin khách hàng</div>
                    <div className="grid grid-cols-2 gap-x-4">
                      <Form.Item name="customerName" label="Tên khách hàng"><Input placeholder="Nguyễn Văn A" /></Form.Item>
                      <Form.Item name="customerPhone" label="Số điện thoại"><Input placeholder="0901234567" /></Form.Item>
                      <Form.Item name="customerAddress" label="Địa chỉ" className="col-span-2"><Input placeholder="123 Đường Lê Lợi, Q.1, TP.HCM" /></Form.Item>
                      <Form.Item name="companyName" label="Tên công ty"><Input placeholder="Công ty TNHH ABC" /></Form.Item>
                      <Form.Item name="taxCode" label="Mã số thuế"><Input placeholder="0123456789" /></Form.Item>
                    </div>

                    <Divider className="my-3" />

                    {/* Thanh toán */}
                    <div className="font-semibold text-gray-700 mb-2">Thông tin thanh toán</div>
                    <div className="grid grid-cols-2 gap-x-4">
                      <Form.Item name="paymentMethod" label="Hình thức thanh toán">
                        <Select options={[
                          { value: 'cash', label: 'Tiền mặt' },
                          { value: 'bank_transfer', label: 'Chuyển khoản' },
                          { value: 'vnpay', label: 'VNPay' },
                          { value: 'cod', label: 'COD' },
                          { value: 'platform', label: 'Thanh toán sàn' },
                        ]} />
                      </Form.Item>
                      <Form.Item name="paymentStatus" label="Trạng thái thanh toán">
                        <Select options={[
                          { value: 'paid',    label: '✅ Đã thanh toán đủ' },
                          { value: 'partial', label: '🟡 Thanh toán 1 phần' },
                          { value: 'unpaid',  label: '🔴 Chưa thanh toán' },
                        ]} />
                      </Form.Item>
                      {(paymentStatusWatch === 'partial' || paymentStatusWatch === 'unpaid') && (
                        <Form.Item name="paidAmount" label={`Số tiền đã trả (tổng: ${formatPrice(editTotal)})`} className="col-span-2">
                          <InputNumber style={{ width: '100%' }} min={0} max={editTotal}
                            formatter={(v) => `${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, '.')}
                            parser={(v) => Number(v!.replace(/\./g, ''))} suffix="đ" />
                        </Form.Item>
                      )}
                    </div>

                    <Form.Item name="note" label="Ghi chú nội bộ">
                      <Input.TextArea rows={2} placeholder="Ghi chú về đơn hàng..." />
                    </Form.Item>

                    <div className="flex justify-end gap-2 pt-2 border-t">
                      <Button onClick={() => setEditMode(false)}>Hủy</Button>
                      <Button type="primary" htmlType="submit" loading={updateMutation.isPending}
                        icon={<CheckCircleOutlined />} style={{ backgroundColor: '#16a34a' }}>
                        Lưu thay đổi
                      </Button>
                    </div>
                  </Form>
                ),
              },
            ]}
          />
        )}
      </Modal>
    </div>
  );
}
