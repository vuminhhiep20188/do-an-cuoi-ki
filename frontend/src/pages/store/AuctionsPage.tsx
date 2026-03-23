import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Card,
  Row,
  Col,
  Select,
  Input,
  Slider,
  Tag,
  Button,
  Pagination,
  Empty,
  Spin,
  Badge,
} from 'antd';
import { SearchOutlined, ClockCircleOutlined, FireOutlined } from '@ant-design/icons';
import api, { formatPrice } from '../../services/api';

const { Option } = Select;

interface Auction {
  _id: string;
  auctionCode: string;
  productName: string;
  productBrand: string;
  productVolume: string;
  productImage: string;
  productCondition: string;
  startingPrice: number;
  currentPrice: number;
  minBidStep: number;
  endTime: string;
  status: string;
  bids: any[];
}

const CONDITION_LABELS: Record<string, { label: string; color: string }> = {
  new: { label: 'Mới', color: 'green' },
  like_new: { label: 'Như mới', color: 'cyan' },
  good: { label: 'Tốt', color: 'blue' },
  fair: { label: 'Khá tốt', color: 'orange' },
};

function Countdown({ endTime }: { endTime: string }) {
  const [timeLeft, setTimeLeft] = useState('');

  useEffect(() => {
    const calc = () => {
      const diff = new Date(endTime).getTime() - Date.now();
      if (diff <= 0) {
        setTimeLeft('Đã kết thúc');
        return;
      }
      const h = Math.floor(diff / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      const s = Math.floor((diff % 60000) / 1000);
      setTimeLeft(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`);
    };
    calc();
    const interval = setInterval(calc, 1000);
    return () => clearInterval(interval);
  }, [endTime]);

  const isUrgent = new Date(endTime).getTime() - Date.now() < 3600000;
  return (
    <span className={`font-mono text-sm font-bold ${isUrgent ? 'text-red-500' : 'text-gray-700'}`}>
      {timeLeft}
    </span>
  );
}

export default function AuctionsPage() {
  const [auctions, setAuctions] = useState<Auction[]>([]);
  const [loading, setLoading] = useState(false);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState({
    brand: '',
    condition: '',
    sortBy: 'ending_soon',
    minPrice: 0,
    maxPrice: 0,
  });

  const fetchAuctions = useCallback(async () => {
    setLoading(true);
    try {
      const params: any = { page, limit: 12, status: 'active' };
      if (filters.brand) params.brand = filters.brand;
      if (filters.condition) params.condition = filters.condition;
      if (filters.sortBy) params.sortBy = filters.sortBy;
      if (filters.minPrice > 0) params.minPrice = filters.minPrice;
      if (filters.maxPrice > 0) params.maxPrice = filters.maxPrice;

      const res = await api.get('/auctions', { params });
      setAuctions(res.data?.items || []);
      setTotal(res.data?.total || 0);
    } catch {
      setAuctions([]);
    } finally {
      setLoading(false);
    }
  }, [page, filters]);

  useEffect(() => {
    fetchAuctions();
  }, [fetchAuctions]);

  const handleFilterChange = (key: string, value: any) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
    setPage(1);
  };

  return (
    <div className="max-w-7xl mx-auto px-6 py-10">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-2">
          <FireOutlined className="text-2xl text-orange-500" />
          <h1 className="text-3xl font-bold text-gray-900">Đấu Giá Nước Hoa</h1>
        </div>
        <p className="text-gray-500">Săn hàng hiếm, limited edition với giá tốt nhất</p>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl border border-gray-100 p-5 mb-6 shadow-sm">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="text-xs text-gray-500 uppercase tracking-wide mb-1.5 block">Thương hiệu</label>
            <Input
              prefix={<SearchOutlined className="text-gray-400" />}
              placeholder="Tìm theo thương hiệu..."
              value={filters.brand}
              onChange={(e) => handleFilterChange('brand', e.target.value)}
              allowClear
            />
          </div>

          <div>
            <label className="text-xs text-gray-500 uppercase tracking-wide mb-1.5 block">Tình trạng</label>
            <Select
              style={{ width: '100%' }}
              placeholder="Tất cả tình trạng"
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
              <Option value="ending_soon">Sắp hết hạn</Option>
              <Option value="highest_price">Giá cao nhất</Option>
              <Option value="most_bids">Nhiều lượt đặt giá</Option>
              <Option value="newest">Mới đăng nhất</Option>
            </Select>
          </div>

          <div className="flex items-end">
            <Button
              type="primary"
              onClick={fetchAuctions}
              style={{ backgroundColor: '#1C1816', borderColor: '#1C1816' }}
              className="w-full"
            >
              Lọc kết quả
            </Button>
          </div>
        </div>

        <div className="mt-4">
          <label className="text-xs text-gray-500 uppercase tracking-wide mb-2 block">
            Khoảng giá: {filters.minPrice > 0 ? formatPrice(filters.minPrice) : '0'} —{' '}
            {filters.maxPrice > 0 ? formatPrice(filters.maxPrice) : 'Không giới hạn'}
          </label>
          <Slider
            range
            min={0}
            max={20000000}
            step={100000}
            value={[filters.minPrice, filters.maxPrice]}
            onChange={([min, max]) => {
              setFilters((p) => ({ ...p, minPrice: min, maxPrice: max }));
            }}
            tooltip={{ formatter: (v) => formatPrice(v || 0) }}
          />
        </div>
      </div>

      {/* Results */}
      {loading ? (
        <div className="flex justify-center py-20">
          <Spin size="large" />
        </div>
      ) : auctions.length === 0 ? (
        <Empty description="Không có phiên đấu giá nào đang diễn ra" className="py-20" />
      ) : (
        <>
          <p className="text-sm text-gray-400 mb-4">Tìm thấy {total} phiên đấu giá</p>
          <Row gutter={[20, 20]}>
            {auctions.map((auction) => {
              const condition = CONDITION_LABELS[auction.productCondition] || { label: auction.productCondition, color: 'default' };
              const bidCount = auction.bids?.length || 0;
              return (
                <Col xs={24} sm={12} md={8} lg={6} key={auction._id}>
                  <Card
                    hoverable
                    cover={
                      <div className="relative overflow-hidden h-52 bg-gray-50">
                        {auction.productImage ? (
                          <img
                            src={auction.productImage}
                            alt={auction.productName}
                            className="w-full h-full object-cover transition-transform duration-300 hover:scale-105"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-5xl">🧴</div>
                        )}
                        <div className="absolute top-2 left-2">
                          <Tag color={condition.color}>{condition.label}</Tag>
                        </div>
                        <div className="absolute top-2 right-2 bg-black/70 text-white text-[10px] px-2 py-0.5 rounded-full">
                          {bidCount} lượt đặt
                        </div>
                      </div>
                    }
                    bodyStyle={{ padding: '14px' }}
                    className="rounded-xl overflow-hidden"
                  >
                    <div className="space-y-2">
                      <p className="text-[10px] text-gray-400 uppercase tracking-wide">{auction.productBrand}</p>
                      <p className="font-semibold text-gray-900 text-sm leading-tight line-clamp-2">{auction.productName}</p>
                      {auction.productVolume && (
                        <p className="text-xs text-gray-400">{auction.productVolume}</p>
                      )}

                      <div className="pt-1 border-t border-gray-100">
                        <div className="flex justify-between items-center">
                          <span className="text-[10px] text-gray-400">Giá hiện tại</span>
                          <span className="font-bold text-orange-500 text-sm">{formatPrice(auction.currentPrice)}</span>
                        </div>
                        <div className="flex justify-between items-center mt-1">
                          <span className="text-[10px] text-gray-400 flex items-center gap-1">
                            <ClockCircleOutlined /> Còn lại
                          </span>
                          <Countdown endTime={auction.endTime} />
                        </div>
                      </div>

                      <Link to={`/dau-gia/${auction._id}`}>
                        <Button
                          type="primary"
                          size="small"
                          block
                          className="mt-2"
                          style={{ backgroundColor: '#1C1816', borderColor: '#1C1816' }}
                        >
                          Đặt giá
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
