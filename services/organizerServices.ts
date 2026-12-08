import { api, ApiError, getAccessToken, unwrap, type QueryParams } from "@/lib/api";
import type { ApiResponse, Paginated } from "@/types/api";
import type { EventWithStats } from "@/types/event";
import type {
  Attendee,
  Organizer,
  OrganizerDocumentStatus,
  OrganizerMember,
  OrganizerMemberRole,
  OrganizerMemberStatus,
  OrganizerPayout,
  OrganizerStatus,
} from "@/types/organizer";
import type { Order } from "@/types/order";
import {
  listEventCategories,
  listOrganizerEvents,
  toOrganizerEvent,
} from "@/services/eventServices";
import { listVenues } from "@/services/venueServices";

/* --------------------------- Backend wire types -------------------------- */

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
  requested_at: string;
  paid_at?: string | null;
  created_at: string;
}

interface ApiAttendee {
  id: string;
  ticket_code: string;
  ticket_name: string;
  event_title: string;
  holder_name: string;
  checked_in_at?: string | null;
  status: string;
}

export interface OrganizerOverviewTotals {
  orders: number;
  paid_orders: number;
  tickets_sold: number;
  revenue: number;
  checked_in: number;
  events: number;
}

export interface OrganizerSalesResponse {
  series: { date: string; orders: number; tickets: number; revenue: number }[];
}

export interface OrganizerAnalyticsParams {
  eventId?: string;
  from?: string;
  to?: string;
  groupBy?: "day" | "week" | "month";
  page?: number;
  limit?: number;
}

export interface OrganizerPayoutRecord extends Omit<OrganizerPayout, "status"> {
  status: OrganizerPayout["status"] | "rejected";
  eventId?: string;
  bankName: string;
  bankAccountNumber: string;
  accountName: string;
  rejectionReason?: string;
  reference?: string;
}

export interface CreateOrganizerPayoutInput {
  eventId?: string;
  amount: number;
  bankName: string;
  bankAccountNumber: string;
  accountName: string;
}

function analyticsQuery(params: OrganizerAnalyticsParams): QueryParams {
  return {
    event_id: params.eventId,
    from: params.from,
    to: params.to,
    group_by: params.groupBy,
    page: params.page,
    limit: params.limit,
  };
}

