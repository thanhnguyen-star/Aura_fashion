import { useEffect, useRef, useState } from 'react'
import { useAuth } from './context/AuthContext.jsx'
import { API_BASE, AUTH_UNAUTHORIZED_EVENT } from './utils/api.js'
import Banner from './components/Banner/Banner.jsx'
import CaNhanHoa from './components/CaNhanHoa/CaNhanHoa.jsx'
import DanhMuc from './components/DanhMuc/DanhMuc.jsx'
import DauTrang from './components/DauTrang/DauTrang.jsx'
import GioHangMini from './components/GioHangMini/GioHangMini.jsx'
import SanPhamTieuBieu from './components/SanPhamTieuBieu/SanPhamTieuBieu.jsx'
import AdminDashboard from './page/admin/AdminDashBoard.jsx'
import AdminLogin from './page/admin/AdminLogin.jsx'
import AdminCategories from './page/admin/AdminCategories.jsx'
import AdminTemplates from './page/admin/AdminTemplates.jsx'


import AdminProducts from './page/admin/AdminProducts.jsx'
import AdminOrders from './page/admin/AdminOrders.jsx'
import AdminCustomers from './page/admin/AdminCustomers.jsx'
import AuthModal from './components/AuthModal/AuthModal.jsx'
import ChiTietSanPham from './page/store/ChiTietSanPham.jsx'
import CheckoutWizard from './page/store/CheckoutWizard.jsx'
import LichSuDonHang from './page/store/LichSuDonHang.jsx'
import TrangDanhMuc from './page/store/TrangDanhMuc.jsx'
import TrangThietKe from './page/store/TrangThietKe.jsx'
import HoSoCaNhan from './page/store/HoSoCaNhan.jsx'
import SearchModal from './components/SearchModal/SearchModal.jsx'
import ProtectedRoute from './components/ProtectedRoute/ProtectedRoute.jsx'

import './App.css'

const NAV_STORAGE_KEY = 'aura_nav_state'
// Cờ đánh dấu mục lịch sử do chính ứng dụng tạo (pushState) -> chắc chắn có trang trước trong web
const HISTORY_FLAG = 'auraNav'
const CART_STORAGE_KEY = 'aura_cart_items'
const VALID_VIEWS = new Set([
  'store',
  'category',
  'product-detail',
  'login',
  'admin',
  'checkout',
  'profile',
  'my-orders',
])
const VALID_ADMIN_TABS = new Set([
  'dashboard',
  'products',
  'categories',
  'print-templates',
  'orders',
  'customers',
])
const ROUTE_HASH_PREFIXES = [
  '#san-pham',
  '#chi-tiet/',
  '#ho-so',
  '#don-hang',
  '#thanh-toan',
  '#dang-nhap',
  '#admin',
]

function isRouteHash(hash = '') {
  return ROUTE_HASH_PREFIXES.some((prefix) => hash === prefix || hash.startsWith(prefix))
}

function parseHashRoute(hash = '') {
  if (!hash) return null
  if (hash === '#san-pham') return { view: 'category' }
  if (hash.startsWith('#chi-tiet/')) {
    const id = Number(hash.slice('#chi-tiet/'.length))
    if (Number.isInteger(id) && id > 0) return { view: 'product-detail', selectedProductId: id }
  }
  if (hash === '#ho-so') return { view: 'profile' }
  if (hash === '#don-hang') return { view: 'my-orders' }
  if (hash === '#thanh-toan') return { view: 'checkout' }
  if (hash === '#dang-nhap') return { view: 'login' }
  if (hash === '#admin' || hash.startsWith('#admin/')) {
    const tab = hash.slice('#admin/'.length)
    return {
      view: 'admin',
      adminTab: VALID_ADMIN_TABS.has(tab) ? tab : 'dashboard',
    }
  }
  return null
}

