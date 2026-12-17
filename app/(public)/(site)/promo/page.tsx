"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Check,
  Clock,
  Copy,
  Flame,
  Percent,
  ShieldCheck,
  Sparkles,
  Tag,
  Ticket,
} from "lucide-react";
import { EventCard } from "@/components/event/event-card";
import { useAuth } from "@/components/providers/auth-provider";
import { usePreferences } from "@/components/providers/preferences-provider";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { EmptyState } from "@/components/ui/empty-state";
import { getApiErrorMessage } from "@/lib/api";
import { cn, formatDate, formatRupiah } from "@/lib/utils";
import { getEvents } from "@/services/eventServices";
import {
  listMyUsedVoucherIds,
  listPublicVouchers,
  type PublicVoucherItem,
} from "@/services/voucherServices";
import type { EventWithStats } from "@/types/event";

type PromoFilter = "all" | "percent" | "fixed";

function buildMarketingCopy(v: PublicVoucherItem, isEn: boolean) {
  const isPercent = v.discount_type === "percent";
  const headline = isPercent
    ? isEn
      ? `Save ${v.discount_value}%${v.max_discount ? ` up to ${formatRupiah(v.max_discount)}` : ""}`
      : `Hemat ${v.discount_value}%${v.max_discount ? ` s/d ${formatRupiah(v.max_discount)}` : ""}`
    : isEn
      ? `Instant ${formatRupiah(v.discount_value)} Off`
      : `Potongan Langsung ${formatRupiah(v.discount_value)}`;

  const hook =
    v.min_subtotal >= 300000
      ? isEn
        ? `Great for buying 2+ tickets · Min. spend ${formatRupiah(v.min_subtotal)}`
        : `Cocok beli 2+ tiket bareng · Min. transaksi ${formatRupiah(v.min_subtotal)}`
      : v.min_subtotal > 0
        ? isEn
          ? `Apply on checkout · Min. spend ${formatRupiah(v.min_subtotal)}`
          : `Pakai kode saat checkout · Min. transaksi ${formatRupiah(v.min_subtotal)}`
        : isEn
          ? "No minimum spend · Apply instantly at checkout"
          : "Tanpa minimal transaksi · Langsung terpotong di checkout";

  return { headline, hook };
}

