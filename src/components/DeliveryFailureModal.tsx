import React, { useState } from "react";
import { AlertTriangle, X } from "lucide-react";
import { Order } from "../types";

interface DeliveryFailureModalProps {
  order: Order | null;
  submitting: boolean;
  onClose: () => void;
  onConfirm: (order: Order, reason: string, note: string) => void;
}

const PRESET_REASONS = [
  "Không liên lạc được với khách hàng sau nhiều lần gọi",
  "Khách hàng từ chối nhận đơn",
  "Địa chỉ giao hàng không chính xác / không tìm thấy",
  "Sự cố phương tiện hoặc thời tiết khi vận chuyển",
];

export const DeliveryFailureModal: React.FC<DeliveryFailureModalProps> = ({
  order,
  submitting,
  onClose,
  onConfirm,
}) => {
  const [reason, setReason] = useState(PRESET_REASONS[0]);
  const [customReason, setCustomReason] = useState("");
  const [note, setNote] = useState("");

  if (!order) return null;

  const finalReason = reason === "CUSTOM" ? customReason.trim() : reason;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!finalReason) return;
    onConfirm(order, finalReason, note.trim());
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/50 backdrop-blur-sm md:p-4"
      onClick={onClose}
    >
      <div
        className="w-full md:max-w-md bg-white rounded-t-3xl md:rounded-2xl p-6 shadow-xl border border-bk-brown/10 space-y-4 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
            <h3 className="text-base font-extrabold text-bk-brown">
              Báo cáo sự cố đơn {order.orderCode}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl hover:bg-bk-cream-light cursor-pointer"
            aria-label="Đóng"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
          Báo cáo sẽ được gửi tới <strong>Quản trị viên</strong> để xem xét
          hủy đơn hoặc điều phối lại. Tài xế không tự ý hủy đơn hàng.
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="space-y-2">
            {PRESET_REASONS.map((r) => (
              <label
                key={r}
                className={`flex items-center gap-3 p-3 rounded-xl border text-sm cursor-pointer transition-colors ${
                  reason === r
                    ? "border-bk-red bg-red-50/60 font-semibold text-bk-brown"
                    : "border-bk-brown/15 hover:bg-bk-cream-light"
                }`}
              >
                <input
                  type="radio"
                  name="failureReason"
                  value={r}
                  checked={reason === r}
                  onChange={() => setReason(r)}
                  className="accent-bk-red"
                />
                <span>{r}</span>
              </label>
            ))}

            <label
              className={`flex items-center gap-3 p-3 rounded-xl border text-sm cursor-pointer transition-colors ${
                reason === "CUSTOM"
                  ? "border-bk-red bg-red-50/60 font-semibold text-bk-brown"
                  : "border-bk-brown/15 hover:bg-bk-cream-light"
              }`}
            >
              <input
                type="radio"
                name="failureReason"
                value="CUSTOM"
                checked={reason === "CUSTOM"}
                onChange={() => setReason("CUSTOM")}
                className="accent-bk-red"
              />
              <span>Lý do khác</span>
            </label>
          </div>

          {reason === "CUSTOM" && (
            <input
              type="text"
              value={customReason}
              onChange={(e) => setCustomReason(e.target.value)}
              placeholder="Nhập lý do sự cố giao hàng..."
              maxLength={200}
              required
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-bk-brown/20 text-sm focus:border-bk-red outline-none"
            />
          )}

          <div>
            <label className="block text-xs font-semibold text-bk-brown/75 mb-1">
              Ghi chú chi tiết cho Quản trị viên (không bắt buộc)
            </label>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ví dụ: Đã gọi 3 lần lúc 12:15 nhưng thuê bao..."
              rows={2}
              maxLength={300}
              className="w-full px-3.5 py-2.5 rounded-xl border border-bk-brown/20 text-sm focus:border-bk-red outline-none"
            />
          </div>

          <div className="flex gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 min-h-[44px] rounded-xl border border-bk-brown/20 font-semibold text-sm hover:bg-bk-cream-light cursor-pointer"
            >
              Quay lại
            </button>
            <button
              type="submit"
              disabled={submitting || !finalReason}
              className="flex-1 min-h-[44px] rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-sm disabled:opacity-50 cursor-pointer"
            >
              {submitting ? "Đang gửi..." : "Gửi báo cáo sự cố"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
