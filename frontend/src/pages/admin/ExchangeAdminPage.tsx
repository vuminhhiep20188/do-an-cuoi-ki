import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Table,
  Tag,
  Button,
  Input,
  Select,
  message,
  Tabs,
  Avatar,
  Drawer,
  Statistic,
  Row,
  Col,
  Card,
  Empty,
} from 'antd';
import {
  SearchOutlined,
  SwapOutlined,
  EyeOutlined,
  UserOutlined,
} from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import api from '../../services/api';

const { Option } = Select;

const POST_STATUS_TAG: Record<string, { label: string; color: string }> = {
  open: { label: 'Đang mở', color: 'green' },
  closed: { label: 'Đã đóng', color: 'default' },
};

const REQ_STATUS_TAG: Record<string, { label: string; color: string }> = {
  pending: { label: 'Chờ phản hồi', color: 'default' },
  accepted: { label: 'Đã chấp nhận', color: 'green' },
  rejected: { label: 'Đã từ chối', color: 'red' },
  cancelled: { label: 'Đã hủy', color: 'orange' },
  completed: { label: 'Hoàn tất', color: 'blue' },
};

const CONDITION_LABELS: Record<string, string> = {
  new: 'Mới',
  like_new: 'Như mới',
  good: 'Tốt',
  fair: 'Khá tốt',
};

