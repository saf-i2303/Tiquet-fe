"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, CalendarDays, Clock, ShieldCheck, Ticket } from "lucide-react";
import { DonutChart, type DonutSlice } from "@/components/charts/donut-chart";
import { HorizontalBarChart } from "@/components/charts/horizontal-bar-chart";
import { StatusBadge } from "@/components/shared/status-badge";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button-link";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterBar } from "@/components/ui/filter-bar";
import { PageHeader } from "@/components/ui/page-header";
import { StatTile } from "@/components/ui/stat-tile";
import { categoryMeta, eventStatusMeta } from "@/lib/constants";
import { formatDate } from "@/lib/utils";
import { getAllEvents } from "@/services/adminServices";

const STATUS_PRIORITY: Record<string, number> = {
  pending: 0,
  rejected: 1,
  published: 2,
  ended: 3,
};

export default function AdminEventsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string; saved?: string }>;
}) {
  const { status: rawStatus, q = "", saved } = use(searchParams);
  // Default ke antrean "pending" (Menunggu Moderasi) agar admin fokus ke event yang sudah diajukan tayang.
  const status = rawStatus === undefined ? "pending" : rawStatus;

  const [events, setEvents] = useState<Awaited<ReturnType<typeof getAllEvents>>>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    let active = true;
    getAllEvents()
      .then((data) => {
        if (!active) return;
        // Event yang masih draft milik EO tidak masuk antrean moderasi admin.
        setEvents(data.filter((ev) => ev.status !== "draft"));
        setErrorMsg("");
      })
      .catch(() => {
        if (!active) return;
        setEvents([]);
        setErrorMsg("Gagal memuat data antrean moderasi event.");
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const counts = {
    pending: events.filter((e) => e.status === "pending").length,
    published: events.filter((e) => e.status === "published").length,
    rejected: events.filter((e) => e.status === "rejected").length,
    ended: events.filter((e) => e.status === "ended").length,
    all: events.length,
  };

  const statusFilters = [
    { value: "pending", label: `Menunggu Moderasi (${counts.pending})` },
    { value: "published", label: `Tayang (${counts.published})` },
    { value: "rejected", label: `Ditolak (${counts.rejected})` },
    { value: "ended", label: `Selesai (${counts.ended})` },
    { value: "all", label: `Semua (${counts.all})` },
  ];

  const needle = q.trim().toLowerCase();
  const filtered = events
    .filter((event) => {
      const matchStatus = status === "all" || event.status === status;
      const matchQuery =
        !needle ||
        event.title.toLowerCase().includes(needle) ||
        event.organizerName.toLowerCase().includes(needle) ||
        event.city.toLowerCase().includes(needle);
      return matchStatus && matchQuery;
    })
    .slice()
    .sort((a, b) => (STATUS_PRIORITY[a.status] ?? 9) - (STATUS_PRIORITY[b.status] ?? 9));

  const ticketsSold = events.reduce((total, event) => total + event.totalSold, 0);

  const statusPalette: Record<string, string> = {
    pending: "#fbbf24",
    published: "#047857",
    rejected: "#f87171",
    ended: "#0f172a",
  };
  const statusSlices: DonutSlice[] = (["pending", "published", "rejected", "ended"] as const)
    .map((key) => ({
      label: eventStatusMeta[key]?.label ?? key,
      value: events.filter((event) => event.status === key).length,
      color: statusPalette[key],
    }))
    .filter((slice) => slice.value > 0);

  const topRows = events
    .filter((e) => e.status === "published" || e.totalSold > 0)
    .slice()
    .sort((a, b) => b.totalSold - a.totalSold)
    .slice(0, 6)
    .map((event) => ({
      id: event.id,
      label: event.title,
      value: event.totalSold,
      hint: event.organizerName,
    }));

  return (
    <main className="section-stack">
      {isLoading && (
        <Alert tone="info" className="mb-5">
          Memuat antrean moderasi event…
        </Alert>
      )}
      {errorMsg && (
        <Alert tone="danger" className="mb-5">
          {errorMsg}
        </Alert>
      )}

      <PageHeader
        kicker="Moderasi konten"
        title="Antrean Moderasi Event"
        subtitle="Hanya menampilkan event yang sudah diajukan tayang oleh organizer. Buka detail review untuk memeriksa persyaratan dan memberi keputusan."
      />

      {saved && (
        <Alert tone="success" className="mb-5">
          Keputusan moderasi event berhasil disimpan.
        </Alert>
      )}

      <div className="stat-grid mb-6">
        <StatTile
          label="Menunggu moderasi"
          value={counts.pending}
          hint="Prioritas untuk ditinjau"
          tone="gold"
          icon={<Clock className="h-4 w-4" />}
        />
        <StatTile
          label="Event tayang"
          value={counts.published}
          hint="Aktif dijual di publik"
          tone="green"
          icon={<ShieldCheck className="h-4 w-4" />}
        />
        <StatTile
          label="Total diajukan"
          value={counts.all}
          hint={`${counts.rejected} ditolak · ${counts.ended} selesai`}
          icon={<CalendarDays className="h-4 w-4" />}
        />
        <StatTile
          label="Tiket terjual"
          value={ticketsSold.toLocaleString("id-ID")}
          hint="Seluruh platform"
          icon={<Ticket className="h-4 w-4" />}
          tone="blue"
        />
      </div>

      <FilterBar
        className="mb-5"
        chips={statusFilters.map((filter) => ({
          label: filter.label,
          href: `/admin/events?status=${filter.value}`,
          active: status === filter.value,
        }))}
        searchPlaceholder="Cari judul event, organizer, kota..."
        defaultValue={q}
        hidden={{ status }}
      />

      {filtered.length === 0 ? (
        <EmptyState
          icon={<CalendarDays className="h-6 w-6" />}
          title={
            status === "pending"
              ? "Tidak ada event menunggu moderasi"
              : "Event tidak ditemukan"
          }
          description={
            status === "pending"
              ? "Semua pengajuan event sudah ditinjau. Event yang masih berstatus draft tidak ditampilkan di antrean ini."
              : "Coba ubah filter status atau kata kunci pencarian."
          }
        />
      ) : (
        <div className="space-y-3.5">
          {filtered.map((event) => {
            const isPending = event.status === "pending";
            return (
              <Card
                key={event.id}
                className={`p-5 shadow-md transition-all hover:shadow-lg ${
                  isPending ? "border-gold-500/50 ring-1 ring-gold-500/25" : "border-line"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/admin/events/${event.id}`}
                        className="type-subhead truncate font-bold text-navy-900 transition hover:text-gold-600"
                      >
                        {event.title}
                      </Link>
                      <StatusBadge value={event.status} map={eventStatusMeta} className="shadow-sm" />
                      <Badge tone="slate" className="uppercase tracking-wide shadow-xs">
                        {categoryMeta[event.category]?.label ?? event.category}
                      </Badge>
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
                      <span className="font-semibold text-navy-900">{event.organizerName}</span>
                      <span>
                        {formatDate(event.date, { dateStyle: "medium" })} ·{" "}
                        {event.venue || "Venue belum dipilih"}
                        {event.city ? ` (${event.city})` : ""}
                      </span>
                      <span>
                        {event.status === "published" || event.status === "ended"
                          ? `${event.totalSold.toLocaleString("id-ID")} / ${event.totalQuota.toLocaleString("id-ID")} tiket terjual`
                          : `Kuota ${event.totalQuota.toLocaleString("id-ID")} tiket`}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <ButtonLink
                      href={`/admin/events/${event.id}`}
                      variant={isPending ? "navy" : "outline"}
                      size="sm"
                      className="shadow-sm"
                    >
                      {isPending ? "Review & Moderasi" : "Lihat Detail"}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </ButtonLink>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <Card className="p-5 shadow-md">
          <CardHeader
            title="Distribusi status event"
            description="Ringkasan event yang sudah diajukan berdasarkan status moderasi."
          />
          <div className="mt-4">
            <DonutChart data={statusSlices} centerLabel="event" />
          </div>
        </Card>

        <Card className="p-5 shadow-md">
          <CardHeader
            title="Event paling laris"
            description="Enam event dengan tiket terjual terbanyak."
          />
          <div className="mt-4">
            <HorizontalBarChart
              data={topRows}
              formatValue={(value) => `${value.toLocaleString("id-ID")} tiket`}
            />
          </div>
        </Card>
      </div>
    </main>
  );
}
