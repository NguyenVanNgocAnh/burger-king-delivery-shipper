export type UserRole = "customer" | "admin" | "shipper";

export interface UserProfile {
  uid: string;
  fullName: string;
  email: string;
  phone: string;
  role: UserRole;
  isLocked: boolean;
  createdAt: string;
  vehicleType?: string;
  vehiclePlate?: string;
  isOnline?: boolean;
  lastActiveAt?: string;
}

export type DeliveryMethod = "delivery" | "pickup";
export type PaymentMethod = "COD" | "BANK" | "MOMO" | "VNPAY";
export type OrderStatus =
  | "pending"
  | "confirmed"
  | "preparing"
  | "delivering"
  | "completed"
  | "cancelled";

export interface OrderItem {
  productId: string;
  code: string;
  name: string;
  image: string;
  unitPrice: number;
  quantity: number;
  selectedSide?: string;
  note?: string;
  categoryId: string;
}

export type DeliveryIssueStatus =
  | "pending_review"
  | "resolved_reassigned"
  | "resolved_resumed"
  | "resolved_cancelled";

export interface Order {
  id: string;
  orderCode: string;
  userId: string;
  recipientName: string;
  phone: string;
  address: string;
  note: string;
  deliveryMethod: DeliveryMethod;
  paymentMethod: PaymentMethod;
  paymentNote?: string;
  items: OrderItem[];
  subtotal: number;
  shippingFee: number;
  discountAmount: number;
  promoCode?: string | null;
  totalAmount: number;
  status: OrderStatus;
  cancelReason?: string;
  createdAt: string;
  updatedAt: string;
  shipperId?: string | null;
  shipperName?: string | null;
  shipperPhone?: string | null;
  assignedAt?: string | null;
  acceptedAt?: string | null;
  pickedUpAt?: string | null;
  deliveredAt?: string | null;
  codCollectedConfirmed?: boolean | null;
  codCollectedAmount?: number | null;
  codCollectedAt?: string | null;
  codCollectionNote?: string | null;
  deliveryIssueStatus?: DeliveryIssueStatus | null;
  deliveryIssueReason?: string | null;
  deliveryIssueNote?: string | null;
  deliveryIssueReportedAt?: string | null;
  deliveryIssueReportedBy?: string | null;
  deliveryIssueReviewedAt?: string | null;
  deliveryIssueReviewedBy?: string | null;
  deliveryIssueAdminNote?: string | null;
}
