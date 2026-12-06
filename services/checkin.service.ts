import { api, buildQuery, unwrap, type QueryParams } from "@/lib/api";
import type { ApiResponse, Paginated } from "@/types/api";
import type { CheckIn, CheckInResult } from "@/types/checkin";

/* --------------------------- Backend wire types -------------------------- */

interface ApiVenueSummary {
  id: string;
  name: string;
  address: string;
  city: string;
  capacity?: number | null;
}

interface ApiGateEvent {
  id: string;
  title: string;
  start_at: string;
  end_at: string;
  venue?: ApiVenueSummary | null;
}

interface ApiCheckInTicket {
  code: string;
  ticket_name: string;
  status: string;
  used_at?: string | null;
}

interface ApiCheckInResult {
  result: string;
  message: string;
  ticket?: ApiCheckInTicket | null;
}

interface ApiGateSummary {
  tickets_total: number;
  checked_in: number;
  remaining: number;
  void_count: number;
}

interface ApiCheckInHistory {
  id: string;
  ticket_id: string;
  event_id: string;
  staff_user_id: string;
  method: string;
  ticket_code: string;
  ticket_name: string;
  checked_in_at: string;
}

export interface GateEvent {
  id: string;
  title: string;
  startAt: string;
  endAt: string;
  venueName?: string;
  city?: string;
}

export interface GateTicketPreview {
  code: string;
  ticketName: string;
  status: string;
  usedAt?: string;
}

export interface TicketScanVerification {
  result: CheckInResult;
  message: string;
  gate: string;
  at: string;
  ticket?: GateTicketPreview;
}

/** Hasil gate selain `valid`/`already_used` ditampilkan sebagai invalid di UI. */
function toCheckInResult(result: string): CheckInResult {
  if (result === "valid") return "valid";
  if (result === "already_used") return "duplicate";
  return "invalid";
}

function toGateEvent(item: ApiGateEvent): GateEvent {
  return {
    id: item.id,
    title: item.title,
    startAt: item.start_at,
    endAt: item.end_at,
    venueName: item.venue?.name,
    city: item.venue?.city,
  };
}

function toVerification(item: ApiCheckInResult): TicketScanVerification {
  return {
    result: toCheckInResult(item.result),
    message: item.message,
    gate: "Gate check-in",
    at: new Date().toISOString(),
    ticket: item.ticket
      ? {
          code: item.ticket.code,
          ticketName: item.ticket.ticket_name,
          status: item.ticket.status,
          usedAt: item.ticket.used_at ?? undefined,
        }
      : undefined,
  };
}

function toCheckIn(item: ApiCheckInHistory, eventTitle = ""): CheckIn {
  return {
    id: item.id,
    ticketId: item.ticket_id,
    eventId: item.event_id,
    eventTitle,
    holderName: item.ticket_code,
    gate: item.method,
    staffName: item.staff_user_id,
    result: "valid",
    at: item.checked_in_at,
  };
}

/* ------------------------------ Gate events ------------------------------ */

export async function getGateEvents(): Promise<GateEvent[]> {
  const response = await api.get<ApiResponse<ApiGateEvent[]>>("/gate/events");
  return (unwrap(response) ?? []).map(toGateEvent);
}

export async function scanTicketQr(
  eventId: string,
  qrPayload: string,
): Promise<TicketScanVerification> {
  const response = await api.post<ApiResponse<ApiCheckInResult>>(
    `/gate/events/${encodeURIComponent(eventId)}/scan`,
    { qr_payload: qrPayload },
  );
  return toVerification(unwrap(response)!);
}

export async function checkInByCode(
  eventId: string,
  code: string,
): Promise<TicketScanVerification> {
  const response = await api.post<ApiResponse<ApiCheckInResult>>(
    `/gate/events/${encodeURIComponent(eventId)}/check-in/code`,
    { code },
  );
  return toVerification(unwrap(response)!);
}

export async function getCheckInSummary(eventId: string): Promise<{
  valid: number;
  duplicate: number;
  invalid: number;
  total: number;
}> {
  const response = await api.get<ApiResponse<ApiGateSummary>>(
    `/gate/events/${encodeURIComponent(eventId)}/summary`,
  );
  const data = unwrap(response)!;
  return {
    valid: data.checked_in,
    duplicate: 0,
    invalid: data.void_count,
    total: data.tickets_total,
  };
}

export interface GetCheckInsParams {
  page?: number;
  limit?: number;
}

export async function getCheckIns(
  eventId: string,
  params: GetCheckInsParams = {},
): Promise<CheckIn[]> {
  const query: QueryParams = { page: params.page, limit: params.limit };
  const response = await api.get<ApiResponse<Paginated<ApiCheckInHistory>>>(
    `/gate/events/${encodeURIComponent(eventId)}/check-ins${buildQuery(query)}`,
  );
  return (unwrap(response)?.items ?? []).map((item) => toCheckIn(item));
}
