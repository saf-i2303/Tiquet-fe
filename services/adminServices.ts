import { api, ApiError, unwrap, type QueryParams } from "@/lib/api";
import { resolvePrimaryRole } from "@/lib/roles";
import { defaultPlatformSettings } from "@/types/admin";
import type { AuditLog, PlatformSettings } from "@/types/admin";
import type { ApiResponse, Paginated } from "@/types/api";
import type { EventWithStats } from "@/types/event";
import type {
  Organizer,
  OrganizerDocument,
  OrganizerStatus,
  OrganizerPayout,
} from "@/types/organizer";
import type { Order } from "@/types/order";
import type { Role, User } from "@/types/user";
import { enrichAdminEvents } from "@/services/eventServices";
import type { ApiEvent } from "@/services/eventServices";

export interface PayoutWithOrganizer extends OrganizerPayout {
  organizerName: string;
}

export interface AdminOrganizerDocument {
  id: string;
  doc_type: string;
  file_name: string;
  created_at?: string;
}

export interface AdminOrganizerRecord {
  id: string;
  owner_user_id?: string;
  name: string;
  description?: string;
  contact_email?: string;
  contact_phone?: string;
  verification_status?: string;
  rejection_reason?: string | null;
  created_at?: string;
  verified_at?: string;
  documents?: AdminOrganizerDocument[];
}

export type AdminQueryParams = {
  status?: string;
  page?: number;
  limit?: number;
};

/** Backend mengembalikan { items, pagination } untuk daftar admin. */
export type AdminPaginated<T> = Paginated<T>;

/* --------------------------- Backend wire types -------------------------- */

interface ApiUser {
  id: string;
  email: string;
  full_name: string;
  status: string;
  roles: string[];
  created_at?: string;
}

interface ApiPayout {
  id: string;
  organizer_id: string;
  event_id?: string | null;
  amount: number;
  currency: string;
  bank_name: string;
  bank_account_number: string;
  account_name: string;
  status: string;
  rejection_reason?: string | null;
  reference?: string | null;
  requested_by: string;
  reviewed_by?: string | null;
  requested_at: string;
  reviewed_at?: string | null;
  paid_at?: string | null;
  created_at: string;
}

interface ApiAuditLog {
  id: string;
  actor_id?: string | null;
  actor_email?: string | null;
  action: string;
  entity_type?: string | null;
  entity_id?: string | null;
  details?: unknown;
  ip_address?: string | null;
  created_at: string;
}

export interface AdminOverviewTotals {
  users: number;
  organizers: number;
  verified_organizers: number;
  events: number;
  published_events: number;
  orders: number;
  paid_orders: number;
  revenue: number;
  tickets_sold: number;
  checked_in: number;
}

export interface SalesPoint {
  date: string;
  orders: number;
  tickets: number;
  revenue: number;
}

export interface SalesResponse {
  series: SalesPoint[];
}

export interface AnalyticsParams {
  from?: string;
  to?: string;
  eventId?: string;
  groupBy?: "day" | "week" | "month";
  page?: number;
  limit?: number;
}

export interface AdminPayoutRecord extends Omit<OrganizerPayout, "status"> {
  status: OrganizerPayout["status"] | "rejected";
  organizerName: string;
  bankName: string;
  accountName: string;
  rejectionReason?: string;
  reference?: string;
}

export interface AdminActivityFilter {
  q?: string;
  action?: string;
  actorId?: string;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}

const ROLES: Role[] = ["customer", "organizer", "gate_staff", "super_admin"];

function toRole(value?: string): Role {
  return ROLES.find((role) => role === value) ?? "customer";
}

function toUser(item: ApiUser): User {
  const roles = item.roles.map(toRole);
  return {
    id: item.id,
    name: item.full_name,
    email: item.email,
    phone: "",
    city: "",
    role: resolvePrimaryRole(roles),
    roles,
    status: item.status === "suspended" ? "suspended" : "active",
    joinedAt: item.created_at ?? "",
  };
}

