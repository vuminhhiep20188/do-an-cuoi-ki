import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Form, Input } from 'antd';
import { UserOutlined, LockOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import api from '../../services/api';
import { useAuthStore } from '../../store/auth.store';
import { useCartStore } from '../../store/cart.store';
import { useWishlistStore } from '../../store/wishlist.store';
import toast from 'react-hot-toast';

export default function LoginPage() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { setAuth } = useAuthStore();
  const mergeAndInit = useCartStore((s) => s.mergeAndInit);
  const fetchWishlistIds = useWishlistStore((s) => s.fetchIds);
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as any)?.from || '/';
  const { t } = useTranslation();

  const onFinish = async (values: { email: string; password: string }) => {
    setLoading(true);
    setError('');
    try {
      const res = await api.post('/auth/login', values);
      const { user, accessToken } = res.data;
      setAuth(user, accessToken);
      toast.success(t('login.loginSuccess'));

      if (user.role === 'customer') {
        mergeAndInit();
        fetchWishlistIds();
      }

      if (['admin', 'manager', 'staff_sales', 'staff_warehouse', 'accountant'].includes(user.role)) {
        navigate('/admin');
      } else {
        navigate(from);
      }
    } catch (err: any) {
      const msg = err.response?.data?.error?.message || t('login.defaultError');
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-champagne flex">
      {/* Left: editorial panel */}
      <div className="hidden lg:flex lg:w-1/2 bg-ebony items-center justify-center p-16">
        <div className="text-center">
          <div className="w-8 h-px bg-gold-400 mx-auto mb-8" />
          <p className="font-editorial text-5xl text-white font-light italic mb-4">{t('login.bienvenue')}</p>
          <p className="text-[10px] tracking-luxury uppercase text-smoke/60">{t('login.welcomeSub')}</p>
          <div className="w-8 h-px bg-gold-400/40 mx-auto mt-8" />
        </div>
      </div>

      {/* Right: form */}
      <div className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">
          {/* Logo */}
          <div className="text-center mb-10">
            <Link to="/">
              <div className="font-editorial text-2xl text-ebony tracking-wide mb-1">Maison Parfum</div>
            </Link>
            <p className="text-[9px] tracking-luxury uppercase text-pewter">{t('login.loginAccount')}</p>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-100 text-red-500 text-xs px-4 py-3 mb-6">
              {error}
            </div>
          )}

          <Form layout="vertical" onFinish={onFinish} requiredMark={false}>
            <Form.Item
              name="email"
              rules={[
                { required: true, message: t('login.requiredEmail') },
                { type: 'email', message: t('login.invalidEmail') },
              ]}
            >
              <Input
                prefix={<UserOutlined style={{ color: '#C8C2BB', fontSize: 13 }} />}
                placeholder={t('login.emailPlaceholder')}
                style={{ borderRadius: 0, height: 46, fontSize: 13 }}
                className="border-linen"
              />
            </Form.Item>

            <Form.Item
              name="password"
              rules={[{ required: true, message: t('login.requiredPassword') }]}
            >
              <Input.Password
                prefix={<LockOutlined style={{ color: '#C8C2BB', fontSize: 13 }} />}
                placeholder={t('login.passwordPlaceholder')}
                style={{ borderRadius: 0, height: 46, fontSize: 13 }}
                className="border-linen"
              />
            </Form.Item>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-ebony text-white text-[10px] tracking-luxury uppercase h-12 hover:bg-[#2A2622] transition-colors disabled:opacity-60 mt-2"
            >
              {loading ? t('login.loggingIn') : t('login.loginBtn')}
            </button>
          </Form>

          <div className="text-center mt-6">
            <span className="text-xs text-pewter">
              {t('login.noAccount')}{' '}
              <Link to="/dang-ky" className="text-ebony border-b border-ebony hover:text-pewter transition-colors">
                {t('login.registerLink')}
              </Link>
            </span>
          </div>

          {/* Test credentials */}
          <div className="mt-8 border border-linen p-4">
            <p className="text-[9px] tracking-luxury uppercase text-smoke mb-3">{t('login.demoAccount')}</p>
            <div className="space-y-1.5 text-[11px] text-pewter">
              <p><span className="text-ebony font-medium">Admin:</span> admin@perfumeshop.vn / Admin@123456</p>
              <p><span className="text-ebony font-medium">Customer:</span> customer@gmail.com / Customer@123</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
