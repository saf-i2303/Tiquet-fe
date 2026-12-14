import { ApiError, api, unwrap } from "@/lib/api";
import type { ApiPayResponse, ApiPaymentStatus } from "@/services/payment.service";
import { fetchEventMeta, mapApiOrder } from "@/services/order.service";
import { toTicket, type ApiTicket } from "@/services/ticketServices";
import type { ApiResponse, Paginated } from "@/types/api";
import type { ApiOrder, ListOrdersParams, Order } from "@/types/order";
import type { Ticket } from "@/types/ticket";

/* --------------------------- Backend wire types -------------------------- */

export interface GuestCreateOrderInput {
  name: string;
  email: string;
  items: { ticketTypeId: string; qty: number }[];
}

export interface GuestCheckoutResponse {
  order: ApiOrder;
  checkout_token: string;
}

export interface GuestVerificationSession {
  access_token: string;
  token_type: string;
  expires_at: string;
}

export interface GuestAccessParams {
  status?: string;
  page?: number;
  limit?: number;
}

/* ------------------------------- Storage --------------------------------- */

const CHECKOUT_TOKEN_PREFIX = "tiketku_guest_checkout:";
const GUEST_SESSION_KEY = "tiketku_guest_session";
const GUEST_EMAIL_KEY = "tiketku_guest_email";

/** Token tamu disimpan di sessionStorage agar tidak tercampur sesi akun. */
function storage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

function rememberCheckoutToken(orderId: string, token: string): void {
  try {
    storage()?.setItem(`${CHECKOUT_TOKEN_PREFIX}${orderId}`, token);
  } catch {
    // Storage bisa diblokir; checkout tetap berjalan selama halaman tidak dimuat ulang.
  }
}

export function getGuestCheckoutToken(orderId: string): string | null {
  try {
    return storage()?.getItem(`${CHECKOUT_TOKEN_PREFIX}${orderId}`) ?? null;
  } catch {
    return null;
  }
}