export default function PromoPage() {
  const { user } = useAuth();
  const { locale } = usePreferences();
  const isEn = locale === "en";

  const [vouchers, setVouchers] = useState<PublicVoucherItem[]>([]);
  const [usedVoucherIds, setUsedVoucherIds] = useState<Set<string>>(() => new Set());
  const [bestDealEvents, setBestDealEvents] = useState<EventWithStats[]>([]);
  const [filter, setFilter] = useState<PromoFilter>("all");
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      listPublicVouchers(),
      getEvents({ sort: "cheapest", perPage: 3 }).catch(() => ({ items: [] as EventWithStats[] })),
      user ? listMyUsedVoucherIds().catch(() => [] as string[]) : Promise.resolve([] as string[]),
    ])
      .then(([voucherData, dealsData, usedIds]) => {
        if (!active) return;
        setVouchers(voucherData);
        setBestDealEvents(dealsData.items ?? []);
        setUsedVoucherIds(new Set(usedIds));
      })
      .catch((err) => {
        if (active) setErrorMsg(getApiErrorMessage(err, "Gagal memuat daftar promo."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user]);

  const filteredVouchers = useMemo(() => {
    if (filter === "all") return vouchers;
    return vouchers.filter((v) => v.discount_type === filter);
  }, [vouchers, filter]);

  function handleCopy(code: string) {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(code).catch(() => undefined);
    }
    setCopiedCode(code);
    window.setTimeout(() => {
      setCopiedCode((curr) => (curr === code ? null : curr));
    }, 2000);
  }

  return (
    <main className="pb-14">
      {/* Modern Full-Bleed Marketing Promo Hero */}
      <section className="relative overflow-hidden bg-navy-950 py-10 text-white">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-gold-500/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 left-10 h-64 w-64 rounded-full bg-sky-500/15 blur-3xl"
        />

        <div className="page-container relative">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-gold-500/20 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-gold-300 ring-1 ring-gold-400/35">
                <Flame className="h-3.5 w-3.5" />
                {isEn ? "Exclusive Concert Deals" : "Promo Spesial Konser"}
              </span>
              <h1 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
                {isEn
                  ? "Nonton Konser Lebih Hemat dengan Voucher Resmi"
                  : "Nonton Konser Lebih Hemat Pakai Kode Promo"}
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-white/80">
                {isEn
                  ? "Grab official organizer promo codes for solo or group tickets. Valid for signed-in Tiquet members."
                  : "Salin kode promo resmi dari penyelenggara untuk beli tiket sendiri atau bareng teman. Berlaku eksklusif untuk akun Tiquet."}
              </p>
            </div>

            <div className="flex items-center gap-3">
              <div className="rounded-2xl border border-white/15 bg-white/10 px-5 py-3 text-center backdrop-blur-md">
                <div className="text-[10px] font-bold uppercase tracking-wider text-white/70">
                  {isEn ? "Active Promos" : "Promo Aktif"}
                </div>
                <div className="font-display text-2xl font-extrabold text-gold-300">
                  {vouchers.length}
                </div>
              </div>
              {!user && (
                <ButtonLink
                  href="/login?next=/promo"
                  className="bg-gold-500 font-bold text-navy-950 shadow-lg hover:bg-gold-400"
                >
                  {isEn ? "Sign In to Claim" : "Masuk untuk Klaim"}
                </ButtonLink>
              )}
            </div>
          </div>

          {/* 3-Step Mini How-To Strip */}
          <div className="mt-7 grid gap-3 sm:grid-cols-3">
            {[
              {
                step: "01",
                title: isEn ? "Copy Promo Code" : "Salin Kode Promo",
                desc: isEn ? "Pick a voucher for your concert" : "Pilih voucher sesuai konser pilihanmu",
              },
              {
                step: "02",
                title: isEn ? "Apply at Checkout" : "Masukkan saat Checkout",
                desc: isEn ? "Paste in the voucher box (logged in)" : "Tempel kode di kolom voucher akun kamu",
              },
              {
                step: "03",
                title: isEn ? "Instant Discount" : "Harga Langsung Terpotong",
                desc: isEn ? "Verified automatically by server" : "Potongan & pajak terhitung otomatis",
              },
            ].map((item) => (
              <div
                key={item.step}
                className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3 backdrop-blur-xs"
              >
                <span className="font-mono text-xs font-extrabold text-gold-300">{item.step}</span>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white">{item.title}</div>
                  <div className="mt-0.5 text-[11px] text-white/65">{item.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="page-container mt-8">
        {errorMsg && (
          <Alert tone="danger" className="mb-6">
            {errorMsg}
          </Alert>
        )}

        {/* Filter Pills */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: "all", label: isEn ? `All Promos (${vouchers.length})` : `Semua Promo (${vouchers.length})` },
                { id: "percent", label: isEn ? "% Discount" : "Diskon Persentase (%)" },
                { id: "fixed", label: isEn ? "Flat Cashback" : "Potongan Langsung (Rp)" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={cn(
                  "cursor-pointer rounded-full border px-4 py-1.5 text-xs font-bold transition-all",
                  filter === tab.id
                    ? "border-navy-900 bg-navy-900 text-white shadow-md"
                    : "border-line bg-surface text-navy-800 shadow-sm hover:border-navy-900/25 hover:shadow-md",
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted">
            <ShieldCheck className="h-4 w-4 text-gold-600" />
            {isEn ? "1x use per customer account" : "Validasi otomatis · 1x per akun"}
          </span>
        </div>

        {/* Perforated Concert Coupon Cards */}
        {loading ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-64 animate-pulse rounded-2xl border border-line bg-surface p-5 shadow-sm"
              />
            ))}
          </div>
        ) : filteredVouchers.length === 0 ? (
          <EmptyState
            icon={<Tag className="h-6 w-6" />}
            title={isEn ? "No matching promos" : "Belum ada promo pada kategori ini"}
            description={
              isEn
                ? "Try another filter or explore upcoming concerts below."
                : "Coba pilih filter promo lain atau jelajahi konser dengan harga terbaik di bawah."
            }
            action={
              <ButtonLink href="/events" variant="navy" className="shadow-sm">
                <Ticket className="h-4 w-4" />
                {isEn ? "Explore Events" : "Jelajahi Event"}
              </ButtonLink>
            }
          />
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filteredVouchers.map((v) => {
              const remaining = Math.max(0, v.quota - v.used_count);
              const usedPct = v.quota > 0 ? Math.min(100, Math.round((v.used_count / v.quota) * 100)) : 0;
              const isCopied = copiedCode === v.code;
              const isUsedByMe = usedVoucherIds.has(v.id);
              const { headline, hook } = buildMarketingCopy(v, isEn);

              return (
                <article
                  key={v.id}
                  className={`group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-line bg-surface shadow-md transition-all ${
                    isUsedByMe ? "opacity-75" : "hover:-translate-y-0.5 hover:shadow-xl"
                  }`}
                >
                  {/* Top Highlight Strip */}
                  <div className="bg-gradient-to-r from-navy-950 via-navy-900 to-navy-950 px-5 py-4 text-white">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-gold-500 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-navy-950">
                        {v.discount_type === "percent" ? (
                          <Percent className="h-3 w-3" />
                        ) : (
                          <Sparkles className="h-3 w-3" />
                        )}
                        {v.discount_type === "percent" ? "Diskon %" : "Potongan Rp"}
                      </span>
                      <span className="text-[11px] font-semibold text-gold-300">
                        {isEn ? `${remaining} left` : `Sisa ${remaining} kuota`}
                      </span>
                    </div>

                    <div className="mt-2.5 font-display text-lg font-extrabold leading-snug text-white">
                      {headline}
                    </div>
                    <p className="mt-1 text-[11px] leading-snug text-white/75">{hook}</p>
                  </div>

                  {/* Perforated Ticket Divider */}
                  <div className="relative flex items-center">
                    <span
                      aria-hidden="true"
                      className="h-5 w-2.5 rounded-r-full border border-l-0 border-line bg-canvas"
                    />
                    <div className="flex-1 border-t border-dashed border-line" />
                    <span
                      aria-hidden="true"
                      className="h-5 w-2.5 rounded-l-full border border-r-0 border-line bg-canvas"
                    />
                  </div>

                  {/* Bottom Body */}
                  <div className="flex flex-1 flex-col justify-between px-5 pb-5 pt-3">
                    <div>
                      <div className="text-[11px] font-bold uppercase tracking-wider text-muted">
                        {v.organizer_name}
                      </div>
                      <h2 className="mt-0.5 line-clamp-1 text-sm font-extrabold text-navy-900">
                        {v.event_title}
                      </h2>

                      {/* Scarcity Quota Bar */}
                      <div className="mt-3">
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-canvas">
                          <div
                            className="h-full rounded-full bg-gold-500 transition-all"
                            style={{ width: `${Math.max(8, 100 - usedPct)}%` }}
                          />
                        </div>
                        <div className="mt-1.5 flex items-center justify-between text-[11px] text-muted">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {isEn ? "Ends" : "S/d"} {formatDate(v.expires_at, { dateStyle: "medium" })}
                          </span>
                          <span className="font-semibold text-navy-800">
                            {remaining}/{v.quota}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Code + CTA */}
                    <div className="mt-4 space-y-2.5">
                      <div className="flex items-center justify-between gap-2 rounded-xl border border-dashed border-gold-500/65 bg-gold-500/10 px-3 py-2">
                        <div>
                          <div className="text-[9px] font-bold uppercase tracking-wider text-muted">
                            {isEn ? "Promo Code" : "Kode Promo"}
                          </div>
                          <div className="font-mono text-sm font-extrabold tracking-wider text-navy-900">
                            {v.code}
                          </div>
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={isUsedByMe}
                          onClick={() => handleCopy(v.code)}
                          className="h-8 shrink-0 px-3 text-xs font-bold shadow-2xs"
                        >
                          {isUsedByMe ? (
                            isEn ? "Used" : "Terpakai"
                          ) : isCopied ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-success" />
                              {isEn ? "Copied" : "Tersalin"}
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              {isEn ? "Copy" : "Salin"}
                            </>
                          )}
                        </Button>
                      </div>

                      {isUsedByMe ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled
                          className="w-full font-bold"
                        >
                          <Check className="h-3.5 w-3.5" />
                          {isEn ? "Already Used" : "Sudah Dipakai"}
                        </Button>
                      ) : (
                        <ButtonLink
                          href={`/events/${v.event_id}/tickets?voucher=${encodeURIComponent(v.code)}&min=${v.min_subtotal}`}
                          variant="navy"
                          size="sm"
                          className="w-full font-bold shadow-sm"
                        >
                          {isEn ? "Use Promo on Event" : "Pakai Promo & Beli Tiket"}
                          <ArrowRight className="h-3.5 w-3.5" />
                        </ButtonLink>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Best Deal Events Section */}
        {bestDealEvents.length > 0 && (
          <section className="mt-14 space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <div className="text-xs font-extrabold uppercase tracking-wider text-gold-600">
                  {isEn ? "Best value" : "Penawaran terbaik"}
                </div>
                <h2 className="mt-0.5 font-display text-xl font-extrabold text-navy-900">
                  {isEn ? "Concerts with Best Starting Prices" : "Konser Pilihan Harga Terbaik"}
                </h2>
              </div>
              <ButtonLink href="/events?sort=cheapest" variant="outline" size="sm">
                {isEn ? "See all events" : "Lihat semua event"}
                <ArrowRight className="h-3.5 w-3.5" />
              </ButtonLink>
            </div>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {bestDealEvents.map((ev) => (
                <EventCard key={ev.id} event={ev} />
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
