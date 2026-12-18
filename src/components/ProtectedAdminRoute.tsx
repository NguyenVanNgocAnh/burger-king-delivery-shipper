import React from "react";
import { Navigate } from "react-router-dom";
import { LogOut, ShieldAlert } from "lucide-react";
import { useAuth } from "../hooks/useAuth";

export const ProtectedAdminRoute: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { firebaseUser, profile, loading, isAdminAuthorized, logout } =
    useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-bk-cream">
        <div className="text-center space-y-2">
          <div className="w-8 h-8 border-3 border-bk-red border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm font-semibold text-bk-brown/75">
            Đang xác thực quyền Quản trị viên...
          </p>
        </div>
      </div>
    );
  }

  if (!firebaseUser) {
    return <Navigate to="/dang-nhap" replace />;
  }

  if (!isAdminAuthorized) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-bk-cream px-4 py-10">
        <div className="w-full max-w-md bg-white rounded-2xl p-6 md:p-8 shadow-sm border border-bk-brown/10 space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-red-50 text-bk-red flex items-center justify-center">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-extrabold text-bk-brown">
            Khu vực dành riêng cho Quản trị viên
          </h1>
          <p className="text-sm text-bk-brown/75 leading-relaxed">
            Tài khoản <strong>{profile?.email || firebaseUser.email}</strong>{" "}
            không có quyền <code className="font-mono text-xs">admin</code> để
            phê duyệt tài xế Shipper.
          </p>
          <button
            onClick={logout}
            className="w-full min-h-[48px] rounded-xl bg-bk-red hover:bg-bk-red-dark text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Đăng xuất
          </button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};
