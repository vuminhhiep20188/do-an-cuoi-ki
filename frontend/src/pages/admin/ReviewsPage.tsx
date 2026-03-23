import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Table, Tag, Button, Rate, Select, Popconfirm, Space, Input } from 'antd';
import { CheckOutlined, CloseOutlined, DeleteOutlined, SearchOutlined } from '@ant-design/icons';
import api from '../../services/api';
import dayjs from 'dayjs';
import toast from 'react-hot-toast';

const STATUS_COLORS: Record<string, string> = {
  pending: 'orange', approved: 'green', rejected: 'red',
};
const STATUS_LABELS: Record<string, string> = {
  pending: 'Chờ duyệt', approved: 'Đã duyệt', rejected: 'Từ chối',
};

export default function ReviewsPage() {
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['admin-reviews', status, page, search],
    queryFn: () =>
      api.get(`/reviews?page=${page}&limit=15${status ? `&status=${status}` : ''}`).then((r) => r.data),
  });

  const reviews = data?.items || [];
  const total = data?.total || 0;

  const approveMutation = useMutation({
    mutationFn: (id: string) => api.put(`/reviews/${id}/approve`),
    onSuccess: () => { toast.success('Đã duyệt'); qc.invalidateQueries({ queryKey: ['admin-reviews'] }); },
  });

  const rejectMutation = useMutation({
    mutationFn: (id: string) => api.put(`/reviews/${id}/reject`),
    onSuccess: () => { toast.success('Đã từ chối'); qc.invalidateQueries({ queryKey: ['admin-reviews'] }); },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/reviews/${id}`),
    onSuccess: () => { toast.success('Đã xóa'); qc.invalidateQueries({ queryKey: ['admin-reviews'] }); },
  });

  const columns = [
    {
      title: 'Sản phẩm', key: 'product',
      render: (_: any, r: any) => (
        <span className="text-sm">{r.productId?.name || r.productId}</span>
      ),
    },
    {
      title: 'Người dùng', key: 'user',
      render: (_: any, r: any) => r.userId?.profile?.fullName || r.userId?.email || '—',
    },
    {
      title: 'Đánh giá', key: 'rating',
      render: (_: any, r: any) => <Rate disabled value={r.rating} style={{ fontSize: 12 }} />,
    },
    {
      title: 'Nội dung', key: 'content',
      render: (_: any, r: any) => (
        <div className="max-w-xs">
          {r.title && <div className="font-medium text-sm">{r.title}</div>}
          <div className="text-gray-500 text-sm truncate">{r.content}</div>
        </div>
      ),
    },
    {
      title: 'Ngày', dataIndex: 'createdAt', key: 'date',
      render: (d: string) => dayjs(d).format('DD/MM/YYYY'),
    },
    {
      title: 'Trạng thái', dataIndex: 'status', key: 'status',
      render: (s: string) => <Tag color={STATUS_COLORS[s]}>{STATUS_LABELS[s]}</Tag>,
    },
    {
      title: '', key: 'actions',
      render: (_: any, r: any) => (
        <Space>
          {r.status !== 'approved' && (
            <Button size="small" icon={<CheckOutlined />} onClick={() => approveMutation.mutate(r._id)} title="Duyệt" />
          )}
          {r.status !== 'rejected' && (
            <Button size="small" icon={<CloseOutlined />} onClick={() => rejectMutation.mutate(r._id)} title="Từ chối" />
          )}
          <Popconfirm title="Xóa đánh giá này?" onConfirm={() => deleteMutation.mutate(r._id)} okText="Xóa" cancelText="Hủy" okButtonProps={{ danger: true }}>
            <Button size="small" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-bold text-gray-800">⭐ Quản lý Đánh giá</h1>
        <div className="flex gap-3">
          <Select
            value={status}
            onChange={(v) => { setStatus(v); setPage(1); }}
            style={{ width: 140 }}
            options={[
              { value: '', label: 'Tất cả' },
              { value: 'pending', label: 'Chờ duyệt' },
              { value: 'approved', label: 'Đã duyệt' },
              { value: 'rejected', label: 'Từ chối' },
            ]}
          />
        </div>
      </div>

      <Table
        dataSource={reviews}
        columns={columns}
        rowKey="_id"
        loading={isLoading}
        pagination={{ current: page, pageSize: 15, total, onChange: setPage }}
        locale={{ emptyText: 'Không có đánh giá nào' }}
        size="middle"
      />
    </div>
  );
}
