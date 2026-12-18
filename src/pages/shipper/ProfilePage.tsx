import React, { useEffect, useState } from "react";
import { Database, KeyRound, LogOut, Save, Smartphone } from "lucide-react";
import toast from "react-hot-toast";
import { useAuth } from "../../hooks/useAuth";
import { useOnlineStatus } from "../../hooks/useOnlineStatus";
import { firebaseConfig } from "../../services/firebase";
import { isValidVNPhone } from "../../utils/format";
import { PWAInstallButton } from "../../components/PWAInstallButton";

export const ProfilePage: React.FC = () => {
  const {
    profile,
    updateShipperProfile,
    toggleOnlineStatus,
    changePassword,
    logout,
  } = useAuth();
  const isOnline = useOnlineStatus();

  const [fullName, setFullName] = useState(profile?.fullName || "");
  const [phone, setPhone] = useState(profile?.phone || "");
  const [vehicleType, setVehicleType] = useState(
    profile?.vehicleType || "Xe máy"
  );
  const [vehiclePlate, setVehiclePlate] = useState(
    profile?.vehiclePlate || ""
  );
  const [saving, setSaving] = useState(false);

  const [newPassword, setNewPassword] = useState("");
  const [updatingPassword, setUpdatingPassword] = useState(false);

  useEffect(() => {
    if (profile) {
      setFullName(profile.fullName);
      setPhone(profile.phone);
      setVehicleType(profile.vehicleType || "Xe máy");
      setVehiclePlate(profile.vehiclePlate || "");
    }
  }, [profile]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (fullName.trim().length < 2) {
      toast.error("Họ tên không hợp lệ.");
      return;
    }
    if (phone && !isValidVNPhone(phone)) {
      toast.error("Số điện thoại Việt Nam chưa hợp lệ.");
      return;
    }
    setSaving(true);
    try {
      await updateShipperProfile({
        fullName,
        phone,
        vehicleType,
        vehiclePlate,
      });
      toast.success("Đã cập nhật hồ sơ Shipper!");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Không thể lưu hồ sơ."
      );
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      toast.error("Mật khẩu mới phải từ 6 ký tự.");
      return;
    }
    setUpdatingPassword(true);
    try {
      await changePassword(newPassword);
      setNewPassword("");
      toast.success("Đã đổi mật khẩu!");
    } catch {
      toast.error(
        "Phiên đăng nhập đã cũ. Hãy đăng xuất và đăng nhập lại trước khi đổi mật khẩu."
      );
    } finally {
      setUpdatingPassword(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl p-5 border border-bk-brown/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs text-bk-brown/65">
            Vai trò: <span className="font-bold uppercase">{profile?.role}</span>{" "}
            · {profile?.email}
          </p>
          <h1 className="text-xl md:text-2xl font-extrabold text-bk-brown mt-0.5">
            {profile?.fullName}
          </h1>
        </div>

        <button
          onClick={() => toggleOnlineStatus(profile?.isOnline === false)}
          className={`min-h-[44px] px-4 py-2 rounded-xl font-bold text-xs transition-colors cursor-pointer whitespace-nowrap ${
            profile?.isOnline !== false
              ? "bg-emerald-600 text-white hover:bg-emerald-700"
              : "bg-stone-200 text-bk-brown hover:bg-stone-300"
          }`}
        >
          {profile?.isOnline !== false
            ? "Trạng thái: Đang trực"
            : "Trạng thái: Tạm nghỉ"}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Profile Form */}
        <form
          onSubmit={handleSaveProfile}
          className="bg-white rounded-2xl p-5 md:p-6 border border-bk-brown/10 space-y-4"
        >
          <h2 className="text-base font-extrabold text-bk-brown">
            Thông tin tài xế & phương tiện
          </h2>

          <div>
            <label className="block text-xs font-semibold mb-1">
              Họ và tên
            </label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-bk-brown/20 focus:border-bk-red outline-none text-sm"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">
              Số điện thoại liên hệ
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="0901234567"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-bk-brown/20 focus:border-bk-red outline-none text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">
                Loại xe
              </label>
              <select
                value={vehicleType}
                onChange={(e) => setVehicleType(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-bk-brown/20 bg-white focus:border-bk-red outline-none text-sm"
              >
                <option value="Xe máy">Xe máy</option>
                <option value="Xe máy điện">Xe máy điện</option>
                <option value="Xe đạp điện">Xe đạp điện</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Biển số xe
              </label>
              <input
                type="text"
                value={vehiclePlate}
                onChange={(e) => setVehiclePlate(e.target.value)}
                placeholder="59X1-123.45"
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-bk-brown/20 focus:border-bk-red outline-none text-sm uppercase font-mono"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[46px] rounded-xl bg-bk-red hover:bg-bk-red-dark text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {saving ? "Đang lưu..." : "Lưu thông tin"}
          </button>
        </form>

        {/* Security, Firebase Sync Info & PWA */}
        <div className="space-y-5">
          <div className="bg-white rounded-2xl p-5 md:p-6 border border-bk-brown/10 space-y-2.5 text-xs">
            <div className="flex items-center gap-2 text-base font-extrabold text-bk-brown">
              <Database className="w-4 h-4 text-bk-red" />
              <span>Kết nối dữ liệu thời gian thực</span>
            </div>
            <div className="flex justify-between py-1 border-b border-bk-brown/10">
              <span className="text-bk-brown/65">Dự án Firebase</span>
              <span className="font-mono font-bold text-bk-brown">
                {firebaseConfig.projectId}
              </span>
            </div>
            <div className="flex justify-between py-1 border-b border-bk-brown/10">
              <span className="text-bk-brown/65">UID Shipper</span>
              <span className="font-mono text-bk-brown truncate max-w-[200px]">
                {profile?.uid}
              </span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-bk-brown/65">Trạng thái mạng</span>
              <span
                className={
                  isOnline
                    ? "font-bold text-emerald-700"
                    : "font-bold text-amber-700"
                }
              >
                {isOnline ? "Trực tuyến (onSnapshot)" : "Mất kết nối mạng"}
              </span>
            </div>
            <div className="flex justify-between py-1 border-t border-bk-brown/10">
              <span className="text-bk-brown/65">Bộ nhớ đệm PII</span>
              <span className="font-semibold text-bk-brown">
                Chỉ lưu tạm RAM (bảo mật máy dùng chung)
              </span>
            </div>
          </div>

          <form
            onSubmit={handlePasswordChange}
            className="bg-white rounded-2xl p-5 md:p-6 border border-bk-brown/10 space-y-4"
          >
            <h2 className="text-base font-extrabold text-bk-brown flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-bk-red" />
              Đổi mật khẩu
            </h2>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Mật khẩu mới (tối thiểu 6 ký tự)"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-bk-brown/20 focus:border-bk-red outline-none text-sm"
            />
            <button
              type="submit"
              disabled={updatingPassword || !newPassword}
              className="w-full min-h-[44px] rounded-xl border border-bk-brown/20 hover:bg-bk-cream-light text-bk-brown font-bold text-sm transition-colors disabled:opacity-50 cursor-pointer"
            >
              {updatingPassword ? "Đang cập nhật..." : "Cập nhật mật khẩu"}
            </button>
          </form>

          <div className="bg-white rounded-2xl p-5 md:p-6 border border-bk-brown/10 space-y-3">
            <div className="flex items-center gap-2 text-base font-extrabold text-bk-brown">
              <Smartphone className="w-4 h-4 text-bk-red" />
              <span>Ứng dụng PWA trên điện thoại</span>
            </div>
            <PWAInstallButton variant="card" />

            <button
              onClick={logout}
              className="w-full min-h-[46px] rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              Đăng xuất tài khoản
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
