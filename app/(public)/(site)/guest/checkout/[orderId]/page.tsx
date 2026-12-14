"use client";

import { useEffect, useState } from "react";
import Script from "next/script";
import { useParams, useRouter } from "next/navigation";
import { CreditCard } from "lucide-react";
import { StatusBadge } from "@/components/shared/status-badge";
import { Alert } from "@/components/ui/alert";
import { BenefitList } from "@/components/ui/benefit-list";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { Card, CardHeader } from "@/components/ui/card";
import { Countdown } from "@/components/ui/countdown";
import { DetailHeader } from "@/components/ui/detail-header";
import { Price } from "@/components/ui/price";
import { SummaryRow } from "@/components/ui/summary-row";
import { ApiError, getApiErrorMessage } from "@/lib/api";
import { orderStatusMeta } from "@/lib/constants";
import { formatDate, formatDateTime } from "@/lib/utils";
import {
  cancelGuestOrder,
  getGuestCheckoutToken,
  getGuestOrder,
  getGuestSession,
  payGuestOrder,
} from "@/services/guest.service";
import type { Order } from "@/types/order";

interface MidtransResult {
  transaction_status?: string;
  [key: string]: unknown;
}

interface MidtransError {
  message?: string;
  [key: string]: unknown;
}

declare global {
  interface Window {
    snap?: {
      pay(
        token: string,
        options: {
          onSuccess?: (result?: MidtransResult) => void;
          onPending?: (result?: MidtransResult) => void;
          onError?: (result?: MidtransError) => void;
          onClose?: () => void;
        },
      ): void;
    };
  }
}

const MIDTRANS_CLIENT_KEY = process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY;
const SNAP_SCRIPT_URL =
  process.env.NEXT_PUBLIC_MIDTRANS_ENV === "production"
    ? "https://app.midtrans.com/snap/snap.js"
    : "https://app.sandbox.midtrans.com/snap/snap.js";

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

