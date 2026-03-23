import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Card, Select, Table, Tabs, Spin, Statistic, Row, Col, Tag, Button, Space, Dropdown,
} from 'antd';
import {
  BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip as ChartTooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell,
} from 'recharts';
import { DownloadOutlined, FilePdfOutlined, FileExcelOutlined } from '@ant-design/icons';
import api, { formatPrice } from '../../services/api';
import toast from 'react-hot-toast';
import dayjs from 'dayjs';

// Download file via authenticated API call
async function downloadReport(endpoint: string, params: Record<string, string>, filename: string) {
  try {
    const qs = new URLSearchParams(params).toString();
    const res = await api.get(`${endpoint}?${qs}`, { responseType: 'blob' });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  } catch {
    toast.error('Xuất báo cáo thất bại');
  }
}

function ExportButtons({ endpoint, baseParams, filename }: {
  endpoint: string;
  baseParams: Record<string, string>;
  filename: string;
}) {
  return (
    <Dropdown
      menu={{
        items: [
          {
            key: 'excel',
            icon: <FileExcelOutlined className="text-green-600" />,
            label: 'Xuất Excel (.xlsx)',
            onClick: () => downloadReport(endpoint, { ...baseParams, format: 'excel' }, `${filename}.xlsx`),
          },
          {
            key: 'pdf',
            icon: <FilePdfOutlined className="text-red-500" />,
            label: 'Xuất PDF (.pdf)',
            onClick: () => downloadReport(endpoint, { ...baseParams, format: 'pdf' }, `${filename}.pdf`),
          },
        ],
      }}
    >
      <Button icon={<DownloadOutlined />}>Xuất báo cáo</Button>
    </Dropdown>
  );
}

const MONTHS = Array.from({ length: 12 }, (_, i) => ({ value: i + 1, label: `Tháng ${i + 1}` }));
const YEARS = [2023, 2024, 2025, 2026].map((y) => ({ value: y, label: `${y}` }));
const PIE_COLORS = ['#7c3aed', '#2563eb', '#059669', '#d97706', '#dc2626', '#0891b2'];

