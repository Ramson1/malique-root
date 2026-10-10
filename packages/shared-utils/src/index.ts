// ─── Currency Formatting ─────────────────────────────────

const NGN_FORMATTER = new Intl.NumberFormat("en-NG", {
  style: "currency",
  currency: "NGN",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export function formatNaira(amount: number | string | null | undefined): string {
  const num = typeof amount === "string" ? parseFloat(amount) : amount ?? 0;
  return NGN_FORMATTER.format(num);
}

export function formatNairaShort(amount: number | string | null | undefined): string {
  const num = typeof amount === "string" ? parseFloat(amount) : amount ?? 0;
  if (num >= 1_000_000) return `₦${(num / 1_000_000).toFixed(1)}M`;
  if (num >= 1_000) return `₦${(num / 1_000).toFixed(1)}K`;
  return `₦${num.toLocaleString()}`;
}

// ─── Date Formatting ─────────────────────────────────────

export function formatDate(date: string | Date | null | undefined): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleDateString("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function formatDateTime(date: string | Date | null | undefined): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleDateString("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatTime(date: string | Date | null | undefined): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleTimeString("en-NG", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function timeAgo(date: string | Date): string {
  const d = typeof date === "string" ? new Date(date) : date;
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return "just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  return formatDate(date);
}

// ─── Number Formatting ───────────────────────────────────

export function formatNumber(num: number | null | undefined): string {
  if (num == null) return "0";
  return num.toLocaleString("en-NG");
}

export function formatDecimal(num: number | string | null | undefined, decimals = 2): string {
  const n = typeof num === "string" ? parseFloat(num) : num ?? 0;
  return n.toFixed(decimals);
}

// ─── Phone Formatting ────────────────────────────────────

export function formatPhone(phone: string): string {
  const cleaned = phone.replace(/\D/g, "");
  if (cleaned.length === 11 && cleaned.startsWith("0")) {
    return `+234 ${cleaned.slice(1, 4)} ${cleaned.slice(4, 7)} ${cleaned.slice(7)}`;
  }
  if (cleaned.length === 13 && cleaned.startsWith("234")) {
    return `+${cleaned.slice(0, 3)} ${cleaned.slice(3, 6)} ${cleaned.slice(6, 9)} ${cleaned.slice(9)}`;
  }
  return phone;
}

// ─── Validation ──────────────────────────────────────────

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function isValidPhone(phone: string): boolean {
  const cleaned = phone.replace(/\D/g, "");
  return cleaned.length >= 10 && cleaned.length <= 15;
}

export function isValidPassword(password: string): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (password.length < 8) errors.push("At least 8 characters");
  if (!/[A-Z]/.test(password)) errors.push("At least one uppercase letter");
  if (!/[a-z]/.test(password)) errors.push("At least one lowercase letter");
  if (!/[0-9]/.test(password)) errors.push("At least one number");
  return { valid: errors.length === 0, errors };
}

// ─── String Utilities ────────────────────────────────────

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .trim();
}

export function truncate(text: string, length: number): string {
  if (text.length <= length) return text;
  return text.slice(0, length) + "…";
}

export function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1).toLowerCase();
}

export function titleCase(text: string): string {
  return text
    .split(/[\s_]+/)
    .map(capitalize)
    .join(" ");
}

// ─── Order Number ────────────────────────────────────────

export function generateOrderNumber(): string {
  const now = new Date();
  const date = now.toISOString().slice(0, 10).replace(/-/g, "");
  const seq = Math.floor(Math.random() * 999) + 1;
  return `MOQ-${date}-${String(seq).padStart(3, "0")}`;
}

// ─── Distance ────────────────────────────────────────────

export function calculateDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

// ─── Delivery Fee ────────────────────────────────────────

export function calculateDeliveryFee(
  distanceKm: number,
  baseFee = 500,
  perKmFee = 100
): number {
  return baseFee + Math.round(distanceKm * perKmFee);
}

// ─── cn (className merge) ────────────────────────────────

export function cn(...classes: (string | undefined | null | false)[]): string {
  return classes.filter(Boolean).join(" ");
}

// ─── LPG mass-balance ────────────────────────────────────
// Single source of truth for converting between bulk tank litres
// and sold/dispensed kilograms. Liquid propane density is temperature
// dependent; ~0.54 kg/L is the operating constant for this business.
// All mass-balance maths MUST use these helpers so figures reconcile.

export const LPG_KG_PER_LITRE = 0.54;

/** Convert a bulk tank volume in litres to an approximate mass in kg. */
export function litresToKg(litres: number): number {
  return (Number(litres) || 0) * LPG_KG_PER_LITRE;
}

/** Convert a mass in kg back to an approximate volume in litres. */
export function kgToLitres(kg: number): number {
  const d = Number(kg) || 0;
  return d / LPG_KG_PER_LITRE;
}

/**
 * Classify a reconciliation variance (as a fraction, e.g. 0.03 = 3%).
 * Anything within `warnPct` is ok; beyond `criticalPct` is critical.
 */
export function classifyVariance(
  variancePct: number,
  warnPct = 0.02,
  criticalPct = 0.05,
): "ok" | "warning" | "critical" {
  const magnitude = Math.abs(Number(variancePct) || 0);
  if (magnitude >= criticalPct) return "critical";
  if (magnitude >= warnPct) return "warning";
  return "ok";
}
