import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  MapPin,
  Navigation,
  Phone,
  Search,
  Truck,
} from "lucide-react";
import toast from "react-hot-toast";
import { useAuth } from "../../hooks/useAuth";
import {
  acceptAssignedOrder,
  markOrderDelivered,
  reportDeliveryFailure,
  startDeliveringOrder,
  subscribeToShipperOrders,
} from "../../services/shipperOrderService";
import { Order } from "../../types";
import {
  formatTimeOnly,
  formatVND,
  isSameDay,
  ORDER_STATUS_META,
} from "../../utils/format";
import { OrderDetailSheet } from "../../components/OrderDetailSheet";
import { DeliveryFailureModal } from "../../components/DeliveryFailureModal";
import { CodConfirmModal } from "../../components/CodConfirmModal";

type OrderTab = "assigned" | "delivering";

export const OrdersPage: React.FC = () => {
  const { profile, toggleOnlineStatus } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<OrderTab>("assigned");
  const [keyword, setKeyword] = useState("");
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [reportingOrder, setReportingOrder] = useState<Order | null>(null);
  const [codConfirmOrder, setCodConfirmOrder] = useState<Order | null>(null);

  const prevAssignedIdsRef = useRef<Set<string> | null>(null);

  useEffect(() => {
    if (!profile?.uid) return;

    const unsub = subscribeToShipperOrders(
      profile.uid,
      (list) => {
        setOrders(list);
        setLoading(false);
        setSyncError(null);

        setSelectedOrder((prev) =>
          prev ? list.find((o) => o.id === prev.id) || null : null
        );

        const activeIds = new Set(
          list
            .filter((o) => o.status !== "completed" && o.status !== "cancelled")
            .map((o) => o.id)
        );
        if (prevAssignedIdsRef.current !== null) {
          const newCount = [...activeIds].filter(
            (id) => !prevAssignedIdsRef.current!.has(id)
          ).length;
          if (newCount > 0) {
            toast.success(`Bạn vừa được phân công ${newCount} đơn giao hàng mới!`);
          }
        }
        prevAssignedIdsRef.current = activeIds;
      },
      (err) => {
        console.error("Firestore onSnapshot error:", err);
        setSyncError(err.message);
        setLoading(false);
      }
    );

    return () => unsub();
  }, [profile?.uid]);

  const pickupQueueOrders = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.deliveryMethod === "delivery" &&
          (o.status === "confirmed" || o.status === "preparing")
      ),
    [orders]
  );

  const deliveringOrders = useMemo(
    () =>
      orders.filter(
        (o) => o.deliveryMethod === "delivery" && o.status === "delivering"
      ),
    [orders]
  );

  const codToCollect = useMemo(
    () =>
      [...pickupQueueOrders, ...deliveringOrders]
        .filter((o) => o.paymentMethod === "COD")
        .reduce((sum, o) => sum + o.totalAmount, 0),
    [pickupQueueOrders, deliveringOrders]
  );

  const completedTodayCount = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.status === "completed" &&
          isSameDay(o.deliveredAt || o.updatedAt)
      ).length,
    [orders]
  );

  const displayedOrders = useMemo(() => {
    const source =
      activeTab === "assigned" ? pickupQueueOrders : deliveringOrders;

    const kw = keyword.trim().toLowerCase();
    if (!kw) return source;
    return source.filter(
      (o) =>
        o.orderCode.toLowerCase().includes(kw) ||
        o.recipientName.toLowerCase().includes(kw) ||
        o.phone.includes(kw) ||
        o.address.toLowerCase().includes(kw)
    );
  }, [activeTab, pickupQueueOrders, deliveringOrders, keyword]);

  const handleAcceptOrder = async (order: Order) => {
    if (!profile) return;
    setBusyOrderId(order.id);
    try {
      await acceptAssignedOrder(order.id, profile);
      toast.success(`Đã xác nhận nhận đơn ${order.orderCode}`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Không thể xác nhận nhận đơn."
      );
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleStartDelivery = async (order: Order) => {
    if (!profile) return;
    setBusyOrderId(order.id);
    try {
      await startDeliveringOrder(order.id, profile);
      toast.success(`Đã nhận món & bắt đầu giao đơn ${order.orderCode}`);
      setActiveTab("delivering");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Không thể cập nhật đơn hàng."
      );
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleComplete = async (order: Order) => {
    if (!profile) return;
    if (order.paymentMethod === "COD") {
      setCodConfirmOrder(order);
      return;
    }
    setBusyOrderId(order.id);
    try {
      await markOrderDelivered(order.id, profile);
      toast.success(`Đã hoàn thành giao đơn ${order.orderCode}!`);
      setSelectedOrder(null);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Không thể hoàn thành đơn."
      );
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleConfirmCodDelivered = async (
    order: Order,
    collectedAmount: number,
    note: string
  ) => {
    if (!profile) return;
    setBusyOrderId(order.id);
    try {
      await markOrderDelivered(order.id, profile, {
        confirmed: true,
        collectedAmount,
        note,
      });
      toast.success(
        `Đã xác nhận thu ${formatVND(collectedAmount)} COD & hoàn thành ${order.orderCode}!`
      );
      setCodConfirmOrder(null);
      setSelectedOrder(null);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Không thể xác nhận hoàn thành COD."
      );
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleReportFailure = async (
    order: Order,
    reason: string,
    note: string
  ) => {
    if (!profile) return;
    setBusyOrderId(order.id);
    try {
      await reportDeliveryFailure(order.id, profile, reason, note);
      toast.success(
        `Đã gửi báo cáo sự cố đơn ${order.orderCode} tới Quản trị viên.`
      );
      setReportingOrder(null);
      setSelectedOrder(null);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Không thể gửi báo cáo sự cố."
      );
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleDutyToggle = async () => {
    if (!profile) return;
    const nextOnline = profile.isOnline === false;
    try {
      await toggleOnlineStatus(nextOnline);
      toast.success(
        nextOnline
          ? "Đã bật trạng thái Sẵn sàng nhận phân công"
          : "Đã chuyển sang Tạm nghỉ"
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Không thể đổi trạng thái trực."
      );
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Summary & Duty Strip */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white rounded-2xl p-4 md:p-5 border border-bk-brown/10">
        <div>
          <p className="text-xs text-bk-brown/65">
            {profile?.fullName} · {profile?.vehicleType || "Shipper"}
            {profile?.vehiclePlate ? ` · ${profile.vehiclePlate}` : ""}
          </p>
          <h1 className="text-xl md:text-2xl font-extrabold text-bk-brown mt-0.5">
            Đơn giao của tôi
          </h1>
        </div>

        <button
          onClick={handleDutyToggle}
          className={`min-h-[44px] px-4 py-2 rounded-xl font-bold text-xs md:text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            profile?.isOnline !== false
              ? "bg-emerald-600 text-white hover:bg-emerald-700"
              : "bg-stone-200 text-bk-brown hover:bg-stone-300"
          }`}
        >
          <Truck className="w-4 h-4 shrink-0" />
          {profile?.isOnline !== false ? "Đang trực nhận đơn" : "Đang tạm nghỉ"}
        </button>
      </div>

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl p-4 border border-bk-brown/10">
          <p className="text-xs text-bk-brown/65">Chờ lấy tại bếp</p>
          <p className="text-2xl font-extrabold font-mono tabular-nums text-bk-red mt-1">
            {pickupQueueOrders.length}
          </p>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-bk-brown/10">
          <p className="text-xs text-bk-brown/65">Đang giao</p>
          <p className="text-2xl font-extrabold font-mono tabular-nums text-bk-orange mt-1">
            {deliveringOrders.length}
          </p>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-bk-brown/10">
          <p className="text-xs text-bk-brown/65">Xong hôm nay</p>
          <p className="text-2xl font-extrabold font-mono tabular-nums text-emerald-700 mt-1">
            {completedTodayCount}
          </p>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-bk-brown/10">
          <p className="text-xs text-bk-brown/65">COD cần thu</p>
          <p className="text-xl md:text-2xl font-extrabold font-mono tabular-nums text-bk-brown mt-1 truncate">
            {formatVND(codToCollect)}
          </p>
        </div>
      </div>

      {/* Sync Error Notice */}
      {syncError && (
        <div className="rounded-2xl bg-red-50 border border-red-200 p-4 text-sm text-red-800 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-bk-red shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">Không thể đồng bộ đơn được phân công</p>
            <p className="text-xs mt-1">{syncError}</p>
          </div>
        </div>
      )}

      {/* Segmented Tabs + Search */}
      <div className="flex flex-col md:flex-row gap-3 md:items-center justify-between">
        <div className="flex items-center gap-1 p-1 bg-white rounded-xl border border-bk-brown/10 overflow-x-auto">
          <button
            onClick={() => setActiveTab("assigned")}
            className={`min-h-[40px] px-4 py-2 rounded-lg text-xs md:text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === "assigned"
                ? "bg-bk-red text-white"
                : "text-bk-brown/75 hover:text-bk-brown"
            }`}
          >
            Chờ lấy món ({pickupQueueOrders.length})
          </button>
          <button
            onClick={() => setActiveTab("delivering")}
            className={`min-h-[40px] px-4 py-2 rounded-lg text-xs md:text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === "delivering"
                ? "bg-bk-red text-white"
                : "text-bk-brown/75 hover:text-bk-brown"
            }`}
          >
            Đang giao ({deliveringOrders.length})
          </button>
        </div>

        <div className="relative md:w-72">
          <Search className="w-4 h-4 absolute left-3.5 top-3.5 text-bk-brown/45" />
          <input
            type="search"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="Tìm mã đơn, SĐT, địa chỉ..."
            className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl bg-white border border-bk-brown/15 focus:border-bk-red outline-none text-sm"
          />
        </div>
      </div>

      {/* Orders Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-56 rounded-2xl bg-white/70 border border-bk-brown/10 animate-pulse"
            />
          ))}
        </div>
      ) : displayedOrders.length === 0 ? (
        <div className="bg-white rounded-2xl p-10 text-center border border-bk-brown/10 space-y-2">
          <p className="text-base font-bold text-bk-brown">
            {activeTab === "assigned"
              ? "Chưa có đơn mới được phân công cho bạn"
              : "Bạn không có đơn nào đang giao"}
          </p>
          <p className="text-sm text-bk-brown/65">
            Đơn hàng do Quản trị viên điều phối tới UID của bạn sẽ tự động hiển
            thị tại đây theo thời gian thực.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {displayedOrders.map((order) => {
            const statusMeta = ORDER_STATUS_META[order.status];
            const totalItems = order.items.reduce(
              (sum, i) => sum + i.quantity,
              0
            );
            const isBusy = busyOrderId === order.id;
            const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
              order.address
            )}`;

            return (
              <article
                key={order.id}
                className="bg-white rounded-2xl p-4 md:p-5 border border-bk-brown/10 flex flex-col justify-between gap-4 hover:border-bk-brown/25 transition-colors"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono font-bold text-bk-brown/65 tabular-nums">
                      {order.orderCode} · {formatTimeOnly(order.createdAt)}
                    </span>
                    <span className={`font-bold ${statusMeta.textClass}`}>
                      {statusMeta.label}
                    </span>
                  </div>

                  <div>
                    <h2 className="text-base font-extrabold text-bk-brown">
                      {order.recipientName}
                    </h2>
                    <p className="text-xs text-bk-brown/70 font-mono tabular-nums mt-0.5">
                      {order.phone} · {totalItems} món
                    </p>
                    <div className="flex items-start gap-1.5 text-sm text-bk-brown/85 mt-2">
                      <MapPin className="w-4 h-4 text-bk-red shrink-0 mt-0.5" />
                      <span className="line-clamp-2">{order.address}</span>
                    </div>
                  </div>

                  {order.deliveryIssueStatus === "pending_review" && (
                    <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-900 font-semibold">
                      Đang chờ Quản trị viên duyệt sự cố
                    </div>
                  )}

                  <div className="pt-2 border-t border-bk-brown/10 flex items-baseline justify-between gap-2">
                    <span className="text-xs font-semibold text-bk-brown/70">
                      {order.paymentMethod === "COD"
                        ? "Thu hộ COD"
                        : `Đã trả (${order.paymentMethod})`}
                    </span>
                    <span className="text-lg font-extrabold font-mono tabular-nums text-bk-red">
                      {formatVND(order.totalAmount)}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  {activeTab === "assigned" ? (
                    !order.acceptedAt ? (
                      <button
                        onClick={() => handleAcceptOrder(order)}
                        disabled={isBusy || order.deliveryIssueStatus === "pending_review"}
                        className="flex-1 min-h-[44px] px-4 rounded-xl bg-bk-orange hover:bg-bk-orange-dark text-white font-bold text-sm transition-colors disabled:opacity-50 cursor-pointer"
                      >
                        {order.deliveryIssueStatus === "pending_review"
                          ? "Chờ QTV duyệt"
                          : isBusy
                          ? "Đang lưu..."
                          : "Xác nhận nhận đơn"}
                      </button>
                    ) : (
                      <button
                        onClick={() => handleStartDelivery(order)}
                        disabled={isBusy || order.deliveryIssueStatus === "pending_review"}
                        className="flex-1 min-h-[44px] px-4 rounded-xl bg-bk-red hover:bg-bk-red-dark text-white font-bold text-sm transition-colors disabled:opacity-50 cursor-pointer"
                      >
                        {order.deliveryIssueStatus === "pending_review"
                          ? "Chờ QTV duyệt"
                          : isBusy
                          ? "Đang lưu..."
                          : "Bắt đầu giao"}
                      </button>
                    )
                  ) : (
                    <>
                      <button
                        onClick={() => handleComplete(order)}
                        disabled={isBusy || order.deliveryIssueStatus === "pending_review"}
                        className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        {order.deliveryIssueStatus === "pending_review"
                          ? "Chờ QTV"
                          : isBusy
                          ? "Đang lưu..."
                          : order.paymentMethod === "COD"
                          ? "Thu COD & Xong"
                          : "Hoàn thành"}
                      </button>
                      <a
                        href={`tel:${order.phone}`}
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-bk-brown/15 hover:bg-bk-cream-light text-bk-brown"
                        title="Gọi khách hàng"
                        aria-label="Gọi khách hàng"
                      >
                        <Phone className="w-4 h-4 text-bk-red" />
                      </a>
                      <a
                        href={mapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-bk-brown/15 hover:bg-bk-cream-light text-bk-brown"
                        title="Mở Google Maps"
                        aria-label="Mở Google Maps"
                      >
                        <Navigation className="w-4 h-4 text-bk-orange" />
                      </a>
                    </>
                  )}

                  <button
                    onClick={() => setSelectedOrder(order)}
                    className="min-h-[44px] px-3.5 rounded-xl border border-bk-brown/15 hover:bg-bk-cream-light text-bk-brown font-semibold text-xs whitespace-nowrap cursor-pointer"
                  >
                    Chi tiết
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <OrderDetailSheet
        order={selectedOrder}
        currentShipperUid={profile?.uid || ""}
        busyOrderId={busyOrderId}
        onClose={() => setSelectedOrder(null)}
        onAcceptOrder={handleAcceptOrder}
        onStartDelivery={handleStartDelivery}
        onComplete={handleComplete}
        onReportFailure={(order) => setReportingOrder(order)}
      />

      <DeliveryFailureModal
        order={reportingOrder}
        submitting={busyOrderId !== null}
        onClose={() => setReportingOrder(null)}
        onConfirm={handleReportFailure}
      />

      <CodConfirmModal
        order={codConfirmOrder}
        submitting={busyOrderId !== null}
        onClose={() => setCodConfirmOrder(null)}
        onConfirm={handleConfirmCodDelivered}
      />
    </div>
  );
};
