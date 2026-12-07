import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Format currency in IDR
export function formatIDR(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

// Format number with thousand separator
export function formatNumber(num: number, decimals = 0): string {
  return new Intl.NumberFormat("id-ID", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(num);
}

// Format date in Indonesian locale
export function formatDate(
  dateStr: string,
  options?: Intl.DateTimeFormatOptions
): string {
  const defaultOptions: Intl.DateTimeFormatOptions = {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta",
    ...options,
  };
  return new Date(dateStr).toLocaleDateString("id-ID", defaultOptions);
}

// Format datetime
export function formatDateTime(dateStr: string): string {
  return new Date(dateStr).toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  });
}

// Format relative time
export function formatRelativeTime(dateStr: string): string {
  const now = new Date();
  const date = new Date(dateStr);
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return "baru saja";
  if (diffMins < 60) return `${diffMins} menit lalu`;
  if (diffHours < 24) return `${diffHours} jam lalu`;
  if (diffDays < 7) return `${diffDays} hari lalu`;
  return formatDate(dateStr);
}

// Format stock quantity with unit
export function formatStock(qty: number, unit: string, decimals = 2): string {
  const formatted = new Intl.NumberFormat("id-ID", {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  }).format(qty);
  return `${formatted} ${unit}`;
}

// Calculate markup price
export function calculateMarkupPrice(
  basePrice: number,
  markupPercent: number,
  roundTo: number = 1
): number {
  const marked = basePrice * (1 + markupPercent / 100);
  return Math.round(marked / roundTo) * roundTo;
}

// Get stock status
export function getStockStatus(
  current: number,
  minimum: number
): "ok" | "low" | "empty" {
  if (current <= 0) return "empty";
  if (current <= minimum) return "low";
  return "ok";
}

// Truncate text
export function truncate(text: string, length: number): string {
  if (text.length <= length) return text;
  return text.slice(0, length) + "…";
}

// Generate transaction number
export function generateTxNumber(prefix: string, counter: number): string {
  const date = new Date();
  const dateStr = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, "0")}${String(date.getDate()).padStart(2, "0")}`;
  return `${prefix}-${dateStr}-${String(counter).padStart(4, "0")}`;
}

// Percentage change
export function percentChange(current: number, previous: number): number {
  if (previous === 0) return current > 0 ? 100 : 0;
  return ((current - previous) / previous) * 100;
}

// Role labels
export const ROLE_LABELS: Record<string, string> = {
  owner: "Pemilik",
  admin: "Admin",
  kasir: "Kasir",
  gudang: "Gudang",
};

// Product type labels
export const PRODUCT_TYPE_LABELS: Record<string, string> = {
  pupuk: "Pupuk",
  benih: "Benih",
  pestisida: "Pestisida",
  alat: "Alat",
  pakan: "Pakan",
  lainnya: "Lainnya",
};

// Payment method labels
export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  tunai: "Tunai",
  transfer: "Transfer",
  qris: "QRIS",
  kartu: "Kartu",
  campuran: "Campuran",
};

// Credit status labels
export const CREDIT_STATUS_LABELS: Record<string, string> = {
  open: "Belum Bayar",
  partial: "Sebagian",
  paid: "Lunas",
  overdue: "Jatuh Tempo",
  voided: "Dibatalkan",
};
