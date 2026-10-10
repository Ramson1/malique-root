// ─── User Roles ──────────────────────────────────────────
export const USER_ROLES = ["super_admin", "branch_manager", "staff", "rider"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const USER_STATUSES = ["active", "inactive", "suspended"] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

// ─── Product ─────────────────────────────────────────────
export const PRODUCT_CATEGORIES = ["refill", "new_cylinder", "accessory"] as const;
export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];

export const CYLINDER_SIZES = [3, 5, 6, 12.5, 25, 50] as const;
export type CylinderSize = (typeof CYLINDER_SIZES)[number];

export const CYLINDER_SIZE_LABELS: Record<number, string> = {
  3: "3 kg",
  5: "5 kg",
  6: "6 kg",
  12.5: "12.5 kg",
  25: "25 kg",
  50: "50 kg",
};

// ─── Orders ──────────────────────────────────────────────
export const ORDER_TYPES = ["online", "phone"] as const;
export type OrderType = (typeof ORDER_TYPES)[number];

export const ORDER_STATUSES = [
  "pending",
  "confirmed",
  "preparing",
  "out_for_delivery",
  "delivered",
  "cancelled",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: "Pending",
  confirmed: "Confirmed",
  preparing: "Preparing",
  out_for_delivery: "Out for Delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export const ORDER_STATUS_COLORS: Record<OrderStatus, string> = {
  pending: "bg-yellow-100 text-yellow-800",
  confirmed: "bg-blue-100 text-blue-800",
  preparing: "bg-purple-100 text-purple-800",
  out_for_delivery: "bg-indigo-100 text-indigo-800",
  delivered: "bg-green-100 text-green-800",
  cancelled: "bg-red-100 text-red-800",
};

// ─── Payments ────────────────────────────────────────────
export const PAYMENT_STATUSES = ["pending", "paid", "partial", "refunded"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const PAYMENT_METHODS = ["online", "cash", "transfer", "pos"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  online: "Online Payment",
  cash: "Cash",
  transfer: "Bank Transfer",
  pos: "POS",
};

// ─── Delivery ────────────────────────────────────────────
export const DELIVERY_STATUSES = [
  "assigned",
  "picked_up",
  "in_transit",
  "delivered",
  "failed",
  "returned",
] as const;
export type DeliveryStatus = (typeof DELIVERY_STATUSES)[number];

export const DELIVERY_STATUS_LABELS: Record<DeliveryStatus, string> = {
  assigned: "Assigned",
  picked_up: "Picked Up",
  in_transit: "In Transit",
  delivered: "Delivered",
  failed: "Failed",
  returned: "Returned",
};

// ─── Attendance ──────────────────────────────────────────
export const SHIFT_TYPES = ["morning", "afternoon", "night", "full_day"] as const;
export type ShiftType = (typeof SHIFT_TYPES)[number];

export const ATTENDANCE_STATUSES = ["present", "late", "absent", "half_day"] as const;
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];

// ─── Leave ───────────────────────────────────────────────
export const LEAVE_TYPES = ["annual", "sick", "emergency", "maternity", "unpaid"] as const;
export type LeaveType = (typeof LEAVE_TYPES)[number];

export const LEAVE_STATUSES = ["pending", "approved", "rejected"] as const;
export type LeaveStatus = (typeof LEAVE_STATUSES)[number];

// ─── Branch ──────────────────────────────────────────────
export const BRANCH_STATUSES = ["active", "inactive", "maintenance"] as const;
export type BranchStatus = (typeof BRANCH_STATUSES)[number];

// ─── Notification ────────────────────────────────────────
export const NOTIFICATION_TYPES = [
  "order",
  "attendance",
  "payment",
  "system",
  "delivery",
  "inventory",
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

// ─── Shared Interfaces ──────────────────────────────────
export interface BranchSummary {
  id: string;
  name: string;
  address: string;
  phone: string | null;
  email: string | null;
  latitude: number | null;
  longitude: number | null;
  status: BranchStatus;
  operatingHours: Record<string, string>;
}

export interface ProductSummary {
  id: string;
  name: string;
  category: ProductCategory;
  sizes: number[];
  basePrice: number;
  description: string | null;
  imageUrl: string | null;
  isActive: boolean;
}

export interface OrderSummary {
  id: string;
  orderNumber: string;
  customerName: string;
  branchName: string;
  orderType: OrderType;
  status: OrderStatus;
  totalAmount: number;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod | null;
  createdAt: string;
}

export interface CartItem {
  productId: string;
  productName: string;
  sizeKg: number;
  quantity: number;
  unitPrice: number;
  isRefill: boolean;
}
