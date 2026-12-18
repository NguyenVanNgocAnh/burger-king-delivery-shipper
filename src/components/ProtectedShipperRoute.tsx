import React from "react";
import { Link, Navigate } from "react-router-dom";
import { LogOut, ShieldAlert, ShieldCheck } from "lucide-react";
import { useAuth } from "../hooks/useAuth";

export const ProtectedShipperRoute: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const {
    firebaseUser,
    profile,
    loading,
    isShipperAuthorized,
    isAdminAuthorized,
    logout,
  } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-bk-cream">
        <div className="text-center space-y-2">
          <div className="w-8 h-8 border-3 border-bk-red border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm font-semibold text-bk-brown/75">
            Đang đồng bộ tài khoản Shipper...
          </p>
        </div>
      </div>
    );
  }

  if (!firebaseUser) {
    return <Navigate to="/dang-nhap" replace />;
  }

  if (!isShipperAuthorized) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-bk-cream px-4 py-10">
        <div className="w-full max-w-md bg-white rounded-2xl p-6 md:p-8 shadow-sm border border-bk-brown/10 space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-red-50 text-bk-red flex items-center justify-center">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-extrabold text-bk-brown">
            {isAdminAuthorized
              ? "Đây là cổng dành riêng cho tài khoản Shipper"
              : "Tài khoản chưa được cấp quyền Shipper"}
          </h1>
          <p className="text-sm text-bk-brown/75 leading-relaxed">
            Tài khoản <strong>{profile?.email || firebaseUser.email}</strong>{" "}
            hiện có vai trò{" "}
            <code className="px-1.5 py-0.5 rounded bg-bk-cream text-bk-brown font-mono text-xs">
              {profile?.role || "customer"}
            </code>
            . Chỉ tài khoản có{" "}
            <code className="font-mono text-xs">role = "shipper"</code> và{" "}
            <code className="font-mono text-xs">isLocked = false</code> mới được
            phép truy cập ứng dụng giao hàng.
          </p>

          <div className="rounded-xl bg-bk-cream-light p-3.5 text-xs text-bk-brown/80 space-y-1 border border-bk-brown/10">
            <p>
              <strong>UID tài khoản:</strong>{" "}
              <span className="font-mono break-all">{firebaseUser.uid}</span>
            </p>
            <p>
              Liên hệ quản trị viên để phê duyệt tài khoản của bạn trong quy
              trình quản trị Shipper.
            </p>
          </div>

          {isAdminAuthorized && (
            <Link
              to="/admin/shippers"
              className="w-full min-h-[48px] rounded-xl bg-bk-brown hover:opacity-90 text-white font-bold text-sm flex items-center justify-center gap-2 transition-opacity"
            >
              <ShieldCheck className="w-4 h-4" />
              Mở trang Quản trị & Phê duyệt Shipper
            </Link>
          )}

          <button
            onClick={logout}
            className="w-full min-h-[48px] rounded-xl bg-bk-red hover:bg-bk-red-dark text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Đăng xuất để đổi tài khoản
          </button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};
