import { ApiError } from "@/lib/api";

export interface Notification {
  id: string;
  title: string;
  body: string;
  type?: string;
  isRead: boolean;
  createdAt: string;
  readAt?: string;
}

export interface GetNotificationsParams {
  status?: string;
  page?: number;
  limit?: number;
}

const NOTIFICATIONS_UNAVAILABLE =
  "Fitur notifikasi belum tersedia: endpoint /notifications tidak diimplementasikan di backend.";

/**
 * Sengaja tidak memanggil endpoint mati. Backend saat ini belum memiliki
 * modul notifikasi; UI harus menyembunyikan fitur ini sampai tersedia.
 */
export async function getNotifications(
  params: GetNotificationsParams = {},
): Promise<Notification[]> {
  void params;
  throw new ApiError(NOTIFICATIONS_UNAVAILABLE, 501);
}

export async function markNotificationAsRead(id: string): Promise<Notification> {
  void id;
  throw new ApiError(NOTIFICATIONS_UNAVAILABLE, 501);
}

export async function markAllNotificationsAsRead(): Promise<void> {
  throw new ApiError(NOTIFICATIONS_UNAVAILABLE, 501);
}
