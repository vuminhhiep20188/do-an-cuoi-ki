import { Outlet, Link, useNavigate, useLocation } from 'react-router-dom';
import { ShoppingCartOutlined, UserOutlined, SearchOutlined, MenuOutlined } from '@ant-design/icons';
import { Badge, Dropdown, Drawer } from 'antd';
import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '../../store/auth.store';
import { useCartStore } from '../../store/cart.store';
import NotificationBell from '../NotificationBell';

const BRANDS = ['Chanel', 'Dior', 'Gucci', 'Versace', 'Hermès', 'YSL', 'Burberry', 'Calvin Klein', 'Giorgio Armani', 'Lancôme'];

export default function StoreLayout() {
  const { user, clearAuth } = useAuthStore();
  const getCount = useCartStore((s) => s.getCount);
  const navigate = useNavigate();
  const location = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { t, i18n } = useTranslation();

  const isStaff = user && user.role !== 'customer';
  const currentLang = i18n.language;

  const toggleLang = () => {
    const next = currentLang === 'vi' ? 'en' : 'vi';
    i18n.changeLanguage(next);
    localStorage.setItem('lang', next);
  };

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const isActive = (path: string) => location.pathname === path;

  const navLinkClass = (path: string) =>
    `text-[11px] tracking-luxury uppercase font-medium transition-all duration-300 pb-0.5 border-b ${
      isActive(path)
        ? 'text-ebony border-ebony'
        : 'text-pewter border-transparent hover:text-ebony hover:border-ebony'
    }`;

  const userMenu = user
    ? [
        { key: 'profile', label: <Link to="/tai-khoan/thong-tin">{t('nav.account')}</Link> },
        { key: 'orders', label: <Link to="/tai-khoan/don-hang">{t('nav.orders')}</Link> },
        { key: 'auctions', label: <Link to="/tai-khoan/dau-gia">Đấu giá của tôi</Link> },
        { key: 'exchanges', label: <Link to="/tai-khoan/trao-doi">Trao đổi của tôi</Link> },
        isStaff ? { key: 'admin', label: <Link to="/admin">{t('nav.admin')}</Link> } : null,
        {
          key: 'logout',
          label: <span className="text-red-400">{t('nav.logout')}</span>,
          onClick: () => { clearAuth(); navigate('/'); },
        },
      ].filter(Boolean)
    : [
        { key: 'login', label: <Link to="/dang-nhap">{t('nav.login')}</Link> },
        { key: 'register', label: <Link to="/dang-ky">{t('nav.register')}</Link> },
      ];

  return (
    <div className="min-h-screen flex flex-col bg-parchment">
      {/* Top announcement bar */}
      <div className="bg-ebony text-smoke text-center py-2 px-4 text-[10px] tracking-luxury uppercase">
        {t('announcement')}
      </div>

      {/* Header */}
      <header className={`bg-parchment sticky top-0 z-50 transition-all duration-300 ${scrolled ? 'shadow-[0_1px_0_0_#E8DDD0]' : 'border-b border-linen'}`}>
        {/* Main nav row */}
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-6">
          {/* Left nav */}
          <nav className="hidden md:flex items-center gap-8">
            <Link to="/san-pham" className={navLinkClass('/san-pham')}>{t('nav.collection')}</Link>
            <Link to="/san-pham?sortBy=newest" className={navLinkClass('')+' text-[11px] tracking-luxury uppercase font-medium transition-all duration-300 pb-0.5 border-b text-pewter border-transparent hover:text-ebony hover:border-ebony'}>{t('nav.nouveaute')}</Link>
            <Link to="/khuyen-mai" className={navLinkClass('/khuyen-mai')}>{t('nav.promotions')}</Link>
            <Dropdown
              placement="bottomCenter"
              menu={{
                items: BRANDS.map((b) => ({
                  key: b,
                  label: (
                    <Link to={`/san-pham?brand=${encodeURIComponent(b)}`} className="text-[11px] tracking-wide uppercase text-pewter hover:text-ebony">
                      {b}
                    </Link>
                  ),
                })),
              }}
            >
              <span className="text-[11px] tracking-luxury uppercase font-medium text-pewter hover:text-ebony transition-colors cursor-pointer pb-0.5 border-b border-transparent hover:border-ebony">
                {t('nav.maisons')}
              </span>
            </Dropdown>
          </nav>

          {/* Logo — centered */}
          <Link to="/" className="absolute left-1/2 -translate-x-1/2">
            <div className="text-center">
              <div className="font-editorial text-[22px] tracking-wider text-ebony leading-none">Maison Parfum</div>
              <div className="text-[8px] tracking-luxury text-pewter uppercase mt-0.5">{t('logoTagline')}</div>
            </div>
          </Link>

          {/* Right icons */}
          <div className="flex items-center gap-1 ml-auto">
            {/* Đấu giá + Trao đổi — right side to avoid overlapping logo */}
            <div className="hidden md:flex items-center gap-1 mr-2">
              <Link
                to="/dau-gia"
                className={`flex items-center gap-1 px-2.5 py-1 text-[10px] tracking-luxury uppercase font-semibold transition-all rounded-sm ${
                  location.pathname.startsWith('/dau-gia')
                    ? 'bg-orange-500 text-white'
                    : 'text-orange-500 border border-orange-200 hover:bg-orange-500 hover:text-white'
                }`}
              >
                🔥 Đấu Giá
              </Link>
              <Link
                to="/trao-doi"
                className={`flex items-center gap-1 px-2.5 py-1 text-[10px] tracking-luxury uppercase font-semibold transition-all rounded-sm ${
                  location.pathname.startsWith('/trao-doi')
                    ? 'bg-purple-600 text-white'
                    : 'text-purple-600 border border-purple-200 hover:bg-purple-600 hover:text-white'
                }`}
              >
                🔄 Trao Đổi
              </Link>
            </div>

            {/* Language Toggle */}
            <button
              onClick={toggleLang}
              className="hidden md:flex items-center gap-1 px-2 py-1 text-[10px] tracking-luxury uppercase text-pewter hover:text-ebony transition-colors border border-linen hover:border-pewter"
              title={currentLang === 'vi' ? 'Switch to English' : 'Chuyển sang Tiếng Việt'}
            >
              {currentLang === 'vi' ? '🇺🇸 EN' : '🇻🇳 VI'}
            </button>

            <button
              onClick={() => navigate('/san-pham')}
              className="p-2 text-pewter hover:text-ebony transition-colors"
            >
              <SearchOutlined style={{ fontSize: 16 }} />
            </button>

            {user && <NotificationBell />}

            <Link to="/gio-hang" className="p-2 relative">
              <Badge
                count={getCount()}
                size="small"
                style={{ backgroundColor: '#1C1816', fontSize: 9, minWidth: 14, height: 14, lineHeight: '14px' }}
              >
                <ShoppingCartOutlined className="text-pewter hover:text-ebony transition-colors" style={{ fontSize: 16 }} />
              </Badge>
            </Link>

            <div className="hidden md:block">
              <Dropdown menu={{ items: userMenu as any }} placement="bottomRight" trigger={['click']}>
                <button className="p-2 text-pewter hover:text-ebony transition-colors">
                  <UserOutlined style={{ fontSize: 16 }} />
                </button>
              </Dropdown>
            </div>

            <button
              className="p-2 text-pewter hover:text-ebony md:hidden"
              onClick={() => setDrawerOpen(true)}
            >
              <MenuOutlined style={{ fontSize: 15 }} />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Drawer */}
      <Drawer
        title={
          <span className="font-editorial text-lg tracking-wide text-ebony">Menu</span>
        }
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        placement="right"
        width={280}
        styles={{ body: { padding: '24px 20px' }, header: { borderBottom: '1px solid #E8DDD0' } }}
      >
        <div className="flex flex-col gap-5">
          {[
            { label: t('nav.home'), to: '/' },
            { label: t('nav.collection'), to: '/san-pham' },
            { label: t('nav.nouveaute'), to: '/san-pham?sortBy=newest' },
            { label: t('nav.promotions'), to: '/khuyen-mai' },
            { label: 'Đấu Giá', to: '/dau-gia' },
            { label: 'Trao Đổi', to: '/trao-doi' },
          ].map(({ label, to }) => (
            <Link
              key={to}
              to={to}
              onClick={() => setDrawerOpen(false)}
              className="text-[11px] tracking-luxury uppercase font-medium text-pewter hover:text-ebony transition-colors"
            >
              {label}
            </Link>
          ))}

          <div className="border-t border-linen pt-4">
            <div className="text-[9px] tracking-luxury uppercase text-smoke mb-3">{t('nav.brands')}</div>
            {BRANDS.slice(0, 6).map((b) => (
              <Link
                key={b}
                to={`/san-pham?brand=${encodeURIComponent(b)}`}
                onClick={() => setDrawerOpen(false)}
                className="block text-xs text-pewter hover:text-ebony py-1.5 transition-colors"
              >
                {b}
              </Link>
            ))}
          </div>

          <div className="border-t border-linen pt-4 flex flex-col gap-3">
            <Link to="/gio-hang" onClick={() => setDrawerOpen(false)} className="text-[11px] tracking-luxury uppercase text-pewter hover:text-ebony">
              {t('nav.cart', { count: getCount() })}
            </Link>
            {user ? (
              <>
                <Link to="/tai-khoan/thong-tin" onClick={() => setDrawerOpen(false)} className="text-[11px] tracking-luxury uppercase text-pewter hover:text-ebony">{t('nav.account')}</Link>
                <Link to="/tai-khoan/don-hang" onClick={() => setDrawerOpen(false)} className="text-[11px] tracking-luxury uppercase text-pewter hover:text-ebony">{t('nav.orders')}</Link>
                <Link to="/tai-khoan/dau-gia" onClick={() => setDrawerOpen(false)} className="text-[11px] tracking-luxury uppercase text-pewter hover:text-ebony">Đấu giá của tôi</Link>
                <Link to="/tai-khoan/trao-doi" onClick={() => setDrawerOpen(false)} className="text-[11px] tracking-luxury uppercase text-pewter hover:text-ebony">Trao đổi của tôi</Link>
                {isStaff && <Link to="/admin" onClick={() => setDrawerOpen(false)} className="text-[11px] tracking-luxury uppercase text-pewter hover:text-ebony">{t('nav.admin')}</Link>}
                <button onClick={() => { clearAuth(); setDrawerOpen(false); navigate('/'); }} className="text-[11px] tracking-luxury uppercase text-left text-red-400">
                  {t('nav.logout')}
                </button>
              </>
            ) : (
              <>
                <Link to="/dang-nhap" onClick={() => setDrawerOpen(false)} className="text-[11px] tracking-luxury uppercase text-pewter hover:text-ebony">{t('nav.login')}</Link>
                <Link to="/dang-ky" onClick={() => setDrawerOpen(false)} className="text-[11px] tracking-luxury uppercase text-pewter hover:text-ebony">{t('nav.register')}</Link>
              </>
            )}
          </div>

          {/* Mobile language toggle */}
          <div className="border-t border-linen pt-4">
            <button
              onClick={() => { toggleLang(); setDrawerOpen(false); }}
              className="text-[11px] tracking-luxury uppercase text-pewter hover:text-ebony transition-colors"
            >
              {currentLang === 'vi' ? '🇺🇸 Switch to English' : '🇻🇳 Chuyển sang Tiếng Việt'}
            </button>
          </div>
        </div>
      </Drawer>

      {/* Content */}
      <main className="flex-1">
        <Outlet />
      </main>

      {/* Footer */}
      <footer className="bg-ebony text-smoke mt-20">
        <div className="max-w-7xl mx-auto px-6 py-16">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-10 mb-12">
            {/* Brand */}
            <div className="md:col-span-1">
              <div className="font-editorial text-2xl text-white tracking-wide mb-3">Maison Parfum</div>
              <p className="text-[11px] tracking-wide text-smoke leading-relaxed">
                {t('footer.tagline')}
              </p>
            </div>

            {/* Collections */}
            <div>
              <p className="text-[9px] tracking-luxury uppercase text-pewter mb-4">{t('footer.collection')}</p>
              <div className="flex flex-col gap-2.5">
                {[
                  { label: t('footer.men'), to: '/san-pham?gender=male' },
                  { label: t('footer.women'), to: '/san-pham?gender=female' },
                  { label: t('footer.unisex'), to: '/san-pham?gender=unisex' },
                  { label: t('footer.nouveaute'), to: '/san-pham?sortBy=newest' },
                ].map(({ label, to }) => (
                  <Link key={to} to={to} className="text-xs text-smoke hover:text-white transition-colors">{label}</Link>
                ))}
              </div>
            </div>

            {/* Maisons */}
            <div>
              <p className="text-[9px] tracking-luxury uppercase text-pewter mb-4">{t('nav.maisons')}</p>
              <div className="flex flex-col gap-2.5">
                {BRANDS.slice(0, 5).map((b) => (
                  <Link key={b} to={`/san-pham?brand=${encodeURIComponent(b)}`} className="text-xs text-smoke hover:text-white transition-colors">{b}</Link>
                ))}
              </div>
            </div>

            {/* Service */}
            <div>
              <p className="text-[9px] tracking-luxury uppercase text-pewter mb-4">{t('footer.service')}</p>
              <div className="flex flex-col gap-2.5 text-xs text-smoke">
                <p>support@maisonparfum.vn</p>
                <p>1900 1234</p>
                <p>{t('footer.hours')}</p>
              </div>
              <div className="flex flex-col gap-2 mt-4">
                <Link to="/chinh-sach-doi-tra" className="text-xs text-smoke hover:text-white transition-colors">{t('footer.returnPolicy')}</Link>
                <Link to="/chinh-sach-van-chuyen" className="text-xs text-smoke hover:text-white transition-colors">{t('footer.shipping')}</Link>
              </div>
            </div>
          </div>

          <div className="border-t border-[#2A2622] pt-6 flex flex-col md:flex-row items-center justify-between gap-3">
            <p className="text-[10px] tracking-wide text-pewter">{t('footer.rights')}</p>
            <p className="text-[10px] tracking-wide text-pewter">{t('footer.guarantee')}</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