function loadInitialNavState(currentUser) {
  let stored = {}
  try {
    const raw = sessionStorage.getItem(NAV_STORAGE_KEY)
    if (raw) stored = JSON.parse(raw) || {}
  } catch {
    stored = {}
  }

  const fromHash = parseHashRoute(window.location.hash)
  let view = fromHash?.view || (VALID_VIEWS.has(stored.view) ? stored.view : 'store')

  if (view === 'admin' && currentUser?.vaiTro !== 'QUAN_TRI') {
    view = currentUser ? 'store' : 'login'
  }

  const selectedProductId =
    fromHash?.selectedProductId ||
    (Number(stored.selectedProductId) > 0 ? Number(stored.selectedProductId) : 1)

  const selectedCategory =
    fromHash?.view === 'category' && stored.view !== 'category'
      ? 'all'
      : stored.selectedCategory || (window.location.hash === '#san-pham' ? 'all' : 'nam')

  const adminTab =
    fromHash?.adminTab ||
    (VALID_ADMIN_TABS.has(stored.adminTab) ? stored.adminTab : 'dashboard')

  return {
    view,
    selectedProductId,
    selectedCategory,
    catalogSub: stored.catalogSub || 'all',
    catalogSort: stored.catalogSort || 'popular',
    featuredCategory: stored.featuredCategory || 'ALL',
    adminTab,
    productsInitialCategoryId: stored.productsInitialCategoryId ?? null,
    ordersInitialStatus: stored.ordersInitialStatus || 'all',
  }
}

