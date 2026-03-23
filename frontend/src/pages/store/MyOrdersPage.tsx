import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Table, Tag, Tabs, Button, Modal, Descriptions, Spin } from 'antd';
import { useTranslation } from 'react-i18next';
import api, { formatPrice } from '../../services/api';
import dayjs from 'dayjs';
import toast from 'react-hot-toast';

const STATUS_COLORS: Record<string, string> = {
  pending: 'orange', confirmed: 'blue', packing: 'cyan',
  shipping: 'purple', completed: 'green', cancelled: 'red', returning: 'volcano',
};

export default function MyOrdersPage() {
  const { t } = useTranslation();
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState<any>(null);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['my-orders', status, page],
    queryFn: () =>
      api.get(`/orders/me?page=${page}&limit=10${status ? `&status=${status}` : ''}`).then((r) => r.data),
  });

  const orders = data?.items || [];
  const total = data?.total || 0;

  const handleCancel = async (orderId: string) => {
    try {
      await api.put(`/orders/${orderId}/cancel`);
      toast.success(t('orders.cancelSuccess'));
      refetch();
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message || t('orders.cancelFailed'));
    }
  };

  const statusLabel = (s: string) => t(`orders.${s}` as any, s);

  const columns = [
    { title: t('orders.colCode'), dataIndex: 'orderCode', key: 'code', render: (c: string, r: any) => (
      <Button type="link" className="p-0" onClick={() => setDetail(r)}>{c}</Button>
    )},
    { title: t('orders.colDate'), dataIndex: 'createdAt', key: 'date', render: (d: string) => dayjs(d).format('DD/MM/YYYY HH:mm') },
    { title: t('orders.colTotal'), key: 'total', render: (_: any, r: any) => formatPrice(r.pricing?.total) },
    { title: t('orders.colStatus'), dataIndex: 'status', key: 'status', render: (s: string) => (
      <Tag color={STATUS_COLORS[s] || 'default'}>{statusLabel(s)}</Tag>
    )},
    { title: t('orders.colPayment'), key: 'payment', render: (_: any, r: any) => (
      <Tag color={r.payment?.status === 'paid' ? 'green' : 'orange'}>
        {r.payment?.status === 'paid' ? t('orders.paid') : t('orders.unpaid')}
      </Tag>
    )},
    { title: '', key: 'actions', render: (_: any, r: any) => (
      <div className="flex gap-2">
        {['pending', 'confirmed'].includes(r.status) && (
          <Button size="small" danger onClick={() => handleCancel(r._id)}>{t('orders.cancelBtn')}</Button>
        )}
      </div>
    )},
  ];

  const tabItems = [
    { key: '', label: t('orders.tabAll') },
    { key: 'pending', label: t('orders.tabPending') },
    { key: 'shipping', label: t('orders.tabShipping') },
    { key: 'completed', label: t('orders.tabCompleted') },
    { key: 'cancelled', label: t('orders.tabCancelled') },
  ];

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold mb-6">{t('orders.title')}</h1>

      <Tabs
        activeKey={status}
        onChange={(k) => { setStatus(k); setPage(1); }}
        items={tabItems}
        className="mb-4"
      />

      {isLoading ? (
        <div className="flex justify-center py-12"><Spin /></div>
      ) : (
        <Table
          dataSource={orders}
          columns={columns}
          rowKey="_id"
          pagination={{ current: page, pageSize: 10, total, onChange: setPage }}
          locale={{ emptyText: t('orders.empty') }}
          scroll={{ x: 600 }}
        />
      )}

      {/* Order Detail Modal */}
      <Modal
        title={t('orders.detailTitle', { code: detail?.orderCode })}
        open={!!detail}
        onCancel={() => setDetail(null)}
        footer={null}
        width={600}
      >
        {detail && (
          <div>
            <Descriptions bordered size="small" column={1} className="mb-4">
              <Descriptions.Item label={t('orders.labelStatus')}>
                <Tag color={STATUS_COLORS[detail.status]}>{statusLabel(detail.status)}</Tag>
              </Descriptions.Item>
              <Descriptions.Item label={t('orders.labelPaymentMethod')}>
                {detail.payment?.method?.toUpperCase()}
              </Descriptions.Item>
              <Descriptions.Item label={t('orders.labelDeliveryAddress')}>
                {detail.shippingAddress?.street}, {detail.shippingAddress?.ward},{' '}
                {detail.shippingAddress?.district}, {detail.shippingAddress?.province}
              </Descriptions.Item>
            </Descriptions>

            <div className="font-medium mb-2">{t('orders.productsLabel')}</div>
            <div className="space-y-2 mb-4">
              {detail.items?.map((item: any, i: number) => (
                <div key={i} className="flex justify-between text-sm border-b pb-2">
                  <span>{item.productName} <span className="text-gray-400">× {item.quantity}</span></span>
                  <span className="font-medium">{formatPrice(item.subtotal)}</span>
                </div>
              ))}
            </div>

            <div className="flex justify-between font-bold text-base border-t pt-2">
              <span>{t('orders.totalLabel')}</span>
              <span className="text-purple-700">{formatPrice(detail.pricing?.total)}</span>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
