"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { notFound, useRouter } from "next/navigation";
import {
  ArrowLeft,
  BadgeCheck,
  CalendarDays,
  CheckCheck,
  CheckCircle2,
  ClipboardCheck,
  MapPin,
  ShieldCheck,
  Ticket,
  TrendingUp,
  X,
  XCircle,
} from "lucide-react";
import { CategoryIcon } from "@/components/event/category-icon";
import { EventMeta } from "@/components/shared/event-meta";
import { StatusBadge } from "@/components/shared/status-badge";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Textarea } from "@/components/ui/input";
import { Price } from "@/components/ui/price";
import { Progress } from "@/components/ui/progress";
import { StatTile } from "@/components/ui/stat-tile";
import { getApiErrorMessage } from "@/lib/api";
import { categoryMeta, eventStatusMeta } from "@/lib/constants";
import { cn, formatDate, formatRupiah } from "@/lib/utils";
import { approveEvent, getAdminEvent, rejectEvent } from "@/services/adminServices";
import { toEvent } from "@/services/eventServices";
import { listAdminTickets, type TicketTypeRecord } from "@/services/ticketServices";
import type { EventWithStats } from "@/types/event";

const EVENT_CHECKLIST_ITEMS = [
  {
    id: "info_clear",
    label: "Informasi & banner event lengkap dan tidak menyesatkan",
    description: "Judul, kategori musik, deskripsi lineup/acara, serta banner jelas dan pantas.",
  },
  {
    id: "schedule_valid",
    label: "Jadwal mulai & selesai realistis",
    description: "Tanggal pelaksanaan belum lewat dan durasi acara masuk akal.",
  },
  {
    id: "venue_verified",
    label: "Venue & lokasi acara jelas",
    description: "Nama venue, kota, dan alamat lengkap tercantum dengan benar.",
  },
  {
    id: "tickets_valid",
    label: "Kelas & harga tiket valid",
    description: "Minimal 1 kelas tiket aktif, harga wajar, kuota & periode penjualan sesuai.",
  },
  {
    id: "organizer_verified",
    label: "Penyelenggara (EO) resmi & terverifikasi",
    description: "Akun organizer pengaju telah terverifikasi dan tidak bermasalah.",
  },
  {
    id: "no_policy_violation",
    label: "Tidak melanggar ketentuan & indikasi penipuan",
    description: "Konten acara sesuai aturan platform dan bebas indikasi penipuan.",
  },
];

const EVENT_REJECTION_TEMPLATES = [
  "Banner event kurang jelas, buram, atau tidak sesuai dengan tema acara.",
  "Deskripsi acara atau jadwal mulai/selesai belum lengkap dan perlu diperjelas.",
  "Harga atau kuota kelas tiket tidak wajar / melebihi kapasitas venue.",
  "Informasi lokasi atau alamat venue belum valid.",
  "Konten event tidak sesuai dengan kategori musik atau ketentuan platform.",
];

