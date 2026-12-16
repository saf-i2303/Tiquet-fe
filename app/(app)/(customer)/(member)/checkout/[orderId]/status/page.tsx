"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { CircleCheck, CircleX, Clock, Landmark, Receipt } from "lucide-react";
import { StatusBadge } from "@/components/shared/status-badge";
import { TicketCard } from "@/components/ticket/ticket-card";
import { Alert } from "@/components/ui/alert";
import { ButtonLink } from "@/components/ui/button-link";
import { Card, CardHeader } from "@/components/ui/card";
import { SectionHeading } from "@/components/ui/section-heading";
import { SummaryRow } from "@/components/ui/summary-row";
import { useAuth } from "@/components/providers/auth-provider";
import { getApiErrorMessage, getUserFromStorage } from "@/lib/api";
import { orderStatusMeta } from "@/lib/constants";
import { requireOwnedOrder } from "@/lib/ownership";
import { PREVIEW_MODE, previewSession } from "@/lib/preview";
import { formatDateTime, formatRupiah } from "@/lib/utils";
import { getOrderById } from "@/services/order.service";
import { getPaymentStatus, type ApiPaymentStatus } from "@/services/payment.service";
import { getTicketsForOrder } from "@/services/ticketServices";
import type { Order } from "@/types/order";
import type { Ticket } from "@/types/ticket";

const stateByStatus = {
  paid: {
    title: "Pembayaran berhasil!",
    description: "E-ticket sudah diterbitkan dan bisa langsung kamu pakai.",
    icon: CircleCheck,
    tone: "text-success",
    alert: "success" as const,
  },
  pending: {
    title: "Menunggu pembayaran",
    description: "Selesaikan pembayaran agar tiket kamu diterbitkan.",
    icon: Clock,
    tone: "text-warning",
    alert: "warning" as const,
  },
  expired: {
    title: "Pembayaran kedaluwarsa",
    description: "Batas waktu pembayaran sudah habis. Silakan buat order baru.",
    icon: Clock,
    tone: "text-muted",
    alert: "warning" as const,
  },
  cancelled: {
    title: "Order dibatalkan",
    description: "Order ini sudah dibatalkan dan tiket tidak diterbitkan.",
    icon: CircleX,
    tone: "text-danger",
    alert: "danger" as const,
  },
};

