"use client";

import { use, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  CreditCard,
  Loader2,
  Mail,
  QrCode,
  RefreshCw,
  ShieldCheck,
  X,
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
  getGuestCheckoutEmail,
  getGuestCheckoutToken,
  getGuestOrder,
  getGuestOrderPayment,
  getGuestOrderTickets,
  getGuestSessionToken,
  payGuestOrder,
  requestGuestVerification,
  type GuestOrder,
  type GuestPaymentResponse,
  type GuestTicket,
} from "@/services/guestServices";

const MIDTRANS_CLIENT_KEY = process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY;
const SNAP_SCRIPT_URL =
  process.env.NEXT_PUBLIC_MIDTRANS_ENV === "production"
    ? "https://app.midtrans.com/snap/snap.js"
    : "https://app.sandbox.midtrans.com/snap/snap.js";
const SNAP_EMBED_ID = "tiquet-guest-snap-embed";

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
  const [guestEmail, setGuestEmail] = useState<string | null>(null);
  const [order, setOrder] = useState<GuestOrder | null>(null);
  const [payment, setPayment] = useState<GuestPaymentResponse | null>(null);
  const [tickets, setTickets] = useState<GuestTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState(false);
  const [snapModalOpen, setSnapModalOpen] = useState(false);
  const [pendingSnapToken, setPendingSnapToken] = useState<string | null>(null);
  const [polling, setPolling] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [resendingEmail, setResendingEmail] = useState(false);
  const [resendSuccess, setResendSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [statusNotice, setStatusNotice] = useState("");
  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopPolling = useCallback(() => {
    if (pollTimerRef.current) {
      clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    setPolling(false);
  }, []);

  const fetchOrderState = useCallback(
    async (activeToken: string): Promise<GuestOrder> => {
      // Check payment status first so backend can reconcile pending payments with Midtrans.
      try {
        const nextPayment = await getGuestOrderPayment(orderId, activeToken);
        setPayment(nextPayment);
      } catch (err) {
        if (!(err instanceof ApiError && err.status === 404)) {
          throw err;
        }
        setPayment(null);
      }

      const nextOrder = await getGuestOrder(orderId, activeToken);
      setOrder(nextOrder);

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

      if (nextOrder.status !== "pending") {
        stopPolling();
        setStatusNotice("");
      }

      return nextOrder;
    },
    [orderId, stopPolling],
  );

  const startAutoPolling = useCallback(
    (activeToken: string) => {
      stopPolling();
      setPolling(true);
      let attempts = 0;
      const runCheck = async () => {
        attempts += 1;
        try {
          const latest = await fetchOrderState(activeToken);
          if (latest.status !== "pending" || attempts >= 15) {
            stopPolling();
          }
        } catch {
          if (attempts >= 15) stopPolling();
        }
      };

      void runCheck();
      pollTimerRef.current = setInterval(() => {
        void runCheck();
      }, 2500);
    },
    [fetchOrderState, stopPolling],
  );

  useEffect(() => {
    let active = true;
    void (async () => {
      await Promise.resolve();
      if (!active) return;
      const checkoutToken = getGuestCheckoutToken(orderId) ?? getGuestSessionToken();
      setToken(checkoutToken);
      setGuestEmail(getGuestCheckoutEmail(orderId));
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
      stopPolling();
    };
  }, [fetchOrderState, orderId, stopPolling]);

  // Mount Midtrans Snap embed inside our Tiquet-styled modal when opened.
  useEffect(() => {
    if (!snapModalOpen || !pendingSnapToken || !token) return;
    if (typeof window === "undefined" || !window.snap?.embed) return;

    const container = document.getElementById(SNAP_EMBED_ID);
    if (!container) return;
    container.innerHTML = "";

    window.snap.embed(pendingSnapToken, {
      embedId: SNAP_EMBED_ID,
      language: "id",
      onSuccess: () => {
        setSnapModalOpen(false);
        setPendingSnapToken(null);
        setStatusNotice("Pembayaran berhasil dikirim. Sedang mengonfirmasi dan menerbitkan E-Ticket…");
        startAutoPolling(token);
      },
      onPending: () => {
        setSnapModalOpen(false);
        setPendingSnapToken(null);
        setStatusNotice("Pembayaran tercatat menunggu penyelesaian. Kami memantau statusnya otomatis…");
        startAutoPolling(token);
      },
      onError: () => {
        setSnapModalOpen(false);
        setPendingSnapToken(null);
        setErrorMsg("Pembayaran gagal diproses oleh Midtrans. Kamu bisa mencoba lagi.");
        void fetchOrderState(token);
      },
      onClose: () => {
        setSnapModalOpen(false);
        setPendingSnapToken(null);
        void fetchOrderState(token);
      },
    });
  }, [fetchOrderState, pendingSnapToken, snapModalOpen, startAutoPolling, token]);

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
        if (window.snap?.embed) {
          setPendingSnapToken(payData.snap_token);
          setSnapModalOpen(true);
          setPaying(false);
          return;
        }
        if (window.snap) {
          window.snap.pay(payData.snap_token, {
            language: "id",
            onSuccess: () => {
              setStatusNotice("Pembayaran berhasil dikirim. Sedang mengonfirmasi dan menerbitkan E-Ticket…");
              startAutoPolling(token);
            },
            onPending: () => {
              setStatusNotice("Pembayaran tercatat menunggu penyelesaian. Kami memantau statusnya otomatis…");
              startAutoPolling(token);
            },
            onError: () => {
              setErrorMsg("Pembayaran gagal diproses oleh Midtrans. Kamu bisa mencoba lagi.");
              void fetchOrderState(token);
            },
            onClose: () => {
              setStatusNotice("Jendela pembayaran ditutup. Memeriksa status pembayaran…");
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
          "Halaman pembayaran dibuka di tab baru. Status akan diperbarui otomatis setelah selesai membayar.",
        );
        startAutoPolling(token);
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

  async function handleResendEmailLink() {
    if (!guestEmail || resendingEmail) return;
    setResendingEmail(true);
    setErrorMsg("");
    setResendSuccess(false);
    try {
      await requestGuestVerification(guestEmail);
      setResendSuccess(true);
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, "Gagal mengirim ulang tautan akses E-Ticket."));
    } finally {
      setResendingEmail(false);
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
      stopPolling();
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
        <Alert tone="info">Memuat detail pesanan…</Alert>
      </main>
    );
  }

  if (!token || !order) {
    return (
      <main className="page-container py-8">
        <BackLink href="/events" label="Kembali ke katalog event" />
        <PageHeader
          kicker="Pembayaran Pesanan"
          title="Sesi pesanan tidak ditemukan"
          subtitle="Sesi pembayaran ini hanya berlaku sementara di tab browser. Gunakan menu Tiket Saya untuk mengakses pesanan lewat email."
          className="mt-4"
        />
        {errorMsg && (
          <Alert tone="danger" className="mb-4">
            {errorMsg}
          </Alert>
        )}
        <div className="flex flex-wrap gap-3">
          <ButtonLink href="/guest/tickets">
            <Mail className="h-4 w-4" /> Buka Tiket Saya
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
        kicker="Pembayaran Pesanan"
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
          <div className="flex items-center gap-2">
            {polling && <Loader2 className="h-4 w-4 shrink-0 animate-spin" />}
            <span>{statusNotice}</span>
          </div>
        </Alert>
      )}

      {isPaid && (
        <Card className="mb-6 overflow-hidden border-emerald-500/30 bg-emerald-50/70 p-5 dark:bg-emerald-950/25">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-navy-900">
                  Pembayaran Berhasil &amp; E-Ticket Sudah Terbit!
                </h2>
                <p className="mt-1 text-sm text-muted">
                  {tickets.length > 0
                    ? "QR Code e-ticket kamu sudah siap digunakan di bawah ini dan tersimpan di menu Tiket Saya."
                    : guestEmail
                      ? `Tautan satu-klik untuk membuka QR Code E-Ticket sudah dikirim otomatis ke ${guestEmail}.`
                      : "Tautan satu-klik untuk membuka QR Code E-Ticket sudah dikirim otomatis ke email pemesan."}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <div className="rounded-control border border-emerald-500/25 bg-surface p-3">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-emerald-600 dark:text-emerald-400">
                1. Pembayaran
              </div>
              <div className="mt-0.5 text-sm font-semibold text-navy-900">Terkonfirmasi ✓</div>
            </div>
            <div className="rounded-control border border-emerald-500/25 bg-surface p-3">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-emerald-600 dark:text-emerald-400">
                2. E-Ticket &amp; QR
              </div>
              <div className="mt-0.5 text-sm font-semibold text-navy-900">Sudah Diterbitkan ✓</div>
            </div>
            <div className="rounded-control border border-gold-500/35 bg-surface p-3">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-gold-600 dark:text-gold-400">
                3. Langkah Berikutnya
              </div>
              <div className="mt-0.5 text-sm font-semibold text-navy-900">
                {tickets.length > 0
                  ? "Siap Scan di Gate"
                  : "Klik Tombol di Email → Tiket Saya"}
              </div>
            </div>
          </div>

          {tickets.length === 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              <ButtonLink href="/guest/tickets" size="sm">
                <QrCode className="h-4 w-4" /> Buka Tiket Saya
              </ButtonLink>
              {guestEmail && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={resendingEmail}
                  onClick={() => void handleResendEmailLink()}
                >
                  <Mail className="h-4 w-4" />
                  {resendingEmail ? "Mengirim ulang…" : "Kirim Ulang Tautan ke Email"}
                </Button>
              )}
              {resendSuccess && (
                <span className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
                  Tautan baru dikirim ke {guestEmail}!
                </span>
              )}
            </div>
          )}
        </Card>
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
                action={
                  <Link
                    href="/guest/tickets"
                    className="text-xs font-semibold text-navy-800 underline hover:text-gold-600"
                  >
                    Lihat di Tiket Saya
                  </Link>
                }
              />
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {tickets.map((ticket) => (
                  <div
                    key={ticket.id}
                    className="flex flex-col items-center rounded-control border border-line bg-canvas p-4 text-center"
                  >
                    <div className="text-sm font-semibold text-navy-900">{ticket.ticket_name}</div>
                    <div className="mt-1 font-mono text-xs text-muted">{ticket.code}</div>
                    {ticket.qr_payload && (
                      <div className="mt-3 rounded-control bg-white p-3 shadow-xs">
                        <QRCodeSVG value={ticket.qr_payload} size={160} />
                      </div>
                    )}
                    <p className="mt-2.5 text-[11px] text-muted">
                      Tunjukkan QR Code ini ke petugas gate saat masuk venue.
                    </p>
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
                    {paying ? "Membuka Pembayaran…" : "Bayar Sekarang"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleRefresh}
                    disabled={refreshing}
                    className="w-full"
                  >
                    <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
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

      {/* Tiquet-branded Payment Modal framing Midtrans Snap Embed */}
      {snapModalOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Pembayaran Tiquet"
        >
          <div className="flex max-h-[92vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-gold-400/25 bg-[#0b132b] shadow-2xl">
            <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-3.5 text-white">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-gold-400">
                  <ShieldCheck className="h-3.5 w-3.5" /> Pembayaran Aman Tiquet
                </div>
                <div className="truncate text-sm font-bold">{order.event_title}</div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSnapModalOpen(false);
                  setPendingSnapToken(null);
                  if (token) void fetchOrderState(token);
                }}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
                aria-label="Tutup jendela pembayaran"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="overflow-y-auto bg-white">
              <div id={SNAP_EMBED_ID} className="min-h-[520px] w-full" />
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
