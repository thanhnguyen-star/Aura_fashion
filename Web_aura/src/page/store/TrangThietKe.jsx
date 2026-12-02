import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Copy,
  Eye,
  EyeOff,
  FlipHorizontal2,
  Hand,
  ImagePlus,
  Layers,
  Maximize2,
  Moon,
  Redo2,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  Sun,
  Trash2,
  Type,
  Undo2,
  Upload,
} from 'lucide-react';
import { API_BASE, resolveImageUrl } from '../../utils/api.js';
import StudioCanvas from '../../components/StudioCanvas/StudioCanvas.jsx';
import {
  ALLOWED_UPLOAD_TYPES,
  MAX_UPLOAD_BYTES,
  analyzeImageDarkness,
  getContrastingTextColor,
  getShirtImagePath,
  isBlackShirt,
} from '../../components/StudioCanvas/studioConfig.js';
import { simpleHash } from '../../components/StudioCanvas/studioHelpers.js';
import '../css/trangThietKe.css';

const ZOOM_PRESETS = [50, 75, 100, 125, 150, 200, 250, 300];
const THEME_STORAGE_KEY = 'aura-studio-theme';
const DEFAULT_HINT =
  'Kéo ảnh từ máy thả vào áo hoặc dán Ctrl+V · Ctrl + lăn chuột để thu phóng';

