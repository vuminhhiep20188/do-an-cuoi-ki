import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Tabs,
  Table,
  Button,
  Tag,
  Modal,
  Form,
  Input,
  InputNumber,
  DatePicker,
  Select,
  message,
  Popconfirm,
  Empty,
  Spin,
  Card,
  Avatar,
} from 'antd';
import { PlusOutlined, SearchOutlined, ShopOutlined, FireOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import dayjs from 'dayjs';
import api, { formatPrice } from '../../services/api';

// ─── Product Picker Modal ────────────────────────────────────────────────────
function ProductPickerModal({
  open,
  onClose,
  onSelect,
}: {
  open: boolean;
  onClose: () => void;
  onSelect: (product: any) => void;
}) {
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const params: any = { limit: 24 };
      if (search) params.search = search;
      const res = await api.get('/products', { params });
      setProducts(res.data?.items || res.data || []);
    } catch {
      setProducts([]);
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    if (open) fetchProducts();
  }, [open, fetchProducts]);

  return (
    <Modal
      title={
        <div className="flex items-center gap-2">
          <ShopOutlined className="text-orange-500" />
          <span>Chọn sản phẩm từ danh mục</span>
        </div>
      }
      open={open}
      onCancel={onClose}
      footer={null}
      width={760}
    >
      <div className="mb-4 flex gap-2">
        <Input
          prefix={<SearchOutlined />}
          placeholder="Tìm tên sản phẩm, thương hiệu..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onPressEnter={fetchProducts}
          allowClear
        />
        <Button onClick={fetchProducts}>Tìm</Button>
      </div>
      {loading ? (
        <div className="flex justify-center py-10"><Spin /></div>
      ) : products.length === 0 ? (
        <Empty description="Không tìm thấy sản phẩm" />
      ) : (
        <div className="grid grid-cols-3 gap-3 max-h-[460px] overflow-y-auto">
          {products.map((p: any) => {
            const img = p.images?.[0] || p.image || '';
            const brand = p.brand || '';
            const volume = p.variants?.[0]?.volume || p.volume || '';
            const price = p.variants?.[0]?.price || p.price || 0;
            return (
              <div
                key={p._id}
                className="border border-gray-100 rounded-lg p-3 cursor-pointer hover:border-orange-400 hover:shadow-md transition-all"
                onClick={() => onSelect({ ...p, img, brand, volume, price })}
              >
                <div className="h-28 bg-gray-50 rounded flex items-center justify-center mb-2 overflow-hidden">
                  {img ? (
                    <img src={img} alt={p.name} className="h-full w-full object-cover" />
                  ) : (
                    <span className="text-3xl">🧴</span>
                  )}
                </div>
                <p className="text-[10px] text-gray-400 uppercase tracking-wide">{brand}</p>
                <p className="text-xs font-semibold text-gray-800 line-clamp-2 leading-tight">{p.name}</p>
                {volume && <p className="text-[10px] text-gray-400 mt-0.5">{volume}</p>}
                {price > 0 && <p className="text-[10px] text-orange-500 mt-0.5 font-medium">{formatPrice(price)}</p>}
              </div>
            );
          })}
        </div>
      )}
    </Modal>
  );
}

const { Option } = Select;
const { RangePicker } = DatePicker;

