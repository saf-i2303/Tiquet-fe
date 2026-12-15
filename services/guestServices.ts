import { api, unwrap, type QueryParams } from "@/lib/api";
import type { ApiResponse, Paginated } from "@/types/api";

/* --------------------------- Backend wire types -------------------------- */

export interface GuestOrderItem {
  ticket_type_id: string;
  ticket_name: string;
  unit_price: number;
  quantity: number;
  subtotal: number;
}

export interface GuestOrder {
  id: string;
  event_id: string;
  event_title: string;
  status: "pending" | "paid" | "expired" | "cancelled" | string;
  subtotal: number;
  platform_fee: number;
  tax: number;
  total: number;
  currency: string;
  expires_at: string;
  paid_at?: string | null;
  cancelled_at?: string | null;
  created_at: string;
  items: GuestOrderItem[];
}

export interface GuestCheckoutResponse {
  order: GuestOrder;
  checkout_token: string;
}

export interface GuestPaymentResponse {
  payment_id: string;
  order_id: string;
  gateway_order_id?: string;
  snap_token?: string;
  redirect_url?: string;
  amount: number;
  currency: string;
  status: string;
  payment_type?: string | null;
  paid_at?: string | null;
}

export interface GuestTicket {
  id: string;
  order_id: string;
  event_id: string;
  event_title: string;
  event_start_at?: string | null;
  event_end_at?: string | null;
  venue_name?: string | null;
  venue_city?: string | null;
  ticket_type_id: string;
  ticket_name: string;
  code: string;
  qr_payload?: string;
  status: "active" | "used" | "void" | string;
  issued_at?: string;
  used_at?: string | null;
}

export interface GuestVerificationResponse {
  access_token: string;
  expires_at?: string;
  email?: string;
}

export interface CreateGuestOrderPayload {
  name: string;
  email: string;
  items: { ticket_type_id: string; quantity: number }[];
}

/* ------------------------- Private session storage ----------------------- */

const CHECKOUT_TOKEN_PREFIX = "tiquet:guest:checkout-token:";
const CHECKOUT_EMAIL_PREFIX = "tiquet:guest:checkout-email:";
const LAST_CHECKOUT_EMAIL_KEY = "tiquet:guest:last-checkout-email";
const SESSION_TOKEN_KEY = "tiquet:guest:session-token";
const SESSION_EMAIL_KEY = "tiquet:guest:session-email";
const SELECTION_DRAFT_PREFIX = "tiquet:ticket-selection:";
const IDEMPOTENCY_PREFIX = "tiquet:guest:idempotency:";

export function saveGuestCheckoutToken(orderId: string, token: string): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(`${CHECKOUT_TOKEN_PREFIX}${orderId}`, token);
  } catch {
    // Ignore restricted storage environments.
  }
}

export function getGuestCheckoutToken(orderId: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage.getItem(`${CHECKOUT_TOKEN_PREFIX}${orderId}`);
  } catch {
    return null;
  }
}

export function saveGuestCheckoutEmail(orderId: string, email: string): void {
  if (typeof window === "undefined") return;
  const clean = email.trim().toLowerCase();
  if (!clean) return;
  try {
    window.sessionStorage.setItem(`${CHECKOUT_EMAIL_PREFIX}${orderId}`, clean);
    window.sessionStorage.setItem(LAST_CHECKOUT_EMAIL_KEY, clean);
  } catch {
    // Ignore restricted storage environments.
  }
}

export function getGuestCheckoutEmail(orderId?: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    if (orderId) {
      const byOrder = window.sessionStorage.getItem(`${CHECKOUT_EMAIL_PREFIX}${orderId}`);
      if (byOrder) return byOrder;
    }
    return window.sessionStorage.getItem(LAST_CHECKOUT_EMAIL_KEY);
  } catch {
    return null;
  }
}

export function saveGuestSessionToken(token: string, email?: string): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(SESSION_TOKEN_KEY, token);
    if (email) window.sessionStorage.setItem(SESSION_EMAIL_KEY, email);
  } catch {
    // Ignore restricted storage environments.
  }
}

