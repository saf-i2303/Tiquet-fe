import { api, unwrap } from "@/lib/api";
import type { ApiResponse } from "@/types/api";
import type { Payment, PaymentMethod, PaymentStatus } from "@/types/payment";

/* --------------------------- Backend wire types -------------------------- */

export interface ApiPayResponse {
  payment_id: string;
  order_id: string;
  status: string;
  snap_token?: string | null;
  redirect_url?: string | null;
  expires_at?: string | null;
}

export interface ApiPaymentStatus {
  payment_id: string;
  order_id: string;
  status: string;
  gateway_status?: string | null;
  payment_type?: string | null;
  amount: number;
  currency: string;
  paid_at?: string | null;
}

/** Backend juga mengenal `cancelled` dan `needs_refund`. */
function toPaymentStatus(status: string): PaymentStatus {
  if (status === "paid") return "paid";
  if (status === "pending" || status === "needs_refund") return "pending";
  return "failed";
}

export async function initiatePayment(orderId: string): Promise<ApiPayResponse> {
  const response = await api.post<ApiResponse<ApiPayResponse>>(
    `/orders/${encodeURIComponent(orderId)}/pay`,
  );
  return unwrap(response)!;
}

export async function getPaymentStatus(orderId: string): Promise<ApiPaymentStatus> {
  const response = await api.get<ApiResponse<ApiPaymentStatus>>(
    `/orders/${encodeURIComponent(orderId)}/payment`,
  );
  return unwrap(response)!;
}

/**
 * Backend belum menyediakan endpoint daftar metode pembayaran; Midtrans Snap
 * memilih metode di halaman pembayaran. Helper ini sengaja mengembalikan nilai
 * kosong bertipe agar UI tidak memuat data dummy.
 */
export async function getPaymentMethods(): Promise<PaymentMethod[]> {
  return [];
}

export function getPaymentMethodById(_id: string): PaymentMethod | undefined {
  return undefined;
}

export async function getPaymentByOrderId(orderId: string): Promise<Payment | undefined> {
  const status = await getPaymentStatus(orderId);
  return {
    id: status.payment_id,
    orderId: status.order_id,
    methodId: status.payment_type ?? "",
    methodName: status.payment_type ?? "",
    status: toPaymentStatus(status.status),
    amount: status.amount,
    expiresAt: "",
    paidAt: status.paid_at ?? undefined,
  };
}
