import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  updateDoc,
} from "firebase/firestore";
import { db } from "./firebase";
import { Order, UserProfile } from "../types";

export function subscribeToAllUsers(
  onData: (users: UserProfile[]) => void,
  onError: (err: Error) => void
): () => void {
  if (!db) {
    onError(new Error("Cloud Firestore chưa được khởi tạo."));
    return () => {};
  }

  return onSnapshot(
    query(collection(db, "users"), limit(200)),
    (snapshot) => {
      const list = snapshot.docs.map(
        (d) => ({ uid: d.id, ...d.data() } as UserProfile)
      );
      list.sort((a, b) =>
        (b.createdAt || "").localeCompare(a.createdAt || "")
      );
      onData(list);
    },
    onError
  );
}

export function subscribeToAdminOrders(
  onData: (orders: Order[]) => void,
  onError: (err: Error) => void
): () => void {
  if (!db) {
    onError(new Error("Cloud Firestore chưa được khởi tạo."));
    return () => {};
  }

  return onSnapshot(
    query(collection(db, "orders"), orderBy("createdAt", "desc"), limit(150)),
    (snapshot) => {
      const list = snapshot.docs.map(
        (d) => ({ id: d.id, ...d.data() } as Order)
      );
      onData(list);
    },
    onError
  );
}

export async function approveUserAsShipper(
  uid: string,
  vehicleType: string,
  vehiclePlate: string
): Promise<void> {
  if (!db) throw new Error("Cloud Firestore chưa được khởi tạo.");
  await updateDoc(doc(db, "users", uid), {
    role: "shipper",
    isLocked: false,
    vehicleType: vehicleType.trim() || "Xe máy",
    vehiclePlate: vehiclePlate.trim().toUpperCase(),
    lastActiveAt: new Date().toISOString(),
  });
}

export async function revokeShipperRole(uid: string): Promise<void> {
  if (!db) throw new Error("Cloud Firestore chưa được khởi tạo.");
  await updateDoc(doc(db, "users", uid), {
    role: "customer",
    isOnline: false,
    lastActiveAt: new Date().toISOString(),
  });
}

export async function setUserLockStatus(
  uid: string,
  isLocked: boolean
): Promise<void> {
  if (!db) throw new Error("Cloud Firestore chưa được khởi tạo.");
  await updateDoc(doc(db, "users", uid), {
    isLocked,
    ...(isLocked ? { isOnline: false } : {}),
    lastActiveAt: new Date().toISOString(),
  });
}

export async function confirmPendingOrder(
  orderId: string,
  admin: UserProfile
): Promise<void> {
  if (!db) throw new Error("Cloud Firestore chưa được khởi tạo.");
  if (admin.role !== "admin" || admin.isLocked) {
    throw new Error("Chỉ Quản trị viên đang hoạt động mới có quyền xác nhận đơn.");
  }

  const orderRef = doc(db, "orders", orderId);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(orderRef);
    if (!snap.exists()) {
      throw new Error("Đơn hàng không tồn tại.");
    }
    const order = snap.data() as Order;
    if (order.status !== "pending") {
      throw new Error("Chỉ có thể xác nhận đơn đang ở trạng thái chờ xác nhận.");
    }
    tx.update(orderRef, {
      status: "confirmed",
      updatedAt: new Date().toISOString(),
    });
  });
}

export async function assignOrderToShipper(
  orderId: string,
  shipper: UserProfile
): Promise<void> {
  if (!db) throw new Error("Cloud Firestore chưa được khởi tạo.");
  if (shipper.role !== "shipper" || shipper.isLocked) {
    throw new Error("Chỉ có thể phân công cho tài xế Shipper đang hoạt động.");
  }

  const orderRef = doc(db, "orders", orderId);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(orderRef);
    if (!snap.exists()) {
      throw new Error("Đơn hàng không tồn tại.");
    }
    const order = snap.data() as Order;
    if (order.deliveryMethod !== "delivery") {
      throw new Error("Chỉ phân công được đơn giao tận nơi.");
    }
    if (order.status === "pending") {
      throw new Error("Đơn hàng chưa được xác nhận. Vui lòng xác nhận đơn trước khi phân công Shipper.");
    }
    if (order.status === "completed" || order.status === "cancelled") {
      throw new Error("Không thể phân công đơn hàng đã hoàn thành hoặc đã hủy.");
    }
    if (order.deliveryIssueStatus === "pending_review") {
      throw new Error("Đơn hàng đang có báo cáo sự cố chờ duyệt. Hãy xử lý trong mục Sự cố giao hàng.");
    }

    const nowIso = new Date().toISOString();
    tx.update(orderRef, {
      shipperId: shipper.uid,
      shipperName: shipper.fullName,
      shipperPhone: shipper.phone || "",
      assignedAt: nowIso,
      acceptedAt: null,
      pickedUpAt: null,
      status: order.status === "delivering" ? "confirmed" : order.status,
      updatedAt: nowIso,
    });
  });
}

