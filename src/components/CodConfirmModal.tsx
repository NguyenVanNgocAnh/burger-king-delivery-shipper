import React, { useEffect, useState } from "react";
import { Banknote, CheckCircle2, X } from "lucide-react";
import { Order } from "../types";
import { formatVND } from "../utils/format";

interface CodConfirmModalProps {
  order: Order | null;
  submitting: boolean;
  onClose: () => void;
  onConfirm: (order: Order, collectedAmount: number, note: string) => void;
}

export const CodConfirmModal: React.FC<CodConfirmModalProps> = ({
  order,
  submitting,
  onClose,
  onConfirm,
}) => {
  const [confirmed, setConfirmed] = useState(false);
  const [note, setNote] = useState("");

  useEffect(() => {
    setConfirmed(false);
    setNote("");
  }, [order?.id]);

  if (!order) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmed) return;
    onConfirm(order, order.totalAmount, note.trim());
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/50 backdrop-blur-sm md:p-4"
      onClick={onClose}
    >
      <div
        className="w-full md:max-w-md bg-white rounded-t-3xl md:rounded-2xl p-6 shadow-xl border border-bk-brown/10 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Banknote className="w-5 h-5 text-emerald-600 shrink-0" />
            <h3 className="text-base font-extrabold text-bk-brown">
              Xác nhận thu tiền COD · {order.orderCode}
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

        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 space-y-1">
          <p className="text-xs font-semibold text-emerald-800">
            Khách hàng: {order.recipientName} ({order.phone})
          </p>
          <p className="text-xs text-emerald-800">Số tiền cần thu:</p>
          <p className="text-2xl font-extrabold font-mono tabular-nums text-emerald-700">
            {formatVND(order.totalAmount)}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <label className="flex items-start gap-3 p-3.5 rounded-xl border border-bk-brown/15 bg-bk-cream-light cursor-pointer">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-emerald-600 shrink-0"
              required
            />
            <span className="text-xs font-semibold text-bk-brown leading-relaxed">
              Tôi xác nhận đã giao đủ món và đã thu đủ{" "}
              <span className="font-mono text-bk-red">
                {formatVND(order.totalAmount)}
              </span>{" "}
              từ khách hàng.
            </span>
          </label>

          <div>
            <label className="block text-xs font-semibold text-bk-brown/75 mb-1">
              Ghi chú đối soát COD (không bắt buộc)
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ví dụ: Khách thanh toán tiền mặt đủ"
              maxLength={200}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-bk-brown/20 text-sm focus:border-emerald-600 outline-none"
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
              disabled={submitting || !confirmed}
              className="flex-1 min-h-[44px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              {submitting ? "Đang lưu..." : "Hoàn thành đơn"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
