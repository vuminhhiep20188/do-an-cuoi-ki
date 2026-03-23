import { Routes, Route, Navigate } from 'react-router-dom';
import { useEffect } from 'react';
import { useAuthStore } from './store/auth.store';
import { connectSocket, disconnectSocket } from './services/socket';
import { useNotificationStore } from './store/notification.store';
import { useWishlistStore } from './store/wishlist.store';
import { useCartStore } from './store/cart.store';
import toast from 'react-hot-toast';
import StoreLayout from './components/layout/StoreLayout';
import AdminLayout from './components/layout/AdminLayout';

// Store pages
import HomePage from './pages/store/HomePage';
import ProductsPage from './pages/store/ProductsPage';
import ProductDetailPage from './pages/store/ProductDetailPage';
import CartPage from './pages/store/CartPage';
import CheckoutPage from './pages/store/CheckoutPage';
import OrderSuccessPage from './pages/store/OrderSuccessPage';
import PromotionsPage from './pages/store/PromotionsPage';
import LoginPage from './pages/store/LoginPage';
import RegisterPage from './pages/store/RegisterPage';
import MyOrdersPage from './pages/store/MyOrdersPage';
import VNPayReturnPage from './pages/store/VNPayReturnPage';
import ProfilePage from './pages/store/ProfilePage';
import AuctionsPage from './pages/store/AuctionsPage';
import AuctionDetailPage from './pages/store/AuctionDetailPage';
import MyAuctionsPage from './pages/store/MyAuctionsPage';
import ExchangesPage from './pages/store/ExchangesPage';
import ExchangeDetailPage from './pages/store/ExchangeDetailPage';
import MyExchangesPage from './pages/store/MyExchangesPage';

// Admin pages
import DashboardPage from './pages/admin/DashboardPage';
import AdminProductsPage from './pages/admin/ProductsPage';
import AdminOrdersPage from './pages/admin/OrdersPage';
import AdminUsersPage from './pages/admin/UsersPage';
import AdminInventoryPage from './pages/admin/InventoryPage';
import AdminMarketingPage from './pages/admin/MarketingPage';
import AdminHRPage from './pages/admin/HRPage';
import AdminFinancePage from './pages/admin/FinancePage';
import AdminReportsPage from './pages/admin/ReportsPage';
import AdminInvoicesPage from './pages/admin/InvoicesPage';
import AdminReviewsPage from './pages/admin/ReviewsPage';
import PlatformOrdersPage from './pages/admin/PlatformOrdersPage';
import SuppliersPage from './pages/admin/SuppliersPage';
import PurchaseOrdersPage from './pages/admin/PurchaseOrdersPage';
import ReturnsPage from './pages/admin/ReturnsPage';
import PosPage from './pages/admin/PosPage';
import AuctionsAdminPage from './pages/admin/AuctionsAdminPage';
import ExchangeAdminPage from './pages/admin/ExchangeAdminPage';

function ProtectedRoute({ children, roles }: { children: JSX.Element; roles?: string[] }) {
  const { user } = useAuthStore();
  if (!user) return <Navigate to="/dang-nhap" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;
  return children;
}

const ADMIN_ROLES = ['admin', 'manager', 'staff_sales', 'staff_warehouse', 'accountant'];

export default function App() {
  const { user, accessToken } = useAuthStore();
  const { addRealtimeNotification, fetchNotifications, clear: clearNotifications } = useNotificationStore();
  const { fetchServerCart } = useCartStore();
  const { fetchIds: fetchWishlistIds, clear: clearWishlist } = useWishlistStore();

  useEffect(() => {
    if (!user || !accessToken) {
      disconnectSocket();
      clearNotifications();
      clearWishlist();
      return;
    }

    // Kết nối WebSocket
    const socket = connectSocket(accessToken);

    // Lắng nghe notification mới
    socket.on('notification', (notif: any) => {
      addRealtimeNotification(notif);
      toast(notif.title, {
        icon: notif.type === 'new_order' ? '🛒'
          : notif.type === 'order_status' ? '📦'
          : notif.type === 'low_stock' ? '⚠️'
          : notif.type === 'return_request' ? '🔄'
          : '🔔',
        duration: 4000,
      });
    });

    // Tải dữ liệu ban đầu
    fetchNotifications();
    if (user.role === 'customer') {
      fetchServerCart();
      fetchWishlistIds();
    }

    return () => {
      socket.off('notification');
    };
  }, [user?._id, accessToken]);

  return (
    <Routes>
      {/* Store */}
      <Route path="/" element={<StoreLayout />}>
        <Route index element={<HomePage />} />
        <Route path="san-pham" element={<ProductsPage />} />
        <Route path="san-pham/:slug" element={<ProductDetailPage />} />
        <Route path="gio-hang" element={<CartPage />} />
        <Route path="thanh-toan" element={<ProtectedRoute><CheckoutPage /></ProtectedRoute>} />
        <Route path="dat-hang-thanh-cong/:orderId" element={<OrderSuccessPage />} />
        <Route path="khuyen-mai" element={<PromotionsPage />} />
        <Route path="dang-nhap" element={<LoginPage />} />
        <Route path="dang-ky" element={<RegisterPage />} />
        <Route path="tai-khoan/don-hang" element={<ProtectedRoute><MyOrdersPage /></ProtectedRoute>} />
        <Route path="tai-khoan/thong-tin" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
        <Route path="thanh-toan/vnpay-return" element={<VNPayReturnPage />} />

        {/* Đấu giá */}
        <Route path="dau-gia" element={<AuctionsPage />} />
        <Route path="dau-gia/:id" element={<AuctionDetailPage />} />
        <Route path="tai-khoan/dau-gia" element={<ProtectedRoute><MyAuctionsPage /></ProtectedRoute>} />

        {/* Trao đổi */}
        <Route path="trao-doi" element={<ExchangesPage />} />
        <Route path="trao-doi/:id" element={<ExchangeDetailPage />} />
        <Route path="tai-khoan/trao-doi" element={<ProtectedRoute><MyExchangesPage /></ProtectedRoute>} />
      </Route>

      {/* Admin */}
      <Route
        path="/admin"
        element={
          <ProtectedRoute roles={ADMIN_ROLES}>
            <AdminLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<DashboardPage />} />
        <Route path="don-hang" element={<AdminOrdersPage />} />
        <Route path="san-pham" element={<AdminProductsPage />} />
        <Route path="kho-hang" element={<AdminInventoryPage />} />
        <Route path="kho/nhap-hang" element={<PurchaseOrdersPage />} />
        <Route path="kho/tra-hang" element={<ReturnsPage />} />
        <Route path="kho/nha-cung-cap" element={<SuppliersPage />} />
        <Route path="khach-hang" element={<AdminUsersPage />} />
        <Route path="marketing" element={<AdminMarketingPage />} />
        <Route path="nhan-su" element={<AdminHRPage />} />
        <Route path="tai-chinh" element={<AdminFinancePage />} />
        <Route path="bao-cao" element={<AdminReportsPage />} />
        <Route path="hoa-don" element={<AdminInvoicesPage />} />
        <Route path="danh-gia" element={<AdminReviewsPage />} />
        <Route path="san-tmdt" element={<PlatformOrdersPage />} />
        <Route path="pos" element={<PosPage />} />
        <Route path="dau-gia-quan-ly" element={<AuctionsAdminPage />} />
        <Route path="trao-doi-quan-ly" element={<ExchangeAdminPage />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
