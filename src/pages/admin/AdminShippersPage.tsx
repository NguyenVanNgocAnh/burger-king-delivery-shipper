import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Bike,
  Lock,
  LogOut,
  Search,
  ShieldCheck,
  Truck,
  Unlock,
  UserCheck,
  UserMinus,
} from "lucide-react";
import toast from "react-hot-toast";
import { useAuth } from "../../hooks/useAuth";
import {
  approveUserAsShipper,
  assignOrderToShipper,
  cancelOrderByAdmin,
  confirmPendingOrder,
  DeliveryIssueDecision,
  resolveDeliveryFailure,
  revokeShipperRole,
  setUserLockStatus,
  subscribeToAdminOrders,
  subscribeToAllUsers,
  unassignOrderShipper,
} from "../../services/adminShipperService";
import { Order, UserProfile } from "../../types";
import { formatDateTime, formatVND, ORDER_STATUS_META } from "../../utils/format";

type AdminTab = "dispatch" | "issues" | "shippers";

export const AdminShippersPage: React.FC = () => {
  const { profile, logout } = useAuth();
  const [tab, setTab] = useState<AdminTab>("dispatch");
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [keyword, setKeyword] = useState("");
  const [approvingUser, setApprovingUser] = useState<UserProfile | null>(null);
  const [vehicleType, setVehicleType] = useState("Xe máy");
  const [vehiclePlate, setVehiclePlate] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [issueNotes, setIssueNotes] = useState<Record<string, string>>({});
  const [reassignTargets, setReassignTargets] = useState<Record<string, string>>({});

  useEffect(() => {
    const u1 = subscribeToAllUsers(
      (list) => {
        setUsers(list);
        setSyncError(null);
      },
      (err) => setSyncError(err.message)
    );
    const u2 = subscribeToAdminOrders(
      (list) => {
        setOrders(list);
      },
      (err) => setSyncError(err.message)
    );
    return () => {
      u1();
      u2();
    };
  }, []);

  const activeShippers = useMemo(
    () => users.filter((u) => u.role === "shipper" && !u.isLocked),
    [users]
  );

  const deliveryOrders = useMemo(() => {
    const kw = keyword.trim().toLowerCase();
    return orders
      .filter(
        (o) =>
          o.deliveryMethod === "delivery" &&
          o.status !== "completed" &&
          o.status !== "cancelled"
      )
      .filter(
        (o) =>
          !kw ||
          o.orderCode.toLowerCase().includes(kw) ||
          o.recipientName.toLowerCase().includes(kw) ||
          o.phone.includes(kw) ||
          o.address.toLowerCase().includes(kw)
      );
  }, [orders, keyword]);

  const pendingIssueOrders = useMemo(() => {
    const kw = keyword.trim().toLowerCase();
    return orders
      .filter(
        (o) =>
          o.deliveryMethod === "delivery" &&
          o.deliveryIssueStatus === "pending_review" &&
          o.status !== "completed" &&
          o.status !== "cancelled"
      )
      .filter(
        (o) =>
          !kw ||
          o.orderCode.toLowerCase().includes(kw) ||
          o.recipientName.toLowerCase().includes(kw) ||
          o.phone.includes(kw) ||
          (o.deliveryIssueReason || "").toLowerCase().includes(kw)
      );
  }, [orders, keyword]);

  const filteredUsers = useMemo(() => {
    const kw = keyword.trim().toLowerCase();
    return users.filter(
      (u) =>
        !kw ||
        u.fullName.toLowerCase().includes(kw) ||
        u.email.toLowerCase().includes(kw) ||
        (u.phone || "").includes(kw) ||
        u.uid.toLowerCase().includes(kw)
    );
  }, [users, keyword]);

  const handleConfirmPending = async (orderId: string) => {
    if (!profile) return;
    setBusyId(orderId);
    try {
      await confirmPendingOrder(orderId, profile);
      toast.success("Đã xác nhận đơn hàng. Bạn có thể điều phối Shipper ngay.");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Không thể xác nhận đơn hàng."
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleAssignShipper = async (orderId: string, shipperUid: string) => {
    const shipper = activeShippers.find((s) => s.uid === shipperUid);
    if (!shipper) return;
    setBusyId(orderId);
    try {
      await assignOrderToShipper(orderId, shipper);
      toast.success(`Đã điều phối đơn cho ${shipper.fullName} (chờ tài xế xác nhận)`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Không thể phân công đơn hàng."
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleUnassignShipper = async (orderId: string) => {
    if (!profile) return;
    setBusyId(orderId);
    try {
      await unassignOrderShipper(orderId, profile);
      toast.success("Đã gỡ phân công tài xế khỏi đơn hàng.");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Không thể gỡ phân công."
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleAdminCancelOrder = async (orderId: string) => {
    if (!profile) return;
    setBusyId(orderId);
    try {
      await cancelOrderByAdmin(orderId, profile, "Quản trị viên hủy đơn hàng");
      toast.success("Đã hủy đơn hàng.");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Không thể hủy đơn hàng."
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleApproveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!approvingUser) return;
    setBusyId(approvingUser.uid);
    try {
      await approveUserAsShipper(approvingUser.uid, vehicleType, vehiclePlate);
      toast.success(`Đã cấp quyền Shipper cho ${approvingUser.fullName}`);
      setApprovingUser(null);
      setVehiclePlate("");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Không thể phê duyệt tài khoản."
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleRevokeShipper = async (u: UserProfile) => {
    setBusyId(u.uid);
    try {
      await revokeShipperRole(u.uid);
      toast.success(`Đã thu hồi quyền Shipper của ${u.fullName}`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Không thể thu hồi quyền."
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleLock = async (u: UserProfile) => {
    setBusyId(u.uid);
    try {
      await setUserLockStatus(u.uid, !u.isLocked);
      toast.success(
        u.isLocked
          ? `Đã mở khóa tài khoản ${u.fullName}`
          : `Đã khóa tài khoản ${u.fullName}`
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Không thể cập nhật trạng thái khóa."
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleResolveIssue = async (
    order: Order,
    decision: DeliveryIssueDecision
  ) => {
    if (!profile) return;
    const targetShipperId = reassignTargets[order.id];
    const targetShipper = activeShippers.find((s) => s.uid === targetShipperId);
    setBusyId(order.id);
    try {
      await resolveDeliveryFailure(order.id, profile, decision, {
        targetShipper,
        adminNote: issueNotes[order.id] || "",
      });
      toast.success(
        decision === "cancel"
          ? `Đã duyệt hủy đơn ${order.orderCode}`
          : decision === "reassign"
          ? `Đã điều phối lại đơn ${order.orderCode}`
          : `Đã xác nhận tiếp tục giao đơn ${order.orderCode}`
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Không thể xử lý sự cố đơn hàng."
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="min-h-screen bg-bk-cream text-bk-brown">
      <header className="sticky top-0 z-30 h-14 bg-white/95 backdrop-blur-md border-b border-bk-brown/10">
        <div className="max-w-6xl mx-auto h-full px-4 flex items-center justify-between gap-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <ShieldCheck className="w-5 h-5 text-bk-red shrink-0" />
            <span className="text-base font-extrabold text-bk-brown truncate">
              Quản trị Shipper & Điều phối
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden sm:inline text-xs font-semibold text-bk-brown/70">
              {profile?.fullName}
            </span>
            <button
              onClick={logout}
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-bk-brown/15 text-xs font-semibold text-bk-brown hover:bg-bk-cream-light flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Đăng xuất
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-6 space-y-5">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-white rounded-2xl p-4 border border-bk-brown/10">
            <p className="text-xs text-bk-brown/65">Shipper hoạt động</p>
            <p className="text-2xl font-extrabold font-mono tabular-nums text-emerald-700 mt-1">
              {activeShippers.length}
            </p>
          </div>
          <div className="bg-white rounded-2xl p-4 border border-bk-brown/10">
            <p className="text-xs text-bk-brown/65">Đơn cần điều phối</p>
            <p className="text-2xl font-extrabold font-mono tabular-nums text-bk-red mt-1">
              {deliveryOrders.filter((o) => !o.shipperId).length}
            </p>
          </div>
          <div className="bg-white rounded-2xl p-4 border border-bk-brown/10">
            <p className="text-xs text-bk-brown/65">Đơn đang giao</p>
            <p className="text-2xl font-extrabold font-mono tabular-nums text-bk-orange mt-1">
              {deliveryOrders.filter((o) => o.status === "delivering").length}
            </p>
          </div>
          <div className="bg-white rounded-2xl p-4 border border-bk-brown/10">
            <p className="text-xs text-bk-brown/65">Sự cố chờ duyệt</p>
            <p className="text-2xl font-extrabold font-mono tabular-nums text-amber-600 mt-1">
              {pendingIssueOrders.length}
            </p>
          </div>
        </div>

        {syncError && (
          <div className="rounded-2xl bg-red-50 border border-red-200 p-4 text-sm text-red-800 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-bk-red shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Lỗi truy cập dữ liệu quản trị</p>
              <p className="text-xs mt-1">{syncError}</p>
            </div>
          </div>
        )}

        <div className="flex flex-col md:flex-row gap-3 md:items-center justify-between">
          <div className="flex items-center gap-1 p-1 bg-white rounded-xl border border-bk-brown/10 overflow-x-auto">
            <button
              onClick={() => setTab("dispatch")}
              className={`min-h-[40px] px-4 py-2 rounded-lg text-xs md:text-sm font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                tab === "dispatch"
                  ? "bg-bk-red text-white"
                  : "text-bk-brown/75 hover:text-bk-brown"
              }`}
            >
              <Truck className="w-4 h-4" />
              Điều phối đơn ({deliveryOrders.length})
            </button>
            <button
              onClick={() => setTab("issues")}
              className={`min-h-[40px] px-4 py-2 rounded-lg text-xs md:text-sm font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                tab === "issues"
                  ? "bg-bk-red text-white"
                  : "text-bk-brown/75 hover:text-bk-brown"
              }`}
            >
              <AlertTriangle className="w-4 h-4" />
              Sự cố giao hàng ({pendingIssueOrders.length})
            </button>
            <button
              onClick={() => setTab("shippers")}
              className={`min-h-[40px] px-4 py-2 rounded-lg text-xs md:text-sm font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                tab === "shippers"
                  ? "bg-bk-red text-white"
                  : "text-bk-brown/75 hover:text-bk-brown"
              }`}
            >
              <Bike className="w-4 h-4" />
              Phê duyệt Shipper ({users.length})
            </button>
          </div>

          <div className="relative md:w-72">
            <Search className="w-4 h-4 absolute left-3.5 top-3.5 text-bk-brown/45" />
            <input
              type="search"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder={
                tab === "shippers"
                  ? "Tìm tên, email, SĐT, UID..."
                  : "Tìm mã đơn, địa chỉ..."
              }
              className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl bg-white border border-bk-brown/15 focus:border-bk-red outline-none text-sm"
            />
          </div>
        </div>

        {tab === "dispatch" ? (
          <div className="bg-white rounded-2xl border border-bk-brown/10 divide-y divide-bk-brown/10 overflow-hidden">
            {deliveryOrders.length === 0 ? (
              <p className="p-8 text-center text-sm text-bk-brown/65">
                Không có đơn giao tận nơi nào đang hoạt động.
              </p>
            ) : (
              deliveryOrders.map((o) => {
                const assignedUser = o.shipperId
                  ? users.find((u) => u.uid === o.shipperId)
                  : undefined;
                const hasInactiveAssignedShipper =
                  Boolean(o.shipperId) &&
                  (!assignedUser ||
                    assignedUser.role !== "shipper" ||
                    assignedUser.isLocked);
                const isPendingStatus = o.status === "pending";

                return (
                  <div
                    key={o.id}
                    className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono font-bold text-bk-red tabular-nums">
                          {o.orderCode}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={`font-bold ${
                            ORDER_STATUS_META[o.status].textClass
                          }`}
                        >
                          {ORDER_STATUS_META[o.status].label}
                        </span>
                        {o.shipperId && !isPendingStatus && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span
                              className={
                                o.acceptedAt || o.status === "delivering"
                                  ? "font-semibold text-emerald-700"
                                  : "font-semibold text-amber-700"
                              }
                            >
                              {o.acceptedAt || o.status === "delivering"
                                ? "Tài xế đã nhận đơn"
                                : "Chờ tài xế xác nhận"}
                            </span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span className="text-bk-brown/60">
                          {formatDateTime(o.createdAt)}
                        </span>
                      </div>
                      <p className="font-bold text-sm text-bk-brown">
                        {o.recipientName} ({o.phone}) —{" "}
                        <span className="font-mono tabular-nums text-bk-red">
                          {formatVND(o.totalAmount)}
                        </span>
                      </p>
                      <p className="text-xs text-bk-brown/75 truncate">
                        {o.address}
                      </p>
                      {hasInactiveAssignedShipper && (
                        <p className="text-xs font-semibold text-red-700">
                          Cảnh báo: Tài xế được phân công ({o.shipperName || o.shipperId}) đã bị khóa hoặc thu hồi quyền Shipper.
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {isPendingStatus ? (
                        <button
                          onClick={() => handleConfirmPending(o.id)}
                          disabled={busyId === o.id}
                          className="min-h-[42px] px-3.5 py-2 rounded-xl bg-bk-orange hover:bg-bk-orange-dark text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                        >
                          Xác nhận đơn trước khi giao
                        </button>
                      ) : (
                        <select
                          value={o.shipperId || ""}
                          disabled={
                            busyId === o.id ||
                            o.deliveryIssueStatus === "pending_review"
                          }
                          onChange={(e) => {
                            if (e.target.value) {
                              handleAssignShipper(o.id, e.target.value);
                            }
                          }}
                          className="min-h-[42px] px-3 py-2 rounded-xl border border-bk-brown/20 bg-bk-cream-light text-xs font-semibold outline-none focus:border-bk-red"
                        >
                          <option value="">Chọn Shipper điều phối...</option>
                          {hasInactiveAssignedShipper && o.shipperId && (
                            <option value={o.shipperId} disabled>
                              {o.shipperName || o.shipperId} (Đã khóa / thu hồi)
                            </option>
                          )}
                          {activeShippers.map((s) => (
                            <option key={s.uid} value={s.uid}>
                              {s.fullName} {s.vehiclePlate ? `(${s.vehiclePlate})` : ""}
                            </option>
                          ))}
                        </select>
                      )}

                      {o.shipperId && (
                        <button
                          onClick={() => handleUnassignShipper(o.id)}
                          disabled={busyId === o.id}
                          className="min-h-[42px] px-3 py-2 rounded-xl border border-bk-brown/20 hover:bg-bk-cream-light text-xs font-semibold text-bk-brown disabled:opacity-50 cursor-pointer"
                        >
                          Gỡ tài xế
                        </button>
                      )}

                      <button
                        onClick={() => handleAdminCancelOrder(o.id)}
                        disabled={busyId === o.id}
                        className="min-h-[42px] px-3 py-2 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-xs font-semibold text-red-700 disabled:opacity-50 cursor-pointer"
                      >
                        Hủy đơn
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        ) : tab === "issues" ? (
          <div className="bg-white rounded-2xl border border-bk-brown/10 divide-y divide-bk-brown/10 overflow-hidden">
            {pendingIssueOrders.length === 0 ? (
              <p className="p-8 text-center text-sm text-bk-brown/65">
                Không có báo cáo sự cố giao hàng nào đang chờ xử lý.
              </p>
            ) : (
              pendingIssueOrders.map((o) => (
                <div key={o.id} className="p-4 md:p-5 space-y-3">
                  <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-mono font-bold text-bk-red tabular-nums">
                          {o.orderCode}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-bold text-amber-700">
                          Chờ QTV duyệt sự cố
                        </span>
                        {o.deliveryIssueReportedAt && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-bk-brown/60">
                              {formatDateTime(o.deliveryIssueReportedAt)}
                            </span>
                          </>
                        )}
                      </div>
                      <p className="font-bold text-sm text-bk-brown">
                        {o.recipientName} ({o.phone}) —{" "}
                        <span className="font-mono tabular-nums text-bk-red">
                          {formatVND(o.totalAmount)}
                        </span>
                      </p>
                      <p className="text-xs text-bk-brown/75">{o.address}</p>
                      <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-950 space-y-1 mt-2">
                        <p>
                          <span className="font-bold">Shipper báo cáo: </span>
                          {o.shipperName || o.deliveryIssueReportedBy}
                        </p>
                        <p>
                          <span className="font-bold">Lý do: </span>
                          {o.deliveryIssueReason}
                        </p>
                        {o.deliveryIssueNote && (
                          <p>
                            <span className="font-bold">Ghi chú: </span>
                            {o.deliveryIssueNote}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col lg:flex-row gap-2.5 pt-1">
                    <input
                      type="text"
                      value={issueNotes[o.id] || ""}
                      onChange={(e) =>
                        setIssueNotes((prev) => ({
                          ...prev,
                          [o.id]: e.target.value,
                        }))
                      }
                      placeholder="Ghi chú xử lý của Quản trị viên (hoặc lý do hủy)..."
                      className="flex-1 min-h-[42px] px-3.5 py-2 rounded-xl border border-bk-brown/20 text-xs outline-none focus:border-bk-red"
                    />

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <select
                        value={reassignTargets[o.id] || ""}
                        onChange={(e) =>
                          setReassignTargets((prev) => ({
                            ...prev,
                            [o.id]: e.target.value,
                          }))
                        }
                        className="min-h-[42px] px-3 py-2 rounded-xl border border-bk-brown/20 bg-bk-cream-light text-xs font-semibold outline-none"
                      >
                        <option value="">Chọn Shipper thay thế...</option>
                        {activeShippers.map((s) => (
                          <option key={s.uid} value={s.uid}>
                            {s.fullName} {s.vehiclePlate ? `(${s.vehiclePlate})` : ""}
                          </option>
                        ))}
                      </select>

                      <button
                        onClick={() => handleResolveIssue(o, "reassign")}
                        disabled={busyId === o.id || !reassignTargets[o.id]}
                        className="min-h-[42px] px-3.5 py-2 rounded-xl bg-bk-orange text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
                      >
                        Điều phối lại
                      </button>

                      <button
                        onClick={() => handleResolveIssue(o, "resume")}
                        disabled={busyId === o.id}
                        className="min-h-[42px] px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
                      >
                        Tiếp tục giao
                      </button>

                      <button
                        onClick={() => handleResolveIssue(o, "cancel")}
                        disabled={busyId === o.id}
                        className="min-h-[42px] px-3.5 py-2 rounded-xl bg-bk-red text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
                      >
                        Duyệt hủy đơn
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-bk-brown/10 divide-y divide-bk-brown/10 overflow-hidden">
            {filteredUsers.map((u) => (
              <div
                key={u.uid}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-bold uppercase text-bk-brown/70">
                      {u.role}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        u.isLocked
                          ? "text-red-700 font-bold"
                          : "text-emerald-700 font-semibold"
                      }
                    >
                      {u.isLocked ? "Đã khóa" : "Hoạt động"}
                    </span>
                    {u.vehiclePlate && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono text-bk-brown/70">
                          {u.vehicleType} {u.vehiclePlate}
                        </span>
                      </>
                    )}
                  </div>
                  <p className="font-bold text-sm text-bk-brown">{u.fullName}</p>
                  <p className="text-xs text-bk-brown/65 truncate">
                    {u.email} · {u.phone || "Chưa có SĐT"}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {u.role === "customer" && (
                    <button
                      onClick={() => {
                        setApprovingUser(u);
                        setVehicleType(u.vehicleType || "Xe máy");
                        setVehiclePlate(u.vehiclePlate || "");
                      }}
                      disabled={busyId === u.uid}
                      className="min-h-[40px] px-3.5 py-2 rounded-xl bg-bk-red hover:bg-bk-red-dark text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <UserCheck className="w-3.5 h-3.5" />
                      Cấp quyền Shipper
                    </button>
                  )}

                  {u.role === "shipper" && (
                    <button
                      onClick={() => handleRevokeShipper(u)}
                      disabled={busyId === u.uid}
                      className="min-h-[40px] px-3.5 py-2 rounded-xl border border-bk-brown/20 hover:bg-bk-cream-light text-bk-brown text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      <UserMinus className="w-3.5 h-3.5" />
                      Thu hồi Shipper
                    </button>
                  )}

                  {u.role !== "admin" && (
                    <button
                      onClick={() => handleToggleLock(u)}
                      disabled={busyId === u.uid}
                      className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                        u.isLocked
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : "bg-red-50 text-red-700 border border-red-200"
                      }`}
                    >
                      {u.isLocked ? (
                        <>
                          <Unlock className="w-3.5 h-3.5" /> Mở khóa
                        </>
                      ) : (
                        <>
                          <Lock className="w-3.5 h-3.5" /> Khóa tài khoản
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {approvingUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
          onClick={() => setApprovingUser(null)}
        >
          <form
            onSubmit={handleApproveSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white rounded-2xl p-6 space-y-4 border border-bk-brown/10 shadow-xl"
          >
            <h2 className="text-lg font-extrabold text-bk-brown">
              Phê duyệt Shipper: {approvingUser.fullName}
            </h2>
            <p className="text-xs text-bk-brown/70">
              Email: {approvingUser.email}
            </p>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Phương tiện
                </label>
                <select
                  value={vehicleType}
                  onChange={(e) => setVehicleType(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-bk-brown/20 bg-white text-sm"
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
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-bk-brown/20 text-sm uppercase font-mono"
                />
              </div>
            </div>

            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setApprovingUser(null)}
                className="flex-1 min-h-[44px] rounded-xl border border-bk-brown/20 text-sm font-semibold cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={busyId === approvingUser.uid}
                className="flex-1 min-h-[44px] rounded-xl bg-bk-red hover:bg-bk-red-dark text-white text-sm font-bold cursor-pointer"
              >
                {busyId === approvingUser.uid
                  ? "Đang lưu..."
                  : "Xác nhận cấp quyền"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
