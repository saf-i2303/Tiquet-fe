"use client";

import { use, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Clock,
  Pencil,
  Send,
  Sparkles,
  Ticket,
  TrendingUp,
  X,
} from "lucide-react";
import { EventVouchersPanel } from "@/components/organizer/event-vouchers-panel";
import { TicketTypeForm } from "@/components/organizer/ticket-type-form";
import { useAuth } from "@/components/providers/auth-provider";
import { useOrganizerProfile } from "@/components/providers/organizer-profile-context";
import { Alert } from "@/components/ui/alert";
import { BackLink } from "@/components/ui/back-link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { Price } from "@/components/ui/price";
import { Progress } from "@/components/ui/progress";
import { StatTile } from "@/components/ui/stat-tile";
import { getApiErrorMessage } from "@/lib/api";
import { requireOwnedEvent } from "@/lib/ownership";
import { formatDate, percent, toDateTimeInput } from "@/lib/utils";
import { VENUE_LAYOUTS } from "@/lib/venue-3d-layouts";
import { getEventById, saveTicketType, submitEvent } from "@/services/eventServices";
import type { EventWithStats } from "@/types/event";

export default function EventTicketsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ saved?: string; error?: string; ticketTypeId?: string }>;
}) {
  const { id } = use(params);
  const { saved, error, ticketTypeId } = use(searchParams);
  const { user, isLoading } = useAuth();
  const { profile } = useOrganizerProfile();
  const router = useRouter();

  const [event, setEvent] = useState<EventWithStats | null>(null);
  const [isDataLoading, setIsDataLoading] = useState(true);
  const [savedLocally, setSavedLocally] = useState(false);
  const [actionError, setActionError] = useState("");
  const [actionSuccess, setActionSuccess] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);
  const [submitSuccessOpen, setSubmitSuccessOpen] = useState(false);
  const [bulkCreating, setBulkCreating] = useState(false);
  const [zonePrices, setZonePrices] = useState<Record<string, string>>({});

  useEffect(() => {
    if (isLoading || !user) return;
    let active = true;

    getEventById(id, { includeUnpublished: true })
      .then((data) => {
        if (active) setEvent(data ?? null);
      })
      .catch(() => {
        if (active) setEvent(null);
      })
      .finally(() => {
        if (active) setIsDataLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id, isLoading, user]);

  const ownedEvent = event && user ? requireOwnedEvent(event, user) : null;
  const venueTemplate = ownedEvent?.venueLayoutTemplate ?? ownedEvent?.category ?? "konser";

  const venueZones = useMemo(() => {
    if (!ownedEvent) return [];
    if (ownedEvent.venueZoneDefaults && ownedEvent.venueZoneDefaults.length > 0) {
      return ownedEvent.venueZoneDefaults;
    }
    const layout = VENUE_LAYOUTS[venueTemplate] ?? VENUE_LAYOUTS.konser;
    return layout.tiers.map((tier) => ({
      code: tier.code,
      name: tier.defaultName,
      kind: tier.kind,
      gate: tier.gateLabel,
      price: tier.defaultPrice,
      quota: tier.defaultQuota,
      description: tier.description,
    }));
  }, [ownedEvent, venueTemplate]);

  if (isLoading || !user || isDataLoading || !ownedEvent) return null;

  const isVerified = profile?.verification_status === "verified";
  const canSubmitForReview =
    (ownedEvent.status === "draft" || ownedEvent.status === "rejected") &&
    ownedEvent.ticketTypes.length > 0 &&
    isVerified;

  function refreshEvent() {
    getEventById(id, { includeUnpublished: true })
      .then((data) => {
        if (data) setEvent(data);
      })
      .catch(() => undefined);
    router.refresh();
  }

  function handleSaved() {
    setSavedLocally(true);
    setActionError("");
    refreshEvent();
  }

  async function handleBulkCreateFromVenue() {
    if (bulkCreating || venueZones.length === 0) return;
    setBulkCreating(true);
    setActionError("");
    setActionSuccess("");
    const startInput = toDateTimeInput(new Date().toISOString());
    const endInput = toDateTimeInput(ownedEvent.endDate || ownedEvent.date);

    try {
      for (const zone of venueZones) {
        const rawPrice = zonePrices[zone.code];
        const parsedPrice =
          rawPrice !== undefined && rawPrice.trim() !== ""
            ? Math.max(0, Math.round(Number(rawPrice)))
            : zone.price;
        await saveTicketType({
          eventId: ownedEvent.id,
          name: zone.name,
          price: Number.isFinite(parsedPrice) ? parsedPrice : zone.price,
          quota: Math.max(1, zone.quota),
          maxPerOrder: 4,
          salesStart: startInput,
          salesEnd: endInput,
          description:
            zone.description ||
            `${zone.gate} · ${zone.kind === "seated" ? "Seated" : "Standing"}`,
          benefits: [],
        });
      }
      setActionSuccess(
        `${venueZones.length} kelas tiket dari zona venue berhasil dibuat. Kamu bisa ubah harga/periode jual atau langsung ajukan event untuk tayang.`,
      );
      refreshEvent();
    } catch (err) {
      setActionError(getApiErrorMessage(err, "Gagal membuat kelas tiket dari zona venue."));
    } finally {
      setBulkCreating(false);
    }
  }

  async function handleSubmitForReview() {
    if (submittingReview || !canSubmitForReview) return;
    setSubmittingReview(true);
    setActionError("");
    setActionSuccess("");
    try {
      await submitEvent(ownedEvent.id);
      setActionSuccess(
        "Event berhasil diajukan untuk moderasi admin! Setelah disetujui, event akan tampil di katalog publik.",
      );
      setSubmitSuccessOpen(true);
      refreshEvent();
    } catch (err) {
      setActionError(getApiErrorMessage(err, "Gagal mengajukan event untuk moderasi."));
    } finally {
      setSubmittingReview(false);
    }
  }

  const editing = ticketTypeId
    ? ownedEvent.ticketTypes.find((ticket) => ticket.id === ticketTypeId)
    : undefined;

  const totalQuota = ownedEvent.ticketTypes.reduce((total, ticket) => total + ticket.quota, 0);
  const totalSold = ownedEvent.ticketTypes.reduce((total, ticket) => total + ticket.sold, 0);
  const potential = ownedEvent.ticketTypes.reduce(
    (total, ticket) => total + ticket.price * ticket.quota,
    0,
  );
  const revenue = ownedEvent.ticketTypes.reduce(
    (total, ticket) => total + ticket.price * ticket.sold,
    0,
  );

  return (
    <main className="section-stack">
      <BackLink href={`/organizer/events/${ownedEvent.id}`} label="Kembali ke detail event" />

      {/* 3-Step Event Creation Progress */}
      <div className="mt-4 flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-surface px-4 py-3 text-xs shadow-sm">
        <span className="inline-flex items-center gap-1.5 font-bold text-success">
          <CheckCircle2 className="h-4 w-4" /> 1. Detail Event
        </span>
        <span className="text-muted">→</span>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-gold-500/15 px-3 py-1 font-extrabold text-navy-900">
          2. Kelas &amp; Harga Tiket
        </span>
        <span className="text-muted">→</span>
        <span
          className={
            ownedEvent.status === "pending" || ownedEvent.status === "published"
              ? "inline-flex items-center gap-1.5 font-bold text-success"
              : "font-semibold text-muted"
          }
        >
          3. Ajukan Tayang (Moderasi Admin)
        </span>
      </div>

      <PageHeader
        kicker="Zona & harga tiket"
        title={`Tiket · ${ownedEvent.title}`}
        subtitle="Atur harga final per zona, kuota, periode penjualan, dan kode voucher promo event."
        className="mt-4"
        action={
          (ownedEvent.status === "draft" || ownedEvent.status === "rejected") && (
            <Button
              type="button"
              variant="navy"
              disabled={!canSubmitForReview || submittingReview}
              onClick={() => void handleSubmitForReview()}
              title={
                !isVerified
                  ? "Tersedia setelah akun organizer terverifikasi"
                  : ownedEvent.ticketTypes.length === 0
                    ? "Tambahkan minimal 1 kelas tiket terlebih dahulu"
                    : undefined
              }
              className="shadow-sm"
            >
              <Send className="h-4 w-4" />
              {submittingReview ? "Mengajukan…" : "Ajukan Event untuk Tayang"}
            </Button>
          )
        }
      />

      {(saved || savedLocally) && (
        <Alert tone="success" className="mb-5">
          Kelas tiket berhasil disimpan.
        </Alert>
      )}
      {actionSuccess && (
        <Alert tone="success" className="mb-5">
          {actionSuccess}
        </Alert>
      )}
      {actionError && (
        <Alert tone="danger" className="mb-5">
          {actionError}
        </Alert>
      )}
      {error === "required" && (
        <Alert tone="danger" className="mb-5">
          Nama kelas tiket, harga, dan kuota wajib diisi dengan benar.
        </Alert>
      )}

      <div className="stat-grid mb-6">
        <StatTile label="Kelas Tiket" value={ownedEvent.ticketTypes.length} hint="Jenis tiket aktif" />
        <StatTile
          label="Tiket terjual"
          value={totalSold.toLocaleString("id-ID")}
          hint={`dari ${totalQuota.toLocaleString("id-ID")} kuota`}
          icon={<Ticket className="h-4 w-4" />}
        />
        <StatTile
          label="Pendapatan tiket"
          value={<Price value={revenue} short />}
          hint="Estimasi dari tiket terjual"
          icon={<TrendingUp className="h-4 w-4" />}
          tone="green"
        />
        <StatTile
          label="Potensi maksimal"
          value={<Price value={potential} short />}
          hint="Jika seluruh kuota terjual"
          tone="gold"
        />
      </div>

      {/* Quick Zone Pricing Table when event has no tickets yet */}
      {ownedEvent.ticketTypes.length === 0 && venueZones.length > 0 && (
        <Card className="mb-6 space-y-4 border-gold-500/40 p-5 shadow-md">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-gold-600">
                <Sparkles className="h-3.5 w-3.5" /> Zona Bawaan Venue ({ownedEvent.venue || "Event"})
              </div>
              <h2 className="mt-1 text-base font-bold text-navy-900">
                Isi Harga per Zona &amp; Buat Sekaligus
              </h2>
              <p className="mt-0.5 text-xs text-muted">
                Zona dan kapasitas diambil otomatis dari venue terpilih. Masukkan harga tiket untuk
                event ini lalu klik buat sekaligus — periode jual otomatis dibuka mulai sekarang
                sampai event berlangsung.
              </p>
            </div>
            <Button
              type="button"
              variant="navy"
              size="sm"
              disabled={bulkCreating}
              onClick={() => void handleBulkCreateFromVenue()}
              className="shadow-sm"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {bulkCreating ? "Membuat kelas tiket…" : `Buat ${venueZones.length} Kelas Tiket`}
            </Button>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            {venueZones.map((zone) => (
              <div
                key={zone.code}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-canvas/60 p-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="rounded bg-gold-500/15 px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-gold-600">
                      {zone.code}
                    </span>
                    <span className="truncate text-xs font-bold text-navy-900">{zone.name}</span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-muted">
                    {zone.gate} · Kapasitas {zone.quota.toLocaleString("id-ID")} tiket
                  </div>
                </div>
                <div className="w-36">
                  <label className="block text-[10px] font-semibold text-muted">Harga (IDR)</label>
                  <Input
                    type="number"
                    min={0}
                    step={5000}
                    value={zonePrices[zone.code] ?? String(zone.price)}
                    onChange={(e) =>
                      setZonePrices((prev) => ({ ...prev, [zone.code]: e.target.value }))
                    }
                    className="mt-0.5 h-8 px-2 text-xs font-semibold"
                  />
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <section className="space-y-4">
          {ownedEvent.ticketTypes.length === 0 && (
            <EmptyState
              title="Belum ada kelas tiket"
              description="Gunakan tombol Buat Kelas Tiket dari zona venue di atas, atau tambah manual lewat form di samping."
            />
          )}

          {ownedEvent.ticketTypes.map((ticket) => (
            <Card key={ticket.id} className="p-5 shadow-sm">
              <CardHeader
                title={ticket.name}
                action={
                  <Badge tone="slate">
                    {percent(ticket.sold, ticket.quota)}% terjual
                  </Badge>
                }
              />
              <div className="mt-1 flex flex-wrap items-start justify-between gap-3">
                <p className="max-w-lg text-sm text-muted">{ticket.description}</p>
                <div className="text-right">
                  <Price value={ticket.price} />
                  <div className="text-xs text-muted">Maks. {ticket.maxPerOrder} / order</div>
                </div>
              </div>

              <div className="mt-3">
                <Progress value={ticket.sold} total={ticket.quota} />
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
                  <span className="flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {formatDate(ticket.salesStart, { dateStyle: "medium" })} –{" "}
                    {formatDate(ticket.salesEnd, { dateStyle: "medium" })}
                  </span>
                  <span>Kuota {ticket.quota.toLocaleString("id-ID")}</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <ButtonLink
                    href={`/organizer/events/${ownedEvent.id}/tickets/${ticket.id}`}
                    variant="ghost"
                    size="sm"
                  >
                    Detail
                  </ButtonLink>
                  <ButtonLink
                    href={`/organizer/events/${ownedEvent.id}/tickets?ticketTypeId=${ticket.id}`}
                    variant="outline"
                    size="sm"
                  >
                    <Pencil className="h-3.5 w-3.5" /> Edit
                  </ButtonLink>
                </div>
              </div>

              {ticket.benefits.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {ticket.benefits.map((benefit) => (
                    <Badge key={benefit} tone="slate" className="font-medium">
                      {benefit}
                    </Badge>
                  ))}
                </div>
              )}
            </Card>
          ))}
        </section>

        <aside className="h-fit space-y-4">
          <TicketTypeForm
            eventId={ownedEvent.id}
            eventDate={ownedEvent.endDate || ownedEvent.date}
            layoutTemplate={venueTemplate}
            ticket={editing}
            onSaved={handleSaved}
          />
          {editing && (
            <ButtonLink
              href={`/organizer/events/${ownedEvent.id}/tickets`}
              variant="outline"
              size="sm"
              className="w-full"
            >
              Batal edit, tambah kelas baru
            </ButtonLink>
          )}
          <Card className="p-5 shadow-sm">
            <CardHeader title="Catatan" />
            <ul className="mt-2 space-y-1.5 text-xs text-muted">
              <li>Kuota tidak boleh melebihi kapasitas fisik venue atau di bawah tiket terjual.</li>
              <li>Simulasi 3D beserta harga tiket otomatis tampil saat event sudah tayang di publik.</li>
              <li>Kamu juga bisa menambahkan gelombang Early Bird / Presale atau kode voucher di bawah.</li>
            </ul>
          </Card>
        </aside>
      </div>

      <EventVouchersPanel eventId={ownedEvent.id} />

      {/* Pop-up Konfirmasi Event Berhasil Diajukan Tayang */}
      {submitSuccessOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Event Berhasil Diajukan"
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/70 p-4 backdrop-blur-xs"
        >
          <div className="relative w-full max-w-md rounded-2xl border border-line bg-surface p-6 text-center shadow-2xl">
            <button
              type="button"
              onClick={() => setSubmitSuccessOpen(false)}
              aria-label="Tutup pop-up"
              className="absolute right-4 top-4 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-line bg-canvas text-navy-900 transition hover:bg-surface"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-success-soft text-success shadow-md">
              <CheckCircle2 className="h-8 w-8" />
            </div>

            <h2 className="mt-4 font-display text-lg font-extrabold text-navy-900">
              Pengajuan Event Terkirim!
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Event <strong className="font-bold text-navy-900">{ownedEvent.title}</strong> sudah
              masuk ke antrean <strong className="font-bold text-navy-900">Moderasi Admin</strong>.
              Setelah disetujui, event dan tiketnya akan otomatis tayang di katalog publik.
            </p>

            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
              <Button
                type="button"
                variant="outline"
                onClick={() => setSubmitSuccessOpen(false)}
                className="flex-1 shadow-sm"
              >
                Tetap di Halaman
              </Button>
              <ButtonLink href="/organizer/events" className="flex-1 shadow-md">
                Lihat Daftar Event
              </ButtonLink>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
