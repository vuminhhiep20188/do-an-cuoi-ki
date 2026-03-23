import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { Spin, Select, Drawer } from 'antd';
import { SearchOutlined, FilterOutlined, CloseOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import api, { formatPrice } from '../../services/api';
import { useCartStore } from '../../store/cart.store';
import toast from 'react-hot-toast';

const CONCENTRATIONS = ['EDT', 'EDP', 'Parfum', 'EDC', 'Cologne'];
const SCENTS = ['Floral', 'Woody', 'Fresh', 'Oriental', 'Aquatic', 'Gourmand'];
const OCCASIONS = ['Daily', 'Office', 'Party', 'Date', 'Sport', 'Outdoor'];
const LONGEVITIES = ['Kém (<2h)', 'Trung bình (2-4h)', 'Khá (4-6h)', 'Tốt (6-8h)', 'Rất tốt (8h+)'];
const GENDERS = [{ v: '', l: 'Tous' }, { v: 'male', l: 'Pour Homme' }, { v: 'female', l: 'Pour Femme' }, { v: 'unisex', l: 'Unisex' }];

/* ─── Filter chip component ─────────────────────────────────────── */
function FilterGroup({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { v: string; l: string }[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="py-4 border-b border-linen">
      <p className="text-[9px] tracking-luxury uppercase text-pewter mb-3">{label}</p>
      <div className="flex flex-wrap gap-1.5">
        {options.map(({ v, l }) => (
          <button
            key={v || 'all'}
            onClick={() => onChange(v)}
            className={`text-[10px] tracking-wide px-3 py-1.5 border transition-all ${
              value === v
                ? 'bg-ebony text-white border-ebony'
                : 'border-linen text-pewter hover:border-ebony hover:text-ebony'
            }`}
          >
            {l}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ─── Sidebar filter panel ──────────────────────────────────────── */
function FilterPanel({
  filters,
  setFilter,
  onReset,
  filterOptions,
}: {
  filters: any;
  setFilter: (k: string, v: any) => void;
  onReset: () => void;
  filterOptions: any;
}) {
  const { t } = useTranslation();
  const FILTER_KEYS = ['gender', 'brand', 'concentration', 'scentFamily', 'volume', 'occasion', 'longevity', 'origin'];
  const activeCount = FILTER_KEYS.filter((k) => filters[k]).length;
  const brands: string[] = filterOptions?.brands || [];
  const origins: string[] = filterOptions?.origins || [];
  const volumes: number[] = filterOptions?.volumes || [];

  return (
    <div>
      <div className="flex items-center justify-between pb-4 border-b border-linen">
        <span className="text-[10px] tracking-luxury uppercase text-ebony font-medium">Filtrer</span>
        {activeCount > 0 && (
          <button
            onClick={onReset}
            className="text-[9px] tracking-wider uppercase text-pewter hover:text-ebony flex items-center gap-1 transition-colors"
          >
            <CloseOutlined style={{ fontSize: 8 }} /> {t('products.clearCount', { count: activeCount })}
          </button>
        )}
      </div>

      {/* Gender */}
      <FilterGroup
        label={t('products.filterGender')}
        options={GENDERS}
        value={filters.gender}
        onChange={(v) => setFilter('gender', v)}
      />

      {/* Brand */}
      <div className="py-4 border-b border-linen">
        <p className="text-[9px] tracking-luxury uppercase text-pewter mb-3">Maison</p>
        {brands.length > 0 ? (
          <div className="flex flex-col gap-1">
            <button
              onClick={() => setFilter('brand', '')}
              className={`text-[11px] text-left py-1 transition-colors ${!filters.brand ? 'text-ebony font-medium' : 'text-pewter hover:text-ebony'}`}
            >
              Tous
            </button>
            {brands.map((b) => (
              <button
                key={b}
                onClick={() => setFilter('brand', b === filters.brand ? '' : b)}
                className={`text-[11px] text-left py-1 transition-colors ${filters.brand === b ? 'text-ebony font-medium' : 'text-pewter hover:text-ebony'}`}
              >
                {b}
              </button>
            ))}
          </div>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {['', 'Chanel', 'Dior', 'Gucci', 'Versace', 'Hermès'].map((b) => (
              <button
                key={b || 'all'}
                onClick={() => setFilter('brand', b)}
                className={`text-[10px] tracking-wide px-3 py-1.5 border transition-all ${
                  filters.brand === b ? 'bg-ebony text-white border-ebony' : 'border-linen text-pewter hover:border-ebony hover:text-ebony'
                }`}
              >
                {b || 'Tous'}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Concentration */}
      <FilterGroup
        label={t('products.filterConcentration')}
        options={[{ v: '', l: 'Tous' }, ...CONCENTRATIONS.map((c) => ({ v: c, l: c }))]}
        value={filters.concentration}
        onChange={(v) => setFilter('concentration', v)}
      />

      {/* Scent family */}
      <FilterGroup
        label={t('products.filterScentFamily')}
        options={[{ v: '', l: 'Tous' }, ...SCENTS.map((s) => ({ v: s, l: s }))]}
        value={filters.scentFamily}
        onChange={(v) => setFilter('scentFamily', v)}
      />

      {/* Volume */}
      <div className="py-4 border-b border-linen">
        <p className="text-[9px] tracking-luxury uppercase text-pewter mb-3">{t('products.filterVolume')}</p>
        <div className="flex flex-wrap gap-1.5">
          {[{ v: '', l: 'Tous' }, ...(volumes.length > 0 ? volumes : [30, 50, 75, 100, 150]).map((v) => ({ v: String(v), l: `${v}ml` }))].map(({ v, l }) => (
            <button
              key={v || 'all'}
              onClick={() => setFilter('volume', v)}
              className={`text-[10px] tracking-wide px-3 py-1.5 border transition-all ${
                filters.volume === v ? 'bg-ebony text-white border-ebony' : 'border-linen text-pewter hover:border-ebony hover:text-ebony'
              }`}
            >
              {l}
            </button>
          ))}
        </div>
      </div>

      {/* Occasion */}
      <FilterGroup
        label={t('products.filterOccasion')}
        options={[{ v: '', l: 'Tous' }, ...OCCASIONS.map((o) => ({ v: o, l: o }))]}
        value={filters.occasion}
        onChange={(v) => setFilter('occasion', v)}
      />

      {/* Longevity */}
      <FilterGroup
        label={t('products.filterLongevity')}
        options={[{ v: '', l: 'Tous' }, ...LONGEVITIES.map((l) => ({ v: l, l }))]}
        value={filters.longevity}
        onChange={(v) => setFilter('longevity', v)}
      />

      {/* Origin */}
      {origins.length > 0 && (
        <div className="py-4">
          <p className="text-[9px] tracking-luxury uppercase text-pewter mb-3">{t('products.filterOrigin')}</p>
          <div className="flex flex-col gap-1">
            <button
              onClick={() => setFilter('origin', '')}
              className={`text-[11px] text-left py-1 transition-colors ${!filters.origin ? 'text-ebony font-medium' : 'text-pewter hover:text-ebony'}`}
            >
              Tous
            </button>
            {origins.map((o) => (
              <button
                key={o}
                onClick={() => setFilter('origin', o === filters.origin ? '' : o)}
                className={`text-[11px] text-left py-1 transition-colors ${filters.origin === o ? 'text-ebony font-medium' : 'text-pewter hover:text-ebony'}`}
              >
                {o}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* ─── Product Card ──────────────────────────────────────────────── */
function ProductCard({ product, onAdd }: { product: any; onAdd: () => void }) {
  const { t } = useTranslation();
  const isOutOfStock = product.inventory?.availableStock === 0;
  return (
    <div className="group">
      <div className="relative overflow-hidden bg-champagne aspect-[3/4] mb-4">
        <Link to={`/san-pham/${product.slug}`}>
          <img
            src={product.images?.[0] || `https://picsum.photos/seed/${product._id}/480/640`}
            alt={product.name}
            className="w-full h-full object-cover transition-transform duration-600 group-hover:scale-105"
            onError={(e) => { (e.target as HTMLImageElement).src = 'https://picsum.photos/480/640'; }}
          />
        </Link>
        {product.attributes?.concentration && (
          <span className="absolute top-3 left-3 text-[9px] tracking-wider uppercase bg-white/90 text-pewter px-2 py-1">
            {product.attributes.concentration}
          </span>
        )}
        {isOutOfStock && (
          <span className="absolute top-3 right-3 text-[9px] tracking-wider uppercase bg-ebony/80 text-white px-2 py-1">
            {t('products.outOfStock')}
          </span>
        )}
        <div className="absolute inset-x-0 bottom-0 translate-y-full group-hover:translate-y-0 transition-transform duration-400">
          <button
            onClick={onAdd}
            disabled={isOutOfStock}
            className="w-full bg-ebony text-white text-[9px] tracking-luxury uppercase py-3.5 disabled:bg-pewter disabled:cursor-not-allowed hover:bg-[#2A2622] transition-colors"
          >
            {isOutOfStock ? t('products.outOfStock') : t('products.addToCart')}
          </button>
        </div>
      </div>
      <div className="text-[9px] tracking-luxury uppercase text-pewter mb-1">{product.brand}</div>
      <Link to={`/san-pham/${product.slug}`}>
        <div className="font-editorial text-[14px] text-ebony leading-snug mb-2 hover:text-umber transition-colors line-clamp-2">
          {product.name}
        </div>
      </Link>
      <div className="text-sm font-light text-ebony">{formatPrice(product.pricing?.retailPrice)}</div>
    </div>
  );
}

/* ─── Main Page ─────────────────────────────────────────────────── */
export default function ProductsPage() {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const [keyword, setKeyword] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [filters, setFilters] = useState({
    page: 1,
    limit: 12,
    gender: searchParams.get('gender') || '',
    concentration: '',
    scentFamily: '',
    brand: searchParams.get('brand') || '',
    volume: '',
    occasion: '',
    longevity: '',
    origin: '',
    sortBy: searchParams.get('sortBy') || 'newest',
  });

  const addItem = useCartStore((s) => s.addItem);

  const { data: filterOptions } = useQuery({
    queryKey: ['search-filters'],
    queryFn: () => api.get('/search/filters').then((r) => r.data),
    staleTime: 5 * 60 * 1000,
  });

  const { data, isLoading } = useQuery({
    queryKey: ['products', filters, keyword],
    queryFn: () => {
      const params: any = { ...filters };
      if (keyword) params.q = keyword;
      const qs = new URLSearchParams(
        Object.entries(params).filter(([, v]) => v !== '' && v !== undefined) as any
      ).toString();
      return api.get(`/search/products?${qs}`).then((r) => r.data ?? { items: [], total: 0 });
    },
    placeholderData: { items: [], total: 0 },
  } as any);

  const products = (data as any)?.items || [];
  const total = (data as any)?.total || 0;
  const totalPages = Math.ceil(total / filters.limit);

  const handleAdd = (p: any) => {
    addItem({ productId: p._id, productName: p.name, sku: p.sku, price: p.pricing?.retailPrice, quantity: 1, image: p.images?.[0] });
    toast.success(t('products.addedToCart'));
  };

  const setFilter = (key: string, value: any) =>
    setFilters((f) => ({ ...f, [key]: value, page: 1 }));

  const resetFilters = () =>
    setFilters((f) => ({ ...f, gender: '', concentration: '', scentFamily: '', brand: '', volume: '', occasion: '', longevity: '', origin: '', page: 1 }));

  const FILTER_KEYS = ['gender', 'brand', 'concentration', 'scentFamily', 'volume', 'occasion', 'longevity', 'origin'];
  const activeCount = FILTER_KEYS.filter((k) => (filters as any)[k]).length;

  const genderLabel: Record<string, string> = { male: 'Pour Homme', female: 'Pour Femme', unisex: 'Unisex' };
  const pageTitle = filters.gender ? `Collection ${genderLabel[filters.gender]}` : 'Toute la Collection';

  return (
    <div className="bg-parchment min-h-screen">
      {/* Page Header */}
      <div className="border-b border-linen bg-champagne">
        <div className="max-w-7xl mx-auto px-6 py-10 text-center">
          <p className="text-[9px] tracking-luxury uppercase text-pewter mb-2">{t('products.boutique')}</p>
          <h1 className="font-editorial text-4xl text-ebony font-light">{pageTitle}</h1>
          <p className="text-xs text-pewter mt-2">{t('products.countLabel', { count: total })}</p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* Toolbar */}
        <div className="flex items-center justify-between gap-4 mb-8 pb-6 border-b border-linen">
          {/* Search */}
          <div className="relative flex-1 max-w-xs">
            <SearchOutlined className="absolute left-3 top-1/2 -translate-y-1/2 text-smoke" style={{ fontSize: 12 }} />
            <input
              type="text"
              placeholder={t('products.search')}
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && setFilters((f) => ({ ...f, page: 1 }))}
              className="w-full pl-9 pr-4 py-2.5 border border-linen bg-white text-sm text-ebony placeholder-smoke focus:outline-none focus:border-pewter transition-colors"
              style={{ borderRadius: 0 }}
            />
          </div>

          <div className="flex items-center gap-3">
            {/* Sort */}
            <Select
              value={filters.sortBy}
              onChange={(v) => setFilter('sortBy', v)}
              style={{ width: 160, borderRadius: 0 }}
              className="text-xs"
              options={[
                { value: 'newest', label: t('products.newest') },
                { value: 'price_asc', label: t('products.priceAsc') },
                { value: 'price_desc', label: t('products.priceDesc') },
                { value: 'rating', label: t('products.rating') },
              ]}
            />

            {/* Mobile filter button */}
            <button
              onClick={() => setDrawerOpen(true)}
              className="lg:hidden flex items-center gap-2 border border-linen px-4 py-2.5 text-[10px] tracking-wider uppercase text-pewter hover:text-ebony hover:border-ebony transition-all"
            >
              <FilterOutlined style={{ fontSize: 11 }} />
              {activeCount > 0 ? t('products.filterActive', { count: activeCount }) : t('products.filter')}
            </button>
          </div>
        </div>

        {/* Active filter tags */}
        {activeCount > 0 && (
          <div className="flex flex-wrap items-center gap-2 mb-6">
            <span className="text-[9px] tracking-luxury uppercase text-smoke">{t('products.activeFilters')}</span>
            {FILTER_KEYS.filter((k) => (filters as any)[k]).map((k) => (
              <button
                key={k}
                onClick={() => setFilter(k, '')}
                className="flex items-center gap-1.5 text-[9px] tracking-wider uppercase bg-ebony text-white px-3 py-1.5 hover:bg-umber transition-colors"
              >
                {(filters as any)[k]} <CloseOutlined style={{ fontSize: 8 }} />
              </button>
            ))}
            <button onClick={resetFilters} className="text-[9px] tracking-wider uppercase text-smoke hover:text-pewter underline underline-offset-2">
              {t('products.clearAll')}
            </button>
          </div>
        )}

        <div className="flex gap-10">
          {/* Desktop Sidebar */}
          <aside className="hidden lg:block w-52 flex-shrink-0">
            <FilterPanel filters={filters} setFilter={setFilter} onReset={resetFilters} filterOptions={filterOptions} />
          </aside>

          {/* Product Grid */}
          <div className="flex-1">
            {isLoading ? (
              <div className="flex justify-center items-center py-32"><Spin /></div>
            ) : products.length === 0 ? (
              <div className="text-center py-32">
                <p className="font-editorial text-2xl text-ebony font-light mb-2">{t('products.noProducts')}</p>
                <p className="text-sm text-pewter">{t('products.noProductsHint')}</p>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-x-5 gap-y-10">
                  {products.map((p: any) => (
                    <ProductCard key={p._id} product={p} onAdd={() => handleAdd(p)} />
                  ))}
                </div>

                {/* Pagination */}
                {totalPages > 1 && (
                  <div className="flex items-center justify-center gap-1 mt-16 pt-8 border-t border-linen">
                    <button
                      onClick={() => setFilters((f) => ({ ...f, page: Math.max(1, f.page - 1) }))}
                      disabled={filters.page === 1}
                      className="px-4 py-2 text-[10px] tracking-wider uppercase border border-linen text-pewter disabled:opacity-30 hover:border-ebony hover:text-ebony transition-all"
                    >
                      {t('products.prev')}
                    </button>
                    {Array.from({ length: Math.min(totalPages, 7) }, (_, i) => i + 1).map((p) => (
                      <button
                        key={p}
                        onClick={() => setFilters((f) => ({ ...f, page: p }))}
                        className={`w-9 h-9 text-xs border transition-all ${
                          filters.page === p
                            ? 'bg-ebony text-white border-ebony'
                            : 'border-linen text-pewter hover:border-ebony hover:text-ebony'
                        }`}
                      >
                        {p}
                      </button>
                    ))}
                    <button
                      onClick={() => setFilters((f) => ({ ...f, page: Math.min(totalPages, f.page + 1) }))}
                      disabled={filters.page === totalPages}
                      className="px-4 py-2 text-[10px] tracking-wider uppercase border border-linen text-pewter disabled:opacity-30 hover:border-ebony hover:text-ebony transition-all"
                    >
                      {t('products.next')}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Filter Drawer */}
      <Drawer
        title={<span className="font-editorial text-lg text-ebony">Filtrer</span>}
        placement="left"
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        width={280}
        styles={{ header: { borderBottom: '1px solid #E8DDD0' } }}
        footer={
          <div className="flex gap-2 p-4">
            <button
              onClick={() => { resetFilters(); setDrawerOpen(false); }}
              className="flex-1 border border-linen text-[10px] tracking-luxury uppercase text-pewter py-3 hover:border-ebony hover:text-ebony transition-all"
            >
              {t('products.clearFilter')}
            </button>
            <button
              onClick={() => setDrawerOpen(false)}
              className="flex-1 bg-ebony text-white text-[10px] tracking-luxury uppercase py-3 hover:bg-[#2A2622] transition-colors"
            >
              {t('products.viewProducts', { count: total })}
            </button>
          </div>
        }
      >
        <div className="p-4">
          <FilterPanel filters={filters} setFilter={setFilter} onReset={resetFilters} filterOptions={filterOptions} />
        </div>
      </Drawer>
    </div>
  );
}
