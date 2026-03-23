import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Button,
  Tag,
  Avatar,
  Modal,
  Form,
  Input,
  Select,
  message,
  Divider,
  Alert,
  Spin,
} from 'antd';
import { UserOutlined, SwapOutlined, ArrowLeftOutlined, SendOutlined } from '@ant-design/icons';
import api from '../../services/api';
import { useAuthStore } from '../../store/auth.store';

const { Option } = Select;

const CONDITION_LABELS: Record<string, { label: string; color: string }> = {
  new: { label: 'Mới', color: 'green' },
  like_new: { label: 'Như mới', color: 'cyan' },
  good: { label: 'Tốt', color: 'blue' },
  fair: { label: 'Khá tốt', color: 'orange' },
};

export default function ExchangeDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const [post, setPost] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [proposalModalOpen, setProposalModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form] = Form.useForm();

  useEffect(() => {
    const fetchPost = async () => {
      try {
        const res = await api.get(`/exchange/posts/${id}`);
        setPost(res.data);
      } catch {
        message.error('Không thể tải thông tin bài đăng');
      } finally {
        setLoading(false);
      }
    };
    fetchPost();
  }, [id]);

  const handleProposal = async (values: any) => {
    if (!user) {
      message.warning('Vui lòng đăng nhập để đề nghị trao đổi');
      navigate('/dang-nhap');
      return;
    }

    setSubmitting(true);
    try {
      await api.post(`/exchange/posts/${id}/requests`, values);
      message.success('Đã gửi đề nghị trao đổi thành công!');
      setProposalModalOpen(false);
      form.resetFields();
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Gửi đề nghị thất bại');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-40">
        <Spin size="large" />
      </div>
    );
  }

  if (!post) return null;

  const condition = CONDITION_LABELS[post.productCondition] || { label: post.productCondition, color: 'default' };
  const isOwner = user && post.ownerId?._id === user._id;
  const isClosed = post.status === 'closed';

  return (
    <div className="max-w-5xl mx-auto px-6 py-10">
      <button
        onClick={() => navigate(-1)}
        className="flex items-center gap-2 text-gray-500 hover:text-gray-800 mb-6 transition-colors"
      >
        <ArrowLeftOutlined /> Quay lại danh sách trao đổi
      </button>

      {isClosed && (
        <Alert
          type="warning"
          message="Bài đăng này đã đóng — không nhận thêm đề nghị trao đổi"
          className="mb-6"
          showIcon
        />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
        {/* Hình ảnh */}
        <div>
          <div className="rounded-2xl overflow-hidden bg-gray-50 aspect-square flex items-center justify-center">
            {post.productImage ? (
              <img
                src={post.productImage}
                alt={post.productName}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="text-8xl">🧴</span>
            )}
          </div>
        </div>

        {/* Thông tin */}
        <div className="space-y-5">
          <div>
            <p className="text-sm text-gray-400 uppercase tracking-wider">{post.productBrand}</p>
            <h1 className="text-2xl font-bold text-gray-900 mt-1">{post.productName}</h1>
            <div className="flex items-center gap-2 mt-2">
              {post.productVolume && (
                <Tag>{post.productVolume}</Tag>
              )}
              <Tag color={condition.color}>{condition.label}</Tag>
            </div>
          </div>

          {post.productDescription && (
            <div>
              <p className="text-xs text-gray-400 uppercase tracking-wide mb-2">Mô tả sản phẩm</p>
              <p className="text-gray-600 text-sm leading-relaxed">{post.productDescription}</p>
            </div>
          )}

          {/* Mong muốn đổi */}
          <div className="bg-purple-50 rounded-xl p-5 border border-purple-100">
            <div className="flex items-center gap-2 mb-3">
              <SwapOutlined className="text-purple-500" />
              <p className="text-sm font-semibold text-purple-800">Muốn trao đổi với</p>
            </div>
            <p className="text-gray-700 text-sm">{post.wantedDescription}</p>
            {(post.wantedBrand || post.wantedVolume) && (
              <div className="flex gap-2 mt-2">
                {post.wantedBrand && <Tag color="purple">{post.wantedBrand}</Tag>}
                {post.wantedVolume && <Tag>{post.wantedVolume}</Tag>}
              </div>
            )}
          </div>

          {/* Người đăng */}
          <div className="flex items-center gap-3 bg-gray-50 rounded-xl p-4">
            <Avatar size={44} icon={<UserOutlined />} style={{ backgroundColor: '#7c3aed' }} />
            <div>
              <p className="text-xs text-gray-400 uppercase tracking-wide">Người đăng</p>
              <p className="font-semibold text-gray-800">
                {post.ownerId?.profile?.fullName || 'Ẩn danh'}
              </p>
            </div>
            <div className="ml-auto text-right">
              <p className="text-xs text-gray-400">Đăng lúc</p>
              <p className="text-sm text-gray-600">{new Date(post.createdAt).toLocaleDateString('vi-VN')}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-sm text-gray-400">
            <span>Mã bài đăng: <span className="font-mono text-gray-600">{post.postCode}</span></span>
            <span>·</span>
            <span>{post.proposalCount || 0} đề nghị đã nhận</span>
          </div>

          {/* Nút đề nghị */}
          {!isOwner && !isClosed && (
            <Button
              type="primary"
              size="large"
              block
              icon={<SendOutlined />}
              onClick={() => {
                if (!user) {
                  message.warning('Vui lòng đăng nhập để đề nghị trao đổi');
                  navigate('/dang-nhap');
                  return;
                }
                setProposalModalOpen(true);
              }}
              style={{ backgroundColor: '#7c3aed', borderColor: '#7c3aed', height: 48 }}
            >
              Đề nghị trao đổi
            </Button>
          )}

          {isOwner && (
            <div className="flex gap-3">
              <Alert
                message="Đây là bài đăng của bạn"
                type="info"
                showIcon
                className="flex-1"
              />
              <Button
                onClick={() => navigate('/tai-khoan/trao-doi')}
                style={{ height: 'auto' }}
              >
                Xem đề nghị
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Modal gửi đề nghị trao đổi */}
      <Modal
        title={
          <div className="flex items-center gap-2">
            <SwapOutlined className="text-purple-500" />
            <span>Gửi đề nghị trao đổi</span>
          </div>
        }
        open={proposalModalOpen}
        onCancel={() => { setProposalModalOpen(false); form.resetFields(); }}
        footer={null}
        width={560}
      >
        <p className="text-gray-500 text-sm mb-4">
          Bạn sẽ đề nghị trao đổi với: <strong>{post.productName}</strong>
        </p>
        <Divider />
        <Form form={form} layout="vertical" onFinish={handleProposal}>
          <div className="grid grid-cols-2 gap-4">
            <Form.Item
              name="offeredProductName"
              label="Tên nước hoa của bạn"
              rules={[{ required: true, message: 'Nhập tên sản phẩm' }]}
              className="col-span-2"
            >
              <Input placeholder="Ví dụ: Versace Eros 100ml" />
            </Form.Item>

            <Form.Item name="offeredProductBrand" label="Thương hiệu">
              <Input placeholder="Versace, Dior..." />
            </Form.Item>

            <Form.Item name="offeredProductVolume" label="Dung tích">
              <Input placeholder="100ml, 50ml..." />
            </Form.Item>

            <Form.Item name="offeredProductCondition" label="Tình trạng" initialValue="good">
              <Select>
                <Option value="new">Mới 100%</Option>
                <Option value="like_new">Như mới (95%+)</Option>
                <Option value="good">Tốt (80-95%)</Option>
                <Option value="fair">Khá tốt (60-80%)</Option>
              </Select>
            </Form.Item>

            <Form.Item name="offeredProductImage" label="URL hình ảnh">
              <Input placeholder="https://..." />
            </Form.Item>

            <Form.Item name="message" label="Lời nhắn đề nghị" className="col-span-2">
              <Input.TextArea
                rows={3}
                placeholder="Ví dụ: Tôi có Versace Eros 100ml, còn 90%, muốn đổi với sản phẩm của bạn. Có thể gặp trao đổi tại TP.HCM."
              />
            </Form.Item>
          </div>

          <Alert
            type="info"
            message="Sau khi gửi, người đăng sẽ xem xét và phản hồi đề nghị của bạn."
            className="mb-4"
            showIcon
          />

          <div className="flex justify-end gap-3">
            <Button onClick={() => { setProposalModalOpen(false); form.resetFields(); }}>Hủy</Button>
            <Button
              type="primary"
              htmlType="submit"
              loading={submitting}
              style={{ backgroundColor: '#7c3aed', borderColor: '#7c3aed' }}
            >
              Gửi đề nghị trao đổi
            </Button>
          </div>
        </Form>
      </Modal>
    </div>
  );
}
