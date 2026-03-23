import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Table, Tag, Button, Modal, Form, Input, InputNumber, Select,
  Descriptions, Divider, Space, Tabs, Alert, AutoComplete, Spin,
} from 'antd';
import {
  PlusOutlined, CheckOutlined, CloseOutlined, SearchOutlined,
  PlusCircleOutlined, DeleteOutlined, ShoppingOutlined,
} from '@ant-design/icons';
import api, { formatPrice } from '../../services/api';
import dayjs from 'dayjs';
import toast from 'react-hot-toast';

const TYPE_LABELS: Record<string, string> = {
  customer_return: 'Khách trả',
  supplier_return: 'Trả NCC',
};
const TYPE_COLORS: Record<string, string> = {
  customer_return: 'blue',
  supplier_return: 'orange',
};
const STATUS_LABELS: Record<string, string> = {
  pending: 'Chờ duyệt', approved: 'Đã duyệt', completed: 'Hoàn tất', rejected: 'Từ chối',
};
const STATUS_COLORS: Record<string, string> = {
  pending: 'orange', approved: 'blue', completed: 'green', rejected: 'red',
};
const CONDITION_LABELS: Record<string, string> = { good: 'Còn tốt', damaged: 'Hỏng/lỗi' };

export default function ReturnsPage() {
  const [page, setPage] = useState(1);
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [rejectModal, setRejectModal] = useState<any>(null);

  // State cho bước tìm đơn hàng
  const [orderSearch, setOrderSearch] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<any>(null);
  const [orderSearchLoading, setOrderSearchLoading] = useState(false);
  const [orderOptions, setOrderOptions] = useState<any[]>([]);

  const [form] = Form.useForm();
  const [rejectForm] = Form.useForm();
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['returns', page, typeFilter, statusFilter, search],
    queryFn: () =>
      api.get(
        `/returns?page=${page}&limit=15${typeFilter ? `&type=${typeFilter}` : ''}${statusFilter ? `&status=${statusFilter}` : ''}${search ? `&keyword=${search}` : ''}`
      ).then((r) => r.data),
  });

  const { data: detailData, isLoading: detailLoading, refetch: refetchDetail } = useQuery({
    queryKey: ['return-detail', detailId],
    queryFn: () => api.get(`/returns/${detailId}`).then((r) => r.data),
    enabled: !!detailId,
  });

  const { data: suppliersData } = useQuery({
    queryKey: ['suppliers-active'],
    queryFn: () => api.get('/suppliers?isActive=true&limit=100').then((r) => r.data),
  });

  const createMutation = useMutation({
    mutationFn: (values: any) => api.post('/returns', values),
    onSuccess: () => {
      toast.success('Đã tạo yêu cầu trả hàng');
      queryClient.invalidateQueries({ queryKey: ['returns'] });
      queryClient.invalidateQueries({ queryKey: ['admin-orders'] });
      closeCreateModal();
    },
    onError: (err: any) => toast.error(err.response?.data?.error?.message || 'Lỗi'),
  });

  const approveMutation = useMutation({
    mutationFn: (id: string) => api.put(`/returns/${id}/approve`),
    onSuccess: () => {
      toast.success('Đã duyệt yêu cầu trả hàng');
      queryClient.invalidateQueries({ queryKey: ['returns'] });
      refetchDetail();
    },
    onError: (err: any) => toast.error(err.response?.data?.error?.message || 'Lỗi'),
  });

  const completeMutation = useMutation({
    mutationFn: (id: string) => api.put(`/returns/${id}/complete`),
    onSuccess: () => {
      toast.success('Hoàn tất trả hàng — tồn kho và đơn hàng đã được cập nhật');
      queryClient.invalidateQueries({ queryKey: ['returns'] });
      queryClient.invalidateQueries({ queryKey: ['inventory'] });
      queryClient.invalidateQueries({ queryKey: ['admin-orders'] });
      refetchDetail();
    },
    onError: (err: any) => toast.error(err.response?.data?.error?.message || 'Lỗi'),
  });

  const rejectMutation = useMutation({
    mutationFn: ({ id, note }: any) => api.put(`/returns/${id}/reject`, { note }),
    onSuccess: () => {
      toast.success('Đã từ chối yêu cầu trả hàng');
      queryClient.invalidateQueries({ queryKey: ['returns'] });
      queryClient.invalidateQueries({ queryKey: ['admin-orders'] });
      refetchDetail();
      setRejectModal(null);
      rejectForm.resetFields();
    },
    onError: (err: any) => toast.error(err.response?.data?.error?.message || 'Lỗi'),
  });

  const returns = data?.items || [];
  const total = data?.total || 0;
  const detail = detailData;
  const suppliers = suppliersData?.items || [];

  const watchType = Form.useWatch('type', form);

  // Tìm đơn hàng theo keyword
  const searchOrders = async (keyword: string) => {
    if (!keyword || keyword.length < 2) { setOrderOptions([]); return; }
    setOrderSearchLoading(true);
    try {
      const res = await api.get(`/orders?keyword=${keyword}&limit=10&status=completed&status=returning&status=shipping`);
      const items = res.data?.items || [];
      setOrderOptions(items.map((o: any) => ({
        value: o._id,
        label: `${o.orderCode} — ${o.customerInfo?.name || 'Khách'} (${o.customerInfo?.phone || ''}) — ${o.status}`,
        order: o,
      })));
    } finally {
      setOrderSearchLoading(false);
    }
  };

  const handleOrderSelect = (_: string, option: any) => {
    const order = option.order;
    setSelectedOrder(order);
    form.setFieldValue('orderId', order._id);
    form.setFieldValue('customerId', order.customerId?._id || order.customerId || undefined);
    // Tự điền items từ đơn hàng
    const items = order.items.map((item: any) => ({
      productId: item.productId,
      productName: item.productName,
      sku: item.sku,
      quantity: item.quantity,
      condition: 'good',
      reason: '',
    }));
    form.setFieldValue('items', items);
  };

  const closeCreateModal = () => {
    setCreateOpen(false);
    setSelectedOrder(null);
    setOrderSearch('');
    setOrderOptions([]);
    form.resetFields();
  };

  const handleSubmit = (values: any) => {
    createMutation.mutate(values);
  };

  const tabItems = [
    { key: '', label: 'Tất cả' },
    { key: 'customer_return', label: 'Khách/sàn trả' },
    { key: 'supplier_return', label: 'Trả nhà cung cấp' },
  ];

  const columns = [
    {
      title: 'Mã phiếu',
      dataIndex: 'returnCode',
      key: 'returnCode',
      render: (code: string, r: any) => (
        <Button type="link" className="p-0 font-mono font-semibold text-purple-700" onClick={() => setDetailId(r._id)}>
          {code}
        </Button>
      ),
    },
    {
      title: 'Loại',
      dataIndex: 'type',
      key: 'type',
      render: (t: string) => <Tag color={TYPE_COLORS[t]}>{TYPE_LABELS[t] || t}</Tag>,
    },
    {
      title: 'Đơn hàng / NCC',
      key: 'ref',
      render: (_: any, r: any) => (
        <div className="text-sm">
          {r.type === 'customer_return' && r.orderId && (
            <div>
              <span className="font-mono text-purple-600 font-medium">{r.orderId?.orderCode}</span>
              <div className="text-xs text-gray-400">{r.orderId?.customerInfo?.name || '—'}</div>
            </div>
          )}
          {r.type === 'supplier_return' && (
            <div className="text-gray-600">{r.supplierId?.name || '—'}</div>
          )}
        </div>
      ),
    },
    {
      title: 'Số mặt hàng',
      key: 'items',
      render: (_: any, r: any) => `${r.items?.length || 0} SKU`,
    },
    {
      title: 'Hoàn tiền',
      dataIndex: 'refundAmount',
      key: 'refund',
      render: (v: number) => v > 0
        ? <span className="text-green-600 font-medium">{formatPrice(v)}</span>
        : <span className="text-gray-300">—</span>,
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      render: (s: string) => <Tag color={STATUS_COLORS[s]}>{STATUS_LABELS[s] || s}</Tag>,
    },
    {
      title: 'Ngày tạo',
      dataIndex: 'createdAt',
      key: 'date',
      render: (d: string) => (
        <div className="text-xs">
          <div>{dayjs(d).format('DD/MM/YYYY')}</div>
          <div className="text-gray-400">{dayjs(d).format('HH:mm')}</div>
        </div>
      ),
    },
    {
      title: '',
      key: 'actions',
      render: (_: any, r: any) => (
        <Button size="small" onClick={() => setDetailId(r._id)}>Chi tiết</Button>
      ),
    },
  ];

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-xl font-bold">Quản lý trả hàng</h1>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          style={{ backgroundColor: '#7c3aed', borderColor: '#7c3aed' }}
          onClick={() => { form.resetFields(); setCreateOpen(true); }}
        >
          Tạo phiếu trả hàng
        </Button>
      </div>

      <Tabs activeKey={typeFilter} onChange={(k) => { setTypeFilter(k); setPage(1); }} items={tabItems} className="mb-2" />

      <div className="flex gap-3 mb-4 flex-wrap">
        <Input.Search
          placeholder="Tìm mã phiếu..."
          className="w-64"
          prefix={<SearchOutlined />}
          onSearch={(v) => { setSearch(v); setPage(1); }}
          allowClear
        />
        <Select
          placeholder="Lọc trạng thái"
          allowClear
          className="w-44"
          onChange={(v) => { setStatusFilter(v || ''); setPage(1); }}
          options={Object.entries(STATUS_LABELS).map(([k, v]) => ({ value: k, label: v }))}
        />
      </div>

      <Table
        dataSource={returns}
        columns={columns}
        rowKey="_id"
        loading={isLoading}
        pagination={{ current: page, pageSize: 15, total, onChange: setPage, showTotal: (t) => `${t} phiếu` }}
        size="small"
        scroll={{ x: 880 }}
      />

      {/* ── CHI TIẾT PHIẾU TRẢ ── */}
      <Modal
        title={
          <div className="flex items-center gap-3 flex-wrap">
            <span className="font-mono font-bold">{detail?.returnCode}</span>
            {detail && <Tag color={TYPE_COLORS[detail.type]}>{TYPE_LABELS[detail.type]}</Tag>}
            {detail && <Tag color={STATUS_COLORS[detail.status]}>{STATUS_LABELS[detail.status]}</Tag>}
          </div>
        }
        open={!!detailId}
        onCancel={() => setDetailId(null)}
        footer={null}
        width={720}
        loading={detailLoading}
      >
        {detail && (
          <div className="space-y-4">
            {/* Đơn hàng gốc */}
            {detail.type === 'customer_return' && detail.orderId && (
              <div className="bg-purple-50 border border-purple-200 rounded-lg p-3">
                <div className="flex items-center gap-2 mb-2">
                  <ShoppingOutlined className="text-purple-600" />
                  <span className="font-medium text-purple-700">Đơn hàng gốc</span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div>
                    <span className="text-gray-500">Mã đơn: </span>
                    <span className="font-mono font-semibold text-purple-700">{detail.orderId.orderCode}</span>
                  </div>
                  <div>
                    <span className="text-gray-500">Trạng thái: </span>
                    <Tag color="volcano" className="text-xs">{detail.orderId.status}</Tag>
                  </div>
                  <div>
                    <span className="text-gray-500">Khách: </span>
                    <span className="font-medium">{detail.orderId.customerInfo?.name}</span>
                  </div>
                  <div>
                    <span className="text-gray-500">SĐT: </span>
                    <span>{detail.orderId.customerInfo?.phone}</span>
                  </div>
                  {detail.orderId.pricing?.total && (
                    <div>
                      <span className="text-gray-500">Tổng đơn: </span>
                      <span className="font-semibold text-purple-700">{formatPrice(detail.orderId.pricing.total)}</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {detail.type === 'supplier_return' && detail.supplierId && (
              <Descriptions bordered size="small" column={1}>
                <Descriptions.Item label="Nhà cung cấp">
                  <span className="font-medium">{detail.supplierId.name}</span>
                  <span className="text-gray-400 ml-2">({detail.supplierId.code})</span>
                </Descriptions.Item>
              </Descriptions>
            )}

            <Descriptions bordered size="small" column={2}>
              <Descriptions.Item label="Ngày tạo">
                {dayjs(detail.createdAt).format('DD/MM/YYYY HH:mm')}
              </Descriptions.Item>
              {detail.refundAmount > 0 && (
                <Descriptions.Item label="Hoàn tiền">
                  <span className="text-green-600 font-semibold">{formatPrice(detail.refundAmount)}</span>
                </Descriptions.Item>
              )}
              {detail.note && (
                <Descriptions.Item label="Ghi chú" span={2}>{detail.note}</Descriptions.Item>
              )}
              {detail.processedAt && (
                <Descriptions.Item label="Xử lý lúc">
                  {dayjs(detail.processedAt).format('DD/MM/YYYY HH:mm')}
                </Descriptions.Item>
              )}
            </Descriptions>

            {/* Hàng hóa trả */}
            <div>
              <div className="font-medium text-sm mb-2 text-gray-600">Hàng hóa trả</div>
              <div className="border rounded-lg overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="text-left px-3 py-2 font-medium text-gray-600">Sản phẩm</th>
                      <th className="text-center px-3 py-2 font-medium text-gray-600">SL</th>
                      <th className="text-center px-3 py-2 font-medium text-gray-600">Tình trạng</th>
                      <th className="text-left px-3 py-2 font-medium text-gray-600">Lý do</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.items?.map((item: any, i: number) => (
                      <tr key={i} className={i < detail.items.length - 1 ? 'border-b' : ''}>
                        <td className="px-3 py-2">
                          <div className="font-medium">{item.productName}</div>
                          <div className="text-xs text-gray-400">{item.sku}</div>
                        </td>
                        <td className="text-center px-3 py-2">{item.quantity}</td>
                        <td className="text-center px-3 py-2">
                          <Tag color={item.condition === 'good' ? 'green' : 'red'}>
                            {CONDITION_LABELS[item.condition] || item.condition}
                          </Tag>
                        </td>
                        <td className="px-3 py-2 text-gray-500 text-xs">{item.reason || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {detail.status === 'completed' && (
              <Alert
                type="success"
                showIcon
                message="Tồn kho đã cập nhật (hàng còn tốt). Đơn hàng gốc đã được ghi nhận trả hàng."
              />
            )}

            <Divider className="my-2" />

            <Space>
              {detail.status === 'pending' && (
                <>
                  <Button
                    type="primary"
                    icon={<CheckOutlined />}
                    loading={approveMutation.isPending}
                    style={{ backgroundColor: '#7c3aed', borderColor: '#7c3aed' }}
                    onClick={() => approveMutation.mutate(detail._id)}
                  >
                    Duyệt yêu cầu
                  </Button>
                  <Button
                    danger
                    icon={<CloseOutlined />}
                    onClick={() => { rejectForm.resetFields(); setRejectModal(detail); }}
                  >
                    Từ chối
                  </Button>
                </>
              )}
              {detail.status === 'approved' && (
                <Button
                  type="primary"
                  icon={<CheckOutlined />}
                  loading={completeMutation.isPending}
                  style={{ backgroundColor: '#059669', borderColor: '#059669' }}
                  onClick={() => completeMutation.mutate(detail._id)}
                >
                  Hoàn tất & Cập nhật tồn kho
                </Button>
              )}
            </Space>
          </div>
        )}
      </Modal>

      {/* ── TẠO PHIẾU TRẢ HÀNG ── */}
      <Modal
        title="Tạo phiếu trả hàng"
        open={createOpen}
        onCancel={closeCreateModal}
        onOk={() => form.submit()}
        confirmLoading={createMutation.isPending}
        okText="Tạo phiếu"
        okButtonProps={{ style: { backgroundColor: '#7c3aed', borderColor: '#7c3aed' } }}
        width={780}
      >
        <Form form={form} layout="vertical" onFinish={handleSubmit} className="mt-2">
          <Form.Item name="type" label="Loại trả hàng" initialValue="customer_return" rules={[{ required: true }]}>
            <Select
              onChange={() => {
                setSelectedOrder(null);
                setOrderSearch('');
                setOrderOptions([]);
                form.setFieldsValue({ orderId: undefined, supplierId: undefined, items: [{}] });
              }}
              options={[
                { value: 'customer_return', label: 'Khách / Sàn TMĐT trả hàng' },
                { value: 'supplier_return', label: 'Trả hàng cho nhà cung cấp' },
              ]}
            />
          </Form.Item>

          {/* customer_return: chọn đơn hàng bắt buộc */}
          {watchType === 'customer_return' && (
            <Form.Item
              name="orderId"
              label="Đơn hàng gốc"
              rules={[{ required: true, message: 'Bắt buộc chọn đơn hàng gốc' }]}
              extra="Tìm theo mã đơn, tên khách hoặc SĐT (chỉ đơn hoàn thành / đang giao / đang hoàn)"
            >
              <AutoComplete
                options={orderOptions}
                onSearch={(v) => { setOrderSearch(v); searchOrders(v); }}
                onSelect={handleOrderSelect}
                value={orderSearch}
                onChange={setOrderSearch}
                notFoundContent={orderSearchLoading ? <Spin size="small" /> : orderSearch.length > 1 ? 'Không tìm thấy đơn' : null}
                placeholder="Nhập mã đơn, tên hoặc SĐT..."
              />
            </Form.Item>
          )}

          {/* Hiển thị thông tin đơn đã chọn */}
          {selectedOrder && (
            <div className="bg-purple-50 border border-purple-200 rounded p-3 mb-4 text-sm">
              <div className="flex items-center gap-2 mb-1">
                <ShoppingOutlined className="text-purple-600" />
                <span className="font-medium text-purple-700">
                  {selectedOrder.orderCode} — {selectedOrder.customerInfo?.name}
                </span>
                <Tag color="volcano" className="text-xs">{selectedOrder.status}</Tag>
              </div>
              <div className="text-gray-500 text-xs">
                Tổng: {formatPrice(selectedOrder.pricing?.total)} &nbsp;|&nbsp;
                {selectedOrder.items?.length} sản phẩm — Đã tự điền bên dưới
              </div>
            </div>
          )}

          {/* supplier_return: chọn NCC */}
          {watchType === 'supplier_return' && (
            <Form.Item name="supplierId" label="Nhà cung cấp" rules={[{ required: true, message: 'Chọn NCC' }]}>
              <Select
                placeholder="Chọn nhà cung cấp"
                showSearch
                optionFilterProp="label"
                options={suppliers.map((s: any) => ({ value: s._id, label: `${s.code} — ${s.name}` }))}
              />
            </Form.Item>
          )}

          <Form.Item name="refundAmount" label="Số tiền hoàn (₫)">
            <InputNumber
              min={0}
              className="w-full"
              placeholder="0"
              formatter={(v) => `${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
            />
          </Form.Item>

          <div className="font-medium text-sm text-gray-600 mb-2">
            Hàng hóa trả
            {selectedOrder && <span className="text-xs text-purple-500 ml-2">(tự điền từ đơn hàng, có thể chỉnh sửa số lượng)</span>}
          </div>
          <Form.List name="items" initialValue={[{}]}>
            {(fields, { add, remove }) => (
              <div className="space-y-3">
                {fields.map(({ key, name }) => (
                  <div key={key} className="border rounded p-3 bg-gray-50 space-y-2">
                    <div className="grid grid-cols-3 gap-2">
                      <Form.Item name={[name, 'productName']} label="Tên sản phẩm" className="col-span-2 mb-0">
                        <Input placeholder="Tên sản phẩm" readOnly={!!selectedOrder} />
                      </Form.Item>
                      <Form.Item name={[name, 'quantity']} label="Số lượng trả" rules={[{ required: true }]} className="mb-0">
                        <InputNumber min={1} className="w-full" />
                      </Form.Item>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <Form.Item name={[name, 'condition']} label="Tình trạng hàng" initialValue="good" className="mb-0">
                        <Select
                          options={[
                            { value: 'good', label: 'Còn tốt → nhập lại kho' },
                            { value: 'damaged', label: 'Hỏng/lỗi → không nhập kho' },
                          ]}
                        />
                      </Form.Item>
                      <Form.Item name={[name, 'reason']} label="Lý do trả" className="mb-0">
                        <Input placeholder="VD: Sai mùi, hàng lỗi..." />
                      </Form.Item>
                    </div>
                    {/* Hidden fields */}
                    <Form.Item name={[name, 'productId']} className="hidden mb-0"><Input /></Form.Item>
                    <Form.Item name={[name, 'sku']} className="hidden mb-0"><Input /></Form.Item>

                    {fields.length > 1 && (
                      <Button type="text" danger size="small" icon={<DeleteOutlined />} onClick={() => remove(name)}>
                        Xóa dòng
                      </Button>
                    )}
                  </div>
                ))}
                {!selectedOrder && (
                  <Button type="dashed" block icon={<PlusCircleOutlined />} onClick={() => add()}>
                    Thêm mặt hàng
                  </Button>
                )}
              </div>
            )}
          </Form.List>

          <Form.Item name="note" label="Ghi chú" className="mt-4">
            <Input.TextArea rows={2} placeholder="Ghi chú thêm..." />
          </Form.Item>

          {/* Hidden customerId */}
          <Form.Item name="customerId" className="hidden mb-0"><Input /></Form.Item>
        </Form>
      </Modal>

      {/* ── TỪ CHỐI ── */}
      <Modal
        title="Từ chối yêu cầu trả hàng"
        open={!!rejectModal}
        onCancel={() => setRejectModal(null)}
        onOk={() => rejectForm.submit()}
        confirmLoading={rejectMutation.isPending}
        okText="Xác nhận từ chối"
        okButtonProps={{ danger: true }}
      >
        <Form
          form={rejectForm}
          layout="vertical"
          onFinish={(v) => rejectMutation.mutate({ id: rejectModal?._id, note: v.note })}
        >
          <Form.Item name="note" label="Lý do từ chối" rules={[{ required: true, message: 'Nhập lý do' }]}>
            <Input.TextArea rows={3} placeholder="VD: Đã quá hạn trả hàng, hàng không đủ điều kiện..." />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