export async function unassignOrderShipper(
  orderId: string,
  admin: UserProfile
): Promise<void> {
  if (!db) throw new Error("Cloud Firestore chưa được khởi tạo.");
  if (admin.role !== "admin" || admin.isLocked) {
    throw new Error("Chỉ Quản trị viên đang hoạt động mới có quyền gỡ phân công.");
  }

  const orderRef = doc(db, "orders", orderId);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(orderRef);
    if (!snap.exists()) {
      throw new Error("Đơn hàng không tồn tại.");
    }
    const order = snap.data() as Order;
    if (order.status === "completed" || order.status === "cancelled") {
      throw new Error("Không thể gỡ phân công đơn hàng đã kết thúc.");
    }

    const nowIso = new Date().toISOString();
    tx.update(orderRef, {
      shipperId: null,
      shipperName: null,
      shipperPhone: null,
      assignedAt: null,
      acceptedAt: null,
      pickedUpAt: null,
      status: order.status === "delivering" ? "confirmed" : order.status,
      updatedAt: nowIso,
    });
  });
}

export async function cancelOrderByAdmin(
  orderId: string,
  admin: UserProfile,
  reason = "Quản trị viên hủy đơn hàng"
): Promise<void> {
  if (!db) throw new Error("Cloud Firestore chưa được khởi tạo.");
  if (admin.role !== "admin" || admin.isLocked) {
    throw new Error("Chỉ Quản trị viên đang hoạt động mới có quyền hủy đơn.");
  }

  const orderRef = doc(db, "orders", orderId);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(orderRef);
    if (!snap.exists()) {
      throw new Error("Đơn hàng không tồn tại.");
    }
    const order = snap.data() as Order;
    if (order.status === "completed" || order.status === "cancelled") {
      throw new Error("Đơn hàng đã kết thúc trước đó.");
    }

    const nowIso = new Date().toISOString();
    const trimmedReason = reason.trim().slice(0, 300) || "Quản trị viên hủy đơn hàng";
    const updates: Record<string, unknown> = {
      status: "cancelled",
      cancelReason: trimmedReason,
      updatedAt: nowIso,
    };
    if (order.deliveryIssueStatus === "pending_review") {
      updates.deliveryIssueStatus = "resolved_cancelled";
      updates.deliveryIssueReviewedAt = nowIso;
      updates.deliveryIssueReviewedBy = admin.uid;
      updates.deliveryIssueAdminNote = trimmedReason;
    }
    tx.update(orderRef, updates);
  });
}

export type DeliveryIssueDecision = "resume" | "reassign" | "cancel";

export async function resolveDeliveryFailure(
  orderId: string,
  admin: UserProfile,
  decision: DeliveryIssueDecision,
  options?: {
    targetShipper?: UserProfile;
    adminNote?: string;
  }
): Promise<void> {
  if (!db) throw new Error("Cloud Firestore chưa được khởi tạo.");
  if (admin.role !== "admin" || admin.isLocked) {
    throw new Error("Chỉ Quản trị viên đang hoạt động mới có quyền duyệt sự cố.");
  }

  const adminNote = (options?.adminNote || "").trim().slice(0, 300);

  if (decision === "reassign") {
    const target = options?.targetShipper;
    if (!target || target.role !== "shipper" || target.isLocked) {
      throw new Error("Vui lòng chọn tài xế Shipper đang hoạt động để điều phối lại.");
    }
  }

  const orderRef = doc(db, "orders", orderId);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(orderRef);
    if (!snap.exists()) {
      throw new Error("Đơn hàng không còn tồn tại.");
    }
    const order = snap.data() as Order;
    if (order.deliveryMethod !== "delivery") {
      throw new Error("Chỉ xử lý sự cố cho đơn giao tận nơi.");
    }
    if (order.status === "completed" || order.status === "cancelled") {
      throw new Error("Đơn hàng đã kết thúc, không thể duyệt lại.");
    }
    if (order.deliveryIssueStatus !== "pending_review") {
      throw new Error("Chỉ có thể xử lý khi đơn hàng đang có báo cáo sự cố ở trạng thái chờ duyệt.");
    }

    const nowIso = new Date().toISOString();

    if (decision === "cancel") {
      tx.update(orderRef, {
        status: "cancelled",
        cancelReason:
          adminNote ||
          order.deliveryIssueReason ||
          "Quản trị viên hủy đơn theo báo cáo sự cố giao hàng",
        deliveryIssueStatus: "resolved_cancelled",
        deliveryIssueReviewedAt: nowIso,
        deliveryIssueReviewedBy: admin.uid,
        deliveryIssueAdminNote: adminNote,
        updatedAt: nowIso,
      });
      return;
    }

    if (decision === "reassign" && options?.targetShipper) {
      const target = options.targetShipper;
      tx.update(orderRef, {
        shipperId: target.uid,
        shipperName: target.fullName,
        shipperPhone: target.phone || "",
        assignedAt: nowIso,
        acceptedAt: null,
        pickedUpAt: null,
        status: order.status === "delivering" ? "confirmed" : order.status,
        deliveryIssueStatus: "resolved_reassigned",
        deliveryIssueReviewedAt: nowIso,
        deliveryIssueReviewedBy: admin.uid,
        deliveryIssueAdminNote: adminNote,
        updatedAt: nowIso,
      });
      return;
    }

    tx.update(orderRef, {
      deliveryIssueStatus: "resolved_resumed",
      deliveryIssueReviewedAt: nowIso,
      deliveryIssueReviewedBy: admin.uid,
      deliveryIssueAdminNote: adminNote,
      updatedAt: nowIso,
    });
  });
}
