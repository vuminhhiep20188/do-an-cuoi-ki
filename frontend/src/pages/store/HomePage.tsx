import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Spin } from 'antd';
import { ArrowRightOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import api, { formatPrice } from '../../services/api';
import { useCartStore } from '../../store/cart.store';
import toast from 'react-hot-toast';

/* ─── Minimal Product Card ───────────────────────────────────────── */
function ProductCard({ product, onAdd }: { product: any; onAdd: () => void }) {
  const { t } = useTranslation();
  const isLowStock = product.inventory?.availableStock > 0 && product.inventory.availableStock <= product.inventory?.lowStockAlert;
  const isOutOfStock = product.inventory?.availableStock === 0;

  return (
    <div className="group">
      {/* Image */}
      <div className="relative overflow-hidden bg-champagne aspect-[3/4] mb-4">
        <img
          src={product.images?.[0] || `https://picsum.photos/seed/${product._id}/480/640`}
          alt={product.name}
          className="w-full h-full object-cover transition-transform duration-600 group-hover:scale-105"
          onError={(e) => { (e.target as HTMLImageElement).src = `https://picsum.photos/480/640`; }}
        />
        {/* Badges */}
        <div className="absolute top-3 left-3 flex flex-col gap-1">
          {isLowStock && (
            <span className="text-[9px] tracking-wider uppercase bg-white text-umber px-2 py-0.5">{t('home.lowStock')}</span>
          )}
          {isOutOfStock && (
            <span className="text-[9px] tracking-wider uppercase bg-ebony text-white px-2 py-0.5">{t('home.outOfStock')}</span>
          )}
          {product.attributes?.concentration && (
            <span className="text-[9px] tracking-wider uppercase bg-white/90 text-pewter px-2 py-0.5">
              {product.attributes.concentration}
            </span>
          )}
        </div>
        {/* Hover overlay */}
        <div className="absolute inset-x-0 bottom-0 translate-y-full group-hover:translate-y-0 transition-transform duration-400">
          <button
            onClick={onAdd}
            disabled={isOutOfStock}
            className="w-full bg-ebony text-white text-[10px] tracking-luxury uppercase py-3.5 disabled:bg-pewter disabled:cursor-not-allowed hover:bg-[#2A2622] transition-colors"
          >
            {isOutOfStock ? t('home.outOfStock') : t('home.addToCart')}
          </button>
        </div>
      </div>

      {/* Info */}
      <Link to={`/san-pham/${product.slug}`}>
        <div className="text-[10px] tracking-luxury uppercase text-pewter mb-1">{product.brand}</div>
        <div className="font-editorial text-[15px] text-ebony leading-snug mb-2 hover:text-umber transition-colors line-clamp-2">
          {product.name}
        </div>
      </Link>
      <div className="text-sm font-medium text-ebony">{formatPrice(product.pricing?.retailPrice)}</div>
    </div>
  );
}

/* ─── Main Component ─────────────────────────────────────────────── */
export default function HomePage() {
  const { t } = useTranslation();

  const { data, isLoading } = useQuery({
    queryKey: ['products', 'home'],
    queryFn: () => api.get('/products?limit=8').then((r) => r.data),
  });

  const { data: newData } = useQuery({
    queryKey: ['products', 'newest-4'],
    queryFn: () => api.get('/products?limit=4&sort=-createdAt').then((r) => r.data),
    staleTime: 2 * 60 * 1000,
  });

  const addItem = useCartStore((s) => s.addItem);
  const products = (data as any)?.items || [];
  const newProducts: any[] = (newData as any)?.items || [];

  const handleAdd = (product: any) => {
    addItem({
      productId: product._id,
      productName: product.name,
      sku: product.sku,
      price: product.pricing?.retailPrice || 0,
      quantity: 1,
      image: product.images?.[0],
    });
    toast.success(t('home.addedToCart'));
  };

  const categories = [
    { label: 'Pour Homme', sub: t('home.catPourHommeSub'), href: '/san-pham?gender=male', img: 'https://picsum.photos/seed/perfume-male/600/800' },
    { label: 'Pour Femme', sub: t('home.catPourFemmeSub'), href: '/san-pham?gender=female', img: 'https://picsum.photos/seed/perfume-female/600/800' },
    { label: 'Unisex', sub: t('home.catUnisexSub'), href: '/san-pham?gender=unisex', img: 'https://picsum.photos/seed/perfume-unisex/600/800' },
    { label: 'Cadeaux', sub: t('home.catCadeauxSub'), href: '/san-pham', img: 'https://picsum.photos/seed/perfume-gift/600/800' },
  ];

  return (
    <div className="bg-parchment">

      {/* ── Hero ─────────────────────────────────────────────────── */}
      <section className="relative min-h-screen flex items-center overflow-hidden bg-ebony">
        {/* Background image */}
        <div className="absolute inset-0">
          <img
            src="https://picsum.photos/seed/luxury-perfume-hero/1920/1080"
            alt=""
            className="w-full h-full object-cover opacity-30"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-ebony via-ebony/80 to-transparent" />
        </div>

        {/* Content */}
        <div className="relative max-w-7xl mx-auto px-8 md:px-16 w-full">
          <div className="max-w-xl">
            <p className="text-[10px] tracking-luxury uppercase text-gold-400 mb-8">
              {t('home.heroLabel')}
            </p>
            <h1 className="font-editorial text-white mb-6 leading-none">
              <span className="block text-6xl md:text-8xl font-light italic">L'Art</span>
              <span className="block text-6xl md:text-8xl font-light">du Parfum</span>
            </h1>
            <div className="w-16 h-px bg-gold-400 mb-6" />
            <p className="text-smoke text-sm leading-relaxed mb-10 font-light max-w-sm">
              {t('home.heroDesc')}
            </p>
            <div className="flex items-center gap-6">
              <Link
                to="/san-pham"
                className="inline-flex items-center gap-3 bg-white text-ebony text-[11px] tracking-luxury uppercase px-8 py-4 hover:bg-champagne transition-colors"
              >
                {t('home.heroCta')} <ArrowRightOutlined />
              </Link>
              <Link
                to="/san-pham?sortBy=newest"
                className="text-[11px] tracking-luxury uppercase text-smoke hover:text-white transition-colors border-b border-smoke/40 hover:border-white pb-0.5"
              >
                Nouveauté
              </Link>
            </div>
          </div>
        </div>

        {/* Scroll indicator */}
        <div className="absolute bottom-10 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2">
          <span className="text-[9px] tracking-luxury uppercase text-smoke/60">Scroll</span>
          <div className="w-px h-10 bg-gradient-to-b from-smoke/40 to-transparent" />
        </div>
      </section>

      {/* ── Brand Statement ─────────────────────────────────────── */}
      <section className="py-20 px-6 text-center">
        <p className="text-[9px] tracking-luxury uppercase text-pewter mb-5">Notre Philosophie</p>
        <blockquote className="font-editorial text-3xl md:text-5xl text-ebony font-light leading-tight max-w-3xl mx-auto">
          {t('home.philosophy')}
        </blockquote>
      </section>

      {/* ── Categories ──────────────────────────────────────────── */}
      <section className="max-w-7xl mx-auto px-6 pb-20">
        <div className="flex items-end justify-between mb-8">
          <div>
            <p className="text-[9px] tracking-luxury uppercase text-pewter mb-1">{t('home.collectionsLabel')}</p>
            <h2 className="font-editorial text-3xl text-ebony font-light">{t('home.collectionsTitle')}</h2>
          </div>
          <Link to="/san-pham" className="text-[10px] tracking-wider uppercase text-pewter hover:text-ebony transition-colors flex items-center gap-2 border-b border-transparent hover:border-pewter pb-0.5">
            {t('home.viewAll')} <ArrowRightOutlined />
          </Link>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {categories.map((cat) => (
            <Link key={cat.label} to={cat.href} className="group block">
              <div className="relative overflow-hidden aspect-[3/4] bg-champagne mb-3">
                <img
                  src={cat.img}
                  alt={cat.label}
                  className="w-full h-full object-cover transition-transform duration-600 group-hover:scale-105 opacity-80"
                />
                <div className="absolute inset-0 bg-ebony/20 group-hover:bg-ebony/10 transition-colors duration-400" />
                <div className="absolute bottom-4 left-4">
                  <div className="font-editorial text-white text-xl italic">{cat.label}</div>
                </div>
              </div>
              <p className="text-[10px] tracking-wider uppercase text-pewter group-hover:text-ebony transition-colors">{cat.sub}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* ── Nouveauté ────────────────────────────────────────────── */}
      {newProducts.length > 0 && (
        <section className="bg-champagne py-20 px-6">
          <div className="max-w-7xl mx-auto">
            <div className="flex items-end justify-between mb-10">
              <div>
                <p className="text-[9px] tracking-luxury uppercase text-pewter mb-1">{t('home.nouveauteLabel')}</p>
                <h2 className="font-editorial text-3xl text-ebony font-light">Nouveauté</h2>
              </div>
              <Link to="/san-pham?sortBy=newest" className="text-[10px] tracking-wider uppercase text-pewter hover:text-ebony transition-colors flex items-center gap-2 border-b border-transparent hover:border-pewter pb-0.5">
                {t('home.viewMore')} <ArrowRightOutlined />
              </Link>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
              {newProducts.map((p: any) => (
                <ProductCard key={p._id} product={p} onAdd={() => handleAdd(p)} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ── Featured Products ────────────────────────────────────── */}
      <section className="max-w-7xl mx-auto px-6 py-20">
        <div className="flex items-end justify-between mb-10">
          <div>
            <p className="text-[9px] tracking-luxury uppercase text-pewter mb-1">{t('home.featuredLabel')}</p>
            <h2 className="font-editorial text-3xl text-ebony font-light">Bestsellers</h2>
          </div>
          <Link to="/san-pham" className="text-[10px] tracking-wider uppercase text-pewter hover:text-ebony transition-colors flex items-center gap-2 border-b border-transparent hover:border-pewter pb-0.5">
            {t('home.fullCollection')} <ArrowRightOutlined />
          </Link>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-24"><Spin /></div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {products.map((product: any) => (
              <ProductCard key={product._id} product={product} onAdd={() => handleAdd(product)} />
            ))}
          </div>
        )}
      </section>

      {/* ── Scent Notes Highlight ────────────────────────────────── */}
      <section className="bg-ebony py-20 px-6">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-14">
            <p className="text-[9px] tracking-luxury uppercase text-gold-400 mb-3">{t('home.scentArtLabel')}</p>
            <h2 className="font-editorial text-3xl md:text-5xl text-white font-light">
              {t('home.scentStructure')}
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-px bg-[#2A2622]">
            {[
              {
                label: 'Top Notes',
                sub: t('home.topNoteSub'),
                desc: t('home.topNoteDesc'),
                notes: ['Bergamot', 'Citrus', 'Lemon', 'Neroli'],
              },
              {
                label: 'Heart Notes',
                sub: t('home.heartNoteSub'),
                desc: t('home.heartNoteDesc'),
                notes: ['Rose', 'Jasmine', 'Lavender', 'Iris'],
              },
              {
                label: 'Base Notes',
                sub: t('home.baseNoteSub'),
                desc: t('home.baseNoteDesc'),
                notes: ['Sandalwood', 'Musk', 'Amber', 'Vetiver'],
              },
            ].map((tier) => (
              <div key={tier.label} className="bg-ebony px-10 py-12 text-center group hover:bg-[#1A1510] transition-colors">
                <p className="text-[9px] tracking-luxury uppercase text-gold-400 mb-2">{tier.label}</p>
                <h3 className="font-editorial text-2xl text-white font-light mb-4 italic">{tier.sub}</h3>
                <div className="w-8 h-px bg-gold-400/40 mx-auto mb-6" />
                <p className="text-xs text-smoke/70 leading-relaxed mb-6">{tier.desc}</p>
                <div className="flex flex-wrap justify-center gap-2">
                  {tier.notes.map((n) => (
                    <span key={n} className="text-[9px] tracking-wider uppercase text-smoke/50 border border-[#2A2622] px-3 py-1.5">
                      {n}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Services Strip ──────────────────────────────────────── */}
      <section className="border-b border-linen">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid grid-cols-2 md:grid-cols-4 divide-x divide-linen">
            {[
              { label: t('home.freeShipping'), sub: t('home.freeShippingDesc') },
              { label: t('home.authentic'), sub: t('home.authenticDesc') },
              { label: t('home.return30'), sub: t('home.return30Desc') },
              { label: t('home.support247'), sub: '1900 1234' },
            ].map((s) => (
              <div key={s.label} className="py-8 px-6 text-center">
                <div className="text-[11px] tracking-wide font-medium text-ebony mb-1">{s.label}</div>
                <div className="text-[10px] text-pewter">{s.sub}</div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