export default function GuestCheckoutPage() {
  const router = useRouter();
  const { orderId } = useParams<{ orderId: string }>();

  const [order, setOrder] = useState<Order | undefined>(undefined);
  const [hasCredential, setHasCredential] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isPaying, setIsPaying] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [snapReady, setSnapReady] = useState(false);
  const [snapError, setSnapError] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    let active = true;

    void (async () => {
      const credential = getGuestCheckoutToken(orderId) || getGuestSession();
      if (!credential) {
        if (active) setIsLoading(false);
        return;
      }
      if (active) setHasCredential(true);

      try {
        const found = await getGuestOrder(orderId);
        if (active) {
          setOrder(found);
          setErrorMsg("");
        }
      } catch (error) {
        if (active) {
          setErrorMsg(
            getApiErrorMessage(error, "Gagal memuat data pembayaran tamu."),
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

  async function handlePay() {
    if (!order || isPaying) return;
    setIsPaying(true);
    setErrorMsg("");

    try {
      const payment = await payGuestOrder(order.id);
      const statusUrl = `/guest/checkout/${order.id}/status`;

      if (payment.snap_token) {
        if (!MIDTRANS_CLIENT_KEY) {
          setErrorMsg(
            "Midtrans client key belum dikonfigurasi. Set NEXT_PUBLIC_MIDTRANS_CLIENT_KEY lalu build ulang aplikasi.",
          );
          setIsPaying(false);
          return;
        }
        if (!snapReady || !window.snap) {
          setErrorMsg("Midtrans Snap belum siap. Tunggu sebentar lalu coba lagi.");
          setIsPaying(false);
          return;
        }

        window.snap.pay(payment.snap_token, {
          onSuccess: () => router.push(statusUrl),
          onPending: () => router.push(statusUrl),
          onError: (result) => {
            setErrorMsg(result?.message ?? "Pembayaran Midtrans gagal. Silakan coba lagi.");
            setIsPaying(false);
          },
          onClose: () => {
            setIsPaying(false);
            setErrorMsg("Pembayaran ditutup sebelum selesai. Silakan coba lagi.");
          },
        });
        return;
      }

      if (payment.redirect_url) {
        if (!isHttpUrl(payment.redirect_url)) {
          setErrorMsg("URL pembayaran dari backend tidak valid.");
          setIsPaying(false);
          return;
        }
        window.location.assign(payment.redirect_url);
        return;
      }

      setErrorMsg(
        "Backend tidak mengembalikan snap_token maupun redirect_url. Hubungi support untuk melanjutkan pembayaran.",
      );
      setIsPaying(false);
    } catch (error) {
      if (error instanceof ApiError && error.status === 502) {
        setErrorMsg("Pembayaran gagal diproses. Coba lagi atau cek status pembayaran. Status order belum dikonfirmasi terbayar.");
      } else {
        setErrorMsg(getApiErrorMessage(error, "Gagal memulai pembayaran tamu."));
      }
      setIsPaying(false);
    }
  }

  async function handleCancel() {
    if (!order || isCancelling) return;
    setIsCancelling(true);
    setErrorMsg("");
    try {
      const cancelled = await cancelGuestOrder(order.id);
      setOrder(cancelled);
    } catch (error) {
      setErrorMsg(getApiErrorMessage(error, "Gagal membatalkan order tamu."));
    } finally {
      setIsCancelling(false);
    }
  }

  if (isLoading) {
    return (
      <main className="page-container py-8">
        <Alert tone="info">Memuat data pembayaran...</Alert>
      </main>
    );
  }

  if (!hasCredential) {
    return (
      <main className="page-container py-8">
        <DetailHeader
          backHref="/events"
          backLabel="Kembali ke event"
          title="Sesi checkout tamu tidak ditemukan"
        />
        <Alert tone="warning" className="mb-4">
          Token checkout tamu hanya tersimpan di browser yang membuat pesanan.
          Minta tautan verifikasi email untuk membuka pesanan ini.
        </Alert>
        <div className="flex flex-wrap gap-2">
          <ButtonLink href="/guest/access" size="sm">
            Kirim tautan verifikasi
          </ButtonLink>
          <ButtonLink href="/events" variant="outline" size="sm">
            Cari event
          </ButtonLink>
        </div>
      </main>
    );
  }

  if (!order) {
    return (
      <main className="page-container py-8">
        <DetailHeader
          backHref="/events"
          backLabel="Kembali ke event"
          title="Pesanan tidak ditemukan"
        />
        {errorMsg && <Alert tone="danger">{errorMsg}</Alert>}
      </main>
    );
  }

  const canPay = order.status === "pending";

  return (
    <main className="page-container py-6 lg:py-8">
      <Script
        id="midtrans-snap-guest"
        src={SNAP_SCRIPT_URL}
        strategy="afterInteractive"
        data-client-key={MIDTRANS_CLIENT_KEY}
        onReady={() => {
          setSnapReady(true);
          setSnapError("");
        }}
        onError={() => {
          setSnapReady(false);
          setSnapError(
            "Gagal memuat Midtrans Snap. Periksa koneksi internet lalu muat ulang halaman.",
          );
        }}
      />

      {errorMsg && (
        <Alert tone="danger" className="mb-5">
          {errorMsg}
        </Alert>
      )}
      {snapError && (
        <Alert tone="danger" className="mb-5">
          {snapError}
        </Alert>
      )}

      <DetailHeader
        backHref={`/events/${order.eventId}`}
        backLabel="Kembali ke event"
        title="Pembayaran tamu"
        badge={<StatusBadge value={order.status} map={orderStatusMeta} />}
        subtitle={
          <>
            Order <span className="font-mono font-semibold text-navy-900">{order.id}</span> ·{" "}
            {order.eventTitle}
          </>
        }
        actions={canPay ? <Countdown target={order.expiresAt} /> : undefined}
      />

      {!canPay ? (
        <div className="space-y-4">
          <Alert tone={order.status === "paid" ? "success" : "warning"}>
            Order ini berstatus{" "}
            <b>{orderStatusMeta[order.status]?.label ?? order.status}</b>.{" "}
            {order.status === "paid"
              ? "E-ticket dikirim ke email pemesan setelah pembayaran dikonfirmasi."
              : "Pembayaran tidak lagi bisa dilakukan untuk order ini."}
          </Alert>
          <div className="flex flex-wrap gap-2">
            {order.status === "paid" ? (
              <ButtonLink href="/guest/access" size="sm">
                Buka Tiket Saya
              </ButtonLink>
            ) : (
              <ButtonLink href="/events" size="sm">
                Cari event lain
              </ButtonLink>
            )}
            <ButtonLink
              href={`/guest/checkout/${order.id}/status`}
              variant="outline"
              size="sm"
            >
              Status pembayaran
            </ButtonLink>
          </div>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
          <div className="space-y-4">
            <Card className="p-5">
              <CardHeader
                title={
                  <span className="flex items-center gap-2">
                    <CreditCard className="h-4 w-4 text-gold-600" /> Pembayaran Midtrans Snap
                  </span>
                }
              />
              <p className="mt-3 text-sm text-muted">
                Metode pembayaran dipilih di halaman Midtrans Snap setelah tombol bayar ditekan.
              </p>
              <BenefitList
                items={["Pembayaran diverifikasi otomatis", "E-ticket dikirim ke email"]}
                className="mt-3"
              />
            </Card>

            <Button
              type="button"
              size="lg"
              className="w-full"
              disabled={isPaying}
              onClick={handlePay}
            >
              {isPaying ? "Menyiapkan pembayaran..." : "Bayar Sekarang"}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="w-full"
              disabled={isCancelling}
              onClick={handleCancel}
            >
              {isCancelling ? "Membatalkan..." : "Batalkan order"}
            </Button>
            <p className="text-center text-xs text-muted">
              Dengan melanjutkan, kamu menyetujui syarat &amp; ketentuan TiketKu.
            </p>
          </div>

          <Card className="h-fit p-5 lg:sticky lg:top-24">
            <CardHeader title="Ringkasan order" />
            <div className="mt-4 rounded-control border border-line bg-canvas p-3">
              <div className="font-semibold text-navy-900">{order.eventTitle}</div>
              <div className="mt-0.5 text-xs text-muted">
                {formatDate(order.eventDate, {
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })}{" "}
                · {order.venue}
              </div>
            </div>

            <div className="mt-4 space-y-2">
              {order.items.map((item) => (
                <SummaryRow key={item.ticketTypeId} label={`${item.ticketTypeName} × ${item.qty}`}>
                  <Price value={item.subtotal} />
                </SummaryRow>
              ))}
              <SummaryRow label="Biaya layanan">
                <Price value={order.serviceFee} />
              </SummaryRow>
              <div className="my-3 dashed-rule" />
              <SummaryRow label="Total" strong>
                <Price value={order.total} />
              </SummaryRow>
            </div>

            <Alert tone="warning" className="mt-4">
              Bayar sebelum {formatDateTime(order.expiresAt)}. Setelah itu tiket otomatis dilepas.
            </Alert>
            <p className="mt-3 text-xs text-muted">
              Simpan halaman ini atau minta tautan verifikasi email untuk membuka
              pesanan kembali.
            </p>
          </Card>
        </div>
      )}
    </main>
  );
}
