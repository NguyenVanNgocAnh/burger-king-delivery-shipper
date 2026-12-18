import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import { AuthProvider } from "./hooks/useAuth";
import { ProtectedShipperRoute } from "./components/ProtectedShipperRoute";
import { ProtectedAdminRoute } from "./components/ProtectedAdminRoute";
import { ShipperLayout } from "./components/ShipperLayout";
import { OfflineIndicator } from "./components/OfflineIndicator";
import { LoginPage } from "./pages/auth/LoginPage";
import { ForgotPasswordPage } from "./pages/auth/ForgotPasswordPage";
import { OrdersPage } from "./pages/shipper/OrdersPage";
import { HistoryPage } from "./pages/shipper/HistoryPage";
import { ProfilePage } from "./pages/shipper/ProfilePage";
import { AdminShippersPage } from "./pages/admin/AdminShippersPage";

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Toaster position="top-center" />
        <OfflineIndicator />
        <Routes>
          <Route path="/dang-nhap" element={<LoginPage />} />
          <Route path="/quen-mat-khau" element={<ForgotPasswordPage />} />

          <Route
            path="/admin/shippers"
            element={
              <ProtectedAdminRoute>
                <AdminShippersPage />
              </ProtectedAdminRoute>
            }
          />

          <Route
            element={
              <ProtectedShipperRoute>
                <ShipperLayout />
              </ProtectedShipperRoute>
            }
          >
            <Route path="/" element={<OrdersPage />} />
            <Route path="/lich-su" element={<HistoryPage />} />
            <Route path="/tai-khoan" element={<ProfilePage />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
