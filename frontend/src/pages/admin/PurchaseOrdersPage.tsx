import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Table, Tag, Button, Modal, Form, Input, InputNumber, Select,
  Descriptions, Divider, Space, Popconfirm, Tabs,
} from 'antd';
import { PlusOutlined, CheckOutlined, CloseOutlined, SearchOutlined, PlusCircleOutlined, DeleteOutlined } from '@ant-design/icons';
import api, { formatPrice } from '../../services/api';
import dayjs from 'dayjs';
import toast from 'react-hot-toast';

const STATUS_LABELS: Record<string, string> = {
  draft: 'Nháp', ordered: 'Đã đặt', received: 'Đã nhận', partial: 'Nhận 1 phần', cancelled: 'Đã hủy',
};
const STATUS_COLORS: Record<string, string> = {
  draft: 'default', ordered: 'blue', received: 'green', partial: 'orange', cancelled: 'red',
};

export default function PurchaseOrdersPage() {
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [form] = Form.useForm();
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['purchase-orders', page, statusFilter, search],
    queryFn: () =>
      api.get(`/purchase-orders?page=${page}&limit=15${statusFilter ? `&status=${statusFilter}` : ''}${search ? `&keyword=${search}` : ''}`).then((r) => r.data),
  });

  const { data: detailData, isLoading: detailLoading } = useQuery({
    queryKey: ['purchase-order-detail', detailId],
    queryFn: () => api.get(`/purchase-orders/${detailId}`).then((r) => r.data),
    enabled: !!detailId,
  });

  const { data: suppliersData } = useQuery({
    queryKey: ['suppliers-active'],
    queryFn: () => api.get('/suppliers?isActive=true&limit=100').then((r) => r.data),
  });

  const { data: productsData } = useQuery({
    queryKey: ['products-list'],
    queryFn: () => api.get('/products?limit=200&status=active').then((r) => r.data),
  });

  const createMutation = useMutation({
    mutationFn: (values: any) => api.post('/purchase-orders', values),
    onSuccess: () => {
      toast.success('Đã tạo đơn nhập hàng');
      queryClient.invalidateQueries({ queryKey: ['purchase-orders'] });
      setCreateOpen(false);
      form.resetFields();
    },
    onError: (err: any) => toast.error(err.response?.data?.error?.message || 'Lỗi'),
  });

  const receiveMutation = useMutation({
    mutationFn: (id: string) => api.post(`/purchase-orders/${id}/receive`),
    onSuccess: () => {
      toast.success('Đã xác nhận nhận hàng, tồn kho đã cập nhật');
      queryClient.invalidateQueries({ queryKey: ['purchase-orders'] });
      queryClient.invalidateQueries({ queryKey: ['purchase-order-detail', detailId] });
      queryClient.invalidateQueries({ queryKey: ['inventory'] });
    },
    onError: (err: any) => toast.error(err.response?.data?.error?.message || 'Lỗi'),
  });

  const cancelMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/purchase-orders/${id}`),
    onSuccess: () => {
      toast.success('Đã hủy đơn nhập hàng');
      queryClient.invalidateQueries({ queryKey: ['purchase-orders'] });
      queryClient.invalidateQueries({ queryKey: ['purchase-order-detail', detailId] });
    },
    onError: (err: any) => toast.error(err.response?.data?.error?.message || 'Lỗi'),
  });

  const suppliers = suppliersData?.items || [];
  const products = productsData?.items || [];
  const orders = data?.items || [];
  const total = data?.total || 0;
  const detail = detailData;

  const handleSupplierChange = (supplierId: string) => {
    const s = suppliers.find((s: any) => s._id === supplierId);
    if (s) form.setFieldValue('supplierName', s.name);
  };

  const handleProductChange = (productId: string, index: number) => {
    const p = products.find((p: any) => p._id === productId);
    if (p) {
      const items = form.getFieldValue('items') || [];
      items[index] = { ...items[index], productName: p.name, sku: p.sku };
      form.setFieldValue('items', items);
    }
  };

  const handleSubmit = (values: any) => {
    createMutation.mutate(values);
  };

  const tabItems = [
    { key: '', label: 'Tất cả' },
    ...Object.entries(STATUS_LABELS).map(([k, v]) => ({ key: k, label: v })),
  ];

  const columns = [
    {
      title: 'Mã PO',
      dataIndex: 'poCode',
      key: 'poCode',
      render: (code: string, r: any) => (
        <Button type="link" className="p-0 font-mono font-semibold text-purple-700" onClick={() => setDetailId(r._id)}>
          {code}
        </Button>
      ),
    },
    {
      title: 'Nhà cung cấp',
      dataIndex: 'supplierName',
      key: 'supplier',
      render: (name: string) => <span className="font-medium">{name}</span>,
    },
    {
      title: 'Số mặt hàng',
      key: 'items',
      render: (_: any, r: any) => `${r.items?.length || 0} SKU`,
    },
    {
      title: 'Tổng tiền',
      dataIndex: 'totalAmount',
      key: 'total',
      render: (v: number) => <span className="font-semibold text-purple-700">{formatPrice(v)}</span>,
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
        <h1 className="text-xl font-bold">Đơn nhập hàng</h1>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          style={{ backgroundColor: '#7c3aed', borderColor: '#7c3aed' }}
          onClick={() => { form.resetFields(); setCreateOpen(true); }}
        >
          Tạo đơn nhập
        </Button>
      </div>

      <Tabs
        activeKey={statusFilter}
        onChange={(k) => { setStatusFilter(k); setPage(1); }}
        items={tabItems}
        className="mb-3"
      />

      <div className="mb-4">
        <Input.Search
          placeholder="Tìm mã PO, nhà cung cấp..."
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
        pagination={{ current: page, pageSize: 15, total, onChange: setPage, showTotal: (t) => `${t} đơn` }}
        size="small"
        scroll={{ x: 750 }}
      />

      {/* ── CHI TIẾT ĐƠN NHẬP ── */}
      <Modal
        title={
          <div className="flex items-center gap-3">
            <span className="font-mono font-bold">{detail?.poCode}</span>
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
            <Descriptions bordered size="small" column={2}>
              <Descriptions.Item label="Nhà cung cấp" span={2}>
                <span className="font-medium">{detail.supplierName}</span>
              </Descriptions.Item>
              <Descriptions.Item label="Ngày tạo">
                {dayjs(detail.createdAt).format('DD/MM/YYYY HH:mm')}
              </Descriptions.Item>
              {detail.receivedAt && (
                <Descriptions.Item label="Ngày nhận">
                  {dayjs(detail.receivedAt).format('DD/MM/YYYY HH:mm')}
                </Descriptions.Item>
              )}
              {detail.note && (
                <Descriptions.Item label="Ghi chú" span={2}>{detail.note}</Descriptions.Item>
              )}
            </Descriptions>

            <div>
              <div className="font-medium text-sm mb-2 text-gray-600">Danh sách hàng hóa</div>
              <div className="border rounded-lg overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="text-left px-3 py-2 font-medium text-gray-600">Sản phẩm</th>
                      <th className="text-center px-3 py-2 font-medium text-gray-600">SL</th>
                      <th className="text-right px-3 py-2 font-medium text-gray-600">Đơn giá</th>
                      <th className="text-right px-3 py-2 font-medium text-gray-600">Thành tiền</th>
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
                        <td className="text-right px-3 py-2">{formatPrice(item.unitCost)}</td>
                        <td className="text-right px-3 py-2 font-medium">{formatPrice(item.subtotal)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="text-right mt-2 font-bold text-purple-700 text-base">
                Tổng: {formatPrice(detail.totalAmount)}
              </div>
            </div>

            <Divider className="my-2" />

            <div className="flex gap-2">
              {['draft', 'ordered'].includes(detail.status) && (
                <Popconfirm
                  title="Xác nhận đã nhận hàng?"
                  description="Tồn kho sẽ được cộng thêm theo số lượng trong đơn."
                  onConfirm={() => receiveMutation.mutate(detail._id)}
                >
                  <Button
                    type="primary"
                    icon={<CheckOutlined />}
                    loading={receiveMutation.isPending}
                    style={{ backgroundColor: '#059669', borderColor: '#059669' }}
                  >
                    Xác nhận nhận hàng
                  </Button>
                </Popconfirm>
              )}
              {['draft', 'ordered'].includes(detail.status) && (
                <Popconfirm
                  title="Hủy đơn nhập hàng?"
                  onConfirm={() => cancelMutation.mutate(detail._id)}
                >
                  <Button danger icon={<CloseOutlined />} loading={cancelMutation.isPending}>
                    Hủy đơn
                  </Button>
                </Popconfirm>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* ── TẠO ĐƠN NHẬP ── */}
      <Modal
        title="Tạo đơn nhập hàng"
        open={createOpen}
        onCancel={() => { setCreateOpen(false); form.resetFields(); }}
        onOk={() => form.submit()}
        confirmLoading={createMutation.isPending}
        okText="Tạo đơn"
        okButtonProps={{ style: { backgroundColor: '#7c3aed', borderColor: '#7c3aed' } }}
        width={780}
      >
        <Form form={form} layout="vertical" onFinish={handleSubmit} className="mt-2">
          <div className="grid grid-cols-2 gap-x-4">
            <Form.Item name="supplierId" label="Nhà cung cấp" rules={[{ required: true, message: 'Chọn NCC' }]}>
              <Select
                placeholder="Chọn nhà cung cấp"
                showSearch
                optionFilterProp="label"
                onChange={handleSupplierChange}
                options={suppliers.map((s: any) => ({ value: s._id, label: `${s.code} — ${s.name}` }))}
              />
            </Form.Item>
            <Form.Item name="supplierName" label="Tên NCC (tự điền)" rules={[{ required: true }]}>
              <Input placeholder="Tự điền khi chọn NCC" readOnly />
            </Form.Item>
          </div>

          <div className="font-medium text-sm text-gray-600 mb-2">Danh sách hàng hóa</div>
          <Form.List name="items" initialValue={[{}]}>
            {(fields, { add, remove }) => (
              <div className="space-y-3">
                {fields.map(({ key, name }) => (
                  <div key={key} className="flex gap-2 items-start border rounded p-3 bg-gray-50">
                    <div className="flex-1 grid grid-cols-4 gap-2">
                      <Form.Item
                        name={[name, 'productId']}
                        label="Sản phẩm"
                        rules={[{ required: true, message: 'Chọn SP' }]}
                        className="col-span-2 mb-0"
                      >
                        <Select
                          placeholder="Chọn sản phẩm"
                          showSearch
                          optionFilterProp="label"
                          onChange={(v) => handleProductChange(v, name)}
                          options={products.map((p: any) => ({ value: p._id, label: `${p.sku} — ${p.name}` }))}
                        />
                      </Form.Item>
                      <Form.Item name={[name, 'quantity']} label="Số lượng" rules={[{ required: true }]} className="mb-0">
                        <InputNumber min={1} className="w-full" placeholder="SL" />
                      </Form.Item>
                      <Form.Item name={[name, 'unitCost']} label="Giá nhập (₫)" rules={[{ required: true }]} className="mb-0">
                        <InputNumber min={0} className="w-full" placeholder="Đơn giá" formatter={(v) => `${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')} />
                      </Form.Item>
                      <Form.Item name={[name, 'productName']} className="hidden mb-0"><Input /></Form.Item>
                      <Form.Item name={[name, 'sku']} className="hidden mb-0"><Input /></Form.Item>
                    </div>
                    {fields.length > 1 && (
                      <Button
                        type="text"
                        danger
                        icon={<DeleteOutlined />}
                        onClick={() => remove(name)}
                        className="mt-6"
                      />
                    )}
                  </div>
                ))}
                <Button
                  type="dashed"
                  block
                  icon={<PlusCircleOutlined />}
                  onClick={() => add()}
                >
                  Thêm mặt hàng
                </Button>
              </div>
            )}
          </Form.List>

          <Form.Item name="note" label="Ghi chú" className="mt-4">
            <Input.TextArea rows={2} placeholder="Ghi chú đơn nhập hàng..." />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
