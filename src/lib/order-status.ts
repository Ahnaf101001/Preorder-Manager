import type { OrderStatus, PaymentStatus } from "@/types/commerce";

export const STATUS_LABEL: Record<OrderStatus, string> = {
  pending: "Pending",
  confirmed: "Confirmed",
  processing: "Processing",
  fulfilled: "Fulfilled",
  cancelled: "Cancelled",
};

export const STATUS_DESCRIPTION: Record<OrderStatus, string> = {
  pending: "Reservation received — awaiting confirmation.",
  confirmed: "Reservation confirmed — your unit is secured.",
  processing: "Being prepared for shipment.",
  fulfilled: "Shipped / handed over to the customer.",
  cancelled: "This preorder was cancelled.",
};

/** The allowed workflow. The server rejects anything else with 409. */
export const TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["processing", "pending", "cancelled"],
  processing: ["fulfilled", "confirmed", "cancelled"],
  fulfilled: [],
  cancelled: ["pending"],
};

export const TRANSITION_VERB: Partial<Record<OrderStatus, string>> = {
  confirmed: "Confirm",
  processing: "Start processing",
  fulfilled: "Mark fulfilled",
  cancelled: "Cancel order",
  pending: "Move to pending",
};

export const PAYMENT_LABEL: Record<PaymentStatus, string> = {
  unpaid: "Unpaid",
  deposit_paid: "Deposit paid",
  paid: "Paid in full",
  refunded: "Refunded",
};

/** Customer-facing progress steps for the tracking timeline. */
export const PROGRESS_STEPS: OrderStatus[] = ["pending", "confirmed", "processing", "fulfilled"];

/** Amount actually collected for a given payment state. */
export function collectedFor(payment: PaymentStatus, total: number, deposit: number): number {
  if (payment === "paid") return total;
  if (payment === "deposit_paid") return deposit;
  return 0;
}
