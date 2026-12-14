"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { CircleCheck, CircleX, Clock, Landmark, Receipt } from "lucide-react";
import { StatusBadge } from "@/components/shared/status-badge";
import { TicketCard } from "@/components/ticket/ticket-card";
import { Alert } from "@/components/ui/alert";
import { ButtonLink } from "@/components/ui/button-link";
import { Card, CardHeader } from "@/components/ui/card";
import { SectionHeading } from "@/components/ui/section-heading";
import { SummaryRow } from "@/components/ui/summary-row";
import { getApiErrorMessage } from "@/lib/api";
import { orderStatusMeta } from "@/lib/constants";
import { formatDateTime, formatRupiah } from "@/lib/utils";
import {
  getGuestCheckoutToken,
  getGuestOrder,
  getGuestOrderTickets,
  getGuestPaymentStatus,
  getGuestSession,
} from "@/services/guest.service";
import type { ApiPaymentStatus } from "@/services/payment.service";
import type { Order } from "@/types/order";
import type { Ticket } from "@/types/ticket";

const stateByStatus = {
  paid: {
    title: "Pembayaran berhasil!",
    description: "E-ticket dikirim ke email pemesan dan bisa dibuka lewat Tiket Saya tamu.",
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

export default function GuestPaymentStatusPage() {
  const { orderId } = useParams<{ orderId: string }>();

  const [order, setOrder] = useState<Order | undefined>(undefined);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [payment, setPayment] = useState<ApiPaymentStatus | undefined>(undefined);
  const [hasCredential, setHasCredential] = useState(false);
  const [hasSession, setHasSession] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    let active = true;

    void (async () => {
      const session = getGuestSession();
      if (active) setHasSession(session !== null);

      const credential = getGuestCheckoutToken(orderId) || session;
      if (!credential) {
        if (active) setIsLoading(false);
        return;
      }
      if (active) setHasCredential(true);

      try {
        const [orderData, paymentData] = await Promise.all([
          getGuestOrder(orderId),
          getGuestPaymentStatus(orderId).catch(() => undefined),
        ]);
        if (!active) return;
        setOrder(orderData);
        setPayment(paymentData);

        const ticketData =
          orderData?.status === "paid" && session
            ? await getGuestOrderTickets(orderData.id).catch(() => [] as Ticket[])
            : [];
        if (!active) return;
        setTickets(ticketData);
        setErrorMsg("");
      } catch (error) {
        if (active) {
          setErrorMsg(
            getApiErrorMessage(error, "Gagal memuat status pembayaran tamu."),
          );
        }
      } finally {
        if (active) setIsLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [orderId]);

  if (isLoading) {
    return (
      <main className="page-container py-8">
        <Alert tone="info">Memuat status pembayaran...</Alert>
      </main>
    );
  }

  if (!hasCredential) {
    return (
      <main className="page-container py-8">
        <Alert tone="warning" className="mb-4">
          Sesi checkout tamu tidak ditemukan. Minta tautan verifikasi email untuk
          membuka pesanan ini.
        </Alert>
        <ButtonLink href="/guest/access" size="sm">
          Kirim tautan verifikasi
        </ButtonLink>
      </main>
    );
  }

  if (!order) {
    return (
      <main className="page-container py-8">
        {errorMsg && <Alert tone="danger">{errorMsg}</Alert>}
      </main>
    );
  }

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
          <SummaryRow label="Order ID">
            <span className="font-mono">{order.id}</span>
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
            <ButtonLink href={`/guest/checkout/${order.id}`} size="sm">
              Lanjutkan pembayaran
            </ButtonLink>
          ) : order.status === "paid" ? (
            <ButtonLink href="/guest/tickets" size="sm">
              Buka Tiket Saya
            </ButtonLink>
          ) : (
            <ButtonLink href="/events" size="sm">
              Cari event lain
            </ButtonLink>
          )}
          {hasSession ? (
            <ButtonLink href="/guest/tickets" variant="outline" size="sm">
              Daftar e-ticket
            </ButtonLink>
          ) : (
            <ButtonLink href="/guest/access" variant="outline" size="sm">
              Verifikasi email
            </ButtonLink>
          )}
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

      {order.status === "paid" && !hasSession && (
        <Alert tone="info" className="mt-4">
          Verifikasi email untuk membuka e-ticket. Tautan juga dikirim otomatis
          setelah pembayaran dikonfirmasi.
        </Alert>
      )}

      {order.status === "paid" && tickets.length > 0 && (
        <section className="mt-6">
          <SectionHeading title="E-ticket kamu" className="mb-3" />
          <div className="space-y-4">
            {tickets.map((ticket) => (
              <TicketCard
                key={ticket.id}
                ticket={ticket}
                href={`/guest/tickets/${ticket.id}`}
              />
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
