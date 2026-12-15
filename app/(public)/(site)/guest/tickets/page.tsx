"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  CalendarDays,
  CheckCircle2,
  Download,
  KeyRound,
  LogIn,
  LogOut,
  Mail,
  MapPin,
  Printer,
  QrCode,
  Receipt,
  RefreshCw,
  Ticket as TicketIcon,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useAuth } from "@/components/providers/auth-provider";
import { StatusBadge } from "@/components/shared/status-badge";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { Price } from "@/components/ui/price";
import { SummaryRow } from "@/components/ui/summary-row";
import { ApiError, getApiErrorMessage } from "@/lib/api";
import { orderStatusMeta, ticketStatusMeta } from "@/lib/constants";
import { formatDateTime } from "@/lib/utils";
import {
  clearGuestSessionToken,
  getGuestCheckoutEmail,
  getGuestOrder,
  getGuestSessionEmail,
  getGuestSessionToken,
  getGuestTicket,
  listGuestOrders,
  listGuestTickets,
  requestGuestVerification,
  saveGuestSessionToken,
  verifyGuestChallenge,
  type GuestOrder,
  type GuestTicket,
} from "@/services/guestServices";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type ActiveTab = "tickets" | "orders";
type OrderFilter = "all" | "paid" | "pending" | "inactive";

