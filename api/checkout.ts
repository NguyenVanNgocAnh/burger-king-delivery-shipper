import type { DocumentSnapshot } from "firebase-admin/firestore";

interface ApiRequest {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
}

interface ApiResponse {
  setHeader: (name: string, value: string) => void;
  status: (code: number) => ApiResponse;
  json: (data: unknown) => void;
}

interface CheckoutItemInput {
  productId: string;
  quantity: number;
  selectedSide?: string;
  note?: string;
}

interface CheckoutBody {
  recipientName?: string;
  phone?: string;
  address?: string;
  note?: string;
  deliveryMethod?: "delivery" | "pickup";
  paymentMethod?: "COD" | "BANK" | "MOMO" | "VNPAY";
  promoCode?: string | null;
  items?: CheckoutItemInput[];
}

class CheckoutHttpError extends Error {
  readonly statusCode: number;
  readonly code: string;

  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

function assertServerRuntime() {
  if (typeof window !== "undefined") {
    throw new Error("api/checkout.ts must only execute in a server environment.");
  }
}

function getRawServiceAccountCredential(): string {
  assertServerRuntime();
  return (
    process.env.FIREBASE_SERVICE_ACCOUNT_KEY ||
    process.env.FIREBASE_SERVICE_ACCOUNT ||
    ""
  ).trim();
}

function parseServiceAccountCredential(raw: string): {
  project_id?: string;
  client_email: string;
  private_key: string;
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new CheckoutHttpError(
      503,
      "CHECKOUT_ENDPOINT_DISABLED",
      "Trusted checkout endpoint is disabled because server Firebase Service Account credentials are invalid JSON."
    );
  }

  if (!parsed || typeof parsed !== "object") {
    throw new CheckoutHttpError(
      503,
      "CHECKOUT_ENDPOINT_DISABLED",
      "Trusted checkout endpoint is disabled because server Firebase Service Account credentials are malformed."
    );
  }

  const record = parsed as Record<string, unknown>;
  if (
    typeof record.client_email !== "string" ||
    !record.client_email.trim() ||
    typeof record.private_key !== "string" ||
    !record.private_key.trim()
  ) {
    throw new CheckoutHttpError(
      503,
      "CHECKOUT_ENDPOINT_DISABLED",
      "Trusted checkout endpoint is disabled because server Firebase Service Account credentials are incomplete."
    );
  }

  return {
    project_id:
      typeof record.project_id === "string" && record.project_id.trim()
        ? record.project_id.trim()
        : undefined,
    client_email: record.client_email,
    private_key: record.private_key.replace(/\\n/g, "\n"),
  };
}

/**
 * Lazy-loads firebase-admin only on the server when a request hits /api/checkout
 * and server-side service account credentials are configured.
 */
async function getLazyAdminServices() {
  assertServerRuntime();
  const rawCredential = getRawServiceAccountCredential();
  if (!rawCredential) {
    throw new CheckoutHttpError(
      503,
      "CHECKOUT_ENDPOINT_DISABLED",
      "Trusted checkout endpoint is disabled because server Firebase Service Account credentials (FIREBASE_SERVICE_ACCOUNT or FIREBASE_SERVICE_ACCOUNT_KEY) are not configured."
    );
  }

  const serviceAccount = parseServiceAccountCredential(rawCredential);

  const [{ cert, getApp, getApps, initializeApp }, { getAuth }, { getFirestore }] =
    await Promise.all([
      import("firebase-admin/app"),
      import("firebase-admin/auth"),
      import("firebase-admin/firestore"),
    ]);

  const ADMIN_APP_NAME = "bk-trusted-checkout";
  const existingApp = getApps().find((a) => a.name === ADMIN_APP_NAME);
  const adminApp =
    existingApp ||
    initializeApp(
      {
        credential: cert({
          projectId: serviceAccount.project_id || "ngocanh-7e564",
          clientEmail: serviceAccount.client_email,
          privateKey: serviceAccount.private_key,
        }),
        projectId:
          (process.env.FIREBASE_PROJECT_ID || "").trim() ||
          serviceAccount.project_id ||
          "ngocanh-7e564",
      },
      ADMIN_APP_NAME
    );

  const targetApp = existingApp ? getApp(ADMIN_APP_NAME) : adminApp;
  return {
    adminAuth: getAuth(targetApp),
    adminDb: getFirestore(targetApp),
  };
}

/**
 * Trusted server-side checkout handler (compatible with Firebase Spark + Vercel Serverless Functions).
 * Recalculates all product prices, shipping fees, promo discounts, soldCount, and usedCount atomically
 * using lazy-loaded Firebase Admin SDK so clients cannot manipulate order totals or counters.
 * If server credentials are absent, only this endpoint is disabled (HTTP 503);
 * Shipper PWA and Admin features operate independently using client Firebase Auth & Firestore.
 */
