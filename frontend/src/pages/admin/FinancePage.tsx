import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Table, Button, Tag, Modal, Form, Input, InputNumber, Select,
  Popconfirm, Space, Tooltip, Card, Statistic, Row, Col,
} from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined } from '@ant-design/icons';
import api, { formatPrice } from '../../services/api';
import dayjs from 'dayjs';
import toast from 'react-hot-toast';

const COST_TYPE_LABELS: Record<string, string> = {
  marketing_ads: 'Quảng cáo Marketing',
  platform_ads: 'Quảng cáo Sàn',
  shipping: 'Vận chuyển',
  warehouse_rent: 'Thuê kho',
  office_rent: 'Thuê văn phòng',
  packaging: 'Bao bì đóng gói',
  salary: 'Lương nhân sự',
  other: 'Chi phí khác',
};
const COST_TYPE_COLORS: Record<string, string> = {
  marketing_ads: 'blue', platform_ads: 'cyan', shipping: 'orange',
  warehouse_rent: 'purple', office_rent: 'geekblue', packaging: 'green',
  salary: 'red', other: 'default',
};

const CHANNEL_OPTIONS = [
  { value: 'website', label: 'Website' },
  { value: 'pos', label: 'POS' },
  { value: 'shopee', label: 'Shopee' },
  { value: 'lazada', label: 'Lazada' },
  { value: 'tiktok', label: 'TikTok Shop' },
  { value: 'all', label: 'Tất cả kênh' },
];