/** Payout `requested` tampil sebagai `pending`, `approved` sebagai `processing`. */
function toPayoutStatus(status: string): OrganizerPayoutRecord["status"] {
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

function toPayout(item: ApiPayout): OrganizerPayoutRecord {
  return {
    id: item.id,
    organizerId: item.organizer_id,
    eventId: item.event_id ?? undefined,
    period: item.requested_at,
    amount: item.amount,
    fee: 0,
    net: item.amount,
    status: toPayoutStatus(item.status),
    requestedAt: item.requested_at,
    paidAt: item.paid_at ?? undefined,
    bankName: item.bank_name,
    bankAccountNumber: item.bank_account_number,
    accountName: item.account_name,
    rejectionReason: item.rejection_reason ?? undefined,
    reference: item.reference ?? undefined,
  };
}

/* ------------------------ Ringkasan dan data UI ------------------------ */

function toOrganizerStatus(status?: string): OrganizerStatus {
  if (status === "verified") return "verified";
  if (status === "rejected") return "rejected";
  if (status === "suspended") return "suspended";
  return "pending";
}

function toMemberRole(role?: string): OrganizerMemberRole {
  if (role === "owner" || role === "manager" || role === "gate_staff") return role;
  return "staff";
}

function toMemberStatus(status?: string): OrganizerMemberStatus {
  return status === "invited" ? "invited" : "active";
}

export async function getOrganizer(_id: string): Promise<Organizer | undefined> {
  try {
    const [profile, documents, staff] = await Promise.all([
      getOrganizerProfile(),
      listOrganizerDocuments().catch(() => [] as OrganizerDocumentRecord[]),
      listStaff().catch(() => [] as StaffRecord[]),
    ]);

    return {
      id: profile.id,
      name: profile.name,
      ownerName: "",
      email: profile.contact_email ?? "",
      phone: profile.contact_phone ?? "",
      city: "",
      description: profile.description ?? "",
      status: toOrganizerStatus(profile.verification_status),
      joinedAt: profile.created_at ?? "",
      verifiedAt: profile.verified_at,
      documents: documents.map((document) => ({
        id: document.id,
        type: document.doc_type,
        name: document.file_name,
        uploadedAt: document.created_at ?? "",
        status: "pending" as OrganizerDocumentStatus,
      })),
      members: staff.map((member) => ({
        id: member.id,
        name: member.full_name,
        email: member.email,
        role: toMemberRole(member.member_role),
        status: toMemberStatus(member.status),
      })),
      events: 0,
      revenue: 0,
    };
  } catch {
    return undefined;
  }
}

export async function getOrganizerEvents(_organizerId: string): Promise<EventWithStats[]> {
  const [result, categories, venues] = await Promise.all([
    listOrganizerEvents({ limit: 100 }),
    listEventCategories().catch(() => []),
    listVenues().catch(() => []),
  ]);

  return result.items
    .map((item) => toOrganizerEvent(item, categories, venues))
    .sort((a, b) => b.date.localeCompare(a.date));
}

/** Backend tidak memiliki endpoint organizer/transactions; daftar transaksi belum tersedia. */
export async function getOrganizerTransactions(_organizerId: string): Promise<Order[]> {
  return [];
}

export async function getOrganizerStats(organizerId: string) {
  const [organizerEvents, overview] = await Promise.all([
    getOrganizerEvents(organizerId),
    getOrganizerAnalyticsOverview().catch(() => undefined),
  ]);

  return {
    revenue: overview?.revenue ?? 0,
    ticketsSold: overview?.tickets_sold ?? 0,
    activeEvents: organizerEvents.filter((event) => event.status === "published").length,
    totalEvents: organizerEvents.length,
    transactions: overview?.paid_orders ?? 0,
    avgOrderValue: overview?.paid_orders ? Math.round(overview.revenue / overview.paid_orders) : 0,
    attendees: [] as Attendee[],
  };
}

export async function getOrganizerMembers(_organizerId: string): Promise<OrganizerMember[]> {
  return (await listStaff().catch(() => [] as StaffRecord[])).map((member) => ({
    id: member.id,
    name: member.full_name,
    email: member.email,
    role: toMemberRole(member.member_role),
    status: toMemberStatus(member.status),
  }));
}

export async function getOrganizerPayouts(
  _organizerId: string,
  params: { status?: string; page?: number; limit?: number } = {},
): Promise<OrganizerPayoutRecord[]> {
  const response = await api.get<ApiResponse<Paginated<ApiPayout>>>(
    "/organizer/payouts",
    { ...params, status: toWirePayoutStatus(params.status) } as QueryParams,
  );
  return (unwrap(response)?.items ?? []).map(toPayout);
}

export async function getOrganizerPayoutById(
  id: string,
): Promise<OrganizerPayoutRecord | undefined> {
  try {
    const response = await api.get<ApiResponse<ApiPayout>>(
      `/organizer/payouts/${encodeURIComponent(id)}`,
    );
    const data = unwrap(response);
    return data ? toPayout(data) : undefined;
  } catch {
    return undefined;
  }
}

export async function requestOrganizerPayout(
  input: CreateOrganizerPayoutInput,
): Promise<OrganizerPayoutRecord> {
  const response = await api.post<ApiResponse<ApiPayout>>("/organizer/payouts", {
    event_id: input.eventId || undefined,
    amount: input.amount,
    bank_name: input.bankName,
    bank_account_number: input.bankAccountNumber,
    account_name: input.accountName,
  });
  return toPayout(unwrap(response)!);
}

export async function getEventAttendees(
  eventId: string,
  params: { page?: number; limit?: number } = {},
): Promise<Attendee[]> {
  const response = await api.get<ApiResponse<Paginated<ApiAttendee>>>(
    "/organizer/analytics/attendees",
    { event_id: eventId, page: params.page, limit: params.limit } as QueryParams,
  );
  return (unwrap(response)?.items ?? []).map((item) => ({
    id: item.id,
    name: item.holder_name,
    email: item.ticket_code,
    ticketType: item.ticket_name,
    orderId: "",
    status: item.checked_in_at ? "checked_in" : "not_checked_in",
    checkedInAt: item.checked_in_at ?? undefined,
  }));
}

export async function getOrganizerRevenueByEvent(organizerId: string) {
  const events = await getOrganizerEvents(organizerId);
  return Promise.all(
    events.map(async (event) => {
      const overview = await getOrganizerAnalyticsOverview({ eventId: event.id }).catch(
        () => undefined,
      );
      return {
        eventId: event.id,
        title: event.title,
        revenue: overview?.revenue ?? 0,
        tickets: overview?.tickets_sold ?? 0,
      };
    }),
  );
}

/* --------------------------- Organizer analytics -------------------------- */

export async function getOrganizerAnalyticsOverview(
  params: OrganizerAnalyticsParams = {},
): Promise<OrganizerOverviewTotals> {
  const response = await api.get<ApiResponse<OrganizerOverviewTotals>>(
    "/organizer/analytics/overview",
    analyticsQuery(params),
  );
  return unwrap(response)!;
}

export async function getOrganizerAnalyticsSales(
  params: OrganizerAnalyticsParams = {},
): Promise<OrganizerSalesResponse> {
  const response = await api.get<ApiResponse<OrganizerSalesResponse>>(
    "/organizer/analytics/sales",
    analyticsQuery(params),
  );
  return unwrap(response)!;
}

/* ------------------- Endpoint backend: Organizer (10) -------------------- */

export type OrganizerProfileRecord = {
  id: string;
  name: string;
  description?: string;
  contact_email?: string;
  contact_phone?: string;
  verification_status: "draft" | "pending" | "verified" | "rejected";
  rejection_reason?: string | null;
  created_at?: string;
  verified_at?: string;
};

export type OrganizerDocumentRecord = {
  id: string;
  doc_type: "ktp" | "npwp" | "nib" | "akta" | "other";
  file_name: string;
  created_at?: string;
};

export type StaffRecord = {
  id: string;
  email: string;
  full_name: string;
  member_role?: string;
  status?: string;
};

export type OrganizerProfilePayload = {
  name: string;
  description?: string;
  contact_email?: string;
  contact_phone?: string;
};

/** POST /api/v1/organizer/profile */
export async function createOrganizerProfile(
  payload: OrganizerProfilePayload,
): Promise<OrganizerProfileRecord> {
  return unwrap(
    await api.post<ApiResponse<OrganizerProfileRecord>>("/organizer/profile", payload),
  );
}

/** GET /api/v1/organizer/profile */
export async function getOrganizerProfile(): Promise<OrganizerProfileRecord> {
  return unwrap(await api.get<ApiResponse<OrganizerProfileRecord>>("/organizer/profile"));
}

let profileCheck: {
  token: string;
  request: Promise<OrganizerProfileRecord | null>;
} | undefined;

export async function checkOrganizerProfile(): Promise<OrganizerProfileRecord | null> {
  const token = await getAccessToken();
  if (!token) return fetchOrganizerProfileForAccess();
  if (profileCheck?.token === token) return profileCheck.request;

  // Share checks for the same session while a request is in flight.
  const request = fetchOrganizerProfileForAccess().finally(() => {
    if (profileCheck?.request === request) profileCheck = undefined;
  });
  profileCheck = { token, request };
  return request;
}

async function fetchOrganizerProfileForAccess(): Promise<OrganizerProfileRecord | null> {
  try {
    const profile = await getOrganizerProfile();
    if (!profile.id || !["draft", "pending", "verified", "rejected"].includes(profile.verification_status)) {
      throw new ApiError("Status verifikasi organizer tidak dapat dibaca.");
    }
    return profile;
  } catch (error) {
    if (
      error instanceof ApiError &&
      error.status === 404 &&
      error.payload?.code === "NOT_FOUND" &&
      error.message === "organizer profile not found"
    ) {
      return null;
    }
    throw error;
  }
}

/** PUT /api/v1/organizer/profile */
export async function updateOrganizerProfile(
  payload: OrganizerProfilePayload,
): Promise<OrganizerProfileRecord> {
  return unwrap(
    await api.put<ApiResponse<OrganizerProfileRecord>>("/organizer/profile", payload),
  );
}

/** POST /api/v1/organizer/documents — metadata JSON, bukan multipart. */
export async function addOrganizerDocument(
  payload: { doc_type: OrganizerDocumentRecord["doc_type"]; file_name: string },
): Promise<OrganizerDocumentRecord> {
  return unwrap(
    await api.post<ApiResponse<OrganizerDocumentRecord>>("/organizer/documents", payload),
  );
}

/** GET /api/v1/organizer/documents */
export async function listOrganizerDocuments(): Promise<OrganizerDocumentRecord[]> {
  return unwrap(
    await api.get<ApiResponse<OrganizerDocumentRecord[]>>("/organizer/documents"),
  );
}

/** DELETE /api/v1/organizer/documents/:id */
export async function deleteOrganizerDocument(id: string): Promise<void> {
  await api.delete(`/organizer/documents/${encodeURIComponent(id)}`);
}

/** POST /api/v1/organizer/submit-verification */
export async function submitVerification(): Promise<OrganizerProfileRecord> {
  return unwrap(
    await api.post<ApiResponse<OrganizerProfileRecord>>("/organizer/submit-verification"),
  );
}

/** POST /api/v1/organizer/staff */
export async function createStaff(
  payload: { email: string; password: string; full_name: string },
): Promise<StaffRecord> {
  return unwrap(await api.post<ApiResponse<StaffRecord>>("/organizer/staff", payload));
}

/** GET /api/v1/organizer/staff */
export async function listStaff(): Promise<StaffRecord[]> {
  return unwrap(await api.get<ApiResponse<StaffRecord[]>>("/organizer/staff"));
}

/** DELETE /api/v1/organizer/staff/:user_id */
export async function deleteStaff(userId: string): Promise<void> {
  await api.delete(`/organizer/staff/${encodeURIComponent(userId)}`);
}