export default function ExchangeAdminPage() {
  const [posts, setPosts] = useState<any[]>([]);
  const [requests, setRequests] = useState<any[]>([]);
  const [loadingPosts, setLoadingPosts] = useState(false);
  const [loadingReqs, setLoadingReqs] = useState(false);
  const [totalPosts, setTotalPosts] = useState(0);
  const [totalReqs, setTotalReqs] = useState(0);
  const [pagePosts, setPagePosts] = useState(1);
  const [pageReqs, setPageReqs] = useState(1);
  const [searchPosts, setSearchPosts] = useState('');
  const [statusFilterPosts, setStatusFilterPosts] = useState('');
  const [statusFilterReqs, setStatusFilterReqs] = useState('');

  // Drawer xem chi tiết đề nghị
  const [selectedReq, setSelectedReq] = useState<any>(null);
  const [reqDrawerOpen, setReqDrawerOpen] = useState(false);

  const fetchPosts = async () => {
    setLoadingPosts(true);
    try {
      const params: any = { page: pagePosts, limit: 20, status: statusFilterPosts || undefined };
      if (searchPosts) params.search = searchPosts;
      const res = await api.get('/exchange/admin/posts', { params });
      setPosts(res.data?.items || []);
      setTotalPosts(res.data?.total || 0);
    } catch {
      message.error('Không thể tải danh sách bài đăng');
    } finally {
      setLoadingPosts(false);
    }
  };

  const fetchRequests = async () => {
    setLoadingReqs(true);
    try {
      const params: any = { page: pageReqs, limit: 20 };
      if (statusFilterReqs) params.status = statusFilterReqs;
      const res = await api.get('/exchange/admin/requests', { params });
      setRequests(res.data?.items || []);
      setTotalReqs(res.data?.total || 0);
    } catch {
      message.error('Không thể tải danh sách đề nghị');
    } finally {
      setLoadingReqs(false);
    }
  };

  useEffect(() => { fetchPosts(); }, [pagePosts, statusFilterPosts, searchPosts]);
  useEffect(() => { fetchRequests(); }, [pageReqs, statusFilterReqs]);

  const postColumns: ColumnsType<any> = [
    {
      title: 'Mã bài',
      dataIndex: 'postCode',
      render: (v, row) => (
        <Link to={`/trao-doi/${row._id}`} target="_blank" className="font-mono text-xs text-purple-600 hover:underline">
          {v}
        </Link>
      ),
      width: 140,
    },
    {
      title: 'Sản phẩm đăng',
      dataIndex: 'productName',
      render: (name, row) => (
        <div className="flex items-center gap-2">
          <div className="h-10 w-10 rounded bg-gray-100 flex items-center justify-center overflow-hidden flex-shrink-0">
            {row.productImage ? (
              <img src={row.productImage} alt="" className="h-full w-full object-cover" />
            ) : (
              <span className="text-lg">🧴</span>
            )}
          </div>
          <div>
            <div className="font-medium text-sm text-gray-800">{name}</div>
            <div className="text-xs text-gray-400">{row.productBrand} · {row.productVolume}</div>
          </div>
        </div>
      ),
    },
    {
      title: 'Tình trạng',
      dataIndex: 'productCondition',
      render: (v) => <Tag>{CONDITION_LABELS[v] || v}</Tag>,
    },
    {
      title: 'Muốn đổi',
      dataIndex: 'wantedDescription',
      render: (v) => <span className="text-xs text-gray-600 line-clamp-2">{v}</span>,
      width: 180,
    },
    {
      title: 'Người đăng',
      dataIndex: 'ownerId',
      render: (v) => (
        <div className="flex items-center gap-1.5">
          <Avatar size={20} icon={<UserOutlined />} style={{ backgroundColor: '#7c3aed' }} />
          <span className="text-sm">{v?.profile?.fullName || v?.email || '—'}</span>
        </div>
      ),
    },
    {
      title: 'Đề nghị',
      dataIndex: 'proposalCount',
      render: (v) => <Tag color={v > 0 ? 'purple' : 'default'}>{v} đề nghị</Tag>,
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      render: (v) => {
        const s = POST_STATUS_TAG[v] || { label: v, color: 'default' };
        return <Tag color={s.color}>{s.label}</Tag>;
      },
    },
    {
      title: 'Ngày đăng',
      dataIndex: 'createdAt',
      render: (v) => new Date(v).toLocaleDateString('vi-VN'),
    },
  ];

  const reqColumns: ColumnsType<any> = [
    {
      title: 'Mã yêu cầu',
      dataIndex: 'requestCode',
      render: (v) => <span className="font-mono text-xs text-gray-600">{v}</span>,
      width: 140,
    },
    {
      title: 'Bài đăng',
      dataIndex: 'postId',
      render: (post) => post ? (
        <Link to={`/trao-doi/${post._id}`} target="_blank" className="text-sm hover:text-purple-600">
          {post.productName}
        </Link>
      ) : '—',
    },
    {
      title: 'Người đề nghị',
      dataIndex: 'proposerId',
      render: (v) => (
        <div className="flex items-center gap-1.5">
          <Avatar size={20} icon={<UserOutlined />} style={{ backgroundColor: '#7c3aed' }} />
          <span className="text-sm">{v?.profile?.fullName || v?.email || '—'}</span>
        </div>
      ),
    },
    {
      title: 'Sản phẩm đề nghị',
      dataIndex: 'offeredProductName',
      render: (name, row) => (
        <div>
          <div className="font-medium text-sm">{name}</div>
          <div className="text-xs text-gray-400">
            {row.offeredProductBrand} · {row.offeredProductVolume} · {CONDITION_LABELS[row.offeredProductCondition] || row.offeredProductCondition}
          </div>
        </div>
      ),
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      render: (v) => {
        const s = REQ_STATUS_TAG[v] || { label: v, color: 'default' };
        return <Tag color={s.color}>{s.label}</Tag>;
      },
    },
    {
      title: 'Ngày gửi',
      dataIndex: 'createdAt',
      render: (v) => new Date(v).toLocaleDateString('vi-VN'),
    },
    {
      title: '',
      render: (_, row) => (
        <Button
          size="small"
          icon={<EyeOutlined />}
          onClick={() => { setSelectedReq(row); setReqDrawerOpen(true); }}
        >
          Chi tiết
        </Button>
      ),
    },
  ];

  // Count stats from loaded data
  const openPosts = posts.filter((p) => p.status === 'open').length;
  const closedPosts = posts.filter((p) => p.status === 'closed').length;
  const acceptedReqs = requests.filter((r) => r.status === 'accepted').length;
  const completedReqs = requests.filter((r) => r.status === 'completed').length;

  return (
    <div>
      <div className="flex items-center gap-3 mb-6">
        <SwapOutlined className="text-purple-500 text-xl" />
        <div>
          <h1 className="text-xl font-bold text-gray-900">Quản lý Trao đổi</h1>
          <p className="text-gray-400 text-sm mt-0.5">Theo dõi bài đăng và đề nghị trao đổi toàn hệ thống</p>
        </div>
      </div>

      {/* Stats */}
      <Row gutter={16} className="mb-6">
        {[
          { label: 'Bài đăng đang mở', value: openPosts, color: '#16a34a' },
          { label: 'Bài đăng đã đóng', value: closedPosts, color: '#6b7280' },
          { label: 'Đề nghị chấp nhận', value: acceptedReqs, color: '#7c3aed' },
          { label: 'Trao đổi hoàn tất', value: completedReqs, color: '#2563eb' },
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

      <Tabs
        items={[
          {
            key: 'posts',
            label: `Bài đăng (${totalPosts})`,
            children: (
              <>
                <div className="flex gap-3 mb-4">
                  <Input
                    prefix={<SearchOutlined />}
                    placeholder="Tìm tên sản phẩm, thương hiệu..."
                    value={searchPosts}
                    onChange={(e) => setSearchPosts(e.target.value)}
                    onPressEnter={fetchPosts}
                    style={{ width: 300 }}
                    allowClear
                  />
                  <Select
                    placeholder="Tất cả trạng thái"
                    value={statusFilterPosts || undefined}
                    onChange={(v) => setStatusFilterPosts(v || '')}
                    style={{ width: 180 }}
                    allowClear
                  >
                    <Option value="open">Đang mở</Option>
                    <Option value="closed">Đã đóng</Option>
                  </Select>
                  <Button onClick={fetchPosts}>Tìm</Button>
                </div>
                <Table
                  columns={postColumns}
                  dataSource={posts}
                  rowKey="_id"
                  loading={loadingPosts}
                  scroll={{ x: 1000 }}
                  locale={{ emptyText: <Empty description="Không có bài đăng nào" /> }}
                  pagination={{
                    current: pagePosts,
                    total: totalPosts,
                    pageSize: 20,
                    onChange: setPagePosts,
                    showTotal: (t) => `${t} bài đăng`,
                  }}
                />
              </>
            ),
          },
          {
            key: 'requests',
            label: `Đề nghị trao đổi (${totalReqs})`,
            children: (
              <>
                <div className="flex gap-3 mb-4">
                  <Select
                    placeholder="Tất cả trạng thái"
                    value={statusFilterReqs || undefined}
                    onChange={(v) => setStatusFilterReqs(v || '')}
                    style={{ width: 200 }}
                    allowClear
                  >
                    <Option value="pending">Chờ phản hồi</Option>
                    <Option value="accepted">Đã chấp nhận</Option>
                    <Option value="rejected">Đã từ chối</Option>
                    <Option value="cancelled">Đã hủy</Option>
                    <Option value="completed">Hoàn tất</Option>
                  </Select>
                  <Button onClick={fetchRequests}>Lọc</Button>
                </div>
                <Table
                  columns={reqColumns}
                  dataSource={requests}
                  rowKey="_id"
                  loading={loadingReqs}
                  scroll={{ x: 1000 }}
                  locale={{ emptyText: <Empty description="Không có đề nghị nào" /> }}
                  pagination={{
                    current: pageReqs,
                    total: totalReqs,
                    pageSize: 20,
                    onChange: setPageReqs,
                    showTotal: (t) => `${t} đề nghị`,
                  }}
                />
              </>
            ),
          },
        ]}
      />

      {/* Drawer chi tiết đề nghị */}
      <Drawer
        title="Chi tiết đề nghị trao đổi"
        open={reqDrawerOpen}
        onClose={() => setReqDrawerOpen(false)}
        width={480}
      >
        {selectedReq && (
          <div className="space-y-4">
            <div className="flex justify-between items-start">
              <span className="font-mono text-xs text-gray-500">{selectedReq.requestCode}</span>
              <Tag color={REQ_STATUS_TAG[selectedReq.status]?.color || 'default'}>
                {REQ_STATUS_TAG[selectedReq.status]?.label || selectedReq.status}
              </Tag>
            </div>

            <div className="bg-gray-50 rounded-xl p-4">
              <p className="text-xs text-purple-400 uppercase tracking-wide mb-2">Bài đăng gốc</p>
              {selectedReq.postId ? (
                <Link to={`/trao-doi/${selectedReq.postId._id}`} target="_blank" className="font-medium hover:text-purple-600">
                  {selectedReq.postId.productName}
                </Link>
              ) : '—'}
            </div>

            <div className="bg-purple-50 rounded-xl p-4">
              <p className="text-xs text-purple-400 uppercase tracking-wide mb-2">Sản phẩm đề nghị</p>
              <div className="flex items-center gap-3">
                {selectedReq.offeredProductImage && (
                  <img src={selectedReq.offeredProductImage} alt="" className="h-16 w-16 object-cover rounded" />
                )}
                <div>
                  <p className="font-semibold text-gray-800">{selectedReq.offeredProductName}</p>
                  <p className="text-sm text-gray-500">
                    {selectedReq.offeredProductBrand} · {selectedReq.offeredProductVolume}
                  </p>
                  <Tag className="mt-1">{CONDITION_LABELS[selectedReq.offeredProductCondition] || selectedReq.offeredProductCondition}</Tag>
                </div>
              </div>
            </div>

            {selectedReq.message && (
              <div className="bg-blue-50 rounded-xl p-4">
                <p className="text-xs text-blue-400 uppercase tracking-wide mb-1">Lời nhắn</p>
                <p className="text-sm text-gray-700 italic">"{selectedReq.message}"</p>
              </div>
            )}

            <div className="space-y-2 text-sm text-gray-500">
              <div className="flex justify-between">
                <span>Người đề nghị</span>
                <span className="font-medium text-gray-800">
                  {selectedReq.proposerId?.profile?.fullName || selectedReq.proposerId?.email || '—'}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Chủ bài đăng</span>
                <span className="font-medium text-gray-800">
                  {selectedReq.ownerId?.profile?.fullName || selectedReq.ownerId?.email || '—'}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Ngày gửi</span>
                <span>{new Date(selectedReq.createdAt).toLocaleString('vi-VN')}</span>
              </div>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
