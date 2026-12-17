import { api, unwrap } from "@/lib/api";
import type { ApiResponse } from "@/types/api";

export interface PricingConfig {
  platform_fee: number;
  tax_rate_percent: number;
  currency: string;
}

export interface VoucherRecord {
  id: string;
  organizer_id: string;
  event_id: string;
  code: string;
  discount_type: "percent" | "fixed";
  discount_value: number;
  max_discount?: number | null;
  min_subtotal: number;
  quota: number;
  used_count: number;
  starts_at: string;
  expires_at: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CreateVoucherPayload {
  code: string;
  discount_type: "percent" | "fixed";
  discount_value: number;
  max_discount?: number;
  min_subtotal: number;
  quota: number;
  starts_at: string;
  expires_at: string;
}

export interface ValidateVoucherResult {
  valid: boolean;
  code: string;
  discount_type: "percent" | "fixed";
  discount_value: number;
  discount_amount: number;
  message: string;
}

export interface PublicVoucherItem {
  id: string;
  event_id: string;
  event_title: string;
  organizer_name: string;
  code: string;
  discount_type: "percent" | "fixed";
  discount_value: number;
  max_discount?: number | null;
  min_subtotal: number;
  quota: number;
  used_count: number;
  starts_at: string;
  expires_at: string;
}

export async function listPublicVouchers(): Promise<PublicVoucherItem[]> {
  return unwrap(await api.get<ApiResponse<PublicVoucherItem[]>>("/vouchers/public"));
}

export async function listMyUsedVoucherIds(): Promise<string[]> {
  return unwrap(await api.get<ApiResponse<string[]>>("/vouchers/my-used"));
}

export async function getPricingConfig(): Promise<PricingConfig> {
  return unwrap(await api.get<ApiResponse<PricingConfig>>("/pricing-config"));
}

export async function listEventVouchers(eventId: string): Promise<VoucherRecord[]> {
  return unwrap(
    await api.get<ApiResponse<VoucherRecord[]>>(
      `/organizer/events/${encodeURIComponent(eventId)}/vouchers`,
    ),
  );
}

export async function createEventVoucher(
  eventId: string,
  payload: CreateVoucherPayload,
): Promise<VoucherRecord> {
  return unwrap(
    await api.post<ApiResponse<VoucherRecord>>(
      `/organizer/events/${encodeURIComponent(eventId)}/vouchers`,
      payload,
    ),
  );
}

export async function toggleEventVoucher(
  eventId: string,
  voucherId: string,
): Promise<VoucherRecord> {
  return unwrap(
    await api.patch<ApiResponse<VoucherRecord>>(
      `/organizer/events/${encodeURIComponent(eventId)}/vouchers/${encodeURIComponent(voucherId)}/toggle`,
    ),
  );
}

export async function deleteEventVoucher(
  eventId: string,
  voucherId: string,
): Promise<void> {
  await api.delete(
    `/organizer/events/${encodeURIComponent(eventId)}/vouchers/${encodeURIComponent(voucherId)}`,
  );
}

export async function validateVoucherForCustomer(
  eventId: string,
  code: string,
  subtotal: number,
): Promise<ValidateVoucherResult> {
  return unwrap(
    await api.post<ApiResponse<ValidateVoucherResult>>("/vouchers/validate", {
      event_id: eventId,
      code: code.trim().toUpperCase(),
      subtotal,
    }),
  );
}