export default function FinancePage() {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form] = Form.useForm();
  const [month, setMonth] = useState(dayjs().month() + 1);
  const [year, setYear] = useState(dayjs().year());
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['costs', month, year],
    queryFn: () => api.get(`/costs?month=${month}&year=${year}&limit=100`).then((r) => r.data),
  });

  const { data: summaryData } = useQuery({
    queryKey: ['costs-summary', month, year],
    queryFn: () => api.get(`/costs/summary?month=${month}&year=${year}`).then((r) => r.data),
  });

  const costs = data?.items || data || [];
  const summary = summaryData || {};

  const saveMutation = useMutation({
    mutationFn: (values: any) => editing
      ? api.put(`/costs/${editing._id}`, values)
      : api.post('/costs', values),
    onSuccess: () => {
      toast.success(editing ? 'Đã cập nhật' : 'Đã thêm chi phí');
      qc.invalidateQueries({ queryKey: ['costs'] });
      qc.invalidateQueries({ queryKey: ['costs-summary'] });
      setModalOpen(false);
      form.resetFields();
      setEditing(null);
    },
    onError: (e: any) => toast.error(e.response?.data?.message || 'Lỗi'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/costs/${id}`),
    onSuccess: () => {
      toast.success('Đã xóa');
      qc.invalidateQueries({ queryKey: ['costs'] });
      qc.invalidateQueries({ queryKey: ['costs-summary'] });
    },
  });

  const openEdit = (cost: any) => {
    setEditing(cost);
    form.setFieldsValue({ ...cost, period: undefined });
    setModalOpen(true);
  };

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({ channel: 'all', 'period.month': month, 'period.year': year });
    setModalOpen(true);
  };

  const columns = [
    {
      title: 'Loại chi phí', dataIndex: 'type', key: 'type',
      render: (t: string) => <Tag color={COST_TYPE_COLORS[t]}>{COST_TYPE_LABELS[t] || t}</Tag>,
    },
    {
      title: 'Kênh', dataIndex: 'channel', key: 'channel',
      render: (c: string) => c || '—',
    },
    {
      title: 'Kỳ', key: 'period',
      render: (_: any, r: any) => `T${r.period?.month}/${r.period?.year}`,
    },
    {
      title: 'Số tiền', dataIndex: 'amount', key: 'amount',
      render: (v: number) => <span className="font-semibold text-red-600">{formatPrice(v)}</span>,
      sorter: (a: any, b: any) => a.amount - b.amount,
    },
    { title: 'Mô tả', dataIndex: 'description', key: 'desc', render: (d: string) => d || '—' },
    {
      title: 'Ngày tạo', dataIndex: 'createdAt', key: 'date',
      render: (d: string) => dayjs(d).format('DD/MM/YYYY'),
    },
    {
      title: '', key: 'actions',
      render: (_: any, r: any) => (
        <Space>
          <Tooltip title="Chỉnh sửa">
            <Button size="small" icon={<EditOutlined />} onClick={() => openEdit(r)} />
          </Tooltip>
          <Popconfirm title="Xóa chi phí này?" onConfirm={() => deleteMutation.mutate(r._id)} okText="Xóa" cancelText="Hủy" okButtonProps={{ danger: true }}>
            <Button size="small" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const MONTHS = Array.from({ length: 12 }, (_, i) => ({ value: i + 1, label: `Tháng ${i + 1}` }));
  const YEARS = [2023, 2024, 2025, 2026].map((y) => ({ value: y, label: `${y}` }));
  const totalCosts = Array.isArray(costs) ? costs.reduce((s: number, c: any) => s + (c.amount || 0), 0) : 0;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-bold text-gray-800">💰 Quản lý Chi phí</h1>
        <Button type="primary" icon={<PlusOutlined />} onClick={openCreate} style={{ backgroundColor: '#7c3aed' }}>
          Thêm chi phí
        </Button>
      </div>

      {/* Filter */}
      <div className="flex gap-3 mb-4">
        <Select value={month} onChange={setMonth} options={MONTHS} style={{ width: 130 }} />
        <Select value={year} onChange={setYear} options={YEARS} style={{ width: 100 }} />
      </div>

      {/* Summary cards */}
      <Row gutter={[12, 12]} className="mb-6">
        <Col xs={24} sm={8}>
          <Card styles={{ body: { padding: 16 } }}>
            <Statistic
              title={<span className="text-xs text-gray-500">Tổng chi phí T{month}/{year}</span>}
              value={totalCosts}
              formatter={(v) => formatPrice(Number(v))}
              valueStyle={{ color: '#dc2626', fontSize: 18, fontWeight: 600 }}
            />
          </Card>
        </Col>
        {summary.byType && Object.entries(summary.byType).slice(0, 4).map(([type, amount]: any) => (
          <Col xs={12} sm={4} key={type}>
            <Card styles={{ body: { padding: 12 } }}>
              <Statistic
                title={<span className="text-xs text-gray-500">{COST_TYPE_LABELS[type] || type}</span>}
                value={amount}
                formatter={(v) => formatPrice(Number(v))}
                valueStyle={{ color: '#374151', fontSize: 14 }}
              />
            </Card>
          </Col>
        ))}
      </Row>

      <Table
        dataSource={Array.isArray(costs) ? costs : []}
        columns={columns}
        rowKey="_id"
        loading={isLoading}
        pagination={{ pageSize: 20 }}
        locale={{ emptyText: 'Chưa có chi phí nào trong kỳ này' }}
        size="middle"
      />

      <Modal
        title={editing ? 'Chỉnh sửa chi phí' : 'Thêm chi phí mới'}
        open={modalOpen}
        onCancel={() => { setModalOpen(false); setEditing(null); form.resetFields(); }}
        onOk={() => form.submit()}
        okText={editing ? 'Lưu' : 'Thêm'}
        confirmLoading={saveMutation.isPending}
        okButtonProps={{ style: { backgroundColor: '#7c3aed' } }}
        width={480}
      >
        <Form form={form} layout="vertical" onFinish={(v) => saveMutation.mutate(v)} className="mt-4">
          <Form.Item name="type" label="Loại chi phí" rules={[{ required: true }]}>
            <Select
              options={Object.entries(COST_TYPE_LABELS).map(([v, l]) => ({ value: v, label: l }))}
              placeholder="Chọn loại chi phí"
            />
          </Form.Item>
          <div className="grid grid-cols-2 gap-4">
            <Form.Item name="amount" label="Số tiền (VNĐ)" rules={[{ required: true, message: 'Nhập số tiền' }]}>
              <InputNumber min={0} className="w-full" placeholder="500000" />
            </Form.Item>
            <Form.Item name="channel" label="Kênh">
              <Select options={CHANNEL_OPTIONS} placeholder="Kênh bán hàng" />
            </Form.Item>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Form.Item name={['period', 'month']} label="Tháng" rules={[{ required: true }]}>
              <Select options={MONTHS} />
            </Form.Item>
            <Form.Item name={['period', 'year']} label="Năm" rules={[{ required: true }]}>
              <Select options={YEARS} />
            </Form.Item>
          </div>
          <Form.Item name="description" label="Mô tả">
            <Input.TextArea rows={2} placeholder="Chi tiết chi phí..." />
          </Form.Item>
          <Form.Item name="attachmentUrl" label="Đường dẫn chứng từ">
            <Input placeholder="https://..." />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
