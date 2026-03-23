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
  Select,
  message,
  Popconfirm,
  Empty,
  Avatar,
  Drawer,
  Spin,
} from 'antd';
import {
  PlusOutlined,
  EyeOutlined,
  CheckOutlined,
  CloseOutlined,
  SwapOutlined,
  ShopOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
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
          <ShopOutlined className="text-purple-500" />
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
                className="border border-gray-100 rounded-lg p-3 cursor-pointer hover:border-purple-400 hover:shadow-md transition-all"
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
                {price > 0 && <p className="text-[10px] text-purple-500 mt-0.5 font-medium">{formatPrice(price)}</p>}
              </div>
            );
          })}
        </div>
      )}
    </Modal>
  );
}

const { Option } = Select;

const STATUS_TAG: Record<string, { label: string; color: string }> = {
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

export default function MyExchangesPage() {
  const [myPosts, setMyPosts] = useState<any[]>([]);
  const [mySent, setMySent] = useState<any[]>([]);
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
      productName: product.name,
      productBrand: product.brand || '',
      productVolume: product.variants?.[0]?.volume || product.volume || '',
      productImage: product.images?.[0] || product.image || '',
      productDescription: product.description || '',
    });
  };

  // Xem đề nghị cho 1 bài đăng
  const [selectedPost, setSelectedPost] = useState<any>(null);
  const [proposalsDrawerOpen, setProposalsDrawerOpen] = useState(false);
  const [proposals, setProposals] = useState<any[]>([]);
  const [proposalsLoading, setProposalsLoading] = useState(false);
  const [respondingId, setRespondingId] = useState<string | null>(null);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [postsRes, sentRes] = await Promise.all([
        api.get('/exchange/posts/me'),
        api.get('/exchange/requests/me/sent'),
      ]);
      setMyPosts(postsRes.data?.items || []);
      setMySent(sentRes.data?.items || []);
    } catch {
      message.error('Không thể tải dữ liệu');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const fetchProposals = async (postId: string) => {
    setProposalsLoading(true);
    try {
      const res = await api.get(`/exchange/posts/${postId}/requests`);
      // Backend trả { items, total, ... } sau khi qua TransformInterceptor
      const data = res.data;
      const list = Array.isArray(data) ? data : (data?.items || []);
      setProposals(list);
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Không thể tải đề nghị');
    } finally {
      setProposalsLoading(false);
    }
  };

  const handleViewProposals = (post: any) => {
    setSelectedPost(post);
    setProposalsDrawerOpen(true);
    fetchProposals(post._id);
  };

  const handleRespond = async (requestId: string, action: 'accept' | 'reject') => {
    if (respondingId) return;
    setRespondingId(requestId);
    try {
      await api.patch(`/exchange/requests/${requestId}/${action}`);
      message.success(action === 'accept' ? 'Đã chấp nhận đề nghị' : 'Đã từ chối đề nghị');
      fetchProposals(selectedPost._id);
      fetchData();
    } catch (err: any) {
      const msg = err.response?.data?.error?.message || err.response?.data?.message || err.message || 'Thao tác thất bại';
      message.error(typeof msg === 'string' ? msg : JSON.stringify(msg));
    } finally {
      setRespondingId(null);
    }
  };

  const handleComplete = async (requestId: string) => {
    try {
      await api.patch(`/exchange/requests/${requestId}/complete`);
      message.success('Đã xác nhận hoàn tất trao đổi');
      fetchProposals(selectedPost._id);
      fetchData();
    } catch (err: any) {
      message.error(err.response?.data?.error?.message || err.response?.data?.message || 'Thao tác thất bại');
    }
  };

  const handleCancelRequest = async (requestId: string) => {
    try {
      await api.delete(`/exchange/requests/${requestId}`);
      message.success('Đã hủy đề nghị trao đổi');
      fetchData();
    } catch (err: any) {
      message.error(err.response?.data?.error?.message || err.response?.data?.message || 'Không thể hủy');
    }
  };

  const handleClosePost = async (postId: string) => {
    try {
      await api.patch(`/exchange/posts/${postId}/close`);
      message.success('Đã đóng bài đăng');
      fetchData();
    } catch (err: any) {
      message.error(err.response?.data?.error?.message || err.response?.data?.message || 'Thao tác thất bại');
    }
  };

  const handleCreatePost = async (values: any) => {
    setCreating(true);
    try {
      await api.post('/exchange/posts', values);
      message.success('Đăng bài trao đổi thành công!');
      setCreateModalOpen(false);
      form.resetFields();
      fetchData();
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Đăng bài thất bại');
    } finally {
      setCreating(false);
    }
  };

  const myPostsColumns: ColumnsType<any> = [
    {
      title: 'Sản phẩm của tôi',
      dataIndex: 'productName',
      render: (name, row) => (
        <Link to={`/trao-doi/${row._id}`} className="hover:text-purple-600">
          <div className="font-medium text-gray-800">{name}</div>
          <div className="text-xs text-gray-400">{row.productBrand} · {row.productVolume}</div>
        </Link>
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
      render: (v) => <span className="text-sm text-gray-600 line-clamp-2">{v}</span>,
      width: 200,
    },
    {
      title: 'Đề nghị',
      dataIndex: 'proposalCount',
      render: (v) => (
        <Tag color={v > 0 ? 'purple' : 'default'}>{v} đề nghị</Tag>
      ),
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      render: (v) => <Tag color={v === 'open' ? 'green' : 'default'}>{v === 'open' ? 'Đang mở' : 'Đã đóng'}</Tag>,
    },
    {
      title: 'Hành động',
      render: (_, row) => (
        <div className="flex gap-2">
          <Button
            size="small"
            icon={<EyeOutlined />}
            onClick={() => handleViewProposals(row)}
          >
            Xem đề nghị
          </Button>
          {row.status === 'open' && (
            <Popconfirm
              title="Đóng bài đăng?"
              description="Bài đăng sẽ không nhận thêm đề nghị."
              onConfirm={() => handleClosePost(row._id)}
              okText="Đóng"
              cancelText="Không"
            >
              <Button size="small">Đóng</Button>
            </Popconfirm>
          )}
        </div>
      ),
    },
  ];

  const sentColumns: ColumnsType<any> = [
    {
      title: 'Bài đăng',
      dataIndex: 'postId',
      render: (post) => post ? (
        <Link to={`/trao-doi/${post._id}`} className="hover:text-purple-600">
          <div className="font-medium text-gray-800">{post.productName}</div>
          <div className="text-xs text-gray-400 font-mono">{post.postCode}</div>
        </Link>
      ) : '—',
    },
    {
      title: 'Sản phẩm tôi đề nghị',
      dataIndex: 'offeredProductName',
      render: (name, row) => (
        <div>
          <div className="font-medium text-gray-800">{name}</div>
          <div className="text-xs text-gray-400">{row.offeredProductBrand} · {row.offeredProductVolume}</div>
        </div>
      ),
    },
    {
      title: 'Lời nhắn',
      dataIndex: 'message',
      render: (v) => <span className="text-sm text-gray-500 line-clamp-2">{v || '—'}</span>,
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
      title: 'Ngày gửi',
      dataIndex: 'createdAt',
      render: (v) => new Date(v).toLocaleDateString('vi-VN'),
    },
    {
      title: '',
      render: (_, row) => (
        <div className="flex gap-2">
          {row.status === 'pending' && (
            <Popconfirm
              title="Hủy đề nghị?"
              onConfirm={() => handleCancelRequest(row._id)}
              okText="Hủy"
              cancelText="Không"
              okButtonProps={{ danger: true }}
            >
              <Button size="small" danger>Hủy</Button>
            </Popconfirm>
          )}
          {row.status === 'accepted' && (
            <Button
              size="small"
              type="primary"
              onClick={() => handleComplete(row._id)}
              style={{ backgroundColor: '#7c3aed', borderColor: '#7c3aed' }}
            >
              Xác nhận hoàn tất
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="max-w-6xl mx-auto px-6 py-10">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Quản lý Trao đổi</h1>
          <p className="text-gray-400 text-sm mt-1">Bài đăng và đề nghị trao đổi của bạn</p>
        </div>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => setCreateModalOpen(true)}
          style={{ backgroundColor: '#7c3aed', borderColor: '#7c3aed' }}
        >
          Đăng bài trao đổi
        </Button>
      </div>

      <Tabs
        items={[
          {
            key: 'my-posts',
            label: `Bài đăng của tôi (${myPosts.length})`,
            children: (
              <Table
                columns={myPostsColumns}
                dataSource={myPosts}
                rowKey="_id"
                loading={loading}
                locale={{ emptyText: <Empty description="Chưa có bài đăng nào" /> }}
                pagination={{ pageSize: 10 }}
                scroll={{ x: 800 }}
              />
            ),
          },
          {
            key: 'sent',
            label: `Đề nghị đã gửi (${mySent.length})`,
            children: (
              <Table
                columns={sentColumns}
                dataSource={mySent}
                rowKey="_id"
                loading={loading}
                locale={{ emptyText: <Empty description="Chưa gửi đề nghị nào" /> }}
                pagination={{ pageSize: 10 }}
                scroll={{ x: 800 }}
              />
            ),
          },
        ]}
      />

      {/* Drawer xem đề nghị */}
      <Drawer
        title={
          <div>
            <div className="font-bold">Đề nghị trao đổi</div>
            {selectedPost && (
              <div className="text-sm text-gray-400 font-normal mt-0.5">{selectedPost.productName}</div>
            )}
          </div>
        }
        open={proposalsDrawerOpen}
        onClose={() => setProposalsDrawerOpen(false)}
        width={560}
      >
        {proposalsLoading ? (
          <div className="flex justify-center py-10">Loading...</div>
        ) : proposals.length === 0 ? (
          <Empty description="Chưa có đề nghị nào" />
        ) : (
          <div className="space-y-4">
            {proposals.map((req: any) => {
              const s = STATUS_TAG[req.status] || { label: req.status, color: 'default' };
              return (
                <div key={req._id} className="border border-gray-100 rounded-xl p-4 bg-gray-50">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <Avatar size={32} style={{ backgroundColor: '#7c3aed' }}>
                        {(req.proposerId?.profile?.fullName || 'A').charAt(0).toUpperCase()}
                      </Avatar>
                      <div>
                        <p className="font-medium text-sm text-gray-800">
                          {req.proposerId?.profile?.fullName || req.proposerId?.email || 'Ẩn danh'}
                        </p>
                        <p className="text-xs text-gray-400">{new Date(req.createdAt).toLocaleString('vi-VN')}</p>
                      </div>
                    </div>
                    <Tag color={s.color}>{s.label}</Tag>
                  </div>

                  <div className="bg-white rounded-lg p-3 mb-3 border border-gray-100">
                    <p className="text-xs text-purple-400 uppercase tracking-wide mb-1">Sản phẩm đề nghị</p>
                    <p className="font-semibold text-sm text-gray-800">{req.offeredProductName}</p>
                    <p className="text-xs text-gray-400 mt-0.5">
                      {req.offeredProductBrand} · {req.offeredProductVolume} · {CONDITION_LABELS[req.offeredProductCondition] || req.offeredProductCondition}
                    </p>
                    {req.offeredProductImage && (
                      <img src={req.offeredProductImage} alt="" className="h-20 w-20 object-cover mt-2 rounded" />
                    )}
                  </div>

                  {req.message && (
                    <div className="bg-blue-50 rounded-lg p-3 mb-3">
                      <p className="text-xs text-blue-400 uppercase tracking-wide mb-1">Lời nhắn</p>
                      <p className="text-sm text-gray-700 italic">"{req.message}"</p>
                    </div>
                  )}

                  {req.status === 'pending' && (
                    <div className="flex gap-2">
                      <Button
                        type="primary"
                        size="small"
                        icon={<CheckOutlined />}
                        loading={respondingId === req._id}
                        disabled={!!respondingId && respondingId !== req._id}
                        onClick={() => handleRespond(req._id, 'accept')}
                        style={{ backgroundColor: '#059669', borderColor: '#059669' }}
                      >
                        Chấp nhận
                      </Button>
                      <Button
                        size="small"
                        icon={<CloseOutlined />}
                        danger
                        loading={respondingId === req._id}
                        disabled={!!respondingId && respondingId !== req._id}
                        onClick={() => handleRespond(req._id, 'reject')}
                      >
                        Từ chối
                      </Button>
                    </div>
                  )}

                  {req.status === 'accepted' && (
                    <Button
                      size="small"
                      type="primary"
                      onClick={() => handleComplete(req._id)}
                      style={{ backgroundColor: '#7c3aed', borderColor: '#7c3aed' }}
                    >
                      Xác nhận hoàn tất trao đổi
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Drawer>

      <ProductPickerModal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelect={handleProductSelect}
      />

      {/* Modal tạo bài đăng */}
      <Modal
        title={
          <div className="flex items-center gap-2">
            <SwapOutlined className="text-purple-500" />
            <span>Đăng bài trao đổi mới</span>
          </div>
        }
        open={createModalOpen}
        onCancel={() => { setCreateModalOpen(false); form.resetFields(); setSelectedProduct(null); }}
        footer={null}
        width={600}
      >
        <Form form={form} layout="vertical" onFinish={handleCreatePost}>
          {/* Chọn sản phẩm từ danh mục */}
          <div className="mb-4">
            <Button
              icon={<ShopOutlined />}
              onClick={() => setPickerOpen(true)}
              style={{ borderColor: '#7c3aed', color: '#7c3aed' }}
              className="w-full"
            >
              {selectedProduct ? `Đã chọn: ${selectedProduct.name}` : 'Chọn từ danh mục sản phẩm'}
            </Button>
            {selectedProduct && (
              <div className="flex items-center gap-3 mt-2 p-2 bg-purple-50 rounded-lg border border-purple-100">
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
                  onClick={() => { setSelectedProduct(null); form.resetFields(['productName', 'productBrand', 'productVolume', 'productImage', 'productDescription']); }}
                >
                  Xóa
                </button>
              </div>
            )}
            <div className="text-center text-xs text-gray-400 my-3">— hoặc nhập thông tin thủ công —</div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Form.Item name="productName" label="Tên nước hoa của bạn" rules={[{ required: true }]} className="col-span-2">
              <Input placeholder="Ví dụ: Dior Sauvage 60ml" />
            </Form.Item>

            <Form.Item name="productBrand" label="Thương hiệu">
              <Input placeholder="Dior, Chanel..." />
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
              <Input.TextArea rows={3} placeholder="Mô tả chi tiết tình trạng, lịch sử sử dụng..." />
            </Form.Item>

            <Form.Item
              name="wantedDescription"
              label="Muốn trao đổi với"
              rules={[{ required: true, message: 'Mô tả sản phẩm bạn muốn đổi' }]}
              className="col-span-2"
            >
              <Input.TextArea rows={3} placeholder="Ví dụ: Bleu de Chanel hoặc các dòng nước hoa nam cao cấp tương đương" />
            </Form.Item>

            <Form.Item name="wantedBrand" label="Thương hiệu mong muốn">
              <Input placeholder="Chanel, YSL..." />
            </Form.Item>

            <Form.Item name="wantedVolume" label="Dung tích mong muốn">
              <Input placeholder="100ml..." />
            </Form.Item>
          </div>

          <div className="flex justify-end gap-3 mt-2">
            <Button onClick={() => { setCreateModalOpen(false); form.resetFields(); }}>Hủy</Button>
            <Button
              type="primary"
              htmlType="submit"
              loading={creating}
              style={{ backgroundColor: '#7c3aed', borderColor: '#7c3aed' }}
            >
              Đăng bài trao đổi
            </Button>
          </div>
        </Form>
      </Modal>
    </div>
  );
}
