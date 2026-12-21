/* Types for the catalog, customer orders and store settings. Money is always
 * an integer number of the currency's minor units (cents for USD). */

export const ORDER_STATUSES = ["pending", "confirmed", "processing", "fulfilled", "cancelled"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const PAYMENT_STATUSES = ["unpaid", "deposit_paid", "paid", "refunded"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export type OrderSource = "admin" | "portal";

export interface StoreSettings {
  storeName: string;
  currency: string; // ISO 4217 code
  depositPercent: number; // 0–100, default deposit when a product has none
  orderPrefix: string; // 2–6 chars, e.g. "PO"
  supportEmail: string;
}

export interface Product {
  id: number;
  sku: string;
  name: string;
  description: string;
  price_cents: number;
  deposit_cents: number | null; // null → store default percentage
  effective_deposit_cents: number; // per unit, resolved
  release_date: string | null;
  max_quantity: number | null; // null → unlimited
  reserved: number; // units in non-cancelled orders
  remaining: number | null;
  order_count: number;
  status: number; // 1 = active, 0 = archived
  campaign_id: number | null;
  campaign_name: string | null;
  campaign_state: "live" | "scheduled" | "ended" | "inactive" | null;
  orderable: boolean;
  created_at: string;
  updated_at: string;
}

export interface Order {
  id: number;
  reference: string;
  customer_name: string;
  email: string;
  phone: string;
  shipping_address: string;
  customer_note: string;
  product_id: number | null;
  item_name: string;
  sku: string;
  unit_price_cents: number;
  quantity: number;
  total_cents: number;
  deposit_cents: number;
  balance_cents: number;
  currency: string;
  status: OrderStatus;
  payment_status: PaymentStatus;
  source: OrderSource;
  estimated_ship_date: string | null;
  created_at: string;
  updated_at: string;
}

export interface OrderEvent {
  id: number;
  order_id: number;
  type: "created" | "status" | "payment" | "note" | "updated";
  message: string;
  created_at: string;
}

export interface OrderDetail extends Order {
  events: OrderEvent[];
}

export interface OrdersResponse {
  data: Order[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  counts: Record<OrderStatus | "all", number>;
}

/** What the public tracking page may see — no internal notes or other customers. */
export interface PublicOrder {
  reference: string;
  customer_name: string;
  item_name: string;
  quantity: number;
  total_cents: number;
  deposit_cents: number;
  balance_cents: number;
  currency: string;
  status: OrderStatus;
  payment_status: PaymentStatus;
  estimated_ship_date: string | null;
  created_at: string;
  events: { type: OrderEvent["type"]; message: string; created_at: string }[];
}

export interface PublicProduct {
  id: number;
  sku: string;
  name: string;
  description: string;
  price_cents: number;
  deposit_cents: number;
  release_date: string | null;
  remaining: number | null;
  /** Fewer than ~20% of a capped run left (and not sold out). */
  low_stock: boolean;
  orderable: boolean;
  availability: "available" | "sold_out" | "coming_soon" | "closed";
  campaign_name: string | null;
}
