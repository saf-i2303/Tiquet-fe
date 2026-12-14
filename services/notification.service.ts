import { api, unwrap } from "@/lib/api";
import type { ApiResponse } from "@/types/api";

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
  status?: "read" | "unread";
  page?: number;
  limit?: number;
}

export interface NotificationPage {
  items: Notification[];
  page: number;
  limit: number;
  totalItems: number;
}

interface ApiNotificationsPayload {
  items?: Notification[];
  page?: number;
  limit?: number;
  total_items?: number;
}

/**
 * GET /api/v1/notifications — selalu ter-scope ke user yang login lewat JWT.
 *
 * Respons backend memakai `total_items` (snake_case) untuk jumlah seluruh
 * notifikasi yang cocok dengan filter, sedangkan item memakai camelCase.
 */
export async function getNotificationsPage(
  params: GetNotificationsParams = {},
): Promise<NotificationPage> {
  const limit = params.limit ?? 10;
  const response = await api.get<ApiResponse<ApiNotificationsPayload>>(
    "/notifications",
    {
      status: params.status,
      page: params.page ?? 1,
      limit,
    },
  );
  const data = unwrap(response);

  return {
    items: data?.items ?? [],
    page: data?.page ?? params.page ?? 1,
    limit: data?.limit ?? limit,
    totalItems: data?.total_items ?? 0,
  };
}

export async function getNotifications(
  params: GetNotificationsParams = {},
): Promise<Notification[]> {
  const page = await getNotificationsPage(params);
  return page.items;
}

/** Jumlah notifikasi belum dibaca untuk badge top bar. */
export async function getUnreadNotificationCount(): Promise<number> {
  const page = await getNotificationsPage({ status: "unread", limit: 1 });
  return page.totalItems;
}

/** PATCH /api/v1/notifications/:id/read */
export async function markNotificationAsRead(id: string): Promise<Notification> {
  const response = await api.patch<ApiResponse<Notification>>(
    `/notifications/${encodeURIComponent(id)}/read`,
  );
  return unwrap(response);
}

/** PATCH /api/v1/notifications/read-all */
export async function markAllNotificationsAsRead(): Promise<void> {
  await api.patch("/notifications/read-all");
}
