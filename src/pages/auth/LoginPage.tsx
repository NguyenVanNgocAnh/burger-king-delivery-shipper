import React, { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { AlertCircle, Bike, Lock, LogIn, Mail, ShieldCheck } from "lucide-react";
import toast from "react-hot-toast";
import { useAuth } from "../../hooks/useAuth";
import {
  firebaseConfig,
  firebaseInitError,
  isFirebaseConfigured,
} from "../../services/firebase";
import { PWAInstallButton } from "../../components/PWAInstallButton";

export const LoginPage: React.FC = () => {
  const {
    firebaseUser,
    isAdminAuthorized,
    loading,
    loginWithEmail,
    loginWithGoogle,
  } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (!loading && firebaseUser) {
    return (
      <Navigate to={isAdminAuthorized ? "/admin/shippers" : "/"} replace />
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFirebaseConfigured) {
      toast.error("Chưa cấu hình VITE_FIREBASE_API_KEY.");
      return;
    }
    setSubmitting(true);
    try {
      const prof = await loginWithEmail(email, password);
      if (prof.role === "admin") {
        toast.success("Đăng nhập Quản trị viên thành công!");
        navigate("/admin/shippers");
      } else {
        toast.success("Đăng nhập thành công!");
        navigate("/");
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Đăng nhập thất bại.";
      toast.error(
        msg.includes("invalid-credential") || msg.includes("wrong-password")
          ? "Email hoặc mật khẩu chưa chính xác."
          : msg
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    if (!isFirebaseConfigured) {
      toast.error("Chưa cấu hình VITE_FIREBASE_API_KEY.");
      return;
    }
    setSubmitting(true);
    try {
      const prof = await loginWithGoogle();
      if (prof.role === "admin") {
        navigate("/admin/shippers");
      } else {
        navigate("/");
      }
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Không thể đăng nhập bằng Google."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-bk-cream px-4 py-10">
      <div className="w-full max-w-md space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-bk-red text-white flex items-center justify-center shrink-0">
              <Bike className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold text-bk-brown leading-tight">
                Burger King Shipper
              </h1>
              <p className="text-xs text-bk-brown/65">
                Cổng giao hàng nội bộ · Dự án {firebaseConfig.projectId}
              </p>
            </div>
          </div>
          <PWAInstallButton variant="compact" />
        </div>

        {!isFirebaseConfigured && (
          <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 text-xs text-amber-900 space-y-1.5">
            <div className="flex items-center gap-2 font-bold">
              <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
              <span>Cần cấu hình VITE_FIREBASE_API_KEY</span>
            </div>
            <p className="leading-relaxed">
              {firebaseInitError} Hãy kiểm tra biến môi trường{" "}
              <code className="font-mono bg-amber-100 px-1 py-0.5 rounded">
                VITE_FIREBASE_API_KEY
              </code>{" "}
              để kích hoạt Firebase Authentication và Cloud Firestore.
            </p>
          </div>
        )}

        <div className="bg-white rounded-2xl p-6 md:p-8 shadow-sm border border-bk-brown/10">
          <h2 className="text-xl font-extrabold text-bk-brown">
            Đăng nhập tài xế
          </h2>
          <p className="text-sm text-bk-brown/70 mt-1 mb-6">
            Chỉ tài khoản được Quản trị viên cấp quyền{" "}
            <code className="font-mono text-xs">shipper</code> mới có thể nhận
            đơn giao hàng.
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-semibold mb-1.5">
                Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 absolute left-3.5 top-3.5 text-bk-brown/45" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="shipper@burgerking.vn"
                  className="w-full min-h-[44px] pl-10 pr-4 py-2.5 rounded-xl border border-bk-brown/20 focus:border-bk-red outline-none text-sm"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold mb-1.5">
                Mật khẩu
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 absolute left-3.5 top-3.5 text-bk-brown/45" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••"
                  className="w-full min-h-[44px] pl-10 pr-4 py-2.5 rounded-xl border border-bk-brown/20 focus:border-bk-red outline-none text-sm"
                  required
                />
              </div>
            </div>

            <div className="flex justify-end">
              <Link
                to="/quen-mat-khau"
                className="text-xs font-semibold text-bk-red hover:underline py-1"
              >
                Quên mật khẩu?
              </Link>
            </div>

            <button
              type="submit"
              disabled={submitting || !isFirebaseConfigured}
              className="w-full min-h-[48px] rounded-xl bg-bk-red hover:bg-bk-red-dark text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              {submitting ? "Đang xác thực..." : "Đăng nhập"}
            </button>
          </form>

          <div className="my-5 flex items-center gap-3 text-xs text-bk-brown/45">
            <div className="h-px bg-bk-brown/15 flex-1" />
            <span>HOẶC</span>
            <div className="h-px bg-bk-brown/15 flex-1" />
          </div>

          <button
            type="button"
            onClick={handleGoogle}
            disabled={submitting || !isFirebaseConfigured}
            className="w-full min-h-[46px] px-4 rounded-xl border border-bk-brown/20 font-semibold text-sm hover:bg-bk-cream-light flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
          >
            <span className="font-extrabold text-bk-red">G</span>
            Tiếp tục với Google
          </button>

          <div className="mt-6 pt-4 border-t border-bk-brown/10 flex items-start gap-2.5 text-xs text-bk-brown/70 leading-relaxed">
            <ShieldCheck className="w-4 h-4 text-bk-red shrink-0 mt-0.5" />
            <span>
              Không hỗ trợ tự đăng ký tài khoản Shipper công khai. Tài khoản
              tài xế mới cần được Quản trị viên phê duyệt trong hệ thống.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
