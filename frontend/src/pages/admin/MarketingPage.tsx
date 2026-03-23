import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Table, Button, Tag, Modal, Form, Input, InputNumber, Select,
  Switch, Popconfirm, Space, Tooltip, DatePicker,
} from 'antd';
import {
  PlusOutlined, EditOutlined, DeleteOutlined, CheckCircleOutlined,
} from '@ant-design/icons';
import api, { formatPrice } from '../../services/api';
import dayjs from 'dayjs';
import toast from 'react-hot-toast';

const TYPE_LABELS: Record<string, string> = {
  percent: 'Giảm %', fixed: 'Giảm tiền', free_ship: 'Miễn ship',
};
const TYPE_COLORS: Record<string, string> = {
  percent: 'blue', fixed: 'green', free_ship: 'orange',
};

export default function MarketingPage() {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form] = Form.useForm();
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['coupons'],
    queryFn: () => api.get('/coupons?limit=100').then((r) => r.data),
  });

  const coupons = data?.items || data || [];

  const saveMutation = useMutation({
    mutationFn: (values: any) => {
      const payload = {
        ...values,
        startDate: values.dateRange?.[0]?.toISOString(),
        endDate: values.dateRange?.[1]?.toISOString(),
      };
      delete payload.dateRange;
      return editing
        ? api.put(`/coupons/${editing._id}`, payload)
        : api.post('/coupons', payload);
    },
    onSuccess: () => {
      toast.success(editing ? 'Đã cập nhật mã giảm giá' : 'Đã tạo mã giảm giá');
      qc.invalidateQueries({ queryKey: ['coupons'] });
      setModalOpen(false);
      form.resetFields();
      setEditing(null);
    },
    onError: (e: any) => toast.error(e.response?.data?.message || 'Lỗi'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/coupons/${id}`),
    onSuccess: () => { toast.success('Đã xóa'); qc.invalidateQueries({ queryKey: ['coupons'] }); },
    onError: (e: any) => toast.error(e.response?.data?.message || 'Lỗi'),
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      api.put(`/coupons/${id}`, { isActive }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['coupons'] }),
  });

  const openEdit = (coupon: any) => {
    setEditing(coupon);
    form.setFieldsValue({
      ...coupon,
      dateRange: coupon.startDate && coupon.endDate
        ? [dayjs(coupon.startDate), dayjs(coupon.endDate)]
        : undefined,
    });
    setModalOpen(true);
  };

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({ type: 'percent', isActive: true, usageLimit: 100 });
    setModalOpen(true);
  };

  const columns = [
    {
      title: 'Mã coupon', dataIndex: 'code', key: 'code',
      render: (c: string) => <span className="font-mono font-bold text-purple-700">{c}</span>,
    },
    {
      title: 'Loại', dataIndex: 'type', key: 'type',
      render: (t: string) => <Tag color={TYPE_COLORS[t]}>{TYPE_LABELS[t]}</Tag>,
    },
    {
      title: 'Giá trị', key: 'value',
      render: (_: any, r: any) => r.type === 'percent' ? `${r.value}%` : formatPrice(r.value),
    },
    {
      title: 'Đơn tối thiểu', key: 'min',
      render: (_: any, r: any) => r.minOrderValue ? formatPrice(r.minOrderValue) : '—',
    },
    {
      title: 'Đã dùng / Giới hạn', key: 'usage',
      render: (_: any, r: any) => `${r.usedCount || 0} / ${r.usageLimit || '∞'}`,
    },
    {
      title: 'Hiệu lực', key: 'dates',
      render: (_: any, r: any) => (
        <div className="text-xs text-gray-500">
          {r.startDate ? dayjs(r.startDate).format('DD/MM/YYYY') : '—'} →{' '}
          {r.endDate ? dayjs(r.endDate).format('DD/MM/YYYY') : '—'}
        </div>
      ),
    },
    {
      title: 'Trạng thái', key: 'active',
      render: (_: any, r: any) => (
        <Switch
          checked={r.isActive}
          size="small"
          onChange={(v) => toggleMutation.mutate({ id: r._id, isActive: v })}
        />
      ),
    },
    {
      title: '', key: 'actions',
      render: (_: any, r: any) => (
        <Space>
          <Tooltip title="Chỉnh sửa">
            <Button size="small" icon={<EditOutlined />} onClick={() => openEdit(r)} />
          </Tooltip>
          <Popconfirm title="Xóa mã giảm giá này?" onConfirm={() => deleteMutation.mutate(r._id)} okText="Xóa" cancelText="Hủy" okButtonProps={{ danger: true }}>
            <Button size="small" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-bold text-gray-800">🏷️ Marketing & Mã giảm giá</h1>
        <Button type="primary" icon={<PlusOutlined />} onClick={openCreate} style={{ backgroundColor: '#7c3aed' }}>
          Tạo mã giảm giá
        </Button>
      </div>

      <Table
        dataSource={Array.isArray(coupons) ? coupons : []}
        columns={columns}
        rowKey="_id"
        loading={isLoading}
        pagination={{ pageSize: 20 }}
        locale={{ emptyText: 'Chưa có mã giảm giá nào' }}
        size="middle"
      />

      <Modal
        title={editing ? 'Chỉnh sửa mã giảm giá' : 'Tạo mã giảm giá mới'}
        open={modalOpen}
        onCancel={() => { setModalOpen(false); setEditing(null); form.resetFields(); }}
        onOk={() => form.submit()}
        okText={editing ? 'Lưu' : 'Tạo'}
        confirmLoading={saveMutation.isPending}
        okButtonProps={{ style: { backgroundColor: '#7c3aed' } }}
        width={520}
      >
        <Form form={form} layout="vertical" onFinish={(v) => saveMutation.mutate(v)} className="mt-4">
          <Form.Item name="code" label="Mã coupon" rules={[{ required: true, message: 'Nhập mã coupon' }]}>
            <Input placeholder="SALE2025" className="uppercase" style={{ textTransform: 'uppercase' }} />
          </Form.Item>
          <div className="grid grid-cols-2 gap-4">
            <Form.Item name="type" label="Loại" rules={[{ required: true }]}>
              <Select options={[
                { value: 'percent', label: 'Giảm %' },
                { value: 'fixed', label: 'Giảm tiền cố định' },
                { value: 'free_ship', label: 'Miễn phí vận chuyển' },
              ]} />
            </Form.Item>
            <Form.Item name="value" label="Giá trị" rules={[{ required: true, message: 'Nhập giá trị' }]}>
              <InputNumber min={0} className="w-full" placeholder="10 hoặc 50000" />
            </Form.Item>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Form.Item name="minOrderValue" label="Đơn hàng tối thiểu">
              <InputNumber min={0} className="w-full" placeholder="200000" />
            </Form.Item>
            <Form.Item name="maxDiscount" label="Giảm tối đa (cho %)">
              <InputNumber min={0} className="w-full" placeholder="100000" />
            </Form.Item>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Form.Item name="usageLimit" label="Giới hạn sử dụng">
              <InputNumber min={1} className="w-full" placeholder="100" />
            </Form.Item>
            <Form.Item name="isActive" label="Kích hoạt" valuePropName="checked">
              <Switch checkedChildren="Bật" unCheckedChildren="Tắt" />
            </Form.Item>
          </div>
          <Form.Item name="dateRange" label="Thời gian hiệu lực">
            <DatePicker.RangePicker className="w-full" format="DD/MM/YYYY" />
          </Form.Item>
          <Form.Item name="description" label="Ghi chú">
            <Input.TextArea rows={2} placeholder="Mô tả chương trình khuyến mãi..." />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
