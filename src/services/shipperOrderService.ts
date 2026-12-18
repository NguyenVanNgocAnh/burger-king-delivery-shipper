import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  runTransaction,
  where,
} from "firebase/firestore";
import { db } from "./firebase";
import { Order, UserProfile } from "../types";

function sortOrdersDesc(orders: Order[]): Order[] {
  return [...orders].sort((a, b) =>
    (b.createdAt || "").localeCompare(a.createdAt || "")
  );
}

/**
 * Real-time subscription strictly scoped to orders assigned to the authenticated shipper's UID.
 * Avoids composite index requirements by sorting client-side on createdAt.
 */
export function subscribeToShipperOrders(
  shipperUid: string,
  onData: (orders: Order[]) => void,
  onError: (err: Error) => void
): () => void {
  if (!db) {
    onError(new Error("Cloud Firestore chưa được khởi tạo."));
    return () => {};
  }
  if (!shipperUid) {
    onData([]);
    return () => {};
  }

  const assignedQuery = query(
    collection(db, "orders"),
    where("shipperId", "==", shipperUid),
    limit(150)
  );

  return onSnapshot(
    assignedQuery,
    (snapshot) => {
      const orders = snapshot.docs.map(
        (d) => ({ id: d.id, ...d.data() } as Order)
      );
      onData(sortOrdersDesc(orders));
    },
    (err) => {
      onError(err);
    }
  );
}

export async function acceptAssignedOrder(
  orderId: string,
  shipper: UserProfile
): Promise<void> {
  if (!db) throw new Error("Cloud Firestore chưa được khởi tạo.");
  if (shipper.role !== "shipper" || shipper.isLocked) {
    throw new Error("Tài khoản không có quyền nhận đơn giao hàng.");
  }

  const orderRef = doc(db, "orders", orderId);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(orderRef);
    if (!snap.exists()) {
      throw new Error("Đơn hàng không còn tồn tại.");
    }

    const order = snap.data() as Order;
    if (order.deliveryMethod !== "delivery" || order.shipperId !== shipper.uid) {
      throw new Error("Đơn hàng này không được phân công cho bạn.");
    }

    if (order.deliveryIssueStatus === "pending_review") {
      throw new Error("Đơn hàng đang có báo cáo sự cố chờ Quản trị viên xử lý.");
    }

    if (order.status !== "confirmed" && order.status !== "preparing") {
      throw new Error("Chỉ có thể nhận đơn ở trạng thái đã xác nhận hoặc đang chuẩn bị.");
    }

    if (order.acceptedAt) {
      throw new Error("Bạn đã xác nhận nhận đơn hàng này trước đó.");
    }

    const nowIso = new Date().toISOString();
    tx.update(orderRef, {
      acceptedAt: nowIso,
      updatedAt: nowIso,
    });
  });
}

export async function startDeliveringOrder(
  orderId: string,
  shipper: UserProfile
): Promise<void> {
  if (!db) throw new Error("Cloud Firestore chưa được khởi tạo.");
  if (shipper.role !== "shipper" || shipper.isLocked) {
    throw new Error("Tài khoản không có quyền giao hàng.");
  }

  const orderRef = doc(db, "orders", orderId);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(orderRef);
    if (!snap.exists()) {
      throw new Error("Đơn hàng không còn tồn tại.");
    }

    const order = snap.data() as Order;
    if (order.deliveryMethod !== "delivery" || order.shipperId !== shipper.uid) {
      throw new Error("Đơn hàng này không được phân công cho bạn.");
    }

    if (order.deliveryIssueStatus === "pending_review") {
      throw new Error("Đơn hàng đang có báo cáo sự cố chờ Quản trị viên xử lý.");
    }

    if (order.status !== "confirmed" && order.status !== "preparing") {
      throw new Error("Đơn hàng không ở trạng thái chờ lấy món.");
    }

    if (!order.acceptedAt) {
      throw new Error("Vui lòng xác nhận nhận đơn trước khi bắt đầu giao.");
    }

    const nowIso = new Date().toISOString();
    tx.update(orderRef, {
      status: "delivering",
      pickedUpAt: nowIso,
      updatedAt: nowIso,
    });
  });
}

