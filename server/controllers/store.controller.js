const { randomInt } = require('crypto');
const pool = require('../db');
const { buildCategoryTree, getDescendantIds } = require('../utils/categoryTree');

function buildVietQrData(phuongThuc, tongThanhToan, maHienThi) {
  if (phuongThuc !== 'QR') return null;
  return {
    bankId: 'MB',
    bankName: 'MBBank (Ngân hàng Quân Đội)',
    accountNo: '0900000001',
    accountName: 'AURA STUDIO',
    amount: tongThanhToan,
    description: maHienThi,
    qrImageUrl: `https://img.vietqr.io/image/MB-0900000001-compact2.png?amount=${tongThanhToan}&addInfo=${encodeURIComponent(maHienThi)}&accountName=AURA%20STUDIO`,
  };
}

// 1. Lấy danh sách sản phẩm hiển thị trên Storefront (ẩn nếu danh mục hoặc danh mục cha đang ẩn)
async function getProducts(req, res) {
  try {
    const categoryId = req.query.categoryId ? Number(req.query.categoryId) : null;
    const categorySlug = (req.query.categorySlug || '').trim();
    const featured = req.query.featured === '1' || req.query.featured === 'true';
    const search = (req.query.search || '').trim();
    const size = (req.query.size || '').trim();
    const colorRaw = (req.query.color || '').trim();
    const minPrice = req.query.minPrice !== undefined && req.query.minPrice !== '' ? Number(req.query.minPrice) : null;
    const maxPrice = req.query.maxPrice !== undefined && req.query.maxPrice !== '' ? Number(req.query.maxPrice) : null;
    const sort = (req.query.sort || 'popular').trim();

    const hasPagingParam = req.query.page !== undefined || req.query.limit !== undefined;
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.max(1, Math.min(48, Number(req.query.limit) || 12));
    const offset = (page - 1) * limit;

    const whereClauses = [
      'sp.DangKinhDoanh = 1',
      'dm.HienThi = 1',
      '(dm.MaDanhMucCha IS NULL OR dmp.HienThi = 1)',
    ];
    const params = [];

    if (categoryId || (categorySlug && categorySlug !== 'all')) {
      const [catRows] = await pool.query(
        `SELECT MaDanhMuc, MaDanhMucCha, TenDanhMuc, Slug, MoTa, ThuTu, HienThi FROM DanhMuc`
      );
      const { flatTree, nodeMap } = buildCategoryTree(catRows, 'order_asc');
      let targetNode = null;
      if (categoryId) {
        targetNode = nodeMap.get(categoryId);
      } else if (categorySlug) {
        targetNode = flatTree.find((c) => c.Slug === categorySlug);
      }

      if (targetNode) {
        if (!targetNode.EffectiveHienThi) {
          return res.json({
            success: true,
            data: [],
            pagination: { page, limit, total: 0, totalPages: 1 },
          });
        }
        const catIds = getDescendantIds(nodeMap, targetNode.MaDanhMuc);
        whereClauses.push(`sp.MaDanhMuc IN (${catIds.map(() => '?').join(',')})`);
        params.push(...catIds);
      } else {
        return res.json({
          success: true,
          data: [],
          pagination: { page, limit, total: 0, totalPages: 1 },
        });
      }
    }

    if (featured) {
      whereClauses.push('sp.NoiBat = 1');
    }

    if (search) {
      whereClauses.push('(sp.TenSanPham LIKE ? OR sp.MaHienThi LIKE ? OR dm.TenDanhMuc LIKE ? OR dmp.TenDanhMuc LIKE ?)');
      const like = `%${search}%`;
      params.push(like, like, like, like);
    }

    if (size) {
      whereClauses.push(
        `EXISTS (
          SELECT 1
          FROM BienTheSanPham b2
          JOIN KichThuoc k2 ON k2.MaKichThuoc = b2.MaKichThuoc
          WHERE b2.MaSanPham = sp.MaSanPham AND b2.DangKinhDoanh = 1 AND k2.TenKichThuoc = ?
        )`
      );
      params.push(size);
    }

    if (colorRaw) {
      const hexList = colorRaw
        .split(',')
        .map((c) => c.trim().toUpperCase())
        .filter(Boolean);
      if (hexList.length > 0) {
        whereClauses.push(
          `EXISTS (
            SELECT 1
            FROM BienTheSanPham b3
            JOIN MauSac m3 ON m3.MaMauSac = b3.MaMauSac
            WHERE b3.MaSanPham = sp.MaSanPham AND b3.DangKinhDoanh = 1 AND UPPER(m3.MaHex) IN (${hexList.map(() => '?').join(',')})
          )`
        );
        params.push(...hexList);
      }
    }

    if (Number.isFinite(minPrice) && minPrice > 0) {
      whereClauses.push('sp.GiaBan >= ?');
      params.push(minPrice);
    }
    if (Number.isFinite(maxPrice) && maxPrice >= 0) {
      whereClauses.push('sp.GiaBan <= ?');
      params.push(maxPrice);
    }

    const whereSql = whereClauses.join(' AND ');

    let orderBySql = 'sp.NoiBat DESC, sp.MaSanPham DESC';
    if (sort === 'newest') orderBySql = 'sp.MaSanPham DESC';
    else if (sort === 'price-asc' || sort === 'price_asc') orderBySql = 'sp.GiaBan ASC, sp.MaSanPham DESC';
    else if (sort === 'price-desc' || sort === 'price_desc') orderBySql = 'sp.GiaBan DESC, sp.MaSanPham DESC';

    const countSql = `
      SELECT COUNT(*) AS total
      FROM SanPham sp
      INNER JOIN DanhMuc dm ON dm.MaDanhMuc = sp.MaDanhMuc
      LEFT JOIN DanhMuc dmp ON dmp.MaDanhMuc = dm.MaDanhMucCha
      WHERE ${whereSql}
    `;

    const sql = `
      SELECT
        sp.MaSanPham,
        sp.MaDanhMuc,
        dm.TenDanhMuc,
        dm.Slug AS CategorySlug,
        dm.MaDanhMucCha,
        dmp.TenDanhMuc AS ParentCategoryName,
        dmp.Slug AS ParentCategorySlug,
        sp.MaHienThi,
        sp.TenSanPham,
        sp.MoTa,
        sp.GiaBan,
        sp.HoTroIn,
        sp.NoiBat,
        anh.DuongDan AS AnhDaiDien,
        COALESCE(bt.TongTonKho, 0) AS TongTonKho,
        COALESCE(bt.SoBienThe, 0) AS SoBienThe,
        bt.SizesList,
        bt.ColorsList
      FROM SanPham sp
      INNER JOIN DanhMuc dm ON dm.MaDanhMuc = sp.MaDanhMuc
      LEFT JOIN DanhMuc dmp ON dmp.MaDanhMuc = dm.MaDanhMucCha
      LEFT JOIN (
        SELECT a1.MaSanPham, a1.DuongDan
        FROM AnhSanPham a1
        INNER JOIN (
          SELECT MaSanPham, MIN(ThuTu) AS MinThuTu
          FROM AnhSanPham
          GROUP BY MaSanPham
        ) a2 ON a1.MaSanPham = a2.MaSanPham AND a1.ThuTu = a2.MinThuTu
      ) anh ON anh.MaSanPham = sp.MaSanPham
      LEFT JOIN (
        SELECT
          b.MaSanPham,
          COUNT(*) AS SoBienThe,
          SUM(b.SoLuongTon) AS TongTonKho,
          GROUP_CONCAT(DISTINCT kt.TenKichThuoc ORDER BY kt.ThuTu SEPARATOR ',') AS SizesList,
          GROUP_CONCAT(DISTINCT ms.MaHex SEPARATOR ',') AS ColorsList
        FROM BienTheSanPham b
        LEFT JOIN KichThuoc kt ON kt.MaKichThuoc = b.MaKichThuoc
        LEFT JOIN MauSac ms ON ms.MaMauSac = b.MaMauSac
        WHERE b.DangKinhDoanh = 1
        GROUP BY b.MaSanPham
      ) bt ON bt.MaSanPham = sp.MaSanPham
      WHERE ${whereSql}
      ORDER BY ${orderBySql}
      ${hasPagingParam ? 'LIMIT ? OFFSET ?' : ''}
    `;

    const queryParams = hasPagingParam ? [...params, limit, offset] : params;
    const [[[countRow]], [products]] = await Promise.all([
      pool.query(countSql, params),
      pool.query(sql, queryParams),
    ]);

    const total = Number(countRow?.total || 0);

    if (products.length === 0) {
      return res.json({
        success: true,
        data: [],
        pagination: {
          page,
          limit: hasPagingParam ? limit : 0,
          total,
          totalPages: hasPagingParam ? Math.max(1, Math.ceil(total / limit)) : 1,
        },
      });
    }

    const productIds = products.map((p) => p.MaSanPham);

    const [colorImageRows] = await pool.query(
      `SELECT
        a.MaSanPham,
        a.MaMauSac,
        ms.TenMau,
        ms.MaHex,
        a.DuongDan
      FROM AnhSanPham a
      INNER JOIN MauSac ms ON ms.MaMauSac = a.MaMauSac
      WHERE a.MaSanPham IN (?) AND a.MaMauSac IS NOT NULL
      ORDER BY
        a.MaSanPham ASC,
        a.MaMauSac ASC,
        CASE WHEN COALESCE(a.MatAnh, 'truoc') = 'truoc' THEN 0 ELSE 1 END ASC,
        a.ThuTu ASC,
        a.MaAnh ASC`,
      [productIds]
    );

    const colorImagesByProduct = new Map();
    const seenProductColor = new Set();
    for (const row of colorImageRows) {
      const key = `${row.MaSanPham}-${row.MaMauSac}`;
      if (seenProductColor.has(key)) continue;
      seenProductColor.add(key);
      if (!colorImagesByProduct.has(row.MaSanPham)) {
        colorImagesByProduct.set(row.MaSanPham, []);
      }
      colorImagesByProduct.get(row.MaSanPham).push({
        maMauSac: row.MaMauSac,
        tenMau: row.TenMau,
        maHex: row.MaHex,
        anh: row.DuongDan,
      });
    }

    const [variantRows] = await pool.query(
      `SELECT
        bt.MaSanPham,
        bt.MaBienThe,
        bt.SKU,
        bt.SoLuongTon,
        kt.TenKichThuoc,
        ms.TenMau,
        ms.MaHex
      FROM BienTheSanPham bt
      JOIN KichThuoc kt ON kt.MaKichThuoc = bt.MaKichThuoc
      JOIN MauSac ms ON ms.MaMauSac = bt.MaMauSac
      WHERE bt.MaSanPham IN (?) AND bt.DangKinhDoanh = 1
      ORDER BY kt.ThuTu ASC, ms.MaMauSac ASC, bt.MaBienThe ASC`,
      [productIds]
    );

    const variantsByProduct = new Map();
    for (const v of variantRows) {
      if (!variantsByProduct.has(v.MaSanPham)) {
        variantsByProduct.set(v.MaSanPham, []);
      }
      variantsByProduct.get(v.MaSanPham).push({
        MaBienThe: v.MaBienThe,
        SKU: v.SKU,
        SoLuongTon: Number(v.SoLuongTon),
        TenKichThuoc: v.TenKichThuoc,
        TenMau: v.TenMau,
        MaHex: v.MaHex,
      });
    }

    res.json({
      success: true,
      data: products.map((p) => ({
        ...p,
        GiaBan: Number(p.GiaBan),
        TongTonKho: Number(p.TongTonKho),
        SoBienThe: Number(p.SoBienThe),
        HetHang: Number(p.TongTonKho) <= 0,
        sizes: p.SizesList ? p.SizesList.split(',').filter(Boolean) : [],
        colors: p.ColorsList ? p.ColorsList.split(',').filter(Boolean) : [],
        colorImages: colorImagesByProduct.get(p.MaSanPham) || [],
        variants: variantsByProduct.get(p.MaSanPham) || [],
      })),
      pagination: {
        page,
        limit: hasPagingParam ? limit : products.length,
        total,
        totalPages: hasPagingParam ? Math.max(1, Math.ceil(total / limit)) : 1,
      },
    });
  } catch (err) {
    console.error('[store.controller > getProducts]', err);
    res.status(500).json({ success: false, message: 'Lỗi tải danh sách sản phẩm', error: err.message });
  }
}

