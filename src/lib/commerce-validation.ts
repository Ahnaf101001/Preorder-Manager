/* Validation shared by the API (authoritative) and the forms (live feedback). */
import { CURRENCY_CODES, parseMoney } from "@/lib/money";
import type { PaymentStatus, StoreSettings } from "@/types/commerce";
import { PAYMENT_STATUSES } from "@/types/commerce";

type Errors<K extends string> = Partial<Record<K, string>>;
export type Result<T, K extends string> = { ok: true; data: T } | { ok: false; errors: Errors<K> };

const str = (v: unknown) => (typeof v === "string" ? v.trim() : typeof v === "number" ? String(v) : "");
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const normalizePhoneDigits = (phone: string) => phone.replace(/\D/g, "");

function validateContact(body: Record<string, unknown>, errors: Errors<string>, opts: { addressRequired: boolean }) {
  const customer_name = str(body.customer_name).replace(/\s+/g, " ");
  if (customer_name.length < 2) errors.customer_name = "Enter the customer's full name.";
  else if (customer_name.length > 80) errors.customer_name = "Name must be 80 characters or fewer.";

  const email = str(body.email).toLowerCase();
  if (!email) errors.email = "Email is required.";
  else if (!EMAIL_RE.test(email) || email.length > 120) errors.email = "Enter a valid email address.";

  const phone = str(body.phone);
  const digits = normalizePhoneDigits(phone);
  if (phone && (!/^[+()\d\s.-]+$/.test(phone) || digits.length < 7 || digits.length > 15)) {
    errors.phone = "Enter a valid phone number (7–15 digits).";
  }

  const shipping_address = str(body.shipping_address);
  if (opts.addressRequired && shipping_address.length < 8) errors.shipping_address = "Enter a full shipping address.";
  else if (shipping_address.length > 300) errors.shipping_address = "Address must be 300 characters or fewer.";

  const customer_note = str(body.customer_note);
  if (customer_note.length > 500) errors.customer_note = "Notes must be 500 characters or fewer.";

  return { customer_name, email, phone, shipping_address, customer_note };
}

/* ------------------------------------------------------------------ Orders */

export interface OrderInput {
  customer_name: string;
  email: string;
  phone: string;
  shipping_address: string;
  customer_note: string;
  quantity: number;
  product_id: number | null;
  custom: { item_name: string; unit_price_cents: number; deposit_cents: number | null } | null;
  payment_status: PaymentStatus;
}
export type OrderField =
  | "customer_name" | "email" | "phone" | "shipping_address" | "customer_note"
  | "quantity" | "product_id" | "item_name" | "unit_price" | "deposit" | "payment_status";

export function validateOrderInput(
  raw: unknown,
  opts: { currency: string; portal: boolean },
): Result<OrderInput, OrderField> {
  const body = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const errors: Errors<OrderField> = {};
  const contact = validateContact(body, errors, { addressRequired: opts.portal });

  const maxQty = opts.portal ? 20 : 999;
  const quantity = Number(body.quantity);
  if (!Number.isInteger(quantity) || quantity < 1) errors.quantity = "Quantity must be at least 1.";
  else if (quantity > maxQty) errors.quantity = `Quantity can't exceed ${maxQty}.`;

  let product_id: number | null = null;
  let custom: OrderInput["custom"] = null;
  const wantsCustom = !opts.portal && (body.product_id === "custom" || body.product_id === null || body.product_id === "");

  if (wantsCustom) {
    const item_name = str(body.item_name).replace(/\s+/g, " ");
    if (item_name.length < 2) errors.item_name = "Describe the custom item.";
    else if (item_name.length > 120) errors.item_name = "Item name must be 120 characters or fewer.";
    const unit = parseMoney(str(body.unit_price), opts.currency);
    if (unit === null) errors.unit_price = "Enter a valid unit price.";
    const depRaw = str(body.deposit);
    const dep = depRaw === "" ? null : parseMoney(depRaw, opts.currency);
    if (depRaw !== "" && dep === null) errors.deposit = "Enter a valid deposit amount.";
    else if (dep !== null && unit !== null && dep > unit) errors.deposit = "Deposit can't exceed the unit price.";
    if (unit !== null) custom = { item_name, unit_price_cents: unit, deposit_cents: dep };
  } else {
    const id = Number(body.product_id);
    if (!Number.isInteger(id) || id < 1) errors.product_id = "Choose a product.";
    else product_id = id;
  }

  let payment_status: PaymentStatus = "unpaid";
  if (!opts.portal && body.payment_status !== undefined && body.payment_status !== "") {
    if ((PAYMENT_STATUSES as readonly unknown[]).includes(body.payment_status)) payment_status = body.payment_status as PaymentStatus;
    else errors.payment_status = "Invalid payment status.";
  }

  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, data: { ...contact, quantity, product_id, custom, payment_status } };
}

