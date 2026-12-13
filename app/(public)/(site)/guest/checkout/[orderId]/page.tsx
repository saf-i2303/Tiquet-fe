"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  CreditCard,
  Mail,
  QrCode,
  RefreshCw,
  XCircle,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { StatusBadge } from "@/components/shared/status-badge";
import { Alert } from "@/components/ui/alert";
import { BackLink } from "@/components/ui/back-link";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { Card, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { Price } from "@/components/ui/price";
import { SummaryRow } from "@/components/ui/summary-row";
import { ApiError, getApiErrorMessage } from "@/lib/api";
import { orderStatusMeta } from "@/lib/constants";
import { formatDateTime } from "@/lib/utils";
import {
  cancelGuestOrder,
  getGuestCheckoutToken,
  getGuestOrder,
  getGuestOrderPayment,
  getGuestOrderTickets,
  getGuestSessionToken,
  payGuestOrder,
  type GuestOrder,
  type GuestPaymentResponse,
  type GuestTicket,
} from "@/services/guestServices";

const MIDTRANS_CLIENT_KEY = process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY;
const SNAP_SCRIPT_URL =
  process.env.NEXT_PUBLIC_MIDTRANS_ENV === "production"
    ? "https://app.midtrans.com/snap/snap.js"
    : "https://app.sandbox.midtrans.com/snap/snap.js";

function loadMidtransSnap(clientKey: string): Promise<void> {
  if (typeof window === "undefined") return Promise.reject(new Error("Browser only"));
  if (window.snap) return Promise.resolve();

  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${SNAP_SCRIPT_URL}"]`,
    );
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error("Gagal memuat Midtrans Snap.")), {
        once: true,
      });
      return;
    }
    const script = document.createElement("script");
    script.src = SNAP_SCRIPT_URL;
    script.setAttribute("data-client-key", clientKey);
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Gagal memuat Midtrans Snap."));
    document.body.appendChild(script);
  });
}

