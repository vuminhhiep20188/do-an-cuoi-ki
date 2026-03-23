import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Button,
  Tag,
  Divider,
  InputNumber,
  Modal,
  Alert,
  Avatar,
  Timeline,
  Spin,
  message,
} from 'antd';
import {
  ClockCircleOutlined,
  UserOutlined,
  TrophyOutlined,
  FireOutlined,
  ArrowLeftOutlined,
} from '@ant-design/icons';
import api, { formatPrice } from '../../services/api';
import { useAuthStore } from '../../store/auth.store';

const CONDITION_LABELS: Record<string, { label: string; color: string }> = {
  new: { label: 'Mới', color: 'green' },
  like_new: { label: 'Như mới', color: 'cyan' },
  good: { label: 'Tốt', color: 'blue' },
  fair: { label: 'Khá tốt', color: 'orange' },
};

const STATUS_LABELS: Record<string, { label: string; color: string }> = {
  pending: { label: 'Chờ bắt đầu', color: 'default' },
  active: { label: 'Đang diễn ra', color: 'green' },
  completed: { label: 'Đã kết thúc', color: 'blue' },
  cancelled: { label: 'Đã hủy', color: 'red' },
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
    <span className={`font-mono text-3xl font-bold ${isUrgent ? 'text-red-500' : 'text-gray-800'}`}>
      {timeLeft}
    </span>
  );
}

