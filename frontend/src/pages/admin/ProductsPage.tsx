import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Table, Button, Modal, Form, Input, Select, InputNumber, Tag,
  Popconfirm, Space, Upload, Image, Divider,
} from 'antd';
import {
  PlusOutlined, EditOutlined, DeleteOutlined,
  UploadOutlined, StarFilled, CloseCircleFilled, ThunderboltOutlined,
} from '@ant-design/icons';
import type { UploadFile, UploadProps } from 'antd';
import api, { formatPrice } from '../../services/api';
import { useAuthStore } from '../../store/auth.store';
import toast from 'react-hot-toast';

const CONCENTRATIONS = ['EDT', 'EDP', 'Parfum', 'EDC', 'Cologne'];
const SCENTS = ['Floral', 'Woody', 'Fresh', 'Oriental', 'Aquatic', 'Gourmand'];
const OCCASIONS = ['Daily', 'Office', 'Party', 'Date', 'Sport', 'Outdoor'];
const LONGEVITIES = ['Kém (<2h)', 'Trung bình (2-4h)', 'Khá (4-6h)', 'Tốt (6-8h)', 'Rất tốt (8h+)'];
const ORIGINS = ['Pháp', 'Mỹ', 'Anh', 'Ý', 'Ả Rập', 'Nhật Bản', 'Đức', 'Thụy Sĩ', 'Tây Ban Nha'];
const VOLUMES = [10, 15, 20, 30, 50, 75, 100, 125, 150, 200];

function SectionHeader({ label }: { label: string }) {
  return (
    <div className="col-span-2 flex items-center gap-2 mt-2 -mb-1">
      <span className="text-xs font-semibold text-purple-700 uppercase tracking-wide">{label}</span>
      <div className="flex-1 border-t border-purple-100" />
    </div>
  );
}

