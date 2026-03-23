import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Tag, Spin, Button } from 'antd';
import { TagOutlined, FireOutlined, CopyOutlined, CheckOutlined } from '@ant-design/icons';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import api, { formatPrice } from '../../services/api';
import toast from 'react-hot-toast';

function CouponCard({ coupon }: { coupon: any }) {
  const [copied, setCopied] = useState(false);
  const { t } = useTranslation();

  const copy = () => {
    navigator.clipboard.writeText(coupon.code);
    setCopied(true);
    toast.success(t('promotions.copiedSuccess', { code: coupon.code }));
    setTimeout(() => setCopied(false), 2000);
  };

  const typeLabel: Record<string, string> = {
    percent: t('promotions.couponPercent', { value: coupon.value }),
    fixed: t('promotions.couponFixed', { value: formatPrice(coupon.value) }),
    free_ship: t('promotions.couponFreeShip'),
  };

  const typeColor: Record<string, string> = {
    percent: 'bg-purple-50 border-purple-200',
    fixed: 'bg-orange-50 border-orange-200',
    free_ship: 'bg-green-50 border-green-200',
  };

  const tagColor: Record<string, string> = {
    percent: 'purple',
    fixed: 'orange',
    free_ship: 'green',
  };

  const typeTagLabel: Record<string, string> = {
    percent: t('promotions.couponTypePercent'),
    fixed: t('promotions.couponTypeFixed'),
    free_ship: t('promotions.couponTypeFreeShip'),
  };

  const now = new Date();
  const expired = coupon.endDate && new Date(coupon.endDate) < now;
  const notStarted = coupon.startDate && new Date(coupon.startDate) > now;
  const full = coupon.usageLimit > 0 && coupon.usedCount >= coupon.usageLimit;
  const unavailable = expired || notStarted || full;

  return (
    <div className={`relative border-2 border-dashed rounded-2xl p-5 flex gap-4 items-start transition-opacity ${typeColor[coupon.type]} ${unavailable ? 'opacity-50' : ''}`}>
      {/* Left accent */}
      <div className={`w-14 h-14 rounded-xl flex items-center justify-center flex-shrink-0 text-2xl ${coupon.type === 'percent' ? 'bg-purple-100' : coupon.type === 'fixed' ? 'bg-orange-100' : 'bg-green-100'}`}>
        {coupon.type === 'free_ship' ? '🚚' : coupon.type === 'percent' ? '🏷️' : '💰'}
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap mb-1">
          <span className="font-bold text-lg text-gray-800">{typeLabel[coupon.type]}</span>
          <Tag color={tagColor[coupon.type]}>{typeTagLabel[coupon.type]}</Tag>
          {unavailable && <Tag color="default">{t('promotions.expired')}</Tag>}
        </div>

        <div className="text-sm text-gray-500 space-y-0.5">
          {coupon.minOrderValue > 0 && (
            <div>{t('promotions.minOrder')} <span className="font-medium text-gray-700">{formatPrice(coupon.minOrderValue)}</span></div>
          )}
          {coupon.type === 'percent' && coupon.maxDiscount > 0 && (
            <div>{t('promotions.maxDiscount')} <span className="font-medium text-gray-700">{formatPrice(coupon.maxDiscount)}</span></div>
          )}
          {coupon.endDate && (
            <div>{t('promotions.expiryDate')} <span className="font-medium text-gray-700">{new Date(coupon.endDate).toLocaleDateString('vi-VN')}</span></div>
          )}
          {coupon.usageLimit > 0 && (
            <div>{t('promotions.remaining')} <span className="font-medium text-gray-700">{Math.max(0, coupon.usageLimit - coupon.usedCount)} {t('promotions.remainingUnit')}</span></div>
          )}
        </div>

        <div className="mt-3 flex items-center gap-3">
          <div className="bg-white border border-dashed border-gray-300 rounded-lg px-3 py-1.5 font-mono font-bold text-purple-700 tracking-widest text-sm select-all">
            {coupon.code}
          </div>
          <Button
            size="small"
            icon={copied ? <CheckOutlined /> : <CopyOutlined />}
            onClick={copy}
            disabled={unavailable}
            type={copied ? 'primary' : 'default'}
            style={copied ? { backgroundColor: '#16a34a', borderColor: '#16a34a' } : {}}
          >
            {copied ? t('promotions.copiedCoupon') : t('promotions.copyCoupon')}
          </Button>
        </div>
      </div>
    </div>
  );
}

