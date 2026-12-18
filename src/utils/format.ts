import { OrderStatus, PaymentMethod } from "../types";

export function formatVND(amount: number): string {
  return `${Math.round(amount || 0).toLocaleString("vi-VN")} ₫`;
}

export function formatDateTime(isoString?: string | null): string {
  if (!isoString) return "";
  return new Date(isoString).toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatTimeOnly(isoString?: string | null): string {
  if (!isoString) return "";
  return new Date(isoString).toLocaleTimeString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function isValidVNPhone(phone: string): boolean {
  return /^(0|\+84)(3|5|7|8|9)[0-9]{8}$/.test(phone.trim());
}

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; textClass: string; surfaceClass: string }
> = {
  pending: {
    label: "Chờ xác nhận",
    textClass: "text-amber-800",
    surfaceClass: "bg-amber-50 border-amber-200",
  },
  confirmed: {
    label: "Đã xác nhận",
    textClass: "text-blue-800",
    surfaceClass: "bg-blue-50 border-blue-200",
  },
  preparing: {
    label: "Đang chuẩn bị món",
    textClass: "text-orange-800",
    surfaceClass: "bg-orange-50 border-orange-200",
  },
  delivering: {
    label: "Đang giao hàng",
    textClass: "text-bk-red",
    surfaceClass: "bg-red-50 border-red-200",
  },
  completed: {
    label: "Hoàn thành",
    textClass: "text-emerald-800",
    surfaceClass: "bg-emerald-50 border-emerald-200",
  },
  cancelled: {
    label: "Đã hủy",
    textClass: "text-stone-600",
    surfaceClass: "bg-stone-100 border-stone-200",
  },
};

export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
  COD: "Thu hộ tiền mặt (COD)",
  MOMO: "Đã thanh toán MoMo",
  VNPAY: "Đã thanh toán VNPay",
  BANK: "Đã chuyển khoản",
};

export function isSameDay(isoString: string, targetDate = new Date()): boolean {
  if (!isoString) return false;
  const d = new Date(isoString);
  return (
    d.getFullYear() === targetDate.getFullYear() &&
    d.getMonth() === targetDate.getMonth() &&
    d.getDate() === targetDate.getDate()
  );
}