export default function GuestCheckoutPage({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  const { orderId } = use(params);
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);
  const [order, setOrder] = useState<GuestOrder | null>(null);
  const [payment, setPayment] = useState<GuestPaymentResponse | null>(null);
  const [tickets, setTickets] = useState<GuestTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [statusNotice, setStatusNotice] = useState("");

  const fetchOrderState = useCallback(
    async (activeToken: string) => {
      const nextOrder = await getGuestOrder(orderId, activeToken);
      setOrder(nextOrder);

      try {
        const nextPayment = await getGuestOrderPayment(orderId, activeToken);
        setPayment(nextPayment);
      } catch (err) {
        if (!(err instanceof ApiError && err.status === 404)) {
          throw err;
        }
        setPayment(null);
      }

      // E-tickets require a verified guest email session token.
      const verifiedSessionToken = getGuestSessionToken();
      if (nextOrder.status === "paid" && verifiedSessionToken) {
        try {
          const issued = await getGuestOrderTickets(orderId, verifiedSessionToken);
          setTickets(issued);
        } catch {
          setTickets([]);
        }
      }
    },
    [orderId],
  );

  useEffect(() => {
    let active = true;
    void (async () => {
      await Promise.resolve();
      if (!active) return;
      const checkoutToken = getGuestCheckoutToken(orderId) ?? getGuestSessionToken();
      setToken(checkoutToken);
      if (!checkoutToken) {
        setLoading(false);
        return;
      }

      try {
        await fetchOrderState(checkoutToken);
      } catch (err) {
        if (active) {
          setErrorMsg(getApiErrorMessage(err, "Gagal memuat pesanan tamu."));
        }
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [fetchOrderState, orderId]);

  async function handleRefresh() {
    if (!token || refreshing) return;
    setRefreshing(true);
    setErrorMsg("");
    try {
      await fetchOrderState(token);
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, "Gagal memperbarui status pesanan."));
    } finally {
      setRefreshing(false);
    }
  }

  async function handlePay() {
    if (!token || paying) return;
    setPaying(true);
    setErrorMsg("");
    setStatusNotice("");

    try {
      const payData = await payGuestOrder(orderId, token);
      setPayment(payData);

      if (payData.snap_token && MIDTRANS_CLIENT_KEY) {
        await loadMidtransSnap(MIDTRANS_CLIENT_KEY);
        if (window.snap) {
          window.snap.pay(payData.snap_token, {
            onSuccess: () => {
              setStatusNotice("Pembayaran dikirim. Memeriksa konfirmasi dari server…");
              void fetchOrderState(token);
            },
            onPending: () => {
              setStatusNotice("Pembayaran menunggu penyelesaian. Klik perbarui status setelah selesai.");
              void fetchOrderState(token);
            },
            onError: () => {
              setErrorMsg("Pembayaran gagal diproses oleh Midtrans. Kamu bisa mencoba lagi.");
              void fetchOrderState(token);
            },
            onClose: () => {
              setStatusNotice("Jendela pembayaran ditutup. Pesanan masih menunggu pembayaran.");
              void fetchOrderState(token);
            },
          });
          setPaying(false);
          return;
        }
      }

      if (payData.redirect_url) {
        window.open(payData.redirect_url, "_blank", "noopener,noreferrer");
        setStatusNotice(
          "Halaman pembayaran dibuka di tab baru. Klik 'Perbarui status' setelah selesai membayar.",
        );
      } else {
        setErrorMsg(
          "Midtrans client key belum dikonfigurasi dan redirect_url tidak tersedia. Set NEXT_PUBLIC_MIDTRANS_CLIENT_KEY lalu restart aplikasi.",
        );
      }
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, "Gagal memulai pembayaran Midtrans."));
    } finally {
      setPaying(false);
    }
  }

  async function handleCancel() {
    if (!token || cancelling) return;
    if (!window.confirm("Batalkan pesanan ini dan lepaskan reservasi tiket?")) return;
    setCancelling(true);
    setErrorMsg("");
    try {
      const cancelled = await cancelGuestOrder(orderId, token);
      setOrder(cancelled);
      setStatusNotice("Pesanan berhasil dibatalkan.");
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, "Gagal membatalkan pesanan."));
    } finally {
      setCancelling(false);
    }
  }

  if (loading) {
    return (
      <main className="page-container py-8">
        <Alert tone="info">Memuat detail pesanan tamu…</Alert>
      </main>
    );
  }

  if (!token || !order) {
    return (
      <main className="page-container py-8">
        <BackLink href="/events" label="Kembali ke katalog event" />
        <PageHeader
          kicker="Checkout Tamu"
          title="Sesi pesanan tidak ditemukan"
          subtitle="Token checkout berlaku sementara di tab browser ini. Gunakan menu Tiket Saya untuk mengakses pesanan lewat email."
          className="mt-4"
        />
        {errorMsg && (
          <Alert tone="danger" className="mb-4">
            {errorMsg}
          </Alert>
        )}
        <div className="flex flex-wrap gap-3">
          <ButtonLink href="/guest/tickets">
            <Mail className="h-4 w-4" /> Buka Tiket Saya (Tamu)
          </ButtonLink>
          <ButtonLink href="/events" variant="outline">
            Cari Event Lainnya
          </ButtonLink>
        </div>
      </main>
    );
  }

  const isPending = order.status === "pending";
  const isPaid = order.status === "paid";
  const isExpired = order.status === "expired";
  const isCancelled = order.status === "cancelled";

  return (
    <main className="page-container py-8">
      <BackLink href={`/events/${order.event_id}`} label="Kembali ke detail event" />

      <PageHeader
        kicker="Checkout Tamu"
        title={order.event_title}
        subtitle={`Order #${order.id.slice(0, 8)}`}
        className="mt-4"
      />

      {errorMsg && (
        <Alert tone="danger" className="mb-5">
          {errorMsg}
        </Alert>
      )}
      {statusNotice && (
        <Alert tone="info" className="mb-5">
          {statusNotice}
        </Alert>
      )}
      {isPaid && (
        <Alert tone="success" className="mb-5">
          <div className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="font-semibold">Pembayaran terkonfirmasi!</p>
              <p className="text-xs">
                E-ticket telah diterbitkan dan tautan akses dikirim ke email kamu. Kamu juga bisa
                membukanya lewat menu{" "}
                <Link href="/guest/tickets" className="font-semibold underline">
                  Tiket Saya
                </Link>
                .
              </p>
            </div>
          </div>
        </Alert>
      )}
      {isExpired && (
        <Alert tone="warning" className="mb-5">
          Batas waktu pembayaran telah berakhir. Reservasi tiket dilepaskan; silakan buat pesanan
          baru jika tiket masih tersedia.
        </Alert>
      )}
      {isCancelled && (
        <Alert tone="danger" className="mb-5">
          Pesanan ini telah dibatalkan.
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-6">
          <Card className="p-5">
            <CardHeader
              title="Rincian tiket"
              action={<StatusBadge value={order.status} map={orderStatusMeta} />}
            />
            <div className="mt-4 space-y-2.5 text-sm">
              {order.items.map((item) => (
                <div
                  key={item.ticket_type_id}
                  className="flex items-center justify-between gap-3 rounded-control border border-line p-3"
                >
                  <div>
                    <div className="font-semibold text-navy-900">{item.ticket_name}</div>
                    <div className="text-xs text-muted">
                      {item.quantity} × <Price value={item.unit_price} className="inline text-xs" />
                    </div>
                  </div>
                  <Price value={item.subtotal} />
                </div>
              ))}
            </div>
          </Card>

          {isPaid && tickets.length > 0 && (
            <Card className="p-5">
              <CardHeader
                title={
                  <span className="flex items-center gap-2">
                    <QrCode className="h-4 w-4 text-navy-700" /> E-Ticket &amp; QR Code
                  </span>
                }
              />
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {tickets.map((ticket) => (
                  <div
                    key={ticket.id}
                    className="flex flex-col items-center rounded-control border border-line bg-canvas p-4 text-center"
                  >
                    <div className="text-sm font-semibold text-navy-900">{ticket.ticket_name}</div>
                    <div className="mt-1 text-xs text-muted">{ticket.code}</div>
                    {ticket.qr_payload && (
                      <div className="mt-3 rounded-control bg-white p-3 shadow-xs">
                        <QRCodeSVG value={ticket.qr_payload} size={160} />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>

        <aside className="space-y-4">
          <Card className="p-5">
            <CardHeader title="Ringkasan pembayaran" />
            <div className="mt-4 space-y-2 text-sm">
              <SummaryRow label="Subtotal">
                <Price value={order.subtotal} className="text-sm" />
              </SummaryRow>
              <SummaryRow label="Biaya layanan">
                <Price value={order.platform_fee} className="text-sm" />
              </SummaryRow>
              {order.tax > 0 && (
                <SummaryRow label="Pajak">
                  <Price value={order.tax} className="text-sm" />
                </SummaryRow>
              )}
              <div className="my-3 border-t border-dashed border-line" />
              <SummaryRow label="Total bayar">
                <Price value={order.total} className="text-base font-bold text-navy-900" />
              </SummaryRow>
              {isPending && (
                <SummaryRow label="Batas bayar">
                  <span className="inline-flex items-center gap-1 text-xs text-muted">
                    <Clock className="h-3.5 w-3.5" /> {formatDateTime(order.expires_at)}
                  </span>
                </SummaryRow>
              )}
              {payment?.status && (
                <SummaryRow label="Status gateway">
                  <span className="text-xs font-medium capitalize text-navy-800">
                    {payment.status}
                  </span>
                </SummaryRow>
              )}
            </div>

            <div className="mt-5 space-y-2">
              {isPending && (
                <>
                  <Button
                    type="button"
                    onClick={handlePay}
                    disabled={paying}
                    className="w-full"
                  >
                    <CreditCard className="h-4 w-4" />
                    {paying ? "Membuka Midtrans…" : "Bayar Sekarang"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleRefresh}
                    disabled={refreshing}
                    className="w-full"
                  >
                    <RefreshCw className="h-4 w-4" />
                    {refreshing ? "Memeriksa…" : "Perbarui Status"}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={handleCancel}
                    disabled={cancelling}
                    className="w-full text-danger"
                  >
                    <XCircle className="h-4 w-4" />
                    {cancelling ? "Membatalkan…" : "Batalkan Pesanan"}
                  </Button>
                </>
              )}

              {isPaid && (
                <ButtonLink href="/guest/tickets" className="w-full">
                  Buka Tiket Saya <ArrowRight className="h-4 w-4" />
                </ButtonLink>
              )}

              {(isExpired || isCancelled) && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => router.push(`/events/${order.event_id}/tickets`)}
                  className="w-full"
                >
                  Pesan Ulang Tiket
                </Button>
              )}
            </div>
          </Card>
        </aside>
      </div>
    </main>
  );
}