export default function AuctionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const [auction, setAuction] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [bidAmount, setBidAmount] = useState<number | null>(null);
  const [bidModalOpen, setBidModalOpen] = useState(false);
  const [bidLoading, setBidLoading] = useState(false);

  const fetchAuction = async () => {
    try {
      const res = await api.get(`/auctions/${id}`);
      setAuction(res.data);
      const minBid = (res.data.currentPrice || res.data.startingPrice) + (res.data.minBidStep || 50000);
      setBidAmount(minBid);
    } catch {
      message.error('Không thể tải thông tin đấu giá');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAuction();
  }, [id]);

  const handleBid = async () => {
    if (!user) {
      message.warning('Vui lòng đăng nhập để đặt giá');
      navigate('/dang-nhap');
      return;
    }
    if (!bidAmount) return;

    Modal.confirm({
      title: 'Xác nhận đặt giá',
      content: (
        <div>
          <p>Bạn muốn đặt giá <strong>{formatPrice(bidAmount)}</strong> cho sản phẩm này?</p>
          <p className="text-gray-500 text-sm mt-1">Giá tối thiểu: {formatPrice((auction?.currentPrice || 0) + (auction?.minBidStep || 50000))}</p>
        </div>
      ),
      okText: 'Xác nhận đặt giá',
      cancelText: 'Hủy',
      okButtonProps: { style: { backgroundColor: '#1C1816' } },
      onOk: async () => {
        setBidLoading(true);
        try {
          await api.post(`/auctions/${id}/bid`, { amount: bidAmount });
          message.success('Đặt giá thành công!');
          setBidModalOpen(false);
          fetchAuction();
        } catch (err: any) {
          message.error(err.response?.data?.message || 'Đặt giá thất bại');
        } finally {
          setBidLoading(false);
        }
      },
    });
  };

  if (loading) {
    return (
      <div className="flex justify-center py-40">
        <Spin size="large" />
      </div>
    );
  }

  if (!auction) return null;

  const condition = CONDITION_LABELS[auction.productCondition] || { label: auction.productCondition, color: 'default' };
  const statusInfo = STATUS_LABELS[auction.status] || { label: auction.status, color: 'default' };
  const minNextBid = (auction.currentPrice || auction.startingPrice) + (auction.minBidStep || 50000);
  const isActive = auction.status === 'active' && new Date(auction.endTime) > new Date();
  const isSeller = user && auction.sellerId?._id === user._id;
  const isWinner = auction.winnerId?._id === user?._id;
  const sortedBids = [...(auction.bids || [])].sort(
    (a: any, b: any) => new Date(b.bidTime).getTime() - new Date(a.bidTime).getTime(),
  );

  return (
    <div className="max-w-6xl mx-auto px-6 py-10">
      <button
        onClick={() => navigate(-1)}
        className="flex items-center gap-2 text-gray-500 hover:text-gray-800 mb-6 transition-colors"
      >
        <ArrowLeftOutlined /> Quay lại danh sách đấu giá
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
        {/* Hình ảnh */}
        <div>
          <div className="rounded-2xl overflow-hidden bg-gray-50 aspect-square flex items-center justify-center">
            {auction.productImage ? (
              <img
                src={auction.productImage}
                alt={auction.productName}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="text-8xl">🧴</span>
            )}
          </div>
        </div>

        {/* Thông tin */}
        <div className="space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm text-gray-400 uppercase tracking-wider">{auction.productBrand}</p>
              <h1 className="text-2xl font-bold text-gray-900 mt-1">{auction.productName}</h1>
              {auction.productVolume && (
                <p className="text-sm text-gray-400 mt-0.5">{auction.productVolume}</p>
              )}
            </div>
            <div className="flex flex-col gap-2 items-end">
              <Tag color={statusInfo.color}>{statusInfo.label}</Tag>
              <Tag color={condition.color}>{condition.label}</Tag>
            </div>
          </div>

          {auction.productDescription && (
            <p className="text-gray-600 text-sm leading-relaxed">{auction.productDescription}</p>
          )}

          {/* Winner */}
          {auction.status === 'completed' && auction.winnerId && (
            <Alert
              type="success"
              icon={<TrophyOutlined />}
              showIcon
              message={
                <div>
                  <p className="font-semibold">Người thắng: {auction.winnerId?.profile?.fullName || 'Ẩn danh'}</p>
                  <p className="text-sm">Giá thắng: {formatPrice(auction.winningPrice)}</p>
                </div>
              }
            />
          )}

          {isWinner && (
            <Alert
              type="success"
              message="Chúc mừng! Bạn đã thắng phiên đấu giá này!"
              showIcon
            />
          )}

          <Divider />

          {/* Đếm ngược */}
          {isActive && (
            <div className="bg-gray-50 rounded-xl p-4 text-center">
              <p className="text-xs text-gray-400 uppercase tracking-wide mb-1">Thời gian còn lại</p>
              <Countdown endTime={auction.endTime} />
            </div>
          )}

          {/* Thông tin giá */}
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-gray-50 rounded-xl p-4">
              <p className="text-xs text-gray-400 uppercase tracking-wide">Giá khởi điểm</p>
              <p className="text-lg font-bold text-gray-700 mt-1">{formatPrice(auction.startingPrice)}</p>
            </div>
            <div className="bg-orange-50 rounded-xl p-4">
              <p className="text-xs text-orange-400 uppercase tracking-wide">Giá hiện tại</p>
              <p className="text-lg font-bold text-orange-600 mt-1">{formatPrice(auction.currentPrice)}</p>
            </div>
            <div className="bg-gray-50 rounded-xl p-4">
              <p className="text-xs text-gray-400 uppercase tracking-wide">Bước giá tối thiểu</p>
              <p className="text-sm font-semibold text-gray-700 mt-1">+ {formatPrice(auction.minBidStep)}</p>
            </div>
            <div className="bg-gray-50 rounded-xl p-4">
              <p className="text-xs text-gray-400 uppercase tracking-wide">Lượt đặt giá</p>
              <p className="text-lg font-bold text-gray-700 mt-1">{auction.bids?.length || 0}</p>
            </div>
          </div>

          {/* Người đang giữ giá */}
          {auction.currentBidderId && (
            <div className="flex items-center gap-3 bg-blue-50 rounded-xl p-4">
              <Avatar size={36} icon={<UserOutlined />} style={{ backgroundColor: '#7c3aed' }} />
              <div>
                <p className="text-xs text-blue-400 uppercase tracking-wide">Đang giữ giá cao nhất</p>
                <p className="font-semibold text-blue-800">
                  {auction.currentBidderId?.profile?.fullName || 'Người dùng ẩn danh'}
                </p>
              </div>
            </div>
          )}

          {/* Nút đặt giá */}
          {isActive && !isSeller && (
            <div className="space-y-3">
              <div>
                <label className="text-sm text-gray-600 mb-1 block">
                  Nhập giá của bạn (tối thiểu {formatPrice(minNextBid)})
                </label>
                <InputNumber
                  style={{ width: '100%' }}
                  size="large"
                  min={minNextBid}
                  step={auction.minBidStep || 50000}
                  value={bidAmount}
                  onChange={(v) => setBidAmount(v)}
                  formatter={(v) => `${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
                  parser={(v) => Number(v?.replace(/,/g, '') || 0) as any}
                  addonAfter="VND"
                />
              </div>
              <Button
                type="primary"
                size="large"
                block
                icon={<FireOutlined />}
                onClick={handleBid}
                loading={bidLoading}
                style={{ backgroundColor: '#1C1816', borderColor: '#1C1816', height: 48 }}
              >
                Đặt giá ngay
              </Button>
            </div>
          )}

          {isSeller && isActive && (
            <Alert
              type="info"
              message="Bạn là người bán — không thể tự đặt giá"
              showIcon
            />
          )}

          {!isActive && auction.status === 'active' && (
            <Alert type="warning" message="Phiên đấu giá đã hết thời gian" showIcon />
          )}

          {/* Thông tin thời gian */}
          <div className="text-sm text-gray-400 space-y-1">
            <p>Bắt đầu: {new Date(auction.startTime).toLocaleString('vi-VN')}</p>
            <p>Kết thúc: {new Date(auction.endTime).toLocaleString('vi-VN')}</p>
            <p>Mã phiên: <span className="font-mono text-gray-600">{auction.auctionCode}</span></p>
          </div>
        </div>
      </div>

      {/* Lịch sử đặt giá */}
      <div className="mt-12">
        <h2 className="text-xl font-bold text-gray-800 mb-6">Lịch sử đặt giá</h2>
        {sortedBids.length === 0 ? (
          <p className="text-gray-400 text-center py-8">Chưa có lượt đặt giá nào</p>
        ) : (
          <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="text-left px-4 py-3 text-gray-500 font-medium">#</th>
                  <th className="text-left px-4 py-3 text-gray-500 font-medium">Người đặt</th>
                  <th className="text-right px-4 py-3 text-gray-500 font-medium">Giá đặt</th>
                  <th className="text-right px-4 py-3 text-gray-500 font-medium">Thời gian</th>
                </tr>
              </thead>
              <tbody>
                {sortedBids.map((bid: any, index: number) => (
                  <tr
                    key={index}
                    className={`border-t border-gray-50 ${index === 0 ? 'bg-orange-50' : ''}`}
                  >
                    <td className="px-4 py-3 text-gray-400">{sortedBids.length - index}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Avatar size={24} icon={<UserOutlined />} style={{ backgroundColor: '#7c3aed' }} />
                        <span className={index === 0 ? 'font-semibold text-orange-600' : 'text-gray-700'}>
                          {bid.bidderName || bid.bidderId?.profile?.fullName || 'Ẩn danh'}
                        </span>
                        {index === 0 && (
                          <Tag color="orange" className="text-[10px]">Cao nhất</Tag>
                        )}
                      </div>
                    </td>
                    <td className={`px-4 py-3 text-right font-bold ${index === 0 ? 'text-orange-600' : 'text-gray-700'}`}>
                      {formatPrice(bid.amount)}
                    </td>
                    <td className="px-4 py-3 text-right text-gray-400">
                      {new Date(bid.bidTime).toLocaleString('vi-VN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