export default async function handler(req: ApiRequest, res: ApiResponse) {
  assertServerRuntime();

  if (req.method === "GET") {
    const rawCredential = getRawServiceAccountCredential();
    if (!rawCredential) {
      res.status(503).json({
        enabled: false,
        code: "CHECKOUT_ENDPOINT_DISABLED",
        error:
          "Trusted checkout endpoint is disabled because server Firebase Service Account credentials are not configured.",
      });
      return;
    }

    try {
      parseServiceAccountCredential(rawCredential);
      res.status(200).json({
        enabled: true,
        projectId: (process.env.FIREBASE_PROJECT_ID || "").trim() || "ngocanh-7e564",
      });
    } catch (err) {
      const httpErr = err as CheckoutHttpError;
      res.status(httpErr.statusCode || 503).json({
        enabled: false,
        code: httpErr.code || "CHECKOUT_ENDPOINT_DISABLED",
        error: httpErr.message,
      });
    }
    return;
  }

  if (req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    res.status(405).json({ error: "Method Not Allowed" });
    return;
  }

  try {
    // Check server credentials and lazy-load firebase-admin before processing checkout.
    const { adminAuth, adminDb } = await getLazyAdminServices();

    const authHeader = req.headers.authorization;
    const token =
      typeof authHeader === "string" && authHeader.startsWith("Bearer ")
        ? authHeader.slice(7).trim()
        : "";
    if (!token) {
      res.status(401).json({
        code: "UNAUTHENTICATED",
        error: "Thiếu Bearer token xác thực.",
      });
      return;
    }

    let uid: string;
    try {
      const decoded = await adminAuth.verifyIdToken(token);
      uid = decoded.uid;
    } catch {
      res.status(401).json({
        code: "INVALID_TOKEN",
        error: "Phiên đăng nhập không hợp lệ hoặc đã hết hạn.",
      });
      return;
    }

    const body = (req.body || {}) as CheckoutBody;
    const recipientName = String(body.recipientName || "").trim();
    const phone = String(body.phone || "").trim();
    const deliveryMethod = body.deliveryMethod;
    const paymentMethod = body.paymentMethod;
    const address =
      deliveryMethod === "pickup"
        ? "Nhận tại cửa hàng Burger King (123 Nguyễn Huệ, Q.1)"
        : String(body.address || "").trim();

    if (!recipientName || recipientName.length > 120) {
      res.status(400).json({ error: "Tên người nhận không hợp lệ." });
      return;
    }
    if (phone.length < 6 || phone.length > 30) {
      res.status(400).json({ error: "Số điện thoại không hợp lệ." });
      return;
    }
    if (deliveryMethod !== "delivery" && deliveryMethod !== "pickup") {
      res.status(400).json({ error: "Phương thức nhận hàng không hợp lệ." });
      return;
    }
    if (deliveryMethod === "delivery" && !address) {
      res.status(400).json({ error: "Vui lòng nhập địa chỉ giao hàng." });
      return;
    }
    if (!paymentMethod || !["COD", "BANK", "MOMO", "VNPAY"].includes(paymentMethod)) {
      res.status(400).json({ error: "Phương thức thanh toán không hợp lệ." });
      return;
    }
    if (!Array.isArray(body.items) || body.items.length === 0 || body.items.length > 100) {
      res.status(400).json({ error: "Danh sách món ăn không hợp lệ." });
      return;
    }

    const createdOrder = await adminDb.runTransaction(async (tx) => {
      const userSnap = await tx.get(adminDb.collection("users").doc(uid));
      if (userSnap.exists && userSnap.data()?.isLocked === true) {
        throw new CheckoutHttpError(
          403,
          "ACCOUNT_LOCKED",
          "Tài khoản của bạn đã bị quản trị viên khóa."
        );
      }

      const settingsSnap = await tx.get(adminDb.collection("settings").doc("store"));
      const shippingStandard = settingsSnap.exists
        ? Number(settingsSnap.data()?.shippingFeeStandard ?? 20000)
        : 20000;
      const freeShipThreshold = settingsSnap.exists
        ? Number(settingsSnap.data()?.freeShipThreshold ?? 200000)
        : 200000;

      let promoSnap: DocumentSnapshot | null = null;
      const codeUpper = body.promoCode ? String(body.promoCode).trim().toUpperCase() : "";
      if (codeUpper) {
        const promoQ = await tx.get(
          adminDb
            .collection("promotions")
            .where("code", "==", codeUpper)
            .limit(1)
        );
        if (!promoQ.empty) {
          promoSnap = promoQ.docs[0];
        } else {
          throw new CheckoutHttpError(400, "PROMO_NOT_FOUND", "Mã giảm giá không tồn tại.");
        }
      }

      const uniqueProdIds = [...new Set(body.items!.map((i) => String(i.productId || "").trim()))];
      if (uniqueProdIds.some((id) => !id)) {
        throw new CheckoutHttpError(400, "INVALID_PRODUCT", "Mã sản phẩm không hợp lệ.");
      }
      const prodRefs = uniqueProdIds.map((id) => adminDb.collection("products").doc(id));
      const prodSnaps = await tx.getAll(...prodRefs);
      const prodMap = new Map(prodSnaps.map((s) => [s.id, s]));

      let subtotal = 0;
      const soldDelta = new Map<string, number>();
      const verifiedItems = [];

      for (const reqItem of body.items!) {
        const qty = Number(reqItem.quantity);
        if (!Number.isInteger(qty) || qty <= 0 || qty > 100) {
          throw new CheckoutHttpError(400, "INVALID_QUANTITY", "Số lượng sản phẩm không hợp lệ.");
        }
        const prodSnap = prodMap.get(String(reqItem.productId));
        if (!prodSnap || !prodSnap.exists) {
          throw new CheckoutHttpError(400, "PRODUCT_NOT_FOUND", "Sản phẩm không còn tồn tại.");
        }
        const prod = prodSnap.data()!;
        if (!prod.isActive || !prod.inStock) {
          throw new CheckoutHttpError(
            400,
            "PRODUCT_UNAVAILABLE",
            `Sản phẩm "${String(prod.name || "")}" đã hết hàng hoặc ngừng bán.`
          );
        }
        const unitPrice =
          prod.salePrice && Number(prod.salePrice) > 0
            ? Number(prod.salePrice)
            : Number(prod.price);
        subtotal += unitPrice * qty;
        soldDelta.set(prodSnap.id, (soldDelta.get(prodSnap.id) || 0) + qty);

        verifiedItems.push({
          productId: prodSnap.id,
          code: String(prod.code || ""),
          name: String(prod.name || ""),
          image: String(prod.image || ""),
          unitPrice,
          quantity: qty,
          selectedSide: String(reqItem.selectedSide || "").slice(0, 120),
          note: String(reqItem.note || "").slice(0, 200),
          categoryId: String(prod.categoryId || ""),
        });
      }

      let discountAmount = 0;
      let appliedPromoCode: string | null = null;
      if (promoSnap && promoSnap.exists) {
        const promo = promoSnap.data()!;
        const nowIso = new Date().toISOString();
        if (!promo.isActive) {
          throw new CheckoutHttpError(400, "PROMO_INACTIVE", "Mã giảm giá đã bị vô hiệu hóa.");
        }
        if (nowIso < promo.startDate || nowIso > promo.endDate) {
          throw new CheckoutHttpError(
            400,
            "PROMO_EXPIRED",
            "Mã giảm giá chưa đến hạn hoặc đã hết hạn."
          );
        }
        if (Number(promo.usedCount || 0) >= Number(promo.usageLimit || 0)) {
          throw new CheckoutHttpError(400, "PROMO_LIMIT", "Mã giảm giá đã hết lượt sử dụng.");
        }
        if (subtotal < Number(promo.minOrderValue || 0)) {
          throw new CheckoutHttpError(
            400,
            "PROMO_MIN_ORDER",
            "Đơn hàng chưa đạt giá trị tối thiểu cho mã giảm giá."
          );
        }
        if (promo.type === "percent") {
          discountAmount = Math.round((subtotal * Number(promo.value)) / 100);
          if (Number(promo.maxDiscount) > 0) {
            discountAmount = Math.min(discountAmount, Number(promo.maxDiscount));
          }
        } else {
          discountAmount = Number(promo.value || 0);
        }
        discountAmount = Math.max(0, Math.min(discountAmount, subtotal));
        appliedPromoCode = String(promo.code);
      }

      const shippingFee =
        deliveryMethod === "pickup" || subtotal >= freeShipThreshold
          ? 0
          : shippingStandard;
      const totalAmount = Math.max(0, subtotal + shippingFee - discountAmount);
      const nowIso = new Date().toISOString();
      const orderCode = `BK-${Date.now().toString().slice(-6)}-${Math.floor(
        100 + Math.random() * 900
      )}`;

      const orderRef = adminDb.collection("orders").doc();
      const newOrder = {
        orderCode,
        userId: uid,
        recipientName,
        phone,
        address,
        note: String(body.note || "").trim().slice(0, 500),
        deliveryMethod,
        paymentMethod,
        paymentNote:
          paymentMethod === "COD"
            ? "Thanh toán khi nhận hàng"
            : "Thanh toán qua cổng điện tử",
        items: verifiedItems,
        subtotal,
        shippingFee,
        discountAmount,
        promoCode: appliedPromoCode,
        totalAmount,
        status: "pending",
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      tx.set(orderRef, newOrder);
      for (const [prodId, delta] of soldDelta.entries()) {
        const snap = prodMap.get(prodId)!;
        const currentSold = Number(snap.data()?.soldCount || 0);
        tx.update(snap.ref, { soldCount: currentSold + delta });
      }
      if (promoSnap && appliedPromoCode) {
        const nextUsed = Number(promoSnap.data()?.usedCount || 0) + 1;
        tx.update(promoSnap.ref, { usedCount: nextUsed });
      }
      tx.delete(adminDb.collection("carts").doc(uid));

      return { id: orderRef.id, ...newOrder };
    });

    res.status(201).json({ order: createdOrder });
  } catch (err) {
    if (err instanceof CheckoutHttpError) {
      res.status(err.statusCode).json({ code: err.code, error: err.message });
      return;
    }
    res.status(500).json({
      code: "CHECKOUT_INTERNAL_ERROR",
      error: "Không thể xử lý đơn hàng phía server.",
    });
  }
}