// 2. Chi tiết 1 sản phẩm kèm ảnh, ma trận biến thể Size/Màu/Tồn kho & Mẫu in
async function getProductDetail(req, res) {
  try {
    const productId = Number(req.params.id);
    if (!productId || productId <= 0) {
      return res.status(400).json({ success: false, message: 'Mã sản phẩm không hợp lệ' });
    }

    // Thông tin sản phẩm
    const productSql = `
      SELECT
        sp.MaSanPham,
        sp.MaDanhMuc,
        dm.TenDanhMuc,
        sp.MaHienThi,
        sp.TenSanPham,
        sp.MoTa,
        sp.GiaBan,
        sp.HoTroIn,
        sp.NoiBat,
        sp.DangKinhDoanh
      FROM SanPham sp
      INNER JOIN DanhMuc dm ON dm.MaDanhMuc = sp.MaDanhMuc
      LEFT JOIN DanhMuc dmp ON dmp.MaDanhMuc = dm.MaDanhMucCha
      WHERE sp.MaSanPham = ?
        AND sp.DangKinhDoanh = 1
        AND dm.HienThi = 1
        AND (dm.MaDanhMucCha IS NULL OR dmp.HienThi = 1)
    `;
    const [[product]] = await pool.query(productSql, [productId]);

    if (!product) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy sản phẩm' });
    }

    // Danh sách ảnh sản phẩm
    const imagesSql = `
      SELECT MaAnh, MaMauSac, DuongDan, COALESCE(MatAnh, 'truoc') AS MatAnh, ThuTu
      FROM AnhSanPham
      WHERE MaSanPham = ?
      ORDER BY ThuTu ASC
    `;
    const [images] = await pool.query(imagesSql, [productId]);

    // Danh sách biến thể (Size x Màu) kèm số lượng tồn kho
    const variantsSql = `
      SELECT
        bt.MaBienThe,
        bt.SKU,
        bt.SoLuongTon,
        bt.DangKinhDoanh,
        kt.MaKichThuoc,
        kt.TenKichThuoc,
        kt.ThuTu AS ThuTuSize,
        ms.MaMauSac,
        ms.TenMau,
        ms.MaHex
      FROM BienTheSanPham bt
      JOIN KichThuoc kt ON kt.MaKichThuoc = bt.MaKichThuoc
      JOIN MauSac ms ON ms.MaMauSac = bt.MaMauSac
      WHERE bt.MaSanPham = ? AND bt.DangKinhDoanh = 1
      ORDER BY kt.ThuTu ASC, ms.MaMauSac ASC
    `;
    const [variants] = await pool.query(variantsSql, [productId]);

    // Danh sách vị trí in
    const [printLocations] = await pool.query(
      'SELECT MaViTriIn, MaViTri, TenViTri, LoaiMau FROM ViTriIn ORDER BY MaViTriIn ASC'
    );

    // Danh sách mẫu in PNG trong suốt phục vụ bộ tùy biến
    const [printTemplates] = await pool.query(
      `SELECT MaMauIn, TenMauIn, DuongDanPNG, LoaiMau, NhanKieuIn, ViTriChoPhep, KichThuocPx
       FROM MauIn
       WHERE HienThi = 1
       ORDER BY MaMauIn DESC`
    );

    res.json({
      success: true,
      data: {
        ...product,
        GiaBan: Number(product.GiaBan),
        images,
        variants: variants.map((v) => ({
          ...v,
          SoLuongTon: Number(v.SoLuongTon),
        })),
        printLocations,
        printTemplates,
      },
    });
  } catch (err) {
    console.error('[store.controller > getProductDetail]', err);
    res.status(500).json({ success: false, message: 'Lỗi lấy chi tiết sản phẩm', error: err.message });
  }
}

