"use client";

import { useEffect, useMemo, useState } from "react";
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
import { useAuth } from "@/components/providers/auth-provider";
import { ApiError, getApiErrorMessage, getUserFromStorage } from "@/lib/api";
import { orderStatusMeta } from "@/lib/constants";
import { requireOwnedOrder } from "@/lib/ownership";
import { PREVIEW_MODE, previewSession } from "@/lib/preview";
import { formatDate, formatDateTime } from "@/lib/utils";
import { getOrderById } from "@/services/order.service";
import { initiatePayment } from "@/services/payment.service";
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
          language?: "id" | "en";
          onSuccess?: (result?: MidtransResult) => void;
          onPending?: (result?: MidtransResult) => void;
          onError?: (result?: MidtransError) => void;
          onClose?: () => void;
        },
      ): void;
      embed?: (
        token: string,
        options: {
          embedId: string;
          language?: "id" | "en";
          onSuccess?: (result?: MidtransResult) => void;
          onPending?: (result?: MidtransResult) => void;
          onError?: (result?: MidtransError) => void;
          onClose?: () => void;
        },
      ) => void;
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

export default function CheckoutPage() {
  const router = useRouter();
  const { orderId } = useParams<{ orderId: string }>();
  const { user } = useAuth();
  const session = useMemo(
    () =>
      user ?? getUserFromStorage() ?? (PREVIEW_MODE ? previewSession("customer") : null),
    [user],
  );

  const [foundOrder, setFoundOrder] = useState<Order | undefined>(undefined);
  const [isLoading, setIsLoading] = useState(true);
  const [isPaying, setIsPaying] = useState(false);
  const [snapReady, setSnapReady] = useState(false);
  const [snapError, setSnapError] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (!session) return;
    let active = true;

    void (async () => {
      try {
        const found = await getOrderById(orderId);
        if (!active) return;
        setFoundOrder(found);
        setErrorMsg("");
      } catch (error) {
        if (active) setErrorMsg(getApiErrorMessage(error, "Gagal memuat data pembayaran"));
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
      <main className="section-stack">
        <Alert tone="info" className="mb-5">
          Memuat data...
        </Alert>
      </main>
    );
  }

  const order = requireOwnedOrder(foundOrder, session);

  async function handlePay() {
    if (isPaying) return;
    setIsPaying(true);
    setErrorMsg("");

    try {
      const payment = await initiatePayment(order.id);
      const statusUrl = `/checkout/${order.id}/status`;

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
          language: "id",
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
        setErrorMsg(getApiErrorMessage(error, "Gagal memulai pembayaran."));
      }
      setIsPaying(false);
    }
  }

  const canPay = order.status === "pending";

  return (
    <main className="section-stack">
      <Script
        id="midtrans-snap"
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
        backHref="/orders"
        backLabel="Kembali ke riwayat"
        title="Pembayaran"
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
              ? "Tiket sudah diterbitkan dan bisa kamu akses di menu Tiket Saya."
              : "Pembayaran tidak lagi bisa dilakukan untuk order ini."}
          </Alert>
          <div className="flex flex-wrap gap-2">
            {order.status === "paid" ? (
              <ButtonLink href="/tickets" size="sm">
                Lihat tiket saya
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
                items={["Pembayaran diverifikasi otomatis", "Transaksi terenkripsi"]}
                className="mt-3"
              />
            </Card>

            <Button type="button" size="lg" className="w-full" disabled={isPaying} onClick={handlePay}>
              {isPaying ? "Menyiapkan pembayaran..." : "Bayar Sekarang"}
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
          </Card>
        </div>
      )}
    </main>
  );
}
