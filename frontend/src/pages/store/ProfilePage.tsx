import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Card, Form, Input, Button, Tabs, Modal, Popconfirm,
  Spin, Tag, Divider,
} from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, HomeOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import api from '../../services/api';
import { useAuthStore } from '../../store/auth.store';
import toast from 'react-hot-toast';

export default function ProfilePage() {
  const { user, setAuth, accessToken } = useAuthStore();
  const { t } = useTranslation();
  const [profileForm] = Form.useForm();
  const [pwForm] = Form.useForm();
  const [addrForm] = Form.useForm();
  const [addrModalOpen, setAddrModalOpen] = useState(false);
  const [editingAddr, setEditingAddr] = useState<any>(null);
  const qc = useQueryClient();

  const { data: profile, isLoading } = useQuery<any>({
    queryKey: ['my-profile'],
    queryFn: () => api.get('/users/me').then((r) => r.data),
  });

  const { data: addrsData } = useQuery({
    queryKey: ['my-addresses'],
    queryFn: () => api.get('/users/me/addresses').then((r) => r.data),
  });

  const addresses = addrsData || [];

  const updateProfileMutation = useMutation({
    mutationFn: (values: any) => api.put('/users/me/profile', { profile: values }),
    onSuccess: (res: any) => {
      toast.success(t('profile.updateSuccess'));
      if (user && accessToken) {
        setAuth({ ...user, profile: res.data?.profile || user.profile }, accessToken);
      }
      qc.invalidateQueries({ queryKey: ['my-profile'] });
    },
    onError: (e: any) => toast.error(e.response?.data?.message || t('profile.updateError')),
  });

  const changePasswordMutation = useMutation({
    mutationFn: (values: any) => api.put('/users/me/change-password', values),
    onSuccess: () => { toast.success(t('profile.passwordSuccess')); pwForm.resetFields(); },
    onError: (e: any) => toast.error(e.response?.data?.message || t('profile.passwordError')),
  });

  const saveAddrMutation = useMutation({
    mutationFn: (values: any) => editingAddr
      ? api.put(`/users/me/addresses/${editingAddr._id}`, values)
      : api.post('/users/me/addresses', values),
    onSuccess: () => {
      toast.success(editingAddr ? t('profile.addrSaveSuccess') : t('profile.addrAddSuccess'));
      qc.invalidateQueries({ queryKey: ['my-addresses'] });
      setAddrModalOpen(false);
      addrForm.resetFields();
      setEditingAddr(null);
    },
    onError: (e: any) => toast.error(e.response?.data?.message || 'Lỗi'),
  });

  const deleteAddrMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/users/me/addresses/${id}`),
    onSuccess: () => { toast.success(t('profile.addrDeleteSuccess')); qc.invalidateQueries({ queryKey: ['my-addresses'] }); },
  });

  const openEditAddr = (addr: any) => {
    setEditingAddr(addr);
    addrForm.setFieldsValue(addr);
    setAddrModalOpen(true);
  };

  const openAddAddr = () => {
    setEditingAddr(null);
    addrForm.resetFields();
    setAddrModalOpen(true);
  };

  if (isLoading) return <div className="flex justify-center py-20"><Spin size="large" /></div>;

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold mb-6">{t('profile.title')}</h1>

      <Tabs
        items={[
          {
            key: 'profile',
            label: t('profile.tabProfile'),
            children: (
              <Card>
                <div className="mb-4 text-sm text-gray-500">
                  Email: <span className="font-medium text-gray-700">{user?.email}</span>
                  <Tag className="ml-2" color="purple">{user?.role}</Tag>
                </div>
                <Form
                  form={profileForm}
                  layout="vertical"
                  onFinish={(v) => updateProfileMutation.mutate(v)}
                  initialValues={profile?.profile || {}}
                >
                  <div className="grid grid-cols-2 gap-4">
                    <Form.Item name="fullName" label={t('profile.fullName')} rules={[{ required: true }]}>
                      <Input placeholder="Nguyễn Văn A" />
                    </Form.Item>
                    <Form.Item name="phone" label={t('profile.phone')}>
                      <Input placeholder="0901234567" />
                    </Form.Item>
                  </div>
                  <Form.Item name="gender" label={t('profile.gender')}>
                    <Input placeholder="male / female / other" />
                  </Form.Item>
                  <Button
                    type="primary"
                    htmlType="submit"
                    loading={updateProfileMutation.isPending}
                    style={{ backgroundColor: '#7c3aed' }}
                  >
                    {t('profile.saveChanges')}
                  </Button>
                </Form>
              </Card>
            ),
          },
          {
            key: 'addresses',
            label: t('profile.tabAddresses'),
            children: (
              <Card>
                <div className="flex justify-between items-center mb-4">
                  <span className="font-medium">{t('profile.addressList')}</span>
                  <Button type="primary" icon={<PlusOutlined />} size="small" onClick={openAddAddr} style={{ backgroundColor: '#7c3aed' }}>
                    {t('profile.addAddress')}
                  </Button>
                </div>

                {addresses.length === 0 ? (
                  <div className="text-center py-8 text-gray-400">
                    <HomeOutlined style={{ fontSize: 32 }} />
                    <p className="mt-2">{t('profile.noAddress')}</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {addresses.map((addr: any) => (
                      <div key={addr._id} className="border rounded-lg p-3 flex justify-between items-start">
                        <div>
                          <div className="font-medium text-sm">
                            {addr.recipientName} — {addr.phone}
                            {addr.isDefault && <Tag color="purple" className="ml-2">{t('profile.default')}</Tag>}
                          </div>
                          <div className="text-gray-500 text-sm mt-1">
                            {addr.street}, {addr.ward}, {addr.district}, {addr.province}
                          </div>
                        </div>
                        <div className="flex gap-2 flex-shrink-0 ml-4">
                          <Button size="small" icon={<EditOutlined />} onClick={() => openEditAddr(addr)} />
                          <Popconfirm title={t('profile.deleteConfirm')} onConfirm={() => deleteAddrMutation.mutate(addr._id)} okText={t('profile.deleteOk')} cancelText={t('profile.deleteCancel')} okButtonProps={{ danger: true }}>
                            <Button size="small" danger icon={<DeleteOutlined />} />
                          </Popconfirm>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            ),
          },
          {
            key: 'password',
            label: t('profile.tabPassword'),
            children: (
              <Card>
                <Form form={pwForm} layout="vertical" onFinish={(v) => changePasswordMutation.mutate(v)}>
                  <Form.Item name="currentPassword" label={t('profile.currentPassword')} rules={[{ required: true }]}>
                    <Input.Password />
                  </Form.Item>
                  <Divider />
                  <Form.Item name="newPassword" label={t('profile.newPassword')} rules={[{ required: true, min: 6 }]}>
                    <Input.Password />
                  </Form.Item>
                  <Form.Item
                    name="confirmPassword"
                    label={t('profile.confirmPassword')}
                    dependencies={['newPassword']}
                    rules={[
                      { required: true },
                      ({ getFieldValue }) => ({
                        validator(_, value) {
                          if (!value || getFieldValue('newPassword') === value) return Promise.resolve();
                          return Promise.reject(t('profile.passwordMismatch'));
                        },
                      }),
                    ]}
                  >
                    <Input.Password />
                  </Form.Item>
                  <Button
                    type="primary"
                    htmlType="submit"
                    loading={changePasswordMutation.isPending}
                    style={{ backgroundColor: '#7c3aed' }}
                  >
                    {t('profile.changePassword')}
                  </Button>
                </Form>
              </Card>
            ),
          },
        ]}
      />

      {/* Address Modal */}
      <Modal
        title={editingAddr ? t('profile.editAddress') : t('profile.addNewAddress')}
        open={addrModalOpen}
        onCancel={() => { setAddrModalOpen(false); setEditingAddr(null); addrForm.resetFields(); }}
        onOk={() => addrForm.submit()}
        okText={editingAddr ? t('profile.save') : t('profile.add')}
        confirmLoading={saveAddrMutation.isPending}
        okButtonProps={{ style: { backgroundColor: '#7c3aed' } }}
      >
        <Form form={addrForm} layout="vertical" onFinish={(v) => saveAddrMutation.mutate(v)} className="mt-4">
          <div className="grid grid-cols-2 gap-4">
            <Form.Item name="recipientName" label={t('profile.recipientName')} rules={[{ required: true }]}>
              <Input placeholder="Nguyễn Văn A" />
            </Form.Item>
            <Form.Item name="phone" label={t('profile.phone')} rules={[{ required: true }]}>
              <Input placeholder="0901234567" />
            </Form.Item>
          </div>
          <Form.Item name="street" label={t('profile.street')} rules={[{ required: true }]}>
            <Input placeholder="123 Đường ABC" />
          </Form.Item>
          <div className="grid grid-cols-3 gap-3">
            <Form.Item name="ward" label={t('profile.ward')} rules={[{ required: true }]}>
              <Input placeholder="Phường 1" />
            </Form.Item>
            <Form.Item name="district" label={t('profile.district')} rules={[{ required: true }]}>
              <Input placeholder="Quận 1" />
            </Form.Item>
            <Form.Item name="province" label={t('profile.province')} rules={[{ required: true }]}>
              <Input placeholder="TP. Hồ Chí Minh" />
            </Form.Item>
          </div>
        </Form>
      </Modal>
    </div>
  );
}
