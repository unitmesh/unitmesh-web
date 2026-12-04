// ============================================================================
// Pure String Decimal Formatting & UI Helpers
// NEVER parse monetary strings into IEEE-754 floating-point numbers.
// ============================================================================

/**
 * Formats a plain decimal string (e.g. "12500.500000000000000000") using pure
 * string operations to preserve exact fixed-point precision.
 */
export function formatDecimalString(
  raw: string | null | undefined,
  decimalPlaces = 2,
  options?: { trimTrailingZeros?: boolean; minDecimals?: number }
): string {
  if (raw === null || raw === undefined || raw.trim() === "") {
    return decimalPlaces > 0 ? `0.${"0".repeat(decimalPlaces)}` : "0";
  }

  const trimmed = raw.trim();
  const isNegative = trimmed.startsWith("-");
  const unsigned = isNegative || trimmed.startsWith("+") ? trimmed.slice(1) : trimmed;

  if (!/^\d+(\.\d+)?$/.test(unsigned)) {
    return raw;
  }

  const [intPartRaw, fracPartRaw = ""] = unsigned.split(".");
  const intNormalized = intPartRaw.replace(/^0+(?=\d)/, "");
  const intGrouped = intNormalized.replace(/\B(?=(\d{3})+(?!\d))/g, ",");

  const maxDec = Math.max(0, Math.min(18, decimalPlaces));
  const minDec = options?.minDecimals ?? (options?.trimTrailingZeros ? 0 : Math.min(2, maxDec));

  if (maxDec === 0) {
    return `${isNegative ? "-" : ""}${intGrouped}`;
  }

  let frac = fracPartRaw.slice(0, maxDec);
  if (options?.trimTrailingZeros) {
    frac = frac.replace(/0+$/, "");
    if (frac.length < minDec) {
      frac = frac.padEnd(minDec, "0");
    }
  } else {
    // Strip trailing zeros beyond maxDec, pad up to maxDec (capped at 6 for display readability if all zeros after)
    const effectiveDisplayDec =
      maxDec > 4 ? Math.max(2, frac.replace(/0+$/, "").length) : maxDec;
    frac = frac.slice(0, effectiveDisplayDec).padEnd(effectiveDisplayDec, "0");
  }

  return `${isNegative ? "-" : ""}${intGrouped}${frac.length > 0 ? `.${frac}` : ""}`;
}

export function formatMoney(
  amount: string | null | undefined,
  currencyCode?: string,
  symbol?: string,
  decimalPlaces = 2
): string {
  const formatted = formatDecimalString(amount, decimalPlaces);
  if (symbol && symbol.length <= 2) {
    return `${symbol}${formatted}${currencyCode ? ` ${currencyCode}` : ""}`;
  }
  return `${formatted}${currencyCode ? ` ${currencyCode}` : ""}`;
}

/**
 * Pure string addition for aggregating balances of the same currency on the
 * dashboard without using IEEE-754 floating-point math.
 */
export function sumDecimalStrings(values: Array<string | null | undefined>, scale = 18): string {
  const factor = 10n ** BigInt(scale);
  let total = 0n;

  for (const val of values) {
    if (!val) continue;
    const trimmed = val.trim();
    const neg = trimmed.startsWith("-");
    const unsigned = neg || trimmed.startsWith("+") ? trimmed.slice(1) : trimmed;
    if (!/^\d+(\.\d+)?$/.test(unsigned)) continue;
    const [intPart, fracPart = ""] = unsigned.split(".");
    const paddedFrac = fracPart.slice(0, scale).padEnd(scale, "0");
    const minor = BigInt(intPart) * factor + BigInt(paddedFrac || "0");
    total += neg ? -minor : minor;
  }

  const isNeg = total < 0n;
  const absTotal = isNeg ? -total : total;
  const intVal = absTotal / factor;
  const fracVal = (absTotal % factor).toString().padStart(scale, "0").replace(/0+$/, "");

  return `${isNeg ? "-" : ""}${intVal.toString()}${fracVal ? `.${fracVal}` : ".00"}`;
}

export function isZeroDecimal(raw: string | null | undefined): boolean {
  if (!raw) return true;
  const cleaned = raw.trim().replace(/^[+-]/, "");
  return /^0+(\.0+)?$/.test(cleaned);
}

export function formatUtcTimestamp(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
    timeZone: "UTC",
  }).format(date) + " UTC";
}

export function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    timeZone: "UTC",
  }).format(date);
}

export function isValidDecimalInput(value: string, maxDecimalPlaces = 18): boolean {
  const trimmed = value.trim();
  if (!/^\d+(\.\d+)?$/.test(trimmed)) return false;
  const parts = trimmed.split(".");
  if (parts.length === 2 && parts[1].length > maxDecimalPlaces) return false;
  return !isZeroDecimal(trimmed);
}
