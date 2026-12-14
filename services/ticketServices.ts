import { api, buildQuery, unwrap, type QueryParams } from "@/lib/api";
import type { ApiResponse, Paginated } from "@/types/api";
import type { Ticket, TicketStatus } from "@/types/ticket";

/* --------------------------- Backend wire types -------------------------- */

export interface ApiTicket {
  id: string;
  code: string;
  status: string;
  order_id: string;
  event_id: string;
  event_title: string;
  ticket_name: string;
  event_start_at?: string | null;
  event_end_at?: string | null;
  venue_name?: string | null;
  venue_city?: string | null;
  issued_at: string;
  used_at?: string | null;
  qr_payload: string;
}

export interface GetCustomerTicketsParams {
  status?: string;
  eventId?: string;
  page?: number;
  limit?: number;
}

/** Backend memakai `void`; UI memakai `cancelled`. */
function toTicketStatus(status: string): TicketStatus {
  if (status === "used") return "used";
  if (status === "void" || status === "cancelled") return "cancelled";
  return "active";
}

export function toTicket(item: ApiTicket, holderName = ""): Ticket {
  return {
    id: item.id,
    orderId: item.order_id,
    eventId: item.event_id,
    eventTitle: item.event_title,
    eventDate: item.event_start_at ?? item.issued_at,
    venue: item.venue_name ?? "",
    city: item.venue_city ?? "",
    ticketTypeName: item.ticket_name,
    holderName,
    status: toTicketStatus(item.status),
    qrToken: item.qr_payload,
    checkedInAt: item.used_at ?? undefined,
  };
}

/* --------------------------- E-ticket customer --------------------------- */

export async function getTicketsByCustomer(
  _customerId: string,
  params: GetCustomerTicketsParams = {},
): Promise<Ticket[]> {
  const query: QueryParams = {
    status: params.status,
    event_id: params.eventId,
    page: params.page,
    limit: params.limit,
  };
  const response = await api.get<ApiResponse<Paginated<ApiTicket>>>(
    `/tickets${buildQuery(query)}`,
  );
  return (unwrap(response)?.items ?? []).map((item) => toTicket(item));
}

export async function getTicketById(id: string): Promise<Ticket | undefined> {
  try {
    const response = await api.get<ApiResponse<ApiTicket>>(
      `/tickets/${encodeURIComponent(id)}`,
    );
    const data = unwrap(response);
    return data ? toTicket(data) : undefined;
  } catch {
    return undefined;
  }
}

export async function getTicketsForOrder(orderId: string): Promise<Ticket[]> {
  const response = await api.get<ApiResponse<ApiTicket[]>>(
    `/orders/${encodeURIComponent(orderId)}/tickets`,
  );
  return (unwrap(response) ?? []).map((item) => toTicket(item));
}

/* --------------------- Endpoint backend: Ticket (publik) ------------------ */

/** Gabungan field_public (`/events/:id/tickets`) dan field organizer. */
export type TicketTypeRecord = {
  id: string;
  event_id?: string;
  name: string;
  description?: string;
  price: number;
  currency?: string;
  total_quota?: number;
  sold?: number;
  reserved?: number;
  available?: number;
  sale_start: string;
  sale_end: string;
  sale_status?: string;
  max_per_order?: number;
  sort_order?: number;
  is_active?: boolean;
};

export type CreateTicketPayload = {
  name: string;
  description?: string;
  price: number;
  total_quota: number;
  sale_start: string;
  sale_end: string;
  max_per_order?: number;
  sort_order?: number;
};

export type UpdateTicketPayload = Partial<CreateTicketPayload> & {
  is_active?: boolean;
};

/** GET /api/v1/events/:id/tickets (publik, tanpa kuota/sold/reserved) */
export async function listPublicTickets(eventId: string): Promise<TicketTypeRecord[]> {
  return unwrap(
    await api.get<ApiResponse<TicketTypeRecord[]>>(
      `/events/${encodeURIComponent(eventId)}/tickets`,
    ),
  );
}

/** GET /api/v1/events/:id/tickets/:ticket_id (publik) */
export async function getPublicTicket(
  eventId: string,
  ticketId: string,
): Promise<TicketTypeRecord> {
  return unwrap(
    await api.get<ApiResponse<TicketTypeRecord>>(
      `/events/${encodeURIComponent(eventId)}/tickets/${encodeURIComponent(ticketId)}`,
    ),
  );
}

/* ------------------- Endpoint backend: Ticket (organizer) ----------------- */

/** POST /api/v1/organizer/events/:event_id/tickets */
export async function createTicket(
  eventId: string,
  payload: CreateTicketPayload,
): Promise<TicketTypeRecord> {
  return unwrap(
    await api.post<ApiResponse<TicketTypeRecord>>(
      `/organizer/events/${encodeURIComponent(eventId)}/tickets`,
      payload,
    ),
  );
}

/** GET /api/v1/organizer/events/:event_id/tickets */
export async function listOrganizerTickets(
  eventId: string,
): Promise<TicketTypeRecord[]> {
  return unwrap(
    await api.get<ApiResponse<TicketTypeRecord[]>>(
      `/organizer/events/${encodeURIComponent(eventId)}/tickets`,
    ),
  );
}

/** GET /api/v1/organizer/events/:event_id/tickets/:id */
export async function getOrganizerTicket(
  eventId: string,
  ticketId: string,
): Promise<TicketTypeRecord> {
  return unwrap(
    await api.get<ApiResponse<TicketTypeRecord>>(
      `/organizer/events/${encodeURIComponent(eventId)}/tickets/${encodeURIComponent(ticketId)}`,
    ),
  );
}

/** PUT /api/v1/organizer/events/:event_id/tickets/:id */
export async function updateTicket(
  eventId: string,
  ticketId: string,
  payload: UpdateTicketPayload,
): Promise<TicketTypeRecord> {
  return unwrap(
    await api.put<ApiResponse<TicketTypeRecord>>(
      `/organizer/events/${encodeURIComponent(eventId)}/tickets/${encodeURIComponent(ticketId)}`,
      payload,
    ),
  );
}

/** DELETE /api/v1/organizer/events/:event_id/tickets/:id */
export async function deleteTicket(eventId: string, ticketId: string): Promise<void> {
  await api.delete(
    `/organizer/events/${encodeURIComponent(eventId)}/tickets/${encodeURIComponent(ticketId)}`,
  );
}

/** GET /api/v1/admin/events/:event_id/tickets */
export async function listAdminTickets(
  eventId: string,
): Promise<TicketTypeRecord[]> {
  return unwrap(
    await api.get<ApiResponse<TicketTypeRecord[]>>(
      `/admin/events/${encodeURIComponent(eventId)}/tickets`,
    ),
  );
}
