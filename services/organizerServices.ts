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
import type { ApiOrder, Order } from "@/types/order";
import { enrichOrganizerEvents, listOrganizerEvents } from "@/services/eventServices";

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
    const [profile, documents, staff, overview] = await Promise.all([
      getOrganizerProfile(),
      listOrganizerDocuments().catch(() => [] as OrganizerDocumentRecord[]),
      listStaff().catch(() => [] as StaffRecord[]),
      getOrganizerAnalyticsOverview().catch(() => undefined),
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
      revenue: overview?.revenue ?? 0,
    };
  } catch {
    return undefined;
  }
}

export async function getOrganizerEvents(_organizerId: string): Promise<EventWithStats[]> {
  const result = await listOrganizerEvents({ limit: 100 });
  return (await enrichOrganizerEvents(result.items)).sort((a, b) =>
    b.date.localeCompare(a.date),
  );
}

interface ApiOrganizerOrder extends ApiOrder {
  customer_name: string;
  customer_email: string;
  organizer_id?: string;
  organizer_name?: string;
}

function toOrganizerOrder(item: ApiOrganizerOrder): Order {
  const status: Order["status"] =
    item.status === "paid" ||
    item.status === "expired" ||
    item.status === "cancelled" ||
    item.status === "pending"
      ? item.status
      : "pending";

  return {
    id: item.id,
    eventId: item.event_id,
    eventTitle: item.event_title,
    eventDate: item.created_at,
    venue: "",
    customerId: "",
    customerName: item.customer_name ?? "",
    customerEmail: item.customer_email ?? "",
    customerPhone: "",
    status,
    items: (item.items ?? []).map((line) => ({
      ticketTypeId: line.ticket_type_id,
      ticketTypeName: line.ticket_name,
      price: line.unit_price,
      qty: line.quantity,
      subtotal: line.subtotal,
    })),
    subtotal: item.subtotal,
    serviceFee: item.platform_fee,
    total: item.total,
    createdAt: item.created_at,
    expiresAt: item.expires_at,
    paidAt: item.paid_at ?? undefined,
  };
}

/**
 * GET /api/v1/organizer/orders
 * Endpoint ini sudah ter-scope ke organizer dari JWT, jadi tidak menerima
 * organizer_id dari klien (mencegah data tenant lain ikut terbaca).
 */
export async function getOrganizerTransactions(
  _organizerId: string,
  params: { status?: string; q?: string; page?: number; limit?: number } = {},
): Promise<Order[]> {
  const response = await api.get<ApiResponse<Paginated<ApiOrganizerOrder>>>(
    "/organizer/orders",
    {
      status: params.status,
      q: params.q,
      page: params.page ?? 1,
      limit: params.limit ?? 100,
    } as QueryParams,
  );
  return (unwrap(response)?.items ?? []).map(toOrganizerOrder);
}

