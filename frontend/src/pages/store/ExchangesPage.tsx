import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Card,
  Row,
  Col,
  Select,
  Input,
  Button,
  Pagination,
  Empty,
  Spin,
  Tag,
  Avatar,
} from 'antd';
import { SearchOutlined, SwapOutlined, UserOutlined } from '@ant-design/icons';
import api from '../../services/api';

const { Option } = Select;

const CONDITION_LABELS: Record<string, { label: string; color: string }> = {
  new: { label: 'Mới', color: 'green' },
  like_new: { label: 'Như mới', color: 'cyan' },
  good: { label: 'Tốt', color: 'blue' },
  fair: { label: 'Khá tốt', color: 'orange' },
};

export default function ExchangesPage() {
  const [posts, setPosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState({
    brand: '',
    condition: '',
    search: '',
    sortBy: 'newest',
  });

  const fetchPosts = useCallback(async () => {
    setLoading(true);
    try {
      const params: any = { page, limit: 12 };
      if (filters.brand) params.brand = filters.brand;
      if (filters.condition) params.condition = filters.condition;
      if (filters.search) params.search = filters.search;
      if (filters.sortBy) params.sortBy = filters.sortBy;

      const res = await api.get('/exchange/posts', { params });
      setPosts(res.data?.items || []);
      setTotal(res.data?.total || 0);
    } catch {
      setPosts([]);
    } finally {
      setLoading(false);
    }
  }, [page, filters]);

  useEffect(() => {
    fetchPosts();
  }, [fetchPosts]);

  const handleFilterChange = (key: string, value: any) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
    setPage(1);
  };

  return (
    <div className="max-w-7xl mx-auto px-6 py-10">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-2">
          <SwapOutlined className="text-2xl text-purple-500" />
          <h1 className="text-3xl font-bold text-gray-900">Trao Đổi Nước Hoa</h1>
        </div>
        <p className="text-gray-500">Trao đổi nước hoa với cộng đồng — đổi mới cảm xúc, không tốn thêm chi phí</p>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl border border-gray-100 p-5 mb-6 shadow-sm">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="md:col-span-1">
            <label className="text-xs text-gray-500 uppercase tracking-wide mb-1.5 block">Tìm kiếm</label>
            <Input
              prefix={<SearchOutlined className="text-gray-400" />}
              placeholder="Tên nước hoa, thương hiệu..."
              value={filters.search}
              onChange={(e) => handleFilterChange('search', e.target.value)}
              allowClear
            />
          </div>

          <div>
            <label className="text-xs text-gray-500 uppercase tracking-wide mb-1.5 block">Thương hiệu</label>
            <Input
              placeholder="Chanel, Dior..."
              value={filters.brand}
              onChange={(e) => handleFilterChange('brand', e.target.value)}
              allowClear
            />
          </div>

          <div>
            <label className="text-xs text-gray-500 uppercase tracking-wide mb-1.5 block">Tình trạng</label>
            <Select
              style={{ width: '100%' }}
              placeholder="Tất cả"
              value={filters.condition || undefined}
              onChange={(v) => handleFilterChange('condition', v || '')}
              allowClear
            >
              <Option value="new">Mới</Option>
              <Option value="like_new">Như mới</Option>
              <Option value="good">Tốt</Option>
              <Option value="fair">Khá tốt</Option>
            </Select>
          </div>

          <div>
            <label className="text-xs text-gray-500 uppercase tracking-wide mb-1.5 block">Sắp xếp</label>
            <Select
              style={{ width: '100%' }}
              value={filters.sortBy}
              onChange={(v) => handleFilterChange('sortBy', v)}
            >
              <Option value="newest">Mới nhất</Option>
              <Option value="most_proposals">Nhiều đề nghị nhất</Option>
            </Select>
          </div>
        </div>
      </div>

      {/* Results */}
      {loading ? (
        <div className="flex justify-center py-20">
          <Spin size="large" />
        </div>
      ) : posts.length === 0 ? (
        <div className="text-center py-20">
          <Empty description="Không có bài đăng trao đổi nào" />
          <Link to="/tai-khoan/trao-doi">
            <Button
              type="primary"
              className="mt-4"
              style={{ backgroundColor: '#7c3aed', borderColor: '#7c3aed' }}
            >
              Đăng bài trao đổi đầu tiên
            </Button>
          </Link>
        </div>
      ) : (
        <>
          <p className="text-sm text-gray-400 mb-4">Tìm thấy {total} bài đăng</p>
          <Row gutter={[20, 20]}>
            {posts.map((post) => {
              const condition = CONDITION_LABELS[post.productCondition] || { label: post.productCondition, color: 'default' };
              return (
                <Col xs={24} sm={12} md={8} lg={6} key={post._id}>
                  <Card
                    hoverable
                    cover={
                      <div className="relative overflow-hidden h-52 bg-gray-50">
                        {post.productImage ? (
                          <img
                            src={post.productImage}
                            alt={post.productName}
                            className="w-full h-full object-cover transition-transform duration-300 hover:scale-105"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-5xl">🧴</div>
                        )}
                        <div className="absolute top-2 left-2">
                          <Tag color={condition.color}>{condition.label}</Tag>
                        </div>
                        {post.proposalCount > 0 && (
                          <div className="absolute top-2 right-2 bg-purple-600 text-white text-[10px] px-2 py-0.5 rounded-full">
                            {post.proposalCount} đề nghị
                          </div>
                        )}
                      </div>
                    }
                    bodyStyle={{ padding: '14px' }}
                    className="rounded-xl overflow-hidden"
                  >
                    <div className="space-y-2">
                      <p className="text-[10px] text-gray-400 uppercase tracking-wide">{post.productBrand}</p>
                      <p className="font-semibold text-gray-900 text-sm leading-tight line-clamp-2">{post.productName}</p>
                      {post.productVolume && (
                        <p className="text-xs text-gray-400">{post.productVolume}</p>
                      )}

                      <div className="bg-purple-50 rounded-lg p-2.5 mt-1">
                        <p className="text-[10px] text-purple-400 uppercase tracking-wide mb-1">Muốn đổi</p>
                        <p className="text-xs text-purple-800 line-clamp-2">{post.wantedDescription}</p>
                      </div>

                      <div className="flex items-center gap-2 pt-1">
                        <Avatar size={20} icon={<UserOutlined />} style={{ backgroundColor: '#7c3aed' }} />
                        <span className="text-xs text-gray-500">
                          {post.ownerId?.profile?.fullName || 'Ẩn danh'}
                        </span>
                      </div>

                      <Link to={`/trao-doi/${post._id}`}>
                        <Button
                          size="small"
                          block
                          className="mt-1"
                          style={{ borderColor: '#7c3aed', color: '#7c3aed' }}
                        >
                          Xem & Đề nghị trao đổi
                        </Button>
                      </Link>
                    </div>
                  </Card>
                </Col>
              );
            })}
          </Row>

          <div className="flex justify-center mt-10">
            <Pagination
              current={page}
              total={total}
              pageSize={12}
              onChange={setPage}
              showSizeChanger={false}
            />
          </div>
        </>
      )}
    </div>
  );
}
