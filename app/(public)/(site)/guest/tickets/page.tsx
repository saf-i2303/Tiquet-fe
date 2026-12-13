"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  CalendarDays,
  CheckCircle2,
  KeyRound,
  LogIn,
  LogOut,
  Mail,
  MapPin,
  QrCode,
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
import { ApiError, getApiErrorMessage } from "@/lib/api";
import { orderStatusMeta, ticketStatusMeta } from "@/lib/constants";
import { formatDateTime } from "@/lib/utils";
import {
  clearGuestSessionToken,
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

export default function GuestTicketsPage() {
  const { user } = useAuth();
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [sessionEmail, setSessionEmail] = useState<string | null>(null);
  const [orders, setOrders] = useState<GuestOrder[]>([]);
  const [tickets, setTickets] = useState<GuestTicket[]>([]);
  const [selectedTicket, setSelectedTicket] = useState<GuestTicket | null>(null);
  const [highlightOrderId, setHighlightOrderId] = useState<string | null>(null);

  const [emailInput, setEmailInput] = useState("");
  const [challengeInput, setChallengeInput] = useState("");
  const [tokenInput, setTokenInput] = useState("");
  const [showManualVerify, setShowManualVerify] = useState(false);

  const [requesting, setRequesting] = useState(false);
  const [requestSent, setRequestSent] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [loadingData, setLoadingData] = useState(false);
  const [loadingTicketId, setLoadingTicketId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState("");

  const loadGuestData = useCallback(async (token: string) => {
    setLoadingData(true);
    setErrorMsg("");
    try {
      const [ordersRes, ticketsRes] = await Promise.all([
        listGuestOrders(token, { page: 1, limit: 20 }),
        listGuestTickets(token, { page: 1, limit: 20 }),
      ]);
      setOrders(ordersRes.items ?? []);
      setTickets(ticketsRes.items ?? []);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        clearGuestSessionToken();
        setSessionToken(null);
        setSessionEmail(null);
        setErrorMsg("Sesi tamu sudah berakhir atau tidak valid. Silakan minta tautan verifikasi baru.");
      } else {
        setErrorMsg(getApiErrorMessage(err, "Gagal memuat riwayat pesanan tamu."));
      }
    } finally {
      setLoadingData(false);
    }
  }, []);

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
        await loadGuestData(res.access_token);
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          setErrorMsg(
            "Tautan atau kode verifikasi tidak valid, sudah dipakai, atau telah kedaluwarsa. Silakan minta tautan baru.",
          );
        } else if (err instanceof ApiError && err.status === 503) {
          setErrorMsg(
            "Verifikasi pesanan tamu belum diaktifkan pada server. Silakan hubungi admin atau masuk dengan akun.",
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
          // Strip sensitive fragment from browser URL immediately.
          window.history.replaceState(null, "", window.location.pathname + window.location.search);
          await performVerify(challengeId, token, orderId);
          return;
        }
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
        setErrorMsg(
          "Fitur akses pesanan tamu belum dikonfigurasi di server (SMTP/secret belum aktif).",
        );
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

  async function handleOpenTicket(ticketId: string) {
    if (!sessionToken || loadingTicketId) return;
    setLoadingTicketId(ticketId);
    setErrorMsg("");
    try {
      const detail = await getGuestTicket(ticketId, sessionToken);
      setSelectedTicket(detail);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        clearGuestSessionToken();
        setSessionToken(null);
        setErrorMsg("Sesi tamu sudah berakhir. Silakan verifikasi ulang lewat email.");
      } else {
        setErrorMsg(getApiErrorMessage(err, "Gagal memuat detail e-ticket."));
      }
    } finally {
      setLoadingTicketId(null);
    }
  }

  function handleLogoutGuest() {
    clearGuestSessionToken();
    setSessionToken(null);
    setSessionEmail(null);
    setOrders([]);
    setTickets([]);
    setSelectedTicket(null);
    setRequestSent(false);
    setErrorMsg("");
  }

  return (
    <main className="page-container py-8">
      <PageHeader
        kicker="Tiket Saya"
        title="Cari Pesanan & E-Ticket Tamu"
        subtitle="Akses riwayat pesanan dan QR Code e-ticket yang dibeli tanpa akun menggunakan verifikasi email."
        action={
          user ? (
            <ButtonLink href="/tickets" size="sm">
              <TicketIcon className="h-4 w-4" /> Buka Tiket Akun Saya
            </ButtonLink>
          ) : (
            <ButtonLink href="/login?next=/tickets" variant="outline" size="sm">
              <LogIn className="h-4 w-4" /> Masuk sebagai Customer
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
          Memverifikasi tautan akses tamu…
        </Alert>
      )}

      {!sessionToken ? (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <Card className="p-5 sm:p-6">
            <CardHeader
              title="Verifikasi Email Pesanan Tamu"
              description="Masukkan email yang kamu gunakan saat checkout tanpa akun. Tautan sekali pakai akan dikirim ke inbox kamu."
            />

            {requestSent && (
              <Alert tone="success" className="mt-4">
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <p className="font-semibold">Permintaan verifikasi diterima</p>
                    <p className="text-xs">
                      Jika email <strong>{emailInput}</strong> memiliki pesanan tamu, tautan akses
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
                  placeholder="rani@example.com"
                />
              </Field>
              <div className="flex flex-wrap items-center gap-3">
                <Button type="submit" disabled={requesting}>
                  <Mail className="h-4 w-4" />
                  {requesting
                    ? "Mengirim…"
                    : requestSent
                      ? "Kirim Ulang Tautan"
                      : "Kirim Tautan Verifikasi"}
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
              Jika kamu membeli tiket saat sudah login, semua pesanan dan e-ticket tersimpan di akun
              Customer kamu.
            </p>
            <ButtonLink href="/login?next=/tickets" className="mt-4 w-full">
              <LogIn className="h-4 w-4" /> Masuk ke Akun Customer
            </ButtonLink>
          </Card>
        </div>
      ) : (
        <div className="space-y-6">
          <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="text-sm text-navy-800">
              Sesi tamu terverifikasi{sessionEmail ? ` untuk ${sessionEmail}` : ""} (berlaku 30 menit).
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void loadGuestData(sessionToken)}
                disabled={loadingData}
              >
                <RefreshCw className="h-3.5 w-3.5" /> Muat ulang
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={handleLogoutGuest}>
                <LogOut className="h-3.5 w-3.5" /> Keluar sesi
              </Button>
            </div>
          </Card>

          {loadingData ? (
            <Alert tone="info">Memuat pesanan dan e-ticket tamu…</Alert>
          ) : (
            <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
              <div className="space-y-6">
                <section>
                  <h2 className="type-subhead mb-3 text-navy-900">E-Ticket Terbit ({tickets.length})</h2>
                  {tickets.length === 0 ? (
                    <EmptyState
                      icon={<TicketIcon className="h-5 w-5" />}
                      title="Belum ada e-ticket terbit"
                      description="E-ticket akan muncul di sini setelah pembayaran terkonfirmasi oleh server."
                    />
                  ) : (
                    <div className="space-y-3">
                      {tickets.map((ticket) => (
                        <Card key={ticket.id} className="p-4">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-semibold text-navy-900">
                                  {ticket.event_title}
                                </span>
                                <StatusBadge value={ticket.status} map={ticketStatusMeta} />
                              </div>
                              <div className="mt-1 text-sm text-navy-700">{ticket.ticket_name}</div>
                              <div className="mt-1 flex flex-wrap gap-3 text-xs text-muted">
                                <span>Kode: {ticket.code}</span>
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
                              variant={selectedTicket?.id === ticket.id ? "navy" : "outline"}
                              disabled={loadingTicketId === ticket.id}
                              onClick={() => void handleOpenTicket(ticket.id)}
                            >
                              <QrCode className="h-3.5 w-3.5" />
                              {loadingTicketId === ticket.id ? "Memuat…" : "Lihat QR"}
                            </Button>
                          </div>
                        </Card>
                      ))}
                    </div>
                  )}
                </section>

                <section>
                  <h2 className="type-subhead mb-3 text-navy-900">
                    Riwayat Pesanan Tamu ({orders.length})
                  </h2>
                  {orders.length === 0 ? (
                    <EmptyState
                      title="Belum ada riwayat pesanan"
                      description="Tidak ditemukan pesanan tamu untuk email terverifikasi ini."
                    />
                  ) : (
                    <div className="space-y-3">
                      {orders.map((order) => (
                        <Card
                          key={order.id}
                          className={`p-4 ${highlightOrderId === order.id ? "ring-2 ring-gold-500" : ""}`}
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-semibold text-navy-900">
                                  {order.event_title}
                                </span>
                                <StatusBadge value={order.status} map={orderStatusMeta} />
                              </div>
                              <div className="mt-1 text-xs text-muted">
                                Order #{order.id.slice(0, 8)} · {formatDateTime(order.created_at)}
                              </div>
                            </div>
                            <div className="text-right">
                              <Price value={order.total} />
                              {order.status === "pending" && (
                                <div className="mt-1">
                                  <ButtonLink
                                    href={`/guest/checkout/${order.id}`}
                                    size="sm"
                                    variant="outline"
                                  >
                                    Lanjut Bayar
                                  </ButtonLink>
                                </div>
                              )}
                            </div>
                          </div>
                        </Card>
                      ))}
                    </div>
                  )}
                </section>
              </div>

              <aside>
                <Card className="sticky top-24 p-5">
                  <CardHeader
                    title={
                      <span className="flex items-center gap-2">
                        <QrCode className="h-4 w-4 text-navy-700" /> Detail E-Ticket &amp; QR
                      </span>
                    }
                  />
                  {!selectedTicket ? (
                    <p className="mt-3 text-sm text-muted">
                      Pilih salah satu e-ticket di sebelah kiri untuk menampilkan QR Code masuk
                      event.
                    </p>
                  ) : (
                    <div className="mt-4 flex flex-col items-center text-center">
                      <StatusBadge value={selectedTicket.status} map={ticketStatusMeta} />
                      <h3 className="mt-2 text-base font-bold text-navy-900">
                        {selectedTicket.event_title}
                      </h3>
                      <p className="text-sm text-muted">{selectedTicket.ticket_name}</p>
                      <p className="mt-1 font-mono text-xs text-navy-700">{selectedTicket.code}</p>

                      {selectedTicket.qr_payload ? (
                        <div className="mt-4 rounded-control border border-line bg-white p-4">
                          <QRCodeSVG value={selectedTicket.qr_payload} size={200} />
                        </div>
                      ) : (
                        <Alert tone="warning" className="mt-4 w-full text-left">
                          QR payload belum tersedia untuk tiket ini.
                        </Alert>
                      )}

                      <p className="mt-3 text-xs text-muted">
                        Tunjukkan QR Code ini ke petugas gate saat masuk lokasi event.
                      </p>
                    </div>
                  )}
                </Card>
              </aside>
            </div>
          )}
        </div>
      )}
    </main>
  );
}