function getInitialTheme() {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // Bỏ qua nếu localStorage bị chặn
  }
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return 'dark';
}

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

  // Studio UI states
  const [activeTool, setActiveTool] = useState('library'); // 'upload' | 'text' | 'library' | null
  const [activeSide, setActiveSide] = useState('front'); // 'front' | 'back'
  const [zoomPct, setZoomPct] = useState(100);
  const [isPanMode, setIsPanMode] = useState(false);
  const [isPreview, setIsPreview] = useState(false);
  const [selectionInfo, setSelectionInfo] = useState(null);
  const [sideHasDesign, setSideHasDesign] = useState({ front: false, back: false });
  const [historyState, setHistoryState] = useState({ canUndo: false, canRedo: false });
  const [statusHint, setStatusHint] = useState(DEFAULT_HINT);

  const [uploadError, setUploadError] = useState('');
  const [textInput, setTextInput] = useState('');
  const [darkTemplateMap, setDarkTemplateMap] = useState({});
  const [exporting, setExporting] = useState(false);
  const [theme, setTheme] = useState(getInitialTheme);

  const studioRef = useRef(null);
  const fileInputRef = useRef(null);

  // Theo dõi prefers-color-scheme (khi chưa chọn thủ công) và đồng bộ giữa các tab
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const media = window.matchMedia?.('(prefers-color-scheme: dark)');
    const handleMediaChange = (e) => {
      try {
        const saved = localStorage.getItem(THEME_STORAGE_KEY);
        if (saved === 'light' || saved === 'dark') return;
      } catch {
        // Tiếp tục theo hệ thống
      }
      setTheme(e.matches ? 'dark' : 'light');
    };
    const handleStorageChange = (e) => {
      if (e.key === THEME_STORAGE_KEY && (e.newValue === 'light' || e.newValue === 'dark')) {
        setTheme(e.newValue);
      }
    };
    media?.addEventListener?.('change', handleMediaChange);
    window.addEventListener('storage', handleStorageChange);
    return () => {
      media?.removeEventListener?.('change', handleMediaChange);
      window.removeEventListener('storage', handleStorageChange);
    };
  }, []);

  const handleToggleTheme = () => {
    setTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      try {
        localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // Bỏ qua nếu localStorage bị chặn
      }
      return next;
    });
  };

  // Tải thông tin sản phẩm, biến thể và printTemplates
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
                c.hex?.toLowerCase() === designContext.colorHex.toLowerCase()),
          ) ||
          colorList[0] ||
          null;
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
              s.name?.toLowerCase() === String(designContext.size).toLowerCase(),
          ) ||
          sizeList[0] ||
          null;
        setSelectedSize(matchedSize);
        setQuantity(1);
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
      (v) => v.MaMauSac === selectedColor.id && v.MaKichThuoc === selectedSize.id,
    );
  }, [product, selectedColor, selectedSize]);

  const stockCount = activeVariant ? Number(activeVariant.SoLuongTon) : 0;
  const isOutOfStock = !activeVariant || stockCount <= 0;
  const blackShirtSelected = isBlackShirt(selectedColor);

  const bigTemplates = useMemo(() => {
    const templates = Array.isArray(product?.printTemplates) ? product.printTemplates : [];
    return templates.filter((t) => t.LoaiMau === 'MAU_LON' || t.LoaiMau === 'A3');
  }, [product]);

  const logoTemplates = useMemo(() => {
    const templates = Array.isArray(product?.printTemplates) ? product.printTemplates : [];
    return templates.filter((t) => t.LoaiMau === 'LOGO');
  }, [product]);

  // Phân tích độ tối các mẫu từ product.printTemplates để cảnh báo trên áo đen
  useEffect(() => {
    let active = true;
    const allTemplates = [...bigTemplates, ...logoTemplates];
    if (allTemplates.length === 0) return undefined;

    Promise.all(
      allTemplates.map(async (tpl) => {
        const url = resolveImageUrl(tpl.DuongDanPNG);
        const isDark = await analyzeImageDarkness(url);
        return [tpl.MaMauIn, isDark];
      }),
    ).then((entries) => {
      if (!active) return;
      const nextMap = {};
      entries.forEach(([id, isDark]) => {
        nextMap[id] = isDark;
      });
      setDarkTemplateMap(nextMap);
    });

    return () => {
      active = false;
    };
  }, [bigTemplates, logoTemplates]);

  const processUploadFile = useCallback(async (file) => {
    if (!file) return;
    setUploadError('');

    if (!ALLOWED_UPLOAD_TYPES.includes(file.type)) {
      setUploadError('Chỉ hỗ trợ ảnh định dạng PNG, JPG hoặc WEBP.');
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setUploadError('Dung lượng ảnh vượt quá giới hạn tối đa 10 MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || '');
      if (!dataUrl) return;
      setIsPreview(false);
      setIsPanMode(false);
      const isDark = await analyzeImageDarkness(dataUrl);
      await studioRef.current?.addUploadedImage({
        dataUrl,
        name: file.name || 'Ảnh tải lên',
        isDark,
      });
      setStatusHint('Đã thêm ảnh lên áo. Kéo góc để đổi cỡ, kéo giữa để hít tâm vùng in.');
    };
    reader.onerror = () => {
      setUploadError('Không thể đọc file ảnh đã chọn.');
    };
    reader.readAsDataURL(file);
  }, []);

  // Hỗ trợ dán ảnh trực tiếp bằng Ctrl+V
  useEffect(() => {
    const handlePaste = (e) => {
      const tag = document.activeElement?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea') {
        const hasImage = Array.from(e.clipboardData?.items || []).some((it) =>
          it.type.startsWith('image/'),
        );
        if (!hasImage) return;
      }

      const items = Array.from(e.clipboardData?.items || []);
      const imgItem = items.find((it) => it.type.startsWith('image/'));
      if (!imgItem) return;

      const file = imgItem.getAsFile();
      if (file) {
        e.preventDefault();
        processUploadFile(file);
      }
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [processUploadFile]);

  const handleToggleTool = (toolId) => {
    setActiveTool((prev) => (prev === toolId ? null : toolId));
  };

  const handleTogglePanMode = () => {
    setIsPanMode((prev) => {
      const next = !prev;
      setStatusHint(
        next
          ? 'Chế độ kéo khung nhìn đang bật: nhấn giữ và kéo trên canvas để di chuyển góc nhìn.'
          : DEFAULT_HINT,
      );
      return next;
    });
  };

  const handleTogglePreview = () => {
    setIsPreview((prev) => {
      const next = !prev;
      if (next) {
        setIsPanMode(false);
        setStatusHint('Đang xem trước (đã ẩn khung vùng in và tay cầm). Bấm lại để chỉnh sửa.');
      } else {
        setStatusHint(DEFAULT_HINT);
      }
      return next;
    });
  };

  const handleSelectTemplate = async (tpl, forcedType) => {
    const url = resolveImageUrl(tpl.DuongDanPNG);
    if (!url) return;
    setIsPreview(false);
    setIsPanMode(false);
    const type = forcedType || (tpl.LoaiMau === 'LOGO' ? 'LOGO' : 'MAU_LON');
    const isDark = Boolean(darkTemplateMap[tpl.MaMauIn]);
    await studioRef.current?.addTemplateImage({
      url,
      templateId: tpl.MaMauIn,
      templateName: tpl.TenMauIn,
      templateType: type,
      isDark,
    });
    setStatusHint(`Đã đặt mẫu "${tpl.TenMauIn}" vào vùng in.`);
  };

  const handleAddText = (e) => {
    e?.preventDefault();
    const clean = textInput.trim();
    if (!clean) return;
    setIsPreview(false);
    setIsPanMode(false);
    studioRef.current?.addTextObject({
      text: clean,
      color: getContrastingTextColor(selectedColor),
    });
    setTextInput('');
    setStatusHint('Đã thêm chữ lên vùng in. Bấm đúp vào chữ trên áo để sửa trực tiếp.');
  };

  const buildCartItem = async () => {
    if (!product || !activeVariant || isOutOfStock) return null;

    const exported = (await studioRef.current?.exportDesignData()) || {
      hasAnyCustom: false,
      previewImages: { front: null, back: null },
      printZones: [],
      usedTemplates: [],
      zoneLabels: [],
    };

    const locations = Array.isArray(product.printLocations) ? product.printLocations : [];
    const bigLoc = locations.find((l) => l.LoaiMau === 'MAU_LON' || l.MaViTri === 'MAU_LON');
    const chestLoc = locations.find((l) => l.MaViTri === 'NGUC_TRAI');
    const backLoc = locations.find((l) => l.MaViTri === 'THAO_SAU' || l.MaViTri === 'MAT_SAU');

    const selectedPrints = [];
    const seenPair = new Set();
    const labelParts = [];

    exported.usedTemplates.forEach((u) => {
      if (u.templateName && !labelParts.includes(u.templateName)) {
        labelParts.push(u.templateName);
      }
      if (u.kind === 'template' && Number.isInteger(Number(u.templateId)) && Number(u.templateId) > 0) {
        let locId;
        if (u.zoneId === 'front_logo') {
          locId = Number(chestLoc?.MaViTriIn || 2);
        } else if (u.zoneId === 'back_big' || u.zoneId === 'back_logo') {
          locId = Number(backLoc?.MaViTriIn || bigLoc?.MaViTriIn || 1);
        } else {
          locId = Number(bigLoc?.MaViTriIn || 1);
        }
        const pairKey = `${u.templateId}-${locId}`;
        if (!seenPair.has(pairKey)) {
          seenPair.add(pairKey);
          selectedPrints.push({ printTemplateId: Number(u.templateId), printLocationId: locId });
        }
      }
    });

    const hasPrint = exported.hasAnyCustom || selectedPrints.length > 0;
    const primaryPrint = selectedPrints[0] || null;
    const designSig = hasPrint
      ? simpleHash(
          JSON.stringify({
            zones: exported.printZones.map((z) => [z.zoneId, z.dataUrl.length]),
            templates: labelParts,
          }),
        )
      : 'plain';

    const fallbackFront = getShirtImagePath(selectedColor, 'front');
    const previewThumb =
      (sideHasDesign.front ? exported.previewImages.front : null) ||
      (sideHasDesign.back ? exported.previewImages.back : null) ||
      exported.previewImages.front ||
      fallbackFront;

    return {
      id: `${product.MaSanPham}-${activeVariant.MaBienThe}-${designSig}`,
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
      printTemplate: labelParts.join(' + ') || (hasPrint ? 'Thiết kế tùy chỉnh' : null),
      printLocation: exported.zoneLabels.join(' & ') || null,
      printTemplateId: primaryPrint?.printTemplateId || null,
      printLocationId: primaryPrint?.printLocationId || null,
      prints: selectedPrints,
      productImage: previewThumb,
      previewImages: exported.previewImages,
      printZones: exported.printZones,
    };
  };

  const handleAdd = async () => {
    if (isOutOfStock || exporting) return;
    try {
      setExporting(true);
      const item = await buildCartItem();
      if (!item) return;
      onAddToCart?.(item);
    } finally {
      setExporting(false);
    }
  };

  const handleBuy = async () => {
    if (isOutOfStock || exporting) return;
    try {
      setExporting(true);
      const item = await buildCartItem();
      if (!item) return;
      onAddToCart?.(item);
      onBuyNow?.();
    } finally {
      setExporting(false);
    }
  };

  if (loading) {
    return (
      <div className="ttk-shell ttk-state-center" data-theme={theme}>
        <div className="ttk-state-box">
          <RefreshCw className="spin" size={26} />
          <p>Đang tải phòng thiết kế AURA Studio...</p>
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="ttk-shell ttk-state-center" data-theme={theme}>
        <div className="ttk-state-box">
          <p className="ttk-state-error">{error || 'Không tìm thấy sản phẩm'}</p>
          <button type="button" className="ttk-top-btn" onClick={onBackToStore}>
            <ArrowLeft size={15} />
            <span>Quay lại cửa hàng</span>
          </button>
        </div>
      </div>
    );
  }

  if (!product.HoTroIn) {
    return (
      <div className="ttk-shell ttk-state-center" data-theme={theme}>
        <div className="ttk-state-box">
          <h2>{product.TenSanPham}</h2>
          <p>Sản phẩm này hiện không hỗ trợ in ấn tùy chỉnh.</p>
          <button
            type="button"
            className="ttk-top-btn"
            onClick={() => onBackToProduct?.(product.MaSanPham, selectedColor?.hex || null)}
          >
            <ArrowLeft size={15} />
            <span>Quay lại trang sản phẩm</span>
          </button>
        </div>
      </div>
    );
  }

  const totalPrice = Number(product.GiaBan || 0) * quantity;
  const swatchBg = selectedColor?.hex || '#18181b';

  return (
    <div className="ttk-shell" data-theme={theme}>
      {/* Thanh trên */}
      <header className="ttk-topbar">
        <div className="ttk-top-left">
          <button
            type="button"
            className="ttk-top-btn"
            onClick={() => onBackToProduct?.(product.MaSanPham, selectedColor?.hex || null)}
          >
            <ArrowLeft size={15} />
            <span>Quay lại</span>
          </button>
          <div className="ttk-top-product">
            <h1 className="ttk-top-title">{product.TenSanPham}</h1>
            <div className="ttk-top-meta">
              <span className="ttk-top-price">{formatCurrency(product.GiaBan)}</span>
              <span className="ttk-top-sku">SKU: {activeVariant?.SKU || product.MaHienThi}</span>
            </div>
          </div>
        </div>

        <div className="ttk-top-actions">
          <button
            type="button"
            className="ttk-icon-btn"
            onClick={() => studioRef.current?.undo()}
            disabled={!historyState.canUndo || isPreview}
            aria-label="Hoàn tác"
            title="Hoàn tác (Ctrl+Z)"
          >
            <Undo2 size={16} />
          </button>
          <button
            type="button"
            className="ttk-icon-btn"
            onClick={() => studioRef.current?.redo()}
            disabled={!historyState.canRedo || isPreview}
            aria-label="Làm lại"
            title="Làm lại (Ctrl+Shift+Z)"
          >
            <Redo2 size={16} />
          </button>
          <button
            type="button"
            className="ttk-icon-btn"
            onClick={handleToggleTheme}
            aria-label={theme === 'dark' ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
            title={theme === 'dark' ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
          >
            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
          </button>
          <button
            type="button"
            className={`ttk-top-btn ${isPreview ? 'is-active' : ''}`}
            onClick={handleTogglePreview}
            aria-pressed={isPreview}
          >
            {isPreview ? <EyeOff size={15} /> : <Eye size={15} />}
            <span>{isPreview ? 'Thoát xem trước' : 'Xem trước'}</span>
          </button>
        </div>
      </header>

      {/* Bố cục chính 4 cột */}
      <div className={`ttk-workspace ${activeTool === null ? 'is-panel-collapsed' : ''}`}>
        {/* 1. Cột icon dọc bên trái */}
        <nav className="ttk-rail" aria-label="Công cụ thiết kế">
          <button
            type="button"
            className={`ttk-rail-btn ${activeTool === 'upload' ? 'active' : ''}`}
            onClick={() => handleToggleTool('upload')}
            aria-expanded={activeTool === 'upload'}
          >
            <Upload size={19} />
            <span>Tải lên</span>
          </button>
          <button
            type="button"
            className={`ttk-rail-btn ${activeTool === 'text' ? 'active' : ''}`}
            onClick={() => handleToggleTool('text')}
            aria-expanded={activeTool === 'text'}
          >
            <Type size={19} />
            <span>Chữ</span>
          </button>
          <button
            type="button"
            className={`ttk-rail-btn ${activeTool === 'library' ? 'active' : ''}`}
            onClick={() => handleToggleTool('library')}
            aria-expanded={activeTool === 'library'}
          >
            <Layers size={19} />
            <span>Thư viện AURA</span>
          </button>
        </nav>

        {/* 2. Panel nội dung của mục đang chọn */}
        {activeTool !== null && (
          <aside className="ttk-tool-panel" aria-label="Bảng tùy chọn công cụ">
            {activeTool === 'upload' && (
              <div className="ttk-panel-section">
                <h2 className="ttk-panel-heading">Tải ảnh lên</h2>
                <p className="ttk-panel-desc">
                  Chọn ảnh từ máy, kéo thả trực tiếp vào áo hoặc dán nhanh bằng Ctrl+V.
                </p>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="ttk-visually-hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) processUploadFile(file);
                    e.target.value = '';
                  }}
                />

                <button
                  type="button"
                  className="ttk-upload-dropzone"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <ImagePlus size={26} />
                  <span className="ttk-upload-title">Chọn ảnh từ thiết bị</span>
                  <span className="ttk-upload-sub">PNG, JPG, WEBP · Tối đa 10 MB</span>
                </button>

                {uploadError && (
                  <div className="ttk-alert-warn" role="alert">
                    <AlertTriangle size={15} />
                    <span>{uploadError}</span>
                  </div>
                )}
              </div>
            )}

            {activeTool === 'text' && (
              <div className="ttk-panel-section">
                <h2 className="ttk-panel-heading">Thêm chữ lên áo</h2>
                <p className="ttk-panel-desc">
                  Nhập nội dung tiếng Việt có dấu. Màu chữ tự động tương phản với màu áo đang chọn.
                </p>

                <form onSubmit={handleAddText} className="ttk-text-form">
                  <label htmlFor="ttk-text-input" className="ttk-field-label">
                    Nội dung chữ
                  </label>
                  <textarea
                    id="ttk-text-input"
                    rows={3}
                    className="ttk-textarea"
                    placeholder="Ví dụ: AURA STUDIO · Hà Nội"
                    value={textInput}
                    onChange={(e) => setTextInput(e.target.value)}
                  />
                  <button
                    type="submit"
                    className="ttk-primary-btn"
                    disabled={!textInput.trim()}
                  >
                    <Type size={15} />
                    <span>Thêm vào vùng in</span>
                  </button>
                </form>
              </div>
            )}

            {activeTool === 'library' && (
              <div className="ttk-panel-section">
                <h2 className="ttk-panel-heading">Thư viện AURA</h2>

                {bigTemplates.length === 0 && logoTemplates.length === 0 ? (
                  <p className="ttk-panel-desc">Sản phẩm này chưa có mẫu in từ thư viện.</p>
                ) : (
                  <>
                    {bigTemplates.length > 0 && (
                      <div className="ttk-tpl-group">
                        <div className="ttk-tpl-group-title">Mẫu lớn · 25×30 cm</div>
                        <div className="ttk-tpl-grid">
                          {bigTemplates.map((tpl) => {
                            const isDark = Boolean(darkTemplateMap[tpl.MaMauIn]);
                            const showDarkWarn = blackShirtSelected && isDark;
                            return (
                              <button
                                key={tpl.MaMauIn}
                                type="button"
                                className="ttk-tpl-card"
                                onClick={() => handleSelectTemplate(tpl, 'MAU_LON')}
                                title={
                                  showDarkWarn
                                    ? `${tpl.TenMauIn} — Mẫu tối trên nền áo đen có thể khó nhìn rõ`
                                    : tpl.TenMauIn
                                }
                              >
                                <span
                                  className="ttk-tpl-thumb"
                                  style={{ backgroundColor: swatchBg }}
                                >
                                  <img
                                    src={resolveImageUrl(tpl.DuongDanPNG)}
                                    alt={tpl.TenMauIn}
                                  />
                                  {showDarkWarn && (
                                    <span
                                      className="ttk-tpl-warn-badge"
                                      title="Mẫu tối trên nền áo đen"
                                    >
                                      !
                                    </span>
                                  )}
                                </span>
                                <span className="ttk-tpl-name" title={tpl.TenMauIn}>
                                  {tpl.TenMauIn}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {logoTemplates.length > 0 && (
                      <div className="ttk-tpl-group">
                        <div className="ttk-tpl-group-title">Logo nhỏ · 8×8 cm</div>
                        <div className="ttk-tpl-grid">
                          {logoTemplates.map((tpl) => {
                            const isDark = Boolean(darkTemplateMap[tpl.MaMauIn]);
                            const showDarkWarn = blackShirtSelected && isDark;
                            return (
                              <button
                                key={tpl.MaMauIn}
                                type="button"
                                className="ttk-tpl-card"
                                onClick={() => handleSelectTemplate(tpl, 'LOGO')}
                                title={
                                  showDarkWarn
                                    ? `${tpl.TenMauIn} — Logo tối trên nền áo đen có thể khó nhìn rõ`
                                    : tpl.TenMauIn
                                }
                              >
                                <span
                                  className="ttk-tpl-thumb"
                                  style={{ backgroundColor: swatchBg }}
                                >
                                  <img
                                    src={resolveImageUrl(tpl.DuongDanPNG)}
                                    alt={tpl.TenMauIn}
                                  />
                                  {showDarkWarn && (
                                    <span
                                      className="ttk-tpl-warn-badge"
                                      title="Logo tối trên nền áo đen"
                                    >
                                      !
                                    </span>
                                  )}
                                </span>
                                <span className="ttk-tpl-name" title={tpl.TenMauIn}>
                                  {tpl.TenMauIn}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </aside>
        )}

        {/* 3. Giữa: Canvas + tab Mặt trước/Mặt sau + thanh zoom */}
        <main className="ttk-center-stage">
          <div className="ttk-side-tabs" role="tablist" aria-label="Mặt áo">
            <button
              type="button"
              role="tab"
              aria-selected={activeSide === 'front'}
              className={`ttk-side-tab ${activeSide === 'front' ? 'active' : ''}`}
              onClick={() => setActiveSide('front')}
            >
              <span>Mặt trước</span>
              {sideHasDesign.front && <span className="ttk-side-dot" aria-label="Có thiết kế" />}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeSide === 'back'}
              className={`ttk-side-tab ${activeSide === 'back' ? 'active' : ''}`}
              onClick={() => setActiveSide('back')}
            >
              <span>Mặt sau</span>
              {sideHasDesign.back && <span className="ttk-side-dot" aria-label="Có thiết kế" />}
            </button>
          </div>

          <StudioCanvas
            ref={studioRef}
            activeSide={activeSide}
            shirtColor={selectedColor}
            zoomPct={zoomPct}
            onZoomChange={setZoomPct}
            isPanMode={isPanMode}
            isPreview={isPreview}
            onSelectionChange={setSelectionInfo}
            onSideDesignChange={setSideHasDesign}
            onHistoryChange={setHistoryState}
            onStatusHint={setStatusHint}
            onDropImageFile={processUploadFile}
          />

          <div className="ttk-canvas-footer">
            <div className="ttk-zoom-bar">
              <input
                type="range"
                min={50}
                max={300}
                step={5}
                value={zoomPct}
                onChange={(e) => setZoomPct(Number(e.target.value))}
                className="ttk-zoom-slider"
                aria-label="Mức thu phóng"
              />
              <select
                value={ZOOM_PRESETS.includes(zoomPct) ? zoomPct : ''}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (val) setZoomPct(val);
                }}
                className="ttk-zoom-select"
                aria-label="Chọn phần trăm thu phóng"
              >
                {!ZOOM_PRESETS.includes(zoomPct) && (
                  <option value="">{zoomPct}%</option>
                )}
                {ZOOM_PRESETS.map((p) => (
                  <option key={p} value={p}>
                    {p}%
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="ttk-fit-btn"
                onClick={() => {
                  setZoomPct(100);
                  studioRef.current?.resetPan();
                }}
                title="Thu phóng vừa khung (100%)"
              >
                <Maximize2 size={14} />
                <span>Vừa khung</span>
              </button>
              <button
                type="button"
                className={`ttk-hand-btn ${isPanMode ? 'active' : ''}`}
                onClick={handleTogglePanMode}
                aria-pressed={isPanMode}
                title="Giữ kéo khung nhìn"
              >
                <Hand size={15} />
                <span>Kéo nhìn</span>
              </button>
            </div>
            <div className="ttk-status-hint">{statusHint}</div>
          </div>
        </main>

        {/* 4. Cột phải: màu, cỡ, số lượng/tồn kho, Đối tượng đang chọn */}
        <aside className="ttk-inspector" aria-label="Thông số sản phẩm và đối tượng">
          <div className="ttk-card">
            <div className="ttk-field-group">
              <span className="ttk-field-label">Màu sắc: {selectedColor?.name || ''}</span>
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

            <div className="ttk-field-group">
              <span className="ttk-field-label">Kích cỡ: {selectedSize?.name || ''}</span>
              <div className="ttk-sizes">
                {sizes.map((s) => {
                  const variant = product.variants?.find(
                    (v) => v.MaMauSac === selectedColor?.id && v.MaKichThuoc === s.id,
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

            <div className="ttk-field-group">
              <span className="ttk-field-label">Số lượng</span>
              <div className="ttk-qty-row">
                <div className="ttk-qty-ctrl">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    disabled={quantity <= 1}
                    aria-label="Giảm số lượng"
                  >
                    -
                  </button>
                  <span>{quantity}</span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(Math.max(1, stockCount), q + 1))}
                    disabled={isOutOfStock || quantity >= stockCount}
                    aria-label="Tăng số lượng"
                  >
                    +
                  </button>
                </div>
                <span className={`ttk-stock-note ${isOutOfStock ? 'is-out' : ''}`}>
                  {isOutOfStock
                    ? 'Phiên bản này hiện hết hàng'
                    : `Còn ${stockCount} sản phẩm sẵn sàng in`}
                </span>
              </div>
            </div>
          </div>

          <div className="ttk-card">
            <h2 className="ttk-card-title">Đối tượng đang chọn</h2>

            {!selectionInfo ? (
              <p className="ttk-empty-selection">
                Bấm vào một hình ảnh hoặc dòng chữ trên áo để xem kích thước (cm), vị trí, độ nét DPI và chỉnh sửa.
              </p>
            ) : (
              <div className="ttk-selection-body">
                <div className="ttk-sel-row">
                  <span className="ttk-sel-key">Vị trí in</span>
                  <span className="ttk-sel-val">{selectionInfo.zoneLabel}</span>
                </div>
                <div className="ttk-sel-row">
                  <span className="ttk-sel-key">Kích thước</span>
                  <span className="ttk-sel-val">
                    {selectionInfo.widthCm} × {selectionInfo.heightCm} cm
                  </span>
                </div>
                <div className="ttk-sel-row">
                  <span className="ttk-sel-key">Độ nét</span>
                  {selectionInfo.isText ? (
                    <span className="ttk-dpi-chip is-sharp">Vector · Đủ nét</span>
                  ) : selectionInfo.dpi ? (
                    <span
                      className={`ttk-dpi-chip ${selectionInfo.dpiStatus === 'sharp' ? 'is-sharp' : 'is-warn'}`}
                    >
                      {selectionInfo.dpi} DPI ·{' '}
                      {selectionInfo.dpiStatus === 'sharp' ? 'Đủ nét' : 'Có thể bị mờ'}
                    </span>
                  ) : (
                    <span className="ttk-dpi-chip is-sharp">Đang kiểm tra</span>
                  )}
                </div>

                {selectionInfo.darkOnBlackWarning && (
                  <div className="ttk-alert-warn">
                    <AlertTriangle size={14} />
                    <span>Cảnh báo: Logo/hình màu tối trên áo đen có thể khó nhìn rõ.</span>
                  </div>
                )}

                <div className="ttk-obj-actions">
                  <button
                    type="button"
                    className="ttk-obj-icon-btn"
                    onClick={() => studioRef.current?.flipHorizontal()}
                    title="Lật ngang"
                    aria-label="Lật ngang"
                  >
                    <FlipHorizontal2 size={16} />
                  </button>
                  <button
                    type="button"
                    className="ttk-obj-icon-btn"
                    onClick={() => studioRef.current?.duplicateSelected()}
                    title="Nhân bản (Ctrl+D)"
                    aria-label="Nhân bản"
                  >
                    <Copy size={16} />
                  </button>
                  <button
                    type="button"
                    className="ttk-obj-icon-btn is-danger"
                    onClick={() => studioRef.current?.deleteSelected()}
                    title="Xoá (Delete)"
                    aria-label="Xoá"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Thanh dưới cố định */}
      <footer className="ttk-bottombar">
        <div className="ttk-bottom-total">
          <span className="ttk-bottom-label">Tổng cộng</span>
          <strong className="ttk-bottom-value">{formatCurrency(totalPrice)}</strong>
        </div>

        <div className="ttk-bottom-actions">
          <button
            type="button"
            className="ttk-btn-primary"
            disabled={isOutOfStock || exporting}
            onClick={handleAdd}
          >
            <ShoppingBag size={16} />
            <span>{exporting ? 'Đang xuất...' : 'Thêm vào giỏ'}</span>
          </button>
          <button
            type="button"
            className="ttk-btn-secondary"
            disabled={isOutOfStock || exporting}
            onClick={handleBuy}
          >
            <Sparkles size={16} />
            <span>Đặt hàng ngay</span>
          </button>
        </div>
      </footer>
    </div>
  );
}
