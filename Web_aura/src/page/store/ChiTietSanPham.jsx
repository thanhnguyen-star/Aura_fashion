import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  ShoppingBag,
  RefreshCw,
  Sparkles,
  Plus,
  Minus,
  Palette,
  ImageOff,
  ArrowLeft,
} from 'lucide-react';
import { API_BASE, resolveImageUrl } from '../../utils/api.js';
import '../css/chiTietSanPham.css';

const COLOR_HEX_GROUPS = [
  ['#000000', '#111111'],
  ['#FFFFFF', '#F5F5F4'],
  ['#E4D8C9', '#D6CCC2'],
];

const FACE_ORDER = { truoc: 0, sau: 1, zoom: 2 };
const FACE_LABELS = {
  truoc: 'Mặt trước',
  sau: 'Mặt sau',
  zoom: 'Chi tiết',
};
const FALLBACK_PRODUCT_IMAGE = '/img/nam/den/thun_den_truoc.png';

function formatCurrency(val) {
  return new Intl.NumberFormat('vi-VN').format(val || 0) + 'đ';
}

export default function ChiTietSanPham({
  productId = 1,
  initialColorHex = null,
  onBackToStore,
  onGoBack,
  onAddToCart,
  // eslint-disable-next-line no-unused-vars
  onBuyNow,
  onStartDesign,
}) {
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Lựa chọn biến thể Size & Màu
  const [selectedColor, setSelectedColor] = useState(null);
  const [selectedSize, setSelectedSize] = useState(null);
  const [quantity, setQuantity] = useState(1);

  // Thư viện ảnh & zoom/pan
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [zoomScale, setZoomScale] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const imgRef = useRef(null);
  const dragRef = useRef(null);

  const clampPan = useCallback((x, y, scale) => {
    if (scale <= 1 || !imgRef.current) return { x: 0, y: 0 };
    const rect = imgRef.current.getBoundingClientRect();
    const maxX = Math.max(0, ((scale - 1) * rect.width) / 2);
    const maxY = Math.max(0, ((scale - 1) * rect.height) / 2);
    return {
      x: Math.min(maxX, Math.max(-maxX, x)),
      y: Math.min(maxY, Math.max(-maxY, y)),
    };
  }, []);

  const resetZoomState = useCallback(() => {
    dragRef.current = null;
    setIsDragging(false);
    setZoomScale(1);
    setPan({ x: 0, y: 0 });
  }, []);

  const fetchProductDetail = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      resetZoomState();
      setSelectedImageIndex(0);

      const res = await fetch(`${API_BASE}/api/store/products/${productId}`);
      const data = await res.json().catch(() => ({}));

      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Không thể tải thông tin sản phẩm');
      }

      setProduct(data.data);

      // Tự động chọn màu sắc theo initialColorHex (nếu khớp biến thể còn hàng) hoặc biến thể đầu tiên
      if (data.data.variants && data.data.variants.length > 0) {
        let initialVariant = null;
        if (initialColorHex) {
          const upper = String(initialColorHex).toUpperCase();
          const group = COLOR_HEX_GROUPS.find((g) => g.includes(upper));
          const validHexes = new Set(group || [upper]);
          initialVariant = data.data.variants.find(
            (v) =>
              validHexes.has(String(v.MaHex || '').toUpperCase()) &&
              Number(v.SoLuongTon) > 0
          );
        }
        const firstVariant = initialVariant || data.data.variants[0];
        setSelectedColor({
          id: firstVariant.MaMauSac,
          name: firstVariant.TenMau,
          hex: firstVariant.MaHex,
        });
        setSelectedSize({
          id: firstVariant.MaKichThuoc,
          name: firstVariant.TenKichThuoc,
        });
      }
    } catch (err) {
      console.error('Lỗi tải chi tiết sản phẩm:', err);
      setError(err.message || 'Lỗi kết nối máy chủ');
    } finally {
      setLoading(false);
    }
  }, [productId, initialColorHex, resetZoomState]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchProductDetail();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchProductDetail]);

  // Danh sách các màu duy nhất từ variants
  const availableColors = useMemo(() => {
    if (!product?.variants) return [];
    const colorMap = new Map();
    product.variants.forEach((v) => {
      if (!colorMap.has(v.MaMauSac)) {
        colorMap.set(v.MaMauSac, {
          id: v.MaMauSac,
          name: v.TenMau,
          hex: v.MaHex,
        });
      }
    });
    return Array.from(colorMap.values());
  }, [product]);

  // Danh sách các size duy nhất từ variants
  const availableSizes = useMemo(() => {
    if (!product?.variants) return [];
    const sizeMap = new Map();
    product.variants.forEach((v) => {
      if (!sizeMap.has(v.MaKichThuoc)) {
        sizeMap.set(v.MaKichThuoc, {
          id: v.MaKichThuoc,
          name: v.TenKichThuoc,
          order: v.ThuTuSize || 1,
        });
      }
    });
    return Array.from(sizeMap.values()).sort((a, b) => a.order - b.order);
  }, [product]);

  // Tìm biến thể cụ thể theo Color + Size đang chọn
  const activeVariant = useMemo(() => {
    if (!product?.variants || !selectedColor || !selectedSize) return null;
    return product.variants.find(
      (v) => v.MaMauSac === selectedColor.id && v.MaKichThuoc === selectedSize.id
    );
  }, [product, selectedColor, selectedSize]);

  const stockCount = activeVariant ? activeVariant.SoLuongTon : 0;
  const isOutOfStock = stockCount <= 0;

  // Ảnh theo màu đang chọn (ưu tiên ảnh của màu, không có thì ảnh dùng chung MaMauSac NULL, sắp xếp truoc -> sau -> zoom)
  const colorImages = useMemo(() => {
    const imgs = Array.isArray(product?.images) ? product.images : [];
    if (imgs.length === 0) return [];

    let matched = [];
    if (selectedColor?.id != null) {
      matched = imgs.filter(
        (img) => img.MaMauSac != null && Number(img.MaMauSac) === Number(selectedColor.id)
      );
    }

    if (matched.length === 0) {
      matched = imgs.filter((img) => img.MaMauSac == null || img.MaMauSac === '');
    }

    if (matched.length === 0) return [];

    return [...matched].sort((a, b) => {
      const faceA = FACE_ORDER[(a.MatAnh || 'truoc').toLowerCase()] ?? 99;
      const faceB = FACE_ORDER[(b.MatAnh || 'truoc').toLowerCase()] ?? 99;
      if (faceA !== faceB) return faceA - faceB;
      return Number(a.ThuTu || 0) - Number(b.ThuTu || 0) || Number(a.MaAnh || 0) - Number(b.MaAnh || 0);
    });
  }, [product, selectedColor]);

  const safeImageIndex = selectedImageIndex < colorImages.length ? selectedImageIndex : 0;
  const activeImage = colorImages[safeImageIndex] || null;

  const handleZoomStep = (delta) => {
    const next = Math.min(3, Math.max(1, Number((zoomScale + delta).toFixed(1))));
    if (next === zoomScale) return;
    setZoomScale(next);
    setPan((prev) => (next <= 1 ? { x: 0, y: 0 } : clampPan(prev.x, prev.y, next)));
  };

  const handlePointerDown = (e) => {
    if (zoomScale <= 1) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (e.target.closest('button')) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: pan.x,
      originY: pan.y,
    };
    setIsDragging(true);
  };

  const handlePointerMove = (e) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const nextX = drag.originX + (e.clientX - drag.startX);
    const nextY = drag.originY + (e.clientY - drag.startY);
    setPan(clampPan(nextX, nextY, zoomScale));
  };

  const handlePointerEnd = (e) => {
    const drag = dragRef.current;
    if (!drag || (e.pointerId !== undefined && drag.pointerId !== e.pointerId)) return;
    dragRef.current = null;
    setIsDragging(false);
  };

  // Xử lý Thêm vào giỏ
  const handleAddToCart = () => {
    if (!activeVariant || isOutOfStock) return;

    const frontImage = colorImages[0] || null;
    const cartItem = {
      id: `${product.MaSanPham}-${activeVariant.MaBienThe}`,
      productId: product.MaSanPham,
      variantId: activeVariant.MaBienThe,
      name: product.TenSanPham,
      sku: activeVariant.SKU,
      size: selectedSize.name,
      color: selectedColor.name,
      colorHex: selectedColor.hex,
      price: product.GiaBan,
      quantity,
      hasPrint: false,
      printTemplateId: null,
      printLocationId: null,
      productImage: frontImage?.DuongDan
        ? resolveImageUrl(frontImage.DuongDan)
        : FALLBACK_PRODUCT_IMAGE,
    };

    onAddToCart?.(cartItem);
  };

  if (loading) {
    return (
      <div className="ctsp-shell" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '60vh' }}>
        <div style={{ textAlign: 'center', color: '#71717a' }}>
          <RefreshCw className="spin" size={28} style={{ margin: '0 auto 10px', display: 'block' }} />
          Đang tải thông tin sản phẩm...
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="ctsp-shell" style={{ textAlign: 'center', padding: '60px 20px' }}>
        <p style={{ color: '#ef4444', fontSize: '15px' }}>{error || 'Sản phẩm không tồn tại hoặc đã ngừng kinh doanh'}</p>
        <button
          type="button"
          onClick={onBackToStore}
          style={{
            marginTop: '16px',
            background: '#09090b',
            color: '#fff',
            border: 'none',
            padding: '10px 20px',
            borderRadius: '4px',
            cursor: 'pointer',
          }}
        >
          Quay lại Cửa Hàng
        </button>
      </div>
    );
  }

  return (
    <div className="ctsp-shell">
      <div className="ctsp-container">
        {/* Nút quay lại + Breadcrumb Navigation */}
        <div className="ctsp-topbar">
          <button
            type="button"
            className="ctsp-back-btn"
            onClick={onGoBack || onBackToStore}
            aria-label="Quay lại trang trước"
          >
            <ArrowLeft size={15} />
            <span>Quay lại</span>
          </button>

          <nav className="ctsp-breadcrumb">
            <button
              type="button"
              className="ctsp-bc-link"
              onClick={onBackToStore}
            >
              TRANG CHỦ
            </button>
            <span className="ctsp-bc-sep">/</span>
            <span className="ctsp-bc-link">{product.TenDanhMuc || 'Áo thun'}</span>
            <span className="ctsp-bc-sep">/</span>
            <span className="ctsp-bc-current">{product.TenSanPham}</span>
          </nav>
        </div>

        {/* 2 Columns Layout */}
        <div className="ctsp-grid">
          {/* CỘT TRÁI: Thông tin + Bộ sưu tập ảnh thật (Thumbnail trái + Zoom/Pan) */}
          <div className="ctsp-left-col">
            {Boolean(product.HoTroIn) && (
              <span className="ctsp-badge-support">
                Hỗ trợ in theo mẫu
              </span>
            )}

            {/* Tên sản phẩm */}
            <h1 className="ctsp-title">{product.TenSanPham}</h1>

            {/* Giá + Mã SP */}
            <div className="ctsp-price-row">
              <span className="ctsp-price">{formatCurrency(product.GiaBan)}</span>
              <span className="ctsp-sku">Mã sản phẩm: {activeVariant?.SKU || product.MaHienThi}</span>
            </div>

            {/* Mô tả ngắn */}
            {product.MoTa && (
              <p className="ctsp-desc">{product.MoTa}</p>
            )}

            {/* Gallery ảnh sản phẩm */}
            <div className="ctsp-gallery">
              {colorImages.length > 1 && (
                <div className="ctsp-thumbs" role="list" aria-label="Ảnh góc nhìn sản phẩm">
                  {colorImages.map((img, idx) => {
                    const faceKey = (img.MatAnh || 'truoc').toLowerCase();
                    const faceLabel = FACE_LABELS[faceKey] || `Ảnh ${idx + 1}`;
                    return (
                      <button
                        key={img.MaAnh || `${faceKey}-${idx}`}
                        type="button"
                        className={`ctsp-thumb-btn ${idx === safeImageIndex ? 'active' : ''}`}
                        aria-label={faceLabel}
                        aria-current={idx === safeImageIndex ? 'true' : undefined}
                        onClick={() => {
                          setSelectedImageIndex(idx);
                          resetZoomState();
                        }}
                      >
                        <img
                          src={resolveImageUrl(img.DuongDan) || FALLBACK_PRODUCT_IMAGE}
                          alt={`${product.TenSanPham} - ${faceLabel}`}
                          draggable={false}
                          onError={(e) => {
                            e.currentTarget.onerror = null;
                            e.currentTarget.src = FALLBACK_PRODUCT_IMAGE;
                          }}
                        />
                      </button>
                    );
                  })}
                </div>
              )}

              <div
                className={`ctsp-image-wrapper ${zoomScale > 1 ? 'is-zoomed' : ''} ${isDragging ? 'is-dragging' : ''}`}
                ref={imgRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerEnd}
                onPointerCancel={handlePointerEnd}
                onLostPointerCapture={handlePointerEnd}
              >
                {activeImage ? (
                  <>
                    <div
                      className="ctsp-image-inner"
                      style={{
                        transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoomScale})`,
                      }}
                    >
                      <img
                        src={resolveImageUrl(activeImage.DuongDan) || FALLBACK_PRODUCT_IMAGE}
                        alt={product.TenSanPham}
                        className="ctsp-main-img"
                        draggable={false}
                        onDragStart={(e) => e.preventDefault()}
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = FALLBACK_PRODUCT_IMAGE;
                        }}
                      />
                    </div>

                    <div className="ctsp-zoom-controls">
                      <button
                        type="button"
                        className="ctsp-zoom-btn"
                        aria-label="Thu nhỏ"
                        disabled={zoomScale <= 1}
                        onClick={() => handleZoomStep(-0.5)}
                      >
                        <Minus size={16} />
                      </button>
                      <button
                        type="button"
                        className="ctsp-zoom-btn"
                        aria-label="Phóng to"
                        disabled={zoomScale >= 3}
                        onClick={() => handleZoomStep(0.5)}
                      >
                        <Plus size={16} />
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="ctsp-image-placeholder">
                    <ImageOff size={32} strokeWidth={1.5} />
                    <span>Chưa có ảnh cho màu này</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* CỘT PHẢI: Tùy chọn + Mua hàng (một khung bordered duy nhất) */}
          <div className="ctsp-right-col">
            <div className="ctsp-options-panel">
              {/* Kích cỡ */}
              <div className="ctsp-option-group">
                <div className="ctsp-option-header">
                  <span className="ctsp-option-label">KÍCH CỠ</span>
                  <button type="button" className="ctsp-size-guide-link">
                    <Sparkles size={12} />
                    Bảng quy đổi size
                  </button>
                </div>
                <div className="ctsp-size-list">
                  {availableSizes.map((size) => {
                    const isActive = selectedSize?.id === size.id;
                    const v = product.variants.find(
                      (item) => item.MaMauSac === selectedColor?.id && item.MaKichThuoc === size.id
                    );
                    const isAvailable = v && v.SoLuongTon > 0;

                    return (
                      <button
                        key={size.id}
                        type="button"
                        disabled={!isAvailable}
                        className={`ctsp-size-btn ${isActive ? 'active' : ''}`}
                        onClick={() => setSelectedSize(size)}
                      >
                        {size.name}
                      </button>
                    );
                  })}
                </div>
                {/* Chỉ báo tồn kho */}
                <div className="ctsp-stock-indicator">
                  {isOutOfStock ? (
                    <span className="ctsp-stock-out">Hết hàng</span>
                  ) : (
                    <span className="ctsp-stock-available">
                      Còn {stockCount} sản phẩm
                    </span>
                  )}
                </div>
              </div>

              {/* Đường kẻ phân cách */}
              <div className="ctsp-divider" />

              {/* Màu sắc + Số lượng cùng hàng */}
              <div className="ctsp-color-qty-row">
                <div className="ctsp-color-group">
                  <span className="ctsp-option-label">MÀU SẮC: <strong>{selectedColor?.name}</strong></span>
                  <div className="ctsp-color-swatches">
                    {availableColors.map((color) => {
                      const isActive = selectedColor?.id === color.id;
                      return (
                        <div
                          key={color.id}
                          className={`ctsp-swatch-item ${isActive ? 'active' : ''}`}
                          onClick={() => {
                            if (selectedColor?.id === color.id) return;
                            setSelectedColor(color);
                            setSelectedImageIndex(0);
                            resetZoomState();
                          }}
                          title={color.name}
                        >
                          <div className="ctsp-swatch-circle" style={{ backgroundColor: color.hex }} />
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="ctsp-qty-group">
                  <span className="ctsp-option-label">SỐ LƯỢNG</span>
                  <div className="ctsp-qty-control">
                    <button
                      type="button"
                      className="ctsp-qty-btn"
                      disabled={quantity <= 1}
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    >
                      −
                    </button>
                    <span className="ctsp-qty-val">{quantity}</span>
                    <button
                      type="button"
                      className="ctsp-qty-btn"
                      disabled={quantity >= stockCount}
                      onClick={() => setQuantity((q) => Math.min(stockCount, q + 1))}
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>

              {/* Đường kẻ phân cách */}
              <div className="ctsp-divider" />

              {/* Cụm nút hành động */}
              <div className="ctsp-action-buttons">
                <button
                  type="button"
                  className="ctsp-btn-add"
                  disabled={isOutOfStock}
                  onClick={handleAddToCart}
                >
                  <ShoppingBag size={18} />
                  <span>Thêm Vào Giỏ Hàng — {formatCurrency(product.GiaBan)}</span>
                </button>

                {Boolean(product.HoTroIn) && (
                  <button
                    type="button"
                    className="ctsp-btn-design"
                    onClick={() =>
                      onStartDesign?.({
                        productId: product.MaSanPham,
                        variantId: activeVariant?.MaBienThe || null,
                        colorId: selectedColor?.id || null,
                        colorHex: selectedColor?.hex || null,
                        size: selectedSize?.name || null,
                      })
                    }
                  >
                    <Palette size={17} />
                    <span>START DESIGN</span>
                  </button>
                )}
              </div>

              {/* Thông tin sản phẩm */}
              <div className="ctsp-info-block">
                <span className="ctsp-option-label">THÔNG TIN SẢN PHẨM</span>
                <p className="ctsp-info-text">
                  {product.MoTa || 'Thiết kế tối giản chuẩn AURA Studio, chất liệu chọn lọc và hoàn thiện tỉ mỉ.'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}