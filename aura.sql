CREATE DATABASE  IF NOT EXISTS `aura_fashion` /*!40100 DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci */ /*!80016 DEFAULT ENCRYPTION='N' */;
USE `aura_fashion`;
-- MySQL dump 10.13  Distrib 8.0.46, for Win64 (x86_64)
--
-- Host: localhost    Database: aura_fashion
-- ------------------------------------------------------
-- Server version	26.10.0

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;
SET @MYSQLDUMP_TEMP_LOG_BIN = @@SESSION.SQL_LOG_BIN;
SET @@SESSION.SQL_LOG_BIN= 0;

--
-- GTID state at the beginning of the backup 
--

SET @@GLOBAL.GTID_PURGED=/*!80000 '+'*/ '3a9a765d-d857-11f1-b13e-005056c00001:1-432';

--
-- Table structure for table `anhsanpham`
--

DROP TABLE IF EXISTS `anhsanpham`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `anhsanpham` (
  `MaAnh` int NOT NULL AUTO_INCREMENT,
  `MaSanPham` int NOT NULL,
  `MaMauSac` int DEFAULT NULL,
  `DuongDan` varchar(500) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `MatAnh` enum('truoc','sau','zoom') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'truoc',
  `ThuTu` smallint NOT NULL DEFAULT '1',
  PRIMARY KEY (`MaAnh`),
  UNIQUE KEY `MaSanPham` (`MaSanPham`,`ThuTu`),
  KEY `idx_anhsanpham_mausac` (`MaMauSac`),
  CONSTRAINT `anhsanpham_ibfk_1` FOREIGN KEY (`MaSanPham`) REFERENCES `sanpham` (`MaSanPham`) ON DELETE CASCADE,
  CONSTRAINT `fk_anhsanpham_mausac` FOREIGN KEY (`MaMauSac`) REFERENCES `mausac` (`MaMauSac`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=31 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `anhsanpham`
--

LOCK TABLES `anhsanpham` WRITE;
/*!40000 ALTER TABLE `anhsanpham` DISABLE KEYS */;
INSERT INTO `anhsanpham` VALUES (1,1,1,'/img/nam/den/thun_den_truoc.png','truoc',1),(2,1,1,'/img/nam/den/thun_den_sau.png','sau',2),(3,1,1,'/img/nam/den/thun_den_zoom.png','zoom',3),(4,1,2,'/img/nam/trang/thun_trang_truoc.png','truoc',4),(5,1,2,'/img/nam/trang/thun_trang_sau.png','sau',5),(6,1,2,'/img/nam/trang/thun_trang_zoom.png','zoom',6),(7,1,3,'/img/nam/be/thun_be_truoc.png','truoc',7),(8,1,3,'/img/nam/be/thun_be_sau.png','sau',8),(9,1,3,'/img/nam/be/thun_be_zoom.png','zoom',9),(10,2,2,'/img/nam/trang/polo_trang_truoc.png','truoc',1),(11,2,2,'/img/nam/trang/polo_trang_sau.png','sau',2),(12,2,2,'/img/nam/trang/polo_trang_zoom.png','zoom',3),(13,3,1,'/img/nu/den/thun_den_truoc.png','truoc',1),(14,3,1,'/img/nu/den/thun_den_sau.png','sau',2),(15,3,1,'/img/nu/den/thun_den_zoom.png','zoom',3),(16,3,3,'/img/nu/be/thun_be_truoc.png','truoc',4),(17,3,3,'/img/nu/be/thun_be_sau.png','sau',5),(18,3,3,'/img/nu/be/thun_be_zoom.png','zoom',6),(19,4,1,'/img/nu/den/polo_den_truoc.png','truoc',1),(20,4,1,'/img/nu/den/polo_den_sau.png','sau',2),(21,4,1,'/img/nu/den/polo_den_zoom.png','zoom',3),(22,4,2,'/img/nu/trang/polo_trang_truoc.png','truoc',4),(23,4,3,'/img/nu/be/polo_be_truoc.png','truoc',7),(24,4,3,'/img/nu/be/polo_be_sau.png','sau',8),(25,4,3,'/img/nu/be/polo_be_zoom.png','zoom',9),(26,5,NULL,'/img/phu-kien/phukien_kinh.png','truoc',1),(27,6,NULL,'/img/phu-kien/phukien_mu.png','truoc',1),(28,7,NULL,'/img/phu-kien/phukien_tui.png','truoc',1),(29,4,2,'/img/nam/trang/thun_trang_sau.png','sau',5),(30,4,2,'/img/nu/trang/polo_trang_zoom.png','zoom',6);
/*!40000 ALTER TABLE `anhsanpham` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `bienthesanpham`
--

DROP TABLE IF EXISTS `bienthesanpham`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `bienthesanpham` (
  `MaBienThe` int NOT NULL AUTO_INCREMENT,
  `MaSanPham` int NOT NULL,
  `MaKichThuoc` int NOT NULL,
  `MaMauSac` int NOT NULL,
  `SKU` varchar(60) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `SoLuongTon` int NOT NULL DEFAULT '0',
  `DangKinhDoanh` tinyint(1) NOT NULL DEFAULT '1',
  PRIMARY KEY (`MaBienThe`),
  UNIQUE KEY `SKU` (`SKU`),
  UNIQUE KEY `MaSanPham` (`MaSanPham`,`MaKichThuoc`,`MaMauSac`),
  KEY `MaKichThuoc` (`MaKichThuoc`),
  KEY `MaMauSac` (`MaMauSac`),
  CONSTRAINT `bienthesanpham_ibfk_1` FOREIGN KEY (`MaSanPham`) REFERENCES `sanpham` (`MaSanPham`),
  CONSTRAINT `bienthesanpham_ibfk_2` FOREIGN KEY (`MaKichThuoc`) REFERENCES `kichthuoc` (`MaKichThuoc`),
  CONSTRAINT `bienthesanpham_ibfk_3` FOREIGN KEY (`MaMauSac`) REFERENCES `mausac` (`MaMauSac`),
  CONSTRAINT `ck_bienthe_ton` CHECK ((`SoLuongTon` >= 0))
) ENGINE=InnoDB AUTO_INCREMENT=49 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `bienthesanpham`
--

LOCK TABLES `bienthesanpham` WRITE;
/*!40000 ALTER TABLE `bienthesanpham` DISABLE KEYS */;
INSERT INTO `bienthesanpham` VALUES (1,1,1,1,'NAM-THUN-S-C1',25,1),(2,1,2,1,'NAM-THUN-M-C1',29,1),(3,1,3,1,'NAM-THUN-L-C1',30,1),(4,1,4,1,'NAM-THUN-XL-C1',20,1),(5,1,5,1,'NAM-THUN-XXL-C1',15,1),(6,1,1,2,'NAM-THUN-S-C2',25,1),(7,1,2,2,'NAM-THUN-M-C2',30,1),(8,1,3,2,'NAM-THUN-L-C2',30,1),(9,1,4,2,'NAM-THUN-XL-C2',20,1),(10,1,5,2,'NAM-THUN-XXL-C2',15,1),(11,1,1,3,'NAM-THUN-S-C3',25,1),(12,1,2,3,'NAM-THUN-M-C3',30,1),(13,1,3,3,'NAM-THUN-L-C3',30,1),(14,1,4,3,'NAM-THUN-XL-C3',20,1),(15,1,5,3,'NAM-THUN-XXL-C3',15,1),(16,2,1,2,'NAM-POLO-S-C2',20,1),(17,2,2,2,'NAM-POLO-M-C2',25,1),(18,2,3,2,'NAM-POLO-L-C2',25,1),(19,2,4,2,'NAM-POLO-XL-C2',20,1),(20,2,5,2,'NAM-POLO-XXL-C2',15,1),(21,3,1,1,'NU-THUN-S-C1',25,1),(22,3,2,1,'NU-THUN-M-C1',30,1),(23,3,3,1,'NU-THUN-L-C1',25,1),(24,3,4,1,'NU-THUN-XL-C1',20,1),(25,3,5,1,'NU-THUN-XXL-C1',15,1),(26,3,1,3,'NU-THUN-S-C3',24,1),(27,3,2,3,'NU-THUN-M-C3',30,1),(28,3,3,3,'NU-THUN-L-C3',25,1),(29,3,4,3,'NU-THUN-XL-C3',20,1),(30,3,5,3,'NU-THUN-XXL-C3',15,1),(31,4,1,1,'NU-POLO-S-C1',20,1),(32,4,2,1,'NU-POLO-M-C1',25,1),(33,4,3,1,'NU-POLO-L-C1',25,1),(34,4,4,1,'NU-POLO-XL-C1',20,1),(35,4,5,1,'NU-POLO-XXL-C1',15,1),(36,4,1,2,'NU-POLO-S-C2',20,1),(37,4,2,2,'NU-POLO-M-C2',25,1),(38,4,3,2,'NU-POLO-L-C2',25,1),(39,4,4,2,'NU-POLO-XL-C2',20,1),(40,4,5,2,'NU-POLO-XXL-C2',15,1),(41,4,1,3,'NU-POLO-S-C3',20,1),(42,4,2,3,'NU-POLO-M-C3',25,1),(43,4,3,3,'NU-POLO-L-C3',25,1),(44,4,4,3,'NU-POLO-XL-C3',20,1),(45,4,5,3,'NU-POLO-XXL-C3',15,1),(46,5,6,1,'PK-KINH-FREESIZE-C1',25,1),(47,6,6,1,'PK-MU-FREESIZE-C1',30,1),(48,7,6,1,'PK-TUI-FREESIZE-C1',20,1);
/*!40000 ALTER TABLE `bienthesanpham` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `chitietdonhang`
--

DROP TABLE IF EXISTS `chitietdonhang`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `chitietdonhang` (
  `MaDongDon` int NOT NULL AUTO_INCREMENT,
  `MaDonHang` int NOT NULL,
  `MaBienThe` int NOT NULL,
  `TenSanPhamLucMua` varchar(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `SKULucMua` varchar(60) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `KichThuocLucMua` varchar(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `MauSacLucMua` varchar(60) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `DonGia` decimal(14,0) NOT NULL,
  `SoLuong` int NOT NULL,
  `ThanhTien` decimal(24,0) GENERATED ALWAYS AS ((`DonGia` * `SoLuong`)) STORED,
  PRIMARY KEY (`MaDongDon`),
  KEY `MaDonHang` (`MaDonHang`),
  KEY `MaBienThe` (`MaBienThe`),
  CONSTRAINT `chitietdonhang_ibfk_1` FOREIGN KEY (`MaDonHang`) REFERENCES `donhang` (`MaDonHang`) ON DELETE CASCADE,
  CONSTRAINT `chitietdonhang_ibfk_2` FOREIGN KEY (`MaBienThe`) REFERENCES `bienthesanpham` (`MaBienThe`),
  CONSTRAINT `ck_ctdh_dongia` CHECK ((`DonGia` > 0)),
  CONSTRAINT `ck_ctdh_soluong` CHECK ((`SoLuong` > 0))
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `chitietdonhang`
--

LOCK TABLES `chitietdonhang` WRITE;
/*!40000 ALTER TABLE `chitietdonhang` DISABLE KEYS */;
INSERT INTO `chitietdonhang` (`MaDongDon`, `MaDonHang`, `MaBienThe`, `TenSanPhamLucMua`, `SKULucMua`, `KichThuocLucMua`, `MauSacLucMua`, `DonGia`, `SoLuong`) VALUES (2,2,2,'Túi Đeo Vai Tối Giản AURA','SKU-AURA','Freesize','Đen',449000,1),(3,3,26,'Áo Thun Slim Fit AURA Nữ','NU-THUN-S-C3','S','Be Trầm',299000,1);
/*!40000 ALTER TABLE `chitietdonhang` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `chitietgiohang`
--

DROP TABLE IF EXISTS `chitietgiohang`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `chitietgiohang` (
  `MaDongGio` int NOT NULL AUTO_INCREMENT,
  `MaGioHang` int NOT NULL,
  `MaBienThe` int NOT NULL,
  `SoLuong` int NOT NULL,
  PRIMARY KEY (`MaDongGio`),
  KEY `MaBienThe` (`MaBienThe`),
  KEY `ix_gio_bienthe` (`MaGioHang`,`MaBienThe`),
  CONSTRAINT `chitietgiohang_ibfk_1` FOREIGN KEY (`MaGioHang`) REFERENCES `giohang` (`MaGioHang`) ON DELETE CASCADE,
  CONSTRAINT `chitietgiohang_ibfk_2` FOREIGN KEY (`MaBienThe`) REFERENCES `bienthesanpham` (`MaBienThe`),
  CONSTRAINT `ck_ctgh_soluong` CHECK ((`SoLuong` > 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `chitietgiohang`
--

LOCK TABLES `chitietgiohang` WRITE;
/*!40000 ALTER TABLE `chitietgiohang` DISABLE KEYS */;
/*!40000 ALTER TABLE `chitietgiohang` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `danhmuc`
--

DROP TABLE IF EXISTS `danhmuc`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `danhmuc` (
  `MaDanhMuc` int NOT NULL AUTO_INCREMENT,
  `MaDanhMucCha` int DEFAULT NULL,
  `TenDanhMuc` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `Slug` varchar(120) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `MoTa` varchar(500) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `AnhDaiDien` varchar(300) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `ThuTu` int NOT NULL DEFAULT '0',
  `HienThi` tinyint(1) NOT NULL DEFAULT '1',
  PRIMARY KEY (`MaDanhMuc`),
  UNIQUE KEY `uq_danhmuc_slug` (`Slug`),
  KEY `idx_danhmuc_cha` (`MaDanhMucCha`)
) ENGINE=InnoDB AUTO_INCREMENT=11 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `danhmuc`
--

LOCK TABLES `danhmuc` WRITE;
/*!40000 ALTER TABLE `danhmuc` DISABLE KEYS */;
INSERT INTO `danhmuc` VALUES (1,NULL,'Nam','nam','Thiết kế tối giản, phom dáng hiện đại và dễ phối dành cho nam giới.','/img/nam/den/thun_den_truoc.png',1,1),(2,NULL,'Nữ','nu','Đường cắt thanh lịch, tối giản và tinh tế dành cho nữ giới.','/img/nu/be/polo_be_truoc.png',2,1),(3,NULL,'Phụ kiện','phu-kien','Túi đeo vai, mũ lưỡi trai và kính mát hoàn thiện phong cách AURA.','/img/phu-kien/phukien_tui.png',3,1),(4,1,'Áo thun','nam-ao-thun','Áo thun cotton compact nam phom chuẩn, hỗ trợ in DTG sắc nét.','/img/nam/be/thun_be_truoc.png',1,1),(5,1,'Áo polo','nam-ao-polo','Áo polo nam dệt pique đứng dáng, thanh lịch và dễ phối.','/img/nam/trang/polo_trang_truoc.png',2,1),(6,2,'Áo thun','nu-ao-thun','Áo thun nữ phom tôn dáng, chất liệu thoáng mát, hỗ trợ in DTG.','/img/nu/be/thun_be_truoc.png',1,1),(7,2,'Áo polo','nu-ao-polo','Áo polo nữ cổ bẻ tối giản, thanh lịch cho công sở và dạo phố.','/img/nu/be/polo_be_truoc.png',2,1),(8,3,'Kính mát','phu-kien-kinh','Kính râm gọng acetate tối giản chống tia UV400.','/img/phu-kien/phukien_kinh.png',1,1),(9,3,'Mũ nón','phu-kien-mu','Mũ lưỡi trai cotton twill thêu logo AURA tối giản.','/img/phu-kien/phukien_mu.png',2,1),(10,3,'Túi xách','phu-kien-tui','Túi đeo vai tối giản tiện dụng từ AURA Studio.','/img/phu-kien/phukien_tui.png',3,1);
/*!40000 ALTER TABLE `danhmuc` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `donhang`
--

DROP TABLE IF EXISTS `donhang`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `donhang` (
  `MaDonHang` int NOT NULL AUTO_INCREMENT,
  `MaHienThi` varchar(40) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `MaTaiKhoan` int NOT NULL,
  `MaYeuCau` varchar(80) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  `TenNguoiNhan` varchar(120) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `DienThoaiNhan` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `DiaChiGiao` varchar(500) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `GhiChu` varchar(500) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `TienHang` decimal(18,0) NOT NULL,
  `PhiGiaoHang` decimal(14,0) NOT NULL,
  `TongThanhToan` decimal(19,0) GENERATED ALWAYS AS ((`TienHang` + `PhiGiaoHang`)) STORED,
  `PhuongThuc` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `TrangThaiThanhToan` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'CHUA_THANH_TOAN',
  `TrangThai` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'CHO_XAC_NHAN',
  `NgayDat` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`MaDonHang`),
  UNIQUE KEY `MaHienThi` (`MaHienThi`),
  UNIQUE KEY `MaTaiKhoan` (`MaTaiKhoan`,`MaYeuCau`),
  KEY `ix_don_khach_ngay` (`MaTaiKhoan`,`NgayDat`),
  KEY `ix_don_trangthai` (`TrangThai`,`TrangThaiThanhToan`),
  CONSTRAINT `donhang_ibfk_1` FOREIGN KEY (`MaTaiKhoan`) REFERENCES `taikhoan` (`MaTaiKhoan`),
  CONSTRAINT `ck_don_da_giao` CHECK (((`TrangThai` <> _utf8mb4'DA_GIAO') or (`TrangThaiThanhToan` = _utf8mb4'DA_THANH_TOAN'))),
  CONSTRAINT `ck_don_phigiao` CHECK ((`PhiGiaoHang` >= 0)),
  CONSTRAINT `ck_don_phuongthuc` CHECK ((`PhuongThuc` in (_utf8mb4'COD',_utf8mb4'QR'))),
  CONSTRAINT `ck_don_tienhang` CHECK ((`TienHang` >= 0)),
  CONSTRAINT `ck_don_trangthai` CHECK ((`TrangThai` in (_utf8mb4'CHO_XAC_NHAN',_utf8mb4'DA_XAC_NHAN',_utf8mb4'DANG_GIAO',_utf8mb4'DA_GIAO',_utf8mb4'HUY'))),
  CONSTRAINT `ck_don_tttt` CHECK ((`TrangThaiThanhToan` in (_utf8mb4'CHUA_THANH_TOAN',_utf8mb4'DA_THANH_TOAN')))
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `donhang`
--

LOCK TABLES `donhang` WRITE;
/*!40000 ALTER TABLE `donhang` DISABLE KEYS */;
INSERT INTO `donhang` (`MaDonHang`, `MaHienThi`, `MaTaiKhoan`, `MaYeuCau`, `TenNguoiNhan`, `DienThoaiNhan`, `DiaChiGiao`, `GhiChu`, `TienHang`, `PhiGiaoHang`, `PhuongThuc`, `TrangThaiThanhToan`, `TrangThai`, `NgayDat`) VALUES (2,'#AURA-ORD-4012',2,'REQ-1796050532861-4012','Tyson Ty','0123456789','123',NULL,449000,30000,'QR','DA_THANH_TOAN','DA_GIAO','2026-11-30 21:55:32'),(3,'#AURA-ORD-553623',2,'REQ-b4f67adf-f54c-48e1-9d47-f13a2a31b507','Tyson Ty','0123456789','123',NULL,299000,30000,'COD','CHUA_THANH_TOAN','DANG_GIAO','2026-12-02 21:36:53');
/*!40000 ALTER TABLE `donhang` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `giohang`
--

DROP TABLE IF EXISTS `giohang`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `giohang` (
  `MaGioHang` int NOT NULL AUTO_INCREMENT,
  `MaTaiKhoan` int NOT NULL,
  `CapNhatLuc` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`MaGioHang`),
  UNIQUE KEY `MaTaiKhoan` (`MaTaiKhoan`),
  CONSTRAINT `giohang_ibfk_1` FOREIGN KEY (`MaTaiKhoan`) REFERENCES `taikhoan` (`MaTaiKhoan`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `giohang`
--

LOCK TABLES `giohang` WRITE;
/*!40000 ALTER TABLE `giohang` DISABLE KEYS */;
INSERT INTO `giohang` VALUES (1,2,'2026-11-30 20:52:49');
/*!40000 ALTER TABLE `giohang` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `kichthuoc`
--

DROP TABLE IF EXISTS `kichthuoc`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `kichthuoc` (
  `MaKichThuoc` int NOT NULL AUTO_INCREMENT,
  `TenKichThuoc` varchar(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `ThuTu` smallint NOT NULL DEFAULT '1',
  PRIMARY KEY (`MaKichThuoc`),
  UNIQUE KEY `TenKichThuoc` (`TenKichThuoc`)
) ENGINE=InnoDB AUTO_INCREMENT=7 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `kichthuoc`
--

LOCK TABLES `kichthuoc` WRITE;
/*!40000 ALTER TABLE `kichthuoc` DISABLE KEYS */;
INSERT INTO `kichthuoc` VALUES (1,'S',1),(2,'M',2),(3,'L',3),(4,'XL',4),(5,'XXL',5),(6,'Freesize',6);
/*!40000 ALTER TABLE `kichthuoc` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `mauin`
--

DROP TABLE IF EXISTS `mauin`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `mauin` (
  `MaMauIn` int NOT NULL AUTO_INCREMENT,
  `TenMauIn` varchar(120) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `DuongDanPNG` varchar(500) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `LoaiMau` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `HienThi` tinyint(1) NOT NULL DEFAULT '1',
  `NhanKieuIn` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT 'A3 FRONT',
  `ViTriChoPhep` json DEFAULT NULL,
  `KichThuocPx` varchar(60) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT '3000 × 4000 px · 300 DPI',
  `DungLuongBytes` bigint NOT NULL DEFAULT '0',
  PRIMARY KEY (`MaMauIn`),
  CONSTRAINT `ck_mauin_loai` CHECK ((`LoaiMau` in (_utf8mb4'MAU_LON',_utf8mb4'LOGO')))
) ENGINE=InnoDB AUTO_INCREMENT=12 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `mauin`
--

LOCK TABLES `mauin` WRITE;
/*!40000 ALTER TABLE `mauin` DISABLE KEYS */;
INSERT INTO `mauin` VALUES (1,'AURA Graphic No.1','/img/big/Big1.png','MAU_LON',1,'A3 FRONT','[\"A3 FRONT\", \"BACK PRINT\"]','2400 × 3000 px · 300 DPI',1609363),(2,'IKAKU Niterune Patch','/img/big/Big2.png','MAU_LON',1,'A3+ MASTER','[\"A3+ MASTER\", \"BACK PRINT\"]','3200 × 2800 px · 300 DPI',8072365),(3,'CONTROL BEAR Chenille','/img/big/Big3.png','MAU_LON',1,'A3 FRONT','[\"A3 FRONT\", \"BACK PRINT\"]','2800 × 3200 px · 300 DPI',7747864),(4,'B.SHADOW Play With Us','/img/big/Big4.png','MAU_LON',1,'BACK PRINT','[\"A3 FRONT\", \"BACK PRINT\"]','2600 × 2400 px · 300 DPI',2951717),(5,'Nofuri Character','/img/big/Big5.png','MAU_LON',1,'A3 FRONT','[\"A3 FRONT\", \"BACK PRINT\"]','2400 × 3200 px · 300 DPI',3260658),(6,'LAZY CLUB Nap All Day','/img/big/Big6.png','MAU_LON',1,'BACK PRINT','[\"A3 FRONT\", \"BACK PRINT\"]','2600 × 2400 px · 300 DPI',3109912),(7,'Pop Art Sunglasses','/img/big/to.png','MAU_LON',1,'A3 FRONT','[\"A3 FRONT\", \"BACK PRINT\"]','2000 × 2000 px · 300 DPI',1794750),(8,'AURA Monogram AR','/img/logo/logo1.png','LOGO',1,'NGỰC TRÁI','[\"Ngực trái\", \"Tay áo trái\", \"Gáy cổ sau\"]','1000 × 1000 px · 300 DPI',62070),(9,'AURA Box Wordmark','/img/logo/logo2.png','LOGO',1,'NGỰC TRÁI','[\"Ngực trái\", \"Ngực phải\", \"Gáy cổ sau\"]','1000 × 1000 px · 300 DPI',24412),(10,'AURA Abstract Emblem','/img/logo/logo3.png','LOGO',1,'TAY ÁO','[\"Ngực trái\", \"Tay áo trái\", \"Tay áo phải\"]','1000 × 1000 px · 300 DPI',60550),(11,'AURA Minimal Badge','/img/logo/logo4.png','LOGO',1,'NGỰC TRÁI','[\"Ngực trái\", \"Tay áo trái\", \"Gáy cổ sau\"]','1000 × 1000 px · 300 DPI',41501);
/*!40000 ALTER TABLE `mauin` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `mauindonhang`
--

DROP TABLE IF EXISTS `mauindonhang`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `mauindonhang` (
  `MaDongDon` int NOT NULL,
  `MaViTriIn` int NOT NULL,
  `MaMauIn` int NOT NULL,
  PRIMARY KEY (`MaDongDon`,`MaViTriIn`),
  KEY `MaViTriIn` (`MaViTriIn`),
  KEY `MaMauIn` (`MaMauIn`),
  CONSTRAINT `mauindonhang_ibfk_1` FOREIGN KEY (`MaDongDon`) REFERENCES `chitietdonhang` (`MaDongDon`) ON DELETE CASCADE,
  CONSTRAINT `mauindonhang_ibfk_2` FOREIGN KEY (`MaViTriIn`) REFERENCES `vitriin` (`MaViTriIn`),
  CONSTRAINT `mauindonhang_ibfk_3` FOREIGN KEY (`MaMauIn`) REFERENCES `mauin` (`MaMauIn`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `mauindonhang`
--

LOCK TABLES `mauindonhang` WRITE;
/*!40000 ALTER TABLE `mauindonhang` DISABLE KEYS */;
INSERT INTO `mauindonhang` VALUES (3,1,2),(3,2,11);
/*!40000 ALTER TABLE `mauindonhang` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `mauingiohang`
--

DROP TABLE IF EXISTS `mauingiohang`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `mauingiohang` (
  `MaDongGio` int NOT NULL,
  `MaViTriIn` int NOT NULL,
  `MaMauIn` int NOT NULL,
  PRIMARY KEY (`MaDongGio`,`MaViTriIn`),
  KEY `MaViTriIn` (`MaViTriIn`),
  KEY `MaMauIn` (`MaMauIn`),
  CONSTRAINT `mauingiohang_ibfk_1` FOREIGN KEY (`MaDongGio`) REFERENCES `chitietgiohang` (`MaDongGio`) ON DELETE CASCADE,
  CONSTRAINT `mauingiohang_ibfk_2` FOREIGN KEY (`MaViTriIn`) REFERENCES `vitriin` (`MaViTriIn`),
  CONSTRAINT `mauingiohang_ibfk_3` FOREIGN KEY (`MaMauIn`) REFERENCES `mauin` (`MaMauIn`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `mauingiohang`
--

LOCK TABLES `mauingiohang` WRITE;
/*!40000 ALTER TABLE `mauingiohang` DISABLE KEYS */;
/*!40000 ALTER TABLE `mauingiohang` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `mausac`
--

DROP TABLE IF EXISTS `mausac`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `mausac` (
  `MaMauSac` int NOT NULL AUTO_INCREMENT,
  `TenMau` varchar(60) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `MaHex` char(7) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  PRIMARY KEY (`MaMauSac`),
  UNIQUE KEY `TenMau` (`TenMau`)
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `mausac`
--

LOCK TABLES `mausac` WRITE;
/*!40000 ALTER TABLE `mausac` DISABLE KEYS */;
INSERT INTO `mausac` VALUES (1,'Đen Basic','#000000'),(2,'Trắng Tinh Khôi','#FFFFFF'),(3,'Be Trầm','#E4D8C9');
/*!40000 ALTER TABLE `mausac` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `otp_codes`
--

DROP TABLE IF EXISTS `otp_codes`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `otp_codes` (
  `email` varchar(320) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `code` varchar(6) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `attempts` int NOT NULL DEFAULT '0',
  `expires_at` datetime NOT NULL,
  PRIMARY KEY (`email`),
  KEY `idx_otp_codes_expires_at` (`expires_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `otp_codes`
--

LOCK TABLES `otp_codes` WRITE;
/*!40000 ALTER TABLE `otp_codes` DISABLE KEYS */;
/*!40000 ALTER TABLE `otp_codes` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `sanpham`
--

DROP TABLE IF EXISTS `sanpham`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `sanpham` (
  `MaSanPham` int NOT NULL AUTO_INCREMENT,
  `MaDanhMuc` int NOT NULL,
  `MaHienThi` varchar(40) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `TenSanPham` varchar(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `MoTa` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `GiaBan` decimal(14,0) NOT NULL,
  `HoTroIn` tinyint(1) NOT NULL DEFAULT '0',
  `NoiBat` tinyint(1) NOT NULL DEFAULT '0',
  `DangKinhDoanh` tinyint(1) NOT NULL DEFAULT '1',
  PRIMARY KEY (`MaSanPham`),
  UNIQUE KEY `MaHienThi` (`MaHienThi`),
  KEY `ix_sanpham_loc` (`MaDanhMuc`,`DangKinhDoanh`,`GiaBan`),
  CONSTRAINT `sanpham_ibfk_1` FOREIGN KEY (`MaDanhMuc`) REFERENCES `danhmuc` (`MaDanhMuc`),
  CONSTRAINT `ck_sanpham_giaban` CHECK ((`GiaBan` > 0))
) ENGINE=InnoDB AUTO_INCREMENT=8 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `sanpham`
--

LOCK TABLES `sanpham` WRITE;
/*!40000 ALTER TABLE `sanpham` DISABLE KEYS */;
INSERT INTO `sanpham` VALUES (1,4,'NAM-THUN','Áo Thun Compact AURA Nam','Áo thun nam 100% Cotton Compact 250gsm dệt sợi đôi, đủ 3 màu Đen, Trắng, Be. Hỗ trợ in DTG sắc nét.',320000,1,1,1),(2,5,'NAM-POLO','Áo Polo Pique AURA Nam','Áo polo nam dệt pique đứng dáng, thoáng khí, màu trắng tinh khôi dễ phối đồ.',379000,1,1,1),(3,6,'NU-THUN','Áo Thun Slim Fit AURA Nữ','Áo thun nữ phom chuẩn mềm mịn, co giãn thoải mái, hỗ trợ in DTG theo mẫu.',299000,1,1,1),(4,7,'NU-POLO','Áo Polo Tối Giản AURA Nữ','Áo polo nữ cổ bẻ thanh lịch với 3 tông màu Đen, Trắng, Be chuẩn phong cách AURA.',369000,1,0,1),(5,8,'PK-KINH','Kính Mát Gọng Acetate AURA','Kính mát gọng acetate đen tối giản, tròng chống tia UV400.',299000,0,1,1),(6,9,'PK-MU','Mũ Lưỡi Trai Logo AURA','Nón lưỡi trai cotton twill thêu logo tối giản, khóa chỉnh kích thước phía sau.',249000,0,0,1),(7,10,'PK-TUI','Túi Đeo Vai Tối Giản AURA','Túi đeo vai phom gọn tinh tế, chất liệu bền đẹp cho nhu cầu hằng ngày.',449000,0,1,1);
/*!40000 ALTER TABLE `sanpham` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `taikhoan`
--

DROP TABLE IF EXISTS `taikhoan`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `taikhoan` (
  `MaTaiKhoan` int NOT NULL AUTO_INCREMENT,
  `HoTen` varchar(120) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `Email` varchar(254) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `SoDienThoai` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `DiaChi` varchar(500) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `MatKhauBam` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `VaiTro` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'KHACH_HANG',
  `BiKhoa` tinyint(1) NOT NULL DEFAULT '0',
  `NgayTao` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`MaTaiKhoan`),
  UNIQUE KEY `Email` (`Email`),
  KEY `ix_taikhoan_sdt` (`SoDienThoai`),
  CONSTRAINT `ck_taikhoan_vaitro` CHECK ((`VaiTro` in (_utf8mb4'KHACH_HANG',_utf8mb4'QUAN_TRI')))
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `taikhoan`
--

LOCK TABLES `taikhoan` WRITE;
/*!40000 ALTER TABLE `taikhoan` DISABLE KEYS */;
INSERT INTO `taikhoan` VALUES (1,'Quản trị viên','aura.admin@aura-studio.vn','0900000001',NULL,'$2b$10$lwE/iSerYF.PRok5IpW3deEiSodSYOvK2AKU3FCrXdKfg2rNtQd1i','QUAN_TRI',0,'2026-11-30 20:51:40'),(2,'Tyson Ty','modgamemoi@gmail.com','0123456789','123','$2b$10$c2OO1mJRmEePkV4c3yLPGe7HkEkbT3w33ok0BKdIz7dCpzpqVsU5K','KHACH_HANG',0,'2026-11-30 20:52:49');
/*!40000 ALTER TABLE `taikhoan` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `vitriin`
--

DROP TABLE IF EXISTS `vitriin`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `vitriin` (
  `MaViTriIn` int NOT NULL AUTO_INCREMENT,
  `MaViTri` varchar(40) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `TenViTri` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `LoaiMau` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  PRIMARY KEY (`MaViTriIn`),
  UNIQUE KEY `MaViTri` (`MaViTri`),
  CONSTRAINT `ck_vitri_loai` CHECK ((((`MaViTri` = _utf8mb4'MAU_LON') and (`LoaiMau` = _utf8mb4'MAU_LON')) or ((`MaViTri` <> _utf8mb4'MAU_LON') and (`LoaiMau` = _utf8mb4'LOGO')))),
  CONSTRAINT `ck_vitri_loaimau` CHECK ((`LoaiMau` in (_utf8mb4'MAU_LON',_utf8mb4'LOGO')))
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `vitriin`
--

LOCK TABLES `vitriin` WRITE;
/*!40000 ALTER TABLE `vitriin` DISABLE KEYS */;
INSERT INTO `vitriin` VALUES (1,'MAU_LON','A3 Front / Back Print','MAU_LON'),(2,'NGUC_TRAI','Ngực trái áo','LOGO'),(3,'TAY_AO','Tay áo','LOGO'),(4,'GAY_CO','Gáy cổ sau','LOGO');
/*!40000 ALTER TABLE `vitriin` ENABLE KEYS */;
UNLOCK TABLES;
SET @@SESSION.SQL_LOG_BIN = @MYSQLDUMP_TEMP_LOG_BIN;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-12-02 22:19:19