// 3. Lấy kho mẫu in PNG công khai
async function getTemplates(req, res) {
  try {
    const type = req.query.type; // 'MAU_LON' | 'LOGO'
    let sql = 'SELECT * FROM MauIn WHERE HienThi = 1';
    const params = [];

    if (type) {
      sql += ' AND LoaiMau = ?';
      params.push(type);
    }
    sql += ' ORDER BY MaMauIn DESC';

    const [templates] = await pool.query(sql, params);
    res.json({ success: true, data: templates });
  } catch (err) {
    console.error('[store.controller > getTemplates]', err);
    res.status(500).json({ success: false, message: 'Lỗi tải danh sách mẫu in', error: err.message });
  }
}

// 4. Lấy cây danh mục hiển thị (ẩn cha -> ẩn luôn con)
async function getCategories(req, res) {
  try {
    const sql = `
      SELECT
        dm.MaDanhMuc,
        dm.MaDanhMucCha,
        dm.TenDanhMuc,
        dm.Slug,
        dm.MoTa,
        dm.AnhDaiDien,
        dm.ThuTu,
        dm.HienThi,
        COUNT(DISTINCT CASE WHEN sp.DangKinhDoanh = 1 THEN sp.MaSanPham END) AS DirectProductCount,
        COUNT(DISTINCT CASE WHEN sp.DangKinhDoanh = 1 THEN sp.MaSanPham END) AS DirectActiveProductCount,
        (
          SELECT a.DuongDan
          FROM SanPham sp2
          INNER JOIN AnhSanPham a ON a.MaSanPham = sp2.MaSanPham
          WHERE sp2.MaDanhMuc = dm.MaDanhMuc AND sp2.DangKinhDoanh = 1
          ORDER BY sp2.NoiBat DESC, sp2.MaSanPham ASC, a.ThuTu ASC
          LIMIT 1
        ) AS AnhBia
      FROM DanhMuc dm
      LEFT JOIN SanPham sp ON sp.MaDanhMuc = dm.MaDanhMuc AND sp.DangKinhDoanh = 1
      GROUP BY
        dm.MaDanhMuc,
        dm.MaDanhMucCha,
        dm.TenDanhMuc,
        dm.Slug,
        dm.MoTa,
        dm.AnhDaiDien,
        dm.ThuTu,
        dm.HienThi
      ORDER BY dm.ThuTu ASC, dm.MaDanhMuc ASC
    `;
    const [rows] = await pool.query(sql);
    const { roots, flatTree } = buildCategoryTree(rows, 'order_asc');

    const sanitizeNode = (node) => ({
      MaDanhMuc: node.MaDanhMuc,
      MaDanhMucCha: node.MaDanhMucCha,
      TenDanhMuc: node.TenDanhMuc,
      Slug: node.Slug,
      MoTa: node.MoTa,
      AnhDaiDien: node.AnhDaiDien || node.AnhBia || '',
      ThuTu: node.ThuTu,
      AnhBia: node.AnhDaiDien || node.AnhBia || '',
      ParentName: node.ParentName,
      ParentSlug: node.ParentSlug,
      SoSanPham: node.SoSanPhamHoatDong,
      children: (node.children || [])
        .filter((c) => c.EffectiveHienThi)
        .map(sanitizeNode),
    });

    const visibleTree = roots.filter((r) => r.EffectiveHienThi).map(sanitizeNode);
    const visibleFlat = flatTree
      .filter((c) => c.EffectiveHienThi)
      .map((c) => ({
        MaDanhMuc: c.MaDanhMuc,
        MaDanhMucCha: c.MaDanhMucCha,
        TenDanhMuc: c.TenDanhMuc,
        Slug: c.Slug,
        MoTa: c.MoTa,
        AnhDaiDien: c.AnhDaiDien || c.AnhBia || '',
        ThuTu: c.ThuTu,
        AnhBia: c.AnhDaiDien || c.AnhBia || '',
        ParentName: c.ParentName,
        ParentSlug: c.ParentSlug,
        SoSanPham: c.SoSanPhamHoatDong,
      }));

    res.json({
      success: true,
      data: visibleFlat,
      tree: visibleTree,
    });
  } catch (err) {
    console.error('[store.controller > getCategories]', err);
    res.status(500).json({ success: false, message: 'Lỗi tải danh mục', error: err.message });
  }
}

