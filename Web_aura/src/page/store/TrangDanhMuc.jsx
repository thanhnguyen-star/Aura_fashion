import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Gem,
  Heart,
  Layers,
  LayoutGrid,
  List,
  RotateCcw,
  Shirt,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
} from 'lucide-react';
import { API_BASE, resolveImageUrl } from '../../utils/api.js';
import '../css/trangDanhMuc.css';

const EMPTY_ARRAY = [];
const DANH_SACH_SIZE = ['S', 'M', 'L', 'XL', 'XXL'];
const DANH_SACH_MAU = [
  { hex: '#000000', aliases: ['#000000', '#111111'], ten: 'Đen' },
  { hex: '#FFFFFF', aliases: ['#FFFFFF', '#F5F5F4'], ten: 'Trắng' },
  { hex: '#E4D8C9', aliases: ['#E4D8C9', '#D6CCC2'], ten: 'Be' },
];

function getValidColorHexSet(colorHex) {
  if (!colorHex) return null;
  const colorMeta = DANH_SACH_MAU.find(
    (c) => c.hex.toUpperCase() === String(colorHex).toUpperCase(),
  );
  return new Set((colorMeta?.aliases || [colorHex]).map((h) => h.toUpperCase()));
}

function resolveCardImage(sp, appliedColor) {
  if (appliedColor && Array.isArray(sp.colorImages) && sp.colorImages.length > 0) {
    const validHexes = getValidColorHexSet(appliedColor);
    const matched = sp.colorImages.find(
      (ci) => ci.anh && validHexes?.has(String(ci.maHex || '').toUpperCase()),
    );
    if (matched?.anh) {
      return resolveImageUrl(matched.anh) || '/img/nam/den/thun_den_truoc.png';
    }
  }
  return resolveImageUrl(sp.AnhDaiDien) || '/img/nam/den/thun_den_truoc.png';
}

function pickVariantForCart(sp, appliedColor, appliedSize) {
  const variants = Array.isArray(sp.variants) ? sp.variants : [];
  if (variants.length === 0) return null;

  let pool = variants;
  if (appliedColor) {
    const validHexes = getValidColorHexSet(appliedColor);
    const colorMatched = variants.filter((v) =>
      validHexes?.has(String(v.MaHex || '').toUpperCase()),
    );
    if (colorMatched.length > 0) pool = colorMatched;
  }

  if (appliedSize) {
    const exactInStock = pool.find(
      (v) => v.TenKichThuoc === appliedSize && Number(v.SoLuongTon) > 0,
    );
    if (exactInStock) return exactInStock;
    const exactAny = pool.find((v) => v.TenKichThuoc === appliedSize);
    if (exactAny) return exactAny;
  }

  return pool.find((v) => Number(v.SoLuongTon) > 0) || pool[0] || null;
}

const BANNER_BY_ROOT = {
  nam: '/img/nam/den/thun_den_truoc.png',
  nu: '/img/nu/be/polo_be_truoc.png',
  'phu-kien': '/img/phu-kien/phukien_tui.png',
};

const PRICE_RANGES_DEFAULT = [
  { id: 'all', label: 'Tất cả mức giá', min: 0, max: Infinity },
  { id: 'under-500', label: 'Dưới 500.000đ', min: 0, max: 499999 },
  { id: '500-1000', label: '500.000đ – 1.000.000đ', min: 500000, max: 1000000 },
  { id: 'over-1000', label: 'Trên 1.000.000đ', min: 1000001, max: Infinity },
];

const PRICE_RANGES_ACCESSORIES = [
  { id: 'all', label: 'Tất cả mức giá', min: 0, max: Infinity },
  { id: 'under-300', label: 'Dưới 300.000đ', min: 0, max: 299999 },
  { id: '300-600', label: '300.000đ – 600.000đ', min: 300000, max: 600000 },
  { id: 'over-600', label: 'Trên 600.000đ', min: 600001, max: Infinity },
];

function dinhDangTien(gia) {
  return `${Number(gia || 0).toLocaleString('vi-VN')}đ`;
}

function inferIcon(slug = '', name = '') {
  const txt = `${slug} ${name}`.toLowerCase();
  if (txt.includes('hoodie')) return 'layers';
  if (txt.includes('túi')) return 'bag';
  if (txt.includes('mũ') || txt.includes('nón')) return 'sparkles';
  if (txt.includes('kính') || txt.includes('trang sức')) return 'gem';
  if (txt.includes('thun') || txt.includes('khoác') || txt.includes('áo')) return 'shirt';
  return 'grid';
}

