-- Aura Fashion - Full Schema & Clean Seed Data
-- Database: aura_fashion (utf8mb4)
-- Idempotent: Co the chay lai nhieu lan (DROP TABLE IF EXISTS)

CREATE DATABASE IF NOT EXISTS `aura_fashion`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
USE `aura_fashion`;

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- ============================================================
-- 1. SCHEMA (16 TABLES - DUNG TEN BANG TRONG CODE SERVER)
-- ============================================================

DROP TABLE IF EXISTS `MauInDonHang`;
DROP TABLE IF EXISTS `MauInGioHang`;
DROP TABLE IF EXISTS `ChiTietDonHang`;
DROP TABLE IF EXISTS `ChiTietGioHang`;
DROP TABLE IF EXISTS `DonHang`;
DROP TABLE IF EXISTS `GioHang`;
DROP TABLE IF EXISTS `AnhSanPham`;
DROP TABLE IF EXISTS `BienTheSanPham`;
DROP TABLE IF EXISTS `SanPham`;
DROP TABLE IF EXISTS `DanhMuc`;
DROP TABLE IF EXISTS `KichThuoc`;
DROP TABLE IF EXISTS `MauSac`;
DROP TABLE IF EXISTS `ViTriIn`;
DROP TABLE IF EXISTS `MauIn`;
DROP TABLE IF EXISTS `TaiKhoan`;
DROP TABLE IF EXISTS `otp_codes`;

