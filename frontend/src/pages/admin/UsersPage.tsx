import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Table, Tag, Input, Avatar, Button, Modal, Form, Select,
  Popconfirm, Descriptions, Statistic, Row, Col, Tabs,
  Space, Divider, Empty, InputNumber,
} from 'antd';
import {
  UserOutlined, LockOutlined, UnlockOutlined, PlusOutlined,
  EditOutlined, DeleteOutlined, StarOutlined, HistoryOutlined,
  HomeOutlined, PhoneOutlined, FileTextOutlined, DollarOutlined,
  WarningOutlined, CheckCircleOutlined,
} from '@ant-design/icons';
import api, { formatPrice } from '../../services/api';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import toast from 'react-hot-toast';
dayjs.extend(relativeTime);

const TIER_COLOR: Record<string, string> = { bronze: 'default', silver: 'default', gold: 'gold', diamond: 'blue' };
const TIER_LABEL: Record<string, string> = { bronze: '🥉 Đồng', silver: '🥈 Bạc', gold: '🥇 Vàng', diamond: '💎 Kim cương' };
const ORDER_STATUS: Record<string, { label: string; color: string }> = {
  pending:    { label: 'Chờ xác nhận', color: 'default' },
  confirmed:  { label: 'Đã xác nhận',  color: 'blue' },
  packing:    { label: 'Đang đóng gói', color: 'cyan' },
  shipping:   { label: 'Đang giao',    color: 'orange' },
  completed:  { label: 'Hoàn thành',   color: 'success' },
  cancelled:  { label: 'Đã hủy',       color: 'error' },
  returning:  { label: 'Trả hàng',     color: 'warning' },
};