function IconDanhMucCon({ icon }) {
  switch (icon) {
    case 'shirt':
      return <Shirt size={15} strokeWidth={1.7} />;
    case 'bag':
      return <ShoppingBag size={15} strokeWidth={1.7} />;
    case 'gem':
      return <Gem size={15} strokeWidth={1.7} />;
    case 'layers':
      return <Layers size={15} strokeWidth={1.7} />;
    case 'sparkles':
      return <Sparkles size={15} strokeWidth={1.7} />;
    default:
      return <LayoutGrid size={15} strokeWidth={1.7} />;
  }
}

function resolveCatalogContext(tree, categorySlug) {
  if (!categorySlug || categorySlug === 'all') {
    return { rootNode: null, targetNode: null, childSlugFromRoute: null };
  }

  for (const root of tree) {
    if (root.Slug === categorySlug) {
      return { rootNode: root, targetNode: root, childSlugFromRoute: null };
    }
    for (const child of root.children || []) {
      if (child.Slug === categorySlug) {
        return {
          rootNode: root,
          targetNode: child,
          childSlugFromRoute: child.Slug,
        };
      }
    }
  }

  return { rootNode: null, targetNode: null, childSlugFromRoute: null };
}

export default function TrangDanhMuc({
  categorySlug = 'all',
  initialSub = 'all',
  initialSort = 'popular',
  categoryTree: propTree = EMPTY_ARRAY,
  refreshKey = 0,
  onChangeCategory,
  onBackToStore,
  onSelectProduct,
  themVaoGio,
}) {
  const [localTree, setLocalTree] = useState(propTree);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  const [selectedSub, setSelectedSub] = useState(initialSub);
  const [draftSize, setDraftSize] = useState('');
  const [draftColor, setDraftColor] = useState('');
  const [draftPrice, setDraftPrice] = useState('all');

  const [appliedSize, setAppliedSize] = useState('');
  const [appliedColor, setAppliedColor] = useState('');
  const [appliedPrice, setAppliedPrice] = useState('all');

  const [sortBy, setSortBy] = useState(initialSort);
  const [viewMode, setViewMode] = useState('grid');
  const [favorites, setFavorites] = useState(() => new Set());
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, limit: 12, total: 0, totalPages: 1 });

  const tree = useMemo(
    () => (propTree.length > 0 ? propTree : localTree),
    [propTree, localTree],
  );

  // Tải cây danh mục nếu chưa truyền từ App
  useEffect(() => {
    if (propTree.length > 0) return;
    let isMounted = true;
    fetch(`${API_BASE}/api/store/categories`)
      .then((res) => res.json().then((json) => ({ ok: res.ok, json })))
      .then(({ ok, json }) => {
        if (isMounted && ok && json.success) {
          setLocalTree(json.tree || []);
        }
      })
      .catch((err) => console.error('Lỗi tải cây danh mục:', err));

    return () => {
      isMounted = false;
    };
  }, [refreshKey, propTree.length]);

  // Xác định danh mục gốc / con đang xem từ DB tree (hỗ trợ cả link trực tiếp vào slug con)
  const resolvedContext = resolveCatalogContext(tree, categorySlug);

  const activeRoot = resolvedContext.rootNode;
  const effectiveSub =
    selectedSub !== 'all'
      ? selectedSub
      : resolvedContext.childSlugFromRoute || 'all';

  const activeSubNode = useMemo(() => {
    if (!effectiveSub || effectiveSub === 'all') return null;
    for (const root of tree) {
      if (root.Slug === effectiveSub) return root;
      for (const child of root.children || []) {
        if (child.Slug === effectiveSub) return child;
      }
    }
    return null;
  }, [tree, effectiveSub]);

  const isAccessoryCategory = activeRoot?.Slug === 'phu-kien';
  const showSizes = !isAccessoryCategory;
  const priceOptions = isAccessoryCategory
    ? PRICE_RANGES_ACCESSORIES
    : PRICE_RANGES_DEFAULT;

  const activeCategoryQuerySlug = useMemo(() => {
    if (activeSubNode?.Slug) return activeSubNode.Slug;
    if (effectiveSub && effectiveSub !== 'all') return effectiveSub;
    if (activeRoot?.Slug) return activeRoot.Slug;
    if (categorySlug && categorySlug !== 'all') return categorySlug;
    return '';
  }, [activeSubNode, effectiveSub, activeRoot, categorySlug]);

  // Tải danh sách sản phẩm phân trang từ server theo bộ lọc hiện tại
  useEffect(() => {
    let isMounted = true;
    const priceRule =
      priceOptions.find((m) => m.id === appliedPrice) || priceOptions[0];

    const query = new URLSearchParams({
      page: String(page),
      limit: '12',
      sort: sortBy,
    });
    if (activeCategoryQuerySlug) query.set('categorySlug', activeCategoryQuerySlug);
    if (showSizes && appliedSize) query.set('size', appliedSize);
    if (appliedColor) {
      const hexList = Array.from(getValidColorHexSet(appliedColor) || []);
      if (hexList.length > 0) query.set('color', hexList.join(','));
    }
    if (priceRule && Number.isFinite(priceRule.min) && priceRule.min > 0) {
      query.set('minPrice', String(priceRule.min));
    }
    if (priceRule && Number.isFinite(priceRule.max)) {
      query.set('maxPrice', String(priceRule.max));
    }

    const loadProducts = async () => {
      try {
        setLoading(true);
        const prodRes = await fetch(`${API_BASE}/api/store/products?${query}`);
        const prodJson = await prodRes.json().catch(() => ({}));
        if (isMounted && prodRes.ok && prodJson.success) {
          setProducts(prodJson.data || []);
          setPagination(
            prodJson.pagination || {
              page,
              limit: 12,
              total: (prodJson.data || []).length,
              totalPages: 1,
            },
          );
        }
      } catch (err) {
        console.error('Lỗi tải dữ liệu trang danh mục:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadProducts();
    return () => {
      isMounted = false;
    };
  }, [
    refreshKey,
    page,
    sortBy,
    activeCategoryQuerySlug,
    showSizes,
    appliedSize,
    appliedColor,
    appliedPrice,
    priceOptions,
  ]);

  const rootTabs = useMemo(
    () => [
      { slug: 'all', label: 'Tất cả' },
      ...tree.map((r) => ({ slug: r.Slug, label: r.TenDanhMuc })),
    ],
    [tree],
  );

  const sidebarItems = useMemo(() => {
    if (activeRoot) {
      const children = activeRoot.children || [];
      return [
        {
          id: 'all',
          ten:
            children.length > 0
              ? 'Tất cả sản phẩm'
              : `Tất cả ${activeRoot.TenDanhMuc.toLowerCase()}`,
          icon: 'grid',
          isChild: false,
        },
        ...children.map((c) => ({
          id: c.Slug,
          ten: c.TenDanhMuc,
          icon: inferIcon(c.Slug, c.TenDanhMuc),
          isChild: false,
        })),
      ];
    }

    // Ở trang "Tất cả sản phẩm": hiện toàn bộ cây danh mục đang hiển thị từ DB
    const items = [{ id: 'all', ten: 'Tất cả sản phẩm', icon: 'grid', isChild: false }];
    for (const root of tree) {
      items.push({
        id: root.Slug,
        ten: root.TenDanhMuc,
        icon: inferIcon(root.Slug, root.TenDanhMuc),
        isChild: false,
      });
      for (const child of root.children || []) {
        items.push({
          id: child.Slug,
          ten: child.TenDanhMuc,
          icon: inferIcon(child.Slug, child.TenDanhMuc),
          isChild: true,
        });
      }
    }
    return items;
  }, [activeRoot, tree]);

  const resetFilters = () => {
    setSelectedSub('all');
    setDraftSize('');
    setDraftColor('');
    setDraftPrice('all');
    setAppliedSize('');
    setAppliedColor('');
    setAppliedPrice('all');
    setPage(1);
    if (resolvedContext.childSlugFromRoute && activeRoot) {
      onChangeCategory?.(activeRoot.Slug);
    }
  };

  const handleSwitchCategory = (slug) => {
    setSelectedSub('all');
    setDraftSize('');
    setDraftColor('');
    setDraftPrice('all');
    setAppliedSize('');
    setAppliedColor('');
    setAppliedPrice('all');
    setPage(1);
    onChangeCategory?.(slug);
  };

  const handleSelectSidebarItem = (itemId) => {
    setPage(1);
    if (itemId === 'all' && resolvedContext.childSlugFromRoute && activeRoot) {
      setSelectedSub('all');
      onChangeCategory?.(activeRoot.Slug);
      return;
    }
    setSelectedSub(itemId);
  };

  const handleApplyFilter = () => {
    setAppliedSize(draftSize);
    setAppliedColor(draftColor);
    setAppliedPrice(draftPrice);
    setPage(1);
  };

  const toggleFavorite = (e, id) => {
    e.stopPropagation();
    setFavorites((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const danhSachLoc = products;

  const hasActiveFilter =
    effectiveSub !== 'all' ||
    Boolean(appliedSize) ||
    Boolean(appliedColor) ||
    appliedPrice !== 'all';

  const displayCategory = activeSubNode || activeRoot;
  const bannerTitle = displayCategory
    ? displayCategory.TenDanhMuc.toUpperCase()
    : 'TẤT CẢ SẢN PHẨM';
  const bannerDesc =
    displayCategory?.MoTa ||
    'Toàn bộ thiết kế tối giản Nam, Nữ và Phụ kiện từ AURA Studio';
  const bannerImg =
    (activeRoot && BANNER_BY_ROOT[activeRoot.Slug]) || '/img/nam/den/thun_den_truoc.png';

  return (
    <div className="tdm-page">
      {/* 1. HERO BANNER */}
      <section className="tdm-banner">
        <div className="khung-noi-dung tdm-banner-inner">
          <div className="tdm-banner-content">
            <div className="tdm-breadcrumb">
              <button
                type="button"
                className="tdm-bc-btn"
                onClick={onBackToStore}
              >
                AURA
              </button>
              <span>&gt;</span>
              {activeRoot && activeSubNode && activeSubNode.MaDanhMuc !== activeRoot.MaDanhMuc ? (
                <>
                  <button
                    type="button"
                    className="tdm-bc-btn"
                    onClick={() => handleSwitchCategory(activeRoot.Slug)}
                  >
                    {activeRoot.TenDanhMuc}
                  </button>
                  <span>&gt;</span>
                  <span className="tdm-bc-active">{activeSubNode.TenDanhMuc}</span>
                </>
              ) : (
                <span className="tdm-bc-active">
                  {displayCategory ? displayCategory.TenDanhMuc : 'Tất cả sản phẩm'}
                </span>
              )}
            </div>

            <h1 className="tdm-banner-title">{bannerTitle}</h1>
            <p className="tdm-banner-desc">{bannerDesc}</p>

            <div className="tdm-banner-actions">
              <a href="#tdm-catalog" className="tdm-cta-btn">
                KHÁM PHÁ NGAY <ArrowRight size={15} />
              </a>

              <div className="tdm-cat-switcher" role="tablist" aria-label="Chuyển danh mục">
                {rootTabs.map((tab) => (
                  <button
                    key={tab.slug}
                    type="button"
                    role="tab"
                    aria-selected={(activeRoot?.Slug || 'all') === tab.slug}
                    className={`tdm-cat-tab ${(activeRoot?.Slug || 'all') === tab.slug ? 'active' : ''}`}
                    onClick={() => handleSwitchCategory(tab.slug)}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="tdm-banner-visual">
            <img src={bannerImg} alt={bannerTitle} />
            <div className="tdm-watermark">
              <strong>AURA</strong>
              <span>WEAR YOUR STYLE</span>
            </div>
          </div>
        </div>
      </section>

      {/* 2. NỘI DUNG CHÍNH: SIDEBAR TRÁI + LƯỚI SẢN PHẨM PHẢI */}
      <section className="khung-noi-dung tdm-body" id="tdm-catalog">
        {/* SIDEBAR */}
        <aside className="tdm-sidebar">
          <div className="tdm-filter-block">
            <h2 className="tdm-sidebar-heading">DANH MỤC</h2>
            <div className="tdm-main-cat-pills">
              {rootTabs.map((tab) => (
                <button
                  key={tab.slug}
                  type="button"
                  className={`tdm-main-cat-pill ${(activeRoot?.Slug || 'all') === tab.slug ? 'active' : ''}`}
                  onClick={() => handleSwitchCategory(tab.slug)}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <ul className="tdm-subcat-list">
              {sidebarItems.map((sub) => (
                <li key={sub.id}>
                  <button
                    type="button"
                    className={`tdm-subcat-btn ${sub.isChild ? 'is-child' : ''} ${effectiveSub === sub.id ? 'active' : ''}`}
                    onClick={() => handleSelectSidebarItem(sub.id)}
                  >
                    <IconDanhMucCon icon={sub.icon} />
                    <span>{sub.ten}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="tdm-divider" />

          {/* Lọc theo */}
          <div className="tdm-filter-block">
            <div className="tdm-filter-header">
              <h2 className="tdm-sidebar-heading">LỌC THEO</h2>
              {hasActiveFilter && (
                <button
                  type="button"
                  className="tdm-reset-btn"
                  onClick={resetFilters}
                  title="Đặt lại bộ lọc"
                >
                  <RotateCcw size={12} />
                  Đặt lại
                </button>
              )}
            </div>

            {showSizes && (
              <div className="tdm-filter-group">
                <span className="tdm-filter-label">Kích cỡ</span>
                <div className="tdm-size-row">
                  {DANH_SACH_SIZE.map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      className={`tdm-size-pill ${draftSize === sz ? 'active' : ''}`}
                      onClick={() => setDraftSize((prev) => (prev === sz ? '' : sz))}
                    >
                      {sz}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="tdm-filter-group">
              <span className="tdm-filter-label">Màu sắc</span>
              <div className="tdm-color-row">
                {DANH_SACH_MAU.map((c) => (
                  <button
                    key={c.hex}
                    type="button"
                    title={c.ten}
                    aria-label={c.ten}
                    className={`tdm-color-dot ${draftColor === c.hex ? 'active' : ''}`}
                    style={{ backgroundColor: c.hex }}
                    onClick={() => {
                      const nextColor = draftColor === c.hex ? '' : c.hex;
                      setDraftColor(nextColor);
                      setAppliedColor(nextColor);
                    }}
                  />
                ))}
              </div>
            </div>

            <div className="tdm-filter-group">
              <span className="tdm-filter-label">Giá tiền</span>
              <div className="tdm-price-list">
                {priceOptions.map((m) => (
                  <label key={m.id} className="tdm-price-option">
                    <input
                      type="radio"
                      name={`price-${activeRoot?.Slug || 'all'}`}
                      checked={draftPrice === m.id}
                      onChange={() => setDraftPrice(m.id)}
                    />
                    <span>{m.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <button
              type="button"
              className="tdm-apply-btn"
              onClick={handleApplyFilter}
            >
              Áp dụng
            </button>
          </div>
        </aside>

        {/* LƯỚI SẢN PHẨM */}
        <div className="tdm-main">
          <div className="tdm-toolbar">
            <p className="tdm-count">
              {(() => {
                const total = pagination.total || danhSachLoc.length;
                const start = danhSachLoc.length > 0 ? (pagination.page - 1) * pagination.limit + 1 : 0;
                const end = danhSachLoc.length > 0 ? start + danhSachLoc.length - 1 : 0;
                return (
                  <>
                    Hiển thị <strong>{start} – {end}</strong> / {total} sản phẩm
                  </>
                );
              })()}
            </p>

            <div className="tdm-toolbar-right">
              <label className="tdm-sort-label">
                <span>Sắp xếp theo:</span>
                <select
                  value={sortBy}
                  onChange={(e) => {
                    setSortBy(e.target.value);
                    setPage(1);
                  }}
                  className="tdm-sort-select"
                >
                  <option value="popular">Phổ biến nhất</option>
                  <option value="newest">Mới nhất</option>
                  <option value="price-asc">Giá: Thấp đến Cao</option>
                  <option value="price-desc">Giá: Cao đến Thấp</option>
                </select>
              </label>

              <div className="tdm-view-toggle">
                <button
                  type="button"
                  className={viewMode === 'grid' ? 'active' : ''}
                  onClick={() => setViewMode('grid')}
                  aria-label="Xem dạng lưới"
                >
                  <LayoutGrid size={16} />
                </button>
                <button
                  type="button"
                  className={viewMode === 'list' ? 'active' : ''}
                  onClick={() => setViewMode('list')}
                  aria-label="Xem dạng danh sách"
                >
                  <List size={16} />
                </button>
              </div>
            </div>
          </div>

          {loading ? (
            <div className="tdm-empty">
              <p>Đang tải danh sách sản phẩm...</p>
            </div>
          ) : danhSachLoc.length === 0 ? (
            <div className="tdm-empty">
              <p>Không tìm thấy sản phẩm phù hợp với bộ lọc hiện tại.</p>
              <button type="button" onClick={resetFilters}>
                Xóa bộ lọc
              </button>
            </div>
          ) : (
            <div className={`tdm-grid ${viewMode === 'list' ? 'tdm-grid-list' : ''}`}>
              {danhSachLoc.map((sp) => {
                const isFav = favorites.has(sp.MaSanPham);
                const cardImg = resolveCardImage(sp, appliedColor);
                return (
                  <article
                    key={sp.MaSanPham}
                    className="tdm-card"
                    onClick={() => onSelectProduct?.(sp.MaSanPham, appliedColor || null)}
                  >
                    <div className="tdm-card-img-wrap">
                      <img
                        src={cardImg}
                        alt={sp.TenSanPham}
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = '/img/nam/den/thun_den_truoc.png';
                        }}
                      />

                      {sp.HoTroIn ? (
                        <span className="tdm-badge tdm-badge-new">In theo mẫu</span>
                      ) : sp.NoiBat ? (
                        <span className="tdm-badge tdm-badge-new">Nổi bật</span>
                      ) : null}

                      <button
                        type="button"
                        className={`tdm-fav-btn ${isFav ? 'active' : ''}`}
                        aria-label="Yêu thích"
                        onClick={(e) => toggleFavorite(e, sp.MaSanPham)}
                      >
                        <Heart size={15} fill={isFav ? '#ef4444' : 'none'} />
                      </button>
                    </div>

                    <div className="tdm-card-body">
                      <h3 className="tdm-card-title">{sp.TenSanPham}</h3>
                      <div className="tdm-card-prices">
                        <span className="tdm-price">{dinhDangTien(sp.GiaBan)}</span>
                      </div>

                      {(() => {
                        const chosenVariant = pickVariantForCart(sp, appliedColor, appliedSize);
                        const isOutOfStock = !chosenVariant || Number(chosenVariant.SoLuongTon) <= 0 || Boolean(sp.HetHang);
                        return (
                          <button
                            type="button"
                            className="tdm-add-cart-btn"
                            disabled={isOutOfStock}
                            onClick={(e) => {
                              e.stopPropagation();
                              if (!chosenVariant) {
                                onSelectProduct?.(sp.MaSanPham, appliedColor || null);
                                return;
                              }
                              themVaoGio({
                                id: `${sp.MaSanPham}-${chosenVariant.MaBienThe}`,
                                productId: sp.MaSanPham,
                                variantId: chosenVariant.MaBienThe,
                                sku: chosenVariant.SKU,
                                ten: sp.TenSanPham,
                                gia: sp.GiaBan,
                                anh: cardImg,
                                size: chosenVariant.TenKichThuoc || sp.sizes?.[0] || null,
                                color: chosenVariant.TenMau || null,
                                colorHex: chosenVariant.MaHex || null,
                              });
                            }}
                          >
                            <ShoppingCart size={14} />
                            <span>{isOutOfStock ? 'Hết hàng' : 'Thêm vào giỏ'}</span>
                          </button>
                        );
                      })()}
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {!loading && pagination.totalPages > 1 && (
            <div className="tdm-pagination">
              <span className="tdm-pagination-info">
                Trang <strong>{pagination.page}</strong> / {pagination.totalPages} · Tổng{' '}
                <strong>{pagination.total}</strong> sản phẩm
              </span>
              <div className="tdm-pagination-btns">
                <button
                  type="button"
                  className="tdm-page-btn"
                  disabled={pagination.page <= 1}
                  onClick={() => {
                    setPage((p) => Math.max(1, p - 1));
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                >
                  Trước
                </button>
                {Array.from({ length: pagination.totalPages }, (_, i) => i + 1).map((p) => (
                  <button
                    key={p}
                    type="button"
                    className={`tdm-page-btn ${pagination.page === p ? 'active' : ''}`}
                    onClick={() => {
                      setPage(p);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                  >
                    {p}
                  </button>
                ))}
                <button
                  type="button"
                  className="tdm-page-btn"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => {
                    setPage((p) => Math.min(pagination.totalPages, p + 1));
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                >
                  Sau
                </button>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
