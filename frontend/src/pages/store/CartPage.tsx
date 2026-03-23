import { Link, useNavigate } from 'react-router-dom';
import { Spin } from 'antd';
import { DeleteOutlined, SyncOutlined, MinusOutlined, PlusOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import { useCartStore } from '../../store/cart.store';
import { useAuthStore } from '../../store/auth.store';
import { formatPrice } from '../../services/api';

export default function CartPage() {
  const { items, syncing, updateQuantity, removeItem, getTotal } = useCartStore();
  const { user } = useAuthStore();
  const navigate = useNavigate();
  const { t } = useTranslation();

  const handleCheckout = () => {
    if (!user) {
      navigate('/dang-nhap', { state: { from: '/thanh-toan' } });
    } else {
      navigate('/thanh-toan');
    }
  };

  const totalItems = items.reduce((s, i) => s + i.quantity, 0);
  const subtotal = getTotal();
  const shippingFee = subtotal >= 500000 ? 0 : 30000;

  if (items.length === 0 && !syncing) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center px-6 py-20 text-center">
        <div className="w-16 h-px bg-linen mx-auto mb-8" />
        <p className="font-editorial text-3xl text-ebony font-light mb-3">{t('cart.emptyTitle')}</p>
        <p className="text-sm text-pewter mb-8">{t('cart.emptyDesc')}</p>
        <Link
          to="/san-pham"
          className="inline-block bg-ebony text-white text-[10px] tracking-luxury uppercase px-10 py-4 hover:bg-[#2A2622] transition-colors"
        >
          {t('cart.exploreCollection')}
        </Link>
      </div>
    );
  }

  return (
    <div className="bg-parchment min-h-screen">
      {/* Header */}
      <div className="border-b border-linen bg-champagne">
        <div className="max-w-6xl mx-auto px-6 py-8 text-center">
          <p className="text-[9px] tracking-luxury uppercase text-pewter mb-1">Panier</p>
          <h1 className="font-editorial text-3xl text-ebony font-light flex items-center justify-center gap-3">
            {t('cart.title')}
            {syncing && <SyncOutlined spin style={{ fontSize: 14, color: '#7A756F' }} />}
          </h1>
        </div>
      </div>

      <Spin spinning={syncing && items.length === 0}>
        <div className="max-w-6xl mx-auto px-6 py-10">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">

            {/* Cart Items */}
            <div className="lg:col-span-2">
              {/* Column headers */}
              <div className="grid grid-cols-12 gap-4 pb-3 border-b border-linen mb-2">
                <div className="col-span-6 text-[9px] tracking-luxury uppercase text-pewter">{t('cart.colProduct')}</div>
                <div className="col-span-2 text-[9px] tracking-luxury uppercase text-pewter text-center">{t('cart.colUnitPrice')}</div>
                <div className="col-span-2 text-[9px] tracking-luxury uppercase text-pewter text-center">{t('cart.colQuantity')}</div>
                <div className="col-span-2 text-[9px] tracking-luxury uppercase text-pewter text-right">{t('cart.colTotal')}</div>
              </div>

              {/* Items */}
              <div className="divide-y divide-linen">
                {items.map((item) => (
                  <div key={item.productId} className="grid grid-cols-12 gap-4 py-5 items-center">
                    {/* Product info */}
                    <div className="col-span-6 flex items-center gap-4">
                      <div className="w-16 h-20 flex-shrink-0 bg-champagne overflow-hidden">
                        <img
                          src={item.image || `https://picsum.photos/seed/${item.productId}/80`}
                          alt={item.productName}
                          className="w-full h-full object-cover"
                          onError={(e) => { (e.target as HTMLImageElement).src = 'https://picsum.photos/80'; }}
                        />
                      </div>
                      <div>
                        <p className="text-xs font-medium text-ebony leading-snug mb-1">{item.productName}</p>
                        <p className="text-[10px] text-smoke">{item.sku}</p>
                        <button
                          onClick={() => removeItem(item.productId)}
                          disabled={syncing}
                          className="text-[9px] tracking-wider uppercase text-smoke hover:text-red-400 transition-colors mt-2 flex items-center gap-1"
                        >
                          <DeleteOutlined style={{ fontSize: 9 }} /> {t('cart.remove')}
                        </button>
                      </div>
                    </div>

                    {/* Price */}
                    <div className="col-span-2 text-xs text-pewter text-center">
                      {formatPrice(item.price)}
                    </div>

                    {/* Quantity */}
                    <div className="col-span-2 flex items-center justify-center">
                      <div className="flex items-center border border-linen">
                        <button
                          onClick={() => updateQuantity(item.productId, Math.max(1, item.quantity - 1))}
                          disabled={syncing || item.quantity <= 1}
                          className="px-2.5 py-2 text-pewter hover:text-ebony transition-colors disabled:opacity-30"
                        >
                          <MinusOutlined style={{ fontSize: 9 }} />
                        </button>
                        <span className="w-8 text-center text-xs text-ebony">{item.quantity}</span>
                        <button
                          onClick={() => updateQuantity(item.productId, item.quantity + 1)}
                          disabled={syncing}
                          className="px-2.5 py-2 text-pewter hover:text-ebony transition-colors disabled:opacity-30"
                        >
                          <PlusOutlined style={{ fontSize: 9 }} />
                        </button>
                      </div>
                    </div>

                    {/* Subtotal */}
                    <div className="col-span-2 text-sm font-medium text-ebony text-right">
                      {formatPrice(item.price * item.quantity)}
                    </div>
                  </div>
                ))}
              </div>

              {/* Continue shopping */}
              <div className="mt-6 pt-6 border-t border-linen">
                <Link
                  to="/san-pham"
                  className="text-[10px] tracking-wider uppercase text-pewter hover:text-ebony transition-colors border-b border-transparent hover:border-pewter pb-0.5"
                >
                  {t('cart.continueShopping')}
                </Link>
              </div>
            </div>

            {/* Order Summary */}
            <div className="lg:col-span-1">
              <div className="bg-champagne p-6">
                <p className="text-[9px] tracking-luxury uppercase text-pewter mb-6">{t('cart.orderSummary')}</p>

                <div className="space-y-3 mb-5">
                  <div className="flex justify-between text-sm">
                    <span className="text-pewter">{t('cart.subtotal', { count: totalItems })}</span>
                    <span className="text-ebony">{formatPrice(subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-pewter">{t('cart.shippingFee')}</span>
                    <span className={shippingFee === 0 ? 'text-green-700 text-xs font-medium' : 'text-ebony'}>
                      {shippingFee === 0 ? t('cart.freeShipping') : formatPrice(shippingFee)}
                    </span>
                  </div>
                  {shippingFee > 0 && (
                    <p className="text-[10px] text-smoke">{t('cart.addMore', { amount: formatPrice(500000 - subtotal) })}</p>
                  )}
                </div>

                <div className="border-t border-linen pt-4 mb-6">
                  <div className="flex justify-between">
                    <span className="text-[11px] tracking-wide font-medium text-ebony">{t('cart.total')}</span>
                    <span className="text-lg font-light text-ebony">{formatPrice(subtotal + shippingFee)}</span>
                  </div>
                </div>

                <button
                  onClick={handleCheckout}
                  className="w-full bg-ebony text-white text-[10px] tracking-luxury uppercase py-4 hover:bg-[#2A2622] transition-colors mb-3"
                >
                  {t('cart.checkout')}
                </button>

                <div className="text-center">
                  <p className="text-[9px] text-smoke">{t('cart.secure')}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </Spin>
    </div>
  );
}