// ─── Customer Detail Modal ─────────────────────────────────────────────────
function CustomerDetail({ user, onClose, onUpdated }: { user: any; onClose: () => void; onUpdated: () => void }) {
  const [activeTab, setActiveTab] = useState('info');
  const [infoForm] = Form.useForm();
  const [addrForm] = Form.useForm();
  const [editingAddr, setEditingAddr] = useState<any>(null);
  const [addrModalOpen, setAddrModalOpen] = useState(false);
  const [orderPage, setOrderPage] = useState(1);
  const [payDebtOrder, setPayDebtOrder] = useState<any>(null);
  const [payDebtForm] = Form.useForm();
  const qc = useQueryClient();

  // Fetch fresh user data
  const { data: userData, refetch: refetchUser } = useQuery({
    queryKey: ['customer-detail', user._id],
    queryFn: () => api.get(`/users/${user._id}`).then((r) => r.data),
  });
  const u = userData || user;

  // Sync form khi userData load xong (initialValues chỉ áp dụng 1 lần khi mount)
  useEffect(() => {
    if (u) {
      infoForm.setFieldsValue({
        fullName: u?.profile?.fullName || '',
        phone: u?.profile?.phone || u?.phone || '',
        gender: u?.profile?.gender || undefined,
        dateOfBirth: u?.profile?.dateOfBirth ? dayjs(u.profile.dateOfBirth).format('YYYY-MM-DD') : '',
        adminNote: u?.adminNote || '',
      });
    }
  }, [u?._id, userData]);

  // Loyalty
  const { data: loyalty } = useQuery({
    queryKey: ['customer-loyalty', user._id],
    queryFn: () => api.get(`/loyalty/admin/user?userId=${user._id}`).then((r) => r.data).catch(() => null),
  });

  // Orders — fetch ngay từ đầu, không chờ click tab
  const { data: ordersData, isLoading: ordersLoading, isError: ordersError } = useQuery({
    queryKey: ['customer-orders', user._id, orderPage],
    queryFn: () => api.get(`/users/${user._id}/orders?page=${orderPage}&limit=8`).then((r) => r.data),
    retry: 1,
  });

  // Debt
  const { data: debtData, isLoading: debtLoading, refetch: refetchDebt } = useQuery({
    queryKey: ['customer-debt', user._id],
    queryFn: () => api.get(`/users/${user._id}/debt`).then((r) => r.data),
    retry: 1,
  });

  const updateMutation = useMutation({
    mutationFn: (values: any) => api.patch(`/users/${user._id}/info`, values).then((r) => r.data),
    onSuccess: () => {
      toast.success('Đã lưu thông tin');
      refetchUser();
      qc.invalidateQueries({ queryKey: ['admin-customers'] });
      onUpdated();
    },
    onError: (e: any) => toast.error(e.response?.data?.message || 'Lỗi cập nhật'),
  });

  const addAddrMutation = useMutation({
    mutationFn: (values: any) => api.post(`/users/${user._id}/addresses`, values).then((r) => r.data),
    onSuccess: () => { toast.success('Đã thêm địa chỉ'); refetchUser(); setAddrModalOpen(false); addrForm.resetFields(); },
    onError: (e: any) => toast.error(e.response?.data?.message || 'Lỗi'),
  });

  const updateAddrMutation = useMutation({
    mutationFn: ({ addressId, values }: any) =>
      api.patch(`/users/${user._id}/addresses/${addressId}`, values).then((r) => r.data),
    onSuccess: () => { toast.success('Đã cập nhật địa chỉ'); refetchUser(); setAddrModalOpen(false); addrForm.resetFields(); setEditingAddr(null); },
    onError: (e: any) => toast.error(e.response?.data?.message || 'Lỗi'),
  });

  const payDebtMutation = useMutation({
    mutationFn: ({ orderId, values }: any) =>
      api.patch(`/orders/${orderId}/pay-debt`, values).then((r) => r.data),
    onSuccess: () => {
      toast.success('Ghi nhận thanh toán thành công');
      setPayDebtOrder(null);
      payDebtForm.resetFields();
      refetchDebt();
      qc.invalidateQueries({ queryKey: ['customer-orders', user._id] });
      qc.invalidateQueries({ queryKey: ['admin-customers'] });
    },
    onError: (e: any) => toast.error(e.response?.data?.message || 'Lỗi'),
  });

  const deleteAddrMutation = useMutation({
    mutationFn: (addressId: string) => api.delete(`/users/${user._id}/addresses/${addressId}`).then((r) => r.data),
    onSuccess: () => { toast.success('Đã xóa địa chỉ'); refetchUser(); },
    onError: (e: any) => toast.error(e.response?.data?.message || 'Lỗi'),
  });

  const openAddAddr = () => {
    setEditingAddr(null);
    addrForm.resetFields();
    setAddrModalOpen(true);
  };

  const openEditAddr = (addr: any) => {
    setEditingAddr(addr);
    addrForm.setFieldsValue({
      label: addr.label,
      province: addr.province,
      district: addr.district,
      ward: addr.ward,
      street: addr.street,
      isDefault: addr.isDefault,
    });
    setAddrModalOpen(true);
  };

  const addresses: any[] = u?.address || [];
  const orders: any[] = ordersData?.items || [];

  return (
    <>
      <Tabs
        activeKey={activeTab}
        onChange={setActiveTab}
        size="small"
        items={[
          // ── Tab 1: Thông tin ──────────────────────────────────────────
          {
            key: 'info',
            label: <span><UserOutlined /> Thông tin</span>,
            children: (
              <Form
                form={infoForm}
                layout="vertical"
                initialValues={{
                  fullName: u?.profile?.fullName || '',
                  phone: u?.profile?.phone || u?.phone || '',
                  gender: u?.profile?.gender || undefined,
                  dateOfBirth: u?.profile?.dateOfBirth ? dayjs(u.profile.dateOfBirth).format('YYYY-MM-DD') : '',
                  adminNote: u?.adminNote || '',
                }}
                onFinish={updateMutation.mutate}
              >
                <div className="grid grid-cols-2 gap-x-4">
                  <Form.Item name="fullName" label="Họ và tên">
                    <Input prefix={<UserOutlined className="text-gray-400" />} placeholder="Nguyễn Văn A" />
                  </Form.Item>
                  <Form.Item name="phone" label="Số điện thoại">
                    <Input prefix={<PhoneOutlined className="text-gray-400" />} placeholder="0901234567" />
                  </Form.Item>
                  <Form.Item name="gender" label="Giới tính">
                    <Select allowClear placeholder="Chọn giới tính" options={[
                      { value: 'male', label: 'Nam' },
                      { value: 'female', label: 'Nữ' },
                      { value: 'other', label: 'Khác' },
                    ]} />
                  </Form.Item>
                  <Form.Item name="dateOfBirth" label="Ngày sinh">
                    <Input type="date" />
                  </Form.Item>
                </div>

                <Form.Item name="adminNote" label={<span><FileTextOutlined className="mr-1" />Ghi chú nội bộ (chỉ admin thấy)</span>}>
                  <Input.TextArea rows={3} placeholder="Ghi chú về khách hàng: VIP, ưu tiên, vấn đề đặc biệt..." />
                </Form.Item>

                <div className="bg-gray-50 rounded-lg p-3 mb-4 text-xs text-gray-500 space-y-1">
                  <div>📧 Email: <strong>{u?.email}</strong></div>
                  <div>📅 Đăng ký: {dayjs(u?.createdAt).format('DD/MM/YYYY HH:mm')}</div>
                  <div>🕐 Đăng nhập cuối: {u?.lastLoginAt ? dayjs(u.lastLoginAt).format('DD/MM/YYYY HH:mm') : '—'}</div>
                </div>

                <Button type="primary" htmlType="submit" loading={updateMutation.isPending}
                  style={{ backgroundColor: '#16a34a' }}>
                  Lưu thông tin
                </Button>
              </Form>
            ),
          },

          // ── Tab 2: Địa chỉ ───────────────────────────────────────────
          {
            key: 'addresses',
            label: <span><HomeOutlined /> Địa chỉ ({addresses.length})</span>,
            children: (
              <div>
                <div className="flex justify-between items-center mb-3">
                  <span className="text-sm text-gray-500">{addresses.length} địa chỉ đã lưu</span>
                  <Button type="primary" size="small" icon={<PlusOutlined />} onClick={openAddAddr}
                    style={{ backgroundColor: '#16a34a' }}>
                    Thêm địa chỉ
                  </Button>
                </div>

                {addresses.length === 0 ? (
                  <Empty description="Chưa có địa chỉ nào" image={Empty.PRESENTED_IMAGE_SIMPLE} />
                ) : (
                  <div className="space-y-3">
                    {addresses.map((addr: any) => (
                      <div key={addr._id} className={`border rounded-lg p-3 ${addr.isDefault ? 'border-green-300 bg-green-50' : 'border-gray-200'}`}>
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              {addr.isDefault && <Tag color="green" className="text-xs">Mặc định</Tag>}
                              {addr.label && <span className="text-xs font-semibold text-gray-600 bg-gray-100 px-2 py-0.5 rounded">{addr.label}</span>}
                            </div>
                            <div className="text-sm">{[addr.street, addr.ward, addr.district, addr.province].filter(Boolean).join(', ')}</div>
                          </div>
                          <Space size="small">
                            <Button size="small" icon={<EditOutlined />} onClick={() => openEditAddr(addr)} />
                            <Popconfirm title="Xóa địa chỉ này?" onConfirm={() => deleteAddrMutation.mutate(addr._id)}>
                              <Button size="small" danger icon={<DeleteOutlined />} />
                            </Popconfirm>
                          </Space>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ),
          },

          // ── Tab 3: Lịch sử giao dịch ─────────────────────────────────
          {
            key: 'orders',
            label: (
              <span>
                <HistoryOutlined /> Giao dịch
                {ordersData?.total > 0 && (
                  <span className="ml-1 bg-blue-100 text-blue-700 text-xs px-1.5 py-0.5 rounded-full">
                    {ordersData.total}
                  </span>
                )}
              </span>
            ),
            children: (
              <div>
                {ordersError ? (
                  <div className="text-center py-8 text-red-500">
                    <div className="text-lg mb-1">Không thể tải lịch sử đơn hàng</div>
                    <div className="text-xs text-gray-400">Kiểm tra kết nối và thử lại</div>
                  </div>
                ) : (
                  <>
                    {/* Thống kê nhanh */}
                    <div className="grid grid-cols-4 gap-2 mb-4">
                      <div className="bg-blue-50 rounded-lg p-3 text-center border border-blue-100">
                        <div className="text-2xl font-bold text-blue-700">
                          {ordersLoading ? '…' : (ordersData?.total || 0)}
                        </div>
                        <div className="text-xs text-gray-500">Tổng đơn</div>
                      </div>
                      <div className="bg-green-50 rounded-lg p-3 text-center border border-green-100">
                        <div className="text-sm font-bold text-green-700">
                          {ordersLoading ? '…' : formatPrice(ordersData?.totalSpent || 0)}
                        </div>
                        <div className="text-xs text-gray-500">Tổng chi tiêu</div>
                      </div>
                      <div className="bg-amber-50 rounded-lg p-3 text-center border border-amber-100">
                        <div className="text-2xl font-bold text-amber-700">{loyalty?.points ?? '—'}</div>
                        <div className="text-xs text-gray-500">Điểm tích lũy</div>
                      </div>
                      <div className={`rounded-lg p-3 text-center border ${debtData?.totalDebt > 0 ? 'bg-red-50 border-red-200' : 'bg-gray-50 border-gray-100'}`}>
                        <div className={`text-sm font-bold ${debtData?.totalDebt > 0 ? 'text-red-600' : 'text-gray-400'}`}>
                          {debtData ? formatPrice(debtData.totalDebt || 0) : '—'}
                        </div>
                        <div className="text-xs text-gray-500">Còn nợ</div>
                      </div>
                    </div>

                    <Table
                      rowKey="_id"
                      loading={ordersLoading}
                      dataSource={orders}
                      size="small"
                      locale={{ emptyText: <Empty description="Khách chưa có đơn hàng nào" image={Empty.PRESENTED_IMAGE_SIMPLE} /> }}
                      pagination={ordersData?.total > 8 ? {
                        current: orderPage,
                        total: ordersData.total,
                        pageSize: 8,
                        onChange: setOrderPage,
                        size: 'small',
                        showTotal: (t) => `${t} đơn`,
                      } : false}
                      columns={[
                        {
                          title: 'Mã đơn', dataIndex: 'orderCode', width: 140,
                          render: (v: string) => <span className="font-mono text-xs text-purple-700 font-semibold">{v}</span>,
                        },
                        {
                          title: 'Sản phẩm', dataIndex: 'items',
                          render: (items: any[]) => (
                            <div className="text-xs text-gray-600">
                              {items?.slice(0, 2).map((i: any, idx: number) => (
                                <div key={idx} className="truncate max-w-[180px]">{i.productName} ×{i.quantity}</div>
                              ))}
                              {items?.length > 2 && <div className="text-gray-400">+{items.length - 2} sản phẩm khác</div>}
                            </div>
                          ),
                        },
                        {
                          title: 'Tổng tiền', dataIndex: ['pricing', 'total'], width: 110,
                          render: (v: number) => <span className="font-semibold text-sm">{formatPrice(v)}</span>,
                        },
                        {
                          title: 'Trạng thái', dataIndex: 'status', width: 120,
                          render: (s: string) => {
                            const st = ORDER_STATUS[s] || { label: s, color: 'default' };
                            return <Tag color={st.color} className="text-xs">{st.label}</Tag>;
                          },
                        },
                        {
                          title: 'Kênh', dataIndex: 'channel', width: 80,
                          render: (c: string) => <Tag className="text-xs">{c}</Tag>,
                        },
                        {
                          title: 'Ngày đặt', dataIndex: 'createdAt', width: 110,
                          render: (d: string) => <span className="text-xs">{dayjs(d).format('DD/MM/YY HH:mm')}</span>,
                        },
                      ]}
                    />
                  </>
                )}
              </div>
            ),
          },

          // ── Tab 4: Công nợ ───────────────────────────────────────────
          {
            key: 'debt',
            label: (
              <span>
                <DollarOutlined /> Công nợ
                {debtData?.count > 0 && (
                  <span className="ml-1 bg-red-100 text-red-600 text-xs px-1.5 py-0.5 rounded-full font-semibold">
                    {debtData.count}
                  </span>
                )}
              </span>
            ),
            children: (
              <div>
                {/* Tổng quan công nợ */}
                <div className="grid grid-cols-3 gap-3 mb-4">
                  <div className={`rounded-lg p-4 text-center border ${debtData?.totalDebt > 0 ? 'bg-red-50 border-red-200' : 'bg-green-50 border-green-200'}`}>
                    <div className={`text-xl font-bold ${debtData?.totalDebt > 0 ? 'text-red-600' : 'text-green-600'}`}>
                      {debtLoading ? '…' : formatPrice(debtData?.totalDebt || 0)}
                    </div>
                    <div className="text-xs text-gray-500 mt-1">Tổng còn nợ</div>
                    {debtData?.totalDebt > 0
                      ? <WarningOutlined className="text-red-400 mt-1" />
                      : <CheckCircleOutlined className="text-green-400 mt-1" />
                    }
                  </div>
                  <div className="bg-blue-50 border border-blue-100 rounded-lg p-4 text-center">
                    <div className="text-xl font-bold text-blue-600">
                      {debtLoading ? '…' : formatPrice(debtData?.totalPaid || 0)}
                    </div>
                    <div className="text-xs text-gray-500 mt-1">Đã thanh toán (đơn nợ)</div>
                  </div>
                  <div className="bg-gray-50 border rounded-lg p-4 text-center">
                    <div className="text-xl font-bold text-gray-700">
                      {debtLoading ? '…' : (debtData?.count || 0)}
                    </div>
                    <div className="text-xs text-gray-500 mt-1">Đơn chưa thanh toán đủ</div>
                  </div>
                </div>

                {/* Danh sách đơn có công nợ */}
                {debtLoading ? (
                  <div className="text-center py-6 text-gray-400">Đang tải...</div>
                ) : !debtData?.orders?.length ? (
                  <Empty
                    description={<span className="text-green-600 font-medium">Khách hàng không có công nợ</span>}
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                  />
                ) : (
                  <div className="space-y-3">
                    {debtData.orders.map((order: any) => {
                      const isPaid = order.payment?.status === 'paid';
                      const isPartial = order.payment?.status === 'partial';
                      const debt = order.payment?.debtAmount || 0;
                      const paid = order.payment?.paidAmount || 0;
                      const total = order.pricing?.total || 0;
                      const pct = total > 0 ? Math.round((paid / total) * 100) : 0;
                      return (
                        <div key={order._id} className="border border-red-200 rounded-lg p-3 bg-red-50">
                          <div className="flex justify-between items-start mb-2">
                            <div>
                              <span className="font-mono text-sm font-semibold text-purple-700">{order.orderCode}</span>
                              <Tag className="ml-2 text-xs">{order.channel}</Tag>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-xs text-gray-400">{dayjs(order.createdAt).format('DD/MM/YYYY HH:mm')}</span>
                              <Button
                                size="small"
                                type="primary"
                                style={{ backgroundColor: '#16a34a' }}
                                icon={<DollarOutlined />}
                                onClick={() => {
                                  setPayDebtOrder(order);
                                  payDebtForm.setFieldsValue({ amount: order.payment?.debtAmount, paymentMethod: 'cash' });
                                }}
                              >
                                Thanh toán
                              </Button>
                            </div>
                          </div>

                          {/* Thanh tiến độ thanh toán */}
                          <div className="mb-2">
                            <div className="flex justify-between text-xs mb-1">
                              <span className="text-gray-500">Tiến độ thanh toán</span>
                              <span className="font-medium">{pct}%</span>
                            </div>
                            <div className="w-full bg-gray-200 rounded-full h-2">
                              <div
                                className={`h-2 rounded-full ${pct >= 100 ? 'bg-green-500' : pct > 0 ? 'bg-orange-400' : 'bg-red-400'}`}
                                style={{ width: `${Math.min(pct, 100)}%` }}
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-3 gap-2 text-xs">
                            <div>
                              <div className="text-gray-400">Tổng đơn</div>
                              <div className="font-semibold">{formatPrice(total)}</div>
                            </div>
                            <div>
                              <div className="text-gray-400">Đã trả</div>
                              <div className="font-semibold text-green-600">{formatPrice(paid)}</div>
                            </div>
                            <div>
                              <div className="text-gray-400">Còn nợ</div>
                              <div className="font-bold text-red-600">{formatPrice(debt)}</div>
                            </div>
                          </div>

                          {/* Sản phẩm */}
                          <div className="mt-2 pt-2 border-t border-red-100 text-xs text-gray-500">
                            {order.items?.slice(0, 2).map((it: any, i: number) => (
                              <span key={i}>{i > 0 ? ' · ' : ''}{it.productName} ×{it.quantity}</span>
                            ))}
                            {order.items?.length > 2 && <span> · +{order.items.length - 2} khác</span>}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ),
          },

          // ── Tab 5: Tích điểm ──────────────────────────────────────────
          {
            key: 'loyalty',
            label: <span><StarOutlined /> Tích điểm</span>,
            children: loyalty ? (
              <div>
                <div className="text-center mb-4">
                  <Tag color={TIER_COLOR[loyalty.tier]} style={{ fontSize: 16, padding: '4px 16px' }}>
                    {TIER_LABEL[loyalty.tier] || loyalty.tier}
                  </Tag>
                </div>
                <Row gutter={12} className="mb-4">
                  {[
                    { title: 'Điểm hiện tại', value: loyalty.points || 0, color: '#d97706' },
                    { title: 'Tổng tích lũy', value: loyalty.totalEarned || 0, color: '#16a34a' },
                    { title: 'Đã sử dụng', value: loyalty.totalRedeemed || 0, color: '#7c3aed' },
                  ].map((s) => (
                    <Col span={8} key={s.title}>
                      <div className="bg-gray-50 rounded-lg p-3 text-center border">
                        <Statistic title={s.title} value={s.value} valueStyle={{ fontSize: 18, color: s.color }} />
                      </div>
                    </Col>
                  ))}
                </Row>
                <Descriptions size="small" bordered>
                  <Descriptions.Item label="Tổng chi tiêu" span={3}>
                    <span className="font-bold text-blue-700">{formatPrice(loyalty.totalSpent || 0)}</span>
                  </Descriptions.Item>
                </Descriptions>
                {loyalty.transactions?.length > 0 && (
                  <div className="mt-4">
                    <Divider>Lịch sử điểm gần đây</Divider>
                    <div className="space-y-2 max-h-48 overflow-y-auto">
                      {loyalty.transactions.slice(-10).reverse().map((t: any, i: number) => (
                        <div key={i} className="flex justify-between items-center text-sm border-b pb-1 last:border-0">
                          <div>
                            <span className={`font-medium ${t.type === 'earn' ? 'text-green-600' : 'text-red-500'}`}>
                              {t.type === 'earn' ? '+' : '-'}{t.points} điểm
                            </span>
                            <span className="text-gray-400 text-xs ml-2">{t.note}</span>
                          </div>
                          <span className="text-xs text-gray-400">{dayjs(t.createdAt).format('DD/MM/YY')}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <Empty description="Chưa có tài khoản tích điểm" image={Empty.PRESENTED_IMAGE_SIMPLE} />
            ),
          },
        ]}
      />

      {/* Modal thanh toán công nợ */}
      <Modal
        title={
          <div>
            <DollarOutlined className="mr-2 text-green-600" />
            Ghi nhận thanh toán công nợ
            {payDebtOrder && (
              <span className="ml-2 font-mono text-purple-700 text-sm">{payDebtOrder.orderCode}</span>
            )}
          </div>
        }
        open={!!payDebtOrder}
        onCancel={() => { setPayDebtOrder(null); payDebtForm.resetFields(); }}
        onOk={() => payDebtForm.submit()}
        confirmLoading={payDebtMutation.isPending}
        okText="Xác nhận thanh toán"
        okButtonProps={{ style: { backgroundColor: '#16a34a' } }}
      >
        {payDebtOrder && (
          <div className="mb-4 bg-red-50 border border-red-200 rounded-lg p-3 text-sm">
            <div className="flex justify-between mb-1">
              <span className="text-gray-500">Tổng đơn:</span>
              <span className="font-semibold">{formatPrice(payDebtOrder.pricing?.total || 0)}</span>
            </div>
            <div className="flex justify-between mb-1">
              <span className="text-gray-500">Đã thanh toán:</span>
              <span className="text-green-600 font-semibold">{formatPrice(payDebtOrder.payment?.paidAmount || 0)}</span>
            </div>
            <div className="flex justify-between font-bold text-base">
              <span className="text-red-600">Còn nợ:</span>
              <span className="text-red-600">{formatPrice(payDebtOrder.payment?.debtAmount || 0)}</span>
            </div>
          </div>
        )}
        <Form
          form={payDebtForm}
          layout="vertical"
          onFinish={(values) => payDebtMutation.mutate({ orderId: payDebtOrder._id, values })}
        >
          <Form.Item
            name="amount"
            label="Số tiền thanh toán"
            rules={[
              { required: true, message: 'Nhập số tiền' },
              { type: 'number', min: 1, message: 'Số tiền phải lớn hơn 0' },
            ]}
          >
            <InputNumber
              style={{ width: '100%' }}
              min={1}
              max={payDebtOrder?.payment?.debtAmount}
              formatter={(v) => `${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, '.')}
              parser={(v) => Number(v!.replace(/\./g, ''))}
              suffix="đ"
              placeholder="Nhập số tiền"
            />
          </Form.Item>
          <Form.Item name="paymentMethod" label="Hình thức thanh toán">
            <Select options={[
              { value: 'cash', label: 'Tiền mặt' },
              { value: 'bank_transfer', label: 'Chuyển khoản' },
            ]} />
          </Form.Item>
          <Form.Item name="note" label="Ghi chú">
            <Input placeholder="Ghi chú thanh toán (không bắt buộc)" />
          </Form.Item>
        </Form>
      </Modal>

      {/* Modal thêm/sửa địa chỉ */}
      <Modal
        title={editingAddr ? 'Sửa địa chỉ' : 'Thêm địa chỉ mới'}
        open={addrModalOpen}
        onCancel={() => { setAddrModalOpen(false); addrForm.resetFields(); setEditingAddr(null); }}
        onOk={() => addrForm.submit()}
        confirmLoading={addAddrMutation.isPending || updateAddrMutation.isPending}
        okText={editingAddr ? 'Lưu' : 'Thêm'}
      >
        <Form
          form={addrForm}
          layout="vertical"
          onFinish={(values) => {
            if (editingAddr) {
              updateAddrMutation.mutate({ addressId: editingAddr._id, values });
            } else {
              addAddrMutation.mutate(values);
            }
          }}
        >
          <div className="grid grid-cols-2 gap-x-4">
            <Form.Item name="label" label="Nhãn (Nhà, Cơ quan...)" className="col-span-2">
              <Input placeholder="Nhà riêng / Cơ quan / Kho..." />
            </Form.Item>
            <Form.Item name="province" label="Tỉnh/Thành phố" rules={[{ required: true, message: 'Nhập tỉnh/thành' }]}>
              <Input placeholder="TP. Hồ Chí Minh" />
            </Form.Item>
            <Form.Item name="district" label="Quận/Huyện" rules={[{ required: true, message: 'Nhập quận/huyện' }]}>
              <Input placeholder="Quận 1" />
            </Form.Item>
            <Form.Item name="ward" label="Phường/Xã">
              <Input placeholder="Phường Bến Nghé" />
            </Form.Item>
            <Form.Item name="street" label="Số nhà, tên đường" rules={[{ required: true, message: 'Nhập địa chỉ' }]}>
              <Input placeholder="123 Đường Lê Lợi" />
            </Form.Item>
          </div>
          <Form.Item name="isDefault" valuePropName="checked">
            <input type="checkbox" />
            <span className="text-sm ml-2">Đặt làm địa chỉ mặc định</span>
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}

// ─── Main Page ─────────────────────────────────────────────────────────────
export default function AdminUsersPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [selectedUser, setSelectedUser] = useState<any>(null);
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['admin-customers', page, search],
    queryFn: () =>
      api.get(`/users?page=${page}&limit=20&role=customer${search ? `&keyword=${search}` : ''}`).then((r) => r.data),
  });

  const { data: statsData } = useQuery({
    queryKey: ['user-stats'],
    queryFn: () => api.get('/users/stats').then((r) => r.data),
  });

  const toggleStatusMutation = useMutation({
    mutationFn: ({ id, isActive }: any) => api.patch(`/users/${id}/status`, { isActive }),
    onSuccess: (_, vars) => {
      toast.success(vars.isActive ? 'Đã mở khóa tài khoản' : 'Đã khóa tài khoản');
      queryClient.invalidateQueries({ queryKey: ['admin-customers'] });
    },
    onError: (err: any) => toast.error(err.response?.data?.message || 'Lỗi'),
  });

  const users = data?.items || [];
  const total = data?.total || 0;
  const stats = statsData;

  const columns = [
    {
      title: 'Khách hàng', key: 'user',
      render: (_: any, r: any) => (
        <div className="flex items-center gap-3">
          <Avatar size={36} icon={<UserOutlined />} style={{ backgroundColor: '#16a34a', flexShrink: 0 }}>
            {r.profile?.fullName?.charAt(0)?.toUpperCase()}
          </Avatar>
          <div>
            <div className="font-medium text-sm">{r.profile?.fullName || '—'}</div>
            <div className="text-xs text-gray-400">{r.email}</div>
            {r.adminNote && <div className="text-xs text-orange-500 italic truncate max-w-48">📝 {r.adminNote}</div>}
          </div>
        </div>
      ),
    },
    {
      title: 'SĐT', key: 'phone',
      render: (_: any, r: any) => r.profile?.phone || r.phone || <span className="text-gray-300">—</span>,
    },
    {
      title: 'Trạng thái', dataIndex: 'isActive', key: 'active',
      render: (a: boolean) => <Tag color={a ? 'green' : 'red'}>{a ? 'Hoạt động' : 'Đã khóa'}</Tag>,
    },
    {
      title: 'Công nợ', key: 'debt',
      render: (_: any, r: any) =>
        r._debtAmount > 0
          ? <span className="text-red-600 font-semibold text-xs">{formatPrice(r._debtAmount)}</span>
          : <span className="text-green-600 text-xs">—</span>,
    },
    {
      title: 'Đăng ký', dataIndex: 'createdAt',
      render: (d: string) => dayjs(d).format('DD/MM/YYYY'),
    },
    {
      title: 'Đăng nhập cuối', dataIndex: 'lastLoginAt',
      render: (d: string) => d ? dayjs(d).fromNow() : <span className="text-gray-300">—</span>,
    },
    {
      title: 'Thao tác', key: 'actions',
      render: (_: any, r: any) => (
        <Space>
          <Button size="small" icon={<EditOutlined />} onClick={(e) => { e.stopPropagation(); setSelectedUser(r); }}>
            Sửa
          </Button>
          <Popconfirm
            title={r.isActive ? 'Khóa tài khoản này?' : 'Mở khóa tài khoản?'}
            onConfirm={(e) => { e?.stopPropagation(); toggleStatusMutation.mutate({ id: r._id, isActive: !r.isActive }); }}
          >
            <Button size="small" danger={r.isActive} icon={r.isActive ? <LockOutlined /> : <UnlockOutlined />}
              onClick={(e) => e.stopPropagation()}>
              {r.isActive ? 'Khóa' : 'Mở khóa'}
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <div className="mb-5">
        <h1 className="text-xl font-bold">Quản lý khách hàng</h1>
        <p className="text-sm text-gray-400 mt-0.5">Danh sách tài khoản khách hàng đăng ký trên website</p>
      </div>

      {stats && (
        <Row gutter={12} className="mb-5">
          {[
            { title: 'Tổng khách hàng', value: stats.customers, color: '#16a34a' },
            { title: 'Hoạt động', value: stats.customers, color: '#2563eb' },
            { title: 'Nhân viên / Admin', value: stats.staff, color: '#d97706' },
          ].map((s) => (
            <Col span={8} key={s.title}>
              <div className="bg-white rounded-lg border p-3 text-center">
                <Statistic title={s.title} value={s.value} valueStyle={{ color: s.color, fontSize: 20 }} />
              </div>
            </Col>
          ))}
        </Row>
      )}

      <Input.Search
        placeholder="Tìm theo email, tên, SĐT..."
        className="w-72 mb-4"
        onSearch={(v) => { setSearch(v); setPage(1); }}
        allowClear
      />

      <Table
        dataSource={users}
        columns={columns}
        rowKey="_id"
        loading={isLoading}
        pagination={{ current: page, pageSize: 20, total, onChange: setPage, showTotal: (t) => `${t} khách hàng` }}
        scroll={{ x: 800 }}
        size="small"
        onRow={(r) => ({
          onClick: () => setSelectedUser(r),
          className: 'cursor-pointer hover:bg-green-50',
        })}
      />

      <Modal
        title={
          <div className="flex items-center gap-3">
            <Avatar size={40} icon={<UserOutlined />} style={{ backgroundColor: '#16a34a' }}>
              {selectedUser?.profile?.fullName?.charAt(0)?.toUpperCase()}
            </Avatar>
            <div>
              <div className="font-bold">{selectedUser?.profile?.fullName || selectedUser?.email}</div>
              <div className="text-xs text-gray-400">{selectedUser?.email}</div>
            </div>
          </div>
        }
        open={!!selectedUser}
        onCancel={() => setSelectedUser(null)}
        footer={null}
        width={640}
        destroyOnHidden
      >
        {selectedUser && (
          <CustomerDetail
            key={selectedUser._id}
            user={selectedUser}
            onClose={() => setSelectedUser(null)}
            onUpdated={() => queryClient.invalidateQueries({ queryKey: ['admin-customers'] })}
          />
        )}
      </Modal>
    </div>
  );
}