export default function AdminProductsPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form] = Form.useForm();
  const queryClient = useQueryClient();
  const [fileList, setFileList] = useState<UploadFile[]>([]);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-products', page, search],
    queryFn: () =>
      api.get(`/products?page=${page}&limit=15${search ? `&keyword=${search}` : ''}&status=active,inactive,discontinued`).then((r) => r.data),
  });

  const saveMutation = useMutation({
    mutationFn: (values: any) =>
      editing ? api.put(`/products/${editing._id}`, values) : api.post('/products', values),
    onSuccess: () => {
      toast.success(editing ? 'Đã cập nhật sản phẩm' : 'Đã thêm sản phẩm');
      queryClient.invalidateQueries({ queryKey: ['admin-products'] });
      setModalOpen(false);
      form.resetFields();
      setEditing(null);
      setFileList([]);
    },
    onError: (err: any) => toast.error(err.response?.data?.message || 'Lỗi'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/products/${id}`),
    onSuccess: () => {
      toast.success('Đã xóa sản phẩm');
      queryClient.invalidateQueries({ queryKey: ['admin-products'] });
    },
  });

  const products = data?.items || [];
  const total = data?.total || 0;

  const openEdit = (record: any) => {
    setEditing(record);
    form.setFieldsValue({
      name: record.name,
      brand: record.brand,
      sku: record.sku,
      barcode: record.barcode,
      shortDesc: record.shortDesc,
      status: record.status,
      // Pricing
      'pricing.retailPrice': record.pricing?.retailPrice,
      'pricing.wholesalePrice': record.pricing?.wholesalePrice,
      // Inventory
      'inventory.totalStock': record.inventory?.totalStock,
      'inventory.lowStockAlert': record.inventory?.lowStockAlert,
      // Attributes — phân loại
      'attributes.concentration': record.attributes?.concentration,
      'attributes.gender': record.attributes?.gender,
      'attributes.scentFamily': record.attributes?.scentFamily,
      'attributes.origin': record.attributes?.origin,
      'attributes.longevity': record.attributes?.longevity,
      'attributes.volume': record.attributes?.volume || [],
      'attributes.occasion': record.attributes?.occasion || [],
      // Nốt hương
      'attributes.topNotes': record.attributes?.topNotes || [],
      'attributes.middleNotes': record.attributes?.middleNotes || [],
      'attributes.baseNotes': record.attributes?.baseNotes || [],
    });
    const existingFiles: UploadFile[] = (record.images || []).map((url: string, idx: number) => ({
      uid: `existing-${idx}`, name: `image-${idx + 1}`, status: 'done', url,
    }));
    setFileList(existingFiles);
    setModalOpen(true);
  };

  const openAdd = () => {
    setEditing(null);
    form.resetFields();
    setFileList([]);
    setModalOpen(true);
  };

  const customUpload: UploadProps['customRequest'] = async (options) => {
    const { file, onSuccess, onError } = options;
    const formData = new FormData();
    formData.append('files', file as File);
    try {
      const token = useAuthStore.getState().accessToken || '';
      const res = await fetch('/api/v1/upload/images', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Upload thất bại');
      onSuccess?.(json.data);
    } catch (err: any) {
      toast.error(err.message || 'Upload ảnh thất bại');
      onError?.(err);
    }
  };

  const handleFileChange: UploadProps['onChange'] = ({ fileList: newList }) => setFileList(newList);

  const getImageUrls = (): string[] =>
    fileList.filter((f) => f.status === 'done').map((f) => {
      if (f.url) return f.url;
      const resp = f.response as any;
      return resp?.urls?.[0] ?? resp?.url ?? '';
    }).filter(Boolean);

  const setAsAvatar = (uid: string) => {
    setFileList((prev) => {
      const idx = prev.findIndex((f) => f.uid === uid);
      if (idx <= 0) return prev;
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      next.unshift(item);
      return next;
    });
  };

  // Tái cấu trúc flat keys → nested objects trước khi gửi lên server
  const handleFinish = (rawValues: any) => {
    const dto: any = { images: getImageUrls() };
    const attrs: any = {};
    const pricing: any = {};
    const inventory: any = {};

    Object.entries(rawValues).forEach(([k, v]) => {
      if (k.startsWith('attributes.')) attrs[k.slice('attributes.'.length)] = v;
      else if (k.startsWith('pricing.')) pricing[k.slice('pricing.'.length)] = v;
      else if (k.startsWith('inventory.')) inventory[k.slice('inventory.'.length)] = v;
      else dto[k] = v;
    });

    // volume phải là number[]
    if (attrs.volume) attrs.volume = (attrs.volume as any[]).map(Number);

    if (Object.keys(attrs).length) dto.attributes = attrs;
    if (Object.keys(pricing).length) dto.pricing = pricing;
    if (Object.keys(inventory).length) dto.inventory = inventory;

    saveMutation.mutate(dto);
  };

  const columns = [
    {
      title: 'Sản phẩm', key: 'product',
      render: (_: any, r: any) => (
        <div className="flex items-center gap-3">
          <img src={r.images?.[0] || `https://picsum.photos/seed/${r._id}/50`} alt="" className="w-10 h-10 object-cover rounded" />
          <div>
            <div className="font-medium text-sm">{r.name}</div>
            <div className="text-xs text-gray-400">{r.sku}</div>
          </div>
        </div>
      ),
    },
    { title: 'Thương hiệu', dataIndex: 'brand', key: 'brand' },
    {
      title: 'Phân loại', key: 'attrs',
      render: (_: any, r: any) => (
        <div className="flex flex-wrap gap-1">
          {r.attributes?.concentration && <Tag color="purple">{r.attributes.concentration}</Tag>}
          {r.attributes?.gender && <Tag color="blue">{{ male: 'Nam', female: 'Nữ', unisex: 'Unisex' }[r.attributes.gender as string]}</Tag>}
          {r.attributes?.origin && <Tag color="geekblue">{r.attributes.origin}</Tag>}
        </div>
      ),
    },
    {
      title: 'Giá bán', key: 'price',
      render: (_: any, r: any) => <span className="font-semibold text-purple-700">{formatPrice(r.pricing?.retailPrice)}</span>,
    },
    {
      title: 'Tồn kho', key: 'stock',
      render: (_: any, r: any) => (
        <Tag color={r.inventory?.availableStock <= r.inventory?.lowStockAlert ? 'red' : 'green'}>
          {r.inventory?.availableStock || 0}
        </Tag>
      ),
    },
    {
      title: 'Trạng thái', dataIndex: 'status', key: 'status',
      render: (s: string) => <Tag color={s === 'active' ? 'green' : 'default'}>{s}</Tag>,
    },
    {
      title: 'Thao tác', key: 'actions',
      render: (_: any, r: any) => (
        <Space>
          <Button size="small" icon={<EditOutlined />} onClick={() => openEdit(r)}>Sửa</Button>
          <Popconfirm title="Xóa sản phẩm này?" onConfirm={() => deleteMutation.mutate(r._id)}>
            <Button size="small" danger icon={<DeleteOutlined />}>Xóa</Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-xl font-bold">Quản lý sản phẩm</h1>
        <Space>
          <Button
            icon={<ThunderboltOutlined />}
            onClick={() =>
              api.post('/search/reindex')
                .then((r: any) => toast.success(r.data?.message || 'Reindex thành công'))
                .catch(() => toast.error('Reindex thất bại'))
            }
          >
            Reindex ES
          </Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={openAdd}
            style={{ backgroundColor: '#7c3aed', borderColor: '#7c3aed' }}>
            Thêm sản phẩm
          </Button>
        </Space>
      </div>

      <div className="mb-4">
        <Input.Search
          placeholder="Tìm tên, SKU, thương hiệu..."
          className="w-72"
          onSearch={(v) => { setSearch(v); setPage(1); }}
          allowClear
        />
      </div>

      <Table
        dataSource={products}
        columns={columns}
        rowKey="_id"
        loading={isLoading}
        pagination={{ current: page, pageSize: 15, total, onChange: setPage, showTotal: (t) => `${t} sản phẩm` }}
        scroll={{ x: 900 }}
        size="small"
      />

      {/* Add/Edit Modal */}
      <Modal
        title={editing ? 'Cập nhật sản phẩm' : 'Thêm sản phẩm mới'}
        open={modalOpen}
        onCancel={() => { setModalOpen(false); form.resetFields(); setEditing(null); setFileList([]); }}
        onOk={() => form.submit()}
        confirmLoading={saveMutation.isPending}
        width={860}
        styles={{ body: { maxHeight: '75vh', overflowY: 'auto' } }}
      >
        <Form form={form} layout="vertical" onFinish={handleFinish} size="middle">

          {/* ── HÌNH ẢNH ── */}
          <div className="mb-4 p-3 bg-gray-50 rounded-lg border border-gray-200">
            <div className="flex items-center gap-2 mb-3">
              <UploadOutlined className="text-purple-600" />
              <span className="font-semibold text-sm">Hình ảnh sản phẩm</span>
              <span className="text-xs text-gray-400">(Ảnh đầu tiên là ảnh đại diện • Tối đa 10 ảnh)</span>
            </div>
            <Upload
              listType="picture-card"
              fileList={fileList}
              customRequest={customUpload}
              onChange={handleFileChange}
              multiple
              accept=".jpg,.jpeg,.png,.webp,.gif"
              itemRender={(originNode, file, currFileList) => {
                const isAvatar = currFileList[0]?.uid === file.uid;
                return (
                  <div className="relative group">
                    {originNode}
                    {isAvatar && (
                      <div className="absolute top-0 left-0 bg-purple-600 text-white text-xs px-1 rounded-br rounded-tl flex items-center gap-0.5 z-10">
                        <StarFilled style={{ fontSize: 8 }} /> Đại diện
                      </div>
                    )}
                    {!isAvatar && file.status === 'done' && (
                      <button type="button" onClick={() => setAsAvatar(file.uid)}
                        className="absolute bottom-0 left-0 right-0 bg-black/60 text-white text-xs py-0.5 hidden group-hover:block text-center cursor-pointer">
                        Đặt đại diện
                      </button>
                    )}
                  </div>
                );
              }}
            >
              {fileList.length < 10 && <div><PlusOutlined /><div style={{ marginTop: 4, fontSize: 12 }}>Tải ảnh</div></div>}
            </Upload>
            {fileList.length > 0 && (
              <div className="mt-2 flex items-center gap-2">
                <Image
                  src={(() => { const f = fileList[0]; if (f?.url) return f.url; const r = f?.response as any; return r?.urls?.[0] ?? r?.url ?? ''; })()}
                  width={60} height={60}
                  style={{ objectFit: 'cover', borderRadius: 6, border: '2px solid #7c3aed' }}
                  preview={false}
                  fallback="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mN8/+F9PQAI8wNPvd7POQAAAABJRU5ErkJggg=="
                />
                <div className="text-xs text-gray-500">
                  <div className="font-medium text-purple-700">Ảnh đại diện</div>
                  <div>{fileList.length} ảnh</div>
                  <button type="button" className="text-red-400 hover:text-red-600 flex items-center gap-1 mt-1" onClick={() => setFileList([])}>
                    <CloseCircleFilled /> Xóa tất cả
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-x-4 gap-y-0">

            {/* ── THÔNG TIN CƠ BẢN ── */}
            <SectionHeader label="Thông tin cơ bản" />

            <Form.Item name="name" label="Tên sản phẩm" rules={[{ required: true }]} className="col-span-2">
              <Input />
            </Form.Item>
            <Form.Item name="brand" label="Thương hiệu" rules={[{ required: true }]}>
              <Input />
            </Form.Item>
            <Form.Item name="sku" label="SKU" rules={[{ required: !editing }]}>
              <Input disabled={!!editing} />
            </Form.Item>
            <Form.Item name="barcode" label="Barcode">
              <Input />
            </Form.Item>
            <Form.Item name="status" label="Trạng thái">
              <Select options={[
                { value: 'active', label: 'Đang bán' },
                { value: 'inactive', label: 'Tạm dừng' },
                { value: 'discontinued', label: 'Ngừng bán' },
              ]} />
            </Form.Item>
            <Form.Item name="shortDesc" label="Mô tả ngắn" className="col-span-2">
              <Input.TextArea rows={2} />
            </Form.Item>

            {/* ── PHÂN LOẠI ── */}
            <SectionHeader label="Phân loại sản phẩm" />

            <Form.Item name="attributes.gender" label="Giới tính">
              <Select allowClear placeholder="Chọn giới tính" options={[
                { value: 'male', label: 'Nam' },
                { value: 'female', label: 'Nữ' },
                { value: 'unisex', label: 'Unisex' },
              ]} />
            </Form.Item>
            <Form.Item name="attributes.concentration" label="Nồng độ">
              <Select allowClear placeholder="Chọn nồng độ"
                options={CONCENTRATIONS.map((v) => ({ value: v, label: v }))} />
            </Form.Item>
            <Form.Item name="attributes.scentFamily" label="Họ hương">
              <Select allowClear placeholder="Chọn họ hương"
                options={SCENTS.map((v) => ({ value: v, label: v }))} />
            </Form.Item>
            <Form.Item name="attributes.origin" label="Xuất xứ">
              <Select allowClear showSearch placeholder="Chọn xuất xứ"
                options={ORIGINS.map((v) => ({ value: v, label: v }))} />
            </Form.Item>
            <Form.Item name="attributes.longevity" label="Độ lưu hương">
              <Select allowClear placeholder="Chọn độ lưu hương"
                options={LONGEVITIES.map((v) => ({ value: v, label: v }))} />
            </Form.Item>
            <Form.Item name="attributes.volume" label="Dung tích (ml)">
              <Select
                mode="multiple"
                allowClear
                placeholder="Chọn dung tích"
                options={VOLUMES.map((v) => ({ value: v, label: `${v}ml` }))}
              />
            </Form.Item>
            <Form.Item name="attributes.occasion" label="Phong cách / Dịp dùng" className="col-span-2">
              <Select
                mode="multiple"
                allowClear
                placeholder="Chọn phong cách"
                options={OCCASIONS.map((v) => ({ value: v, label: v }))}
              />
            </Form.Item>

            {/* ── NỐT HƯƠNG ── */}
            <SectionHeader label="Nốt hương" />

            <Form.Item name="attributes.topNotes" label="Nốt đầu (Top notes)" className="col-span-2">
              <Select mode="tags" placeholder="Nhập và Enter để thêm (vd: Bergamot, Lemon...)" />
            </Form.Item>
            <Form.Item name="attributes.middleNotes" label="Nốt giữa (Middle notes)" className="col-span-2">
              <Select mode="tags" placeholder="Nhập và Enter để thêm (vd: Rose, Jasmine...)" />
            </Form.Item>
            <Form.Item name="attributes.baseNotes" label="Nốt cuối (Base notes)" className="col-span-2">
              <Select mode="tags" placeholder="Nhập và Enter để thêm (vd: Musk, Sandalwood...)" />
            </Form.Item>

            {/* ── GIÁ & TỒN KHO ── */}
            <SectionHeader label="Giá & Tồn kho" />

            <Form.Item name="pricing.retailPrice" label="Giá bán lẻ" rules={[{ required: true }]}>
              <InputNumber style={{ width: '100%' }} formatter={(v) => `${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')} suffix="đ" min={0} />
            </Form.Item>
            <Form.Item name="pricing.wholesalePrice" label="Giá bán sỉ">
              <InputNumber style={{ width: '100%' }} formatter={(v) => `${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')} suffix="đ" min={0} />
            </Form.Item>
            <Form.Item name="inventory.totalStock" label="Tồn kho ban đầu">
              <InputNumber style={{ width: '100%' }} min={0} />
            </Form.Item>
            <Form.Item name="inventory.lowStockAlert" label="Cảnh báo tồn thấp">
              <InputNumber style={{ width: '100%' }} min={0} />
            </Form.Item>

          </div>
        </Form>
      </Modal>
    </div>
  );
}
