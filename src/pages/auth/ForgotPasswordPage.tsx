import React, { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Mail } from "lucide-react";
import toast from "react-hot-toast";
import { useAuth } from "../../hooks/useAuth";
import { isFirebaseConfigured } from "../../services/firebase";
import { isValidEmail } from "../../utils/format";

export const ForgotPasswordPage: React.FC = () => {
  const { resetPassword } = useAuth();
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFirebaseConfigured) {
      toast.error("Chưa cấu hình VITE_FIREBASE_API_KEY.");
      return;
    }
    if (!isValidEmail(email)) {
      toast.error("Email không đúng định dạng.");
      return;
    }
    setSubmitting(true);
    try {
      await resetPassword(email);
      setSent(true);
      toast.success("Đã gửi email đặt lại mật khẩu!");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Không thể gửi email đặt lại."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-bk-cream px-4 py-10">
      <div className="w-full max-w-md bg-white rounded-2xl p-6 md:p-8 shadow-sm border border-bk-brown/10 space-y-5">
        <Link
          to="/dang-nhap"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-bk-brown/70 hover:text-bk-red"
        >
          <ArrowLeft className="w-4 h-4" />
          Quay lại đăng nhập
        </Link>

        <div>
          <h1 className="text-xl font-extrabold text-bk-brown">
            Quên mật khẩu Shipper
          </h1>
          <p className="text-sm text-bk-brown/70 mt-1">
            Nhập email tài khoản để nhận liên kết đặt lại mật khẩu qua Firebase
            Authentication.
          </p>
        </div>

        {sent ? (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-sm text-emerald-800">
            Liên kết đặt lại mật khẩu đã được gửi đến <strong>{email}</strong>.
            Vui lòng kiểm tra hộp thư (kể cả thư rác).
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="relative">
              <Mail className="w-4 h-4 absolute left-3.5 top-3.5 text-bk-brown/45" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="email@example.com"
                className="w-full min-h-[44px] pl-10 pr-4 py-2.5 rounded-xl border border-bk-brown/20 focus:border-bk-red outline-none text-sm"
                required
              />
            </div>

            <button
              type="submit"
              disabled={submitting || !isFirebaseConfigured}
              className="w-full min-h-[48px] rounded-xl bg-bk-red hover:bg-bk-red-dark text-white font-bold text-sm transition-colors disabled:opacity-50 cursor-pointer"
            >
              {submitting ? "Đang gửi..." : "Gửi liên kết đặt lại"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