export default function AdminEventDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();

  const [event, setEvent] = useState<EventWithStats | null>(null);
  const [tickets, setTickets] = useState<TicketTypeRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [actionSuccess, setActionSuccess] = useState("");

  // Checklist & moderation decision state
  const [checkedMap, setCheckedMap] = useState<Record<string, boolean>>({});
  const [confirmApprove, setConfirmApprove] = useState(false);
  const [approveSuccessOpen, setApproveSuccessOpen] = useState(false);
  const [showRejectBox, setShowRejectBox] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [submittingDecision, setSubmittingDecision] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([
      getAdminEvent(id),
      listAdminTickets(id).catch(() => [] as TicketTypeRecord[]),
    ])
      .then(([rawEvent, ticketList]) => {
        if (!active) return;
        setEvent(toEvent(rawEvent, ticketList));
        setTickets(ticketList);
        setLoadError("");
      })
      .catch((error) => {
        if (!active) return;
        setEvent(null);
        setTickets([]);
        setLoadError(getApiErrorMessage(error, "Gagal memuat detail event."));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  async function handleApprove() {
    if (!event || submittingDecision) return;
    setSubmittingDecision(true);
    setActionError("");
    setActionSuccess("");
    try {
      await approveEvent(event.id);
      setEvent((prev) => (prev ? { ...prev, status: "published" } : prev));
      setConfirmApprove(false);
      setActionSuccess("Event disetujui dan resmi tayang di katalog publik.");
      setApproveSuccessOpen(true);
      router.refresh();
    } catch (error) {
      setActionError(getApiErrorMessage(error, "Gagal menyetujui event."));
    } finally {
      setSubmittingDecision(false);
    }
  }

  async function handleReject() {
    if (!event || submittingDecision) return;
    const trimmed = rejectReason.trim();
    if (trimmed.length < 5 || trimmed.length > 500) {
      setActionError("Alasan penolakan wajib diisi antara 5 hingga 500 karakter.");
      return;
    }
    setSubmittingDecision(true);
    setActionError("");
    setActionSuccess("");
    try {
      await rejectEvent(event.id, trimmed);
      setEvent((prev) => (prev ? { ...prev, status: "rejected" } : prev));
      setShowRejectBox(false);
      setRejectReason("");
      setActionSuccess("Pengajuan event ditolak. Alasan dikirim ke organizer untuk diperbaiki.");
      router.refresh();
    } catch (error) {
      setActionError(getApiErrorMessage(error, "Gagal menolak event."));
    } finally {
      setSubmittingDecision(false);
    }
  }

  if (isLoading) {
    return (
      <main className="section-stack">
        <Alert tone="info">Memuat halaman review event…</Alert>
      </main>
    );
  }
  if (loadError) {
    return (
      <main className="section-stack">
        <Alert tone="danger">{loadError}</Alert>
      </main>
    );
  }
  if (!event) notFound();

  const isPending = event.status === "pending";
  const checkedCount = EVENT_CHECKLIST_ITEMS.filter((item) => checkedMap[item.id]).length;
  const allChecked = checkedCount === EVENT_CHECKLIST_ITEMS.length;

  function handleToggleCheckAll() {
    if (allChecked) {
      setCheckedMap({});
      return;
    }
    const next: Record<string, boolean> = {};
    for (const item of EVENT_CHECKLIST_ITEMS) {
      next[item.id] = true;
    }
    setCheckedMap(next);
  }

  const isLiveOrEnded = event.status === "published" || event.status === "ended";
  const revenue = tickets.reduce((total, ticket) => total + ticket.price * (ticket.sold ?? 0), 0);
  const potentialRevenue = tickets.reduce(
    (total, ticket) => total + ticket.price * (ticket.total_quota ?? 0),
    0,
  );
  const availableQuota = Math.max(0, event.totalQuota - event.totalSold);
  const activeTickets = tickets.filter((ticket) => ticket.is_active !== false).length;
  const meta = categoryMeta[event.category] ?? categoryMeta.konser;

  return (
    <main className="space-y-5">
      {actionError && <Alert tone="danger">{actionError}</Alert>}
      {actionSuccess && <Alert tone="success">{actionSuccess}</Alert>}

      {/* Top Assessment Header Bar */}
      <div className="rounded-2xl border border-line bg-surface p-4 shadow-md sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 flex-wrap items-center gap-3">
            <Link
              href="/admin/events"
              className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs font-bold uppercase tracking-wider text-navy-800 shadow-xs transition hover:border-navy-900/30 hover:text-navy-900 hover:shadow-sm"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Antrean
            </Link>
            <span className="h-5 w-px bg-line" aria-hidden="true" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate text-base font-extrabold text-navy-900 sm:text-lg">
                  {event.title}
                </h1>
                <Badge tone="gold" className="shadow-xs">
                  {meta.label}
                </Badge>
                <StatusBadge value={event.status} map={eventStatusMeta} className="shadow-sm" />
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-muted">
                <span>
                  Organizer:{" "}
                  <Link
                    href={`/admin/organizers/${event.organizerId}`}
                    className="font-bold text-navy-900 hover:underline"
                  >
                    {event.organizerName}
                  </Link>
                </span>
                <span>·</span>
                <EventMeta
                  date={event.date}
                  endDate={event.endDate}
                  time={event.date}
                  venue={event.venue}
                  city={event.city}
                />
              </div>
            </div>
          </div>

          {isPending && (
            <div
              className={cn(
                "inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold tracking-wide shadow-md",
                allChecked ? "bg-emerald-500 text-white" : "bg-gold-500 text-navy-950",
              )}
            >
              <ShieldCheck className="h-4 w-4" />
              <span>
                {checkedCount}/{EVENT_CHECKLIST_ITEMS.length} PERSYARATAN TERPENUHI
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Stat Summary */}
      <div className="stat-grid">
        <StatTile
          label="Kelas tiket aktif"
          value={activeTickets}
          hint={`dari ${tickets.length} kelas`}
          icon={<Ticket className="h-4 w-4" />}
          tone="gold"
        />
        <StatTile
          label="Total kuota"
          value={event.totalQuota.toLocaleString("id-ID")}
          hint={
            isLiveOrEnded
              ? `${availableQuota.toLocaleString("id-ID")} tersedia`
              : "Siap dijual saat tayang"
          }
          icon={<CalendarDays className="h-4 w-4" />}
          tone="blue"
        />
        {isLiveOrEnded ? (
          <>
            <StatTile
              label="Tiket terjual"
              value={event.totalSold.toLocaleString("id-ID")}
              hint="Real-time"
              icon={<Ticket className="h-4 w-4" />}
            />
            <StatTile
              label="Estimasi pendapatan"
              value={formatRupiah(revenue)}
              hint="Dari tiket terjual"
              icon={<TrendingUp className="h-4 w-4" />}
              tone="green"
            />
          </>
        ) : (
          <>
            <StatTile
              label="Harga mulai"
              value={event.minPrice > 0 ? formatRupiah(event.minPrice) : "Gratis"}
              hint="Tiket termurah"
              icon={<Ticket className="h-4 w-4" />}
            />
            <StatTile
              label="Potensi maksimal"
              value={formatRupiah(potentialRevenue)}
              hint="Jika seluruh kuota terjual"
              icon={<TrendingUp className="h-4 w-4" />}
              tone="green"
            />
          </>
        )}
      </div>

      {/* Main 2-Column Moderation Workspace: Left (Banner, Details, Tickets) | Right (Checklist & Decision) */}
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-5">
          <Card className="p-5 shadow-md">
            <CardHeader title="Banner event" />
            <div className="mt-4 overflow-hidden rounded-xl border border-line bg-canvas shadow-xs">
              {event.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- banner URL is a local API path
                <img
                  src={event.imageUrl}
                  alt={`Banner ${event.title}`}
                  className="aspect-[16/9] w-full object-cover"
                />
              ) : (
                <div className="flex aspect-[16/9] items-center justify-center px-4 text-sm text-muted">
                  Organizer belum mengunggah banner event.
                </div>
              )}
            </div>
          </Card>

          <Card className="p-5 shadow-md">
            <CardHeader title="Detail &amp; Lokasi Event" />
            <p className="body-copy mt-3 font-medium text-navy-900">
              {event.description || "Organizer belum mengisi deskripsi event."}
            </p>
            <dl className="mt-4 grid gap-4 rounded-xl border border-line bg-canvas/60 p-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-[11px] font-bold uppercase tracking-wider text-muted">
                  Venue &amp; Alamat
                </dt>
                <dd className="mt-1 flex items-start gap-1.5 font-bold text-navy-900">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-gold-600" />
                  <span>
                    {event.venue || "—"}
                    {event.address ? ` — ${event.address}` : ""}
                  </span>
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-bold uppercase tracking-wider text-muted">
                  Kategori Musik
                </dt>
                <dd className="mt-1 flex items-center gap-1.5 font-bold text-navy-900">
                  <CategoryIcon category={event.category} className="h-4 w-4 text-gold-600" />
                  {meta.label}
                </dd>
              </div>
            </dl>
          </Card>

          <Card className="p-5 shadow-md">
            <CardHeader
              title={`Kelas & Harga Tiket (${event.ticketTypes.length})`}
              description="Periksa kewajaran harga, kuota, dan periode penjualan tiap kelas tiket."
            />
            {event.ticketTypes.length === 0 ? (
              <EmptyState title="Belum ada kelas tiket." className="mt-4" />
            ) : (
              <div className="mt-4 space-y-3">
                {event.ticketTypes.map((ticket) => {
                  const rawTicket = tickets.find((item) => item.id === ticket.id);
                  return (
                    <div
                      key={ticket.id}
                      className="rounded-xl border border-line bg-surface p-4 shadow-xs"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="text-sm font-bold text-navy-900">{ticket.name}</div>
                          <p className="mt-0.5 text-xs text-muted">{ticket.description}</p>
                        </div>
                        <div className="text-right">
                          <Price value={ticket.price} className="text-base font-extrabold" />
                          <div className="text-xs font-medium text-muted">
                            Maks. {ticket.maxPerOrder} / transaksi
                          </div>
                        </div>
                      </div>
                      {isLiveOrEnded && (
                        <div className="mt-3">
                          <Progress value={ticket.sold} total={ticket.quota} label={ticket.name} />
                        </div>
                      )}
                      <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
                        <span>
                          Kuota:{" "}
                          <strong className="text-navy-900">
                            {ticket.quota.toLocaleString("id-ID")} tiket
                          </strong>
                        </span>
                        <span>
                          Periode jual: {formatDate(ticket.salesStart, { dateStyle: "medium" })} –{" "}
                          {formatDate(ticket.salesEnd, { dateStyle: "medium" })}
                        </span>
                        {isLiveOrEnded && rawTicket && (
                          <span>
                            Tersedia:{" "}
                            <strong className="text-navy-900">
                              {rawTicket.available ?? Math.max(0, ticket.quota - ticket.sold)}
                            </strong>
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>

        {/* Right Sticky Panel: Checklist Persyaratan & Keputusan Moderasi */}
        <aside className="h-fit space-y-4 xl:sticky xl:top-24">
          <Card className="space-y-4 p-5 shadow-md">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-navy-900">
                <ClipboardCheck className="h-4 w-4 text-gold-600" /> Persyaratan Moderasi
              </span>
              {isPending && (
                <button
                  type="button"
                  onClick={handleToggleCheckAll}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-line bg-surface px-2.5 py-1 text-[11px] font-bold text-navy-900 shadow-sm transition hover:border-gold-500 hover:shadow-md"
                >
                  <CheckCheck className="h-3.5 w-3.5 text-gold-600" />
                  {allChecked ? "Reset" : "Centang Semua"}
                </button>
              )}
            </div>

            <div className="space-y-2.5">
              {EVENT_CHECKLIST_ITEMS.map((item) => {
                const checked = Boolean(checkedMap[item.id]);
                return (
                  <label
                    key={item.id}
                    className={cn(
                      "flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 transition-all",
                      checked
                        ? "border-emerald-500/45 bg-success-soft/80 shadow-md"
                        : "border-line bg-surface shadow-sm hover:border-navy-900/25 hover:shadow-md",
                      !isPending && "cursor-default opacity-80",
                    )}
                  >
                    <input
                      type="checkbox"
                      disabled={!isPending}
                      checked={checked}
                      onChange={(e) =>
                        setCheckedMap((prev) => ({ ...prev, [item.id]: e.target.checked }))
                      }
                      className="mt-0.5 h-4 w-4 shrink-0 accent-emerald-600"
                    />
                    <span className="min-w-0">
                      <span className="block text-[13px] font-bold leading-snug text-navy-900">
                        {item.label}
                      </span>
                      <span className="mt-0.5 block text-[11px] font-medium leading-snug text-muted">
                        {item.description}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>

            {/* Status banner for non-pending events */}
            {!isPending && (
              <div className="border-t border-line pt-4">
                <div className="mb-2.5 text-[11px] font-extrabold uppercase tracking-wider text-navy-800">
                  Status Moderasi
                </div>
                <div className="space-y-2.5">
                  <Alert
                    tone={
                      event.status === "published"
                        ? "success"
                        : event.status === "rejected"
                          ? "danger"
                          : "info"
                    }
                  >
                    {event.status === "published"
                      ? "Event ini sudah disetujui dan tayang di katalog publik."
                      : event.status === "rejected"
                        ? "Pengajuan event ini telah ditolak."
                        : "Event ini tidak berada dalam antrean moderasi."}
                  </Alert>
                  <ButtonLink
                    href="/admin/events"
                    variant="outline"
                    size="sm"
                    className="w-full shadow-xs"
                  >
                    Kembali ke Antrean
                  </ButtonLink>
                </div>
              </div>
            )}
          </Card>
        </aside>
      </div>

      {/* Floating Bottom-Center Moderation Decision Bar (sticky so it never covers final content) */}
      {isPending && (
        <div className="sticky bottom-4 z-30 mx-auto w-full max-w-3xl pt-2">
          <div className="rounded-2xl border border-line bg-surface/95 p-4 shadow-2xl ring-1 ring-navy-900/10 backdrop-blur-md">
            {!confirmApprove && !showRejectBox && (
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className={cn(
                      "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-sm",
                      allChecked
                        ? "bg-emerald-500 text-white"
                        : "bg-gold-500/20 text-gold-600",
                    )}
                  >
                    <ShieldCheck className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-extrabold text-navy-900">
                      {allChecked
                        ? "Semua persyaratan terpenuhi — siap ditayangkan"
                        : `${checkedCount}/${EVENT_CHECKLIST_ITEMS.length} persyaratan moderasi terpenuhi`}
                    </div>
                    <p className="text-xs text-muted">
                      {allChecked
                        ? "Klik Setujui & Tayangkan agar event langsung tampil di publik."
                        : "Centang seluruh persyaratan di panel kanan untuk mengaktifkan tombol Setujui."}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <Button
                    type="button"
                    variant="danger"
                    disabled={submittingDecision}
                    onClick={() => setShowRejectBox(true)}
                    className="px-5 font-bold shadow-sm"
                  >
                    <XCircle className="h-4 w-4" /> Tolak Event
                  </Button>
                  <Button
                    type="button"
                    disabled={!allChecked || submittingDecision}
                    onClick={() => setConfirmApprove(true)}
                    className="px-5 font-bold shadow-md"
                    title={
                      !allChecked
                        ? "Centang seluruh persyaratan moderasi sebelum menyetujui"
                        : undefined
                    }
                  >
                    <ShieldCheck className="h-4 w-4" />
                    {allChecked
                      ? "Setujui & Tayangkan"
                      : `Setujui (${checkedCount}/${EVENT_CHECKLIST_ITEMS.length})`}
                  </Button>
                </div>
              </div>
            )}

            {confirmApprove && (
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-emerald-500/35 bg-success-soft p-3.5">
                <div className="flex items-start gap-2.5 text-sm font-bold text-success">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
                  <span>
                    Semua persyaratan terpenuhi. Tayangkan{" "}
                    <strong className="underline">{event.title}</strong> ke katalog publik sekarang?
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={submittingDecision}
                    onClick={() => setConfirmApprove(false)}
                  >
                    Batal
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    disabled={submittingDecision}
                    onClick={() => void handleApprove()}
                    className="px-4 font-bold shadow-sm"
                  >
                    {submittingDecision ? "Menyimpan…" : "Ya, Tayangkan Sekarang"}
                  </Button>
                </div>
              </div>
            )}

            {showRejectBox && (
              <div className="space-y-3 rounded-xl border border-red-500/30 bg-danger-soft/60 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-danger">
                    Alasan Penolakan Event (5–500 karakter)
                  </span>
                  <span
                    className={cn(
                      "font-mono text-xs font-bold",
                      rejectReason.trim().length < 5 ? "text-danger" : "text-success",
                    )}
                  >
                    {rejectReason.trim().length}/500
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {EVENT_REJECTION_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl}
                      type="button"
                      onClick={() => setRejectReason(tpl)}
                      className="cursor-pointer rounded-full border border-line bg-surface px-2.5 py-1 text-left text-[11px] font-semibold text-navy-800 shadow-2xs transition hover:border-danger hover:text-danger"
                    >
                      + {tpl.slice(0, 36)}…
                    </button>
                  ))}
                </div>
                <Textarea
                  rows={3}
                  maxLength={500}
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="Jelaskan bagian yang perlu diperbaiki organizer..."
                />
                <div className="flex items-center justify-end gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={submittingDecision}
                    onClick={() => setShowRejectBox(false)}
                  >
                    Batal
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="danger"
                    disabled={
                      submittingDecision ||
                      rejectReason.trim().length < 5 ||
                      rejectReason.trim().length > 500
                    }
                    onClick={() => void handleReject()}
                    className="px-4 font-bold shadow-sm"
                  >
                    {submittingDecision ? "Mengirim…" : "Kirim Penolakan"}
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Approval Success Pop-up */}
      {approveSuccessOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Event Berhasil Ditayangkan"
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/70 p-4 backdrop-blur-xs"
        >
          <div className="relative w-full max-w-md rounded-2xl border border-line bg-surface p-6 text-center shadow-2xl">
            <button
              type="button"
              onClick={() => setApproveSuccessOpen(false)}
              aria-label="Tutup pop-up"
              className="absolute right-4 top-4 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-line bg-canvas text-navy-900 transition hover:bg-surface"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-success-soft text-success shadow-md">
              <BadgeCheck className="h-8 w-8" />
            </div>
            <h2 className="mt-4 font-display text-lg font-extrabold text-navy-900">
              Event Berhasil Ditayangkan
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Event <strong className="font-bold text-navy-900">{event.title}</strong> kini
              berstatus <strong className="font-bold text-success">Tayang</strong> dan tiketnya
              sudah dapat dibeli di halaman publik.
            </p>
            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
              <Button
                type="button"
                variant="outline"
                onClick={() => setApproveSuccessOpen(false)}
                className="flex-1 shadow-sm"
              >
                Lihat Detail Event
              </Button>
              <ButtonLink href="/admin/events" className="flex-1 shadow-md">
                Kembali ke Antrean
              </ButtonLink>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
