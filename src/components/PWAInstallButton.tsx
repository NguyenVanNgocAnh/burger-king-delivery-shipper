import React, { useState } from "react";
import { Download, Smartphone } from "lucide-react";
import { usePWAInstall } from "../hooks/usePWAInstall";

interface PWAInstallButtonProps {
  variant?: "compact" | "card";
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = "compact",
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    if (variant === "card") {
      return (
        <button
          onClick={install}
          className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-bk-red hover:bg-bk-red-dark text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
        >
          <Download className="w-4 h-4 shrink-0" />
          Cài đặt ứng dụng Shipper
        </button>
      );
    }

    return (
      <button
        onClick={install}
        className="min-h-[40px] px-3.5 py-2 rounded-xl bg-bk-red hover:bg-bk-red-dark text-white text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        Cài đặt App
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          onClick={() => setShowIOSGuide(true)}
          className={
            variant === "card"
              ? "w-full min-h-[48px] px-4 py-3 rounded-xl border border-bk-brown/20 bg-white hover:bg-bk-cream-light text-bk-brown font-semibold text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
              : "min-h-[40px] px-3 py-2 rounded-xl border border-bk-brown/20 bg-white hover:bg-bk-cream-light text-bk-brown text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          }
        >
          <Smartphone className="w-3.5 h-3.5 shrink-0" />
          Cài lên iPhone
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
            <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl border border-bk-brown/10">
              <h3 className="text-lg font-bold text-bk-brown">
                Cài đặt trên iPhone / iPad
              </h3>
              <p className="mt-2 text-sm text-bk-brown/80 leading-relaxed">
                1. Nhấn nút <strong>Chia sẻ (Share)</strong> trên thanh công cụ
                Safari.
                <br />
                2. Cuộn xuống và chọn <strong>Thêm vào MH chính</strong> (Add
                to Home Screen).
              </p>
              <button
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full min-h-[44px] rounded-xl bg-bk-red text-white text-sm font-semibold hover:bg-bk-red-dark transition-colors cursor-pointer"
              >
                Đã hiểu
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
