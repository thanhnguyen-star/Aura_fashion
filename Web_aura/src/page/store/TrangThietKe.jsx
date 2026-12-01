import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, RefreshCw, ShoppingBag, Sparkles } from 'lucide-react';
import { API_BASE, resolveImageUrl } from '../../utils/api.js';
import TuyChonIn from '../../components/TuyChonIn/TuyChonIn.jsx';
import '../css/trangThietKe.css';

const FALLBACK_PRODUCT_IMAGE = '/img/nam/den/thun_den_truoc.png';

function formatCurrency(val) {
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(val || 0);
}

export default function TrangThietKe({
  designContext,
  onBackToProduct,
  onBackToStore,
  onAddToCart,
  onBuyNow,
}) {
  const productId = designContext?.productId || 1;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [product, setProduct] = useState(null);
  const [selectedColor, setSelectedColor] = useState(null);
  const [selectedSize, setSelectedSize] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [printConfig, setPrintConfig] = useState(null);

  useEffect(() => {
    let active = true;
    async function loadDesignProduct() {
      try {
        setLoading(true);
        setError('');
        const res = await fetch(`${API_BASE}/api/store/products/${productId}`);
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.success) {
          throw new Error(data.message || 'Không thể tải sản phẩm để thiết kế');
        }
        if (!active) return;

        const prod = data.data;
        setProduct(prod);

        const variants = Array.isArray(prod.variants) ? prod.variants : [];
        const colorList = [];
        const seenColor = new Set();
        variants.forEach((v) => {
          if (!seenColor.has(v.MaMauSac)) {
            seenColor.add(v.MaMauSac);
            colorList.push({ id: v.MaMauSac, name: v.TenMau, hex: v.MaHex });
          }
        });

        const matchedColor =
          colorList.find(
            (c) =>
              (designContext?.colorId && Number(c.id) === Number(designContext.colorId)) ||
              (designContext?.colorHex &&
                c.hex?.toLowerCase() === designContext.colorHex.toLowerCase())
          ) || colorList[0] || null;
        setSelectedColor(matchedColor);

        const sizeList = [];
        const seenSize = new Set();
        variants.forEach((v) => {
          if (!seenSize.has(v.MaKichThuoc)) {
            seenSize.add(v.MaKichThuoc);
            sizeList.push({ id: v.MaKichThuoc, name: v.TenKichThuoc, order: v.ThuTuSize || 1 });
          }
        });
        sizeList.sort((a, b) => a.order - b.order);

        const matchedSize =
          sizeList.find(
            (s) =>
              designContext?.size &&
              s.name?.toLowerCase() === String(designContext.size).toLowerCase()
          ) || sizeList[0] || null;
        setSelectedSize(matchedSize);
        setQuantity(1);

        const templates = Array.isArray(prod.printTemplates) ? prod.printTemplates : [];
        const bigs = templates.filter((t) => t.LoaiMau === 'MAU_LON' || t.LoaiMau === 'A3');
        const logos = templates.filter((t) => t.LoaiMau === 'LOGO');

        setPrintConfig({
          hasBigPrint: bigs.length > 0,
          bigTemplate: bigs[0] || null,
          hasLogo: false,
          logoLocation: 'KHONG_IN',
          logoTemplate: logos[0] || null,
        });
      } catch (err) {
        if (active) setError(err.message || 'Lỗi tải dữ liệu thiết kế');
      } finally {
        if (active) setLoading(false);
      }
    }

    loadDesignProduct();
    return () => {
      active = false;
    };
  }, [productId, designContext]);

  const colors = useMemo(() => {
    if (!product?.variants) return [];
    const map = new Map();
    product.variants.forEach((v) => {
      if (!map.has(v.MaMauSac)) {
        map.set(v.MaMauSac, { id: v.MaMauSac, name: v.TenMau, hex: v.MaHex });
      }
    });
    return Array.from(map.values());
  }, [product]);

  const sizes = useMemo(() => {
    if (!product?.variants) return [];
    const map = new Map();
    product.variants.forEach((v) => {
      if (!map.has(v.MaKichThuoc)) {
        map.set(v.MaKichThuoc, { id: v.MaKichThuoc, name: v.TenKichThuoc, order: v.ThuTuSize || 1 });
      }
    });
    return Array.from(map.values()).sort((a, b) => a.order - b.order);
  }, [product]);

  const activeVariant = useMemo(() => {
    if (!product?.variants || !selectedColor || !selectedSize) return null;
    return product.variants.find(
      (v) => v.MaMauSac === selectedColor.id && v.MaKichThuoc === selectedSize.id
    );
  }, [product, selectedColor, selectedSize]);

  const stockCount = activeVariant ? Number(activeVariant.SoLuongTon) : 0;
  const isOutOfStock = !activeVariant || stockCount <= 0;

  const frontImageUrl = useMemo(() => {
    const imgs = Array.isArray(product?.images) ? product.images : [];
    const forColor = selectedColor
      ? imgs.filter((img) => Number(img.MaMauSac) === Number(selectedColor.id))
      : [];
    const picked = forColor[0] || imgs[0];
    return picked?.DuongDan ? resolveImageUrl(picked.DuongDan) : FALLBACK_PRODUCT_IMAGE;
  }, [product, selectedColor]);

  const buildCartItem = () => {
    if (!product || !activeVariant || isOutOfStock) return null;

    const locations = Array.isArray(product.printLocations) ? product.printLocations : [];
    const bigLoc = locations.find((l) => l.LoaiMau === 'MAU_LON' || l.MaViTri === 'MAU_LON');
    const chestLoc = locations.find((l) => l.MaViTri === 'NGUC_TRAI');
    const sleeveLoc = locations.find((l) => l.MaViTri === 'TAY_AO');

    const selectedPrints = [];
    const labelParts = [];
    const locLabels = [];

    if (printConfig?.hasBigPrint && printConfig?.bigTemplate) {
      const tplId = Number(printConfig.bigTemplate.MaMauIn);
      const locId = Number(bigLoc?.MaViTriIn || 1);
      if (Number.isInteger(tplId) && tplId > 0) {
        selectedPrints.push({ printTemplateId: tplId, printLocationId: locId });
      }
      labelParts.push(printConfig.bigTemplate.TenMauIn);
      locLabels.push(bigLoc?.TenViTri || 'Thân trước');
    }

    if (
      printConfig?.hasLogo &&
      printConfig?.logoLocation !== 'KHONG_IN' &&
      printConfig?.logoTemplate
    ) {
      const tplId = Number(printConfig.logoTemplate.MaMauIn);
      const isChest = printConfig.logoLocation === 'NGUC';
      const locObj = isChest ? chestLoc : sleeveLoc;
      const locId = Number(locObj?.MaViTriIn || (isChest ? 2 : 3));
      if (Number.isInteger(tplId) && tplId > 0) {
        selectedPrints.push({ printTemplateId: tplId, printLocationId: locId });
      }
      labelParts.push(printConfig.logoTemplate.TenMauIn);
      locLabels.push(isChest ? 'Ngực trái' : 'Tay áo');
    }

    const hasPrint = selectedPrints.length > 0;
    const primaryPrint = selectedPrints[0] || null;
    const printKey = hasPrint
      ? selectedPrints.map((p) => `${p.printTemplateId}-${p.printLocationId}`).join('_')
      : 'plain';

    return {
      id: `${product.MaSanPham}-${activeVariant.MaBienThe}-${printKey}`,
      productId: product.MaSanPham,
      variantId: activeVariant.MaBienThe,
      name: product.TenSanPham,
      sku: activeVariant.SKU,
      size: selectedSize?.name || null,
      color: selectedColor?.name || null,
      colorHex: selectedColor?.hex || null,
      price: product.GiaBan,
      quantity,
      hasPrint,
      printTemplate: labelParts.join(' + ') || null,
      printLocation: locLabels.join(' & ') || null,
      printTemplateId: primaryPrint?.printTemplateId || null,
      printLocationId: primaryPrint?.printLocationId || null,
      prints: selectedPrints,
      productImage: frontImageUrl,
    };
  };

  const handleAdd = () => {
    const item = buildCartItem();
    if (!item) return;
    onAddToCart?.(item);
  };

  const handleBuy = () => {
    const item = buildCartItem();
    if (!item) return;
    onAddToCart?.(item);
    onBuyNow?.();
  };

  if (loading) {
    return (
      <div className="ttk-shell" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ textAlign: 'center', color: '#71717a' }}>
          <RefreshCw className="spin" size={26} style={{ margin: '0 auto 10px', display: 'block' }} />
          Đang tải phòng thiết kế AURA Studio...
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="ttk-shell">
        <div className="ttk-container" style={{ textAlign: 'center', padding: '48px 20px' }}>
          <p style={{ color: '#ef4444', marginBottom: '16px' }}>{error || 'Không tìm thấy sản phẩm'}</p>
          <button type="button" className="ttk-back-btn" onClick={onBackToStore}>
            <ArrowLeft size={15} />
            <span>Quay lại cửa hàng</span>
          </button>
        </div>
      </div>
    );
  }

  if (!product.HoTroIn) {
    return (
      <div className="ttk-shell">
        <div className="ttk-container" style={{ textAlign: 'center', padding: '48px 20px' }}>
          <h2 style={{ marginBottom: '8px' }}>{product.TenSanPham}</h2>
          <p style={{ color: '#71717a', marginBottom: '20px' }}>
            Sản phẩm này hiện không hỗ trợ in ấn tùy chỉnh.
          </p>
          <button
            type="button"
            className="ttk-back-btn"
            onClick={() => onBackToProduct?.(product.MaSanPham, selectedColor?.hex || null)}
          >
            <ArrowLeft size={15} />
            <span>Quay lại trang sản phẩm</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="ttk-shell">
      <div className="ttk-container">
        <div className="ttk-topbar">
          <button
            type="button"
            className="ttk-back-btn"
            onClick={() => onBackToProduct?.(product.MaSanPham, selectedColor?.hex || null)}
          >
            <ArrowLeft size={15} />
            <span>Quay lại trang sản phẩm</span>
          </button>
          <span className="ttk-eyebrow">AURA CUSTOM STUDIO · DTG &amp; LOGO</span>
        </div>

        <div className="ttk-grid">
          <div className="ttk-preview-col">
            <TuyChonIn
              mode="preview-only"
              colorHex={selectedColor?.hex || '#000000'}
              printTemplates={product.printTemplates || []}
              printLocations={product.printLocations || []}
              printConfig={printConfig}
            />
          </div>

          <div className="ttk-config-col">
            <div className="ttk-product-head">
              <h1 className="ttk-title">{product.TenSanPham}</h1>
              <div className="ttk-price-row">
                <span className="ttk-price">{formatCurrency(product.GiaBan)}</span>
                <span className="ttk-sku">SKU: {activeVariant?.SKU || product.MaHienThi}</span>
              </div>
            </div>

            <div className="ttk-variant-box">
              <div>
                <span className="ttk-opt-label">Màu sắc: {selectedColor?.name || ''}</span>
                <div className="ttk-colors">
                  {colors.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      className={`ttk-color-chip ${selectedColor?.id === c.id ? 'active' : ''}`}
                      onClick={() => {
                        setSelectedColor(c);
                        setQuantity(1);
                      }}
                    >
                      <span className="ttk-color-dot" style={{ backgroundColor: c.hex }} />
                      <span>{c.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="ttk-opt-label">Kích cỡ: {selectedSize?.name || ''}</span>
                <div className="ttk-sizes">
                  {sizes.map((s) => {
                    const variant = product.variants?.find(
                      (v) => v.MaMauSac === selectedColor?.id && v.MaKichThuoc === s.id
                    );
                    const disabled = !variant || Number(variant.SoLuongTon) <= 0;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        disabled={disabled}
                        className={`ttk-size-btn ${selectedSize?.id === s.id ? 'active' : ''}`}
                        onClick={() => {
                          setSelectedSize(s);
                          setQuantity(1);
                        }}
                      >
                        {s.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="ttk-qty-row">
                <div className="ttk-qty-ctrl">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    disabled={quantity <= 1}
                  >
                    -
                  </button>
                  <span>{quantity}</span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(Math.max(1, stockCount), q + 1))}
                    disabled={isOutOfStock || quantity >= stockCount}
                  >
                    +
                  </button>
                </div>
                <span className="ttk-stock-note">
                  {isOutOfStock ? 'Phiên bản này hiện hết hàng' : `Còn ${stockCount} sản phẩm sẵn sàng in`}
                </span>
              </div>
            </div>

            <TuyChonIn
              mode="selector"
              colorHex={selectedColor?.hex || '#000000'}
              printTemplates={product.printTemplates || []}
              printLocations={product.printLocations || []}
              printConfig={printConfig}
              onPrintChange={setPrintConfig}
            />

            <div className="ttk-actions">
              <button
                type="button"
                className="ttk-btn-primary"
                disabled={isOutOfStock}
                onClick={handleAdd}
              >
                <ShoppingBag size={16} />
                <span>Thêm vào giỏ</span>
              </button>
              <button
                type="button"
                className="ttk-btn-secondary"
                disabled={isOutOfStock}
                onClick={handleBuy}
              >
                <Sparkles size={16} />
                <span>Đặt hàng ngay</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