/** Payout `requested` tampil sebagai `pending`, `approved` sebagai `processing`. */
function toPayoutStatus(status: string): AdminPayoutRecord["status"] {
  if (status === "approved") return "processing";
  if (status === "paid") return "paid";
  if (status === "rejected") return "rejected";
  return "pending";
}

function toWirePayoutStatus(status?: string): string | undefined {
  if (status === "pending") return "requested";
  if (status === "processing") return "approved";
  if (status === "paid" || status === "rejected") return status;
  return undefined;
}

function toPayout(item: ApiPayout): AdminPayoutRecord {
  return {
    id: item.id,
    organizerId: item.organizer_id,
    period: item.requested_at,
    amount: item.amount,
    fee: 0,
    net: item.amount,
    status: toPayoutStatus(item.status),
    organizerName: "",
    requestedAt: item.requested_at,
    paidAt: item.paid_at ?? undefined,
    bankName: item.bank_name,
    accountName: item.account_name,
    rejectionReason: item.rejection_reason ?? undefined,
    reference: item.reference ?? undefined,
  };
}

function toAuditLog(
  item: ApiAuditLog,
  roleByEmail?: Map<string, Role>,
): AuditLog {
  const role = item.actor_email
    ? roleByEmail?.get(item.actor_email.toLowerCase())
    : undefined;
  return {
    id: item.id,
    actor: item.actor_email ?? "System",
    actorRole:
      role === "super_admin"
        ? "Super Admin"
        : role === "organizer"
          ? "Organizer"
          : "",
    action: item.action,
    target: [item.entity_type, item.entity_id].filter(Boolean).join(" ") || "-",
    at: item.created_at,
  };
}

function analyticsQuery(params: AnalyticsParams): QueryParams {
  return {
    from: params.from,
    to: params.to,
    event_id: params.eventId,
    group_by: params.groupBy,
    page: params.page,
    limit: params.limit,
  };
}

function toOrganizerStatus(status?: string): OrganizerStatus {
  if (status === "draft") return "draft";
  if (status === "verified") return "verified";
  if (status === "rejected") return "rejected";
  if (status === "suspended") return "suspended";
  return "pending";
}

function toOrganizerDocument(item: AdminOrganizerDocument): OrganizerDocument {
  return {
    id: item.id,
    type: item.doc_type,
    name: item.file_name,
    uploadedAt: item.created_at ?? "",
    status: "pending",
  };
}

function toOrganizer(
  item: AdminOrganizerRecord,
  extras: { owner?: User; events?: number; revenue?: number } = {},
): Organizer {
  return {
    id: item.id,
    name: item.name,
    ownerName: extras.owner?.name ?? "",
    email: item.contact_email ?? extras.owner?.email ?? "",
    phone: item.contact_phone ?? "",
    city: extras.owner?.city ?? "",
    description: item.description ?? "",
    status: toOrganizerStatus(item.verification_status),
    joinedAt: item.created_at ?? "",
    verifiedAt: item.verified_at,
    rejectionReason: item.rejection_reason ?? undefined,
    documents: (item.documents ?? []).map(toOrganizerDocument),
    members: [],
    events: extras.events ?? 0,
    revenue: extras.revenue ?? 0,
  };
}

/** GMV estimasi dari harga tiket x jumlah terjual (endpoint tiket sudah menyimpan keduanya). */
function eventGrossValue(event: EventWithStats): number {
  return event.ticketTypes.reduce(
    (total, ticket) => total + ticket.price * ticket.sold,
    0,
  );
}

/* ------------------------ Ringkasan dan data UI ------------------------ */

