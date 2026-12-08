/**
 * Helper ringkasan angka untuk board dashboard.
 *
 * Semua fungsi di sini murni (tidak menyentuh DOM) supaya aman dipanggil
 * langsung saat render dan mudah diuji.
 */

export interface SeriesPoint {
  label: string;
  value: number;
}

export interface PayoutLike {
  net: number;
  status: string;
}

export interface FinanceSummary {
  paid: number;
  pending: number;
  balance: number;
}

/** Jumlahkan seluruh titik pada satu deret. */
export function seriesTotal(points: SeriesPoint[]): number {
  return points.reduce((total, point) => total + point.value, 0);
}

/**
 * Perkiraan tren: bandingkan paruh kedua deret dengan paruh pertama.
 * Mengembalikan persentase bulat, atau `null` bila belum ada pembanding.
 */
export function computeTrend(points: SeriesPoint[]): number | null {
  if (points.length < 2) return null;

  const middle = Math.floor(points.length / 2);
  const previous = points
    .slice(0, middle)
    .reduce((total, point) => total + point.value, 0);
  const current = points
    .slice(middle)
    .reduce((total, point) => total + point.value, 0);

  if (previous <= 0) return current > 0 ? 100 : null;
  return Math.round(((current - previous) / previous) * 100);
}

/** Ringkas dana pencairan: sudah cair, menunggu, dan estimasi saldo. */
export function summarizeFinance(
  payouts: PayoutLike[],
  revenue: number,
): FinanceSummary {
  const paid = payouts
    .filter((payout) => payout.status === "paid")
    .reduce((total, payout) => total + payout.net, 0);
  const pending = payouts
    .filter(
      (payout) => payout.status === "pending" || payout.status === "processing",
    )
    .reduce((total, payout) => total + payout.net, 0);

  return {
    paid,
    pending,
    // Saldo hanya perkiraan: pendapatan dikurangi dana yang sudah/menunggu cair.
    balance: Math.max(0, revenue - paid - pending),
  };
}

/** Persentase bulat dengan batas atas 100. */
export function ratio(value: number, total: number): number {
  if (total <= 0) return 0;
  return Math.min(100, Math.round((value / total) * 100));
}