export async function getOrganizerStats(organizerId: string) {
  const [organizerEvents, overview] = await Promise.all([
    getOrganizerEvents(organizerId).catch(() => [] as EventWithStats[]),
    getOrganizerAnalyticsOverview().catch(() => undefined),
  ]);

  return {
    revenue: overview?.revenue ?? 0,
    ticketsSold: overview?.tickets_sold ?? 0,
    activeEvents: organizerEvents.filter((event) => event.status === "published").length,
    totalEvents: organizerEvents.length,
    transactions: overview?.paid_orders ?? 0,
    totalOrders: overview?.orders ?? 0,
    checkedIn: overview?.checked_in ?? 0,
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

export interface OrganizerPayoutSummary {
  gross_buyer_paid: number;
  gross_ticket_sales: number;
  discount_total: number;
  net_ticket_sales: number;
  platform_fee_total: number;
  tax_total: number;
  reserved_payouts: number;
  pending_payouts: number;
  paid_payouts: number;
  available_balance: number;
}

export async function getOrganizerPayoutSummary(): Promise<OrganizerPayoutSummary | undefined> {
  try {
    const response = await api.get<ApiResponse<OrganizerPayoutSummary>>(
      "/organizer/payouts/summary",
    );
    return unwrap(response);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return undefined;
    throw error;
  }
}

export async function getOrganizerPayouts(
  _organizerId: string,
  params: { status?: string; page?: number; limit?: number } = {},
): Promise<OrganizerPayoutRecord[]> {
  try {
    const response = await api.get<ApiResponse<Paginated<ApiPayout>>>(
      "/organizer/payouts",
      { ...params, status: toWirePayoutStatus(params.status) } as QueryParams,
    );
    return (unwrap(response)?.items ?? []).map(toPayout);
  } catch (error) {
    // Backend belum menyediakan endpoint payout; anggap riwayat kosong agar
    // halaman tetap bisa dipakai (bukan blank putih).
    if (error instanceof ApiError && error.status === 404) return [];
    throw error;
  }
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

export type OrganizerEntityType = "perorangan" | "badan_usaha";

export type OrganizerProfileRecord = {
  id: string;
  name: string;
  organizer_type?: OrganizerEntityType;
  pic_name?: string;
  city?: string;
  address?: string;
  description?: string;
  contact_email?: string;
  contact_phone?: string;
  logo_url?: string;
  instagram_url?: string;
  website_url?: string;
  verification_status: "draft" | "pending" | "verified" | "rejected";
  rejection_reason?: string | null;
  submitted_at?: string | null;
  created_at?: string;
  updated_at?: string;
  verified_at?: string;
};

export type OrganizerDocumentRecord = {
  id: string;
  doc_type: "ktp" | "npwp" | "nib" | "akta" | "other";
  file_name: string;
  created_at?: string;
};

/** Samarkan nama file dokumen sensitif (KTP / NPWP) di ringkasan UI. */
export function maskSensitiveFileName(
  docType: OrganizerDocumentRecord["doc_type"],
  fileName: string,
): string {
  if (docType !== "ktp" && docType !== "npwp") return fileName;
  const dot = fileName.lastIndexOf(".");
  const ext = dot > 0 ? fileName.slice(dot) : "";
  return `${docType.toUpperCase()}-****${ext}`;
}

export function requiredDocTypesForOrganizer(
  organizerType?: OrganizerEntityType,
): Array<OrganizerDocumentRecord["doc_type"]> {
  return organizerType === "badan_usaha"
    ? ["ktp", "npwp", "nib", "akta"]
    : ["ktp", "npwp"];
}

export type StaffRecord = {
  id: string;
  email: string;
  full_name: string;
  member_role?: string;
  status?: string;
};

export type OrganizerProfilePayload = {
  name: string;
  organizer_type?: OrganizerEntityType;
  pic_name?: string;
  city?: string;
  address?: string;
  description?: string;
  contact_email?: string;
  contact_phone?: string;
  logo_url?: string;
  instagram_url?: string;
  website_url?: string;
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

/** POST /api/v1/organizer/documents — multipart bila `file` diisi, JSON metadata bila tidak. */
export async function addOrganizerDocument(payload: {
  doc_type: OrganizerDocumentRecord["doc_type"];
  file?: File;
  file_name?: string;
}): Promise<OrganizerDocumentRecord> {
  if (payload.file) {
    const formData = new FormData();
    formData.append("doc_type", payload.doc_type);
    formData.append("file", payload.file);
    return unwrap(
      await api.upload<ApiResponse<OrganizerDocumentRecord>>(
        "/organizer/documents",
        formData,
      ),
    );
  }

  return unwrap(
    await api.post<ApiResponse<OrganizerDocumentRecord>>("/organizer/documents", {
      doc_type: payload.doc_type,
      file_name: payload.file_name,
    }),
  );
}

/** GET /api/v1/organizer-documents/:id — unduh berkas dokumen privat. */
export async function downloadOrganizerDocument(id: string): Promise<Blob> {
  return api.download(`/organizer-documents/${encodeURIComponent(id)}`, {
    headers: { Accept: "*/*" },
  });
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