async function downloadTicketAsPng(
  svgElement: SVGSVGElement | null,
  ticket: GuestTicket,
): Promise<void> {
  if (!svgElement) return;

  const serializer = new XMLSerializer();
  const svgString = serializer.serializeToString(svgElement);
  const svgBlob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" });
  const svgUrl = URL.createObjectURL(svgBlob);

  try {
    const qrImg = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Gagal merender QR Code."));
      img.src = svgUrl;
    });

    const width = 720;
    const height = 960;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Card background
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);

    // Navy header bar
    ctx.fillStyle = "#0b132b";
    ctx.fillRect(0, 0, width, 150);

    // Brand kicker
    ctx.fillStyle = "#e6b800";
    ctx.font = "700 20px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("TIQUET OFFICIAL E-TICKET", width / 2, 56);

    // Event title
    ctx.fillStyle = "#ffffff";
    ctx.font = "700 28px system-ui, -apple-system, sans-serif";
    const title =
      ticket.event_title.length > 36
        ? `${ticket.event_title.slice(0, 35)}…`
        : ticket.event_title;
    ctx.fillText(title, width / 2, 108);

    // Ticket category & metadata
    ctx.fillStyle = "#0f172a";
    ctx.font = "700 24px system-ui, -apple-system, sans-serif";
    ctx.fillText(ticket.ticket_name, width / 2, 210);

    ctx.fillStyle = "#475569";
    ctx.font = "500 18px system-ui, -apple-system, sans-serif";
    const dateLine = ticket.event_start_at ? formatDateTime(ticket.event_start_at) : "";
    const venueLine = [ticket.venue_name, ticket.venue_city].filter(Boolean).join(", ");
    if (dateLine) ctx.fillText(dateLine, width / 2, 248);
    if (venueLine) ctx.fillText(venueLine, width / 2, 278);

    // QR frame
    const qrSize = 420;
    const qrX = (width - qrSize) / 2;
    const qrY = 320;
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 3;
    ctx.strokeRect(qrX - 20, qrY - 20, qrSize + 40, qrSize + 40);
    ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);

    // Ticket code
    ctx.fillStyle = "#0b132b";
    ctx.font = "700 24px ui-monospace, SFMono-Regular, monospace";
    ctx.fillText(ticket.code, width / 2, 815);

    // Footer instruction
    ctx.fillStyle = "#64748b";
    ctx.font = "500 16px system-ui, -apple-system, sans-serif";
    ctx.fillText("Tunjukkan QR Code ini kepada petugas gate saat masuk venue.", width / 2, 870);

    const pngUrl = canvas.toDataURL("image/png");
    const link = document.createElement("a");
    link.href = pngUrl;
    link.download = `e-ticket-${ticket.code}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
}

export default function GuestTicketsPage() {
  const { user } = useAuth();
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [sessionEmail, setSessionEmail] = useState<string | null>(null);
  const [orders, setOrders] = useState<GuestOrder[]>([]);
  const [tickets, setTickets] = useState<GuestTicket[]>([]);
  const [selectedTicket, setSelectedTicket] = useState<GuestTicket | null>(null);
  const [selectedOrderDetail, setSelectedOrderDetail] = useState<GuestOrder | null>(null);
  const [highlightOrderId, setHighlightOrderId] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<ActiveTab>("tickets");
  const [orderFilter, setOrderFilter] = useState<OrderFilter>("all");

  const [emailInput, setEmailInput] = useState("");
  const [challengeInput, setChallengeInput] = useState("");
  const [tokenInput, setTokenInput] = useState("");
  const [showManualVerify, setShowManualVerify] = useState(false);

  const [requesting, setRequesting] = useState(false);
  const [requestSent, setRequestSent] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [loadingData, setLoadingData] = useState(false);
  const [loadingTicketId, setLoadingTicketId] = useState<string | null>(null);
  const [downloadingQr, setDownloadingQr] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const qrContainerRef = useRef<HTMLDivElement | null>(null);

  const loadOrderInvoice = useCallback(
    async (orderId: string, token: string, existingOrders: GuestOrder[]) => {
      const fromList = existingOrders.find((o) => o.id === orderId);
      if (fromList && fromList.items && fromList.items.length > 0) {
        setSelectedOrderDetail(fromList);
        return;
      }
      try {
        const detail = await getGuestOrder(orderId, token);
        setSelectedOrderDetail(detail);
      } catch {
        setSelectedOrderDetail(fromList ?? null);
      }
    },
    [],
  );

  const loadGuestData = useCallback(
    async (token: string, preferredOrderId?: string) => {
      setLoadingData(true);
      setErrorMsg("");
      try {
        const [ordersRes, ticketsRes] = await Promise.all([
          listGuestOrders(token, { page: 1, limit: 30 }),
          listGuestTickets(token, { page: 1, limit: 30 }),
        ]);
        const loadedOrders = ordersRes.items ?? [];
        const loadedTickets = ticketsRes.items ?? [];
        setOrders(loadedOrders);
        setTickets(loadedTickets);

        if (loadedTickets.length > 0) {
          const target =
            (preferredOrderId
              ? loadedTickets.find((t) => t.order_id === preferredOrderId)
              : undefined) ?? loadedTickets[0];
          if (target) {
            try {
              const detail = await getGuestTicket(target.id, token);
              setSelectedTicket(detail);
            } catch {
              setSelectedTicket(target);
            }
            await loadOrderInvoice(target.order_id, token, loadedOrders);
          }
        } else {
          setSelectedTicket(null);
          setSelectedOrderDetail(null);
        }
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          clearGuestSessionToken();
          setSessionToken(null);
          setSessionEmail(null);
          setErrorMsg("Sesi verifikasi sudah berakhir. Silakan minta tautan akses baru lewat email.");
        } else {
          setErrorMsg(getApiErrorMessage(err, "Gagal memuat daftar tiket dan pesanan."));
        }
      } finally {
        setLoadingData(false);
      }
    },
    [loadOrderInvoice],
  );

  const performVerify = useCallback(
    async (challengeId: string, token: string, orderIdFromHash?: string) => {
      setVerifying(true);
      setErrorMsg("");
      try {
        const res = await verifyGuestChallenge(challengeId, token);
        saveGuestSessionToken(res.access_token, res.email);
        setSessionToken(res.access_token);
        setSessionEmail(res.email ?? null);
        if (orderIdFromHash) setHighlightOrderId(orderIdFromHash);
        await loadGuestData(res.access_token, orderIdFromHash);
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          setErrorMsg(
            "Tautan atau kode verifikasi tidak valid, sudah dipakai, atau telah kedaluwarsa. Silakan minta tautan baru.",
          );
        } else if (err instanceof ApiError && err.status === 503) {
          setErrorMsg(
            "Layanan verifikasi email belum diaktifkan pada server. Silakan hubungi admin atau masuk dengan akun.",
          );
        } else {
          setErrorMsg(getApiErrorMessage(err, "Verifikasi gagal. Silakan coba lagi."));
        }
      } finally {
        setVerifying(false);
      }
    },
    [loadGuestData],
  );

  // On mount: check URL hash (#challenge_id=...&token=...&order_id=...) or existing sessionStorage token.
  useEffect(() => {
    if (typeof window === "undefined") return;
    let active = true;
    void (async () => {
      await Promise.resolve();
      if (!active) return;
      const rawHash = window.location.hash.replace(/^#/, "");
      if (rawHash) {
        const params = new URLSearchParams(rawHash);
        const challengeId = params.get("challenge_id");
        const token = params.get("token");
        const orderId = params.get("order_id") ?? undefined;
        if (challengeId && token) {
          window.history.replaceState(null, "", window.location.pathname + window.location.search);
          await performVerify(challengeId, token, orderId);
          return;
        }
      }

      const lastCheckoutEmail = getGuestCheckoutEmail();
      if (lastCheckoutEmail) {
        setEmailInput(lastCheckoutEmail);
      }

      const existing = getGuestSessionToken();
      if (existing && active) {
        setSessionToken(existing);
        setSessionEmail(getGuestSessionEmail());
        await loadGuestData(existing);
      }
    })();
    return () => {
      active = false;
    };
  }, [loadGuestData, performVerify]);

  async function handleRequestVerification(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (requesting) return;
    const trimmed = emailInput.trim();
    if (!emailPattern.test(trimmed)) {
      setErrorMsg("Masukkan alamat email yang valid.");
      return;
    }

    setRequesting(true);
    setErrorMsg("");
    try {
      await requestGuestVerification(trimmed);
      setRequestSent(true);
    } catch (err) {
      if (err instanceof ApiError && err.status === 503) {
        setErrorMsg("Fitur akses pesanan lewat email belum dikonfigurasi di server.");
      } else if (err instanceof ApiError && err.status === 429) {
        setErrorMsg("Terlalu banyak permintaan. Tunggu sebentar sebelum meminta tautan baru.");
      } else {
        setErrorMsg(getApiErrorMessage(err, "Gagal mengirim tautan verifikasi."));
      }
    } finally {
      setRequesting(false);
    }
  }

  async function handleManualVerify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (verifying) return;
    const trimmedChallenge = challengeInput.trim();
    const trimmedToken = tokenInput.trim();
    if (!trimmedChallenge || !trimmedToken) {
      setErrorMsg("Isi Challenge ID dan Token dari email verifikasi.");
      return;
    }
    await performVerify(trimmedChallenge, trimmedToken);
  }

  async function handleOpenTicket(ticket: GuestTicket) {
    if (!sessionToken || loadingTicketId) return;
    setLoadingTicketId(ticket.id);
    setErrorMsg("");
    try {
      const detail = await getGuestTicket(ticket.id, sessionToken);
      setSelectedTicket(detail);
      await loadOrderInvoice(ticket.order_id, sessionToken, orders);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        clearGuestSessionToken();
        setSessionToken(null);
        setErrorMsg("Sesi verifikasi sudah berakhir. Silakan verifikasi ulang lewat email.");
      } else {
        setErrorMsg(getApiErrorMessage(err, "Gagal memuat detail e-ticket."));
      }
    } finally {
      setLoadingTicketId(null);
    }
  }

  async function handleDownloadQr() {
    if (!selectedTicket || downloadingQr) return;
    const svg = qrContainerRef.current?.querySelector("svg") ?? null;
    if (!svg) return;
    setDownloadingQr(true);
    try {
      await downloadTicketAsPng(svg, selectedTicket);
    } catch {
      setErrorMsg("Gagal mengunduh gambar QR Code. Coba gunakan tombol Cetak / PDF.");
    } finally {
      setDownloadingQr(false);
    }
  }

  function handleLogoutSession() {
    clearGuestSessionToken();
    setSessionToken(null);
    setSessionEmail(null);
    setOrders([]);
    setTickets([]);
    setSelectedTicket(null);
    setSelectedOrderDetail(null);
    setRequestSent(false);
    setErrorMsg("");
  }

  const filteredOrders = useMemo(() => {
    if (orderFilter === "all") return orders;
    if (orderFilter === "paid") return orders.filter((o) => o.status === "paid");
    if (orderFilter === "pending") return orders.filter((o) => o.status === "pending");
    return orders.filter((o) => o.status === "expired" || o.status === "cancelled");
  }, [orderFilter, orders]);

  const paidOrderCount = useMemo(
    () => orders.filter((o) => o.status === "paid").length,
    [orders],
  );
  const pendingOrderCount = useMemo(
    () => orders.filter((o) => o.status === "pending").length,
    [orders],
  );
  const inactiveOrderCount = useMemo(
    () => orders.filter((o) => o.status === "expired" || o.status === "cancelled").length,
    [orders],
  );

  return (
    <main className="page-container py-8">
      <PageHeader
        kicker="Tiket Saya"
        title="Tiket &amp; Pesanan Saya"
        subtitle="Kelola e-ticket aktif, invoice pembelian, dan riwayat pesananmu melalui verifikasi email."
        action={
          user ? (
            <ButtonLink href="/tickets" size="sm">
              <TicketIcon className="h-4 w-4" /> Buka Tiket Akun
            </ButtonLink>
          ) : (
            <ButtonLink href="/login?next=/tickets" variant="outline" size="sm">
              <LogIn className="h-4 w-4" /> Masuk ke Akun
            </ButtonLink>
          )
        }
      />

      {errorMsg && (
        <Alert tone="danger" className="mb-5">
          {errorMsg}
        </Alert>
      )}

      {verifying && (
        <Alert tone="info" className="mb-5">
          Memverifikasi tautan akses email…
        </Alert>
      )}

      {!sessionToken ? (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <Card className="p-5 sm:p-6">
            <CardHeader
              title="Akses Tiket Lewat Email"
              description="Masukkan email yang kamu gunakan saat membeli tiket. Kami akan mengirimkan tautan akses sekali pakai ke inbox kamu."
            />

            {requestSent && (
              <Alert tone="success" className="mt-4">
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <p className="font-semibold">Tautan akses dikirim</p>
                    <p className="text-xs">
                      Jika email <strong>{emailInput}</strong> memiliki pesanan, tautan akses
                      berlaku 30 menit telah dikirim ke inbox kamu.
                    </p>
                  </div>
                </div>
              </Alert>
            )}

            <form onSubmit={handleRequestVerification} className="mt-4 space-y-4">
              <Field label="Email pembeli" htmlFor="guest-lookup-email">
                <Input
                  id="guest-lookup-email"
                  name="email"
                  type="email"
                  required
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="nama@email.com"
                />
              </Field>
              <div className="flex flex-wrap items-center gap-3">
                <Button type="submit" disabled={requesting}>
                  <Mail className="h-4 w-4" />
                  {requesting
                    ? "Mengirim…"
                    : requestSent
                      ? "Kirim Ulang Tautan"
                      : "Kirim Tautan Akses"}
                </Button>
                <button
                  type="button"
                  onClick={() => setShowManualVerify((v) => !v)}
                  className="text-xs font-medium text-muted underline hover:text-navy-900"
                >
                  {showManualVerify ? "Sembunyikan input manual" : "Sudah punya kode verifikasi?"}
                </button>
              </div>
            </form>

            {showManualVerify && (
              <form
                onSubmit={handleManualVerify}
                className="mt-6 space-y-3 rounded-control border border-dashed border-line bg-canvas p-4"
              >
                <div className="flex items-center gap-2 text-sm font-semibold text-navy-900">
                  <KeyRound className="h-4 w-4 text-gold-600" /> Verifikasi dengan Challenge ID &amp; Token
                </div>
                <Field label="Challenge ID (UUID)" htmlFor="challenge-id">
                  <Input
                    id="challenge-id"
                    value={challengeInput}
                    onChange={(e) => setChallengeInput(e.target.value)}
                    placeholder="cf19b957-f8b2-482c-ac66-71251ede81be"
                  />
                </Field>
                <Field label="Token dari email" htmlFor="verify-token">
                  <Input
                    id="verify-token"
                    value={tokenInput}
                    onChange={(e) => setTokenInput(e.target.value)}
                    placeholder="Tempel token verifikasi"
                  />
                </Field>
                <Button type="submit" variant="outline" size="sm" disabled={verifying}>
                  {verifying ? "Memverifikasi…" : "Verifikasi & Buka Tiket"}
                </Button>
              </form>
            )}
          </Card>

          <Card className="h-fit p-5">
            <CardHeader title="Punya akun Tiquet?" />
            <p className="mt-2 text-sm text-muted">
              Jika kamu membeli tiket saat sudah login, semua pesanan dan e-ticket tersimpan
              otomatis di akun kamu.
            </p>
            <ButtonLink href="/login?next=/tickets" className="mt-4 w-full">
              <LogIn className="h-4 w-4" /> Masuk ke Akun
            </ButtonLink>
          </Card>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Session bar + Clean Tabs */}
          <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="flex flex-wrap items-center gap-2 text-sm text-navy-800">
              <span className="inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              <span>
                Akses email terverifikasi
                {sessionEmail ? (
                  <>
                    {" "}
                    untuk <strong className="font-semibold text-navy-900">{sessionEmail}</strong>
                  </>
                ) : (
                  ""
                )}{" "}
                <span className="text-xs text-muted">(berlaku 30 menit)</span>
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void loadGuestData(sessionToken)}
                disabled={loadingData}
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingData ? "animate-spin" : ""}`} /> Muat ulang
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={handleLogoutSession}>
                <LogOut className="h-3.5 w-3.5" /> Keluar sesi
              </Button>
            </div>
          </Card>

          {/* Navigation Tabs */}
          <div className="flex flex-wrap items-center gap-2 border-b border-line pb-3">
            <button
              type="button"
              onClick={() => setActiveTab("tickets")}
              className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition ${
                activeTab === "tickets"
                  ? "bg-navy-900 text-white shadow-xs"
                  : "border border-line bg-surface text-muted hover:text-navy-900"
              }`}
            >
              <TicketIcon className="h-4 w-4" />
              E-Ticket Aktif ({tickets.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("orders")}
              className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition ${
                activeTab === "orders"
                  ? "bg-navy-900 text-white shadow-xs"
                  : "border border-line bg-surface text-muted hover:text-navy-900"
              }`}
            >
              <Receipt className="h-4 w-4" />
              Riwayat Pesanan ({orders.length})
            </button>
          </div>

          {loadingData ? (
            <Alert tone="info">Memuat e-ticket dan riwayat pesanan…</Alert>
          ) : activeTab === "tickets" ? (
            <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
              {/* Left: Active E-Tickets only (clean, no expired clutter) */}
              <section className="space-y-3">
                {tickets.length === 0 ? (
                  <EmptyState
                    icon={<TicketIcon className="h-5 w-5" />}
                    title="Belum ada e-ticket terbit"
                    description="E-ticket akan muncul di sini setelah pembayaranmu terkonfirmasi."
                  />
                ) : (
                  tickets.map((ticket) => {
                    const isSelected = selectedTicket?.id === ticket.id;
                    return (
                      <Card
                        key={ticket.id}
                        className={`p-4 transition ${
                          isSelected
                            ? "border-navy-900/40 ring-2 ring-gold-500/50"
                            : "hover:border-navy-900/25"
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-semibold text-navy-900">
                                {ticket.event_title}
                              </span>
                              <StatusBadge value={ticket.status} map={ticketStatusMeta} />
                            </div>
                            <div className="mt-1 text-sm font-medium text-navy-700">
                              {ticket.ticket_name}
                            </div>
                            <div className="mt-1.5 flex flex-wrap gap-3 text-xs text-muted">
                              <span className="font-mono">Kode: {ticket.code}</span>
                              {ticket.event_start_at && (
                                <span className="inline-flex items-center gap-1">
                                  <CalendarDays className="h-3 w-3" />{" "}
                                  {formatDateTime(ticket.event_start_at)}
                                </span>
                              )}
                              {ticket.venue_name && (
                                <span className="inline-flex items-center gap-1">
                                  <MapPin className="h-3 w-3" /> {ticket.venue_name}
                                  {ticket.venue_city ? `, ${ticket.venue_city}` : ""}
                                </span>
                              )}
                            </div>
                          </div>
                          <Button
                            type="button"
                            size="sm"
                            variant={isSelected ? "navy" : "outline"}
                            disabled={loadingTicketId === ticket.id}
                            onClick={() => void handleOpenTicket(ticket)}
                          >
                            <QrCode className="h-3.5 w-3.5" />
                            {loadingTicketId === ticket.id
                              ? "Memuat…"
                              : isSelected
                                ? "Sedang Dibuka"
                                : "Lihat Invoice & QR"}
                          </Button>
                        </div>
                      </Card>
                    );
                  })
                )}
              </section>

              {/* Right: Invoice Summary FIRST → then QR Code + Download PNG / Print */}
              <aside>
                <Card className="sticky top-24 p-5">
                  <CardHeader
                    title={
                      <span className="flex items-center gap-2">
                        <Receipt className="h-4 w-4 text-gold-600" /> Invoice &amp; E-Ticket
                      </span>
                    }
                    action={
                      selectedTicket ? (
                        <StatusBadge value={selectedTicket.status} map={ticketStatusMeta} />
                      ) : undefined
                    }
                  />

                  {!selectedTicket ? (
                    <p className="mt-3 text-sm text-muted">
                      Pilih salah satu e-ticket di sebelah kiri untuk melihat rincian invoice dan
                      mengunduh QR Code.
                    </p>
                  ) : (
                    <div className="mt-4 space-y-5">
                      {/* Invoice / Purchase Details */}
                      <div className="rounded-control border border-line bg-canvas p-4 text-left">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                            Invoice Pembelian
                          </span>
                          <span className="font-mono text-xs text-muted">
                            #{selectedTicket.order_id.slice(0, 8)}
                          </span>
                        </div>
                        <h3 className="mt-1.5 text-base font-bold text-navy-900">
                          {selectedTicket.event_title}
                        </h3>
                        <p className="text-xs text-muted">
                          {selectedTicket.event_start_at
                            ? formatDateTime(selectedTicket.event_start_at)
                            : ""}
                          {selectedTicket.venue_name
                            ? ` · ${selectedTicket.venue_name}${selectedTicket.venue_city ? `, ${selectedTicket.venue_city}` : ""}`
                            : ""}
                        </p>

                        {selectedOrderDetail && (
                          <div className="mt-3 space-y-1.5 border-t border-dashed border-line pt-3 text-xs">
                            {selectedOrderDetail.items && selectedOrderDetail.items.length > 0 ? (
                              selectedOrderDetail.items.map((item) => (
                                <div
                                  key={item.ticket_type_id}
                                  className="flex items-center justify-between gap-2"
                                >
                                  <span className="text-navy-800">
                                    {item.quantity} × {item.ticket_name}
                                  </span>
                                  <Price value={item.subtotal} className="text-xs font-semibold" />
                                </div>
                              ))
                            ) : (
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-navy-800">1 × {selectedTicket.ticket_name}</span>
                                <Price
                                  value={selectedOrderDetail.subtotal}
                                  className="text-xs font-semibold"
                                />
                              </div>
                            )}

                            <SummaryRow label="Biaya layanan" className="pt-1 text-xs">
                              <Price value={selectedOrderDetail.platform_fee} className="text-xs" />
                            </SummaryRow>
                            {selectedOrderDetail.tax > 0 && (
                              <SummaryRow label="Pajak" className="text-xs">
                                <Price value={selectedOrderDetail.tax} className="text-xs" />
                              </SummaryRow>
                            )}
                            <div className="my-1.5 border-t border-line" />
                            <SummaryRow label="Total dibayar" className="text-sm font-bold">
                              <Price
                                value={selectedOrderDetail.total}
                                className="text-sm font-bold text-navy-900"
                              />
                            </SummaryRow>
                            {selectedOrderDetail.paid_at && (
                              <div className="pt-1 text-[11px] text-muted">
                                Dibayar pada {formatDateTime(selectedOrderDetail.paid_at)}
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      {/* QR Code Block */}
                      <div className="flex flex-col items-center text-center">
                        <div className="text-xs font-semibold uppercase tracking-wider text-muted">
                          QR Code Masuk Venue
                        </div>
                        <div className="mt-1 text-sm font-semibold text-navy-900">
                          {selectedTicket.ticket_name}
                        </div>
                        <p className="mt-0.5 font-mono text-xs text-muted">{selectedTicket.code}</p>

                        {selectedTicket.qr_payload ? (
                          <div
                            ref={qrContainerRef}
                            className="mt-3 rounded-xl border border-line bg-white p-4 shadow-xs"
                          >
                            <QRCodeSVG value={selectedTicket.qr_payload} size={196} />
                          </div>
                        ) : (
                          <Alert tone="warning" className="mt-3 w-full text-left">
                            QR payload belum tersedia untuk tiket ini.
                          </Alert>
                        )}

                        <p className="mt-3 text-xs text-muted">
                          Tunjukkan QR Code ini ke petugas gate saat masuk lokasi event.
                        </p>

                        {selectedTicket.qr_payload && (
                          <div className="mt-4 grid w-full grid-cols-2 gap-2">
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => void handleDownloadQr()}
                              disabled={downloadingQr}
                              className="w-full"
                            >
                              <Download className="h-3.5 w-3.5" />
                              {downloadingQr ? "Menyimpan…" : "Unduh QR"}
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => window.print()}
                              className="w-full"
                            >
                              <Printer className="h-3.5 w-3.5" />
                              Cetak / PDF
                            </Button>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </Card>
              </aside>
            </div>
          ) : (
            /* Tab 2: Order History with Clean Status Filter */
            <section className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    { id: "all", label: `Semua (${orders.length})` },
                    { id: "paid", label: `Lunas (${paidOrderCount})` },
                    { id: "pending", label: `Menunggu (${pendingOrderCount})` },
                    { id: "inactive", label: `Kedaluwarsa / Batal (${inactiveOrderCount})` },
                  ] as const
                ).map((pill) => (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setOrderFilter(pill.id)}
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                      orderFilter === pill.id
                        ? "bg-gold-500 text-navy-950"
                        : "border border-line bg-surface text-muted hover:text-navy-900"
                    }`}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>

              {filteredOrders.length === 0 ? (
                <EmptyState
                  title="Tidak ada pesanan pada filter ini"
                  description="Coba pilih filter status lain untuk melihat riwayat pesananmu."
                />
              ) : (
                <div className="space-y-3">
                  {filteredOrders.map((order) => {
                    const orderTickets = tickets.filter((t) => t.order_id === order.id);
                    return (
                      <Card
                        key={order.id}
                        className={`p-4 ${highlightOrderId === order.id ? "ring-2 ring-gold-500" : ""}`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-semibold text-navy-900">
                                {order.event_title}
                              </span>
                              <StatusBadge value={order.status} map={orderStatusMeta} />
                            </div>
                            <div className="mt-1 text-xs text-muted">
                              Invoice #{order.id.slice(0, 8)} · {formatDateTime(order.created_at)}
                            </div>
                            {order.items && order.items.length > 0 && (
                              <div className="mt-2 flex flex-wrap gap-2">
                                {order.items.map((item) => (
                                  <span
                                    key={item.ticket_type_id}
                                    className="rounded-md bg-canvas px-2 py-0.5 text-xs text-navy-800"
                                  >
                                    {item.quantity} × {item.ticket_name}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                          <div className="flex flex-col items-end gap-2">
                            <Price value={order.total} className="text-base font-bold" />
                            {order.status === "pending" && (
                              <ButtonLink
                                href={`/guest/checkout/${order.id}`}
                                size="sm"
                                variant="outline"
                              >
                                Lanjut Bayar
                              </ButtonLink>
                            )}
                            {order.status === "paid" && orderTickets.length > 0 && (
                              <Button
                                type="button"
                                size="sm"
                                variant="navy"
                                onClick={() => {
                                  setActiveTab("tickets");
                                  void handleOpenTicket(orderTickets[0]);
                                }}
                              >
                                <QrCode className="h-3.5 w-3.5" /> Lihat E-Ticket &amp; QR
                              </Button>
                            )}
                          </div>
                        </div>
                      </Card>
                    );
                  })}
                </div>
              )}
            </section>
          )}
        </div>
      )}
    </main>
  );
}