export async function getPlatformStats(): Promise<{
  totalUsers: number;
  totalOrganizers: number;
  pendingOrganizers: number;
  publishedEvents: number;
  pendingEvents: number;
  grossRevenue: number;
  ticketsSold: number;
  transactions: number;
  totalOrders: number;
  checkedIn: number;
}> {
  const [overview, organizers, pendingOrganizers, events] = await Promise.all([
    getAdminAnalyticsOverview().catch(() => null),
    listAdminOrganizers({ limit: 100 }).catch(() => null),
    listAdminOrganizers({ status: "pending", limit: 100 }).catch(() => null),
    listAdminEvents({ limit: 100 }).catch(() => null),
  ]);

  const eventItems = events?.items ?? [];
  return {
    totalUsers: overview?.users ?? 0,
    totalOrganizers: overview?.organizers ?? organizers?.pagination.total_items ?? 0,
    pendingOrganizers:
      overview?.organizers && overview.verified_organizers > 0
        ? Math.max(0, overview.organizers - overview.verified_organizers)
        : (pendingOrganizers?.pagination.total_items ?? 0),
    publishedEvents: overview?.published_events ?? eventItems.filter((event) => event.status === "published").length,
    pendingEvents: eventItems.filter((event) => event.status === "pending_review").length,
    grossRevenue: overview?.revenue ?? 0,
    ticketsSold: overview?.tickets_sold ?? 0,
    transactions: overview?.paid_orders ?? 0,
    totalOrders: overview?.orders ?? 0,
    checkedIn: overview?.checked_in ?? 0,
  };
}

export interface GetUsersParams {
  q?: string;
  role?: string;
  status?: string;
  page?: number;
  limit?: number;
}

export async function getUsers(params: GetUsersParams = {}): Promise<User[]> {
  const response = await api.get<ApiResponse<Paginated<ApiUser>>>(
    "/admin/users",
    params as QueryParams,
  );
  return (unwrap(response)?.items ?? []).map(toUser);
}

export async function getUserById(id: string): Promise<User | undefined> {
  try {
    const response = await api.get<ApiResponse<ApiUser>>(
      `/admin/users/${encodeURIComponent(id)}`,
    );
    const data = unwrap(response);
    return data ? toUser(data) : undefined;
  } catch {
    return undefined;
  }
}

export async function updateUserStatus(id: string, status: User["status"]): Promise<User> {
  const response = await api.put<ApiResponse<ApiUser>>(
    `/admin/users/${encodeURIComponent(id)}/status`,
    { status },
  );
  return toUser(unwrap(response)!);
}

export async function addUserRole(id: string, role: Role): Promise<User> {
  const response = await api.post<ApiResponse<ApiUser>>(
    `/admin/users/${encodeURIComponent(id)}/roles`,
    { role },
  );
  return toUser(unwrap(response)!);
}

export async function removeUserRole(id: string, role: Role): Promise<User> {
  const response = await api.delete<ApiResponse<ApiUser>>(
    `/admin/users/${encodeURIComponent(id)}/roles/${encodeURIComponent(role)}`,
  );
  return toUser(unwrap(response)!);
}

export async function getOrganizersList(): Promise<Organizer[]> {
  const [firstPage, users, events] = await Promise.all([
    listAdminOrganizers({ limit: 100 }),
    getUsers({ limit: 100 }).catch(() => [] as User[]),
    getAllEvents().catch(() => [] as EventWithStats[]),
  ]);

  const items = [...firstPage.items];
  for (let page = 2; page <= firstPage.pagination.total_pages; page++) {
    const next = await listAdminOrganizers({ page, limit: 100 });
    items.push(...next.items);
  }

  const usersById = new Map(users.map((user) => [user.id, user] as const));
  const eventStats = new Map<string, { events: number; revenue: number }>();
  for (const event of events) {
    if (!event.organizerId) continue;
    const current = eventStats.get(event.organizerId) ?? { events: 0, revenue: 0 };
    current.events += 1;
    current.revenue += eventGrossValue(event);
    eventStats.set(event.organizerId, current);
  }

  return items.map((item) => {
    const stats = eventStats.get(item.id);
    return toOrganizer(item, {
      owner: item.owner_user_id ? usersById.get(item.owner_user_id) : undefined,
      events: stats?.events ?? 0,
      revenue: stats?.revenue ?? 0,
    });
  });
}

export async function getPendingOrganizers(): Promise<Organizer[]> {
  const result = await listAdminOrganizers({ status: "pending", limit: 100 });
  return result.items
    .map((item) => toOrganizer(item))
    .filter((item) => item.status === "pending");
}

