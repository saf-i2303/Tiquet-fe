import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

export const formatRupiah = (n: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(n);

export const formatRupiahShort = (n: number) => {
  if (n >= 1_000_000_000) return `Rp${(n / 1_000_000_000).toFixed(1)}M`;
  if (n >= 1_000_000) return `Rp${(n / 1_000_000).toFixed(1)}jt`;
  if (n >= 1_000) return `Rp${Math.round(n / 1_000)}rb`;
  return formatRupiah(n);
};

/** Placeholder saat tanggal kosong/tidak valid dari backend. */
const EMPTY_DATE = "—";

/**
 * Ubah nilai tanggal menjadi `Date` yang valid, atau `null` bila kosong/rusak.
 * Backend kadang tidak mengirim `created_at`, sehingga tanpa guard ini
 * `Intl.DateTimeFormat` akan melempar `RangeError: Invalid time value`.
 */
function toValidDate(value: string | Date | null | undefined): Date | null {
  if (value === null || value === undefined || value === "") return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export const formatDate = (
  d: string | Date | null | undefined,
  opts?: Intl.DateTimeFormatOptions,
) => {
  const date = toValidDate(d);
  if (!date) return EMPTY_DATE;
  return new Intl.DateTimeFormat("id-ID", opts ?? { dateStyle: "long" }).format(date);
};

export const formatDateTime = (d: string | Date | null | undefined) => {
  const date = toValidDate(d);
  if (!date) return EMPTY_DATE;
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
};

export const formatTime = (d: string | Date | null | undefined) => {
  const date = toValidDate(d);
  if (!date) return EMPTY_DATE;
  return new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
};

export const initials = (name: string) =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase())
    .join("");

export const percent = (value: number, total: number) =>
  total <= 0 ? 0 : Math.min(100, Math.round((value / total) * 100));

export const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

export const toDateInput = (d: string | Date | null | undefined) => {
  const date = toValidDate(d);
  return date ? date.toISOString().slice(0, 10) : "";
};

export const toDateTimeInput = (d: string | Date | null | undefined) => {
  const date = toValidDate(d);
  return date ? date.toISOString().slice(0, 16) : "";
};

export const addHours = (date: Date, hours: number) =>
  new Date(date.getTime() + hours * 60 * 60 * 1000).toISOString();
