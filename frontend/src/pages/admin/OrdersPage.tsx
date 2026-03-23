import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Table, Tag, Button, Modal, Descriptions, Steps, Divider,
  Form, Input, Tabs, Popconfirm, Timeline, Space, Badge,
} from 'antd';
import {
  CheckOutlined, CarOutlined, InboxOutlined, CloseOutlined,
  TrophyOutlined, BankOutlined, SearchOutlined, ReloadOutlined,
  RollbackOutlined,
} from '@ant-design/icons';
import api, { formatPrice } from '../../services/api';
import dayjs from 'dayjs';
import toast from 'react-hot-toast';

const STATUS_LABELS: Record<string, string> = {
  pending: 'Chờ xác nhận', confirmed: 'Đã xác nhận', packing: 'Đóng gói',
  shipping: 'Đang giao', completed: 'Hoàn thành', cancelled: 'Đã hủy',
  returning: 'Đang hoàn',
};
const STATUS_COLORS: Record<string, string> = {
  pending: 'orange', confirmed: 'blue', packing: 'cyan',
  shipping: 'purple', completed: 'green', cancelled: 'red', returning: 'volcano',
};
const STATUS_FLOW = ['pending', 'confirmed', 'packing', 'shipping', 'completed'];

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  cod: 'Tiền mặt (COD)',
  bank_transfer: 'Chuyển khoản',
  vnpay: 'VNPay',
  cash: 'Tiền mặt',
};

// Các bước chuyển trạng thái hợp lệ
const NEXT_TRANSITIONS: Record<string, { status: string; label: string; icon: React.ReactNode; danger?: boolean; color?: string }[]> = {
  pending: [
    { status: 'confirmed', label: 'Xác nhận đơn', icon: <CheckOutlined /> },
    { status: 'cancelled', label: 'Hủy đơn', icon: <CloseOutlined />, danger: true },
  ],
  confirmed: [
    { status: 'packing', label: 'Bắt đầu đóng gói', icon: <InboxOutlined /> },
    { status: 'cancelled', label: 'Hủy đơn', icon: <CloseOutlined />, danger: true },
  ],
  packing: [
    { status: 'shipping', label: 'Bàn giao vận chuyển', icon: <CarOutlined /> },
    { status: 'cancelled', label: 'Hủy đơn', icon: <CloseOutlined />, danger: true },
  ],
  shipping: [
    { status: 'completed', label: 'Giao thành công', icon: <TrophyOutlined />, color: '#059669' },
    { status: 'returning', label: 'Hoàn hàng', icon: <ReloadOutlined />, danger: true },
  ],
  returning: [
    { status: 'cancelled', label: 'Xác nhận hoàn', icon: <CloseOutlined />, danger: true },
  ],
};

