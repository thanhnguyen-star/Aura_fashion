import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FolderOpen,
  ImageOff,
  Pencil,
  Plus,
  Search,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import AdminLayout from './AdminLayout';
import { adminFetch, adminUpload, resolveImageUrl } from '../../utils/api';
import '../css/adminProducts.css';

const PAGE_LIMIT_OPTIONS = [10, 20, 50];

const STATUS_BADGE = {
  DANG_BAN: { label: 'Đang bán', className: 'selling' },
  SAP_HET: { label: 'Sắp hết', className: 'low' },
  HET_HANG: { label: 'Hết hàng', className: 'out' },
  TAM_AN: { label: 'Tạm ẩn', className: 'hidden' },
};

const EMPTY_FORM = {
  maDanhMuc: '',
  maHienThi: '',
  tenSanPham: '',
  moTa: '',
  giaBan: '',
  hoTroIn: false,
  noiBat: false,
  dangKinhDoanh: true,
};

const IMAGE_FACES = [
  { key: 'truoc', label: 'Trước' },
  { key: 'sau', label: 'Sau' },
  { key: 'zoom', label: 'Zoom' },
];

const PICKER_FOLDERS = [
  { key: 'all', label: 'Tất cả' },
  { key: 'nam', label: 'Nam' },
  { key: 'nu', label: 'Nữ' },
  { key: 'phu-kien', label: 'Phụ kiện' },
  { key: 'in', label: 'Ảnh in' },
  { key: 'big', label: 'Banner/Big' },
  { key: 'logo', label: 'Logo' },
];

function isAllowedFormColor(color) {
  const name = (color?.TenMau || '').toLowerCase();
  const hex = (color?.MaHex || '').toUpperCase();
  return (
    name.includes('trắng') ||
    name.includes('đen') ||
    name === 'be' ||
    name.startsWith('be ') ||
    hex === '#FFFFFF' ||
    hex === '#000000' ||
    hex === '#E4D8C9'
  );
}

function colorSortRank(color) {
  const hex = (color?.MaHex || '').toUpperCase();
  const name = (color?.TenMau || '').toLowerCase();
  if (hex === '#FFFFFF' || name.includes('trắng')) return 0;
  if (hex === '#000000' || name.includes('đen')) return 1;
  return 2;
}

function getNextFreeOrder(usedOrders, minOrder = 1) {
  let n = minOrder;
  while (usedOrders.has(n)) n += 1;
  return n;
}

function formatNumber(n) {
  return new Intl.NumberFormat('vi-VN').format(Number(n) || 0);
}

function buildPageNumbers(current, totalPages) {
  if (totalPages <= 5) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages = [1];
  if (current > 3) pages.push('...');
  for (let p = Math.max(2, current - 1); p <= Math.min(totalPages - 1, current + 1); p += 1) {
    pages.push(p);
  }
  if (current < totalPages - 2) pages.push('...');
  pages.push(totalPages);
  return pages;
}

