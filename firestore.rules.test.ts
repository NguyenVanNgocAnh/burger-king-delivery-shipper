import fs from "fs";
import assert from "assert";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";

const PROJECT_ID = process.env.FIRESTORE_EMULATOR_PROJECT_ID || "demo-bk-shipper";
const [EMULATOR_HOST, EMULATOR_PORT_STR] = (
  process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8080"
).split(":");
const EMULATOR_PORT = Number(EMULATOR_PORT_STR) || 8080;

async function run() {
  const rules = fs.readFileSync("firestore.rules", "utf8");
  const testEnv: RulesTestEnvironment = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules,
      host: EMULATOR_HOST,
      port: EMULATOR_PORT,
    },
  });

  try {
    // -------------------------------------------------------------------------
    // Phase A: Uninitialized database checks (settings/init does NOT exist yet)
    // -------------------------------------------------------------------------
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, "users", "admin-1"), {
        uid: "admin-1",
        fullName: "Admin BK",
        email: "admin@bk.vn",
        phone: "0900000001",
        role: "admin",
        isLocked: false,
        createdAt: "2026-01-01T00:00:00.000Z",
      });
      await setDoc(doc(db, "users", "cust-1"), {
        uid: "cust-1",
        fullName: "Khach Hang 1",
        email: "cust1@bk.vn",
        phone: "0900000002",
        role: "customer",
        isLocked: false,
        createdAt: "2026-01-01T00:00:00.000Z",
      });
    });

    const anonDb = testEnv.unauthenticatedContext().firestore();
    const custDb = testEnv.authenticatedContext("cust-1").firestore();
    const cust2Db = testEnv.authenticatedContext("cust-2").firestore();
    const shipper1Db = testEnv.authenticatedContext("shipper-1").firestore();
    const shipper2Db = testEnv.authenticatedContext("shipper-2").firestore();
    const lockedShipperDb = testEnv.authenticatedContext("shipper-locked").firestore();
    const adminDb = testEnv.authenticatedContext("admin-1").firestore();

    await assertFails(
      setDoc(doc(anonDb, "users", "anon-admin"), {
        uid: "anon-admin",
        fullName: "Hacker",
        email: "h@x.com",
        role: "admin",
        isLocked: false,
        createdAt: "2026-01-01T00:00:00.000Z",
      })
    );
    await assertFails(
      setDoc(doc(anonDb, "products", "prod-hack"), { name: "Free Burger", price: 0 })
    );
    await assertFails(
      setDoc(doc(custDb, "products", "prod-cust"), { name: "Fake", price: 1 })
    );
    await assertFails(
      setDoc(doc(custDb, "promotions", "promo-hack"), { code: "FREE100", value: 100 })
    );
    await assertFails(
      setDoc(doc(custDb, "settings", "store"), { shippingFeeStandard: 0 })
    );

    await assertSucceeds(
      setDoc(doc(adminDb, "settings", "store"), {
        storeName: "Burger King Vietnam Test",
        shippingFeeStandard: 20000,
        freeShipThreshold: 200000,
      })
    );
    await assertSucceeds(
      setDoc(doc(adminDb, "settings", "init"), {
        seeded: true,
        seededAt: "2026-01-01T00:00:00.000Z",
      })
    );

    // -------------------------------------------------------------------------
    // Phase B: Seed users, products, promotions, addresses, and orders
    // -------------------------------------------------------------------------
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, "users", "cust-2"), {
        uid: "cust-2",
        fullName: "Khach Hang 2",
        email: "cust2@bk.vn",
        phone: "0900000099",
        role: "customer",
        isLocked: false,
        createdAt: "2026-01-01T00:00:00.000Z",
      });
      await setDoc(doc(db, "users", "shipper-1"), {
        uid: "shipper-1",
        fullName: "Shipper Mot",
        email: "shipper1@bk.vn",
        phone: "0900000003",
        role: "shipper",
        isLocked: false,
        createdAt: "2026-01-01T00:00:00.000Z",
      });
      await setDoc(doc(db, "users", "shipper-2"), {
        uid: "shipper-2",
        fullName: "Shipper Hai",
        email: "shipper2@bk.vn",
        phone: "0900000005",
        role: "shipper",
        isLocked: false,
        createdAt: "2026-01-01T00:00:00.000Z",
      });
      await setDoc(doc(db, "users", "shipper-locked"), {
        uid: "shipper-locked",
        fullName: "Shipper Khoa",
        email: "shipperlocked@bk.vn",
        phone: "0900000004",
        role: "shipper",
        isLocked: true,
        createdAt: "2026-01-01T00:00:00.000Z",
      });

      await setDoc(doc(db, "products", "prod-1"), {
        code: "BK-1",
        name: "Whopper Bo",
        categoryId: "cat-beef",
        price: 99000,
        salePrice: null,
        inStock: true,
        isActive: true,
        soldCount: 10,
        createdAt: "2026-01-01T00:00:00.000Z",
      });
      await setDoc(doc(db, "products", "prod-out"), {
        code: "BK-OUT",
        name: "Mon Tam Het",
        categoryId: "cat-beef",
        price: 55000,
        inStock: false,
        isActive: true,
        soldCount: 5,
        createdAt: "2026-01-01T00:00:00.000Z",
      });

      await setDoc(doc(db, "promotions", "promo-1"), {
        code: "KING20",
        title: "Giam 20k",
        type: "fixed",
        value: 20000,
        minOrderValue: 80000,
        maxDiscount: 20000,
        startDate: "2025-01-01T00:00:00Z",
        endDate: "2030-12-31T23:59:59Z",
        usageLimit: 100,
        usedCount: 5,
        isActive: true,
      });

      await setDoc(doc(db, "addresses", "addr-cust1"), {
        userId: "cust-1",
        recipientName: "Khach Hang 1",
        phone: "0900000002",
        fullAddress: "123 Le Loi, Q1",
        isDefault: true,
      });

      const baseOrder = {
        userId: "cust-1",
        recipientName: "Khach Hang 1",
        phone: "0900000002",
        address: "123 Le Loi, Q1",
        note: "",
        deliveryMethod: "delivery",
        paymentMethod: "COD",
        items: [{ productId: "prod-1", name: "Whopper Bo", unitPrice: 99000, quantity: 1 }],
        subtotal: 99000,
        shippingFee: 20000,
        discountAmount: 0,
        promoCode: null,
        totalAmount: 119000,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      };

      await setDoc(doc(db, "orders", "ord-assigned"), {
        ...baseOrder,
        orderCode: "BK-1001",
        status: "preparing",
        shipperId: "shipper-1",
        shipperName: "Shipper Mot",
        assignedAt: "2026-01-01T00:02:00.000Z",
        acceptedAt: null,
      });

      await setDoc(doc(db, "orders", "ord-prepaid"), {
        ...baseOrder,
        orderCode: "BK-1006",
        paymentMethod: "MOMO",
        status: "delivering",
        shipperId: "shipper-1",
        shipperName: "Shipper Mot",
        assignedAt: "2026-01-01T00:02:00.000Z",
        acceptedAt: "2026-01-01T00:04:00.000Z",
        pickedUpAt: "2026-01-01T00:08:00.000Z",
      });

      await setDoc(doc(db, "orders", "ord-issue"), {
        ...baseOrder,
        orderCode: "BK-1004",
        address: "456 Hai Ba Trung, Q1",
        status: "delivering",
        shipperId: "shipper-1",
        shipperName: "Shipper Mot",
        assignedAt: "2026-01-01T00:02:00.000Z",
        acceptedAt: "2026-01-01T00:04:00.000Z",
        pickedUpAt: "2026-01-01T00:10:00.000Z",
      });

      await setDoc(doc(db, "orders", "ord-pending"), {
        ...baseOrder,
        orderCode: "BK-1007",
        status: "pending",
        shipperId: null,
      });

      await setDoc(doc(db, "orders", "ord-completed"), {
        ...baseOrder,
        orderCode: "BK-1008",
        status: "completed",
        shipperId: "shipper-1",
      });

      await setDoc(doc(db, "orders", "ord-cancelled"), {
        ...baseOrder,
        orderCode: "BK-1009",
        status: "cancelled",
        shipperId: null,
      });

      await setDoc(doc(db, "orders", "ord-unassigned"), {
        ...baseOrder,
        orderCode: "BK-1002",
        status: "confirmed",
        shipperId: null,
      });

      await setDoc(doc(db, "orders", "ord-pickup"), {
        ...baseOrder,
        orderCode: "BK-1003",
        address: "Tai quay",
        deliveryMethod: "pickup",
        shippingFee: 0,
        totalAmount: 99000,
        status: "confirmed",
      });

      await setDoc(doc(db, "orders", "ord-locked-shipper"), {
        ...baseOrder,
        orderCode: "BK-1005",
        address: "789 Vo Van Tan, Q3",
        status: "preparing",
        shipperId: "shipper-locked",
        shipperName: "Shipper Khoa",
      });

      await setDoc(doc(db, "orders", "ord-revoked-shipper"), {
        ...baseOrder,
        orderCode: "BK-1010",
        address: "112 Pasteur, Q1",
        status: "delivering",
        shipperId: "cust-1", // simulates shipper whose role was revoked back to customer
        shipperName: "Cu Shipper",
      });
    });

    // -------------------------------------------------------------------------
    // Phase C: Customer Checkout, Counters, Profile & PII Isolation
    // -------------------------------------------------------------------------
    await assertSucceeds(
      setDoc(doc(custDb, "orders", "ord-cust-valid"), {
        orderCode: "BK-2001",
        userId: "cust-1",
        recipientName: "Khach Hang 1",
        phone: "0900000002",
        address: "123 Le Loi, Q1",
        note: "",
        deliveryMethod: "delivery",
        paymentMethod: "COD",
        paymentNote: "Thanh toan khi nhan hang",
        items: [{ productId: "prod-1", name: "Whopper Bo", unitPrice: 99000, quantity: 1 }],
        subtotal: 99000,
        shippingFee: 20000,
        discountAmount: 20000,
        promoCode: "KING20",
        totalAmount: 99000,
        status: "pending",
        createdAt: "2026-01-02T00:00:00.000Z",
        updatedAt: "2026-01-02T00:00:00.000Z",
      })
    );
    await assertSucceeds(updateDoc(doc(custDb, "products", "prod-1"), { soldCount: 11 }));
    await assertSucceeds(updateDoc(doc(custDb, "promotions", "promo-1"), { usedCount: 6 }));

    await assertFails(
      setDoc(doc(custDb, "orders", "ord-cust-bad-total"), {
        orderCode: "BK-BAD1",
        userId: "cust-1",
        recipientName: "Khach Hang 1",
        phone: "0900000002",
        address: "123 Le Loi, Q1",
        deliveryMethod: "delivery",
        paymentMethod: "COD",
        items: [{ productId: "prod-1", name: "Whopper Bo", unitPrice: 99000, quantity: 1 }],
        subtotal: 99000,
        shippingFee: 20000,
        discountAmount: 0,
        promoCode: null,
        totalAmount: 1000,
        status: "pending",
        createdAt: "2026-01-02T00:00:00.000Z",
        updatedAt: "2026-01-02T00:00:00.000Z",
      })
    );
    await assertFails(updateDoc(doc(custDb, "products", "prod-1"), { price: 1 }));
    await assertFails(updateDoc(doc(custDb, "products", "prod-out"), { soldCount: 6 }));
    await assertFails(updateDoc(doc(custDb, "promotions", "promo-1"), { usedCount: 8 }));
    await assertFails(updateDoc(doc(custDb, "users", "cust-1"), { role: "shipper" }));
    await assertFails(updateDoc(doc(custDb, "users", "cust-1"), { isLocked: true }));
    await assertFails(getDoc(doc(cust2Db, "orders", "ord-assigned")));
    await assertFails(getDoc(doc(cust2Db, "addresses", "addr-cust1")));

    // -------------------------------------------------------------------------
    // Phase D: Shipper Isolation, Acceptance Confirmation & COD Confirmation
    // -------------------------------------------------------------------------
    await assertFails(getDoc(doc(shipper1Db, "orders", "ord-unassigned")));
    await assertFails(getDoc(doc(shipper1Db, "orders", "ord-pickup")));
    await assertFails(getDoc(doc(shipper2Db, "orders", "ord-assigned")));
    await assertFails(getDocs(collection(shipper1Db, "orders")));
    await assertFails(
      getDocs(query(collection(lockedShipperDb, "orders"), where("shipperId", "==", "shipper-locked")))
    );

    const assignedSnap = await assertSucceeds(
      getDocs(query(collection(shipper1Db, "orders"), where("shipperId", "==", "shipper-1")))
    );
    assert(assignedSnap.size >= 3);

    // Location privacy
    await assertFails(getDoc(doc(custDb, "shipperLocations", "shipper-1")));
    await assertSucceeds(
      setDoc(doc(shipper1Db, "shipperLocations", "shipper-1"), {
        lat: 10.7769,
        lng: 106.7009,
        updatedAt: "2026-01-02T00:00:00.000Z",
      })
    );

    // Separate acceptance requirement: cannot start delivering before acceptedAt is set
    await assertFails(
      updateDoc(doc(shipper1Db, "orders", "ord-assigned"), {
        status: "delivering",
        pickedUpAt: "2026-01-02T01:00:00.000Z",
        updatedAt: "2026-01-02T01:00:00.000Z",
      })
    );

    // Shipper confirms acceptance
    await assertSucceeds(
      updateDoc(doc(shipper1Db, "orders", "ord-assigned"), {
        acceptedAt: "2026-01-02T00:55:00.000Z",
        updatedAt: "2026-01-02T00:55:00.000Z",
      })
    );

    // Immutability check
    await assertFails(
      updateDoc(doc(shipper1Db, "orders", "ord-assigned"), {
        status: "delivering",
        pickedUpAt: "2026-01-02T01:00:00.000Z",
        updatedAt: "2026-01-02T01:00:00.000Z",
        totalAmount: 1,
      })
    );

    // After acceptance, shipper starts delivering
    await assertSucceeds(
      updateDoc(doc(shipper1Db, "orders", "ord-assigned"), {
        status: "delivering",
        pickedUpAt: "2026-01-02T01:00:00.000Z",
        updatedAt: "2026-01-02T01:00:00.000Z",
      })
    );

    // Explicit COD confirmation requirement: cannot complete COD without confirmation or mismatched amount
    await assertFails(
      updateDoc(doc(shipper1Db, "orders", "ord-assigned"), {
        status: "completed",
        deliveredAt: "2026-01-02T01:15:00.000Z",
        updatedAt: "2026-01-02T01:15:00.000Z",
      })
    );
    await assertFails(
      updateDoc(doc(shipper1Db, "orders", "ord-assigned"), {
        status: "completed",
        deliveredAt: "2026-01-02T01:15:00.000Z",
        updatedAt: "2026-01-02T01:15:00.000Z",
        codCollectedConfirmed: true,
        codCollectedAmount: 50000, // wrong COD amount
        codCollectedAt: "2026-01-02T01:15:00.000Z",
      })
    );

    // Complete COD with explicit confirmation & exact amount
    await assertSucceeds(
      updateDoc(doc(shipper1Db, "orders", "ord-assigned"), {
        status: "completed",
        deliveredAt: "2026-01-02T01:15:00.000Z",
        updatedAt: "2026-01-02T01:15:00.000Z",
        codCollectedConfirmed: true,
        codCollectedAmount: 119000,
        codCollectedAt: "2026-01-02T01:15:00.000Z",
        codCollectionNote: "Da thu du tien mat",
      })
    );

    // Complete prepaid MOMO order without COD confirmation fields
    await assertSucceeds(
      updateDoc(doc(shipper1Db, "orders", "ord-prepaid"), {
        status: "completed",
        deliveredAt: "2026-01-02T01:16:00.000Z",
        updatedAt: "2026-01-02T01:16:00.000Z",
      })
    );

    // Completed order cannot be reopened by shipper
    await assertFails(
      updateDoc(doc(shipper1Db, "orders", "ord-assigned"), {
        status: "delivering",
        pickedUpAt: "2026-01-02T01:20:00.000Z",
        updatedAt: "2026-01-02T01:20:00.000Z",
      })
    );

    // -------------------------------------------------------------------------
    // Phase E: Delivery Failure Reporting & pending_review Gate
    // -------------------------------------------------------------------------
    await assertFails(
      updateDoc(doc(shipper1Db, "orders", "ord-issue"), {
        status: "cancelled",
        cancelReason: "Tu y huy",
        updatedAt: "2026-01-02T01:25:00.000Z",
      })
    );

    // Admin CANNOT resolve a delivery issue before pending_review exists
    await assertFails(
      updateDoc(doc(adminDb, "orders", "ord-unassigned"), {
        deliveryIssueStatus: "resolved_resumed",
        deliveryIssueReviewedAt: "2026-01-02T01:26:00.000Z",
        deliveryIssueReviewedBy: "admin-1",
        updatedAt: "2026-01-02T01:26:00.000Z",
      })
    );

    // Shipper reports delivery failure -> pending_review
    await assertSucceeds(
      updateDoc(doc(shipper1Db, "orders", "ord-issue"), {
        deliveryIssueStatus: "pending_review",
        deliveryIssueReason: "Khong lien lac duoc voi khach hang",
        deliveryIssueNote: "Goi 3 lan khong nghe may",
        deliveryIssueReportedAt: "2026-01-02T01:30:00.000Z",
        deliveryIssueReportedBy: "shipper-1",
        updatedAt: "2026-01-02T01:30:00.000Z",
      })
    );

    // While pending_review, shipper cannot complete order
    await assertFails(
      updateDoc(doc(shipper1Db, "orders", "ord-issue"), {
        status: "completed",
        deliveredAt: "2026-01-02T01:35:00.000Z",
        updatedAt: "2026-01-02T01:35:00.000Z",
        codCollectedConfirmed: true,
        codCollectedAmount: 119000,
        codCollectedAt: "2026-01-02T01:35:00.000Z",
      })
    );

    // Admin resolves pending_review by reassigning to shipper-2 (clears acceptedAt & pickedUpAt)
    await assertSucceeds(
      updateDoc(doc(adminDb, "orders", "ord-issue"), {
        shipperId: "shipper-2",
        shipperName: "Shipper Hai",
        shipperPhone: "0900000005",
        assignedAt: "2026-01-02T01:40:00.000Z",
        acceptedAt: null,
        pickedUpAt: null,
        status: "confirmed",
        deliveryIssueStatus: "resolved_reassigned",
        deliveryIssueReviewedAt: "2026-01-02T01:40:00.000Z",
        deliveryIssueReviewedBy: "admin-1",
        deliveryIssueAdminNote: "Dieu phoi lai cho tai xe khu vuc Q1",
        updatedAt: "2026-01-02T01:40:00.000Z",
      })
    );

    // -------------------------------------------------------------------------
    // Phase F: Admin Dispatch Guards & Locked/Revoked Shipper Recovery
    // -------------------------------------------------------------------------
    // Cannot assign pickup, pending, completed, or cancelled orders
    await assertFails(
      updateDoc(doc(adminDb, "orders", "ord-pickup"), {
        shipperId: "shipper-1",
        updatedAt: "2026-01-02T02:00:00.000Z",
      })
    );
    await assertFails(
      updateDoc(doc(adminDb, "orders", "ord-pending"), {
        shipperId: "shipper-1",
        assignedAt: "2026-01-02T02:00:00.000Z",
        updatedAt: "2026-01-02T02:00:00.000Z",
      })
    );
    await assertFails(
      updateDoc(doc(adminDb, "orders", "ord-completed"), {
        shipperId: "shipper-2",
        updatedAt: "2026-01-02T02:00:00.000Z",
      })
    );
    await assertFails(
      updateDoc(doc(adminDb, "orders", "ord-cancelled"), {
        shipperId: "shipper-1",
        updatedAt: "2026-01-02T02:00:00.000Z",
      })
    );

    // Admin can confirm pending order first, then assign active shipper
    await assertSucceeds(
      updateDoc(doc(adminDb, "orders", "ord-pending"), {
        status: "confirmed",
        updatedAt: "2026-01-02T02:01:00.000Z",
      })
    );
    await assertSucceeds(
      updateDoc(doc(adminDb, "orders", "ord-pending"), {
        shipperId: "shipper-1",
        shipperName: "Shipper Mot",
        shipperPhone: "0900000003",
        assignedAt: "2026-01-02T02:02:00.000Z",
        acceptedAt: null,
        updatedAt: "2026-01-02T02:02:00.000Z",
      })
    );

    // Admin CAN cancel or unassign orders whose assigned shipper was locked or had role revoked
    await assertSucceeds(
      updateDoc(doc(adminDb, "orders", "ord-locked-shipper"), {
        status: "cancelled",
        cancelReason: "Tai xe bi khoa tai khoan",
        updatedAt: "2026-01-02T02:05:00.000Z",
      })
    );
    await assertSucceeds(
      updateDoc(doc(adminDb, "orders", "ord-revoked-shipper"), {
        shipperId: null,
        shipperName: null,
        shipperPhone: null,
        assignedAt: null,
        acceptedAt: null,
        pickedUpAt: null,
        status: "confirmed",
        updatedAt: "2026-01-02T02:06:00.000Z",
      })
    );

    // Cannot assign to locked shipper or non-shipper user
    await assertFails(
      updateDoc(doc(adminDb, "orders", "ord-unassigned"), {
        shipperId: "shipper-locked",
        updatedAt: "2026-01-02T02:10:00.000Z",
      })
    );
    await assertFails(
      updateDoc(doc(adminDb, "orders", "ord-unassigned"), {
        shipperId: "cust-1",
        updatedAt: "2026-01-02T02:10:00.000Z",
      })
    );

    // Valid assignment to active shipper
    await assertSucceeds(
      updateDoc(doc(adminDb, "orders", "ord-unassigned"), {
        shipperId: "shipper-1",
        shipperName: "Shipper Mot",
        shipperPhone: "0900000003",
        assignedAt: "2026-01-02T02:15:00.000Z",
        acceptedAt: null,
        updatedAt: "2026-01-02T02:15:00.000Z",
      })
    );

    console.log("ALL FIRESTORE RULES EMULATOR TESTS PASSED");
  } finally {
    await testEnv.cleanup();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