function loadInitialCart() {
  try {
    const raw = sessionStorage.getItem(CART_STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export default function App() {
  const { currentUser, setCurrentUser, logout } = useAuth()
  const [gioHang, setGioHang] = useState(loadInitialCart)
  const [dangMoGioHang, setDangMoGioHang] = useState(false)

  // Điều hướng màn hình (lưu qua URL hash & sessionStorage để F5 giữ nguyên trang)
  const [initialNav] = useState(() => loadInitialNavState(currentUser))
  const [view, setView] = useState(initialNav.view) // 'store' | 'category' | 'product-detail' | 'login' | 'admin' | 'checkout' | 'profile' | 'my-orders'
  const [selectedProductId, setSelectedProductId] = useState(initialNav.selectedProductId)
  const [selectedProductColor, setSelectedProductColor] = useState(null)
  const [designContext, setDesignContext] = useState(null)
  const [selectedCategory, setSelectedCategory] = useState(initialNav.selectedCategory)
  const [catalogSub, setCatalogSub] = useState(initialNav.catalogSub)
  const [catalogSort, setCatalogSort] = useState(initialNav.catalogSort)
  const [catalogNavKey, setCatalogNavKey] = useState(0)
  const [featuredCategory, setFeaturedCategory] = useState(initialNav.featuredCategory)
  const [storeCategoryTree, setStoreCategoryTree] = useState([])
  const [storeRefreshKey, setStoreRefreshKey] = useState(0)
  const [adminTab, setAdminTab] = useState(initialNav.adminTab)
  const [productsInitialCategoryId, setProductsInitialCategoryId] = useState(
    initialNav.productsInitialCategoryId,
  )
  const [productsNavKey, setProductsNavKey] = useState(0)
  const [ordersInitialStatus, setOrdersInitialStatus] = useState(initialNav.ordersInitialStatus)
  const [ordersNavKey, setOrdersNavKey] = useState(0)
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false)
  const [authModalKey, setAuthModalKey] = useState(0)
  const [authModalMode, setAuthModalMode] = useState('login')
  const [sessionNotice, setSessionNotice] = useState('')
  const [isSearchOpen, setIsSearchOpen] = useState(false)
  const isFirstNavSyncRef = useRef(true)

  useEffect(() => {
    try {
      sessionStorage.setItem(CART_STORAGE_KEY, JSON.stringify(gioHang))
    } catch {
      // ignore storage errors
    }
  }, [gioHang])

  useEffect(() => {
    try {
      sessionStorage.setItem(
        NAV_STORAGE_KEY,
        JSON.stringify({
          view,
          selectedProductId,
          selectedCategory,
          catalogSub,
          catalogSort,
          featuredCategory,
          adminTab,
          productsInitialCategoryId,
          ordersInitialStatus,
        }),
      )
    } catch {
      // ignore storage errors
    }

    let targetHash = null
    if (view === 'category') targetHash = '#san-pham'
    else if (view === 'product-detail') targetHash = `#chi-tiet/${selectedProductId}`
    else if (view === 'profile') targetHash = '#ho-so'
    else if (view === 'my-orders') targetHash = '#don-hang'
    else if (view === 'checkout') targetHash = '#thanh-toan'
    else if (view === 'login') targetHash = '#dang-nhap'
    else if (view === 'admin') targetHash = `#admin/${adminTab}`

    // Lần chạy đầu (tải trang / F5): chỉ chuẩn hoá URL, không tạo thêm mục lịch sử.
    // Các lần sau (người dùng chuyển trang trong web): pushState để nút Back / Alt+← quay về đúng trang trước.
    const isFirstSync = isFirstNavSyncRef.current
    isFirstNavSyncRef.current = false

    const syncUrl = (hash) => {
      const nextUrl = `${window.location.pathname}${window.location.search}${hash}`
      if (isFirstSync) {
        window.history.replaceState(window.history.state, '', nextUrl)
      } else {
        window.history.pushState({ [HISTORY_FLAG]: true }, '', nextUrl)
      }
    }

    if (targetHash) {
      if (window.location.hash !== targetHash) syncUrl(targetHash)
    } else if (isRouteHash(window.location.hash)) {
      syncUrl('')
    }
  }, [
    view,
    selectedProductId,
    selectedCategory,
    catalogSub,
    catalogSort,
    featuredCategory,
    adminTab,
    productsInitialCategoryId,
    ordersInitialStatus,
  ])

  useEffect(() => {
    const handleHashChange = () => {
      const parsed = parseHashRoute(window.location.hash)
      if (!parsed) {
        if (
          !window.location.hash ||
          window.location.hash === '#trang-chu' ||
          window.location.hash === '#ca-nhan-hoa' ||
          window.location.hash === '#danh-muc'
        ) {
          setView('store')
        }
        return
      }
      if (parsed.view === 'admin' && currentUser?.vaiTro !== 'QUAN_TRI') {
        setView(currentUser ? 'store' : 'login')
        return
      }
      if (parsed.selectedProductId) {
        setSelectedProductId(parsed.selectedProductId)
        setSelectedProductColor(null)
      }
      if (parsed.adminTab) setAdminTab(parsed.adminTab)
      setView(parsed.view)
    }

    window.addEventListener('hashchange', handleHashChange)
    return () => window.removeEventListener('hashchange', handleHashChange)
  }, [currentUser])

  const openLoginModal = (notice = '', mode = 'login') => {
    setSessionNotice(notice)
    setAuthModalMode(mode)
    setAuthModalKey((prev) => prev + 1)
    setIsAuthModalOpen(true)
  }

  const openCatalogPage = (slug = 'all', options = {}) => {
    setSelectedCategory(slug)
    setCatalogSub(options.sub || 'all')
    setCatalogSort(options.sort || 'popular')
    setCatalogNavKey((prev) => prev + 1)
    setView('category')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // Quay lại đúng trang trước đó (giống nút Back của trình duyệt).
  // Nếu không có trang trước trong web (vd: mở thẳng link chi tiết sản phẩm) thì dùng phương án dự phòng.
  const goBack = (fallback) => {
    if (window.history.state?.[HISTORY_FLAG]) {
      window.history.back()
    } else {
      fallback()
    }
  }

  useEffect(() => {
    let isMounted = true
    const loadStoreCategories = async () => {
      try {
        const res = await fetch(`${API_BASE}/api/store/categories`)
        const json = await res.json().catch(() => ({}))
        if (isMounted && res.ok && json.success) {
          setStoreCategoryTree(json.tree || [])
        }
      } catch (err) {
        console.warn('Không tải được danh mục cửa hàng:', err)
      }
    }
    loadStoreCategories()
    return () => {
      isMounted = false
    }
  }, [storeRefreshKey])

  useEffect(() => {
    const handleUnauthorized = (e) => {
      const msg = e.detail?.message || 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.'
      setSessionNotice(msg)
      setView((currentView) => {
        if (currentView === 'admin') {
          return 'login'
        }
        setAuthModalKey((prev) => prev + 1)
        setIsAuthModalOpen(true)
        return currentView
      })
    }

    window.addEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized)
    return () => window.removeEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized)
  }, [])

  const themVaoGio = (sanPham) => {
    setGioHang((danhSachHienTai) => {
      const id = sanPham.id || `${sanPham.productId || 'sp'}-${sanPham.variantId || 'var'}-${Date.now()}`
      const sanPhamDaCo = danhSachHienTai.find((item) => item.id === id)

      const newItem = {
        id,
        productId: sanPham.productId || null,
        variantId: sanPham.variantId || null,
        sku: sanPham.sku || null,
        ten: sanPham.name || sanPham.ten || 'Áo thun AURA',
        gia: Number(sanPham.price || sanPham.gia || 0),
        soLuong: Number(sanPham.quantity || sanPham.soLuong || 1),
        anh: sanPham.productImage || sanPham.anh || '/img/nam/den/thun_den_truoc.png',
        size: sanPham.size || null,
        color: sanPham.color || null,
        colorHex: sanPham.colorHex || null,
        printTemplate: sanPham.printTemplate || null,
        printLocation: sanPham.printLocation || null,
        printTemplateId: sanPham.printTemplateId ?? null,
        printLocationId: sanPham.printLocationId ?? null,
        prints: Array.isArray(sanPham.prints) ? sanPham.prints : undefined,
        hasPrint: Boolean(sanPham.hasPrint),
      }

      if (sanPhamDaCo) {
        return danhSachHienTai.map((item) =>
          item.id === id
            ? { ...item, soLuong: item.soLuong + (sanPham.quantity || 1) }
            : item,
        )
      }

      return [...danhSachHienTai, newItem]
    })

    setDangMoGioHang(true)
  }

  const xoaKhoiGio = (id) => {
    setGioHang((danhSachHienTai) =>
      danhSachHienTai.filter((item) => item.id !== id),
    )
  }

  const capNhatSoLuong = (id, delta) => {
    setGioHang((danhSachHienTai) =>
      danhSachHienTai
        .map((item) => {
          if (item.id !== id) return item
          const nextQty = (item.soLuong || 1) + delta
          return nextQty > 0 ? { ...item, soLuong: nextQty } : null
        })
        .filter(Boolean),
    )
  }

  const tongSoLuong = gioHang.reduce(
    (tong, item) => tong + item.soLuong,
    0,
  )

  const handleLoginSuccess = (user) => {
    setSessionNotice('')
    setCurrentUser(user)
    if (user.vaiTro === 'QUAN_TRI') {
      setView('admin')
    } else {
      setView('store')
    }
  }

  const handleLogout = () => {
    setSessionNotice('')
    logout()
    setView('store')
  }

  // Màn hình Đăng nhập
  if (view === 'login') {
    return (
      <AdminLogin
        onLoginSuccess={handleLoginSuccess}
        onBackToStore={() => setView('store')}
        onOpenRegister={() => {
          setView('store')
          openLoginModal('', 'register')
        }}
        onSelectCategory={(slug) => {
          setSelectedCategory(slug)
          setView('category')
        }}
        sessionNotice={sessionNotice}
      />
    )
  }

  // Màn hình Quản trị (chỉ mở khi đúng vai trò QUAN_TRI)
  if (view === 'admin' && currentUser?.vaiTro === 'QUAN_TRI') {
    const handleAdminNavigate = (tab, options = {}) => {
      if (tab === 'orders') {
        setOrdersInitialStatus(options.status || 'all')
        setOrdersNavKey((prev) => prev + 1)
      }
      if (tab === 'products') {
        setProductsInitialCategoryId(options.categoryId ?? null)
        setProductsNavKey((prev) => prev + 1)
      }
      setAdminTab(tab)
    }

    const adminProps = {
      adminUser: currentUser,
      onNavigate: handleAdminNavigate,
      onLogout: () => {
        setStoreRefreshKey((k) => k + 1)
        handleLogout()
      },
      onBackToStore: () => {
        setStoreRefreshKey((k) => k + 1)
        setView('store')
      },
    }

    switch (adminTab) {
      case 'products':
        return (
          <AdminProducts
            key={productsNavKey}
            initialCategoryId={productsInitialCategoryId}
            {...adminProps}
          />
        )

      case 'categories':
        return (
          <AdminCategories
            {...adminProps}
            onViewCategoryOnStore={(cat) => {
              setStoreRefreshKey((k) => k + 1)
              openCatalogPage(cat?.Slug || 'all')
            }}
          />
        )
      case 'print-templates':
        return <AdminTemplates {...adminProps} />
      case 'orders':
        return (
          <AdminOrders
            key={ordersNavKey}
            initialStatus={ordersInitialStatus}
            {...adminProps}
          />
        )
      case 'customers':
        return <AdminCustomers {...adminProps} />
      case 'dashboard':
      default:
        return <AdminDashboard {...adminProps} />
    }
  }

  // Màn hình mặc định: Cửa hàng AURA
  return (
    <>
      <DauTrang
        soLuong={tongSoLuong}
        moGioHang={() => setDangMoGioHang(true)}
        currentUser={currentUser}
        categoryTree={storeCategoryTree}
        onOpenLogin={() => openLoginModal('')}
        onOpenAdmin={(tab = 'dashboard') => {
          setView('admin')
          setAdminTab(tab)
        }}
        onChonMucTaiKhoan={(muc) => {
          if (muc === 'ho-so') {
            setView('profile')
          } else if (muc === 'don-hang') {
            setView('my-orders')
          } else if (muc === 'thiet-ke-png') {
            setSelectedProductId(1)
            setSelectedProductColor(null)
            setView('product-detail')
          }
        }}
        onOpenSearch={() => setIsSearchOpen(true)}
        onLogout={handleLogout}
        onSelectCategory={(slug, options) => openCatalogPage(slug, options)}
        onNavigateStore={(hash) => {
          setView('store')
          setTimeout(() => {
            if (!hash || hash === '#trang-chu') {
              window.scrollTo({ top: 0, behavior: 'smooth' })
              return
            }
            const target = document.querySelector(hash)
            if (target) {
              target.scrollIntoView({ behavior: 'smooth' })
            }
          }, 50)
        }}
      />

      <AuthModal
        key={authModalKey}
        isOpen={isAuthModalOpen}
        onClose={() => {
          setIsAuthModalOpen(false)
          setSessionNotice('')
        }}
        onSuccess={handleLoginSuccess}
        initialMode={authModalMode}
        sessionNotice={sessionNotice}
      />

      <SearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        onSelectProduct={(id) => {
          setSelectedProductId(id)
          setSelectedProductColor(null)
          setView('product-detail')
        }}
      />

      {view === 'checkout' ? (
        <ProtectedRoute
          currentUser={currentUser}
          onOpenLogin={() => openLoginModal('')}
          onBackToStore={() => setView('store')}
          title="Thanh Toán Đơn Hàng"
          message="Vui lòng đăng nhập hoặc liên kết Google để tiến hành đặt hàng và lưu lại đơn của bạn."
        >
          <CheckoutWizard
            cartItems={gioHang}
            onUpdateCart={setGioHang}
            onBackToStore={() => setView('store')}
            currentUser={currentUser}
            onUpdateUser={(updated) => setCurrentUser(updated)}
            onViewOrders={() => setView('my-orders')}
          />
        </ProtectedRoute>
      ) : view === 'category' ? (
        <TrangDanhMuc
          key={catalogNavKey}
          categorySlug={selectedCategory}
          initialSub={catalogSub}
          initialSort={catalogSort}
          categoryTree={storeCategoryTree}
          refreshKey={storeRefreshKey}
          onChangeCategory={(slug) => openCatalogPage(slug)}
          onBackToStore={() => {
            setView('store')
            window.scrollTo({ top: 0, behavior: 'smooth' })
          }}
          onSelectProduct={(id, colorHex = null) => {
            setSelectedProductId(id)
            setSelectedProductColor(colorHex || null)
            setView('product-detail')
            window.scrollTo({ top: 0, behavior: 'smooth' })
          }}
          themVaoGio={themVaoGio}
        />
      ) : view === 'my-orders' ? (
        <ProtectedRoute
          currentUser={currentUser}
          onOpenLogin={() => openLoginModal('')}
          onBackToStore={() => setView('store')}
          title="Lịch Sử Đơn Hàng"
          message="Vui lòng đăng nhập để xem lịch sử đặt hàng và trạng thái vận chuyển của bạn."
        >
          <LichSuDonHang
            currentUser={currentUser}
            onBackToStore={() => setView('store')}
            onOpenLogin={() => openLoginModal('')}
          />
        </ProtectedRoute>
      ) : view === 'profile' ? (
        <ProtectedRoute
          currentUser={currentUser}
          onOpenLogin={() => openLoginModal('')}
          onBackToStore={() => setView('store')}
          title="Hồ Sơ Cá Nhân"
          message="Vui lòng đăng nhập để xem và quản lý thông tin tài khoản của bạn."
        >
          <HoSoCaNhan
            currentUser={currentUser}
            onBackToStore={() => setView('store')}
            onUpdateUser={(updated) => setCurrentUser(updated)}
          />
        </ProtectedRoute>
      ) : view === 'product-detail' ? (
        <ChiTietSanPham
          productId={selectedProductId}
          initialColorHex={selectedProductColor}
          onBackToStore={() => setView('store')}
          onGoBack={() => goBack(() => setView('store'))}
          onAddToCart={themVaoGio}
          onBuyNow={() => {
            setDangMoGioHang(false)
            setView('checkout')
          }}
          onStartDesign={(ctx) => {
            setDesignContext(ctx)
            setView('design')
            window.scrollTo({ top: 0, behavior: 'smooth' })
          }}
        />
      ) : view === 'design' ? (
        <TrangThietKe
          designContext={designContext}
          onBackToProduct={(prodId, colorHex) => {
            if (prodId) {
              setSelectedProductId(prodId)
              setSelectedProductColor(colorHex || null)
            }
            setView('product-detail')
          }}
          onBackToStore={() => setView('store')}
          onAddToCart={themVaoGio}
          onBuyNow={() => {
            setDangMoGioHang(false)
            setView('checkout')
          }}
        />
      ) : (
        <main>
          <Banner />
          <DanhMuc
            categoryTree={storeCategoryTree}
            onSelectCategory={(slug) => openCatalogPage(slug)}
            onViewAllProducts={() => openCatalogPage('all')}
          />
          <SanPhamTieuBieu
            themVaoGio={themVaoGio}
            categoryTree={storeCategoryTree}
            refreshKey={storeRefreshKey}
            activeCategory={featuredCategory}
            onSelectCategory={setFeaturedCategory}
            onViewAllProducts={() => openCatalogPage('all')}
            onSelectProduct={(id) => {
              setSelectedProductId(id)
              setSelectedProductColor(null)
              setView('product-detail')
            }}
          />
          <CaNhanHoa
            onStartCustomizing={(id = 1) => {
              setSelectedProductId(id)
              setSelectedProductColor(null)
              setView('product-detail')
            }}
          />
        </main>
      )}

      <GioHangMini
        danhSach={gioHang}
        dangMo={dangMoGioHang}
        dongGioHang={() => setDangMoGioHang(false)}
        xoaKhoiGio={xoaKhoiGio}
        capNhatSoLuong={capNhatSoLuong}
        onOpenCheckout={() => {
          setDangMoGioHang(false)
          setView('checkout')
        }}
      />
    </>
  )
}