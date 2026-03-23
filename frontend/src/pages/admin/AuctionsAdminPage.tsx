import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Table,
  Tag,
  Button,
  Input,
  Select,
  message,
  Popconfirm,
  Statistic,
  Row,
  Col,
  Card,
  Space,
} from 'antd';
import { SearchOutlined, FireOutlined, ThunderboltOutlined, TrophyOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import api, { formatPrice } from '../../services/api';

const { Option } = Select;

const STATUS_TAG: Record<string, { label: string; color: string }> = {
  pending: { label: 'Chờ bắt đầu', color: 'default' },
  active: { label: 'Đang diễn ra', color: 'green' },
  completed: { label: 'Đã kết thúc', color: 'blue' },
  cancelled: { label: 'Đã hủy', color: 'red' },
};

export default function AuctionsAdminPage() {
  const [auctions, setAuctions] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [stats, setStats] = useState({ active: 0, completed: 0, pending: 0, cancelled: 0 });

  const fetchAuctions = async () => {
    setLoading(true);
    try {
      const params: any = { page, limit: 20 };
      if (search) params.search = search;
      if (statusFilter) params.status = statusFilter;

      const res = await api.get('/auctions/admin/all', { params });
      const items = res.data?.items || [];
      setAuctions(items);
      setTotal(res.data?.total || 0);

      // Tính stats
      const statCounts = { active: 0, completed: 0, pending: 0, cancelled: 0 };
      items.forEach((a: any) => {
        if (a.status in statCounts) {
          (statCounts as any)[a.status]++;
        }
      });
      setStats(statCounts);
    } catch {
      message.error('Không thể tải dữ liệu');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAuctions();
  }, [page, statusFilter]);

  const handleActivate = async () => {
    try {
      const count = await api.post('/auctions/admin/activate');
      message.success(`Đã kích hoạt ${count.data || 0} phiên đấu giá`);
      fetchAuctions();
    } catch {
      message.error('Thao tác thất bại');
    }
  };

  const handleFinalize = async () => {
    try {
      const count = await api.post('/auctions/admin/finalize');
      message.success(`Đã kết thúc ${count.data || 0} phiên đấu giá hết hạn`);
      fetchAuctions();
    } catch {
      message.error('Thao tác thất bại');
    }
  };

  const handleCancel = async (id: string) => {
    try {
      await api.delete(`/auctions/${id}`);
      message.success('Đã hủy phiên đấu giá');
      fetchAuctions();
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Không thể hủy');
    }
  };

  const columns: ColumnsType<any> = [
    {
      title: 'Mã phiên',
      dataIndex: 'auctionCode',
      render: (v, row) => (
        <Link to={`/dau-gia/${row._id}`} target="_blank" className="font-mono text-xs text-purple-600 hover:underline">
          {v}
        </Link>
      ),
    },
    {
      title: 'Sản phẩm',
      dataIndex: 'productName',
      render: (name, row) => (
        <div>
          <div className="font-medium text-gray-800">{name}</div>
          <div className="text-xs text-gray-400">{row.productBrand} · {row.productVolume}</div>
        </div>
      ),
    },
    {
      title: 'Người bán',
      dataIndex: 'sellerId',
      render: (v) => v?.profile?.fullName || v?.email || '—',
    },
    {
      title: 'Giá khởi điểm',
      dataIndex: 'startingPrice',
      render: (v) => formatPrice(v),
    },
    {
      title: 'Giá hiện tại',
      dataIndex: 'currentPrice',
      render: (v, row) => (
        <span className={row.status === 'active' ? 'font-bold text-orange-500' : 'text-gray-700'}>
          {formatPrice(v)}
        </span>
      ),
    },
    {
      title: 'Lượt đặt',
      dataIndex: 'bids',
      render: (bids) => bids?.length || 0,
    },
    {
      title: 'Kết thúc',
      dataIndex: 'endTime',
      render: (v) => new Date(v).toLocaleString('vi-VN'),
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      render: (v) => {
        const s = STATUS_TAG[v] || { label: v, color: 'default' };
        return <Tag color={s.color}>{s.label}</Tag>;
      },
    },
    {
      title: 'Người thắng',
      dataIndex: 'winnerId',
      render: (v, row) => row.status === 'completed' ? (
        <span className="text-green-600 font-medium">{v?.profile?.fullName || '—'}</span>
      ) : '—',
    },
    {
      title: '',
      render: (_, row) =>
        ['active', 'pending'].includes(row.status) ? (
          <Popconfirm
            title="Hủy phiên đấu giá?"
            onConfirm={() => handleCancel(row._id)}
            okText="Hủy"
            cancelText="Không"
            okButtonProps={{ danger: true }}
          >
            <Button size="small" danger>Hủy</Button>
          </Popconfirm>
        ) : null,
    },
  ];

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-gray-900 flex items-center gap-2">
            <FireOutlined className="text-orange-500" /> Quản lý Đấu giá
          </h1>
          <p className="text-gray-400 text-sm mt-0.5">Theo dõi và quản lý các phiên đấu giá</p>
        </div>
        <Space>
          <Button icon={<ThunderboltOutlined />} onClick={handleActivate}>
            Kích hoạt pending
          </Button>
          <Button icon={<TrophyOutlined />} onClick={handleFinalize} type="primary" style={{ backgroundColor: '#7c3aed' }}>
            Kết thúc hết hạn
          </Button>
        </Space>
      </div>

      {/* Stats */}
      <Row gutter={16} className="mb-6">
        {[
          { label: 'Đang diễn ra', value: stats.active, color: '#16a34a' },
          { label: 'Chờ bắt đầu', value: stats.pending, color: '#6b7280' },
          { label: 'Đã hoàn tất', value: stats.completed, color: '#2563eb' },
          { label: 'Đã hủy', value: stats.cancelled, color: '#dc2626' },
        ].map((s) => (
          <Col xs={12} sm={6} key={s.label}>
            <Card size="small" className="text-center">
              <Statistic
                title={s.label}
                value={s.value}
                valueStyle={{ color: s.color, fontSize: 24, fontWeight: 700 }}
              />
            </Card>
          </Col>
        ))}
      </Row>

      {/* Filters */}
      <div className="flex gap-3 mb-4">
        <Input
          prefix={<SearchOutlined />}
          placeholder="Tìm theo tên, mã phiên..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onPressEnter={fetchAuctions}
          style={{ width: 280 }}
          allowClear
        />
        <Select
          placeholder="Tất cả trạng thái"
          value={statusFilter || undefined}
          onChange={(v) => setStatusFilter(v || '')}
          style={{ width: 180 }}
          allowClear
        >
          <Option value="active">Đang diễn ra</Option>
          <Option value="pending">Chờ bắt đầu</Option>
          <Option value="completed">Đã kết thúc</Option>
          <Option value="cancelled">Đã hủy</Option>
        </Select>
        <Button onClick={fetchAuctions}>Tìm</Button>
      </div>

      <Table
        columns={columns}
        dataSource={auctions}
        rowKey="_id"
        loading={loading}
        scroll={{ x: 1200 }}
        pagination={{
          current: page,
          total,
          pageSize: 20,
          onChange: setPage,
          showTotal: (t) => `${t} phiên`,
        }}
      />
    </div>
  );
}