const formatK = (v: number) => {
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`;
  if (v >= 1_000) return `${(v / 1_000).toFixed(0)}K`;
  return `${v}`;
};

export default function ReportsPage() {
  const [activeTab, setActiveTab] = useState('revenue');
  const [month, setMonth] = useState(dayjs().month() + 1);
  const [year, setYear] = useState(dayjs().year());
  const [groupBy, setGroupBy] = useState<'day' | 'month'>('day');

  const fromDate = groupBy === 'day'
    ? dayjs().year(year).month(month - 1).startOf('month').toISOString()
    : dayjs().year(year).startOf('year').toISOString();
  const toDate = groupBy === 'day'
    ? dayjs().year(year).month(month - 1).endOf('month').toISOString()
    : dayjs().year(year).endOf('year').toISOString();

  const { data: revenueData, isLoading: revLoading } = useQuery({
    queryKey: ['report-revenue', fromDate, toDate, groupBy],
    queryFn: () => api.get(`/reports/revenue?from=${fromDate}&to=${toDate}&groupBy=${groupBy}`).then((r) => r.data),
  });

  const { data: inventoryData, isLoading: invLoading } = useQuery({
    queryKey: ['report-inventory'],
    queryFn: () => api.get('/reports/inventory').then((r) => r.data),
    enabled: activeTab === 'inventory',
  });

  const { data: profitData, isLoading: profitLoading } = useQuery({
    queryKey: ['report-profit', fromDate, toDate],
    queryFn: () => api.get(`/reports/profit?from=${fromDate}&to=${toDate}`).then((r) => r.data),
    enabled: activeTab === 'profit',
  });

  const { data: channelsData, isLoading: channelsLoading } = useQuery({
    queryKey: ['report-channels', fromDate, toDate],
    queryFn: () => api.get(`/reports/channels?from=${fromDate}&to=${toDate}`).then((r) => r.data),
    enabled: activeTab === 'channels',
  });

  const revenueItems = revenueData?.items || [];
  const revenueSummary = revenueData?.summary || {};

  const inventoryItems = inventoryData?.products || [];
  const inventorySummary = inventoryData || {};

  const profitSummary = profitData || {};

  const channelsItems = channelsData?.data || channelsData || [];

  const revenueChartData = revenueItems.map((item: any) => ({
    name: item._id,
    'Doanh thu': item.revenue,
    'Đơn hàng': item.orders,
  }));

  const inventoryColumns = [
    { title: 'Sản phẩm', dataIndex: 'name', key: 'name' },
    { title: 'SKU', dataIndex: 'sku', key: 'sku', render: (v: string) => <span className="font-mono text-xs">{v}</span> },
    { title: 'Thương hiệu', dataIndex: 'brand', key: 'brand' },
    { title: 'Tổng tồn', key: 'total', render: (_: any, r: any) => <span className="font-semibold">{r.inventory?.totalStock ?? 0}</span> },
    { title: 'Có thể bán', key: 'available', render: (_: any, r: any) => { const v = r.inventory?.availableStock ?? 0; return <span className={v <= 5 ? 'text-red-600 font-bold' : 'text-green-700'}>{v}</span>; } },
    { title: 'Cảnh báo', key: 'alert', render: (_: any, r: any) => r.inventory?.lowStockAlert ?? 10 },
    {
      title: 'Trạng thái', key: 'status',
      render: (_: any, r: any) => {
        const a = r.inventory?.availableStock ?? 0;
        const alert = r.inventory?.lowStockAlert ?? 10;
        if (a === 0) return <Tag color="red">Hết hàng</Tag>;
        if (a <= alert) return <Tag color="orange">Sắp hết</Tag>;
        return <Tag color="green">Còn hàng</Tag>;
      },
    },
  ];

  return (
    <div>
      <h1 className="text-xl font-bold text-gray-800 mb-6">📊 Báo cáo & Thống kê</h1>

      <Tabs
        activeKey={activeTab}
        onChange={setActiveTab}
        items={[
          {
            key: 'revenue',
            label: '📈 Doanh thu',
            children: (
              <div>
                <div className="flex gap-3 mb-6 flex-wrap items-center justify-between">
                  <Space wrap>
                    <Select value={groupBy} onChange={setGroupBy} style={{ width: 130 }}
                      options={[{ value: 'day', label: 'Theo ngày' }, { value: 'month', label: 'Theo tháng' }]} />
                    {groupBy === 'day' && (
                      <Select value={month} onChange={setMonth} options={MONTHS} style={{ width: 130 }} />
                    )}
                    <Select value={year} onChange={setYear} options={YEARS} style={{ width: 100 }} />
                  </Space>
                  <ExportButtons
                    endpoint="/reports/export/revenue"
                    baseParams={{ from: fromDate, to: toDate, groupBy }}
                    filename={`doanh-thu-${year}${groupBy === 'day' ? `-thang${month}` : ''}`}
                  />
                </div>

                {revLoading ? (
                  <div className="flex justify-center py-12"><Spin size="large" /></div>
                ) : (
                  <>
                    <Row gutter={[16, 16]} className="mb-6">
                      {[
                        { title: 'Tổng doanh thu', value: revenueSummary.totalRevenue || 0, color: '#7c3aed', fmt: true },
                        { title: 'Số đơn hàng', value: revenueSummary.totalOrders || 0, color: '#2563eb' },
                        { title: 'Đơn TB / ngày', value: Math.round((revenueSummary.totalOrders || 0) / Math.max(revenueItems.length, 1)), color: '#059669' },
                        { title: 'Doanh thu TB', value: revenueSummary.avgOrderValue || 0, color: '#d97706', fmt: true },
                      ].map((s, i) => (
                        <Col xs={12} sm={6} key={i}>
                          <Card styles={{ body: { padding: 16 } }}>
                            <Statistic
                              title={<span className="text-xs text-gray-500">{s.title}</span>}
                              value={s.value}
                              formatter={s.fmt ? (v) => formatPrice(Number(v)) : undefined}
                              valueStyle={{ color: s.color, fontSize: 18, fontWeight: 600 }}
                            />
                          </Card>
                        </Col>
                      ))}
                    </Row>

                    <Card title="Biểu đồ doanh thu" className="mb-4">
                      <ResponsiveContainer width="100%" height={280}>
                        <BarChart data={revenueChartData} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                          <YAxis tickFormatter={formatK} tick={{ fontSize: 11 }} />
                          <ChartTooltip formatter={(v, name) => [name === 'Doanh thu' ? formatPrice(Number(v)) : v, name]} />
                          <Legend />
                          <Bar dataKey="Doanh thu" fill="#7c3aed" radius={[2, 2, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </Card>

                    <Card title="Số đơn hàng">
                      <ResponsiveContainer width="100%" height={200}>
                        <LineChart data={revenueChartData} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                          <YAxis tick={{ fontSize: 11 }} />
                          <ChartTooltip />
                          <Line type="monotone" dataKey="Đơn hàng" stroke="#2563eb" strokeWidth={2} dot={{ r: 3 }} />
                        </LineChart>
                      </ResponsiveContainer>
                    </Card>
                  </>
                )}
              </div>
            ),
          },
          {
            key: 'inventory',
            label: '📦 Tồn kho',
            children: (
              <div>
                <div className="flex justify-end mb-4">
                  <ExportButtons endpoint="/reports/export/inventory" baseParams={{}} filename="ton-kho" />
                </div>
                {invLoading ? (
                  <div className="flex justify-center py-12"><Spin /></div>
                ) : (
                  <>
                    <Row gutter={[12, 12]} className="mb-6">
                      {[
                        { title: 'Tổng sản phẩm', value: inventorySummary.totalProducts || 0, color: '#374151' },
                        { title: 'Giá trị tồn', value: formatPrice(inventorySummary.totalStockValue || 0), color: '#2563eb' },
                        { title: 'Sắp hết hàng', value: inventorySummary.lowStockCount || 0, color: '#d97706' },
                        { title: 'Hết hàng', value: inventorySummary.outOfStockCount || 0, color: '#dc2626' },
                      ].map((s, i) => (
                        <Col xs={12} sm={6} key={i}>
                          <Card styles={{ body: { padding: 16 } }}>
                            <Statistic title={<span className="text-xs text-gray-500">{s.title}</span>} value={s.value} valueStyle={{ color: s.color, fontSize: 18, fontWeight: 600 }} />
                          </Card>
                        </Col>
                      ))}
                    </Row>
                    <Table
                      dataSource={Array.isArray(inventoryItems) ? inventoryItems : []}
                      columns={inventoryColumns}
                      rowKey="_id"
                      pagination={{ pageSize: 20 }}
                      size="small"
                      locale={{ emptyText: 'Không có dữ liệu' }}
                    />
                  </>
                )}
              </div>
            ),
          },
          {
            key: 'profit',
            label: '💹 Lợi nhuận',
            children: (
              <div>
                <div className="flex gap-3 mb-6">
                  <Select value={month} onChange={setMonth} options={MONTHS} style={{ width: 130 }} />
                  <Select value={year} onChange={setYear} options={YEARS} style={{ width: 100 }} />
                </div>
                {profitLoading ? (
                  <div className="flex justify-center py-12"><Spin /></div>
                ) : (
                  <>
                    <Row gutter={[16, 16]} className="mb-6">
                      {[
                        { title: 'Doanh thu', value: profitSummary.totalRevenue || 0, color: '#7c3aed' },
                        { title: 'Ước tính COGS (55%)', value: profitSummary.estimatedCOGS || 0, color: '#dc2626' },
                        { title: 'Lợi nhuận gộp (45%)', value: profitSummary.estimatedProfit || 0, color: '#059669' },
                        { title: 'Biên lợi nhuận', value: profitSummary.profitMargin || 45, color: '#d97706' },
                      ].map((s, i) => (
                        <Col xs={12} sm={6} key={i}>
                          <Card styles={{ body: { padding: 16 } }}>
                            <Statistic
                              title={<span className="text-xs text-gray-500">{s.title}</span>}
                              value={s.value}
                              suffix={i === 3 ? '%' : undefined}
                              formatter={i !== 3 ? (v) => formatPrice(Number(v)) : undefined}
                              valueStyle={{ color: s.color, fontSize: 18, fontWeight: 600 }}
                            />
                          </Card>
                        </Col>
                      ))}
                    </Row>
                    <Card title="Doanh thu vs Lợi nhuận ước tính">
                      <ResponsiveContainer width="100%" height={260}>
                        <BarChart data={revenueItems.map((item: any) => ({
                          name: item._id,
                          'Doanh thu': item.revenue,
                          'Lợi nhuận': item.estimatedProfit,
                        }))} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                          <YAxis tickFormatter={formatK} tick={{ fontSize: 11 }} />
                          <ChartTooltip formatter={(v) => formatPrice(Number(v))} />
                          <Legend />
                          <Bar dataKey="Doanh thu" fill="#7c3aed" radius={[2, 2, 0, 0]} />
                          <Bar dataKey="Lợi nhuận" fill="#059669" radius={[2, 2, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </Card>
                  </>
                )}
              </div>
            ),
          },
          {
            key: 'channels',
            label: '🔗 Kênh bán',
            children: (
              <div>
                <div className="flex gap-3 mb-6 flex-wrap items-center justify-between">
                  <Space wrap>
                    <Select value={month} onChange={setMonth} options={MONTHS} style={{ width: 130 }} />
                    <Select value={year} onChange={setYear} options={YEARS} style={{ width: 100 }} />
                  </Space>
                  <ExportButtons
                    endpoint="/reports/export/orders"
                    baseParams={{ from: fromDate, to: toDate }}
                    filename={`don-hang-${year}-thang${month}`}
                  />
                </div>
                {channelsLoading ? (
                  <div className="flex justify-center py-12"><Spin /></div>
                ) : (
                  <Row gutter={[16, 16]}>
                    <Col xs={24} md={12}>
                      <Card title="Doanh thu theo kênh">
                        <ResponsiveContainer width="100%" height={280}>
                          <PieChart>
                            <Pie
                              data={channelsItems}
                              dataKey="revenue"
                              nameKey="_id"
                              cx="50%"
                              cy="50%"
                              outerRadius={100}
                              label={({ _id, percent }) => `${_id}: ${(percent * 100).toFixed(0)}%`}
                            >
                              {channelsItems.map((_: any, i: number) => (
                                <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                              ))}
                            </Pie>
                            <ChartTooltip formatter={(v) => formatPrice(Number(v))} />
                          </PieChart>
                        </ResponsiveContainer>
                      </Card>
                    </Col>
                    <Col xs={24} md={12}>
                      <Card title="Chi tiết theo kênh">
                        <Table
                          dataSource={channelsItems}
                          rowKey="_id"
                          pagination={false}
                          size="small"
                          columns={[
                            { title: 'Kênh', dataIndex: '_id', key: 'channel', render: (v: string) => <Tag color="purple">{v}</Tag> },
                            { title: 'Đơn hàng', dataIndex: 'orders', key: 'orders' },
                            { title: 'Doanh thu', dataIndex: 'revenue', key: 'revenue', render: (v: number) => formatPrice(v) },
                          ]}
                          locale={{ emptyText: 'Không có dữ liệu' }}
                        />
                      </Card>
                    </Col>
                  </Row>
                )}
              </div>
            ),
          },
        ]}
      />
    </div>
  );
}