// 5. Đặt hàng Transaction ACID & Trừ tồn kho & Snapshot in ấn
async function createOrder(req, res) {
  const accountId = req.user?.maTaiKhoan;
  if (!accountId) {
    return res.status(401).json({
      success: false,
      message: 'Vui lòng đăng nhập để tiến hành đặt hàng.',
      code: 'AUTH_REQUIRED',
    });
  }

  const {
    tenNguoiNhan,
    dienThoaiNhan,
    diaChiGiao,
    ghiChu,
    phuongThuc = 'COD',
    maYeuCau: rawMaYeuCau,
    items = [],
  } = req.body;

  if (!String(tenNguoiNhan || '').trim() || !String(dienThoaiNhan || '').trim() || !String(diaChiGiao || '').trim()) {
    return res.status(400).json({
      success: false,
      message: 'Vui lòng cung cấp đầy đủ thông tin giao nhận (Tên, SĐT, Địa chỉ)',
    });
  }

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({
      success: false,
      message: 'Giỏ hàng đang trống. Vui lòng chọn ít nhất 1 sản phẩm để đặt hàng.',
    });
  }

  // Bắt buộc mọi dòng đều có variantId và soLuong hợp lệ
  const requestedQuantities = new Map();
  for (const item of items) {
    const vId = Number(item.variantId);
    const qty = Number(item.soLuong ?? 1);
    if (!Number.isInteger(vId) || vId <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Một hoặc nhiều sản phẩm trong giỏ thiếu biến thể hợp lệ. Vui lòng chọn lại màu/size.',
      });
    }
    if (!Number.isInteger(qty) || qty <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Số lượng sản phẩm phải là số nguyên dương.',
      });
    }
    requestedQuantities.set(vId, (requestedQuantities.get(vId) || 0) + qty);
  }

  const validMethods = ['COD', 'QR'];
  const chosenMethod = validMethods.includes(phuongThuc) ? phuongThuc : 'COD';
  const clientRequestKey = String(rawMaYeuCau || '').trim().slice(0, 80);

  const conn = await pool.getConnection();
  try {
    const [[user]] = await conn.query('SELECT BiKhoa FROM TaiKhoan WHERE MaTaiKhoan = ?', [accountId]);
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Tài khoản không tồn tại hoặc phiên đăng nhập không hợp lệ.',
      });
    }
    if (user.BiKhoa) {
      return res.status(403).json({
        success: false,
        message: 'Tài khoản của bạn đã bị khóa. Vui lòng liên hệ care@aura.vn.',
        code: 'ACCOUNT_LOCKED',
      });
    }

    await conn.beginTransaction();

    // Chống tạo trùng đơn bằng idempotency key từ client
    if (clientRequestKey) {
      const [[existingOrder]] = await conn.query(
        `SELECT MaDonHang, MaHienThi, TenNguoiNhan, DienThoaiNhan, DiaChiGiao,
                PhuongThuc, TienHang, PhiGiaoHang, TongThanhToan
         FROM DonHang
         WHERE MaTaiKhoan = ? AND MaYeuCau = ?
         LIMIT 1 FOR UPDATE`,
        [accountId, clientRequestKey]
      );

      if (existingOrder) {
        await conn.rollback();
        const tongTT = Number(existingOrder.TongThanhToan);
        return res.status(200).json({
          success: true,
          message: 'Đơn hàng của bạn đã được ghi nhận trước đó.',
          data: {
            orderId: existingOrder.MaDonHang,
            maHienThi: existingOrder.MaHienThi,
            tenNguoiNhan: existingOrder.TenNguoiNhan,
            dienThoaiNhan: existingOrder.DienThoaiNhan,
            diaChiGiao: existingOrder.DiaChiGiao,
            phuongThuc: existingOrder.PhuongThuc,
            tienHang: Number(existingOrder.TienHang),
            phiGiaoHang: Number(existingOrder.PhiGiaoHang),
            tongThanhToan: tongTT,
            vietqr: buildVietQrData(existingOrder.PhuongThuc, tongTT, existingOrder.MaHienThi),
          },
        });
      }
    }

    // 2. Khóa dòng tồn kho SELECT ... FOR UPDATE và xác minh số lượng tồn
    for (const [vId, totalReqQty] of requestedQuantities.entries()) {
      const [[variant]] = await conn.query(
        `SELECT bt.MaBienThe, bt.SoLuongTon, bt.DangKinhDoanh,
                sp.DangKinhDoanh AS SpDangKinhDoanh, sp.TenSanPham,
                dm.HienThi AS DmHienThi, dm.MaDanhMucCha, dmp.HienThi AS DmpHienThi,
                kt.TenKichThuoc, ms.TenMau
         FROM BienTheSanPham bt
         JOIN SanPham sp ON sp.MaSanPham = bt.MaSanPham
         JOIN DanhMuc dm ON dm.MaDanhMuc = sp.MaDanhMuc
         LEFT JOIN DanhMuc dmp ON dmp.MaDanhMuc = dm.MaDanhMucCha
         JOIN KichThuoc kt ON kt.MaKichThuoc = bt.MaKichThuoc
         JOIN MauSac ms ON ms.MaMauSac = bt.MaMauSac
         WHERE bt.MaBienThe = ? FOR UPDATE`,
        [vId]
      );

      if (!variant) {
        await conn.rollback();
        return res.status(400).json({
          success: false,
          message: `Biến thể sản phẩm (mã #${vId}) không còn tồn tại trong hệ thống.`,
        });
      }

      const categoryVisible = Boolean(variant.DmHienThi) && (!variant.MaDanhMucCha || Boolean(variant.DmpHienThi));
      if (!variant.DangKinhDoanh || !variant.SpDangKinhDoanh || !categoryVisible) {
        await conn.rollback();
        return res.status(400).json({
          success: false,
          message: `Sản phẩm "${variant.TenSanPham} - ${variant.TenMau} / Size ${variant.TenKichThuoc}" đã tạm ngưng kinh doanh.`,
        });
      }

      if (variant.SoLuongTon < totalReqQty) {
        await conn.rollback();
        return res.status(400).json({
          success: false,
          message: `Rất tiếc! Sản phẩm "${variant.TenSanPham} - ${variant.TenMau} / Size ${variant.TenKichThuoc}" chỉ còn ${variant.SoLuongTon} sản phẩm trong kho (Bạn yêu cầu: ${totalReqQty}). Vui lòng điều chỉnh số lượng.`,
          code: 'OUT_OF_STOCK',
        });
      }

      // Trừ tồn kho biến thể
      await conn.query(
        'UPDATE BienTheSanPham SET SoLuongTon = SoLuongTon - ? WHERE MaBienThe = ?',
        [totalReqQty, vId]
      );
    }

    // 3. Tính toán tiền hàng và phí vận chuyển
    let tienHang = 0;
    for (const item of items) {
      const price = Math.max(0, Number(item.donGia) || 0);
      const qty = Math.max(1, Number(item.soLuong) || 1);
      tienHang += price * qty;
    }

    const phiGiaoHang = tienHang >= 999000 ? 0 : 30000;
    const tongThanhToan = tienHang + phiGiaoHang;

    // Sinh mã hiển thị ngẫu nhiên duy nhất
    let maHienThi = `#AURA-ORD-${randomInt(100000, 999999)}`;
    for (let attempt = 0; attempt < 3; attempt++) {
      const [[dupCode]] = await conn.query('SELECT MaDonHang FROM DonHang WHERE MaHienThi = ? LIMIT 1', [maHienThi]);
      if (!dupCode) break;
      maHienThi = `#AURA-ORD-${randomInt(100000, 999999)}`;
    }
    const maYeuCau = clientRequestKey || `REQ-${Date.now()}-${randomInt(100000, 999999)}`;

    // 4. Tạo bản ghi DonHang
    const [orderResult] = await conn.query(
      `INSERT INTO DonHang (
        MaHienThi, MaTaiKhoan, MaYeuCau, TenNguoiNhan, DienThoaiNhan, DiaChiGiao, GhiChu,
        TienHang, PhiGiaoHang, PhuongThuc, TrangThaiThanhToan, TrangThai
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'CHUA_THANH_TOAN', 'CHO_XAC_NHAN')`,
      [
        maHienThi,
        accountId,
        maYeuCau,
        tenNguoiNhan.trim(),
        dienThoaiNhan.trim(),
        diaChiGiao.trim(),
        ghiChu?.trim() || null,
        tienHang,
        phiGiaoHang,
        chosenMethod,
      ]
    );

    const orderId = orderResult.insertId;

    // 5. Thêm ChiTietDonHang & Snapshot MauInDonHang
    for (const item of items) {
      const vId = Number(item.variantId);
      const qty = Math.max(1, Number(item.soLuong) || 1);
      const price = Math.max(0, Number(item.donGia) || 0);

      const [itemResult] = await conn.query(
        `INSERT INTO ChiTietDonHang (
          MaDonHang, MaBienThe, TenSanPhamLucMua, SKULucMua, KichThuocLucMua, MauSacLucMua, DonGia, SoLuong
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          orderId,
          vId,
          item.tenSanPham || 'Áo thun AURA',
          item.sku || 'SKU-AURA',
          item.kichThuoc || 'M',
          item.mauSac || 'Đen',
          price,
          qty,
        ]
      );

      const dongDonId = itemResult.insertId;

      // Nếu có in ấn theo mẫu, lưu snapshot vào MauInDonHang
      const itemPrints =
        Array.isArray(item.prints) && item.prints.length > 0
          ? item.prints
          : item.hasPrint && item.printTemplateId && item.printLocationId
            ? [{ printTemplateId: item.printTemplateId, printLocationId: item.printLocationId }]
            : [];

      for (const pr of itemPrints) {
        const tplId = Number(pr?.printTemplateId);
        const locId = Number(pr?.printLocationId);
        if (Number.isInteger(tplId) && tplId > 0 && Number.isInteger(locId) && locId > 0) {
          await conn.query(
            `INSERT INTO MauInDonHang (MaDongDon, MaViTriIn, MaMauIn)
             VALUES (?, ?, ?)
             ON DUPLICATE KEY UPDATE MaMauIn = VALUES(MaMauIn)`,
            [dongDonId, locId, tplId]
          );
        }
      }
    }

    // Nếu tài khoản đặt hàng chưa có địa chỉ mặc định trong hồ sơ, lưu địa chỉ giao vừa nhập
    if (diaChiGiao.trim()) {
      await conn.query(
        "UPDATE TaiKhoan SET DiaChi = ? WHERE MaTaiKhoan = ? AND (DiaChi IS NULL OR TRIM(DiaChi) = '')",
        [diaChiGiao.trim(), accountId]
      );
    }

    await conn.commit();

    const vietqrData = buildVietQrData(chosenMethod, tongThanhToan, maHienThi);

    res.status(201).json({
      success: true,
      message: 'Đặt hàng thành công!',
      data: {
        orderId,
        maHienThi,
        tenNguoiNhan,
        dienThoaiNhan,
        diaChiGiao,
        phuongThuc: chosenMethod,
        tienHang,
        phiGiaoHang,
        tongThanhToan,
        vietqr: vietqrData,
      },
    });
  } catch (err) {
    await conn.rollback();
    console.error('[store.controller > createOrder]', err);
    res.status(500).json({ success: false, message: 'Lỗi xử lý đặt hàng: ' + err.message });
  } finally {
    conn.release();
  }
}

// 6. Lấy danh sách đơn hàng của khách hàng đang đăng nhập (Screens 15-18 Figma)
async function getMyOrders(req, res) {
  try {
    const accountId = req.user?.maTaiKhoan || req.user?.MaTaiKhoan || req.user?.id;
    if (!accountId) {
      return res.status(401).json({ success: false, message: 'Vui lòng đăng nhập' });
    }

    const { status } = req.query;
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.max(1, Math.min(50, Number(req.query.limit) || 10));
    const offset = (page - 1) * limit;

    const whereClauses = ['dh.MaTaiKhoan = ?'];
    const params = [accountId];

    if (status && status !== 'ALL' && status !== 'TAT_CA') {
      whereClauses.push('dh.TrangThai = ?');
      params.push(status);
    }

    const whereSql = whereClauses.join(' AND ');

    const countSql = `
      SELECT COUNT(*) AS total
      FROM DonHang dh
      WHERE ${whereSql}
    `;

    const orderSql = `
      SELECT
        dh.MaDonHang,
        dh.MaHienThi,
        dh.MaTaiKhoan,
        dh.TenNguoiNhan,
        dh.DienThoaiNhan,
        dh.DiaChiGiao,
        dh.GhiChu,
        dh.TienHang,
        dh.PhiGiaoHang,
        (dh.TienHang + dh.PhiGiaoHang) AS TongTien,
        dh.PhuongThuc,
        dh.TrangThaiThanhToan,
        dh.TrangThai,
        dh.NgayDat
      FROM DonHang dh
      WHERE ${whereSql}
      ORDER BY dh.NgayDat DESC, dh.MaDonHang DESC
      LIMIT ? OFFSET ?
    `;

    const [[[countRow]], [orders]] = await Promise.all([
      pool.query(countSql, params),
      pool.query(orderSql, [...params, limit, offset]),
    ]);
    const total = Number(countRow?.total || 0);

    if (orders.length === 0) {
      return res.json({
        success: true,
        data: [],
        pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
      });
    }

    const orderIds = orders.map((o) => o.MaDonHang);

    // Lấy chi tiết các món trong đơn hàng kèm thông tin phôi in
    const itemsSql = `
      SELECT
        ct.MaDongDon,
        ct.MaDonHang,
        ct.MaBienThe,
        ct.TenSanPhamLucMua,
        ct.SKULucMua,
        ct.KichThuocLucMua,
        ct.MauSacLucMua,
        ct.DonGia,
        ct.SoLuong,
        ct.ThanhTien,
        ms.MaHex AS MaMauHex,
        COALESCE(anh.DuongDan, '/img/nam/den/thun_den_truoc.png') AS AnhSanPham,
        m.MaMauIn,
        m.TenMauIn,
        m.DuongDanPNG AS DuongDanMauIn,
        vt.MaViTriIn,
        vt.TenViTri
      FROM ChiTietDonHang ct
      LEFT JOIN BienTheSanPham bt ON bt.MaBienThe = ct.MaBienThe
      LEFT JOIN MauSac ms ON ms.MaMauSac = bt.MaMauSac
      LEFT JOIN (
        SELECT a1.MaSanPham, a1.DuongDan
        FROM AnhSanPham a1
        INNER JOIN (
          SELECT MaSanPham, MIN(ThuTu) AS MinThuTu
          FROM AnhSanPham
          GROUP BY MaSanPham
        ) a2 ON a1.MaSanPham = a2.MaSanPham AND a1.ThuTu = a2.MinThuTu
      ) anh ON anh.MaSanPham = bt.MaSanPham
      LEFT JOIN MauInDonHang mi ON mi.MaDongDon = ct.MaDongDon
      LEFT JOIN MauIn m ON m.MaMauIn = mi.MaMauIn
      LEFT JOIN ViTriIn vt ON vt.MaViTriIn = mi.MaViTriIn
      WHERE ct.MaDonHang IN (?)
      ORDER BY ct.MaDongDon ASC
    `;

    const [items] = await pool.query(itemsSql, [orderIds]);

    // Gom items theo từng đơn hàng
    const itemsByOrder = {};
    for (const item of items) {
      if (!itemsByOrder[item.MaDonHang]) {
        itemsByOrder[item.MaDonHang] = [];
      }
      itemsByOrder[item.MaDonHang].push({
        maChiTiet: item.MaDongDon,
        maBienThe: item.MaBienThe,
        tenSanPham: item.TenSanPhamLucMua,
        sku: item.SKULucMua,
        kichThuoc: item.KichThuocLucMua,
        mauSac: item.MauSacLucMua,
        maMauHex: item.MaMauHex || '#000000',
        donGia: Number(item.DonGia),
        soLuong: Number(item.SoLuong),
        thanhTien: Number(item.ThanhTien),
        anhSanPham: item.AnhSanPham,
        hasPrint: Boolean(item.MaMauIn),
        printInfo: item.MaMauIn
          ? {
              maMauIn: item.MaMauIn,
              tenMauIn: item.TenMauIn,
              duongDanTep: item.DuongDanMauIn,
              tenViTri: item.TenViTri || 'Trước ngực',
            }
          : null,
      });
    }

    const result = orders.map((o) => ({
      maDonHang: o.MaDonHang,
      maHienThi: o.MaHienThi,
      tenNguoiNhan: o.TenNguoiNhan,
      dienThoaiNhan: o.DienThoaiNhan,
      diaChiGiao: o.DiaChiGiao,
      ghiChu: o.GhiChu,
      tienHang: Number(o.TienHang),
      phiGiaoHang: Number(o.PhiGiaoHang),
      tongTien: Number(o.TongTien),
      phuongThuc: o.PhuongThuc,
      trangThaiThanhToan: o.TrangThaiThanhToan,
      trangThai: o.TrangThai,
      ngayTao: o.NgayDat,
      canCancel: o.TrangThai === 'CHO_XAC_NHAN',
      items: itemsByOrder[o.MaDonHang] || [],
    }));

    res.json({
      success: true,
      data: result,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    console.error('[store.controller > getMyOrders]', err);
    res.status(500).json({ success: false, message: 'Lỗi tải danh sách đơn hàng: ' + err.message });
  }
}

// 7. Lấy chi tiết 1 đơn hàng của khách hàng
async function getMyOrderDetail(req, res) {
  try {
    const accountId = req.user?.maTaiKhoan || req.user?.MaTaiKhoan || req.user?.id;
    const orderId = Number(req.params.id);

    if (!orderId) {
      return res.status(400).json({ success: false, message: 'Mã đơn hàng không hợp lệ' });
    }

    const orderSql = `
      SELECT
        dh.MaDonHang,
        dh.MaHienThi,
        dh.MaTaiKhoan,
        dh.TenNguoiNhan,
        dh.DienThoaiNhan,
        dh.DiaChiGiao,
        dh.GhiChu,
        dh.TienHang,
        dh.PhiGiaoHang,
        (dh.TienHang + dh.PhiGiaoHang) AS TongTien,
        dh.PhuongThuc,
        dh.TrangThaiThanhToan,
        dh.TrangThai,
        dh.NgayDat
      FROM DonHang dh
      WHERE dh.MaDonHang = ? AND dh.MaTaiKhoan = ?
      LIMIT 1
    `;

    const [[order]] = await pool.query(orderSql, [orderId, accountId]);

    if (!order) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng' });
    }

    // Lấy danh sách mặt hàng
    const itemsSql = `
      SELECT
        ct.MaDongDon,
        ct.MaDonHang,
        ct.MaBienThe,
        ct.TenSanPhamLucMua,
        ct.SKULucMua,
        ct.KichThuocLucMua,
        ct.MauSacLucMua,
        ct.DonGia,
        ct.SoLuong,
        ct.ThanhTien,
        ms.MaHex AS MaMauHex,
        COALESCE(anh.DuongDan, '/img/nam/den/thun_den_truoc.png') AS AnhSanPham,
        m.MaMauIn,
        m.TenMauIn,
        m.DuongDanPNG AS DuongDanMauIn,
        vt.MaViTriIn,
        vt.TenViTri
      FROM ChiTietDonHang ct
      LEFT JOIN BienTheSanPham bt ON bt.MaBienThe = ct.MaBienThe
      LEFT JOIN MauSac ms ON ms.MaMauSac = bt.MaMauSac
      LEFT JOIN (
        SELECT a1.MaSanPham, a1.DuongDan
        FROM AnhSanPham a1
        INNER JOIN (
          SELECT MaSanPham, MIN(ThuTu) AS MinThuTu
          FROM AnhSanPham
          GROUP BY MaSanPham
        ) a2 ON a1.MaSanPham = a2.MaSanPham AND a1.ThuTu = a2.MinThuTu
      ) anh ON anh.MaSanPham = bt.MaSanPham
      LEFT JOIN MauInDonHang mi ON mi.MaDongDon = ct.MaDongDon
      LEFT JOIN MauIn m ON m.MaMauIn = mi.MaMauIn
      LEFT JOIN ViTriIn vt ON vt.MaViTriIn = mi.MaViTriIn
      WHERE ct.MaDonHang = ?
      ORDER BY ct.MaDongDon ASC
    `;

    const [items] = await pool.query(itemsSql, [orderId]);

    const formattedItems = items.map((item) => ({
      maChiTiet: item.MaDongDon,
      maBienThe: item.MaBienThe,
      tenSanPham: item.TenSanPhamLucMua,
      sku: item.SKULucMua,
      kichThuoc: item.KichThuocLucMua,
      mauSac: item.MauSacLucMua,
      maMauHex: item.MaMauHex || '#000000',
      donGia: Number(item.DonGia),
      soLuong: Number(item.SoLuong),
      thanhTien: Number(item.ThanhTien),
      anhSanPham: item.AnhSanPham,
      hasPrint: Boolean(item.MaMauIn),
      printInfo: item.MaMauIn
        ? {
            maMauIn: item.MaMauIn,
            tenMauIn: item.TenMauIn,
            duongDanTep: item.DuongDanMauIn,
            tenViTri: item.TenViTri || 'Trước ngực',
          }
        : null,
    }));

    res.json({
      success: true,
      data: {
        maDonHang: order.MaDonHang,
        maHienThi: order.MaHienThi,
        tenNguoiNhan: order.TenNguoiNhan,
        dienThoaiNhan: order.DienThoaiNhan,
        diaChiGiao: order.DiaChiGiao,
        ghiChu: order.GhiChu,
        tienHang: Number(order.TienHang),
        phiGiaoHang: Number(order.PhiGiaoHang),
        tongTien: Number(order.TongTien),
        phuongThuc: order.PhuongThuc,
        trangThaiThanhToan: order.TrangThaiThanhToan,
        trangThai: order.TrangThai,
        ngayTao: order.NgayDat,
        canCancel: order.TrangThai === 'CHO_XAC_NHAN',
        items: formattedItems,
      },
    });
  } catch (err) {
    console.error('[store.controller > getMyOrderDetail]', err);
    res.status(500).json({ success: false, message: 'Lỗi tải chi tiết đơn hàng: ' + err.message });
  }
}

// 8. Khách hàng hủy đơn hàng (Chỉ khi ở trạng thái Chờ xác nhận)
async function cancelMyOrder(req, res) {
  const accountId = req.user?.maTaiKhoan || req.user?.MaTaiKhoan || req.user?.id;
  const orderId = Number(req.params.id);

  if (!orderId) {
    return res.status(400).json({ success: false, message: 'Mã đơn hàng không hợp lệ' });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [[order]] = await conn.query(
      'SELECT MaDonHang, MaHienThi, TrangThai, MaTaiKhoan FROM DonHang WHERE MaDonHang = ? AND MaTaiKhoan = ? FOR UPDATE',
      [orderId, accountId]
    );

    if (!order) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng' });
    }

    if (order.TrangThai !== 'CHO_XAC_NHAN') {
      await conn.rollback();
      return res.status(400).json({
        success: false,
        message: 'Chỉ có thể hủy đơn hàng khi đơn đang ở trạng thái Chờ xác nhận.',
      });
    }

    // Hoàn trả số lượng tồn kho cho từng biến thể (batch)
    const [items] = await conn.query(
      'SELECT MaBienThe, SoLuong FROM ChiTietDonHang WHERE MaDonHang = ?',
      [orderId]
    );

    const qtyByVariant = new Map();
    for (const item of items) {
      const vId = Number(item.MaBienThe);
      const qty = Number(item.SoLuong);
      if (vId > 0 && qty > 0) {
        qtyByVariant.set(vId, (qtyByVariant.get(vId) || 0) + qty);
      }
    }
    if (qtyByVariant.size > 0) {
      const variantIds = Array.from(qtyByVariant.keys());
      const caseSql = variantIds.map(() => 'WHEN ? THEN ?').join(' ');
      const caseParams = [];
      for (const [vId, qty] of qtyByVariant.entries()) {
        caseParams.push(vId, qty);
      }
      await conn.query(
        `UPDATE BienTheSanPham
         SET SoLuongTon = SoLuongTon + CASE MaBienThe ${caseSql} ELSE 0 END
         WHERE MaBienThe IN (${variantIds.map(() => '?').join(',')})`,
        [...caseParams, ...variantIds]
      );
    }

    // Cập nhật trạng thái hủy
    await conn.query('UPDATE DonHang SET TrangThai = "HUY" WHERE MaDonHang = ?', [orderId]);

    await conn.commit();

    res.json({
      success: true,
      message: `Đơn hàng ${order.MaHienThi} đã được hủy thành công. Số lượng sản phẩm đã được hoàn trả lại kho.`,
      data: { orderId, maHienThi: order.MaHienThi, trangThai: 'HUY' },
    });
  } catch (err) {
    await conn.rollback();
    console.error('[store.controller > cancelMyOrder]', err);
    res.status(500).json({ success: false, message: 'Lỗi khi hủy đơn hàng: ' + err.message });
  } finally {
    conn.release();
  }
}

module.exports = {
  getProducts,
  getProductDetail,
  getTemplates,
  getCategories,
  createOrder,
  getMyOrders,
  getMyOrderDetail,
  cancelMyOrder,
};

