import { api, unwrap, type QueryParams } from "@/lib/api";
import type { ApiResponse, Paginated } from "@/types/api";
import type { Refund } from "@/types/refund";
import { getUsers } from "@/services/adminServices";
import type { User } from "@/types/user";

/* --------------------------- Backend wire types -------------------------- */

interface ApiRefundHistory {
  id: string;
  refund_id: string;
  status: string;
  actor_id?: string | null;
  note?: string | null;
  created_at: string;
}

interface ApiRefund {
  id: string;
  order_id: string;
  user_id: string;
  amount: number;
  reason: string;
  status: string;
  rejection_reason?: string | null;
  gateway_refund_id?: string | null;
  created_at: string;
  updated_at?: string;
  history?: ApiRefundHistory[];
}

export interface ApiRefundableOrder {
  id: string;
  user_id: string;
  total: number;
  status: string;
  payment_id?: string | null;
}

export interface GetRefundsParams {
  status?: string;
  q?: string;
  page?: number;
  limit?: number;
}

/** Status pada UI memakai `refunded`, backend memakai `processed`. */
function toRefundStatus(status: string): Refund["status"] {
  if (status === "refunded" || status === "processed") return "refunded";
  if (status === "approved") return "approved";
  if (status === "rejected") return "rejected";
  return "requested";
}

/** Filter UI diterjemahkan kembali ke nilai status backend. */
function toWireStatus(status?: string): string | undefined {
  if (status === "refunded") return "processed";
  if (status === "requested" || status === "approved" || status === "rejected") return status;
  return undefined;
}

function toQuery(params: GetRefundsParams): QueryParams {
  return {
    status: toWireStatus(params.status),
    q: params.q,
    page: params.page,
    limit: params.limit,
  };
}

export interface RefundRecord extends Refund {
  rejectionReason?: string;
}

function toRefund(item: ApiRefund): RefundRecord {
  const resolvedAt = [...(item.history ?? [])]
    .reverse()
    .find(
      (entry) =>
        entry.status === "approved" ||
        entry.status === "rejected" ||
        entry.status === "processed",
    )?.created_at;

  return {
    id: item.id,
    orderId: item.order_id,
    customerId: item.user_id,
    customerName: "",
    organizerName: "",
    amount: item.amount,
    reason: item.reason,
    status: toRefundStatus(item.status),
    requestedAt: item.created_at,
    resolvedAt,
    rejectionReason: item.rejection_reason ?? undefined,
  };
}

/* ------------------------------- Customer -------------------------------- */

export async function getRefundableOrders(): Promise<ApiRefundableOrder[]> {
  const response = await api.get<ApiResponse<ApiRefundableOrder[]>>("/refunds/eligible-orders");
  return unwrap(response) ?? [];
}

export async function createRefund(input: { orderId: string; reason: string }): Promise<RefundRecord> {
  const response = await api.post<ApiResponse<ApiRefund>>("/refunds", {
    order_id: input.orderId,
    reason: input.reason,
  });
  return toRefund(unwrap(response)!);
}

export async function getMyRefunds(params: GetRefundsParams = {}): Promise<RefundRecord[]> {
  const response = await api.get<ApiResponse<Paginated<ApiRefund>>>(
    "/refunds",
    toQuery(params),
  );
  return (unwrap(response)?.items ?? []).map(toRefund);
}

export async function getMyRefundById(id: string): Promise<RefundRecord | undefined> {
  const response = await api.get<ApiResponse<ApiRefund>>(`/refunds/${encodeURIComponent(id)}`);
  const data = unwrap(response);
  return data ? toRefund(data) : undefined;
}

/* --------------------------------- Admin --------------------------------- */

export async function getRefunds(params: GetRefundsParams = {}): Promise<RefundRecord[]> {
  const [response, users] = await Promise.all([
    api.get<ApiResponse<Paginated<ApiRefund>>>("/admin/refunds", toQuery(params)),
    getUsers({ limit: 100 }).catch(() => [] as User[]),
  ]);
  const usersById = new Map(users.map((user) => [user.id, user] as const));
  return (unwrap(response)?.items ?? []).map((item) => {
    const refund = toRefund(item);
    const customer = usersById.get(item.user_id);
    return customer
      ? { ...refund, customerName: customer.name }
      : refund;
  });
}

export async function getRefundById(id: string): Promise<RefundRecord | undefined> {
  const response = await api.get<ApiResponse<ApiRefund>>(
    `/admin/refunds/${encodeURIComponent(id)}`,
  );
  const data = unwrap(response);
  return data ? toRefund(data) : undefined;
}

export async function approveRefund(id: string): Promise<Refund> {
  const response = await api.post<ApiResponse<ApiRefund>>(
    `/admin/refunds/${encodeURIComponent(id)}/approve`,
  );
  return toRefund(unwrap(response)!);
}

export async function rejectRefund(id: string, reason: string): Promise<Refund> {
  const response = await api.post<ApiResponse<ApiRefund>>(
    `/admin/refunds/${encodeURIComponent(id)}/reject`,
    { reason },
  );
  return toRefund(unwrap(response)!);
}

export async function processRefund(
  id: string,
  gatewayRefundId?: string,
): Promise<Refund> {
  const response = await api.post<ApiResponse<ApiRefund>>(
    `/admin/refunds/${encodeURIComponent(id)}/process`,
    gatewayRefundId ? { gateway_refund_id: gatewayRefundId } : {},
  );
  return toRefund(unwrap(response)!);
}

export async function getRefundStats(): Promise<{
  total: number;
  requested: number;
  inProgress: number;
  completed: number;
  rejected: number;
}> {
  const items = await getRefunds({ page: 1, limit: 100 });
  return {
    total: items.length,
    requested: items.filter((item) => item.status === "requested").length,
    inProgress: items.filter((item) => item.status === "approved").length,
    completed: items.filter((item) => item.status === "refunded").length,
    rejected: items.filter((item) => item.status === "rejected").length,
  };
}
