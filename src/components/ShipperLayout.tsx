import React from "react";
import { NavLink, Outlet } from "react-router-dom";
import { ClipboardList, History, LogOut, UserCircle } from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import { PWAInstallButton } from "./PWAInstallButton";

export const ShipperLayout: React.FC = () => {
  const { profile, logout } = useAuth();

  return (
    <div className="min-h-screen flex flex-col bg-bk-cream text-bk-brown">
      {/* Top Bar: 3-zone contract, <= 56px height */}
      <header className="sticky top-0 z-30 h-14 bg-white/95 backdrop-blur-md border-b border-bk-brown/10">
        <div className="max-w-6xl mx-auto h-full px-4 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <NavLink
            to="/"
            className="text-base md:text-lg font-extrabold tracking-tight text-bk-red whitespace-nowrap shrink-0"
          >
            Burger King Shipper
          </NavLink>

          {/* Zone 2: Desktop Navigation Links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-semibold text-bk-brown/75">
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                `whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  isActive
                    ? "text-bk-red border-bk-red"
                    : "border-transparent hover:text-bk-brown"
                }`
              }
            >
              Đơn hàng
            </NavLink>
            <NavLink
              to="/lich-su"
              className={({ isActive }) =>
                `whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  isActive
                    ? "text-bk-red border-bk-red"
                    : "border-transparent hover:text-bk-brown"
                }`
              }
            >
              Lịch sử giao
            </NavLink>
            <NavLink
              to="/tai-khoan"
              className={({ isActive }) =>
                `whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  isActive
                    ? "text-bk-red border-bk-red"
                    : "border-transparent hover:text-bk-brown"
                }`
              }
            >
              Tài khoản
            </NavLink>
          </nav>

          {/* Zone 3: Primary Action */}
          <div className="flex items-center gap-3 shrink-0">
            <PWAInstallButton variant="compact" />
            <button
              onClick={logout}
              className="hidden md:inline-flex min-h-[38px] px-3.5 py-1.5 rounded-xl border border-bk-brown/15 text-xs font-semibold text-bk-brown hover:bg-bk-cream-light transition-colors items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Đăng xuất
            </button>
            <NavLink
              to="/tai-khoan"
              className="md:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-bk-brown/80 hover:bg-bk-cream-light"
              aria-label="Tài khoản"
            >
              <span className="text-xs font-bold truncate max-w-[100px]">
                {profile?.fullName?.split(" ").slice(-1)[0] || "Tài xế"}
              </span>
            </NavLink>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 pt-5 pb-24 md:pb-10">
        <Outlet />
      </main>

      {/* Mobile Bottom Tab Bar (Thumb Zone) */}
      <nav
        aria-label="Điều hướng Shipper"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-bk-brown/10 pb-safe"
      >
        <div className="grid grid-cols-3 h-16 items-center">
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              `flex flex-col items-center justify-center min-h-[48px] text-[11px] font-semibold transition-colors ${
                isActive ? "text-bk-red" : "text-bk-brown/60"
              }`
            }
          >
            <ClipboardList className="w-5 h-5 mb-0.5" />
            <span>Đơn hàng</span>
          </NavLink>

          <NavLink
            to="/lich-su"
            className={({ isActive }) =>
              `flex flex-col items-center justify-center min-h-[48px] text-[11px] font-semibold transition-colors ${
                isActive ? "text-bk-red" : "text-bk-brown/60"
              }`
            }
          >
            <History className="w-5 h-5 mb-0.5" />
            <span>Lịch sử</span>
          </NavLink>

          <NavLink
            to="/tai-khoan"
            className={({ isActive }) =>
              `flex flex-col items-center justify-center min-h-[48px] text-[11px] font-semibold transition-colors ${
                isActive ? "text-bk-red" : "text-bk-brown/60"
              }`
            }
          >
            <UserCircle className="w-5 h-5 mb-0.5" />
            <span>Tài khoản</span>
          </NavLink>
        </div>
      </nav>
    </div>
  );
};