export interface CodCollectionConfirmation {
  confirmed: boolean;
  collectedAmount: number;
  note?: string;
}

export async function markOrderDelivered(
  orderId: string,
  shipper: UserProfile,
  codConfirmation?: CodCollectionConfirmation
): Promise<void> {
  if (!db) throw new Error("Cloud Firestore chưa được khởi tạo.");
  if (shipper.role !== "shipper" || shipper.isLocked) {
    throw new Error("Tài khoản không có quyền cập nhật đơn hàng.");
  }

  const orderRef = doc(db, "orders", orderId);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(orderRef);
    if (!snap.exists()) {
      throw new Error("Đơn hàng không còn tồn tại.");
    }

    const order = snap.data() as Order;
    if (order.deliveryMethod !== "delivery" || order.shipperId !== shipper.uid) {
      throw new Error("Bạn chỉ có thể hoàn thành đơn được phân công cho mình.");
    }

    if (order.deliveryIssueStatus === "pending_review") {
      throw new Error("Đơn hàng đang chờ Quản trị viên xem xét sự cố giao hàng.");
    }

    if (order.status !== "delivering") {
      throw new Error("Chỉ có thể hoàn thành đơn đang trong trạng thái giao hàng.");
    }

    const nowIso = new Date().toISOString();

    if (order.paymentMethod === "COD") {
      if (!codConfirmation?.confirmed) {
        throw new Error("Vui lòng xác nhận đã thu đủ tiền mặt COD trước khi hoàn thành.");
      }
      if (Number(codConfirmation.collectedAmount) !== order.totalAmount) {
        throw new Error("Số tiền COD xác nhận phải khớp với tổng tiền cần thu của đơn hàng.");
      }
      tx.update(orderRef, {
        status: "completed",
        deliveredAt: nowIso,
        updatedAt: nowIso,
        codCollectedConfirmed: true,
        codCollectedAmount: order.totalAmount,
        codCollectedAt: nowIso,
        codCollectionNote: (codConfirmation.note || "").trim().slice(0, 200),
      });
      return;
    }

    tx.update(orderRef, {
      status: "completed",
      deliveredAt: nowIso,
      updatedAt: nowIso,
    });
  });
}

export async function reportDeliveryFailure(
  orderId: string,
  shipper: UserProfile,
  reason: string,
  note = ""
): Promise<void> {
  if (!db) throw new Error("Cloud Firestore chưa được khởi tạo.");
  if (shipper.role !== "shipper" || shipper.isLocked) {
    throw new Error("Tài khoản không có quyền báo cáo sự cố.");
  }

  const trimmedReason = reason.trim();
  if (!trimmedReason || trimmedReason.length > 200) {
    throw new Error("Vui lòng chọn hoặc nhập lý do sự cố hợp lệ (tối đa 200 ký tự).");
  }
  const trimmedNote = note.trim().slice(0, 300);

  const orderRef = doc(db, "orders", orderId);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(orderRef);
    if (!snap.exists()) {
      throw new Error("Đơn hàng không còn tồn tại.");
    }

    const order = snap.data() as Order;
    if (order.deliveryMethod !== "delivery" || order.shipperId !== shipper.uid) {
      throw new Error("Bạn chỉ có thể báo sự cố cho đơn được phân công cho mình.");
    }

    if (order.status !== "confirmed" && order.status !== "preparing" && order.status !== "delivering") {
      throw new Error("Đơn hàng không ở trạng thái có thể báo cáo sự cố.");
    }

    if (order.deliveryIssueStatus === "pending_review") {
      throw new Error("Đơn hàng này đã có báo cáo đang chờ Quản trị viên xử lý.");
    }

    const nowIso = new Date().toISOString();
    tx.update(orderRef, {
      deliveryIssueStatus: "pending_review",
      deliveryIssueReason: trimmedReason,
      deliveryIssueNote: trimmedNote,
      deliveryIssueReportedAt: nowIso,
      deliveryIssueReportedBy: shipper.uid,
      updatedAt: nowIso,
    });
  });
}
