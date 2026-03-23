import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Table, Tag, Button, Modal, Form, Input, Space, Popconfirm, Switch } from 'antd';
import { PlusOutlined, EditOutlined, StopOutlined, SearchOutlined } from '@ant-design/icons';
import api from '../../services/api';
import toast from 'react-hot-toast';

export default function SuppliersPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [isActiveFilter, setIsActiveFilter] = useState<string>('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form] = Form.useForm();
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['suppliers', page, search, isActiveFilter],
    queryFn: () =>
      api.get(`/suppliers?page=${page}&limit=15${search ? `&keyword=${search}` : ''}${isActiveFilter !== '' ? `&isActive=${isActiveFilter}` : ''}`).then((r) => r.data),
  });

  const createMutation = useMutation({
    mutationFn: (values: any) => api.post('/suppliers', values),
    onSuccess: () => {
      toast.success('Đã thêm nhà cung cấp');
      queryClient.invalidateQueries({ queryKey: ['suppliers'] });
      closeModal();
    },
    onError: (err: any) => toast.error(err.response?.data?.error?.message || 'Lỗi'),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, ...values }: any) => api.put(`/suppliers/${id}`, values),
    onSuccess: () => {
      toast.success('Đã cập nhật nhà cung cấp');
      queryClient.invalidateQueries({ queryKey: ['suppliers'] });
      closeModal();
    },
    onError: (err: any) => toast.error(err.response?.data?.error?.message || 'Lỗi'),
  });

  const disableMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/suppliers/${id}`),
    onSuccess: () => {
      toast.success('Đã vô hiệu hóa nhà cung cấp');
      queryClient.invalidateQueries({ queryKey: ['suppliers'] });
    },
    onError: (err: any) => toast.error(err.response?.data?.error?.message || 'Lỗi'),
  });

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    setModalOpen(true);
  };

  const openEdit = (record: any) => {
    setEditing(record);
    form.setFieldsValue({
      name: record.name,
      code: record.code,
      address: record.address,
      taxCode: record.taxCode,
      paymentTerms: record.paymentTerms,
      'contact.person': record.contact?.person,
      'contact.phone': record.contact?.phone,
      'contact.email': record.contact?.email,
    });
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditing(null);
    form.resetFields();
  };

  const handleSubmit = (values: any) => {
    const payload = {
      ...values,
      contact: {
        person: values['contact.person'],
        phone: values['contact.phone'],
        email: values['contact.email'],
      },
    };
    delete payload['contact.person'];
    delete payload['contact.phone'];
    delete payload['contact.email'];

    if (editing) {
      updateMutation.mutate({ id: editing._id, ...payload });
    } else {
      createMutation.mutate(payload);
    }
  };

  const suppliers = data?.items || [];
  const total = data?.total || 0;

  const columns = [
    {
      title: 'Mã NCC',
      dataIndex: 'code',
      key: 'code',
      render: (code: string) => <span className="font-mono font-semibold text-purple-700">{code}</span>,
    },
    {
      title: 'Tên nhà cung cấp',
      dataIndex: 'name',
      key: 'name',
      render: (name: string, r: any) => (
        <div>
          <div className="font-medium">{name}</div>
          {r.address && <div className="text-xs text-gray-400">{r.address}</div>}
        </div>
      ),
    },
    {
      title: 'Liên hệ',
      key: 'contact',
      render: (_: any, r: any) => (
        <div className="text-sm">
          {r.contact?.person && <div className="font-medium">{r.contact.person}</div>}
          {r.contact?.phone && <div className="text-gray-500">{r.contact.phone}</div>}
          {r.contact?.email && <div className="text-gray-400 text-xs">{r.contact.email}</div>}
        </div>
      ),
    },
    {
      title: 'Mã số thuế',
      dataIndex: 'taxCode',
      key: 'taxCode',
      render: (t: string) => t || <span className="text-gray-300">—</span>,
    },
    {
      title: 'Điều khoản TT',
      dataIndex: 'paymentTerms',
      key: 'paymentTerms',
      render: (t: string) => <Tag color="blue">{t || '30 ngày'}</Tag>,
    },
    {
      title: 'Trạng thái',
      dataIndex: 'isActive',
      key: 'isActive',
      render: (v: boolean) => <Tag color={v ? 'green' : 'red'}>{v ? 'Hoạt động' : 'Đã vô hiệu'}</Tag>,
    },
    {
      title: '',
      key: 'actions',
      render: (_: any, r: any) => (
        <Space>
          <Button size="small" icon={<EditOutlined />} onClick={() => openEdit(r)}>Sửa</Button>
          {r.isActive && (
            <Popconfirm
              title="Vô hiệu hóa nhà cung cấp?"
              description="Nhà cung cấp sẽ không xuất hiện khi tạo đơn nhập hàng mới."
              onConfirm={() => disableMutation.mutate(r._id)}
            >
              <Button size="small" danger icon={<StopOutlined />}>Vô hiệu</Button>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-xl font-bold">Nhà cung cấp</h1>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          style={{ backgroundColor: '#7c3aed', borderColor: '#7c3aed' }}
          onClick={openCreate}
        >
          Thêm NCC
        </Button>
      </div>

      <div className="flex gap-3 mb-4">
        <Input.Search
          placeholder="Tìm tên, mã, SĐT..."
          className="w-72"
          prefix={<SearchOutlined />}
          onSearch={(v) => { setSearch(v); setPage(1); }}
          allowClear
        />
        <div className="flex items-center gap-2 text-sm text-gray-600">
          <span>Hiển thị vô hiệu:</span>
          <Switch
            size="small"
            checked={isActiveFilter === 'false'}
            onChange={(v) => { setIsActiveFilter(v ? 'false' : ''); setPage(1); }}
          />
        </div>
      </div>

      <Table
        dataSource={suppliers}
        columns={columns}
        rowKey="_id"
        loading={isLoading}
        pagination={{
          current: page,
          pageSize: 15,
          total,
          onChange: setPage,
          showTotal: (t) => `${t} nhà cung cấp`,
        }}
        size="small"
        scroll={{ x: 800 }}
      />

      <Modal
        title={editing ? 'Cập nhật nhà cung cấp' : 'Thêm nhà cung cấp mới'}
        open={modalOpen}
        onCancel={closeModal}
        onOk={() => form.submit()}
        confirmLoading={createMutation.isPending || updateMutation.isPending}
        okText={editing ? 'Cập nhật' : 'Thêm mới'}
        okButtonProps={{ style: { backgroundColor: '#7c3aed', borderColor: '#7c3aed' } }}
        width={600}
      >
        <Form form={form} layout="vertical" onFinish={handleSubmit} className="mt-2">
          <div className="grid grid-cols-2 gap-x-4">
            <Form.Item name="name" label="Tên nhà cung cấp" rules={[{ required: true, message: 'Bắt buộc' }]}>
              <Input placeholder="VD: Công ty TNHH Nước Hoa XYZ" />
            </Form.Item>
            <Form.Item
              name="code"
              label="Mã NCC"
              rules={[{ required: true, message: 'Bắt buộc' }]}
              extra={editing ? undefined : 'Mã duy nhất, ví dụ: NCC001'}
            >
              <Input placeholder="VD: NCC001" disabled={!!editing} />
            </Form.Item>
            <Form.Item name="contact.person" label="Người liên hệ">
              <Input placeholder="Họ tên" />
            </Form.Item>
            <Form.Item name="contact.phone" label="Số điện thoại">
              <Input placeholder="0912 345 678" />
            </Form.Item>
            <Form.Item name="contact.email" label="Email">
              <Input placeholder="contact@ncc.com" />
            </Form.Item>
            <Form.Item name="taxCode" label="Mã số thuế">
              <Input placeholder="0123456789" />
            </Form.Item>
            <Form.Item name="paymentTerms" label="Điều khoản thanh toán">
              <Input placeholder="VD: 30 ngày, Trả ngay..." />
            </Form.Item>
          </div>
          <Form.Item name="address" label="Địa chỉ">
            <Input.TextArea rows={2} placeholder="Địa chỉ nhà cung cấp" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
