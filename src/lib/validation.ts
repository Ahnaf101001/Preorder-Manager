import type { PreorderInput, PreorderWhen } from "@/types";

/** Shared by the API (authoritative) and the form (real-time feedback). */

export const NAME_MAX = 120;
export const PRODUCTS_MAX = 10_000;
export const PREORDER_WHEN_OPTIONS: { value: PreorderWhen; label: string; hint: string }[] = [
  {
    value: "regardless-of-stock",
    label: "Regardless of stock",
    hint: "Customers can preorder at any time during the window.",
  },
  {
    value: "out-of-stock",
    label: "Only when out of stock",
    hint: "The preorder button appears only once inventory runs out.",
  },
];

export type FieldErrors = Partial<Record<keyof PreorderInput, string>>;

export type ValidationResult =
  | { ok: true; data: PreorderInput }
  | { ok: false; errors: FieldErrors };

function toIso(value: unknown): string | null | undefined {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "string" && typeof value !== "number") return undefined;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

export function validatePreorderInput(raw: unknown): ValidationResult {
  const errors: FieldErrors = {};
  const body = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;

  const name = typeof body.name === "string" ? body.name.trim().replace(/\s+/g, " ") : "";
  if (!name) errors.name = "Name is required.";
  else if (name.length < 2) errors.name = "Name must be at least 2 characters.";
  else if (name.length > NAME_MAX) errors.name = `Name must be ${NAME_MAX} characters or fewer.`;

  let products = 1;
  if (body.products !== undefined && body.products !== null && body.products !== "") {
    const n = Number(body.products);
    if (!Number.isInteger(n)) errors.products = "Products must be a whole number.";
    else if (n < 1) errors.products = "At least 1 product is required.";
    else if (n > PRODUCTS_MAX) errors.products = `No more than ${PRODUCTS_MAX.toLocaleString("en-US")} products.`;
    else products = n;
  }

  let preorderWhen: PreorderWhen = "regardless-of-stock";
  if (body.preorder_when !== undefined && body.preorder_when !== null) {
    if (PREORDER_WHEN_OPTIONS.some((o) => o.value === body.preorder_when)) {
      preorderWhen = body.preorder_when as PreorderWhen;
    } else {
      errors.preorder_when = "Choose a valid preorder condition.";
    }
  }

  const startsAt = toIso(body.starts_at);
  if (startsAt === null) errors.starts_at = "Start date is required.";
  else if (startsAt === undefined) errors.starts_at = "Start date is not a valid date.";

  const endsAt = toIso(body.ends_at);
  if (endsAt === undefined) errors.ends_at = "End date is not a valid date.";
  else if (endsAt && startsAt && endsAt <= startsAt) errors.ends_at = "End date must be after the start date.";

  let status = true;
  if (body.status !== undefined && body.status !== null) {
    if (typeof body.status === "boolean") status = body.status;
    else if (body.status === 0 || body.status === 1) status = body.status === 1;
    else errors.status = "Status must be true or false.";
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };

  return {
    ok: true,
    data: {
      name,
      products,
      preorder_when: preorderWhen,
      starts_at: startsAt as string,
      ends_at: endsAt ?? null,
      status,
    },
  };
}
