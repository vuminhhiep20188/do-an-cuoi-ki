import { useQuery } from '@tanstack/react-query';
import { Card, Statistic, Row, Col, Table, Tag, Spin } from 'antd';
import {
  ShoppingOutlined, UserOutlined, DollarOutlined,
  InboxOutlined, WarningOutlined, ClockCircleOutlined,
} from '@ant-design/icons';
import api, { formatPrice } from '../../services/api';
import dayjs from 'dayjs';

export default function DashboardPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => api.get('/dashboard/summary').then((r) => r.data),
    refetchInterval: 30000,
  });

  const stats = data || {};

  const statusColors: Record<string, string> = {
    pending: 'orange', confirmed: 'blue', packing: 'cyan',
    shipping: 'purple', completed: 'green', cancelled: 'red',
  };
  const statusLabels: Record<string, string> = {
    pending: 'Chờ xác nhận', confirmed: 'Xác nhận', packing: 'Đóng gói',
    shipping: 'Đang giao', completed: 'Hoàn thành', cancelled: 'Hủy',
  };

  const orderColumns = [
    { title: 'Mã đơn', dataIndex: 'orderCode', key: 'code', render: (c: string) => <span className="font-mono text-sm">{c}</span> },
    { title: 'Khách hàng', key: 'customer', render: (_: any, r: any) => r.customerId?.profile?.fullName || r.customerInfo?.name || 'Khách vãng lai' },
    { title: 'Tổng tiền', key: 'total', render: (_: any, r: any) => formatPrice(r.pricing?.total) },
    { title: 'Trạng thái', dataIndex: 'status', key: 'status', render: (s: string) => (
      <Tag color={statusColors[s] || 'default'}>{statusLabels[s] || s}</Tag>
    )},
    { title: 'Thời gian', dataIndex: 'createdAt', key: 'time', render: (d: string) => dayjs(d).format('HH:mm DD/MM') },
  ];

  if (isLoading) return <div className="flex justify-center py-12"><Spin size="large" /></div>;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-bold text-gray-800">Dashboard</h1>
        <span className="text-sm text-gray-400">Cập nhật lúc: {dayjs().format('HH:mm DD/MM/YYYY')}</span>
      </div>

      {/* Stats */}
      <Row gutter={[16, 16]} className="mb-6">
        {[
          { title: 'Doanh thu hôm nay', value: stats.todayRevenue || 0, icon: <DollarOutlined />, color: '#7c3aed', formatter: (v: any) => formatPrice(Number(v)) },
          { title: 'Đơn hàng hôm nay', value: stats.todayOrders || 0, icon: <InboxOutlined />, color: '#2563eb' },
          { title: 'Đơn chờ xử lý', value: stats.pendingOrders || 0, icon: <ClockCircleOutlined />, color: '#d97706' },
          { title: 'Tổng khách hàng', value: stats.totalCustomers || 0, icon: <UserOutlined />, color: '#059669' },
          { title: 'Tổng sản phẩm', value: stats.totalProducts || 0, icon: <ShoppingOutlined />, color: '#0891b2' },
          { title: 'Sắp hết hàng', value: stats.lowStockCount || 0, icon: <WarningOutlined />, color: '#dc2626' },
        ].map((s, i) => (
          <Col xs={12} sm={8} lg={4} key={i}>
            <Card styles={{ body: { padding: '16px' } }}>
              <Statistic
                title={<span className="text-xs text-gray-500">{s.title}</span>}
                value={s.value}
                prefix={<span style={{ color: s.color }}>{s.icon}</span>}
                valueStyle={{ color: s.color, fontSize: 20, fontWeight: 600 }}
                formatter={s.formatter}
              />
            </Card>
          </Col>
        ))}
      </Row>

      {/* Recent Orders */}
      <Card title="Đơn hàng gần đây" extra={<a href="/admin/don-hang" className="text-purple-600 text-sm">Xem tất cả →</a>}>
        <Table
          dataSource={stats.recentOrders || []}
          columns={orderColumns}
          rowKey="_id"
          pagination={false}
          size="small"
          locale={{ emptyText: 'Chưa có đơn hàng' }}
        />
      </Card>
    </div>
  );
}