export function getGuestSession(): GuestVerificationSession | null {
  try {
    const raw = storage()?.getItem(GUEST_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GuestVerificationSession;
    if (!parsed?.access_token) return null;
    if (parsed.expires_at && new Date(parsed.expires_at).getTime() <= Date.now()) {
      storage()?.removeItem(GUEST_SESSION_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function saveGuestSession(session: GuestVerificationSession): void {
  try {
    storage()?.setItem(GUEST_SESSION_KEY, JSON.stringify(session));
  } catch {
    // Sesi tetap dipakai pada halaman ini meski sessionStorage diblokir.
  }
}

export function clearGuestSession(): void {
  try {
    storage()?.removeItem(GUEST_SESSION_KEY);
  } catch {
    // Diabaikan.
  }
}

export function hasGuestSession(): boolean {
  return getGuestSession() !== null;
}

export function getGuestEmail(): string {
  try {
    return storage()?.getItem(GUEST_EMAIL_KEY) ?? "";
  } catch {
    return "";
  }
}

function saveGuestEmail(email: string): void {
  try {
    storage()?.setItem(GUEST_EMAIL_KEY, email);
  } catch {
    // Diabaikan.
  }
}

/* ------------------------------- Helpers --------------------------------- */

function authOptions(token: string) {
  return {
    skipAuth: true,
    headers: { Authorization: `Bearer ${token}` },
  } as const;
}

function sessionToken(): string {
  const session = getGuestSession();
  if (!session) {
    throw new ApiError(
      "Sesi tamu tidak aktif. Minta tautan verifikasi lewat email.",
      401,
    );
  }
  return session.access_token;
}

/** Checkout token khusus order, atau token sesi email terverifikasi. */
function orderToken(orderId: string): string {
  const checkoutToken = getGuestCheckoutToken(orderId);
  if (checkoutToken) return checkoutToken;
  return sessionToken();
}

let idempotencySequence = 0;
const idempotencyKeys = new Map<string, string>();

function createIdempotencyKey(): string {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  idempotencySequence += 1;
  const bytes = new Uint8Array(16);
  if (typeof globalThis.crypto?.getRandomValues === "function") {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = (Date.now() + i + idempotencySequence) % 256;
    }
  }
  // RFC 4122 versi 4.
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function idempotencyScope(input: GuestCreateOrderInput): string {
  const items = input.items
    .map((item) => `${item.ticketTypeId}:${item.qty}`)
    .sort()
    .join(",");
  return `${input.name.trim().toLowerCase()}|${input.email.trim().toLowerCase()}|${items}`;
}

function mapGuestTicket(item: ApiTicket): Ticket {
  return toTicket(item, getGuestEmail() || "Tamu");
}

/* --------------------------- Checkout tamu ------------------------------- */

/** POST /guest/orders — membuat reservasi tanpa akun. */
export async function createGuestOrder(
  input: GuestCreateOrderInput,
): Promise<GuestCheckoutResponse> {
  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  const scope = idempotencyScope({ ...input, name, email });
  const idempotencyKey = idempotencyKeys.get(scope) ?? createIdempotencyKey();
  idempotencyKeys.set(scope, idempotencyKey);

  const envelope = await api.post<ApiResponse<GuestCheckoutResponse>>(
    "/guest/orders",
    {
      name,
      email,
      items: input.items.map((item) => ({
        ticket_type_id: item.ticketTypeId,
        quantity: item.qty,
      })),
    },
    { skipAuth: true, headers: { "Idempotency-Key": idempotencyKey } },
  );
  idempotencyKeys.delete(scope);

  const data = unwrap(envelope);
  rememberCheckoutToken(data.order.id, data.checkout_token);
  saveGuestEmail(email);
  return data;
}

/** GET /guest/orders/:id — checkout token masih berlaku sampai 24 jam setelah batas bayar. */
export async function getGuestOrder(orderId: string): Promise<Order> {
  const envelope = await api.get<ApiResponse<ApiOrder>>(
    `/guest/orders/${encodeURIComponent(orderId)}`,
    undefined,
    authOptions(orderToken(orderId)),
  );
  const data = unwrap(envelope);
  const eventMeta = await fetchEventMeta(data.event_id);
  return mapApiOrder(data, null, eventMeta);
}

/** GET /guest/orders/:id/tickets — butuh sesi email terverifikasi. */
export async function getGuestOrderTickets(orderId: string): Promise<Ticket[]> {
  const envelope = await api.get<ApiResponse<ApiTicket[]>>(
    `/guest/orders/${encodeURIComponent(orderId)}/tickets`,
    undefined,
    authOptions(sessionToken()),
  );
  return (unwrap(envelope) ?? []).map(mapGuestTicket);
}

/** POST /guest/orders/:id/pay — membuat Snap token/redirect Midtrans. */
export async function payGuestOrder(orderId: string): Promise<ApiPayResponse> {
  const envelope = await api.post<ApiResponse<ApiPayResponse>>(
    `/guest/orders/${encodeURIComponent(orderId)}/pay`,
    undefined,
    authOptions(orderToken(orderId)),
  );
  return unwrap(envelope)!;
}

/** GET /guest/orders/:id/payment — 404 selama pembayaran belum dibuat. */
export async function getGuestPaymentStatus(
  orderId: string,
): Promise<ApiPaymentStatus | undefined> {
  try {
    const envelope = await api.get<ApiResponse<ApiPaymentStatus>>(
      `/guest/orders/${encodeURIComponent(orderId)}/payment`,
      undefined,
      authOptions(orderToken(orderId)),
    );
    return unwrap(envelope);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return undefined;
    throw error;
  }
}

/** POST /guest/orders/:id/cancel — membatalkan order pending milik tamu. */
export async function cancelGuestOrder(orderId: string): Promise<Order> {
  const envelope = await api.post<ApiResponse<ApiOrder>>(
    `/guest/orders/${encodeURIComponent(orderId)}/cancel`,
    undefined,
    authOptions(orderToken(orderId)),
  );
  return mapApiOrder(unwrap(envelope), null);
}

/* ---------------------- Akses email dan Tiket Saya ----------------------- */

/** POST /guest/verification/request — selalu 202 untuk email valid. */
export async function requestGuestVerification(email: string): Promise<void> {
  const normalized = email.trim().toLowerCase();
  await api.post(
    "/guest/verification/request",
    { email: normalized },
    { skipAuth: true },
  );
  saveGuestEmail(normalized);
}

/** POST /guest/verification/verify — menukar tautan email dengan sesi tamu. */
export async function verifyGuestEmail(
  challengeId: string,
  token: string,
): Promise<GuestVerificationSession> {
  const envelope = await api.post<ApiResponse<GuestVerificationSession>>(
    "/guest/verification/verify",
    { challenge_id: challengeId, token },
    { skipAuth: true },
  );
  const session = unwrap(envelope);
  saveGuestSession(session);
  return session;
}

/** GET /guest/orders — riwayat pesanan untuk email terverifikasi. */
export async function listGuestOrders(
  params: ListOrdersParams = {},
): Promise<{ items: Order[]; pagination: Paginated<ApiOrder>["pagination"] }> {
  const envelope = await api.get<ApiResponse<Paginated<ApiOrder>>>(
    "/guest/orders",
    { status: params.status, page: params.page, limit: params.limit },
    authOptions(sessionToken()),
  );
  const data = unwrap(envelope);
  return {
    items: data.items.map((item) => mapApiOrder(item, null)),
    pagination: data.pagination,
  };
}

/** GET /guest/tickets — e-ticket yang sudah terbit untuk email terverifikasi. */
export async function listGuestTickets(
  params: GuestAccessParams = {},
): Promise<{ items: Ticket[]; pagination: Paginated<ApiTicket>["pagination"] }> {
  const envelope = await api.get<ApiResponse<Paginated<ApiTicket>>>(
    "/guest/tickets",
    { status: params.status, page: params.page, limit: params.limit },
    authOptions(sessionToken()),
  );
  const data = unwrap(envelope);
  return {
    items: data.items.map(mapGuestTicket),
    pagination: data.pagination,
  };
}

/** GET /guest/tickets/:id — detail satu e-ticket tamu. */
export async function getGuestTicket(id: string): Promise<Ticket | undefined> {
  try {
    const envelope = await api.get<ApiResponse<ApiTicket>>(
      `/guest/tickets/${encodeURIComponent(id)}`,
      undefined,
      authOptions(sessionToken()),
    );
    const data = unwrap(envelope);
    return data ? mapGuestTicket(data) : undefined;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return undefined;
    throw error;
  }
}