const STATUS_TAG: Record<string, { label: string; color: string }> = {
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
      if (diff <= 0) { setTimeLeft('Đã kết thúc'); return; }
      const h = Math.floor(diff / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      const s = Math.floor((diff % 60000) / 1000);
      setTimeLeft(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`);
    };
    calc();
    const interval = setInterval(calc, 1000);
    return () => clearInterval(interval);
  }, [endTime]);

  return <span className="font-mono text-sm">{timeLeft}</span>;
}

export default function MyAuctionsPage() {
  const [sellingAuctions, setSellingAuctions] = useState<any[]>([]);
  const [biddingAuctions, setBiddingAuctions] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<any>(null);
  const [form] = Form.useForm();

  const handleProductSelect = (product: any) => {
    setSelectedProduct(product);
    setPickerOpen(false);
    form.setFieldsValue({
      productId: product._id,
      productName: product.name,
      productBrand: product.brand || '',
      productVolume: product.variants?.[0]?.volume || product.volume || '',
      productImage: product.images?.[0] || product.image || '',
      productDescription: product.description || '',
      startingPrice: product.variants?.[0]?.price || product.price || undefined,
    });
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const [sellingRes, biddingRes] = await Promise.all([
        api.get('/auctions/me/selling'),
        api.get('/auctions/me/bidding'),
      ]);
      setSellingAuctions(sellingRes.data?.items || []);
      setBiddingAuctions(biddingRes.data?.items || []);
    } catch {
      message.error('Không thể tải dữ liệu');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleCancel = async (id: string) => {
    try {
      await api.delete(`/auctions/${id}`);
      message.success('Đã hủy phiên đấu giá');
      fetchData();
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Không thể hủy');
    }
  };

  const handleCreate = async (values: any) => {
    setCreating(true);
    try {
      const [startTime, endTime] = values.timeRange;
      await api.post('/auctions', {
        ...values,
        startTime: startTime.toISOString(),
        endTime: endTime.toISOString(),
        timeRange: undefined,
      });
      message.success('Tạo phiên đấu giá thành công!');
      setCreateModalOpen(false);
      form.resetFields();
      fetchData();
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Tạo thất bại');
    } finally {
      setCreating(false);
    }
  };

  const sellingColumns: ColumnsType<any> = [
    {
      title: 'Sản phẩm',
      dataIndex: 'productName',
      render: (name, row) => (
        <Link to={`/dau-gia/${row._id}`} className="font-medium text-gray-800 hover:text-orange-500">
          <div>{name}</div>
          <div className="text-xs text-gray-400">{row.productBrand} · {row.productVolume}</div>
        </Link>
      ),
    },
    {
      title: 'Giá khởi điểm',
      dataIndex: 'startingPrice',
      render: (v) => formatPrice(v),
    },
    {
      title: 'Giá hiện tại',
      dataIndex: 'currentPrice',
      render: (v) => <span className="font-bold text-orange-500">{formatPrice(v)}</span>,
    },
    {
      title: 'Lượt đặt',
      dataIndex: 'bids',
      render: (bids) => bids?.length || 0,
    },
    {
      title: 'Thời gian còn lại',
      dataIndex: 'endTime',
      render: (v, row) => row.status === 'active' ? <Countdown endTime={v} /> : '—',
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
      title: '',
      render: (_, row) =>
        ['active', 'pending'].includes(row.status) ? (
          <Popconfirm
            title="Hủy phiên đấu giá?"
            description="Hành động này không thể hoàn tác."
            onConfirm={() => handleCancel(row._id)}
            okText="Hủy phiên"
            cancelText="Không"
            okButtonProps={{ danger: true }}
          >
            <Button size="small" danger>Hủy</Button>
          </Popconfirm>
        ) : null,
    },
  ];

  const biddingColumns: ColumnsType<any> = [
    {
      title: 'Sản phẩm',
      dataIndex: 'productName',
      render: (name, row) => (
        <Link to={`/dau-gia/${row._id}`} className="font-medium text-gray-800 hover:text-orange-500">
          <div>{name}</div>
          <div className="text-xs text-gray-400">{row.productBrand}</div>
        </Link>
      ),
    },
    {
      title: 'Giá hiện tại',
      dataIndex: 'currentPrice',
      render: (v) => <span className="font-bold text-orange-500">{formatPrice(v)}</span>,
    },
    {
      title: 'Người đang dẫn',
      dataIndex: 'currentBidderId',
      render: (v) => v?.profile?.fullName || 'Ẩn danh',
    },
    {
      title: 'Thời gian còn lại',
      dataIndex: 'endTime',
      render: (v, row) => row.status === 'active' ? <Countdown endTime={v} /> : '—',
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
      title: '',
      render: (_, row) =>
        row.status === 'active' ? (
          <Link to={`/dau-gia/${row._id}`}>
            <Button size="small" style={{ backgroundColor: '#1C1816', color: 'white', borderColor: '#1C1816' }}>
              Đặt giá
            </Button>
          </Link>
        ) : null,
    },
  ];

  return (
    <div className="max-w-6xl mx-auto px-6 py-10">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Quản lý Đấu giá</h1>
          <p className="text-gray-400 text-sm mt-1">Theo dõi phiên bán và các lượt đặt giá của bạn</p>
        </div>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => setCreateModalOpen(true)}
          style={{ backgroundColor: '#1C1816', borderColor: '#1C1816' }}
        >
          Tạo phiên đấu giá
        </Button>
      </div>

      <Tabs
        items={[
          {
            key: 'selling',
            label: `Phiên của tôi (${sellingAuctions.length})`,
            children: (
              <Table
                columns={sellingColumns}
                dataSource={sellingAuctions}
                rowKey="_id"
                loading={loading}
                locale={{ emptyText: <Empty description="Chưa có phiên đấu giá nào" /> }}
                pagination={{ pageSize: 10 }}
              />
            ),
          },
          {
            key: 'bidding',
            label: `Đã tham gia (${biddingAuctions.length})`,
            children: (
              <Table
                columns={biddingColumns}
                dataSource={biddingAuctions}
                rowKey="_id"
                loading={loading}
                locale={{ emptyText: <Empty description="Chưa tham gia đấu giá nào" /> }}
                pagination={{ pageSize: 10 }}
              />
            ),
          },
        ]}
      />

      {/* Modal tạo phiên đấu giá */}
      <ProductPickerModal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelect={handleProductSelect}
      />

      <Modal
        title="Tạo phiên đấu giá mới"
        open={createModalOpen}
        onCancel={() => { setCreateModalOpen(false); form.resetFields(); setSelectedProduct(null); }}
        footer={null}
        width={620}
      >
        <Form form={form} layout="vertical" onFinish={handleCreate} className="mt-4">
          {/* Chọn sản phẩm từ danh mục */}
          <div className="mb-4">
            <Button
              icon={<ShopOutlined />}
              onClick={() => setPickerOpen(true)}
              style={{ borderColor: '#f97316', color: '#f97316' }}
              className="w-full"
            >
              {selectedProduct ? `Đã chọn: ${selectedProduct.name}` : 'Chọn từ danh mục sản phẩm'}
            </Button>
            {selectedProduct && (
              <div className="flex items-center gap-3 mt-2 p-2 bg-orange-50 rounded-lg border border-orange-100">
                {(selectedProduct.images?.[0] || selectedProduct.image) && (
                  <img
                    src={selectedProduct.images?.[0] || selectedProduct.image}
                    alt=""
                    className="h-12 w-12 object-cover rounded"
                  />
                )}
                <div>
                  <p className="text-xs font-semibold text-gray-800">{selectedProduct.name}</p>
                  <p className="text-[10px] text-gray-500">{selectedProduct.brand}</p>
                </div>
                <button
                  type="button"
                  className="ml-auto text-gray-400 hover:text-gray-600 text-xs"
                  onClick={() => { setSelectedProduct(null); form.resetFields(['productId', 'productName', 'productBrand', 'productVolume', 'productImage', 'productDescription']); }}
                >
                  Xóa
                </button>
              </div>
            )}
            <div className="text-center text-xs text-gray-400 my-3">— hoặc nhập thông tin thủ công —</div>
          </div>

          <Form.Item name="productId" hidden><Input /></Form.Item>

          <div className="grid grid-cols-2 gap-4">
            <Form.Item name="productName" label="Tên nước hoa" rules={[{ required: true }]} className="col-span-2">
              <Input placeholder="Ví dụ: Bleu de Chanel 100ml" />
            </Form.Item>

            <Form.Item name="productBrand" label="Thương hiệu">
              <Input placeholder="Chanel, Dior, Gucci..." />
            </Form.Item>

            <Form.Item name="productVolume" label="Dung tích">
              <Input placeholder="100ml, 50ml..." />
            </Form.Item>

            <Form.Item name="productCondition" label="Tình trạng" initialValue="good">
              <Select>
                <Option value="new">Mới 100%</Option>
                <Option value="like_new">Như mới (95%+)</Option>
                <Option value="good">Tốt (80-95%)</Option>
                <Option value="fair">Khá tốt (60-80%)</Option>
              </Select>
            </Form.Item>

            <Form.Item name="productImage" label="URL hình ảnh">
              <Input placeholder="https://..." />
            </Form.Item>

            <Form.Item name="productDescription" label="Mô tả sản phẩm" className="col-span-2">
              <Input.TextArea rows={3} placeholder="Mô tả chi tiết về sản phẩm..." />
            </Form.Item>

            <Form.Item
              name="startingPrice"
              label="Giá khởi điểm (VND)"
              rules={[{ required: true, message: 'Nhập giá khởi điểm' }]}
            >
              <InputNumber
                style={{ width: '100%' }}
                min={1000}
                step={10000}
                formatter={(v) => `${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
                parser={(v) => Number(v?.replace(/,/g, '') || 0) as any}
              />
            </Form.Item>

            <Form.Item name="minBidStep" label="Bước giá tối thiểu (VND)" initialValue={50000}>
              <InputNumber
                style={{ width: '100%' }}
                min={1000}
                step={10000}
                formatter={(v) => `${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
                parser={(v) => Number(v?.replace(/,/g, '') || 0) as any}
              />
            </Form.Item>

            <Form.Item
              name="timeRange"
              label="Thời gian đấu giá"
              rules={[{ required: true, message: 'Chọn thời gian' }]}
              className="col-span-2"
            >
              <RangePicker
                showTime
                style={{ width: '100%' }}
                format="DD/MM/YYYY HH:mm"
                disabledDate={(d) => d.isBefore(dayjs(), 'day')}
              />
            </Form.Item>
          </div>

          <div className="flex justify-end gap-3 mt-4">
            <Button onClick={() => { setCreateModalOpen(false); form.resetFields(); }}>Hủy</Button>
            <Button
              type="primary"
              htmlType="submit"
              loading={creating}
              style={{ backgroundColor: '#1C1816', borderColor: '#1C1816' }}
            >
              Tạo phiên đấu giá
            </Button>
          </div>
        </Form>
      </Modal>
    </div>
  );
}