export type ContactField = "customer_name" | "email" | "phone" | "shipping_address" | "customer_note";
export function validateContactUpdate(raw: unknown) {
  const body = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const errors: Errors<ContactField> = {};
  const data = validateContact(body, errors, { addressRequired: false });
  return Object.keys(errors).length ? ({ ok: false, errors } as const) : ({ ok: true, data } as const);
}

/* ---------------------------------------------------------------- Products */

export interface ProductInput {
  sku: string;
  name: string;
  description: string;
  price_cents: number;
  deposit_cents: number | null;
  release_date: string | null;
  max_quantity: number | null;
  status: boolean;
  campaign_id: number | null;
}
export type ProductField = "sku" | "name" | "description" | "price" | "deposit" | "release_date" | "max_quantity" | "campaign_id" | "status";

export function validateProductInput(raw: unknown, currency: string): Result<ProductInput, ProductField> {
  const body = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const errors: Errors<ProductField> = {};

  const name = str(body.name).replace(/\s+/g, " ");
  if (name.length < 2) errors.name = "Product name is required.";
  else if (name.length > 120) errors.name = "Name must be 120 characters or fewer.";

  const sku = str(body.sku).toUpperCase();
  if (!sku) errors.sku = "SKU is required.";
  else if (!/^[A-Z0-9][A-Z0-9._-]{1,39}$/.test(sku)) errors.sku = "2–40 chars: letters, numbers, . _ -";

  const description = str(body.description);
  if (description.length > 600) errors.description = "Description must be 600 characters or fewer.";

  const price = parseMoney(str(body.price), currency);
  if (price === null) errors.price = "Enter a valid price.";

  const depRaw = str(body.deposit);
  const deposit = depRaw === "" ? null : parseMoney(depRaw, currency);
  if (depRaw !== "" && deposit === null) errors.deposit = "Enter a valid deposit or leave empty.";
  else if (deposit !== null && price !== null && deposit > price) errors.deposit = "Deposit can't exceed the price.";

  let release_date: string | null = null;
  const rd = str(body.release_date);
  if (rd) {
    const d = new Date(rd);
    if (Number.isNaN(d.getTime())) errors.release_date = "Enter a valid date.";
    else release_date = d.toISOString();
  }

  let max_quantity: number | null = null;
  const mq = str(body.max_quantity);
  if (mq) {
    const n = Number(mq);
    if (!Number.isInteger(n) || n < 1 || n > 1_000_000) errors.max_quantity = "Enter a whole number ≥ 1, or leave empty.";
    else max_quantity = n;
  }

  let campaign_id: number | null = null;
  const cid = str(body.campaign_id);
  if (cid) {
    const n = Number(cid);
    if (!Number.isInteger(n) || n < 1) errors.campaign_id = "Choose a valid campaign.";
    else campaign_id = n;
  }

  const status = body.status === undefined ? true : body.status === true || body.status === 1 || body.status === "1";

  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    data: { sku, name, description, price_cents: price!, deposit_cents: deposit, release_date, max_quantity, status, campaign_id },
  };
}

/* ---------------------------------------------------------------- Settings */

export type SettingsField = keyof StoreSettings;
export function validateSettingsInput(raw: unknown): Result<StoreSettings, SettingsField> {
  const body = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const errors: Errors<SettingsField> = {};

  const storeName = str(body.storeName).replace(/\s+/g, " ");
  if (storeName.length < 2 || storeName.length > 60) errors.storeName = "Store name must be 2–60 characters.";

  const currency = str(body.currency).toUpperCase();
  if (!CURRENCY_CODES.includes(currency)) errors.currency = "Choose a supported currency.";

  const depositPercent = Number(body.depositPercent);
  if (!Number.isFinite(depositPercent) || depositPercent < 0 || depositPercent > 100 || !Number.isInteger(depositPercent)) {
    errors.depositPercent = "Enter a whole percentage between 0 and 100.";
  }

  const orderPrefix = str(body.orderPrefix).toUpperCase();
  if (!/^[A-Z]{2,6}$/.test(orderPrefix)) errors.orderPrefix = "2–6 letters (A–Z).";

  const supportEmail = str(body.supportEmail).toLowerCase();
  if (supportEmail && !EMAIL_RE.test(supportEmail)) errors.supportEmail = "Enter a valid email or leave empty.";

  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, data: { storeName, currency, depositPercent, orderPrefix, supportEmail } };
}