export async function getOrganizerById(id: string): Promise<Organizer | undefined> {
  try {
    const item = await getAdminOrganizer(id);
    const owner = item.owner_user_id
      ? await getUserById(item.owner_user_id).catch(() => undefined)
      : undefined;
    return toOrganizer(item, { owner });
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return undefined;
    throw error;
  }
}

export async function getAllEvents(): Promise<EventWithStats[]> {
  const result = await listAdminEvents({ limit: 100 });
  return (await enrichAdminEvents(result.items)).sort((a, b) =>
    b.date.localeCompare(a.date),
  );
}

/** Backend tidak memiliki endpoint admin/orders; order admin belum tersedia. */
export async function getAllOrders(): Promise<Order[]> {
  return [];
}

export interface GetAdminPayoutsParams {
  status?: string;
  q?: string;
  page?: number;
  limit?: number;
}

export async function getPayoutsList(
  params: GetAdminPayoutsParams = {},
): Promise<AdminPayoutRecord[]> {
  const [response, organizers] = await Promise.all([
    api.get<ApiResponse<Paginated<ApiPayout>>>(
      "/admin/payouts",
      { ...params, status: toWirePayoutStatus(params.status) } as QueryParams,
    ),
    listAdminOrganizers({ limit: 100 }).catch(() => null),
  ]);
  const names = new Map(
    (organizers?.items ?? []).map((item) => [item.id, item.name] as const),
  );
  return (unwrap(response)?.items ?? []).map((item) => ({
    ...toPayout(item),
    organizerName: names.get(item.organizer_id) ?? "",
  }));
}

export async function getPayoutById(id: string): Promise<AdminPayoutRecord | undefined> {
  try {
    const response = await api.get<ApiResponse<ApiPayout>>(
      `/admin/payouts/${encodeURIComponent(id)}`,
    );
    const data = unwrap(response);
    return data ? toPayout(data) : undefined;
  } catch {
    return undefined;
  }
}

export async function approvePayout(id: string): Promise<AdminPayoutRecord> {
  const response = await api.post<ApiResponse<ApiPayout>>(
    `/admin/payouts/${encodeURIComponent(id)}/approve`,
  );
  return toPayout(unwrap(response)!);
}

export async function rejectPayout(id: string, reason: string): Promise<AdminPayoutRecord> {
  const response = await api.post<ApiResponse<ApiPayout>>(
    `/admin/payouts/${encodeURIComponent(id)}/reject`,
    { reason },
  );
  return toPayout(unwrap(response)!);
}

export async function markPayoutAsPaid(
  id: string,
  reference: string,
): Promise<AdminPayoutRecord> {
  const response = await api.post<ApiResponse<ApiPayout>>(
    `/admin/payouts/${encodeURIComponent(id)}/mark-paid`,
    { reference },
  );
  return toPayout(unwrap(response)!);
}

export async function getAuditLogs(
  filter: AdminActivityFilter = {},
): Promise<AuditLog[]> {
  const query: QueryParams = {
    q: filter.q,
    action: filter.action,
    actor_id: filter.actorId,
    from: filter.from,
    to: filter.to,
    page: filter.page,
    limit: filter.limit,
  };
  const [response, users] = await Promise.all([
    api.get<ApiResponse<Paginated<ApiAuditLog>>>("/admin/activity", query),
    getUsers({ limit: 100 }).catch(() => [] as User[]),
  ]);
  const roleByEmail = new Map(
    users.map((user) => [user.email.toLowerCase(), user.role] as const),
  );
  return (unwrap(response)?.items ?? []).map((item) =>
    toAuditLog(item, roleByEmail),
  );
}

/** Pertumbuhan pengguna kumulatif per bulan dari kolom created_at. */
export async function getUserGrowth(): Promise<{ label: string; value: number }[]> {
  const users = await getUsers({ limit: 100 });
  const perMonth = new Map<string, number>();

  for (const user of users) {
    if (!user.joinedAt) continue;
    const date = new Date(user.joinedAt);
    if (Number.isNaN(date.getTime())) continue;
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    perMonth.set(key, (perMonth.get(key) ?? 0) + 1);
  }

  let running = 0;
  return [...perMonth.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([key, count]) => {
      running += count;
      const [year, month] = key.split("-").map(Number);
      return {
        label: new Intl.DateTimeFormat("id-ID", { month: "short" }).format(
          new Date(year, month - 1, 1),
        ),
        value: running,
      };
    });
}

