import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { InputNumber, Rate, Spin, Form, Input, Avatar } from 'antd';
import { HeartOutlined, HeartFilled, UserOutlined, ArrowRightOutlined, MinusOutlined, PlusOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import api, { formatPrice } from '../../services/api';
import { useCartStore } from '../../store/cart.store';
import { useAuthStore } from '../../store/auth.store';
import { useWishlistStore } from '../../store/wishlist.store';
import toast from 'react-hot-toast';
import dayjs from 'dayjs';

export default function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { t } = useTranslation();
  const [qty, setQty] = useState(1);
  const [mainImg, setMainImg] = useState(0);
  const [reviewForm] = Form.useForm();
  const [activeTab, setActiveTab] = useState<'desc' | 'reviews'>('desc');
  const addItem = useCartStore((s) => s.addItem);
  const { user } = useAuthStore();
  const { toggle: toggleWishlist, isLiked } = useWishlistStore();
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['product', slug],
    queryFn: () => api.get(`/products/${slug}`).then((r) => r.data),
    enabled: !!slug,
  });

  const { data: reviewsData } = useQuery({
    queryKey: ['reviews', data?._id],
    queryFn: () => api.get(`/reviews/product/${data._id}?limit=20`).then((r) => r.data),
    enabled: !!data?._id,
  });

  const submitReviewMutation = useMutation({
    mutationFn: (values: any) => api.post('/reviews', { ...values, productId: data._id }),
    onSuccess: () => {
      toast.success(t('productDetail.reviewSent'));
      reviewForm.resetFields();
      qc.invalidateQueries({ queryKey: ['reviews', data?._id] });
    },
    onError: (e: any) => toast.error(e.response?.data?.message || t('productDetail.reviewError')),
  });

  const product = data;

  const handleAddToCart = () => {
    if (!product) return;
    addItem({
      productId: product._id,
      productName: product.name,
      sku: product.sku,
      price: product.pricing?.retailPrice,
      quantity: qty,
      image: product.images?.[0],
    });
    toast.success(t('productDetail.addedQty', { qty }));
  };

  const handleToggleWishlist = async () => {
    if (!user) { toast.error(t('productDetail.loginForWishlist')); return; }
    if (!product) return;
    const wasLiked = isLiked(product._id);
    await toggleWishlist(product._id);
    toast.success(wasLiked ? t('productDetail.removedWishlist') : t('productDetail.addedWishlist'));
  };

  if (isLoading) return (
    <div className="flex justify-center items-center min-h-[60vh]"><Spin /></div>
  );

  if (!product) return (
    <div className="text-center py-32 text-pewter font-editorial text-xl">{t('productDetail.notFound')}</div>
  );

  const images = product.images?.length > 0
    ? product.images
    : [`https://picsum.photos/seed/${product._id}/800/1000`];

  const inStock = product.inventory?.availableStock > 0;
  const isWished = isLiked(product._id);

  const genderLabel: Record<string, string> = { male: 'Pour Homme', female: 'Pour Femme', unisex: 'Unisex' };

  return (
    <div className="bg-parchment">
      {/* Breadcrumb */}
      <div className="max-w-7xl mx-auto px-6 pt-6 pb-0">
        <nav className="flex items-center gap-2 text-[10px] tracking-wider uppercase text-smoke">
          <Link to="/" className="hover:text-pewter transition-colors">{t('productDetail.homeLink')}</Link>
          <span>/</span>
          <Link to="/san-pham" className="hover:text-pewter transition-colors">Collection</Link>
          <span>/</span>
          <span className="text-pewter">{product.brand}</span>
        </nav>
      </div>

      {/* Product layout */}
      <div className="max-w-7xl mx-auto px-6 py-10">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-16 lg:gap-24">

          {/* ── Images ────────────────────────────────────────── */}
          <div className="flex gap-3">
            {/* Thumbnails */}
            {images.length > 1 && (
              <div className="flex flex-col gap-2 w-16 flex-shrink-0">
                {images.map((img: string, i: number) => (
                  <button
                    key={i}
                    onClick={() => setMainImg(i)}
                    className={`aspect-square overflow-hidden border-[1.5px] transition-colors ${mainImg === i ? 'border-ebony' : 'border-transparent hover:border-linen'}`}
                  >
                    <img src={img} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
            {/* Main image */}
            <div className="flex-1 aspect-[4/5] overflow-hidden bg-champagne">
              <img
                src={images[mainImg]}
                alt={product.name}
                className="w-full h-full object-cover"
                onError={(e) => { (e.target as HTMLImageElement).src = 'https://picsum.photos/800/1000'; }}
              />
            </div>
          </div>

          {/* ── Info ──────────────────────────────────────────── */}
          <div className="flex flex-col py-4">
            {/* Brand */}
            <Link to={`/san-pham?brand=${encodeURIComponent(product.brand)}`}>
              <p className="text-[10px] tracking-luxury uppercase text-pewter mb-3 hover:text-ebony transition-colors">
                {product.brand}
              </p>
            </Link>

            {/* Name */}
            <h1 className="font-editorial text-4xl text-ebony font-light leading-tight mb-4">
              {product.name}
            </h1>

            {/* Ratings */}
            {product.ratings?.count > 0 && (
              <div className="flex items-center gap-3 mb-5">
                <Rate disabled value={product.ratings.average} allowHalf style={{ fontSize: 12, color: '#C19A42' }} />
                <span className="text-[11px] text-pewter">{t('productDetail.reviewCount', { count: product.ratings.count })}</span>
              </div>
            )}

            {/* Price */}
            <div className="text-3xl font-light text-ebony mb-6">
              {formatPrice(product.pricing?.retailPrice)}
            </div>

            {/* Divider */}
            <div className="w-full h-px bg-linen mb-6" />

            {/* Attributes pills */}
            <div className="flex flex-wrap gap-2 mb-6">
              {product.attributes?.gender && (
                <span className="text-[10px] tracking-wider uppercase border border-linen text-pewter px-3 py-1.5">
                  {genderLabel[product.attributes.gender] || product.attributes.gender}
                </span>
              )}
              {product.attributes?.concentration && (
                <span className="text-[10px] tracking-wider uppercase border border-linen text-pewter px-3 py-1.5">
                  {product.attributes.concentration}
                </span>
              )}
              {product.attributes?.scentFamily && (
                <span className="text-[10px] tracking-wider uppercase border border-linen text-pewter px-3 py-1.5">
                  {product.attributes.scentFamily}
                </span>
              )}
            </div>

            {/* Short description */}
            {product.shortDesc && (
              <p className="text-sm text-pewter leading-relaxed mb-6 font-light">{product.shortDesc}</p>
            )}

            {/* Stock status */}
            <p className={`text-[10px] tracking-wider uppercase mb-6 ${inStock ? 'text-green-700' : 'text-red-400'}`}>
              {inStock ? t('productDetail.inStock', { count: product.inventory.availableStock }) : t('productDetail.outOfStock')}
            </p>

            {/* Qty + Add to Cart */}
            <div className="flex items-center gap-3 mb-4">
              {/* Qty selector */}
              <div className="flex items-center border border-linen">
                <button
                  onClick={() => setQty(Math.max(1, qty - 1))}
                  className="px-3 py-3 text-pewter hover:text-ebony transition-colors"
                >
                  <MinusOutlined style={{ fontSize: 11 }} />
                </button>
                <span className="w-10 text-center text-sm text-ebony">{qty}</span>
                <button
                  onClick={() => setQty(Math.min(product.inventory?.availableStock || 99, qty + 1))}
                  className="px-3 py-3 text-pewter hover:text-ebony transition-colors"
                >
                  <PlusOutlined style={{ fontSize: 11 }} />
                </button>
              </div>

              {/* Add to cart */}
              <button
                onClick={handleAddToCart}
                disabled={!inStock}
                className="flex-1 bg-ebony text-white text-[11px] tracking-luxury uppercase py-4 hover:bg-[#2A2622] transition-colors disabled:bg-smoke disabled:cursor-not-allowed"
              >
                {inStock ? t('productDetail.addToCart') : t('productDetail.outOfStock')}
              </button>

              {/* Wishlist */}
              <button
                onClick={handleToggleWishlist}
                className={`border p-4 transition-all ${isWished ? 'border-red-300 text-red-400' : 'border-linen text-pewter hover:border-ebony hover:text-ebony'}`}
              >
                {isWished ? <HeartFilled style={{ fontSize: 14 }} /> : <HeartOutlined style={{ fontSize: 14 }} />}
              </button>
            </div>

            {/* Checkout link */}
            <Link to="/gio-hang" className="flex items-center justify-center gap-2 text-[10px] tracking-luxury uppercase text-pewter hover:text-ebony transition-colors py-3 border border-linen hover:border-ebony mb-8">
              {t('productDetail.viewCart')} <ArrowRightOutlined />
            </Link>

            {/* Scent Notes */}
            {product.attributes?.topNotes?.length > 0 && (
              <div className="bg-champagne p-6 space-y-3">
                <p className="text-[9px] tracking-luxury uppercase text-pewter mb-4">{t('productDetail.scentStructure')}</p>
                {[
                  { key: 'topNotes', label: t('productDetail.topNotes') },
                  { key: 'middleNotes', label: t('productDetail.heartNotes') },
                  { key: 'baseNotes', label: t('productDetail.baseNotes') },
                ].map(({ key, label }) => {
                  const notes = product.attributes[key];
                  if (!notes?.length) return null;
                  return (
                    <div key={key} className="flex gap-4">
                      <div className="text-[10px] tracking-wide text-pewter w-40 flex-shrink-0 pt-0.5">{label}</div>
                      <div className="text-[11px] text-ebony leading-relaxed">{notes.join(' · ')}</div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── Description + Reviews ─────────────────────────────── */}
      <div className="border-t border-linen mt-10">
        <div className="max-w-7xl mx-auto px-6">
          {/* Tabs */}
          <div className="flex border-b border-linen">
            {[
              { key: 'desc', label: t('productDetail.tabDesc') },
              { key: 'reviews', label: t('productDetail.tabReviews', { count: reviewsData?.total || 0 }) },
            ].map(({ key, label }) => (
              <button
                key={key}
                onClick={() => setActiveTab(key as 'desc' | 'reviews')}
                className={`px-0 mr-10 py-5 text-[10px] tracking-luxury uppercase transition-colors border-b-[1.5px] -mb-px ${
                  activeTab === key
                    ? 'text-ebony border-ebony'
                    : 'text-smoke border-transparent hover:text-pewter'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="py-10 max-w-2xl">
            {activeTab === 'desc' && (
              <p className="text-sm text-pewter leading-8 font-light whitespace-pre-line">
                {product.description || t('productDetail.noDescription')}
              </p>
            )}

            {activeTab === 'reviews' && (
              <div>
                {/* List */}
                <div className="space-y-8 mb-10">
                  {(reviewsData?.items || []).length === 0 ? (
                    <p className="text-sm text-smoke font-light py-6">{t('productDetail.noReviews')}</p>
                  ) : (
                    (reviewsData?.items || []).map((rv: any) => (
                      <div key={rv._id} className="border-b border-linen pb-8">
                        <div className="flex items-center gap-3 mb-3">
                          <Avatar size={32} icon={<UserOutlined />} style={{ backgroundColor: '#6B5744' }} />
                          <div>
                            <p className="text-xs font-medium text-ebony">{rv.userId?.profile?.fullName || t('productDetail.customer')}</p>
                            <p className="text-[10px] text-smoke">{dayjs(rv.createdAt).format('DD/MM/YYYY')}</p>
                          </div>
                          <Rate disabled value={rv.rating} style={{ fontSize: 11, color: '#C19A42', marginLeft: 'auto' }} />
                        </div>
                        {rv.title && <p className="text-sm font-medium text-ebony mb-1">{rv.title}</p>}
                        <p className="text-sm text-pewter font-light leading-relaxed">{rv.content}</p>
                      </div>
                    ))
                  )}
                </div>

                {/* Write review */}
                {user ? (
                  <div>
                    <p className="text-[10px] tracking-luxury uppercase text-pewter mb-6">{t('productDetail.writeReview')}</p>
                    <Form form={reviewForm} layout="vertical" onFinish={(v) => submitReviewMutation.mutate(v)}>
                      <Form.Item name="rating" rules={[{ required: true, message: t('productDetail.selectStar') }]}>
                        <Rate style={{ color: '#C19A42' }} />
                      </Form.Item>
                      <Form.Item name="title">
                        <Input
                          placeholder={t('productDetail.reviewTitlePlaceholder')}
                          className="border-linen rounded-none text-sm"
                          style={{ borderRadius: 0 }}
                        />
                      </Form.Item>
                      <Form.Item name="content" rules={[{ required: true, message: t('productDetail.enterContent') }]}>
                        <Input.TextArea
                          rows={4}
                          placeholder={t('productDetail.reviewContentPlaceholder')}
                          className="border-linen text-sm"
                          style={{ borderRadius: 0 }}
                        />
                      </Form.Item>
                      <button
                        type="submit"
                        className="bg-ebony text-white text-[10px] tracking-luxury uppercase px-8 py-4 hover:bg-[#2A2622] transition-colors"
                      >
                        {submitReviewMutation.isPending ? t('productDetail.submitting') : t('productDetail.submitReview')}
                      </button>
                    </Form>
                  </div>
                ) : (
                  <p className="text-sm text-smoke">
                    <Link to="/dang-nhap" className="text-ebony border-b border-ebony hover:text-pewter transition-colors">{t('productDetail.loginToReview')}</Link>{' '}
                    {t('productDetail.loginToReviewSuffix')}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
