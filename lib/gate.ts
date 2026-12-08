import { ApiError } from "@/lib/api";

/**
 * Pesan error area gate dalam bahasa Indonesia.
 *
 * Backend mengirim pesan mentah berbahasa Inggris (mis. "event not found" atau
 * "user is not an active gate staff member of any organizer"). Agar UI gate
 * tetap bersih dan tidak menampilkan teks teknis, error dipetakan per status.
 */
const GATE_STATUS_MESSAGES: Record<number, string> = {
  400: "Permintaan tidak valid. Muat ulang halaman lalu coba lagi.",
  401: "Sesi berakhir. Silakan login kembali.",
  403: "Akun gate staff belum terhubung ke organizer.",
  404: "Event tidak ditemukan atau tidak tersedia untuk gate ini.",
  422: "Data yang dikirim tidak valid.",
  429: "Terlalu banyak scan. Tunggu sebentar lalu coba lagi.",
};

export function getGateErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    return GATE_STATUS_MESSAGES[error.status] ?? fallback;
  }
  return fallback;
}
