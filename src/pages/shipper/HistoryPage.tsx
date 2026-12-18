import React, { useEffect, useMemo, useState } from "react";
import { ChevronRight } from "lucide-react";
import { useAuth } from "../../hooks/useAuth";
import { subscribeToShipperOrders } from "../../services/shipperOrderService";
import { Order } from "../../types";
import {
  formatDateTime,
  formatVND,
  isSameDay,
  ORDER_STATUS_META,
} from "../../utils/format";
import { OrderDetailSheet } from "../../components/OrderDetailSheet";

type PeriodFilter = "today" | "7days" | "all";
type StatusFilter = "all" | "completed" | "cancelled";

export const HistoryPage: React.FC = () => {
  const { profile } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState<PeriodFilter>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  useEffect(() => {
    if (!profile?.uid) return;
    const unsub = subscribeToShipperOrders(
      profile.uid,
      (list) => {
        setOrders(list);
        setLoading(false);
      },
      () => {
        setLoading(false);
      }
    );
    return () => unsub();
  }, [profile?.uid]);

  const myHistory = useMemo(() => {
    const now = Date.now();
    const sevenDaysMs = 7 * 86400000;

    return orders.filter((o) => {
      if (o.status !== "completed" && o.status !== "cancelled") return false;
      if (statusFilter !== "all" && o.status !== statusFilter) return false;

      const refDate = o.deliveredAt || o.updatedAt || o.createdAt;
      if (period === "today") return isSameDay(refDate);
      if (period === "7days") {
        return now - new Date(refDate).getTime() <= sevenDaysMs;
      }
      return true;
    });
  }, [orders, period, statusFilter]);

  const metrics = useMemo(() => {
    const completed = myHistory.filter((o) => o.status === "completed");
    const codCollected = completed
      .filter((o) => o.paymentMethod === "COD")
      .reduce((sum, o) => sum + o.totalAmount, 0);
    const totalValue = completed.reduce((sum, o) => sum + o.totalAmount, 0);
    return {
      completedCount: completed.length,
      codCollected,
      totalValue,
    };
  }, [myHistory]);

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl p-4 md:p-5 border border-bk-brown/10">
        <h1 className="text-xl md:text-2xl font-extrabold text-bk-brown">
          Lịch sử giao hàng
        </h1>
        <p className="text-xs text-bk-brown/65 mt-0.5">
          Chỉ hiển thị các đơn đã được phân công cho UID của bạn
        </p>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white rounded-2xl p-4 border border-bk-brown/10">
          <p className="text-xs text-bk-brown/65">Đơn đã giao</p>
          <p className="text-2xl font-extrabold font-mono tabular-nums text-emerald-700 mt-1">
            {metrics.completedCount}
          </p>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-bk-brown/10">
          <p className="text-xs text-bk-brown/65">Tiền thu hộ COD</p>
          <p className="text-2xl font-extrabold font-mono tabular-nums text-bk-red mt-1">
            {formatVND(metrics.codCollected)}
          </p>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-bk-brown/10">
          <p className="text-xs text-bk-brown/65">Tổng giá trị đơn</p>
          <p className="text-2xl font-extrabold font-mono tabular-nums text-bk-brown mt-1">
            {formatVND(metrics.totalValue)}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-white rounded-xl border border-bk-brown/10">
          {(
            [
              ["today", "Hôm nay"],
              ["7days", "7 ngày"],
              ["all", "Tất cả"],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              onClick={() => setPeriod(val)}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                period === val
                  ? "bg-bk-brown text-white"
                  : "text-bk-brown/75 hover:text-bk-brown"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 p-1 bg-white rounded-xl border border-bk-brown/10">
          {(
            [
              ["all", "Tất cả"],
              ["completed", "Hoàn thành"],
              ["cancelled", "Đã hủy"],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              onClick={() => setStatusFilter(val)}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                statusFilter === val
                  ? "bg-bk-red text-white"
                  : "text-bk-brown/75 hover:text-bk-brown"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* List */}
      {loading ? (
        <div className="h-44 rounded-2xl bg-white/70 border border-bk-brown/10 animate-pulse" />
      ) : myHistory.length === 0 ? (
        <div className="bg-white rounded-2xl p-10 text-center border border-bk-brown/10 text-sm text-bk-brown/70">
          Chưa có chuyến giao nào trong khoảng thời gian đã chọn.
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-bk-brown/10 divide-y divide-bk-brown/10 overflow-hidden">
          {myHistory.map((order) => {
            const statusMeta = ORDER_STATUS_META[order.status];
            return (
              <button
                key={order.id}
                onClick={() => setSelectedOrder(order)}
                className="w-full p-4 text-left flex items-center justify-between gap-4 hover:bg-bk-cream-light transition-colors cursor-pointer"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-mono font-bold text-bk-brown/70 tabular-nums">
                      {order.orderCode}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className={`font-bold ${statusMeta.textClass}`}>
                      {statusMeta.label}
                    </span>
                  </div>
                  <p className="font-bold text-sm text-bk-brown truncate">
                    {order.recipientName} — {order.address}
                  </p>
                  <p className="text-xs text-bk-brown/60">
                    {formatDateTime(order.deliveredAt || order.updatedAt)} ·{" "}
                    {order.paymentMethod}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-extrabold font-mono tabular-nums text-sm text-bk-brown">
                    {formatVND(order.totalAmount)}
                  </span>
                  <ChevronRight className="w-4 h-4 text-bk-brown/45" />
                </div>
              </button>
            );
          })}
        </div>
      )}

      <OrderDetailSheet
        order={selectedOrder}
        currentShipperUid={profile?.uid || ""}
        busyOrderId={null}
        onClose={() => setSelectedOrder(null)}
        onAcceptOrder={() => {}}
        onStartDelivery={() => {}}
        onComplete={() => {}}
        onReportFailure={() => {}}
      />
    </div>
  );
};
