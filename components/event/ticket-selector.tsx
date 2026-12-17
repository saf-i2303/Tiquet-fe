"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Check, Lock, LogIn, ShieldCheck, Tag, Ticket, UserRound, X } from "lucide-react";
import { Venue3DTrigger } from "@/components/event/venue-3d-modal";
import { useAuth } from "@/components/providers/auth-provider";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { EmptyState } from "@/components/ui/empty-state";
import { Price } from "@/components/ui/price";
import { QuantityStepper } from "@/components/ui/quantity-stepper";
import { ApiError, getApiErrorMessage, getUserFromStorage } from "@/lib/api";
import { cn, formatRupiah } from "@/lib/utils";
import {
  clearGuestIdempotencyKey,
  clearTicketSelectionDraft,
  createGuestOrder,
  getOrCreateGuestIdempotencyKey,
  loadTicketSelectionDraft,
  saveGuestCheckoutEmail,
  saveGuestCheckoutToken,
  saveTicketSelectionDraft,
} from "@/services/guestServices";
import { createOrder } from "@/services/order.service";
import {
  getPricingConfig,
  validateVoucherForCustomer,
  type PricingConfig,
  type ValidateVoucherResult,
} from "@/services/voucherServices";
import type { EventCategory, TicketType } from "@/types/event";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function TicketSelector({
  eventId,
  eventTitle = "Event",
  eventCategory = "konser",
  ticketTypes,
  defaultPhone,
  error,
}: {
  eventId: string;
  eventTitle?: string;
  eventCategory?: EventCategory;
  ticketTypes: TicketType[];
  defaultPhone?: string;
  error?: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlVoucher = (searchParams.get("voucher") ?? "").trim().toUpperCase();
  const urlMinSubtotal = Number(searchParams.get("min") ?? 0);
  const { user } = useAuth();
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [activeTicketId, setActiveTicketId] = useState<string | null>(null);
  const [guestMode, setGuestMode] = useState(false);
  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [pricing, setPricing] = useState<PricingConfig>({
    platform_fee: 5000,
    tax_rate_percent: 10,
    currency: "IDR",
  });
  const [voucherInput, setVoucherInput] = useState(urlVoucher);
  const [appliedVoucher, setAppliedVoucher] = useState<ValidateVoucherResult | null>(null);
  const [voucherLoading, setVoucherLoading] = useState(false);
  const [voucherError, setVoucherError] = useState("");
  const autoAppliedKeyRef = useRef("");

  useEffect(() => {
    let active = true;
    getPricingConfig()
      .then((cfg) => {
        if (active && cfg) setPricing(cfg);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  // Restore saved ticket selection when returning from /login or switching flows.
  useEffect(() => {
    let active = true;
    void (async () => {
      await Promise.resolve();
      if (!active) return;
      const draft = loadTicketSelectionDraft(eventId);
      if (Object.keys(draft).length === 0) return;
      const validIds = new Set(ticketTypes.map((ticket) => ticket.id));
      const filtered: Record<string, number> = {};
      for (const [id, qty] of Object.entries(draft)) {
        if (!validIds.has(id)) continue;
        const ticket = ticketTypes.find((item) => item.id === id);
        if (!ticket) continue;
        const remaining = Math.max(0, ticket.quota - ticket.sold);
        const max = Math.min(remaining, ticket.maxPerOrder);
        if (max > 0) filtered[id] = Math.min(qty, max);
      }
      if (active && Object.keys(filtered).length > 0) {
        setQuantities(filtered);
      }
    })();
    return () => {
      active = false;
    };
  }, [eventId, ticketTypes]);

  function updateQuantity(ticketId: string, next: number) {
    setQuantities((prev) => {
      const updated = { ...prev, [ticketId]: next };
      saveTicketSelectionDraft(eventId, updated);
      return updated;
    });
  }

  const selected = useMemo(
    () => ticketTypes.filter((ticket) => (quantities[ticket.id] ?? 0) > 0),
    [quantities, ticketTypes],
  );
  const count = selected.reduce((total, ticket) => total + (quantities[ticket.id] ?? 0), 0);
  const subtotal = selected.reduce(
    (total, ticket) => total + ticket.price * (quantities[ticket.id] ?? 0),
    0,
  );

  const session = user ?? getUserFromStorage();

  // Auto-apply voucher from ?voucher= query param once the logged-in buyer selects tickets.
  useEffect(() => {
    if (!urlVoucher || !session || subtotal <= 0) return;
    const key = `${urlVoucher}:${subtotal}`;
    if (autoAppliedKeyRef.current === key) return;
    autoAppliedKeyRef.current = key;
    let active = true;
    void validateVoucherForCustomer(eventId, urlVoucher, subtotal)
      .then((res) => {
        if (!active) return;
        setAppliedVoucher(res);
        setVoucherInput(res.code);
        setVoucherError("");
      })
      .catch((err) => {
        if (!active) return;
        setAppliedVoucher(null);
        setVoucherError(getApiErrorMessage(err, "Syarat minimum transaksi voucher belum terpenuhi."));
      });
    return () => {
      active = false;
    };
  }, [eventId, session, subtotal, urlVoucher]);

  // Recalculate discount/tax/total dynamically matching BE pricing policy.
  const effectiveVoucher = subtotal > 0 ? appliedVoucher : null;
  const discountAmount = effectiveVoucher && session ? Math.min(effectiveVoucher.discount_amount, subtotal) : 0;
  const taxableAmount = Math.max(0, subtotal - discountAmount);
  const platformFee = subtotal > 0 ? pricing.platform_fee : 0;
  const taxAmount =
    taxableAmount > 0 ? Math.round((taxableAmount * pricing.tax_rate_percent) / 100) : 0;
  const estimatedTotal = taxableAmount + platformFee + taxAmount;

  async function handleApplyVoucher() {
    if (!session || voucherLoading) return;
    const code = voucherInput.trim().toUpperCase();
    if (!code) {
      setVoucherError("Masukkan kode voucher terlebih dahulu.");
      return;
    }
    if (subtotal <= 0) {
      setVoucherError("Pilih minimal 1 tiket sebelum menerapkan voucher.");
      return;
    }
    setVoucherLoading(true);
    setVoucherError("");
    try {
      const res = await validateVoucherForCustomer(eventId, code, subtotal);
      setAppliedVoucher(res);
      setVoucherInput(res.code);
    } catch (err) {
      setAppliedVoucher(null);
      setVoucherError(getApiErrorMessage(err, "Kode voucher tidak valid."));
    } finally {
      setVoucherLoading(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setSubmitError("");

    const items = selected.map((ticket) => ({
      ticketTypeId: ticket.id,
      qty: quantities[ticket.id] ?? 0,
    }));
    if (items.length === 0) {
      setSubmitError("Pilih minimal satu tiket sebelum lanjut.");
      return;
    }

    // Logged-in customer checkout flow (preserved as-is).
    if (session) {
      const formData = new FormData(event.currentTarget);
      setSubmitting(true);
      try {
        const order = await createOrder({
          eventId: formData.get("eventId")?.toString() ?? eventId,
          customer: session,
          items,
          customerPhone: formData.get("phone")?.toString() || undefined,
          voucherCode: appliedVoucher?.code,
        });

        if (!order) {
          setSubmitError("Fitur checkout belum tersedia.");
          setSubmitting(false);
          return;
        }
        clearTicketSelectionDraft(eventId);
        router.push(`/checkout/${order.id}`);
      } catch (err) {
        setSubmitError(getApiErrorMessage(err, "Gagal membuat order. Silakan coba lagi."));
        setSubmitting(false);
      }
      return;
    }

    // Guest checkout flow.
    if (!guestMode) {
      setGuestMode(true);
      return;
    }

    const trimmedName = guestName.trim();
    const trimmedEmail = guestEmail.trim();
    if (trimmedName.length < 2 || trimmedName.length > 100) {
      setSubmitError("Nama lengkap harus 2 hingga 100 karakter.");
      return;
    }
    if (!emailPattern.test(trimmedEmail)) {
      setSubmitError("Format email belum benar.");
      return;
    }

    const payload = {
      name: trimmedName,
      email: trimmedEmail,
      items: items.map((item) => ({
        ticket_type_id: item.ticketTypeId,
        quantity: item.qty,
      })),
    };
    const idempotencyKey = getOrCreateGuestIdempotencyKey(payload);

    setSubmitting(true);
    try {
      const result = await createGuestOrder(payload, idempotencyKey);
      saveGuestCheckoutToken(result.order.id, result.checkout_token);
      saveGuestCheckoutEmail(result.order.id, payload.email);
      clearGuestIdempotencyKey(payload);
      clearTicketSelectionDraft(eventId);
      router.push(`/guest/checkout/${result.order.id}`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 503) {
        setSubmitError(
          "Checkout tamu belum diaktifkan pada server (konfigurasi email/secret tamu belum diisi). Silakan masuk dengan akun untuk melanjutkan.",
        );
      } else {
        setSubmitError(getApiErrorMessage(err, "Gagal membuat pesanan. Silakan coba lagi."));
      }
      setSubmitting(false);
    }
  }

  function handleSelectFromStageMap(ticketId: string) {
    setActiveTicketId(ticketId);
    const ticket = ticketTypes.find((item) => item.id === ticketId);
    if (!ticket) return;
    const remaining = Math.max(0, ticket.quota - ticket.sold);
    const max = Math.min(remaining, ticket.maxPerOrder);
    if (max <= 0) return;
    const currentQty = quantities[ticketId] ?? 0;
    if (currentQty === 0) {
      updateQuantity(ticketId, 1);
    }
    const cardEl = document.getElementById(`ticket-card-${ticketId}`);
    cardEl?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  const loginNextHref = `/login?next=${encodeURIComponent(`/events/${eventId}/tickets`)}`;

  return (
    <form onSubmit={handleSubmit} className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
      <input type="hidden" name="eventId" value={eventId} />

      <div className="space-y-4">
        {error && (
          <Alert tone={error === "empty" ? "warning" : "danger"}>
            {error === "empty"
              ? "Pilih minimal satu tiket sebelum lanjut."
              : "Tiket yang kamu pilih tidak tersedia. Coba jumlah lain."}
          </Alert>
        )}

        {urlVoucher && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-card border border-gold-400/50 bg-gold-500/10 px-4 py-3 text-xs">
            <div className="flex items-center gap-2 text-navy-900">
              <Tag className="h-4 w-4 shrink-0 text-gold-600" aria-hidden="true" />
              {effectiveVoucher ? (
                <span>
                  Promo <strong className="font-mono font-bold">{effectiveVoucher.code}</strong>{" "}
                  aktif! Kamu hemat{" "}
                  <strong className="text-emerald-700">
                    {formatRupiah(effectiveVoucher.discount_amount)}
                  </strong>
                  .
                </span>
              ) : (
                <span>
                  Kode promo <strong className="font-mono font-bold">{urlVoucher}</strong> sudah
                  terisi otomatis.{" "}
                  {urlMinSubtotal > 0
                    ? `Pilih tiket minimal ${formatRupiah(urlMinSubtotal)} agar diskon langsung aktif.`
                    : "Pilih minimal 1 tiket agar diskon langsung aktif."}
                </span>
              )}
            </div>
          </div>
        )}

        <Venue3DTrigger
          eventId={eventId}
          eventTitle={eventTitle}
          category={eventCategory}
          ticketTypes={ticketTypes}
          onSelectTicket={handleSelectFromStageMap}
          mode="banner"
        />

        {ticketTypes.map((ticket) => {
          const remaining = Math.max(0, ticket.quota - ticket.sold);
          const max = Math.min(remaining, ticket.maxPerOrder);
          const value = quantities[ticket.id] ?? 0;
          const soldOut = remaining <= 0;
          const isHighlighted = activeTicketId === ticket.id || value > 0;

          return (
            <div
              key={ticket.id}
              id={`ticket-card-${ticket.id}`}
              onMouseEnter={() => setActiveTicketId(ticket.id)}
              onMouseLeave={() => setActiveTicketId(null)}
              className={cn(
                "card p-5 transition-all duration-200",
                isHighlighted && "border-gold-400 ring-2 ring-gold-400/25",
              )}
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="type-subhead text-navy-900">{ticket.name}</h3>
                    <Badge tone={soldOut ? "red" : "green"}>
                      {soldOut ? "Habis" : `Sisa ${remaining}`}
                    </Badge>
                  </div>
                  <p className="body-copy mt-1 max-w-lg text-muted">{ticket.description}</p>
                  <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-navy-800">
                    {ticket.benefits.map((benefit) => (
                      <li key={benefit} className="flex items-center gap-1.5">
                        <Check className="h-3.5 w-3.5 shrink-0 text-gold-600" strokeWidth={2.5} aria-hidden />
                        {benefit}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="flex shrink-0 flex-col items-end gap-2">
                  <div className="text-right">
                    <div className="text-xs text-muted">Harga / tiket</div>
                    <Price value={ticket.price} className="text-lg" />
                  </div>
                  <QuantityStepper
                    value={value}
                    onChange={(next) => updateQuantity(ticket.id, next)}
                    max={max}
                    disabled={soldOut}
                    ariaLabel={`Jumlah tiket ${ticket.name}`}
                  />
                  {!soldOut && (
                    <div className="text-xs text-muted">Maks. {ticket.maxPerOrder} per transaksi</div>
                  )}
                </div>
              </div>

              {selected.some((item) => item.id === ticket.id) && (
                <>
                  <input type="hidden" name="ticketTypeId" value={ticket.id} />
                  <input type="hidden" name="qty" value={value} />
                </>
              )}
            </div>
          );
        })}
      </div>

      <aside className="card h-fit p-5 lg:sticky lg:top-24">
        <h2 className="type-subhead flex items-center gap-2 text-navy-900">
          <Ticket className="h-4 w-4 text-gold-600" aria-hidden /> Ringkasan
        </h2>

        <div className="mt-4">
          {selected.length === 0 ? (
            <EmptyState
              title="Belum ada tiket dipilih"
              description="Pilih tiket di daftar untuk melanjutkan."
              className="px-4 py-6"
            />
          ) : (
            <div className="space-y-2 text-sm">
              {selected.map((ticket) => (
                <div key={ticket.id} className="flex justify-between gap-2">
                  <span className="min-w-0 truncate">
                    {ticket.name} × {quantities[ticket.id]}
                  </span>
                  <Price
                    value={ticket.price * (quantities[ticket.id] ?? 0)}
                    className="shrink-0 text-sm"
                  />
                </div>
              ))}
            </div>
          )}
        </div>

        {session ? (
          <div className="mt-5">
            <label className="label" htmlFor="phone">
              Nomor WhatsApp
            </label>
            <input
              id="phone"
              name="phone"
              defaultValue={defaultPhone}
              placeholder="08xxxxxxxxxx"
              className="input"
            />
          </div>
        ) : guestMode ? (
          <div className="mt-5 space-y-3 rounded-control border border-line bg-canvas p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-navy-900">
                Data pembeli
              </span>
              <button
                type="button"
                onClick={() => {
                  setGuestMode(false);
                  setSubmitError("");
                }}
                className="text-xs font-medium text-muted hover:text-navy-900"
              >
                Ganti metode
              </button>
            </div>
            <div>
              <label className="label" htmlFor="guest-name">
                Nama lengkap
              </label>
              <input
                id="guest-name"
                name="guestName"
                required
                minLength={2}
                maxLength={100}
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                placeholder="Contoh: Rani Aditya"
                className="input"
              />
            </div>
            <div>
              <label className="label" htmlFor="guest-email">
                Email penerima e-ticket
              </label>
              <input
                id="guest-email"
                name="guestEmail"
                type="email"
                required
                value={guestEmail}
                onChange={(e) => setGuestEmail(e.target.value)}
                placeholder="rani@example.com"
                className="input"
              />
              <p className="mt-1 text-xs text-muted">
                Tautan akses e-ticket &amp; QR dikirim ke email ini setelah pembayaran terkonfirmasi.
              </p>
            </div>
          </div>
        ) : null}

        <div className="my-5 border-t border-dashed border-line" />

        {/* Voucher / Promo Code Box (Logged-in Customer Only) */}
        <div className="mb-4 rounded-xl border border-line bg-canvas/60 p-3">
          <div className="flex items-center justify-between gap-2 text-xs font-bold text-navy-900">
            <span className="inline-flex items-center gap-1.5">
              <Tag className="h-3.5 w-3.5 text-gold-600" /> Kode Promo / Voucher
            </span>
            {!session && (
              <span className="inline-flex items-center gap-1 rounded-full bg-surface px-2 py-0.5 text-[10px] font-semibold text-muted">
                <Lock className="h-2.5 w-2.5" /> Khusus Akun
              </span>
            )}
          </div>

          {session ? (
            <div className="mt-2 space-y-2">
              {appliedVoucher ? (
                <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-500/35 bg-success-soft px-2.5 py-2 text-xs text-success">
                  <span className="font-bold">
                    {appliedVoucher.code} (−Rp{discountAmount.toLocaleString("id-ID")})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setAppliedVoucher(null);
                      setVoucherError("");
                    }}
                    className="cursor-pointer rounded p-0.5 hover:bg-emerald-500/15"
                    aria-label="Hapus voucher"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={voucherInput}
                    onChange={(e) => setVoucherInput(e.target.value.toUpperCase())}
                    placeholder="Masukkan kode promo"
                    className="input flex-1 py-1.5 font-mono text-xs uppercase"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={voucherLoading || count === 0}
                    onClick={() => void handleApplyVoucher()}
                  >
                    {voucherLoading ? "…" : "Pakai"}
                  </Button>
                </div>
              )}
              {voucherError && <p className="text-[11px] font-medium text-danger">{voucherError}</p>}
            </div>
          ) : (
            <p className="mt-1.5 text-[11px] leading-relaxed text-muted">
              Punya kode voucher?{" "}
              <a
                href={loginNextHref}
                onClick={() => saveTicketSelectionDraft(eventId, quantities)}
                className="font-semibold text-navy-900 underline"
              >
                Masuk dengan akun
              </a>{" "}
              untuk menerapkan diskon promo.
            </p>
          )}
        </div>

        <div className="space-y-1.5 text-sm">
          <div className="flex justify-between gap-2 text-muted">
            <span>Total tiket</span>
            <span className="font-semibold text-navy-900">{count}</span>
          </div>
          <div className="flex justify-between gap-2 text-muted">
            <span>Subtotal</span>
            <Price value={subtotal} className="text-sm" />
          </div>
          {discountAmount > 0 && (
            <div className="flex justify-between gap-2 text-success">
              <span>Diskon ({appliedVoucher?.code})</span>
              <span className="font-semibold">−Rp{discountAmount.toLocaleString("id-ID")}</span>
            </div>
          )}
          {subtotal > 0 && (
            <>
              <div className="flex justify-between gap-2 text-muted">
                <span>Pajak hiburan ({pricing.tax_rate_percent}%)</span>
                <Price value={taxAmount} className="text-sm" />
              </div>
              <div className="flex justify-between gap-2 text-muted">
                <span>Biaya layanan platform</span>
                <Price value={platformFee} className="text-sm" />
              </div>
              <div className="mt-2 flex justify-between gap-2 border-t border-line pt-2 text-base font-extrabold text-navy-900">
                <span>Estimasi total</span>
                <Price value={estimatedTotal} className="text-base font-extrabold" />
              </div>
            </>
          )}
        </div>

        {submitError && (
          <Alert tone="danger" className="mt-4">
            {submitError}
          </Alert>
        )}

        {session ? (
          <Button type="submit" disabled={count === 0 || submitting} className="mt-5 w-full">
            {submitting ? "Membuat pesanan…" : "Lanjut ke Pembayaran"}{" "}
            <ArrowRight className="h-4 w-4" />
          </Button>
        ) : guestMode ? (
          <div className="mt-5 space-y-2">
            <Button type="submit" disabled={count === 0 || submitting} className="w-full">
              {submitting ? "Membuat pesanan…" : "Lanjut ke Pembayaran"}{" "}
              <ArrowRight className="h-4 w-4" />
            </Button>
            <ButtonLink
              href={loginNextHref}
              variant="ghost"
              size="sm"
              className="w-full"
              onClick={() => saveTicketSelectionDraft(eventId, quantities)}
            >
              <LogIn className="h-3.5 w-3.5" /> Atau masuk dengan akun
            </ButtonLink>
          </div>
        ) : (
          <div className="mt-5 space-y-2">
            <ButtonLink
              href={loginNextHref}
              className="w-full"
              onClick={() => saveTicketSelectionDraft(eventId, quantities)}
            >
              <LogIn className="h-4 w-4" /> Masuk untuk Checkout
            </ButtonLink>
            <Button
              type="button"
              variant="outline"
              disabled={count === 0}
              onClick={() => {
                saveTicketSelectionDraft(eventId, quantities);
                setGuestMode(true);
                setSubmitError("");
              }}
              className="w-full"
            >
              <UserRound className="h-4 w-4" /> Lanjut tanpa akun
            </Button>
          </div>
        )}

        <p className="mt-3 flex items-start gap-2 text-xs text-muted">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-gold-600" aria-hidden />
          Harga, biaya layanan, dan ketersediaan dikonfirmasi oleh server saat checkout.
        </p>
      </aside>
    </form>
  );
}