export default function PaymentStatusPage() {
  const { orderId } = useParams<{ orderId: string }>();
  const { user } = useAuth();
  const session = useMemo(
    () =>
      user ?? getUserFromStorage() ?? (PREVIEW_MODE ? previewSession("customer") : null),
    [user],
  );

  const [foundOrder, setFoundOrder] = useState<Order | undefined>(undefined);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [payment, setPayment] = useState<ApiPaymentStatus | undefined>(undefined);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (!session) return;
    let active = true;

    void (async () => {
      try {
        // Sync live Midtrans status FIRST so backend marks order paid & issues e-tickets
        // before we fetch the order and its tickets.
        const paymentData = await getPaymentStatus(orderId).catch(() => undefined);
        const orderData = await getOrderById(orderId);
        if (!active) return;

        const effectiveOrder =
          orderData &&
          paymentData &&
          (paymentData.status === "paid" || paymentData.status === "settlement") &&
          orderData.status === "pending"
            ? { ...orderData, status: "paid" as const, paidAt: paymentData.paid_at ?? orderData.paidAt }
            : orderData;

        setFoundOrder(effectiveOrder);
        setPayment(paymentData);

        const ticketData =
          effectiveOrder?.status === "paid"
            ? await getTicketsForOrder(effectiveOrder.id).catch(() => [] as Ticket[])
            : [];
        if (!active) return;
        setTickets(ticketData);
        setErrorMsg("");
      } catch (error) {
        if (active) setErrorMsg(getApiErrorMessage(error, "Gagal memuat status pembayaran"));
      } finally {
        if (active) setIsLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [orderId, session]);

  if (isLoading || !session) {
    return (
      <main className="mx-auto w-full max-w-2xl px-4 py-6 sm:px-6">
        <Alert tone="info">Memuat data...</Alert>
      </main>
    );
  }

  const order = requireOwnedOrder(foundOrder, session);

  const state = stateByStatus[order.status] ?? stateByStatus.pending;
  const Icon = state.icon;

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-6 sm:px-6">
      {errorMsg && (
        <Alert tone="danger" className="mb-5">
          {errorMsg}
        </Alert>
      )}

      <Card className="p-6 text-center">
        <Icon className={`mx-auto h-9 w-9 ${state.tone}`} strokeWidth={1.5} />
        <h1 className="type-page mt-3 text-navy-900">{state.title}</h1>
        <p className="mt-1 text-sm text-muted">{state.description}</p>
        <div className="mt-3 flex justify-center">
          <StatusBadge value={order.status} map={orderStatusMeta} />
        </div>

        <div className="mx-auto mt-5 max-w-sm rounded-control bg-canvas p-4 text-left">
          <SummaryRow label="No. Pesanan">
            <span className="font-mono font-bold text-navy-900" title={order.id}>
              ORD-{order.id.slice(0, 8).toUpperCase()}
            </span>
          </SummaryRow>
          <SummaryRow label="Total" className="mt-1">
            {formatRupiah(order.total)}
          </SummaryRow>
          <SummaryRow label="Metode" className="mt-1">
            {payment?.payment_type ?? "Midtrans Snap"}
          </SummaryRow>
          {(payment?.paid_at ?? order.paidAt) && (
            <SummaryRow label="Dibayar" className="mt-1">
              {formatDateTime(payment?.paid_at ?? order.paidAt ?? "")}
            </SummaryRow>
          )}
        </div>

        <div className="mt-5 flex flex-col justify-center gap-2 sm:flex-row">
          {order.status === "pending" ? (
            <ButtonLink href={`/checkout/${order.id}`} size="sm">
              Lanjutkan pembayaran
            </ButtonLink>
          ) : order.status === "paid" ? (
            <ButtonLink href="/tickets" size="sm">
              Buka tiket saya
            </ButtonLink>
          ) : (
            <ButtonLink href="/events" size="sm">
              Cari event lain
            </ButtonLink>
          )}
          <ButtonLink href={`/orders/${order.id}`} variant="outline" size="sm">
            Detail order
          </ButtonLink>
        </div>
      </Card>

      <Card className="mt-4 p-5">
        <CardHeader
          title={
            <span className="flex items-center gap-2">
              {order.status === "paid" ? (
                <Receipt className="h-4 w-4 text-gold-600" />
              ) : (
                <Landmark className="h-4 w-4 text-gold-600" />
              )}
              {order.status === "paid" ? "Detail pembayaran" : "Status pembayaran"}
            </span>
          }
        />

        {payment ? (
          <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
            <div className="min-w-0">
              <dt className="text-xs text-muted">ID pembayaran</dt>
              <dd className="truncate font-mono font-semibold text-navy-900">
                {payment.payment_id}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-xs text-muted">Metode</dt>
              <dd className="truncate font-semibold text-navy-900">
                {payment.payment_type ?? "Midtrans Snap"}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Status gateway</dt>
              <dd className="font-semibold text-navy-900">
                {payment.gateway_status ?? payment.status}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Nominal</dt>
              <dd className="font-semibold text-navy-900">
                {formatRupiah(payment.amount)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Dibayar pada</dt>
              <dd className="font-semibold text-navy-900">
                {payment.paid_at ? formatDateTime(payment.paid_at) : "—"}
              </dd>
            </div>
          </dl>
        ) : (
          <Alert tone="info" className="mt-4">
            Pembayaran belum dimulai atau data pembayaran tidak ditemukan.
          </Alert>
        )}
      </Card>

      {order.status === "paid" && tickets.length > 0 && (
        <section className="mt-6">
          <SectionHeading title="E-ticket kamu" className="mb-3" />
          <div className="space-y-4">
            {tickets.map((ticket) => (
              <TicketCard key={ticket.id} ticket={ticket} />
            ))}
          </div>
        </section>
      )}

      {order.status === "pending" && (
        <Alert tone={state.alert} className="mt-4">
          Order masih menunggu pembayaran sampai {formatDateTime(order.expiresAt)}.
        </Alert>
      )}
    </main>
  );
}