export function getGuestSessionToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage.getItem(SESSION_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function getGuestSessionEmail(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage.getItem(SESSION_EMAIL_KEY);
  } catch {
    return null;
  }
}

export function clearGuestSessionToken(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(SESSION_TOKEN_KEY);
    window.sessionStorage.removeItem(SESSION_EMAIL_KEY);
  } catch {
    // Ignore restricted storage environments.
  }
}

export function saveTicketSelectionDraft(
  eventId: string,
  quantities: Record<string, number>,
): void {
  if (typeof window === "undefined") return;
  try {
    const clean = Object.fromEntries(
      Object.entries(quantities).filter(([, qty]) => qty > 0),
    );
    if (Object.keys(clean).length === 0) {
      window.sessionStorage.removeItem(`${SELECTION_DRAFT_PREFIX}${eventId}`);
      return;
    }
    window.sessionStorage.setItem(
      `${SELECTION_DRAFT_PREFIX}${eventId}`,
      JSON.stringify(clean),
    );
  } catch {
    // Ignore restricted storage environments.
  }
}

export function loadTicketSelectionDraft(eventId: string): Record<string, number> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.sessionStorage.getItem(`${SELECTION_DRAFT_PREFIX}${eventId}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return Object.fromEntries(
      Object.entries(parsed)
        .map(([id, value]) => [id, Number(value)] as const)
        .filter(([, qty]) => Number.isInteger(qty) && qty > 0),
    );
  } catch {
    return {};
  }
}

export function clearTicketSelectionDraft(eventId: string): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(`${SELECTION_DRAFT_PREFIX}${eventId}`);
  } catch {
    // Ignore restricted storage environments.
  }
}

/**
 * Reuse Idempotency-Key (UUID v4) only when name, email, and items are identical.
 */
export function getOrCreateGuestIdempotencyKey(payload: CreateGuestOrderPayload): string {
  const fingerprint = JSON.stringify({
    name: payload.name.trim(),
    email: payload.email.trim().toLowerCase(),
    items: [...payload.items]
      .sort((a, b) => a.ticket_type_id.localeCompare(b.ticket_type_id))
      .map((item) => ({ id: item.ticket_type_id, q: item.quantity })),
  });
  const storageKey = `${IDEMPOTENCY_PREFIX}${fingerprint}`;
  if (typeof window !== "undefined") {
    try {
      const existing = window.sessionStorage.getItem(storageKey);
      if (existing) return existing;
      const fresh = crypto.randomUUID();
      window.sessionStorage.setItem(storageKey, fresh);
      return fresh;
    } catch {
      // Fallback below.
    }
  }
  return crypto.randomUUID();
}

export function clearGuestIdempotencyKey(payload: CreateGuestOrderPayload): void {
  if (typeof window === "undefined") return;
  const fingerprint = JSON.stringify({
    name: payload.name.trim(),
    email: payload.email.trim().toLowerCase(),
    items: [...payload.items]
      .sort((a, b) => a.ticket_type_id.localeCompare(b.ticket_type_id))
      .map((item) => ({ id: item.ticket_type_id, q: item.quantity })),
  });
  try {
    window.sessionStorage.removeItem(`${IDEMPOTENCY_PREFIX}${fingerprint}`);
  } catch {
    // Ignore restricted storage environments.
  }
}

/* ----------------------------- API endpoints ----------------------------- */

function guestAuthHeaders(token: string): Record<string, string> {
  return { Authorization: `Bearer ${token}` };
}

/** POST /api/v1/guest/orders */
export async function createGuestOrder(
  payload: CreateGuestOrderPayload,
  idempotencyKey: string,
): Promise<GuestCheckoutResponse> {
  const response = await api.post<ApiResponse<GuestCheckoutResponse>>(
    "/guest/orders",
    payload,
    {
      skipAuth: true,
      headers: { "Idempotency-Key": idempotencyKey },
    },
  );
  return unwrap(response);
}

/** GET /api/v1/guest/orders/:id */
export async function getGuestOrder(
  orderId: string,
  token: string,
): Promise<GuestOrder> {
  const response = await api.get<ApiResponse<GuestOrder>>(
    `/guest/orders/${encodeURIComponent(orderId)}`,
    undefined,
    { skipAuth: true, headers: guestAuthHeaders(token) },
  );
  return unwrap(response);
}

/** POST /api/v1/guest/orders/:id/pay */
export async function payGuestOrder(
  orderId: string,
  token: string,
): Promise<GuestPaymentResponse> {
  const response = await api.post<ApiResponse<GuestPaymentResponse>>(
    `/guest/orders/${encodeURIComponent(orderId)}/pay`,
    undefined,
    { skipAuth: true, headers: guestAuthHeaders(token) },
  );
  return unwrap(response);
}

/** GET /api/v1/guest/orders/:id/payment */
export async function getGuestOrderPayment(
  orderId: string,
  token: string,
): Promise<GuestPaymentResponse> {
  const response = await api.get<ApiResponse<GuestPaymentResponse>>(
    `/guest/orders/${encodeURIComponent(orderId)}/payment`,
    undefined,
    { skipAuth: true, headers: guestAuthHeaders(token) },
  );
  return unwrap(response);
}

/** POST /api/v1/guest/orders/:id/cancel */
export async function cancelGuestOrder(
  orderId: string,
  token: string,
): Promise<GuestOrder> {
  const response = await api.post<ApiResponse<GuestOrder>>(
    `/guest/orders/${encodeURIComponent(orderId)}/cancel`,
    undefined,
    { skipAuth: true, headers: guestAuthHeaders(token) },
  );
  return unwrap(response);
}

/** POST /api/v1/guest/verification/request */
export async function requestGuestVerification(email: string): Promise<void> {
  await api.post<ApiResponse<unknown>>(
    "/guest/verification/request",
    { email: email.trim() },
    { skipAuth: true },
  );
}

/** POST /api/v1/guest/verification/verify */
export async function verifyGuestChallenge(
  challengeId: string,
  token: string,
): Promise<GuestVerificationResponse> {
  const response = await api.post<ApiResponse<GuestVerificationResponse>>(
    "/guest/verification/verify",
    { challenge_id: challengeId.trim(), token: token.trim() },
    { skipAuth: true },
  );
  return unwrap(response);
}

/** GET /api/v1/guest/orders */
export async function listGuestOrders(
  token: string,
  params: { status?: string; page?: number; limit?: number } = {},
): Promise<Paginated<GuestOrder>> {
  const response = await api.get<ApiResponse<Paginated<GuestOrder>>>(
    "/guest/orders",
    { page: params.page ?? 1, limit: params.limit ?? 20, status: params.status } as QueryParams,
    { skipAuth: true, headers: guestAuthHeaders(token) },
  );
  return unwrap(response);
}

/** GET /api/v1/guest/tickets */
export async function listGuestTickets(
  token: string,
  params: { status?: string; page?: number; limit?: number } = {},
): Promise<Paginated<GuestTicket>> {
  const response = await api.get<ApiResponse<Paginated<GuestTicket>>>(
    "/guest/tickets",
    { page: params.page ?? 1, limit: params.limit ?? 20, status: params.status } as QueryParams,
    { skipAuth: true, headers: guestAuthHeaders(token) },
  );
  return unwrap(response);
}

/** GET /api/v1/guest/tickets/:id */
export async function getGuestTicket(
  ticketId: string,
  token: string,
): Promise<GuestTicket> {
  const response = await api.get<ApiResponse<GuestTicket>>(
    `/guest/tickets/${encodeURIComponent(ticketId)}`,
    undefined,
    { skipAuth: true, headers: guestAuthHeaders(token) },
  );
  return unwrap(response);
}

/** GET /api/v1/guest/orders/:id/tickets */
export async function getGuestOrderTickets(
  orderId: string,
  token: string,
): Promise<GuestTicket[]> {
  const response = await api.get<ApiResponse<GuestTicket[]>>(
    `/guest/orders/${encodeURIComponent(orderId)}/tickets`,
    undefined,
    { skipAuth: true, headers: guestAuthHeaders(token) },
  );
  return unwrap(response) ?? [];
}