export default function AdminOrdersPage() {
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [detailId, setDetailId] = useState<string | null>(null);
  const [statusForm] = Form.useForm();
  const [bankForm] = Form.useForm();
  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [pendingTransition, setPendingTransition] = useState<{ status: string; label: string } | null>(null);
  const [bankModalOpen, setBankModalOpen] = useState(false);
  const queryClient = useQueryClient();

  // Danh sách đơn
  const { data, isLoading } = useQuery({
    queryKey: ['admin-orders', statusFilter, page, search],
    queryFn: () =>
      api.get(`/orders?page=${page}&limit=15${statusFilter ? `&status=${statusFilter}` : ''}${search ? `&keyword=${search}` : ''}`).then((r) => r.data),
  });

  // Chi tiết đơn (luôn refetch sau khi cập nhật)
  const { data: detailData, isLoading: detailLoading, refetch: refetchDetail } = useQuery({
    queryKey: ['admin-order-detail', detailId],
    queryFn: () => api.get(`/orders/${detailId}`).then((r) => r.data),
    enabled: !!detailId,
  });

  const updateStatusMutation = useMutation({
    mutationFn: ({ id, status, note }: any) => api.put(`/orders/${id}/status`, { status, note }),
    onSuccess: () => {
      toast.success('Đã cập nhật trạng thái');
      queryClient.invalidateQueries({ queryKey: ['admin-orders'] });
      refetchDetail();
      setStatusModalOpen(false);
      statusForm.resetFields();
    },
    onError: (err: any) => toast.error(err.response?.data?.error?.message || 'Lỗi'),
  });

  const confirmPaymentMutation = useMutation({
    mutationFn: ({ orderId, transactionId }: any) =>
      api.post('/payments/confirm', { orderId, transactionId }),
    onSuccess: () => {
      toast.success('Đã xác nhận thanh toán');
      queryClient.invalidateQueries({ queryKey: ['admin-orders'] });
      refetchDetail();
      setBankModalOpen(false);
      bankForm.resetFields();
    },
    onError: (err: any) => toast.error(err.response?.data?.error?.message || 'Lỗi'),
  });

  const orders = data?.items || [];
  const total = data?.total || 0;
  const detail = detailData;

  const openStatusModal = (transition: { status: string; label: string }) => {
    setPendingTransition(transition);
    statusForm.resetFields();
    setStatusModalOpen(true);
  };

  const handleStatusSubmit = (values: any) => {
    if (!detail || !pendingTransition) return;
    updateStatusMutation.mutate({ id: detail._id, status: pendingTransition.status, note: values.note || pendingTransition.label });
  };

  const columns = [
    {
      title: 'Mã đơn', dataIndex: 'orderCode', key: 'code',
      render: (c: string, r: any) => (
        <Button type="link" className="p-0 font-mono text-purple-700 font-semibold" onClick={() => setDetailId(r._id)}>
          {c}
        </Button>
      ),
    },
    {
      title: 'Kênh', dataIndex: 'channel', key: 'channel',
      render: (c: string) => (
        <Tag color={c === 'website' ? 'blue' : c === 'pos' ? 'green' : 'purple'}>{c.toUpperCase()}</Tag>
      ),
    },
    {
      title: 'Khách hàng', key: 'customer',
      render: (_: any, r: any) => (
        <div>
          <div className="font-medium text-sm">{r.customerInfo?.name || 'Khách vãng lai'}</div>
          <div className="text-xs text-gray-400">{r.customerInfo?.phone}</div>
        </div>
      ),
    },
    {
      title: 'Tổng tiền', key: 'total',
      render: (_: any, r: any) => (
        <span className="font-semibold text-purple-700">{formatPrice(r.pricing?.total)}</span>
      ),
    },
    {
      title: 'Thanh toán', key: 'payment',
      render: (_: any, r: any) => (
        <div className="space-y-1">
          <Tag color="default" className="text-xs">{PAYMENT_METHOD_LABELS[r.payment?.method] || r.payment?.method}</Tag>
          <br />
          <Tag color={r.payment?.status === 'paid' ? 'green' : 'orange'}>
            {r.payment?.status === 'paid' ? '✅ Đã TT' : '⏳ Chờ TT'}
          </Tag>
        </div>
      ),
    },
    {
      title: 'Trạng thái', dataIndex: 'status', key: 'status',
      render: (s: string) => <Tag color={STATUS_COLORS[s]}>{STATUS_LABELS[s] || s}</Tag>,
    },
    {
      title: 'Ngày đặt', dataIndex: 'createdAt', key: 'date',
      render: (d: string) => (
        <div className="text-xs">
          <div>{dayjs(d).format('DD/MM/YYYY')}</div>
          <div className="text-gray-400">{dayjs(d).format('HH:mm')}</div>
        </div>
      ),
    },
    {
      title: '', key: 'actions',
      render: (_: any, r: any) => (
        <Button size="small" onClick={() => setDetailId(r._id)}>Chi tiết</Button>
      ),
    },
  ];

  const tabItems = [
    { key: '', label: <span>Tất cả <Badge count={data?.total || 0} showZero style={{ backgroundColor: '#7c3aed' }} /></span> },
    ...Object.entries(STATUS_LABELS).map(([k, v]) => ({ key: k, label: v })),
  ];

  const transitions = detail ? (NEXT_TRANSITIONS[detail.status] || []) : [];

  return (
    <div>
      <h1 className="text-xl font-bold mb-4">Quản lý đơn hàng</h1>

      <Tabs
        activeKey={statusFilter}
        onChange={(k) => { setStatusFilter(k); setPage(1); }}
        items={tabItems}
        className="mb-3"
      />

      <div className="mb-4">
        <Input.Search
          placeholder="Tìm mã đơn, tên khách, SĐT..."
          className="w-72"
          prefix={<SearchOutlined />}
          onSearch={(v) => { setSearch(v); setPage(1); }}
          allowClear
        />
      </div>

      <Table
        dataSource={orders}
        columns={columns}
        rowKey="_id"
        loading={isLoading}
        pagination={{ current: page, pageSize: 15, total, onChange: setPage, showTotal: (t) => `${t} đơn hàng` }}
        scroll={{ x: 900 }}
        size="small"
      />

      {/* ── CHI TIẾT ĐƠN HÀNG ── */}
      <Modal
        title={
          <div className="flex items-center gap-3">
            <span className="font-mono font-bold">{detail?.orderCode}</span>
            {detail && <Tag color={STATUS_COLORS[detail.status]}>{STATUS_LABELS[detail.status]}</Tag>}
          </div>
        }
        open={!!detailId}
        onCancel={() => setDetailId(null)}
        footer={null}
        width={780}
        loading={detailLoading}
      >
        {detail && (
          <div className="space-y-4">
            {/* Progress bar */}
            {!['cancelled', 'returning'].includes(detail.status) && (
              <Steps
                size="small"
                current={STATUS_FLOW.indexOf(detail.status)}
                items={STATUS_FLOW.map((s) => ({ title: STATUS_LABELS[s] }))}
              />
            )}

            {/* Order info */}
            <Descriptions bordered size="small" column={2}>
              <Descriptions.Item label="Kênh">{detail.channel?.toUpperCase()}</Descriptions.Item>
              <Descriptions.Item label="Ngày đặt">{dayjs(detail.createdAt).format('DD/MM/YYYY HH:mm')}</Descriptions.Item>
              <Descriptions.Item label="Khách hàng" span={2}>
                <span className="font-medium">{detail.customerInfo?.name}</span> — {detail.customerInfo?.phone}
                {detail.customerInfo?.email && <span className="text-gray-400 ml-2">({detail.customerInfo.email})</span>}
              </Descriptions.Item>
              <Descriptions.Item label="Giao đến" span={2}>
                {detail.shippingAddress?.street}, {detail.shippingAddress?.ward},{' '}
                {detail.shippingAddress?.district}, {detail.shippingAddress?.province}
              </Descriptions.Item>
              <Descriptions.Item label="Thanh toán">
                <Space>
                  <span>{PAYMENT_METHOD_LABELS[detail.payment?.method] || detail.payment?.method}</span>
                  <Tag color={detail.payment?.status === 'paid' ? 'green' : 'orange'}>
                    {detail.payment?.status === 'paid' ? '✅ Đã thanh toán' : '⏳ Chưa thanh toán'}
                  </Tag>
                </Space>
              </Descriptions.Item>
              <Descriptions.Item label="Mã GD">{detail.payment?.transactionId || '—'}</Descriptions.Item>
              {detail.note && (
                <Descriptions.Item label="Ghi chú" span={2}>{detail.note}</Descriptions.Item>
              )}
            </Descriptions>

            {/* Items */}
            <div>
              <div className="font-medium text-sm mb-2 text-gray-600">Sản phẩm</div>
              <div className="border rounded-lg overflow-hidden">
                {detail.items?.map((item: any, i: number) => (
                  <div key={i} className={`flex justify-between items-center px-3 py-2 text-sm ${i < detail.items.length - 1 ? 'border-b' : ''}`}>
                    <div>
                      <span className="font-medium">{item.productName}</span>
                      <span className="text-gray-400 ml-2 text-xs">({item.sku})</span>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className="text-gray-500">× {item.quantity}</span>
                      <span className="font-medium w-24 text-right">{formatPrice(item.subtotal)}</span>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-2 space-y-1 text-sm text-right pr-1">
                {detail.pricing?.shippingFee > 0 && (
                  <div className="text-gray-500">Phí ship: {formatPrice(detail.pricing.shippingFee)}</div>
                )}
                {detail.pricing?.discountAmount > 0 && (
                  <div className="text-green-600">Giảm giá: -{formatPrice(detail.pricing.discountAmount)}</div>
                )}
                <div className="font-bold text-base text-purple-700">Tổng: {formatPrice(detail.pricing?.total)}</div>
              </div>
            </div>

            <Divider className="my-2" />

            {/* Actions */}
            <div className="flex flex-wrap gap-2 items-center">
              {/* Status transitions */}
              {transitions.map((t) =>
                t.danger ? (
                  <Popconfirm
                    key={t.status}
                    title={`${t.label}?`}
                    description="Hành động này không thể hoàn tác."
                    onConfirm={() => openStatusModal(t)}
                  >
                    <Button danger size="small" icon={t.icon}>{t.label}</Button>
                  </Popconfirm>
                ) : (
                  <Button
                    key={t.status}
                    type="primary"
                    size="small"
                    icon={t.icon}
                    style={t.color ? { backgroundColor: t.color, borderColor: t.color } : { backgroundColor: '#7c3aed', borderColor: '#7c3aed' }}
                    onClick={() => openStatusModal(t)}
                  >
                    {t.label}
                  </Button>
                )
              )}

              {/* Confirm bank transfer payment */}
              {detail.payment?.method === 'bank_transfer' && detail.payment?.status !== 'paid' && (
                <Button
                  size="small"
                  icon={<BankOutlined />}
                  style={{ backgroundColor: '#0369a1', borderColor: '#0369a1', color: '#fff' }}
                  onClick={() => { bankForm.resetFields(); setBankModalOpen(true); }}
                >
                  Xác nhận đã nhận tiền CK
                </Button>
              )}
            </div>

            {/* ── PHIẾU HOÀN HÀNG ── */}
            {detail.returnSummary?.hasReturns && (
              <>
                <Divider className="my-2" />
                <div className="font-medium text-sm text-gray-600 mb-2 flex items-center gap-2">
                  <RollbackOutlined className="text-orange-500" />
                  Thông tin hoàn hàng
                </div>

                <div className="space-y-3">
                  {detail.returns?.map((ret: any, idx: number) => (
                    <div key={idx} className="border border-orange-200 rounded-lg p-3 bg-orange-50">
                      <div className="flex justify-between items-center mb-2">
                        <span className="font-mono font-semibold text-sm text-orange-700">{ret.returnCode}</span>
                        <Tag color={
                          ret.status === 'completed' ? 'green' :
                          ret.status === 'approved' ? 'blue' :
                          ret.status === 'rejected' ? 'red' : 'orange'
                        }>
                          {ret.status === 'completed' ? 'Đã hoàn' :
                           ret.status === 'approved' ? 'Đã duyệt' :
                           ret.status === 'rejected' ? 'Từ chối' : 'Chờ duyệt'}
                        </Tag>
                      </div>

                      {/* Danh sách sản phẩm hoàn */}
                      <div className="space-y-1 mb-2">
                        {ret.items?.map((item: any, i: number) => (
                          <div key={i} className="flex justify-between text-xs text-gray-600">
                            <span>{item.productName} <span className="text-gray-400">({item.sku})</span></span>
                            <span className="flex items-center gap-2">
                              <span>× {item.quantity}</span>
                              <Tag color={item.condition === 'good' ? 'green' : 'red'} className="text-xs m-0 leading-none">
                                {item.condition === 'good' ? 'Còn tốt' : 'Hỏng'}
                              </Tag>
                            </span>
                          </div>
                        ))}
                      </div>

                      <div className="flex justify-between items-center text-xs border-t border-orange-200 pt-2">
                        <span className="text-gray-500">{ret.note || ''}</span>
                        {ret.refundAmount > 0 && (
                          <span className="font-semibold text-red-600">
                            Hoàn tiền: -{formatPrice(ret.refundAmount)}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Tóm tắt hóa đơn sau hoàn */}
                <div className="mt-3 border rounded-lg p-3 bg-gray-50 text-sm space-y-1">
                  <div className="flex justify-between text-gray-600">
                    <span>Tổng hóa đơn gốc</span>
                    <span>{formatPrice(detail.pricing?.total)}</span>
                  </div>
                  <div className="flex justify-between text-red-500">
                    <span>Đã hoàn tiền</span>
                    <span>-{formatPrice(detail.returnSummary.totalRefunded)}</span>
                  </div>
                  <div className="flex justify-between font-bold text-base border-t pt-1 mt-1">
                    <span>Hóa đơn còn lại</span>
                    <span className={detail.returnSummary.remainingAmount === 0 ? 'text-green-600' : 'text-purple-700'}>
                      {formatPrice(detail.returnSummary.remainingAmount)}
                    </span>
                  </div>
                </div>
              </>
            )}

            {/* Status history */}
            {detail.statusHistory?.length > 0 && (
              <>
                <Divider className="my-2" />
                <div className="font-medium text-sm text-gray-600 mb-2">Lịch sử xử lý</div>
                <Timeline
                  mode="left"
                  items={[...detail.statusHistory].reverse().map((h: any) => ({
                    color: STATUS_COLORS[h.status] || 'gray',
                    label: <span className="text-xs text-gray-400">{dayjs(h.changedAt).format('DD/MM HH:mm')}</span>,
                    children: (
                      <div>
                        <Tag color={STATUS_COLORS[h.status]} className="mb-0.5">{STATUS_LABELS[h.status] || h.status}</Tag>
                        {h.note && <div className="text-xs text-gray-500 mt-0.5">{h.note}</div>}
                      </div>
                    ),
                  }))}
                />
              </>
            )}
          </div>
        )}
      </Modal>

      {/* ── ĐỔI TRẠNG THÁI + GHI CHÚ ── */}
      <Modal
        title={`${pendingTransition?.label} đơn hàng`}
        open={statusModalOpen}
        onCancel={() => setStatusModalOpen(false)}
        onOk={() => statusForm.submit()}
        confirmLoading={updateStatusMutation.isPending}
        okText="Xác nhận"
        cancelText="Hủy"
        okButtonProps={pendingTransition?.status === 'cancelled' || pendingTransition?.status === 'returning'
          ? { danger: true }
          : { style: { backgroundColor: '#7c3aed', borderColor: '#7c3aed' } }
        }
      >
        <Form form={statusForm} layout="vertical" onFinish={handleStatusSubmit}>
          <Form.Item
            name="note"
            label="Ghi chú (tuỳ chọn)"
          >
            <Input.TextArea
              rows={3}
              placeholder={`Ví dụ: ${pendingTransition?.status === 'shipping' ? 'Giao GHTK, mã vận đơn ABC123' : pendingTransition?.status === 'cancelled' ? 'Lý do hủy đơn...' : 'Ghi chú thêm...'}`}
            />
          </Form.Item>
        </Form>
      </Modal>

      {/* ── XÁC NHẬN CHUYỂN KHOẢN ── */}
      <Modal
        title="Xác nhận đã nhận tiền chuyển khoản"
        open={bankModalOpen}
        onCancel={() => setBankModalOpen(false)}
        onOk={() => bankForm.submit()}
        confirmLoading={confirmPaymentMutation.isPending}
        okText="Xác nhận đã nhận"
        cancelText="Hủy"
        okButtonProps={{ style: { backgroundColor: '#0369a1', borderColor: '#0369a1' } }}
      >
        <p className="text-sm text-gray-600 mb-3">
          Nhập mã giao dịch hoặc thông tin chuyển khoản để xác nhận đơn hàng <strong>{detail?.orderCode}</strong> — {formatPrice(detail?.pricing?.total)}.
        </p>
        <Form
          form={bankForm}
          layout="vertical"
          onFinish={(values) => confirmPaymentMutation.mutate({ orderId: detail?._id, transactionId: values.transactionId })}
        >
          <Form.Item
            name="transactionId"
            label="Mã giao dịch ngân hàng"
            rules={[{ required: true, message: 'Vui lòng nhập mã giao dịch' }]}
          >
            <Input placeholder="VD: FT24031200001234 hoặc số tham chiếu CK" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