export default function PromotionsPage() {
  const { t } = useTranslation();
  const { data, isLoading } = useQuery({
    queryKey: ['public-coupons'],
    queryFn: () => api.get('/coupons/public').then((r) => r.data),
  });

  const coupons: any[] = data?.data?.items || data?.items || data || [];

  const now = new Date();
  const active = coupons.filter((c) => {
    if (!c.isActive) return false;
    if (c.endDate && new Date(c.endDate) < now) return false;
    if (c.startDate && new Date(c.startDate) > now) return false;
    if (c.usageLimit > 0 && c.usedCount >= c.usageLimit) return false;
    return true;
  });
  const expired = coupons.filter((c) => !active.includes(c));

  return (
    <div className="max-w-4xl mx-auto px-4 py-10">
      {/* Hero */}
      <div className="text-center mb-10">
        <div className="text-5xl mb-3">🎁</div>
        <h1 className="text-3xl font-bold text-gray-800 mb-2">{t('promotions.title')}</h1>
        <p className="text-gray-500">{t('promotions.subtitle')}</p>
      </div>

      {/* Banner strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-10">
        {[
          { icon: '🚚', title: t('promotions.freeShip'), desc: t('promotions.freeShipDesc') },
          { icon: '🔄', title: t('promotions.return30'), desc: t('promotions.return30Desc') },
          { icon: '💯', title: t('promotions.authentic'), desc: t('promotions.authenticDesc') },
        ].map((b) => (
          <div key={b.title} className="bg-purple-50 rounded-xl p-4 text-center">
            <div className="text-2xl mb-1">{b.icon}</div>
            <div className="font-semibold text-gray-800 text-sm">{b.title}</div>
            <div className="text-xs text-gray-500">{b.desc}</div>
          </div>
        ))}
      </div>

      {isLoading ? (
        <div className="flex justify-center py-16"><Spin size="large" /></div>
      ) : (
        <>
          {active.length > 0 && (
            <section className="mb-10">
              <div className="flex items-center gap-2 mb-4">
                <FireOutlined className="text-orange-500 text-lg" />
                <h2 className="font-bold text-lg text-gray-800">{t('promotions.activeLabel', { count: active.length })}</h2>
              </div>
              <div className="space-y-4">
                {active.map((c) => <CouponCard key={c._id} coupon={c} />)}
              </div>
            </section>
          )}

          {active.length === 0 && (
            <div className="text-center py-16 text-gray-400">
              <TagOutlined style={{ fontSize: 48 }} className="mb-4 block" />
              <p>{t('promotions.noCoupons')}</p>
            </div>
          )}

          {expired.length > 0 && (
            <section>
              <h2 className="font-semibold text-gray-400 text-sm uppercase tracking-wide mb-3">{t('promotions.expiredLabel')}</h2>
              <div className="space-y-3">
                {expired.map((c) => <CouponCard key={c._id} coupon={c} />)}
              </div>
            </section>
          )}
        </>
      )}

      <div className="mt-12 text-center">
        <Link to="/san-pham">
          <Button type="primary" size="large" icon={<TagOutlined />}
            style={{ backgroundColor: '#7c3aed', borderColor: '#7c3aed' }}>
            {t('promotions.shopNow')}
          </Button>
        </Link>
      </div>
    </div>
  );
}
