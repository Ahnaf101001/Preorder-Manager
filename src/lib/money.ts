/* Currency helpers. Amounts are integers in the currency's minor unit. */

export const CURRENCIES: { code: string; label: string }[] = [
  { code: "USD", label: "US Dollar" },
  { code: "EUR", label: "Euro" },
  { code: "GBP", label: "British Pound" },
  { code: "CAD", label: "Canadian Dollar" },
  { code: "AUD", label: "Australian Dollar" },
  { code: "SGD", label: "Singapore Dollar" },
  { code: "AED", label: "UAE Dirham" },
  { code: "INR", label: "Indian Rupee" },
  { code: "BDT", label: "Bangladeshi Taka" },
  { code: "JPY", label: "Japanese Yen" },
];

export const CURRENCY_CODES = CURRENCIES.map((c) => c.code);

const digitsCache = new Map<string, number>();

/** Number of minor-unit digits (2 for USD, 0 for JPY). */
export function minorDigits(currency: string): number {
  const cached = digitsCache.get(currency);
  if (cached !== undefined) return cached;
  let digits = 2;
  try {
    digits = new Intl.NumberFormat("en-US", { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2;
  } catch {
    digits = 2;
  }
  digitsCache.set(currency, digits);
  return digits;
}

export function formatMoney(minor: number, currency: string, opts: { compact?: boolean } = {}): string {
  const value = minor / 10 ** minorDigits(currency);
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      ...(opts.compact ? { notation: "compact", maximumFractionDigits: 1 } : {}),
    }).format(value);
  } catch {
    return `${currency} ${value.toFixed(2)}`;
  }
}

export function currencySymbol(currency: string): string {
  try {
    return (
      new Intl.NumberFormat("en-US", { style: "currency", currency, currencyDisplay: "narrowSymbol" })
        .formatToParts(0)
        .find((p) => p.type === "currency")?.value ?? currency
    );
  } catch {
    return currency;
  }
}

/** "129.99" → 12999 (USD). Returns null for anything that isn't a valid,
 *  non-negative amount with at most the currency's minor digits. */
export function parseMoney(input: string | number, currency: string): number | null {
  const digits = minorDigits(currency);
  const s = String(input).trim().replace(/,/g, "");
  if (s === "") return null;
  const re = digits === 0 ? /^\d{1,9}$/ : new RegExp(`^\\d{1,9}(\\.\\d{1,${digits}})?$`);
  if (!re.test(s)) return null;
  const [whole, frac = ""] = s.split(".");
  return Number(whole) * 10 ** digits + Number(frac.padEnd(digits, "0") || 0);
}

/** 12999 → "129.99" for form inputs. */
export function toMoneyInput(minor: number | null | undefined, currency: string): string {
  if (minor === null || minor === undefined) return "";
  const digits = minorDigits(currency);
  return (minor / 10 ** digits).toFixed(digits);
}
