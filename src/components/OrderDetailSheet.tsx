import React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  MapPin,
  Navigation,
  Phone,
  Truck,
  X,
} from "lucide-react";
import { Order } from "../types";
import {
  formatDateTime,
  formatVND,
  ORDER_STATUS_META,
  PAYMENT_METHOD_LABEL,
} from "../utils/format";

interface OrderDetailSheetProps {
  order: Order | null;
  currentShipperUid: string;
  busyOrderId: string | null;
  onClose: () => void;
  onAcceptOrder: (order: Order) => void;
  onStartDelivery: (order: Order) => void;
  onComplete: (order: Order) => void;
  onReportFailure: (order: Order) => void;
}

export const OrderDetailSheet: React.FC<OrderDetailSheetProps> = ({
  order,
  currentShipperUid,
  busyOrderId,
  onClose,
  onAcceptOrder,
  onStartDelivery,
  onComplete,
  onReportFailure,
}) => {
  if (!order) return null;

  const isBusy = busyOrderId === order.id;
  const statusMeta = ORDER_STATUS_META[order.status];
  const isAssignedToMe = order.shipperId === currentShipperUid;
  const isPendingReview = order.deliveryIssueStatus === "pending_review";
  const canAcceptOrder =
    isAssignedToMe &&
    !isPendingReview &&
    !order.acceptedAt &&
    (order.status === "confirmed" || order.status === "preparing");
  const canStartDelivery =
    isAssignedToMe &&
    !isPendingReview &&
    Boolean(order.acceptedAt) &&
    (order.status === "confirmed" || order.status === "preparing");
  const canCompleteDelivery =
    isAssignedToMe && !isPendingReview && order.status === "delivering";
  const canReportFailure =
    isAssignedToMe &&
    !isPendingReview &&
    (order.status === "confirmed" ||
      order.status === "preparing" ||
      order.status === "delivering");

  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    order.address
  )}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/50 backdrop-blur-sm md:p-4"
      onClick={onClose}
    >
      <div
        className="w-full md:max-w-xl bg-white rounded-t-3xl md:rounded-2xl shadow-xl border border-bk-brown/10 max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="md:hidden w-10 h-1.5 bg-bk-brown/20 rounded-full mx-auto mt-3 shrink-0" />

        {/* Header */}
        <div className="px-5 py-4 border-b border-bk-brown/10 flex items-center justify-between gap-4 shrink-0">
          <div>
            <div className="flex items-center gap-2 text-xs text-bk-brown/60">
              <span>{formatDateTime(order.createdAt)}</span>
              <span aria-hidden="true">·</span>
              <span className={`font-semibold ${statusMeta.textClass}`}>
                {statusMeta.label}
              </span>
            </div>
            <h2 className="text-lg font-extrabold text-bk-brown font-mono tabular-nums mt-0.5">
              {order.orderCode}
            </h2>
          </div>

          <button
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-bk-cream-light text-bk-brown/70 cursor-pointer"
            aria-label="Đóng chi tiết"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-5 text-sm">
          {/* Customer & Address */}
          <div className="space-y-2.5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-bold text-base text-bk-brown">
                  {order.recipientName}
                </p>
                <p className="text-bk-brown/75 font-mono tabular-nums">
                  {order.phone}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={`tel:${order.phone}`}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl bg-bk-cream-light border border-bk-brown/15 text-bk-brown font-semibold text-xs flex items-center gap-1.5 hover:bg-bk-cream transition-colors whitespace-nowrap"
                >
                  <Phone className="w-4 h-4 text-bk-red" />
                  Gọi
                </a>
                <a
                  href={mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[44px] px-3.5 py-2 rounded-xl bg-bk-cream-light border border-bk-brown/15 text-bk-brown font-semibold text-xs flex items-center gap-1.5 hover:bg-bk-cream transition-colors whitespace-nowrap"
                >
                  <Navigation className="w-4 h-4 text-bk-orange" />
                  Bản đồ
                </a>
              </div>
            </div>

            <div className="flex items-start gap-2 text-bk-brown/85 pt-1">
              <MapPin className="w-4 h-4 text-bk-red shrink-0 mt-0.5" />
              <span>{order.address}</span>
            </div>

            {order.note && (
              <div className="rounded-xl bg-bk-cream-light p-3 text-xs text-bk-brown/85 border border-bk-brown/10">
                <span className="font-semibold text-bk-brown">Ghi chú khách: </span>
                {order.note}
              </div>
            )}

            {order.cancelReason && (
              <div className="rounded-xl bg-red-50 p-3 text-xs text-red-700 border border-red-200">
                <span className="font-semibold">Lý do hủy: </span>
                {order.cancelReason}
              </div>
            )}

            {order.deliveryIssueStatus === "pending_review" && (
              <div className="rounded-xl bg-amber-50 p-3 text-xs text-amber-900 border border-amber-200 space-y-1">
                <p className="font-bold flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                  Đang chờ Quản trị viên xử lý sự cố
                </p>
                {order.deliveryIssueReason && (
                  <p>
                    <span className="font-semibold">Lý do: </span>
                    {order.deliveryIssueReason}
                  </p>
                )}
                {order.deliveryIssueNote && (
                  <p>
                    <span className="font-semibold">Ghi chú: </span>
                    {order.deliveryIssueNote}
                  </p>
                )}
              </div>
            )}

            {order.deliveryIssueStatus === "resolved_resumed" && (
              <div className="rounded-xl bg-emerald-50 p-3 text-xs text-emerald-900 border border-emerald-200 space-y-1">
                <p className="font-bold">Quản trị viên yêu cầu tiếp tục giao</p>
                {order.deliveryIssueAdminNote && (
                  <p>{order.deliveryIssueAdminNote}</p>
                )}
              </div>
            )}
          </div>

          <hr className="border-bk-brown/10" />

          {/* Delivery Timeline */}
          <div className="space-y-1.5 text-xs text-bk-brown/75">
            <h3 className="font-bold uppercase tracking-wide text-bk-brown/60">
              Tiến trình giao hàng
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
              <div className="rounded-xl bg-bk-cream-light p-2.5 border border-bk-brown/10">
                <p className="text-bk-brown/60">Điều phối</p>
                <p className="font-mono font-semibold text-bk-brown mt-0.5 tabular-nums">
                  {order.assignedAt ? formatDateTime(order.assignedAt) : "Đã phân công"}
                </p>
              </div>
              <div className="rounded-xl bg-bk-cream-light p-2.5 border border-bk-brown/10">
                <p className="text-bk-brown/60">Xác nhận nhận</p>
                <p className="font-mono font-semibold text-bk-brown mt-0.5 tabular-nums">
                  {order.acceptedAt ? formatDateTime(order.acceptedAt) : "Chờ tài xế nhận"}
                </p>
              </div>
              <div className="rounded-xl bg-bk-cream-light p-2.5 border border-bk-brown/10">
                <p className="text-bk-brown/60">Bắt đầu giao</p>
                <p className="font-mono font-semibold text-bk-brown mt-0.5 tabular-nums">
                  {order.pickedUpAt ? formatDateTime(order.pickedUpAt) : "Chưa xuất phát"}
                </p>
              </div>
              <div className="rounded-xl bg-bk-cream-light p-2.5 border border-bk-brown/10">
                <p className="text-bk-brown/60">Hoàn thành</p>
                <p className="font-mono font-semibold text-bk-brown mt-0.5 tabular-nums">
                  {order.deliveredAt ? formatDateTime(order.deliveredAt) : "—"}
                </p>
              </div>
            </div>
          </div>

          <hr className="border-bk-brown/10" />

          {/* Items */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wide text-bk-brown/60">
              Danh sách món ({order.items.reduce((s, i) => s + i.quantity, 0)})
            </h3>
            <div className="divide-y divide-bk-brown/10">
              {order.items.map((item, idx) => (
                <div
                  key={`${item.productId}-${idx}`}
                  className="py-2.5 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-bk-brown">
                      <span className="font-mono tabular-nums text-bk-red mr-1.5">
                        {item.quantity}x
                      </span>
                      {item.name}
                    </p>
                    {(item.selectedSide || item.note) && (
                      <p className="text-xs text-bk-brown/65 mt-0.5">
                        {[item.selectedSide, item.note]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    )}
                  </div>
                  <span className="font-semibold font-mono tabular-nums text-bk-brown shrink-0">
                    {formatVND(item.unitPrice * item.quantity)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <hr className="border-bk-brown/10" />

          {/* Payment Summary */}
          <div className="space-y-1.5 text-sm">
            <div className="flex justify-between text-bk-brown/75">
              <span>Tạm tính</span>
              <span className="font-mono tabular-nums">
                {formatVND(order.subtotal)}
              </span>
            </div>
            <div className="flex justify-between text-bk-brown/75">
              <span>Phí giao hàng</span>
              <span className="font-mono tabular-nums">
                {order.shippingFee === 0 ? "Miễn phí" : formatVND(order.shippingFee)}
              </span>
            </div>
            {order.discountAmount > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>Giảm giá {order.promoCode ? `(${order.promoCode})` : ""}</span>
                <span className="font-mono tabular-nums">
                  -{formatVND(order.discountAmount)}
                </span>
              </div>
            )}
            <div className="pt-2 border-t border-bk-brown/10 flex items-center justify-between">
              <div>
                <span className="font-bold text-bk-brown block">
                  {order.paymentMethod === "COD"
                    ? "Cần thu tiền mặt (COD)"
                    : "Tổng giá trị đơn"}
                </span>
                <span className="text-xs text-bk-brown/65">
                  {PAYMENT_METHOD_LABEL[order.paymentMethod]}
                </span>
              </div>
              <span className="text-xl font-extrabold font-mono tabular-nums text-bk-red">
                {formatVND(order.totalAmount)}
              </span>
            </div>

            {order.paymentMethod === "COD" && order.codCollectedConfirmed && (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-2.5 text-xs text-emerald-800">
                <span className="font-bold">Đã xác nhận thu COD: </span>
                <span className="font-mono font-bold tabular-nums">
                  {formatVND(order.codCollectedAmount ?? order.totalAmount)}
                </span>
                {order.codCollectedAt && ` (${formatDateTime(order.codCollectedAt)})`}
                {order.codCollectionNote && ` · ${order.codCollectionNote}`}
              </div>
            )}
          </div>
        </div>

        {/* Sticky Footer Actions */}
        {(canAcceptOrder || canStartDelivery || canCompleteDelivery || canReportFailure) && (
          <div className="p-4 border-t border-bk-brown/10 bg-bk-cream-light flex flex-wrap gap-2.5 shrink-0">
            {canAcceptOrder && (
              <button
                onClick={() => onAcceptOrder(order)}
                disabled={isBusy}
                className="flex-1 min-w-[180px] min-h-[48px] px-5 py-3 rounded-xl bg-bk-orange hover:bg-bk-orange-dark text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                {isBusy ? "Đang xác nhận..." : "Xác nhận nhận đơn"}
              </button>
            )}

            {canStartDelivery && (
              <button
                onClick={() => onStartDelivery(order)}
                disabled={isBusy}
                className="flex-1 min-w-[180px] min-h-[48px] px-5 py-3 rounded-xl bg-bk-red hover:bg-bk-red-dark text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
              >
                <Truck className="w-4 h-4 shrink-0" />
                {isBusy ? "Đang cập nhật..." : "Đã lấy món · Bắt đầu giao"}
              </button>
            )}

            {canCompleteDelivery && (
              <button
                onClick={() => onComplete(order)}
                disabled={isBusy}
                className="flex-1 min-w-[180px] min-h-[48px] px-4 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                {isBusy
                  ? "Đang cập nhật..."
                  : order.paymentMethod === "COD"
                  ? "Xác nhận thu COD & Hoàn thành"
                  : "Hoàn thành giao hàng"}
              </button>
            )}

            {canReportFailure && (
              <button
                onClick={() => onReportFailure(order)}
                disabled={isBusy}
                className="min-h-[48px] px-4 py-3 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 font-semibold text-sm flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
              >
                <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
                Báo sự cố
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