CREATE TABLE `KichThuoc` (
  `MaKichThuoc` int NOT NULL AUTO_INCREMENT,
  `TenKichThuoc` varchar(30) COLLATE utf8mb4_unicode_ci NOT NULL,
  `ThuTu` smallint NOT NULL DEFAULT '1',
  PRIMARY KEY (`MaKichThuoc`),
  UNIQUE KEY `TenKichThuoc` (`TenKichThuoc`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `MauSac` (
  `MaMauSac` int NOT NULL AUTO_INCREMENT,
  `TenMau` varchar(60) COLLATE utf8mb4_unicode_ci NOT NULL,
  `MaHex` char(7) COLLATE utf8mb4_unicode_ci NOT NULL,
  PRIMARY KEY (`MaMauSac`),
  UNIQUE KEY `TenMau` (`TenMau`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `ViTriIn` (
  `MaViTriIn` int NOT NULL AUTO_INCREMENT,
  `MaViTri` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL,
  `TenViTri` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `LoaiMau` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  PRIMARY KEY (`MaViTriIn`),
  UNIQUE KEY `MaViTri` (`MaViTri`),
  CONSTRAINT `ck_vitri_loai` CHECK ((((`MaViTri` = _utf8mb4'MAU_LON') and (`LoaiMau` = _utf8mb4'MAU_LON')) or ((`MaViTri` <> _utf8mb4'MAU_LON') and (`LoaiMau` = _utf8mb4'LOGO')))),
  CONSTRAINT `ck_vitri_loaimau` CHECK ((`LoaiMau` in (_utf8mb4'MAU_LON',_utf8mb4'LOGO')))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `DanhMuc` (
  `MaDanhMuc` int NOT NULL AUTO_INCREMENT,
  `MaDanhMucCha` int DEFAULT NULL,
  `TenDanhMuc` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `Slug` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `MoTa` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `AnhDaiDien` varchar(300) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `ThuTu` int NOT NULL DEFAULT '0',
  `HienThi` tinyint(1) NOT NULL DEFAULT '1',
  PRIMARY KEY (`MaDanhMuc`),
  UNIQUE KEY `uq_danhmuc_slug` (`Slug`),
  KEY `idx_danhmuc_cha` (`MaDanhMucCha`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `MauIn` (
  `MaMauIn` int NOT NULL AUTO_INCREMENT,
  `TenMauIn` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `DuongDanPNG` varchar(500) COLLATE utf8mb4_unicode_ci NOT NULL,
  `LoaiMau` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  `HienThi` tinyint(1) NOT NULL DEFAULT '1',
  `NhanKieuIn` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT 'A3 FRONT',
  `ViTriChoPhep` json DEFAULT NULL,
  `KichThuocPx` varchar(60) COLLATE utf8mb4_unicode_ci DEFAULT '3000 × 4000 px · 300 DPI',
  `DungLuongBytes` bigint NOT NULL DEFAULT '0',
  PRIMARY KEY (`MaMauIn`),
  CONSTRAINT `ck_mauin_loai` CHECK ((`LoaiMau` in (_utf8mb4'MAU_LON',_utf8mb4'LOGO')))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `TaiKhoan` (
  `MaTaiKhoan` int NOT NULL AUTO_INCREMENT,
  `HoTen` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `Email` varchar(254) COLLATE utf8mb4_unicode_ci NOT NULL,
  `SoDienThoai` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `DiaChi` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `MatKhauBam` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `VaiTro` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'KHACH_HANG',
  `BiKhoa` tinyint(1) NOT NULL DEFAULT '0',
  `NgayTao` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`MaTaiKhoan`),
  UNIQUE KEY `Email` (`Email`),
  KEY `ix_taikhoan_sdt` (`SoDienThoai`),
  CONSTRAINT `ck_taikhoan_vaitro` CHECK ((`VaiTro` in (_utf8mb4'KHACH_HANG',_utf8mb4'QUAN_TRI')))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `otp_codes` (
  `email` varchar(320) COLLATE utf8mb4_unicode_ci NOT NULL,
  `code` varchar(6) COLLATE utf8mb4_unicode_ci NOT NULL,
  `attempts` int NOT NULL DEFAULT '0',
  `expires_at` datetime NOT NULL,
  PRIMARY KEY (`email`),
  KEY `idx_otp_codes_expires_at` (`expires_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `SanPham` (
  `MaSanPham` int NOT NULL AUTO_INCREMENT,
  `MaDanhMuc` int NOT NULL,
  `MaHienThi` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL,
  `TenSanPham` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `MoTa` text COLLATE utf8mb4_unicode_ci,
  `GiaBan` decimal(14,0) NOT NULL,
  `HoTroIn` tinyint(1) NOT NULL DEFAULT '0',
  `NoiBat` tinyint(1) NOT NULL DEFAULT '0',
  `DangKinhDoanh` tinyint(1) NOT NULL DEFAULT '1',
  PRIMARY KEY (`MaSanPham`),
  UNIQUE KEY `MaHienThi` (`MaHienThi`),
  KEY `ix_sanpham_loc` (`MaDanhMuc`,`DangKinhDoanh`,`GiaBan`),
  CONSTRAINT `sanpham_ibfk_1` FOREIGN KEY (`MaDanhMuc`) REFERENCES `DanhMuc` (`MaDanhMuc`),
  CONSTRAINT `ck_sanpham_giaban` CHECK ((`GiaBan` > 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `BienTheSanPham` (
  `MaBienThe` int NOT NULL AUTO_INCREMENT,
  `MaSanPham` int NOT NULL,
  `MaKichThuoc` int NOT NULL,
  `MaMauSac` int NOT NULL,
  `SKU` varchar(60) COLLATE utf8mb4_unicode_ci NOT NULL,
  `SoLuongTon` int NOT NULL DEFAULT '0',
  `DangKinhDoanh` tinyint(1) NOT NULL DEFAULT '1',
  PRIMARY KEY (`MaBienThe`),
  UNIQUE KEY `SKU` (`SKU`),
  UNIQUE KEY `MaSanPham` (`MaSanPham`,`MaKichThuoc`,`MaMauSac`),
  KEY `MaKichThuoc` (`MaKichThuoc`),
  KEY `MaMauSac` (`MaMauSac`),
  CONSTRAINT `bienthesanpham_ibfk_1` FOREIGN KEY (`MaSanPham`) REFERENCES `SanPham` (`MaSanPham`),
  CONSTRAINT `bienthesanpham_ibfk_2` FOREIGN KEY (`MaKichThuoc`) REFERENCES `KichThuoc` (`MaKichThuoc`),
  CONSTRAINT `bienthesanpham_ibfk_3` FOREIGN KEY (`MaMauSac`) REFERENCES `MauSac` (`MaMauSac`),
  CONSTRAINT `ck_bienthe_ton` CHECK ((`SoLuongTon` >= 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `AnhSanPham` (
  `MaAnh` int NOT NULL AUTO_INCREMENT,
  `MaSanPham` int NOT NULL,
  `MaMauSac` int DEFAULT NULL,
  `DuongDan` varchar(500) COLLATE utf8mb4_unicode_ci NOT NULL,
  `MatAnh` enum('truoc','sau','zoom') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'truoc',
  `ThuTu` smallint NOT NULL DEFAULT '1',
  PRIMARY KEY (`MaAnh`),
  UNIQUE KEY `MaSanPham` (`MaSanPham`,`ThuTu`),
  KEY `idx_anhsanpham_mausac` (`MaMauSac`),
  CONSTRAINT `anhsanpham_ibfk_1` FOREIGN KEY (`MaSanPham`) REFERENCES `SanPham` (`MaSanPham`) ON DELETE CASCADE,
  CONSTRAINT `fk_anhsanpham_mausac` FOREIGN KEY (`MaMauSac`) REFERENCES `MauSac` (`MaMauSac`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `GioHang` (
  `MaGioHang` int NOT NULL AUTO_INCREMENT,
  `MaTaiKhoan` int NOT NULL,
  `CapNhatLuc` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`MaGioHang`),
  UNIQUE KEY `MaTaiKhoan` (`MaTaiKhoan`),
  CONSTRAINT `giohang_ibfk_1` FOREIGN KEY (`MaTaiKhoan`) REFERENCES `TaiKhoan` (`MaTaiKhoan`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `ChiTietGioHang` (
  `MaDongGio` int NOT NULL AUTO_INCREMENT,
  `MaGioHang` int NOT NULL,
  `MaBienThe` int NOT NULL,
  `SoLuong` int NOT NULL,
  PRIMARY KEY (`MaDongGio`),
  KEY `MaBienThe` (`MaBienThe`),
  KEY `ix_gio_bienthe` (`MaGioHang`,`MaBienThe`),
  CONSTRAINT `chitietgiohang_ibfk_1` FOREIGN KEY (`MaGioHang`) REFERENCES `GioHang` (`MaGioHang`) ON DELETE CASCADE,
  CONSTRAINT `chitietgiohang_ibfk_2` FOREIGN KEY (`MaBienThe`) REFERENCES `BienTheSanPham` (`MaBienThe`),
  CONSTRAINT `ck_ctgh_soluong` CHECK ((`SoLuong` > 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `MauInGioHang` (
  `MaDongGio` int NOT NULL,
  `MaViTriIn` int NOT NULL,
  `MaMauIn` int NOT NULL,
  PRIMARY KEY (`MaDongGio`,`MaViTriIn`),
  KEY `MaViTriIn` (`MaViTriIn`),
  KEY `MaMauIn` (`MaMauIn`),
  CONSTRAINT `mauingiohang_ibfk_1` FOREIGN KEY (`MaDongGio`) REFERENCES `ChiTietGioHang` (`MaDongGio`) ON DELETE CASCADE,
  CONSTRAINT `mauingiohang_ibfk_2` FOREIGN KEY (`MaViTriIn`) REFERENCES `ViTriIn` (`MaViTriIn`),
  CONSTRAINT `mauingiohang_ibfk_3` FOREIGN KEY (`MaMauIn`) REFERENCES `MauIn` (`MaMauIn`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `DonHang` (
  `MaDonHang` int NOT NULL AUTO_INCREMENT,
  `MaHienThi` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL,
  `MaTaiKhoan` int NOT NULL,
  `MaYeuCau` varchar(80) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  `TenNguoiNhan` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `DienThoaiNhan` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  `DiaChiGiao` varchar(500) COLLATE utf8mb4_unicode_ci NOT NULL,
  `GhiChu` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `TienHang` decimal(18,0) NOT NULL,
  `PhiGiaoHang` decimal(14,0) NOT NULL,
  `TongThanhToan` decimal(19,0) GENERATED ALWAYS AS ((`TienHang` + `PhiGiaoHang`)) STORED,
  `PhuongThuc` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  `TrangThaiThanhToan` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'CHUA_THANH_TOAN',
  `TrangThai` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'CHO_XAC_NHAN',
  `NgayDat` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`MaDonHang`),
  UNIQUE KEY `MaHienThi` (`MaHienThi`),
  UNIQUE KEY `MaTaiKhoan` (`MaTaiKhoan`,`MaYeuCau`),
  KEY `ix_don_khach_ngay` (`MaTaiKhoan`,`NgayDat`),
  KEY `ix_don_trangthai` (`TrangThai`,`TrangThaiThanhToan`),
  CONSTRAINT `donhang_ibfk_1` FOREIGN KEY (`MaTaiKhoan`) REFERENCES `TaiKhoan` (`MaTaiKhoan`),
  CONSTRAINT `ck_don_da_giao` CHECK (((`TrangThai` <> _utf8mb4'DA_GIAO') or (`TrangThaiThanhToan` = _utf8mb4'DA_THANH_TOAN'))),
  CONSTRAINT `ck_don_phigiao` CHECK ((`PhiGiaoHang` >= 0)),
  CONSTRAINT `ck_don_phuongthuc` CHECK ((`PhuongThuc` in (_utf8mb4'COD',_utf8mb4'QR'))),
  CONSTRAINT `ck_don_tienhang` CHECK ((`TienHang` >= 0)),
  CONSTRAINT `ck_don_trangthai` CHECK ((`TrangThai` in (_utf8mb4'CHO_XAC_NHAN',_utf8mb4'DA_XAC_NHAN',_utf8mb4'DANG_GIAO',_utf8mb4'DA_GIAO',_utf8mb4'HUY'))),
  CONSTRAINT `ck_don_tttt` CHECK ((`TrangThaiThanhToan` in (_utf8mb4'CHUA_THANH_TOAN',_utf8mb4'DA_THANH_TOAN')))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `ChiTietDonHang` (
  `MaDongDon` int NOT NULL AUTO_INCREMENT,
  `MaDonHang` int NOT NULL,
  `MaBienThe` int NOT NULL,
  `TenSanPhamLucMua` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `SKULucMua` varchar(60) COLLATE utf8mb4_unicode_ci NOT NULL,
  `KichThuocLucMua` varchar(30) COLLATE utf8mb4_unicode_ci NOT NULL,
  `MauSacLucMua` varchar(60) COLLATE utf8mb4_unicode_ci NOT NULL,
  `DonGia` decimal(14,0) NOT NULL,
  `SoLuong` int NOT NULL,
  `ThanhTien` decimal(24,0) GENERATED ALWAYS AS ((`DonGia` * `SoLuong`)) STORED,
  PRIMARY KEY (`MaDongDon`),
  KEY `MaDonHang` (`MaDonHang`),
  KEY `MaBienThe` (`MaBienThe`),
  CONSTRAINT `chitietdonhang_ibfk_1` FOREIGN KEY (`MaDonHang`) REFERENCES `DonHang` (`MaDonHang`) ON DELETE CASCADE,
  CONSTRAINT `chitietdonhang_ibfk_2` FOREIGN KEY (`MaBienThe`) REFERENCES `BienTheSanPham` (`MaBienThe`),
  CONSTRAINT `ck_ctdh_dongia` CHECK ((`DonGia` > 0)),
  CONSTRAINT `ck_ctdh_soluong` CHECK ((`SoLuong` > 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `MauInDonHang` (
  `MaDongDon` int NOT NULL,
  `MaViTriIn` int NOT NULL,
  `MaMauIn` int NOT NULL,
  PRIMARY KEY (`MaDongDon`,`MaViTriIn`),
  KEY `MaViTriIn` (`MaViTriIn`),
  KEY `MaMauIn` (`MaMauIn`),
  CONSTRAINT `mauindonhang_ibfk_1` FOREIGN KEY (`MaDongDon`) REFERENCES `ChiTietDonHang` (`MaDongDon`) ON DELETE CASCADE,
  CONSTRAINT `mauindonhang_ibfk_2` FOREIGN KEY (`MaViTriIn`) REFERENCES `ViTriIn` (`MaViTriIn`),
  CONSTRAINT `mauindonhang_ibfk_3` FOREIGN KEY (`MaMauIn`) REFERENCES `MauIn` (`MaMauIn`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 2. SEED DATA (ID BAT DAU TU 1, KHONG NHAY SO)
-- ============================================================

-- KichThuoc: S -> XXL & Freesize
INSERT INTO `KichThuoc` (`MaKichThuoc`, `TenKichThuoc`, `ThuTu`) VALUES
(1, 'S', 1),
(2, 'M', 2),
(3, 'L', 3),
(4, 'XL', 4),
(5, 'XXL', 5),
(6, 'Freesize', 6);

-- MauSac: 3 mau chuan (Den=1, Trang=2, Be=3)
INSERT INTO `MauSac` (`MaMauSac`, `TenMau`, `MaHex`) VALUES
(1, 'Đen Basic', '#000000'),
(2, 'Trắng Tinh Khôi', '#FFFFFF'),
(3, 'Be Trầm', '#E4D8C9');

-- ViTriIn
INSERT INTO `ViTriIn` (`MaViTriIn`, `MaViTri`, `TenViTri`, `LoaiMau`) VALUES
(1, 'MAU_LON', 'A3 Front / Back Print', 'MAU_LON'),
(2, 'NGUC_TRAI', 'Ngực trái áo', 'LOGO'),
(3, 'TAY_AO', 'Tay áo', 'LOGO'),
(4, 'GAY_CO', 'Gáy cổ sau', 'LOGO');

-- DanhMuc: Nam / Nu / Phu kien + danh muc con
INSERT INTO `DanhMuc` (`MaDanhMuc`, `MaDanhMucCha`, `TenDanhMuc`, `Slug`, `MoTa`, `AnhDaiDien`, `ThuTu`, `HienThi`) VALUES
(1, NULL, 'Nam', 'nam', 'Thiết kế tối giản, phom dáng hiện đại và dễ phối dành cho nam giới.', '/img/nam/den/thun_den_truoc.png', 1, 1),
(2, NULL, 'Nữ', 'nu', 'Đường cắt thanh lịch, tối giản và tinh tế dành cho nữ giới.', '/img/nu/be/polo_be_truoc.png', 2, 1),
(3, NULL, 'Phụ kiện', 'phu-kien', 'Túi đeo vai, mũ lưỡi trai và kính mát hoàn thiện phong cách AURA.', '/img/phu-kien/phukien_tui.png', 3, 1),
(4, 1, 'Áo thun', 'nam-ao-thun', 'Áo thun cotton compact nam phom chuẩn, hỗ trợ in DTG sắc nét.', '/img/nam/den/thun_den_truoc.png', 1, 1),
(5, 1, 'Áo polo', 'nam-ao-polo', 'Áo polo nam dệt pique đứng dáng, thanh lịch và dễ phối.', '/img/nam/trang/polo_trang_truoc.png', 2, 1),
(6, 2, 'Áo thun', 'nu-ao-thun', 'Áo thun nữ phom tôn dáng, chất liệu thoáng mát, hỗ trợ in DTG.', '/img/nu/be/thun_be_truoc.png', 1, 1),
(7, 2, 'Áo polo', 'nu-ao-polo', 'Áo polo nữ cổ bẻ tối giản, thanh lịch cho công sở và dạo phố.', '/img/nu/be/polo_be_truoc.png', 2, 1),
(8, 3, 'Kính mát', 'phu-kien-kinh', 'Kính râm gọng acetate tối giản chống tia UV400.', '/img/phu-kien/phukien_kinh.png', 1, 1),
(9, 3, 'Mũ nón', 'phu-kien-mu', 'Mũ lưỡi trai cotton twill thêu logo AURA tối giản.', '/img/phu-kien/phukien_mu.png', 2, 1),
(10, 3, 'Túi xách', 'phu-kien-tui', 'Túi đeo vai tối giản tiện dụng từ AURA Studio.', '/img/phu-kien/phukien_tui.png', 3, 1);

-- MauIn: khop thuc te img/big (7) & img/logo (4)
INSERT INTO `MauIn` (`MaMauIn`, `TenMauIn`, `DuongDanPNG`, `LoaiMau`, `HienThi`, `NhanKieuIn`, `ViTriChoPhep`, `KichThuocPx`, `DungLuongBytes`) VALUES
(1, 'AURA Graphic No.1', '/img/big/Big1.png', 'MAU_LON', 1, 'A3 FRONT', '["A3 FRONT","BACK PRINT"]', '2400 × 3000 px · 300 DPI', 1609363),
(2, 'IKAKU Niterune Patch', '/img/big/Big2.png', 'MAU_LON', 1, 'A3+ MASTER', '["A3+ MASTER","BACK PRINT"]', '3200 × 2800 px · 300 DPI', 8072365),
(3, 'CONTROL BEAR Chenille', '/img/big/Big3.png', 'MAU_LON', 1, 'A3 FRONT', '["A3 FRONT","BACK PRINT"]', '2800 × 3200 px · 300 DPI', 7747864),
(4, 'B.SHADOW Play With Us', '/img/big/Big4.png', 'MAU_LON', 1, 'BACK PRINT', '["A3 FRONT","BACK PRINT"]', '2600 × 2400 px · 300 DPI', 2951717),
(5, 'Nofuri Character', '/img/big/Big5.png', 'MAU_LON', 1, 'A3 FRONT', '["A3 FRONT","BACK PRINT"]', '2400 × 3200 px · 300 DPI', 3260658),
(6, 'LAZY CLUB Nap All Day', '/img/big/Big6.png', 'MAU_LON', 1, 'BACK PRINT', '["A3 FRONT","BACK PRINT"]', '2600 × 2400 px · 300 DPI', 3109912),
(7, 'Pop Art Sunglasses', '/img/big/to.png', 'MAU_LON', 1, 'A3 FRONT', '["A3 FRONT","BACK PRINT"]', '2000 × 2000 px · 300 DPI', 1794750),
(8, 'AURA Monogram AR', '/img/logo/logo1.png', 'LOGO', 1, 'NGỰC TRÁI', '["Ngực trái","Tay áo trái","Gáy cổ sau"]', '1000 × 1000 px · 300 DPI', 62070),
(9, 'AURA Box Wordmark', '/img/logo/logo2.png', 'LOGO', 1, 'NGỰC TRÁI', '["Ngực trái","Ngực phải","Gáy cổ sau"]', '1000 × 1000 px · 300 DPI', 24412),
(10, 'AURA Abstract Emblem', '/img/logo/logo3.png', 'LOGO', 1, 'TAY ÁO', '["Ngực trái","Tay áo trái","Tay áo phải"]', '1000 × 1000 px · 300 DPI', 60550),
(11, 'AURA Minimal Badge', '/img/logo/logo4.png', 'LOGO', 1, 'NGỰC TRÁI', '["Ngực trái","Tay áo trái","Gáy cổ sau"]', '1000 × 1000 px · 300 DPI', 41501);

-- TaiKhoan: Chi co Admin (khong co khach test)
INSERT INTO `TaiKhoan` (`MaTaiKhoan`, `HoTen`, `Email`, `SoDienThoai`, `MatKhauBam`, `VaiTro`, `BiKhoa`) VALUES
(1, 'Quản trị viên', 'aura.admin@aura-studio.vn', '0900000001', '$2b$10$lwE/iSerYF.PRok5IpW3deEiSodSYOvK2AKU3FCrXdKfg2rNtQd1i', 'QUAN_TRI', 0);

-- SanPham: Tao theo anh that trong Web_aura/public/img
INSERT INTO `SanPham` (`MaSanPham`, `MaDanhMuc`, `MaHienThi`, `TenSanPham`, `MoTa`, `GiaBan`, `HoTroIn`, `NoiBat`, `DangKinhDoanh`) VALUES
(1, 4, 'NAM-THUN', 'Áo Thun Compact AURA Nam', 'Áo thun nam 100% Cotton Compact 250gsm dệt sợi đôi, đủ 3 màu Đen, Trắng, Be. Hỗ trợ in DTG sắc nét.', 320000, 1, 1, 1),
(2, 5, 'NAM-POLO', 'Áo Polo Pique AURA Nam', 'Áo polo nam dệt pique đứng dáng, thoáng khí, màu trắng tinh khôi dễ phối đồ.', 379000, 0, 1, 1),
(3, 6, 'NU-THUN', 'Áo Thun Slim Fit AURA Nữ', 'Áo thun nữ phom chuẩn mềm mịn, co giãn thoải mái, hỗ trợ in DTG theo mẫu.', 299000, 1, 1, 1),
(4, 7, 'NU-POLO', 'Áo Polo Tối Giản AURA Nữ', 'Áo polo nữ cổ bẻ thanh lịch với 3 tông màu Đen, Trắng, Be chuẩn phong cách AURA.', 369000, 0, 1, 1),
(5, 8, 'PK-KINH', 'Kính Mát Gọng Acetate AURA', 'Kính mát gọng acetate đen tối giản, tròng chống tia UV400.', 299000, 0, 1, 1),
(6, 9, 'PK-MU', 'Mũ Lưỡi Trai Logo AURA', 'Nón lưỡi trai cotton twill thêu logo tối giản, khóa chỉnh kích thước phía sau.', 249000, 0, 0, 1),
(7, 10, 'PK-TUI', 'Túi Đeo Vai Tối Giản AURA', 'Túi đeo vai phom gọn tinh tế, chất liệu bền đẹp cho nhu cầu hằng ngày.', 449000, 0, 1, 1);

-- BienTheSanPham: ID 1..48 khop tung mau co anh & du size S..XXL (hoac Freesize cho phu kien)
INSERT INTO `BienTheSanPham` (`MaBienThe`, `MaSanPham`, `MaKichThuoc`, `MaMauSac`, `SKU`, `SoLuongTon`, `DangKinhDoanh`) VALUES
-- SP 1: NAM-THUN (Den=1, Trang=2, Be=3 x S..XXL)
(1, 1, 1, 1, 'NAM-THUN-S-C1', 25, 1),
(2, 1, 2, 1, 'NAM-THUN-M-C1', 30, 1),
(3, 1, 3, 1, 'NAM-THUN-L-C1', 30, 1),
(4, 1, 4, 1, 'NAM-THUN-XL-C1', 20, 1),
(5, 1, 5, 1, 'NAM-THUN-XXL-C1', 15, 1),
(6, 1, 1, 2, 'NAM-THUN-S-C2', 25, 1),
(7, 1, 2, 2, 'NAM-THUN-M-C2', 30, 1),
(8, 1, 3, 2, 'NAM-THUN-L-C2', 30, 1),
(9, 1, 4, 2, 'NAM-THUN-XL-C2', 20, 1),
(10, 1, 5, 2, 'NAM-THUN-XXL-C2', 15, 1),
(11, 1, 1, 3, 'NAM-THUN-S-C3', 25, 1),
(12, 1, 2, 3, 'NAM-THUN-M-C3', 30, 1),
(13, 1, 3, 3, 'NAM-THUN-L-C3', 30, 1),
(14, 1, 4, 3, 'NAM-THUN-XL-C3', 20, 1),
(15, 1, 5, 3, 'NAM-THUN-XXL-C3', 15, 1),
-- SP 2: NAM-POLO (Trang=2 x S..XXL)
(16, 2, 1, 2, 'NAM-POLO-S-C2', 20, 1),
(17, 2, 2, 2, 'NAM-POLO-M-C2', 25, 1),
(18, 2, 3, 2, 'NAM-POLO-L-C2', 25, 1),
(19, 2, 4, 2, 'NAM-POLO-XL-C2', 20, 1),
(20, 2, 5, 2, 'NAM-POLO-XXL-C2', 15, 1),
-- SP 3: NU-THUN (Den=1, Be=3 x S..XXL)
(21, 3, 1, 1, 'NU-THUN-S-C1', 25, 1),
(22, 3, 2, 1, 'NU-THUN-M-C1', 30, 1),
(23, 3, 3, 1, 'NU-THUN-L-C1', 25, 1),
(24, 3, 4, 1, 'NU-THUN-XL-C1', 20, 1),
(25, 3, 5, 1, 'NU-THUN-XXL-C1', 15, 1),
(26, 3, 1, 3, 'NU-THUN-S-C3', 25, 1),
(27, 3, 2, 3, 'NU-THUN-M-C3', 30, 1),
(28, 3, 3, 3, 'NU-THUN-L-C3', 25, 1),
(29, 3, 4, 3, 'NU-THUN-XL-C3', 20, 1),
(30, 3, 5, 3, 'NU-THUN-XXL-C3', 15, 1),
-- SP 4: NU-POLO (Den=1, Trang=2, Be=3 x S..XXL)
(31, 4, 1, 1, 'NU-POLO-S-C1', 20, 1),
(32, 4, 2, 1, 'NU-POLO-M-C1', 25, 1),
(33, 4, 3, 1, 'NU-POLO-L-C1', 25, 1),
(34, 4, 4, 1, 'NU-POLO-XL-C1', 20, 1),
(35, 4, 5, 1, 'NU-POLO-XXL-C1', 15, 1),
(36, 4, 1, 2, 'NU-POLO-S-C2', 20, 1),
(37, 4, 2, 2, 'NU-POLO-M-C2', 25, 1),
(38, 4, 3, 2, 'NU-POLO-L-C2', 25, 1),
(39, 4, 4, 2, 'NU-POLO-XL-C2', 20, 1),
(40, 4, 5, 2, 'NU-POLO-XXL-C2', 15, 1),
(41, 4, 1, 3, 'NU-POLO-S-C3', 20, 1),
(42, 4, 2, 3, 'NU-POLO-M-C3', 25, 1),
(43, 4, 3, 3, 'NU-POLO-L-C3', 25, 1),
(44, 4, 4, 3, 'NU-POLO-XL-C3', 20, 1),
(45, 4, 5, 3, 'NU-POLO-XXL-C3', 15, 1),
-- SP 5-7: Phu kien (Freesize=6, Den=1)
(46, 5, 6, 1, 'PK-KINH-FREESIZE-C1', 25, 1),
(47, 6, 6, 1, 'PK-MU-FREESIZE-C1', 30, 1),
(48, 7, 6, 1, 'PK-TUI-FREESIZE-C1', 20, 1);

-- AnhSanPham: Gan dung MaMauSac va MatAnh (truoc/sau/zoom) theo file that
INSERT INTO `AnhSanPham` (`MaAnh`, `MaSanPham`, `MaMauSac`, `DuongDan`, `MatAnh`, `ThuTu`) VALUES
-- SP 1: NAM-THUN (Den, Trang, Be)
(1, 1, 1, '/img/nam/den/thun_den_truoc.png', 'truoc', 1),
(2, 1, 1, '/img/nam/den/thun_den_sau.png', 'sau', 2),
(3, 1, 1, '/img/nam/den/thun_den_zoom.png', 'zoom', 3),
(4, 1, 2, '/img/nam/trang/thun_trang_truoc.png', 'truoc', 4),
(5, 1, 2, '/img/nam/trang/thun_trang_sau.png', 'sau', 5),
(6, 1, 2, '/img/nam/trang/thun_trang_zoom.png', 'zoom', 6),
(7, 1, 3, '/img/nam/be/thun_be_truoc.png', 'truoc', 7),
(8, 1, 3, '/img/nam/be/thun_be_sau.png', 'sau', 8),
(9, 1, 3, '/img/nam/be/thun_be_zoom.png', 'zoom', 9),
-- SP 2: NAM-POLO (Trang)
(10, 2, 2, '/img/nam/trang/polo_trang_truoc.png', 'truoc', 1),
(11, 2, 2, '/img/nam/trang/polo_trang_sau.png', 'sau', 2),
(12, 2, 2, '/img/nam/trang/polo_trang_zoom.png', 'zoom', 3),
-- SP 3: NU-THUN (Den, Be)
(13, 3, 1, '/img/nu/den/thun_den_truoc.png', 'truoc', 1),
(14, 3, 1, '/img/nu/den/thun_den_sau.png', 'sau', 2),
(15, 3, 1, '/img/nu/den/thun_den_zoompng.png', 'zoom', 3),
(16, 3, 3, '/img/nu/be/thun_be_truoc.png', 'truoc', 4),
(17, 3, 3, '/img/nu/be/thun_be_sau.png', 'sau', 5),
(18, 3, 3, '/img/nu/be/thun_be_zoom.png', 'zoom', 6),
-- SP 4: NU-POLO (Den, Trang, Be)
(19, 4, 1, '/img/nu/den/polo_den_truoc.png', 'truoc', 1),
(20, 4, 1, '/img/nu/den/polo_den_sau.png', 'sau', 2),
(21, 4, 1, '/img/nu/den/polo_den_zoom.png', 'zoom', 3),
(22, 4, 2, '/img/nu/trang/polo_trang_truoc.png', 'truoc', 4),
(23, 4, 3, '/img/nu/be/polo_be_truoc.png', 'truoc', 5),
(24, 4, 3, '/img/nu/be/polo_be_sau.png', 'sau', 6),
(25, 4, 3, '/img/nu/be/polo_be_zoom.png', 'zoom', 7),
-- SP 5-7: Phu kien (anh chung)
(26, 5, NULL, '/img/phu-kien/phukien_kinh.png', 'truoc', 1),
(27, 6, NULL, '/img/phu-kien/phukien_mu.png', 'truoc', 1),
(28, 7, NULL, '/img/phu-kien/phukien_tui.png', 'truoc', 1);

SET FOREIGN_KEY_CHECKS = 1;