/* -------------------------- Admin analytics -------------------------- */

export async function getAdminAnalyticsOverview(
  params: AnalyticsParams = {},
): Promise<AdminOverviewTotals> {
  const response = await api.get<ApiResponse<AdminOverviewTotals>>(
    "/admin/analytics/overview",
    analyticsQuery(params),
  );
  return unwrap(response)!;
}

export async function getAdminAnalyticsSales(
  params: AnalyticsParams = {},
): Promise<SalesResponse> {
  const response = await api.get<ApiResponse<SalesResponse>>(
    "/admin/analytics/sales",
    analyticsQuery(params),
  );
  return unwrap(response)!;
}

/**
 * Preferensi platform belum punya endpoint backend. Nilai awal zero-value
 * dipakai supaya form tetap terender tanpa data dummy.
 */
export async function getPlatformSettings(): Promise<PlatformSettings> {
  return { ...defaultPlatformSettings };
}

export async function savePlatformSettings(
  settings: PlatformSettings,
): Promise<PlatformSettings> {
  return settings;
}

/* ---------------------- Endpoint backend: Admin (9) ---------------------- */

/** GET /api/v1/admin/organizers */
export async function listAdminOrganizers(
  params: AdminQueryParams = {},
): Promise<AdminPaginated<AdminOrganizerRecord>> {
  return unwrap(
    await api.get<ApiResponse<AdminPaginated<AdminOrganizerRecord>>>(
      "/admin/organizers",
      params as Record<string, string | number>,
    ),
  );
}

/** GET /api/v1/admin/organizers/:id */
export async function getAdminOrganizer(id: string): Promise<AdminOrganizerRecord> {
  return unwrap(
    await api.get<ApiResponse<AdminOrganizerRecord>>(
      `/admin/organizers/${encodeURIComponent(id)}`,
    ),
  );
}

/** POST /api/v1/admin/organizers/:id/verify */
export async function verifyOrganizer(id: string): Promise<AdminOrganizerRecord> {
  return unwrap(
    await api.post<ApiResponse<AdminOrganizerRecord>>(
      `/admin/organizers/${encodeURIComponent(id)}/verify`,
    ),
  );
}

/** POST /api/v1/admin/organizers/:id/reject */
export async function rejectOrganizer(
  id: string,
  reason: string,
): Promise<AdminOrganizerRecord> {
  return unwrap(
    await api.post<ApiResponse<AdminOrganizerRecord>>(
      `/admin/organizers/${encodeURIComponent(id)}/reject`,
      { reason },
    ),
  );
}

/** GET /api/v1/admin/events */
export async function listAdminEvents(
  params: AdminQueryParams = {},
): Promise<AdminPaginated<ApiEvent>> {
  return unwrap(
    await api.get<ApiResponse<AdminPaginated<ApiEvent>>>(
      "/admin/events",
      params as Record<string, string | number>,
    ),
  );
}

/** GET /api/v1/admin/events/:id */
export async function getAdminEvent(id: string): Promise<ApiEvent> {
  return unwrap(await api.get<ApiResponse<ApiEvent>>(`/admin/events/${encodeURIComponent(id)}`));
}

/** POST /api/v1/admin/events/:id/approve */
export async function approveEvent(id: string): Promise<ApiEvent> {
  return unwrap(
    await api.post<ApiResponse<ApiEvent>>(`/admin/events/${encodeURIComponent(id)}/approve`),
  );
}

/** POST /api/v1/admin/events/:id/reject */
export async function rejectEvent(id: string, reason: string): Promise<ApiEvent> {
  return unwrap(
    await api.post<ApiResponse<ApiEvent>>(
      `/admin/events/${encodeURIComponent(id)}/reject`,
      { reason },
    ),
  );
}

// GET /api/v1/admin/events/:event_id/tickets — didefinisikan sekali di ticketServices.
export { listAdminTickets } from "./ticketServices";