export default function AdminProducts({
  adminUser,
  initialCategoryId = null,
  onNavigate,
  onLogout,
  onBackToStore,
}) {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState(initialCategoryId);
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [pageLimit, setPageLimit] = useState(10);
  const [page, setPage] = useState(1);

  const [stats, setStats] = useState({
    tongSanPham: 0,
    hoTroIn: 0,
    hetHang: 0,
    sapHetHang: 0,
  });
  const [lowStockProducts, setLowStockProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [sizes, setSizes] = useState([]);
  const [colors, setColors] = useState([]);
  const [products, setProducts] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Modal Thêm / Sửa sản phẩm
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [variantRows, setVariantRows] = useState([]);
  const [variantsLoading, setVariantsLoading] = useState(false);
  const [imagesLoading, setImagesLoading] = useState(false);
  const [colorSlots, setColorSlots] = useState({});
  const [accessorySlot, setAccessorySlot] = useState({
    maAnh: null,
    duongDan: '',
    thuTu: '1',
  });
  const [legacyImages, setLegacyImages] = useState([]);
  const [defaultColorId, setDefaultColorId] = useState('');
  const [uploadingSlotKey, setUploadingSlotKey] = useState('');
  const [imgLibrary, setImgLibrary] = useState([]);
  const [pickerTarget, setPickerTarget] = useState(null);
  const [pickerSearch, setPickerSearch] = useState('');
  const [pickerFolder, setPickerFolder] = useState('all');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  // Dialog xác nhận xóa / ẩn sản phẩm
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const leafCategories = useMemo(
    () => categories.filter((c) => c.isLeaf),
    [categories]
  );

  const selectedFormCategory = useMemo(
    () => categories.find((c) => Number(c.MaDanhMuc) === Number(form.maDanhMuc)),
    [categories, form.maDanhMuc]
  );

  const isPrintAllowed = Boolean(selectedFormCategory?.printEligible);
  const isAccessoryCategory = Boolean(selectedFormCategory?.isAccessory);

  const formColors = useMemo(
    () => colors.filter(isAllowedFormColor).sort((a, b) => colorSortRank(a) - colorSortRank(b)),
    [colors]
  );

  const allowedColorMap = useMemo(
    () => new Map(formColors.map((c) => [String(c.MaMauSac), c])),
    [formColors]
  );

  const allColorNameMap = useMemo(
    () => new Map(colors.map((c) => [String(c.MaMauSac), c.TenMau])),
    [colors]
  );

  const activeVariantColors = useMemo(() => {
    const seen = new Set();
    const list = [];
    for (const row of variantRows) {
      const cid = String(row.maMauSac || '');
      if (!cid || seen.has(cid) || !allowedColorMap.has(cid)) continue;
      seen.add(cid);
      list.push(allowedColorMap.get(cid));
    }
    return list;
  }, [variantRows, allowedColorMap]);

  const effectiveDefaultColorId = useMemo(() => {
    if (isAccessoryCategory || activeVariantColors.length === 0) return '';
    const found = activeVariantColors.some(
      (c) => String(c.MaMauSac) === String(defaultColorId)
    );
    return found ? String(defaultColorId) : String(activeVariantColors[0].MaMauSac);
  }, [isAccessoryCategory, activeVariantColors, defaultColorId]);

  const duplicateOrders = useMemo(() => {
    const counts = new Map();
    if (isAccessoryCategory) {
      if (accessorySlot.duongDan.trim()) {
        const ord = Number(accessorySlot.thuTu);
        if (Number.isInteger(ord) && ord > 0) {
          counts.set(ord, (counts.get(ord) || 0) + 1);
        }
      }
    } else {
      for (const col of activeVariantColors) {
        for (const face of IMAGE_FACES) {
          const slot = colorSlots[`${col.MaMauSac}_${face.key}`];
          if (slot?.duongDan?.trim()) {
            const ord = Number(slot.thuTu);
            if (Number.isInteger(ord) && ord > 0) {
              counts.set(ord, (counts.get(ord) || 0) + 1);
            }
          }
        }
      }
      for (const leg of legacyImages) {
        if (leg.duongDan?.trim()) {
          const ord = Number(leg.thuTu);
          if (Number.isInteger(ord) && ord > 0) {
            counts.set(ord, (counts.get(ord) || 0) + 1);
          }
        }
      }
    }
    const dups = new Set();
    for (const [ord, cnt] of counts.entries()) {
      if (cnt > 1) dups.add(ord);
    }
    return dups;
  }, [isAccessoryCategory, accessorySlot, activeVariantColors, colorSlots, legacyImages]);

  const filteredLibraryImages = useMemo(() => {
    const kw = pickerSearch.trim().toLowerCase();
    return imgLibrary.filter((p) => {
      if (pickerFolder !== 'all' && !p.toLowerCase().startsWith(`/img/${pickerFolder}/`)) {
        return false;
      }
      if (kw && !p.toLowerCase().includes(kw)) {
        return false;
      }
      return true;
    });
  }, [imgLibrary, pickerFolder, pickerSearch]);

  const showToast = (msg) => {
    setNotice(msg);
  };

  useEffect(() => {
    if (!notice) return undefined;
    const t = setTimeout(() => setNotice(''), 3800);
    return () => clearTimeout(t);
  }, [notice]);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({
      page: String(page),
      limit: String(pageLimit),
      status: statusFilter,
      sort: sortBy,
    });
    if (search.trim()) params.set('search', search.trim());
    if (selectedCategory) params.set('categoryId', String(selectedCategory));

    try {
      const data = await adminFetch(`/api/admin/products?${params}`);
      setStats(data.stats);
      setLowStockProducts(data.lowStockProducts || []);
      setCategories(data.categories || []);
      setSizes(data.sizes || []);
      setColors(data.colors || []);
      setProducts(data.products || []);
      setPagination(data.pagination);
      setError('');
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        onLogout?.();
        return;
      }
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [page, pageLimit, search, selectedCategory, statusFilter, sortBy, onLogout]);

  useEffect(() => {
    const timer = setTimeout(fetchProducts, 180);
    return () => clearTimeout(timer);
  }, [fetchProducts]);

  const handleToggleFeatured = async (e, product) => {
    e.stopPropagation();
    const nextValue = !product.NoiBat;

    setProducts((prev) =>
      prev.map((p) =>
        p.MaSanPham === product.MaSanPham ? { ...p, NoiBat: nextValue } : p
      )
    );

    try {
      await adminFetch(`/api/admin/products/${product.MaSanPham}/featured`, {
        method: 'PATCH',
        body: JSON.stringify({ noiBat: nextValue }),
      });
    } catch {
      fetchProducts();
    }
  };

  const ensureImageLibraryLoaded = async () => {
    if (imgLibrary.length > 0) return;
    try {
      const lib = await adminFetch('/api/admin/products/img-library');
      setImgLibrary(lib.images || []);
    } catch {
      // Không chặn mở modal nếu thư viện ảnh chưa đọc được
    }
  };

  const makeDefaultVariantRow = () => ({
    key: `v-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    maBienThe: null,
    maMauSac: formColors[0]?.MaMauSac ? String(formColors[0].MaMauSac) : '',
    maKichThuoc: sizes[0]?.MaKichThuoc ? String(sizes[0].MaKichThuoc) : '',
    soLuongTon: '10',
  });

  const openCreateModal = () => {
    const defaultCat = leafCategories[0];
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      maDanhMuc: defaultCat?.MaDanhMuc ? String(defaultCat.MaDanhMuc) : '',
      hoTroIn: Boolean(defaultCat?.printEligible),
    });
    setVariantRows([makeDefaultVariantRow()]);
    setColorSlots({});
    setAccessorySlot({ maAnh: null, duongDan: '', thuTu: '1' });
    setLegacyImages([]);
    setDefaultColorId(formColors[0]?.MaMauSac ? String(formColors[0].MaMauSac) : '');
    setPickerTarget(null);
    setFormError('');
    setModalOpen(true);
    ensureImageLibraryLoaded();
  };

  const openEditModal = async (product) => {
    const matchedCat = categories.find(
      (c) => Number(c.MaDanhMuc) === Number(product.MaDanhMuc)
    );
    const safeCatId = matchedCat?.isLeaf
      ? String(product.MaDanhMuc)
      : leafCategories[0]?.MaDanhMuc
        ? String(leafCategories[0].MaDanhMuc)
        : '';
    const accessory = Boolean(matchedCat?.isAccessory);

    setEditingId(product.MaSanPham);
    setForm({
      maDanhMuc: safeCatId,
      maHienThi: product.MaHienThi,
      tenSanPham: product.TenSanPham,
      moTa: product.MoTa || '',
      giaBan: String(product.GiaBan),
      hoTroIn: Boolean(product.HoTroIn && (matchedCat?.printEligible ?? false)),
      noiBat: product.NoiBat,
      dangKinhDoanh: product.DangKinhDoanh,
    });
    setVariantRows([]);
    setColorSlots({});
    setAccessorySlot({ maAnh: null, duongDan: '', thuTu: '1' });
    setLegacyImages([]);
    setDefaultColorId('');
    setPickerTarget(null);
    setFormError('');
    setModalOpen(true);
    ensureImageLibraryLoaded();

    setVariantsLoading(true);
    setImagesLoading(true);
    try {
      const [varData, imgData] = await Promise.all([
        adminFetch(`/api/admin/products/${product.MaSanPham}/variants`),
        adminFetch(`/api/admin/products/${product.MaSanPham}/images`),
      ]);
      const loadedVariants = (varData.variants || []).map((v) => ({
        key: `db-${v.MaBienThe}`,
        maBienThe: v.MaBienThe,
        maMauSac: String(v.MaMauSac),
        maKichThuoc: String(v.MaKichThuoc),
        soLuongTon: String(v.SoLuongTon),
      }));
      setVariantRows(loadedVariants);

      const loadedImgs = imgData.images || [];
      if (accessory) {
        const first = loadedImgs[0];
        setAccessorySlot({
          maAnh: first?.MaAnh ?? null,
          duongDan: first?.DuongDan || '',
          thuTu: String(first?.ThuTu || 1),
        });
      } else {
        const nextSlots = {};
        const nextLegacy = [];
        let detectedDefaultColor = '';

        for (const img of loadedImgs) {
          if (img.MaMauSac !== null && img.MaMauSac !== undefined) {
            const face = img.MatAnh || 'truoc';
            nextSlots[`${img.MaMauSac}_${face}`] = {
              maAnh: img.MaAnh,
              maMauSac: String(img.MaMauSac),
              matAnh: face,
              duongDan: img.DuongDan,
              thuTu: String(img.ThuTu),
            };
            if (!detectedDefaultColor && face === 'truoc' && Number(img.ThuTu) === 1) {
              detectedDefaultColor = String(img.MaMauSac);
            }
          } else {
            nextLegacy.push({
              key: `leg-${img.MaAnh}`,
              maAnh: img.MaAnh,
              duongDan: img.DuongDan,
              thuTu: String(img.ThuTu),
            });
          }
        }

        if (!detectedDefaultColor) {
          const firstColorVar = loadedVariants.find((v) => allowedColorMap.has(v.maMauSac));
          detectedDefaultColor = firstColorVar?.maMauSac || '';
        }

        setColorSlots(nextSlots);
        setLegacyImages(nextLegacy);
        setDefaultColorId(detectedDefaultColor);
      }
    } catch (err) {
      setFormError(err.message);
    } finally {
      setVariantsLoading(false);
      setImagesLoading(false);
    }
  };

  const getActiveUsedOrders = (slotsMap, legList, excludeSlotKey = null) => {
    const used = new Set();
    for (const col of activeVariantColors) {
      for (const face of IMAGE_FACES) {
        const k = `${col.MaMauSac}_${face.key}`;
        if (k === excludeSlotKey) continue;
        const s = slotsMap[k];
        if (s?.duongDan?.trim()) {
          const n = Number(s.thuTu);
          if (Number.isInteger(n) && n > 0) used.add(n);
        }
      }
    }
    for (const leg of legList) {
      if (leg.duongDan?.trim()) {
        const n = Number(leg.thuTu);
        if (Number.isInteger(n) && n > 0) used.add(n);
      }
    }
    return used;
  };

  const applyColorSlotPath = (colorId, face, nextPath) => {
    const slotKey = `${colorId}_${face}`;
    const isDefFront =
      String(colorId) === String(effectiveDefaultColorId) && face === 'truoc';

    setColorSlots((prev) => {
      const next = { ...prev };
      const cur = next[slotKey] || {
        maAnh: null,
        maMauSac: String(colorId),
        matAnh: face,
        duongDan: '',
        thuTu: '',
      };

      const trimmed = nextPath;
      if (!trimmed.trim()) {
        next[slotKey] = { ...cur, maAnh: null, duongDan: '', thuTu: '' };
        return next;
      }

      if (isDefFront) {
        // Giải phóng thứ tự 1 nếu có ảnh khác đang giữ để tránh trùng
        const usedAll = getActiveUsedOrders(next, legacyImages, slotKey);
        usedAll.add(1);
        for (const col of activeVariantColors) {
          for (const f of IMAGE_FACES) {
            const k = `${col.MaMauSac}_${f.key}`;
            if (k !== slotKey && next[k]?.duongDan?.trim() && Number(next[k].thuTu) === 1) {
              const freed = getNextFreeOrder(usedAll, 2);
              usedAll.add(freed);
              next[k] = { ...next[k], thuTu: String(freed) };
            }
          }
        }
        next[slotKey] = { ...cur, duongDan: trimmed, thuTu: '1' };
        return next;
      }

      const used = getActiveUsedOrders(next, legacyImages, slotKey);
      let ord = Number(cur.thuTu);
      if (!Number.isInteger(ord) || ord < 1 || used.has(ord) || (effectiveDefaultColorId && ord === 1)) {
        ord = getNextFreeOrder(used, effectiveDefaultColorId ? 2 : 1);
      }
      next[slotKey] = { ...cur, duongDan: trimmed, thuTu: String(ord) };
      return next;
    });
  };

  const handleSetDefaultColor = (colorId) => {
    const nextDefId = String(colorId);
    setDefaultColorId(nextDefId);

    const defFrontKey = `${nextDefId}_truoc`;
    setColorSlots((prev) => {
      const next = { ...prev };
      const defSlot = next[defFrontKey];
      if (!defSlot?.duongDan?.trim()) return next;

      const oldOrder = Number(defSlot.thuTu);
      const used = getActiveUsedOrders(next, legacyImages, defFrontKey);
      used.add(1);

      for (const col of activeVariantColors) {
        for (const f of IMAGE_FACES) {
          const k = `${col.MaMauSac}_${f.key}`;
          if (k !== defFrontKey && next[k]?.duongDan?.trim() && Number(next[k].thuTu) === 1) {
            const replacement =
              Number.isInteger(oldOrder) && oldOrder > 1 && !used.has(oldOrder)
                ? oldOrder
                : getNextFreeOrder(used, 2);
            used.add(replacement);
            next[k] = { ...next[k], thuTu: String(replacement) };
          }
        }
      }
      next[defFrontKey] = { ...defSlot, thuTu: '1' };
      return next;
    });
  };

  const handleUploadSlotImage = async (e, target) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const slotId = target.mode === 'accessory' ? 'accessory' : `${target.colorId}_${target.face}`;
    setUploadingSlotKey(slotId);
    setFormError('');
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await adminUpload('/api/admin/products/upload-image', fd);
      if (target.mode === 'accessory') {
        setAccessorySlot((prev) => ({
          ...prev,
          duongDan: res.url,
          thuTu: prev.thuTu || '1',
        }));
      } else {
        applyColorSlotPath(target.colorId, target.face, res.url);
      }
    } catch (err) {
      setFormError(err.message);
    } finally {
      setUploadingSlotKey('');
    }
  };

  const handleAssignLegacyToColor = (legKey, targetColorId) => {
    if (!targetColorId) return;
    const targetLeg = legacyImages.find((l) => l.key === legKey);
    if (!targetLeg) return;
    setLegacyImages((prev) => prev.filter((l) => l.key !== legKey));
    applyColorSlotPath(targetColorId, 'truoc', targetLeg.duongDan);
  };

  const handleRemoveLegacyImage = (legKey) => {
    setLegacyImages((prev) => prev.filter((l) => l.key !== legKey));
  };

  const handleAddVariantRow = () => {
    setVariantRows((prev) => {
      // Tìm cặp màu x size chưa dùng trong 3 màu chuẩn (Trắng, Đen, Be)
      const used = new Set(prev.map((r) => `${r.maMauSac}-${r.maKichThuoc}`));
      let nextColor = formColors[0]?.MaMauSac ? String(formColors[0].MaMauSac) : '';
      let nextSize = sizes[0]?.MaKichThuoc ? String(sizes[0].MaKichThuoc) : '';
      outer: for (const sz of sizes) {
        for (const cl of formColors) {
          const pair = `${cl.MaMauSac}-${sz.MaKichThuoc}`;
          if (!used.has(pair)) {
            nextColor = String(cl.MaMauSac);
            nextSize = String(sz.MaKichThuoc);
            break outer;
          }
        }
      }
      return [
        ...prev,
        {
          key: `v-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          maBienThe: null,
          maMauSac: nextColor,
          maKichThuoc: nextSize,
          soLuongTon: '10',
        },
      ];
    });
  };

  const handleUpdateVariantRow = (key, field, value) => {
    setVariantRows((prev) =>
      prev.map((r) => (r.key === key ? { ...r, [field]: value } : r))
    );
  };

  const handleRemoveVariantRow = (key) => {
    setVariantRows((prev) => prev.filter((r) => r.key !== key));
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    setFormError('');

    const seenPairs = new Set();
    for (let i = 0; i < variantRows.length; i += 1) {
      const r = variantRows[i];
      if (!r.maMauSac || !r.maKichThuoc) {
        setFormError(`Biến thể dòng ${i + 1}: Vui lòng chọn đầy đủ Màu sắc và Kích cỡ.`);
        return;
      }
      const pair = `${r.maMauSac}-${r.maKichThuoc}`;
      if (seenPairs.has(pair)) {
        setFormError('Không thể có 2 dòng biến thể trùng cùng Màu sắc và Kích cỡ.');
        return;
      }
      seenPairs.add(pair);
    }

    if (duplicateOrders.size > 0) {
      setFormError(
        `Thứ tự ảnh bị trùng (${Array.from(duplicateOrders).join(', ')}). Mỗi ảnh của cùng sản phẩm phải có thứ tự khác nhau.`
      );
      return;
    }

    const imagesPayload = [];
    if (isAccessoryCategory) {
      if (accessorySlot.duongDan.trim()) {
        const ord = Number(accessorySlot.thuTu);
        if (!Number.isInteger(ord) || ord < 1) {
          setFormError('Thứ tự ảnh phụ kiện phải là số nguyên dương (>= 1).');
          return;
        }
        imagesPayload.push({
          maAnh: accessorySlot.maAnh || undefined,
          maMauSac: null,
          matAnh: 'truoc',
          duongDan: accessorySlot.duongDan.trim(),
          thuTu: ord,
        });
      }
    } else {
      for (const col of activeVariantColors) {
        for (const face of IMAGE_FACES) {
          const slot = colorSlots[`${col.MaMauSac}_${face.key}`];
          if (!slot?.duongDan?.trim()) continue;
          const isDefFront =
            String(col.MaMauSac) === String(effectiveDefaultColorId) && face.key === 'truoc';
          const ord = isDefFront ? 1 : Number(slot.thuTu);
          if (!Number.isInteger(ord) || ord < 1) {
            setFormError(
              `Ảnh ${col.TenMau} (${face.label}): Thứ tự phải là số nguyên dương (>= 1).`
            );
            return;
          }
          imagesPayload.push({
            maAnh: slot.maAnh || undefined,
            maMauSac: Number(col.MaMauSac),
            matAnh: face.key,
            duongDan: slot.duongDan.trim(),
            thuTu: ord,
          });
        }
      }

      for (const leg of legacyImages) {
        if (!leg.duongDan?.trim()) continue;
        const ord = Number(leg.thuTu);
        if (!Number.isInteger(ord) || ord < 1) {
          setFormError('Thứ tự ảnh cũ phải là số nguyên dương (>= 1).');
          return;
        }
        imagesPayload.push({
          maAnh: leg.maAnh,
          maMauSac: null,
          matAnh: 'truoc',
          duongDan: leg.duongDan.trim(),
          thuTu: ord,
        });
      }
    }

    setSaving(true);
    const path = editingId
      ? `/api/admin/products/${editingId}`
      : '/api/admin/products';
    const method = editingId ? 'PUT' : 'POST';

    try {
      const res = await adminFetch(path, {
        method,
        body: JSON.stringify({
          ...form,
          maDanhMuc: Number(form.maDanhMuc),
          giaBan: Number(form.giaBan),
          hoTroIn: isPrintAllowed ? form.hoTroIn : false,
          images: imagesPayload,
          defaultColorId:
            !isAccessoryCategory && effectiveDefaultColorId
              ? Number(effectiveDefaultColorId)
              : null,
          variants: variantRows.map((r) => ({
            maBienThe: r.maBienThe || undefined,
            maMauSac: Number(r.maMauSac),
            maKichThuoc: Number(r.maKichThuoc),
            soLuongTon: Math.max(0, Number(r.soLuongTon) || 0),
          })),
        }),
      });
      setModalOpen(false);
      showToast(res.message || 'Đã lưu');
      fetchProducts();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await adminFetch(`/api/admin/products/${deleteTarget.MaSanPham}`, {
        method: 'DELETE',
      });
      setDeleteTarget(null);
      showToast(res.message || 'Đã cập nhật sản phẩm');
      fetchProducts();
    } catch (err) {
      setError(err.message);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const startItem =
    pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1;
  const endItem = Math.min(pagination.page * pagination.limit, pagination.total);
  const pageList = buildPageNumbers(pagination.page, pagination.totalPages);

  return (
    <AdminLayout
      activeMenu="products"
      adminUser={adminUser}
      onSelectMenu={onNavigate}
      onLogout={onLogout}
      onBackToStore={onBackToStore}
      searchQuery={search}
      onSearchChange={(val) => {
        setSearch(val);
        setPage(1);
      }}
    >
      {/* Tiêu đề & 3 thẻ KPI */}
      <div className="ap-header-bar">
        <div>
          <p className="ap-eyebrow">
            KHO LƯU TRỮ THIẾT KẾ / <span>BỘ SƯU TẬP GARMENTS</span>
          </p>
          <h1 className="aura-page-title">Quản lý sản phẩm</h1>
          <p className="ap-subtitle">
            Toàn bộ định danh trang phục, biến thể kích cỡ/màu sắc, tồn kho và thiết lập in ấn DTG.
          </p>
        </div>

        <div className="ap-kpi-strip">
          <div className="ap-kpi-mini">
            <p className="ap-kpi-mini-label">TỔNG SẢN PHẨM</p>
            <p className="ap-kpi-mini-value">{formatNumber(stats.tongSanPham)}</p>
          </div>
          <div className="ap-kpi-mini">
            <p className="ap-kpi-mini-label">HỖ TRỢ IN DTG</p>
            <p className="ap-kpi-mini-value">{formatNumber(stats.hoTroIn)}</p>
          </div>
          <button
            type="button"
            className={`ap-kpi-mini ap-kpi-btn ${statusFilter === 'out_of_stock' ? 'active' : ''}`}
            onClick={() => {
              setStatusFilter((prev) =>
                prev === 'out_of_stock' ? 'all' : 'out_of_stock'
              );
              setPage(1);
            }}
            title="Bấm để lọc các sản phẩm hết hàng (gồm cả sản phẩm chưa có biến thể)"
          >
            <p className="ap-kpi-mini-label">HẾT HÀNG</p>
            <p className="ap-kpi-mini-value danger">
              {String(stats.hetHang).padStart(2, '0')}
            </p>
          </button>
        </div>
      </div>

      {/* Thanh tìm kiếm & lọc */}
      <section className="ap-toolbar">
        <div className="ap-toolbar-top">
          <div className="ap-search-field">
            <Search size={15} className="ap-search-icon" />
            <input
              type="text"
              className="ap-search-input"
              placeholder="Tìm kiếm theo mã SKU, tên sản phẩm, danh mục..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <button type="button" className="ap-add-btn" onClick={openCreateModal}>
            <Plus size={15} strokeWidth={2.2} />
            <span>THÊM SẢN PHẨM MỚI</span>
          </button>
        </div>

        <div className="ap-toolbar-bottom">
          <div className="ap-category-tabs">
            <button
              type="button"
              className={`ap-cat-pill ${selectedCategory === null ? 'active' : ''}`}
              onClick={() => {
                setSelectedCategory(null);
                setPage(1);
              }}
            >
              Tất cả ({stats.tongSanPham})
            </button>

            {categories
              .filter((cat) => cat.MaDanhMucCha === null)
              .map((cat) => (
                <button
                  key={cat.MaDanhMuc}
                  type="button"
                  className={`ap-cat-pill ${
                    selectedCategory === cat.MaDanhMuc ? 'active' : ''
                  }`}
                  onClick={() => {
                    setSelectedCategory(cat.MaDanhMuc);
                    setPage(1);
                  }}
                >
                  {cat.TenDanhMuc} ({cat.soSanPham})
                </button>
              ))}

            {selectedCategory !== null &&
              categories.some(
                (c) =>
                  c.MaDanhMuc === selectedCategory && c.MaDanhMucCha !== null
              ) && (() => {
                const sub = categories.find(
                  (c) => c.MaDanhMuc === selectedCategory
                );
                return (
                  <span className="ap-cat-pill active">
                    {sub.ParentName} · {sub.TenDanhMuc} ({sub.soSanPham})
                  </span>
                );
              })()}
          </div>

          <div className="ap-filter-controls">
            <div className="ap-status-filter">
              <span className="ap-status-label">TRẠNG THÁI:</span>
              <select
                className="ap-status-select"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="all">Tất cả trạng thái</option>
                <option value="selling">Đang bán</option>
                <option value="low_stock">Sắp hết (≤ 5)</option>
                <option value="out_of_stock">Hết hàng</option>
                <option value="hidden">Tạm ẩn</option>
              </select>
            </div>

            <div className="ap-status-filter">
              <span className="ap-status-label">SẮP XẾP:</span>
              <select
                className="ap-status-select"
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value);
                  setPage(1);
                }}
              >
                <option value="newest">Mới nhất</option>
                <option value="price_asc">Giá: Thấp → Cao</option>
                <option value="price_desc">Giá: Cao → Thấp</option>
                <option value="stock_asc">Tồn kho: Thấp → Cao</option>
                <option value="stock_desc">Tồn kho: Cao → Thấp</option>
              </select>
            </div>
          </div>
        </div>
      </section>

      {notice && (
        <div className="ap-toast-success">
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <CheckCircle2 size={16} />
            <span>{notice}</span>
          </div>
          <button
            type="button"
            className="ap-alert-close"
            onClick={() => setNotice('')}
            aria-label="Đóng thông báo"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {error && (
        <div className="aura-login-error" style={{ marginBottom: 16 }}>
          {error}
        </div>
      )}

      {/* Bảng danh sách sản phẩm */}
      <section className="aura-card">
        <div className="aura-table-wrap">
          <table className="aura-table ap-table">
            <thead>
              <tr>
                <th>#</th>
                <th>ẢNH</th>
                <th>TÊN SẢN PHẨM &amp; SKU</th>
                <th>DANH MỤC</th>
                <th>GIÁ NIÊM YẾT</th>
                <th>TỒN KHO</th>
                <th>HỖ TRỢ IN</th>
                <th>NỔI BẬT</th>
                <th>TRẠNG THÁI</th>
                <th>THAO TÁC</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={10} className="aura-empty-cell">
                    Đang tải danh sách sản phẩm...
                  </td>
                </tr>
              ) : products.length === 0 ? (
                <tr>
                  <td colSpan={10} className="aura-empty-cell">
                    Không có sản phẩm nào phù hợp với bộ lọc hiện tại.
                  </td>
                </tr>
              ) : (
                products.map((product, idx) => {
                  const rowNum = String(startItem + idx).padStart(2, '0');
                  const statusMeta =
                    STATUS_BADGE[product.TrangThai] || STATUS_BADGE.DANG_BAN;
                  const stockCount = Number(product.TongTonKho || 0);
                  const imgUrl = resolveImageUrl(product.AnhDaiDien);

                  return (
                    <tr
                      key={product.MaSanPham}
                      className="ap-row-clickable"
                      onClick={() => openEditModal(product)}
                      title="Bấm để chỉnh sửa sản phẩm"
                    >
                      <td className="ap-index">{rowNum}</td>
                      <td>
                        <div className="ap-thumb">
                          {imgUrl ? (
                            <img src={imgUrl} alt={product.TenSanPham} />
                          ) : (
                            <ImageOff size={18} />
                          )}
                        </div>
                      </td>
                      <td>
                        <div className="ap-prod-name">{product.TenSanPham}</div>
                        <div className="ap-prod-sku">{product.MaHienThi}</div>
                        <span className="ap-variant-chip">
                          {product.SoBienThe > 0
                            ? `${product.SoMau} Màu / ${product.SoKichCo} Kích cỡ`
                            : 'Chưa có biến thể'}
                        </span>
                      </td>
                      <td>
                        <span className="ap-cat-badge">
                          {product.TenDanhMucCha
                            ? `${product.TenDanhMucCha} · ${product.TenDanhMuc}`
                            : product.TenDanhMuc}
                        </span>
                      </td>
                      <td className="ap-price-cell">
                        {formatNumber(product.GiaBan)}
                        <span className="ap-price-unit">VND</span>
                      </td>
                      <td>
                        {stockCount === 0 ? (
                          <span className="ap-inv-pill out">0 · Hết hàng</span>
                        ) : stockCount <= 5 ? (
                          <span className="ap-inv-pill low">{stockCount} · Sắp hết</span>
                        ) : (
                          <span className="ap-inv-pill ok">{formatNumber(stockCount)}</span>
                        )}
                      </td>
                      <td>
                        {product.HoTroIn ? (
                          <span className="ap-print-pill dtg">• IN DTG &amp; LỤA</span>
                        ) : (
                          <span className="ap-print-dash">—</span>
                        )}
                      </td>
                      <td>
                        <button
                          type="button"
                          className={`ap-star-btn ${product.NoiBat ? 'active' : ''}`}
                          onClick={(e) => handleToggleFeatured(e, product)}
                          aria-label="Đánh dấu nổi bật"
                        >
                          <Star
                            size={17}
                            fill={product.NoiBat ? '#1d53d4' : 'none'}
                            strokeWidth={1.8}
                          />
                        </button>
                      </td>
                      <td>
                        <span className={`ap-stock-pill ${statusMeta.className}`}>
                          {statusMeta.label}
                        </span>
                      </td>
                      <td>
                        <div
                          className="ap-action-btns"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            className="ap-icon-btn"
                            title="Chỉnh sửa"
                            aria-label={`Chỉnh sửa ${product.TenSanPham}`}
                            onClick={() => openEditModal(product)}
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            type="button"
                            className="ap-icon-btn danger"
                            title="Xóa sản phẩm"
                            aria-label={`Xóa ${product.TenSanPham}`}
                            onClick={() => setDeleteTarget(product)}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Phân trang + chọn số dòng */}
        <div className="ap-pagination">
          <div className="ap-pagination-left">
            <span className="ap-pagination-info">
              Hiển thị <strong>{startItem} - {endItem}</strong> trong tổng số{' '}
              <strong>{pagination.total}</strong> sản phẩm
            </span>

            <label className="ap-limit-picker">
              <span>Hiển thị:</span>
              <select
                className="ap-status-select"
                value={pageLimit}
                onChange={(e) => {
                  setPageLimit(Number(e.target.value));
                  setPage(1);
                }}
              >
                {PAGE_LIMIT_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt} dòng
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="ap-pagination-btns">
            <button
              type="button"
              className="ap-page-btn"
              disabled={pagination.page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft size={14} />
            </button>

            {pageList.map((item, idx) =>
              item === '...' ? (
                <span key={`ellipsis-${idx}`} className="ap-page-ellipsis">
                  ...
                </span>
              ) : (
                <button
                  key={item}
                  type="button"
                  className={`ap-page-btn ${pagination.page === item ? 'active' : ''}`}
                  onClick={() => setPage(item)}
                >
                  {item}
                </button>
              )
            )}

            <button
              type="button"
              className="ap-page-btn"
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
            >
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </section>

      {/* 1 thẻ cảnh báo "Sắp hết hàng" lấy dữ liệu thật */}
      <section className="ap-lowstock-card">
        <div className="ap-lowstock-head">
          <div>
            <p className="ap-info-eyebrow">CẢNH BÁO TỒN KHO THỰC TẾ</p>
            <h3 className="ap-info-title">
              Sản phẩm sắp hết hàng (≤ 5): {stats.sapHetHang} sản phẩm
            </h3>
          </div>
          {stats.sapHetHang > 0 && (
            <button
              type="button"
              className="ap-info-link"
              onClick={() => {
                setStatusFilter('low_stock');
                setPage(1);
              }}
            >
              LỌC DANH SÁCH SẮP HẾT →
            </button>
          )}
        </div>

        {lowStockProducts.length === 0 ? (
          <p className="ap-lowstock-empty">
            Hiện chưa có sản phẩm nào ở ngưỡng tồn kho thấp (1–5 sản phẩm).
          </p>
        ) : (
          <div className="ap-lowstock-list">
            {lowStockProducts.map((item) => (
              <div key={item.MaSanPham} className="ap-lowstock-item">
                <div>
                  <strong>{item.TenSanPham}</strong>
                  <span>
                    {item.MaHienThi} · {item.TenDanhMuc}
                  </span>
                </div>
                <span className="ap-inv-pill low">Còn {item.TongTonKho}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Dialog xác nhận xóa / ẩn sản phẩm */}
      {deleteTarget && (
        <div
          className="aura-modal-backdrop"
          onClick={() => !deleting && setDeleteTarget(null)}
        >
          <div
            className="aura-modal ac-confirm-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="aura-modal-header">
              <h3>Xác nhận xóa sản phẩm</h3>
              <button
                type="button"
                className="aura-icon-btn"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
              >
                <X size={18} />
              </button>
            </div>
            <div className="aura-modal-body">
              <div className="ac-confirm-box">
                <span className="ac-confirm-icon">
                  <AlertTriangle size={20} />
                </span>
                <p>
                  Bạn có chắc chắn muốn xóa sản phẩm{' '}
                  <strong>&ldquo;{deleteTarget.TenSanPham}&rdquo;</strong>? Nếu sản
                  phẩm đã phát sinh đơn hàng, hệ thống sẽ tự động chuyển sang{' '}
                  <strong>Tạm ẩn</strong> để bảo toàn lịch sử đơn; nếu chưa có đơn sẽ
                  xóa vĩnh viễn.
                </p>
              </div>
              <div className="ap-modal-actions">
                <button
                  type="button"
                  className="ap-btn-cancel"
                  disabled={deleting}
                  onClick={() => setDeleteTarget(null)}
                >
                  Hủy
                </button>
                <button
                  type="button"
                  className="ac-btn-danger"
                  disabled={deleting}
                  onClick={handleConfirmDelete}
                >
                  {deleting ? 'Đang xử lý...' : 'Xác nhận'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Thêm / Sửa sản phẩm + Biến thể + Upload ảnh */}
      {modalOpen && (
        <div className="aura-modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="aura-modal ap-modal ap-modal-wide" onClick={(e) => e.stopPropagation()}>
            <div className="aura-modal-header">
              <h3>{editingId ? 'Chỉnh sửa sản phẩm' : 'Thêm sản phẩm mới'}</h3>
              <button
                type="button"
                className="aura-icon-btn"
                onClick={() => setModalOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <form className="aura-modal-body" onSubmit={handleSaveProduct}>
              {formError && <div className="aura-login-error">{formError}</div>}

              <div className="ap-form-grid">
                <div>
                  <label className="ap-field-label">Mã SKU hiển thị *</label>
                  <input
                    className="ap-field-input"
                    placeholder="SKU-AURA-BX01"
                    value={form.maHienThi}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, maHienThi: e.target.value }))
                    }
                    required
                  />
                </div>

                <div>
                  <label className="ap-field-label">Danh mục (chỉ chọn danh mục lá) *</label>
                  <select
                    className="ap-field-select"
                    value={form.maDanhMuc}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      const cat = categories.find(
                        (c) => Number(c.MaDanhMuc) === Number(nextId)
                      );
                      setForm((f) => ({
                        ...f,
                        maDanhMuc: nextId,
                        hoTroIn: cat?.printEligible ? f.hoTroIn : false,
                      }));
                    }}
                    required
                  >
                    <option value="">-- Chọn danh mục --</option>
                    {leafCategories.map((cat) => (
                      <option key={cat.MaDanhMuc} value={cat.MaDanhMuc}>
                        {cat.ParentName
                          ? `${cat.ParentName} — ${cat.TenDanhMuc}`
                          : cat.TenDanhMuc}
                        {!cat.EffectiveHienThi ? ' [Đang ẩn]' : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="ap-form-full">
                  <label className="ap-field-label">Tên sản phẩm *</label>
                  <input
                    className="ap-field-input"
                    placeholder="Áo Thun Boxy Heavyweight 320 GSM"
                    value={form.tenSanPham}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, tenSanPham: e.target.value }))
                    }
                    required
                  />
                </div>

                <div className="ap-form-full">
                  <label className="ap-field-label">Giá niêm yết (VND) *</label>
                  <input
                    type="number"
                    min="1000"
                    step="1000"
                    className="ap-field-input"
                    placeholder="349000"
                    value={form.giaBan}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, giaBan: e.target.value }))
                    }
                    required
                  />
                </div>

                <div className="ap-form-full">
                  <label className="ap-field-label">Mô tả sản phẩm</label>
                  <textarea
                    rows={2}
                    className="ap-field-textarea"
                    placeholder="Chất liệu cotton 320 GSM, form boxy..."
                    value={form.moTa}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, moTa: e.target.value }))
                    }
                  />
                </div>

                {/* Bảng Biến thể Màu / Kích cỡ / Tồn kho */}
                <div className="ap-form-full ap-variants-box">
                  <div className="ap-variants-head">
                    <span className="ap-field-label" style={{ marginBottom: 0 }}>
                      Biến thể (Chỉ chọn Trắng, Đen, Be / Kích cỡ / Tồn kho)
                    </span>
                    <button
                      type="button"
                      className="ap-variant-add-btn"
                      onClick={handleAddVariantRow}
                    >
                      <Plus size={13} />
                      <span>Thêm dòng</span>
                    </button>
                  </div>

                  {variantsLoading ? (
                    <p className="ap-variants-empty">Đang tải danh sách biến thể...</p>
                  ) : variantRows.length === 0 ? (
                    <p className="ap-variants-empty">
                      Chưa có biến thể nào. Sản phẩm không có biến thể sẽ tính là Hết hàng (tồn kho = 0).
                    </p>
                  ) : (
                    <div className="ap-variants-table-wrap">
                      <table className="ap-variants-table">
                        <thead>
                          <tr>
                            <th>Màu sắc</th>
                            <th>Kích cỡ</th>
                            <th>Tồn kho</th>
                            <th />
                          </tr>
                        </thead>
                        <tbody>
                          {variantRows.map((row) => {
                            const isLegacyColor =
                              row.maMauSac && !allowedColorMap.has(String(row.maMauSac));
                            return (
                              <tr key={row.key}>
                                <td>
                                  <select
                                    className="ap-field-select"
                                    value={isLegacyColor ? '' : row.maMauSac}
                                    onChange={(e) =>
                                      handleUpdateVariantRow(row.key, 'maMauSac', e.target.value)
                                    }
                                  >
                                    <option value="">-- Màu --</option>
                                    {formColors.map((c) => (
                                      <option key={c.MaMauSac} value={c.MaMauSac}>
                                        {c.TenMau}
                                      </option>
                                    ))}
                                  </select>
                                  {isLegacyColor && (
                                    <span className="ap-legacy-color-note">
                                      Màu cũ ({allColorNameMap.get(String(row.maMauSac)) || row.maMauSac}) ngoài 3 màu chuẩn — vui lòng chọn Trắng / Đen / Be
                                    </span>
                                  )}
                                </td>
                                <td>
                                  <select
                                    className="ap-field-select"
                                    value={row.maKichThuoc}
                                    onChange={(e) =>
                                      handleUpdateVariantRow(row.key, 'maKichThuoc', e.target.value)
                                    }
                                  >
                                    <option value="">-- Size --</option>
                                    {sizes.map((s) => (
                                      <option key={s.MaKichThuoc} value={s.MaKichThuoc}>
                                        {s.TenKichThuoc}
                                      </option>
                                    ))}
                                  </select>
                                </td>
                                <td>
                                  <input
                                    type="number"
                                    min="0"
                                    className="ap-field-input"
                                    value={row.soLuongTon}
                                    onChange={(e) =>
                                      handleUpdateVariantRow(row.key, 'soLuongTon', e.target.value)
                                    }
                                  />
                                </td>
                                <td>
                                  <button
                                    type="button"
                                    className="ap-icon-btn danger"
                                    title="Xóa dòng biến thể"
                                    onClick={() => handleRemoveVariantRow(row.key)}
                                  >
                                    <Trash2 size={14} />
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* Hình ảnh sản phẩm (theo màu + mặt áo cho áo; 1 ảnh chung cho phụ kiện) */}
                <div className="ap-form-full ap-images-box">
                  <div className="ap-variants-head">
                    <div>
                      <span className="ap-field-label" style={{ marginBottom: 2 }}>
                        {isAccessoryCategory
                          ? 'Hình ảnh phụ kiện (1 ảnh chung, không gắn màu)'
                          : 'Hình ảnh theo màu & mặt áo (Trước / Sau / Zoom)'}
                      </span>
                      <p className="ap-img-subnote">
                        {isAccessoryCategory
                          ? 'Phụ kiện dùng chung một ảnh đại diện từ máy hoặc thư viện public/img.'
                          : 'Chỉ hiện các màu có trong biến thể. Thứ tự ảnh không trùng; mặt trước của màu mặc định đặt thứ tự 1.'}
                      </p>
                    </div>
                  </div>

                  {duplicateOrders.size > 0 && (
                    <div className="ap-img-warn">
                      Trùng thứ tự ảnh: {Array.from(duplicateOrders).join(', ')}. Vui lòng đặt thứ tự khác nhau.
                    </div>
                  )}

                  {imagesLoading ? (
                    <p className="ap-variants-empty">Đang tải danh sách hình ảnh...</p>
                  ) : isAccessoryCategory ? (
                    <div className="ap-img-slot ap-img-slot-single">
                      <div className="ap-img-slot-top">
                        <span className="ap-img-face-label">Ảnh chung phụ kiện</span>
                        <label className="ap-img-order-label">
                          Thứ tự
                          <input
                            type="number"
                            min="1"
                            className={`ap-img-order-input ${
                              duplicateOrders.has(Number(accessorySlot.thuTu)) ? 'invalid' : ''
                            }`}
                            value={accessorySlot.thuTu}
                            onChange={(e) =>
                              setAccessorySlot((prev) => ({ ...prev, thuTu: e.target.value }))
                            }
                          />
                        </label>
                      </div>
                      <div className="ap-img-slot-body">
                        <div className="ap-upload-preview">
                          {accessorySlot.duongDan ? (
                            <img src={resolveImageUrl(accessorySlot.duongDan)} alt="Ảnh phụ kiện" />
                          ) : (
                            <ImageOff size={18} />
                          )}
                        </div>
                        <div className="ap-img-slot-actions">
                          <div className="ap-img-btn-row">
                            <label className="ap-upload-btn">
                              <Upload size={13} />
                              <span>
                                {uploadingSlotKey === 'accessory' ? 'Đang tải...' : 'Tải ảnh'}
                              </span>
                              <input
                                type="file"
                                accept="image/png,image/jpeg,image/webp"
                                hidden
                                disabled={Boolean(uploadingSlotKey)}
                                onChange={(e) =>
                                  handleUploadSlotImage(e, { mode: 'accessory' })
                                }
                              />
                            </label>
                            <button
                              type="button"
                              className="ap-upload-btn"
                              onClick={() => {
                                setPickerFolder('phu-kien');
                                setPickerSearch('');
                                setPickerTarget({
                                  mode: 'accessory',
                                  title: 'Chọn ảnh chung cho phụ kiện',
                                });
                              }}
                            >
                              <FolderOpen size={13} />
                              <span>Chọn public/img</span>
                            </button>
                            {accessorySlot.duongDan && (
                              <button
                                type="button"
                                className="ap-img-clear-btn"
                                title="Xóa ảnh"
                                onClick={() =>
                                  setAccessorySlot({ maAnh: null, duongDan: '', thuTu: '1' })
                                }
                              >
                                <X size={13} />
                              </button>
                            )}
                          </div>
                          <input
                            className="ap-field-input ap-path-input"
                            placeholder="Đường dẫn ảnh (/img/phu-kien/...)"
                            value={accessorySlot.duongDan}
                            onChange={(e) =>
                              setAccessorySlot((prev) => ({
                                ...prev,
                                duongDan: e.target.value,
                                thuTu: prev.thuTu || '1',
                              }))
                            }
                          />
                        </div>
                      </div>
                    </div>
                  ) : activeVariantColors.length === 0 ? (
                    <p className="ap-variants-empty">
                      Chưa có màu hợp lệ trong bảng Biến thể. Vui lòng chọn ít nhất 1 biến thể (Trắng, Đen hoặc Be) để thêm ảnh theo màu.
                    </p>
                  ) : (
                    <div className="ap-img-colors-list">
                      {activeVariantColors.map((col) => {
                        const cid = String(col.MaMauSac);
                        const isDefault = cid === effectiveDefaultColorId;
                        return (
                          <div
                            key={cid}
                            className={`ap-img-color-group ${isDefault ? 'is-default' : ''}`}
                          >
                            <div className="ap-img-color-head">
                              <div className="ap-img-color-title">
                                <span
                                  className="ap-color-dot"
                                  style={{ backgroundColor: col.MaHex }}
                                />
                                <strong>{col.TenMau}</strong>
                              </div>
                              <button
                                type="button"
                                className={`ap-default-color-btn ${isDefault ? 'active' : ''}`}
                                onClick={() => handleSetDefaultColor(cid)}
                              >
                                {isDefault ? '★ Màu mặc định (Trước = TT 1)' : 'Đặt làm mặc định'}
                              </button>
                            </div>

                            <div className="ap-img-faces-grid">
                              {IMAGE_FACES.map((face) => {
                                const slotKey = `${cid}_${face.key}`;
                                const slot = colorSlots[slotKey] || {
                                  duongDan: '',
                                  thuTu: '',
                                };
                                const isDefFront = isDefault && face.key === 'truoc';
                                const displayOrder = isDefFront && slot.duongDan ? '1' : slot.thuTu;
                                const isOrderDup =
                                  Boolean(slot.duongDan?.trim()) &&
                                  duplicateOrders.has(Number(displayOrder));

                                return (
                                  <div key={slotKey} className="ap-img-slot">
                                    <div className="ap-img-slot-top">
                                      <span className="ap-img-face-label">
                                        {face.label}
                                        {isDefFront && (
                                          <em className="ap-img-def-tag">Mặc định</em>
                                        )}
                                      </span>
                                      <label className="ap-img-order-label">
                                        TT
                                        <input
                                          type="number"
                                          min="1"
                                          disabled={isDefFront || !slot.duongDan?.trim()}
                                          title={
                                            isDefFront
                                              ? 'Ảnh mặt trước màu mặc định luôn có thứ tự 1'
                                              : 'Thứ tự hiển thị (không trùng)'
                                          }
                                          className={`ap-img-order-input ${
                                            isOrderDup ? 'invalid' : ''
                                          }`}
                                          value={displayOrder}
                                          onChange={(e) => {
                                            const val = e.target.value;
                                            setColorSlots((prev) => ({
                                              ...prev,
                                              [slotKey]: {
                                                ...(prev[slotKey] || {
                                                  maAnh: null,
                                                  maMauSac: cid,
                                                  matAnh: face.key,
                                                  duongDan: '',
                                                }),
                                                thuTu: val,
                                              },
                                            }));
                                          }}
                                        />
                                      </label>
                                    </div>

                                    <div className="ap-img-slot-preview-box">
                                      {slot.duongDan ? (
                                        <img
                                          src={resolveImageUrl(slot.duongDan)}
                                          alt={`${col.TenMau} ${face.label}`}
                                        />
                                      ) : (
                                        <div className="ap-img-empty-ph">
                                          <ImageOff size={18} />
                                          <span>Chưa có ảnh</span>
                                        </div>
                                      )}
                                      {slot.duongDan && (
                                        <button
                                          type="button"
                                          className="ap-img-corner-clear"
                                          title="Xóa ảnh ô này"
                                          onClick={() => applyColorSlotPath(cid, face.key, '')}
                                        >
                                          <X size={12} />
                                        </button>
                                      )}
                                    </div>

                                    <div className="ap-img-btn-row">
                                      <label className="ap-upload-btn ap-upload-btn-sm">
                                        <Upload size={12} />
                                        <span>
                                          {uploadingSlotKey === slotKey ? 'Đang tải...' : 'Upload'}
                                        </span>
                                        <input
                                          type="file"
                                          accept="image/png,image/jpeg,image/webp"
                                          hidden
                                          disabled={Boolean(uploadingSlotKey)}
                                          onChange={(e) =>
                                            handleUploadSlotImage(e, {
                                              mode: 'color',
                                              colorId: cid,
                                              face: face.key,
                                            })
                                          }
                                        />
                                      </label>
                                      <button
                                        type="button"
                                        className="ap-upload-btn ap-upload-btn-sm"
                                        onClick={() => {
                                          setPickerFolder('all');
                                          setPickerSearch('');
                                          setPickerTarget({
                                            mode: 'color',
                                            colorId: cid,
                                            face: face.key,
                                            title: `Chọn ảnh ${col.TenMau} — ${face.label}`,
                                          });
                                        }}
                                      >
                                        <FolderOpen size={12} />
                                        <span>Thư viện</span>
                                      </button>
                                    </div>

                                    <input
                                      className="ap-field-input ap-path-input"
                                      placeholder="/img/..."
                                      value={slot.duongDan}
                                      onChange={(e) =>
                                        applyColorSlotPath(cid, face.key, e.target.value)
                                      }
                                    />
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {!isAccessoryCategory && legacyImages.length > 0 && (
                    <div className="ap-legacy-imgs-box">
                      <p className="ap-legacy-imgs-title">
                        Ảnh cũ chưa gắn màu (tương thích dữ liệu cũ):
                      </p>
                      {legacyImages.map((leg) => (
                        <div key={leg.key} className="ap-legacy-img-row">
                          <div className="ap-upload-preview">
                            <img src={resolveImageUrl(leg.duongDan)} alt="Ảnh cũ" />
                          </div>
                          <div className="ap-legacy-img-meta">
                            <span className="ap-legacy-path">{leg.duongDan}</span>
                            <div className="ap-legacy-actions">
                              <label className="ap-img-order-label">
                                TT
                                <input
                                  type="number"
                                  min="1"
                                  className={`ap-img-order-input ${
                                    duplicateOrders.has(Number(leg.thuTu)) ? 'invalid' : ''
                                  }`}
                                  value={leg.thuTu}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setLegacyImages((prev) =>
                                      prev.map((x) =>
                                        x.key === leg.key ? { ...x, thuTu: val } : x
                                      )
                                    );
                                  }}
                                />
                              </label>
                              <select
                                className="ap-field-select ap-legacy-assign-select"
                                value=""
                                onChange={(e) => handleAssignLegacyToColor(leg.key, e.target.value)}
                              >
                                <option value="">Gán vào mặt trước màu...</option>
                                {activeVariantColors.map((c) => (
                                  <option key={c.MaMauSac} value={c.MaMauSac}>
                                    {c.TenMau}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                className="ap-img-clear-btn"
                                title="Xóa ảnh cũ này"
                                onClick={() => handleRemoveLegacyImage(leg.key)}
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="ap-form-full ap-checkbox-row">
                  {isPrintAllowed && (
                    <label className="ap-checkbox-label">
                      <input
                        type="checkbox"
                        checked={form.hoTroIn}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, hoTroIn: e.target.checked }))
                        }
                      />
                      Hỗ trợ in DTG &amp; Lụa
                    </label>
                  )}

                  <label className="ap-checkbox-label">
                    <input
                      type="checkbox"
                      checked={form.noiBat}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, noiBat: e.target.checked }))
                      }
                    />
                    Sản phẩm nổi bật
                  </label>

                  <label className="ap-checkbox-label">
                    <input
                      type="checkbox"
                      checked={form.dangKinhDoanh}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, dangKinhDoanh: e.target.checked }))
                      }
                    />
                    Đang bán (bỏ chọn để Tạm ẩn)
                  </label>
                </div>
              </div>

              <div className="ap-modal-actions">
                <button
                  type="button"
                  className="ap-btn-cancel"
                  onClick={() => setModalOpen(false)}
                >
                  Hủy
                </button>
                <button type="submit" className="ap-btn-save" disabled={saving}>
                  {saving ? 'Đang lưu...' : editingId ? 'Lưu thay đổi' : 'Tạo sản phẩm'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal chọn ảnh có sẵn trong public/img */}
      {pickerTarget && (
        <div className="aura-modal-backdrop ap-picker-backdrop" onClick={() => setPickerTarget(null)}>
          <div className="aura-modal ap-picker-modal" onClick={(e) => e.stopPropagation()}>
            <div className="aura-modal-header">
              <h3>{pickerTarget.title || 'Chọn ảnh từ thư viện public/img'}</h3>
              <button
                type="button"
                className="aura-icon-btn"
                onClick={() => setPickerTarget(null)}
              >
                <X size={18} />
              </button>
            </div>
            <div className="aura-modal-body">
              <div className="ap-picker-toolbar">
                <div className="ap-picker-search">
                  <Search size={14} />
                  <input
                    placeholder="Tìm tên tệp hoặc thư mục (vd: ao_thun, be, polo)..."
                    value={pickerSearch}
                    onChange={(e) => setPickerSearch(e.target.value)}
                  />
                </div>
                <div className="ap-picker-folders">
                  {PICKER_FOLDERS.map((f) => (
                    <button
                      key={f.key}
                      type="button"
                      className={`ap-picker-chip ${pickerFolder === f.key ? 'active' : ''}`}
                      onClick={() => setPickerFolder(f.key)}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {filteredLibraryImages.length === 0 ? (
                <p className="ap-variants-empty">
                  Không tìm thấy ảnh phù hợp trong thư mục public/img.
                </p>
              ) : (
                <div className="ap-picker-grid">
                  {filteredLibraryImages.map((imgPath) => (
                    <button
                      key={imgPath}
                      type="button"
                      className="ap-picker-item"
                      onClick={() => {
                        if (pickerTarget.mode === 'accessory') {
                          setAccessorySlot((prev) => ({
                            ...prev,
                            duongDan: imgPath,
                            thuTu: prev.thuTu || '1',
                          }));
                        } else {
                          applyColorSlotPath(pickerTarget.colorId, pickerTarget.face, imgPath);
                        }
                        setPickerTarget(null);
                      }}
                    >
                      <div className="ap-picker-thumb">
                        <img src={resolveImageUrl(imgPath)} alt={imgPath} loading="lazy" />
                      </div>
                      <span className="ap-picker-path">{imgPath}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
