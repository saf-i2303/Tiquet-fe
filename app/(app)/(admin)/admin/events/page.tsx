"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarDays, Check, ShieldCheck, Ticket, X } from "lucide-react";
import { DonutChart, type DonutSlice } from "@/components/charts/donut-chart";
import { HorizontalBarChart } from "@/components/charts/horizontal-bar-chart";
import { SampleDataNote } from "@/components/charts/sample-data-note";
import { StatusBadge } from "@/components/shared/status-badge";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterBar } from "@/components/ui/filter-bar";
import { PageHeader } from "@/components/ui/page-header";
import { StatTile } from "@/components/ui/stat-tile";
import { categoryMeta, eventStatusMeta } from "@/lib/constants";
import { sampleEventStatus, sampleTopEvents } from "@/lib/sample-data";
import { getApiErrorMessage } from "@/lib/api";
import { formatDate } from "@/lib/utils";
import { approveEvent, getAllEvents, rejectEvent } from "@/services/adminServices";

const statusFilters = [
  { value: "", label: "Semua" },
  { value: "pending", label: "Menunggu" },
  { value: "published", label: "Tayang" },
  { value: "draft", label: "Draft" },
  { value: "rejected", label: "Ditolak" },
  { value: "ended", label: "Selesai" },
];

export default function AdminEventsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string; saved?: string }>;
}) {
  const { status = "", q = "", saved } = use(searchParams);
  const router = useRouter();
  const [events, setEvents] = useState<Awaited<ReturnType<typeof getAllEvents>>>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    let active = true;
    getAllEvents()
      .then((data) => {
        if (!active) return;
        setEvents(data);
        setErrorMsg("");
      })
      .catch(() => {
        if (!active) return;
        setEvents([]);
        setErrorMsg("Gagal memuat data admin");
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleDecision(id: string, decision: "published" | "rejected") {
    setErrorMsg("");
    try {
      if (decision === "published") {
        await approveEvent(id);
      } else {
        const reason = window.prompt("Alasan penolakan event:");
        if (reason === null || !reason.trim()) return;
        await rejectEvent(id, reason.trim());
      }
      setEvents((current) =>
        current.map((item) => (item.id === id ? { ...item, status: decision } : item)),
      );
      router.refresh();
    } catch (error) {
      setErrorMsg(getApiErrorMessage(error, "Gagal menyimpan keputusan moderasi."));
    }
  }

  const needle = q.trim().toLowerCase();
  const filtered = events.filter((event) => {
    const matchStatus = !status || event.status === status;
    const matchQuery =
      !needle ||
      event.title.toLowerCase().includes(needle) ||
      event.organizerName.toLowerCase().includes(needle) ||
      event.city.toLowerCase().includes(needle);
    return matchStatus && matchQuery;
  });

  const pending = events.filter((event) => event.status === "pending").length;
  const published = events.filter((event) => event.status === "published").length;
  const ticketsSold = events.reduce((total, event) => total + event.totalSold, 0);

  const statusPalette: Record<string, string> = {
    published: "#047857",
    pending: "#fbbf24",
    draft: "#94a3b8",
    rejected: "#f87171",
    ended: "#0f172a",
  };
  const statusSlices: DonutSlice[] = (["published", "pending", "draft", "rejected", "ended"] as const)
    .map((key) => ({
      label: eventStatusMeta[key]?.label ?? key,
      value: events.filter((event) => event.status === key).length,
      color: statusPalette[key],
    }))
    .filter((slice) => slice.value > 0);
  const usingSampleStatus = statusSlices.length === 0;
  const statusData = usingSampleStatus ? sampleEventStatus : statusSlices;

  const topRows = events
    .slice()
    .sort((a, b) => b.totalSold - a.totalSold)
    .slice(0, 6)
    .map((event) => ({
      id: event.id,
      label: event.title,
      value: event.totalSold,
      hint: event.organizerName,
    }));
  const usingSampleTop = topRows.length === 0;
  const topData = usingSampleTop
    ? sampleTopEvents.map((item, index) => ({
        id: `sample-${index}`,
        label: item.label,
        value: item.value,
        hint: "Data contoh",
      }))
    : topRows;

  return (
    <main>
      {isLoading && (
        <Alert tone="info" className="mb-4">
          Memuat data...
        </Alert>
      )}
      {errorMsg && (
        <Alert tone="danger" className="mb-4">
          {errorMsg}
        </Alert>
      )}

      <PageHeader
        kicker="Moderasi konten"
        title="Moderasi event"
        subtitle="Tinjau event baru sebelum tayang di marketplace. Pastikan informasi dan tiket valid."
      />

      {saved && (
        <Alert tone="success" className="mb-4">
          Keputusan moderasi event berhasil disimpan.
        </Alert>
      )}

      <div className="stat-grid mb-6">
        <StatTile
          label="Total event"
          value={events.length}
          hint="Semua status"
          icon={<CalendarDays className="h-4 w-4" />}
        />
        <StatTile
          label="Menunggu moderasi"
          value={pending}
          hint="Perlu ditinjau"
          tone="gold"
          icon={<ShieldCheck className="h-4 w-4" />}
        />
        <StatTile label="Tayang" value={published} hint="Aktif dijual" tone="green" />
        <StatTile
          label="Tiket terjual"
          value={ticketsSold.toLocaleString("id-ID")}
          hint="Seluruh platform"
          icon={<Ticket className="h-4 w-4" />}
          tone="blue"
        />
      </div>

      <div className="mb-6 grid gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <CardHeader
            title={
              <span className="flex flex-wrap items-center gap-2">
                Status event
                {usingSampleStatus && <SampleDataNote />}
              </span>
            }
            description="Distribusi event berdasarkan status moderasi."
          />
          <div className="mt-4">
            <DonutChart data={statusData} centerLabel="event" />
          </div>
        </Card>

        <Card className="p-5">
          <CardHeader
            title={
              <span className="flex flex-wrap items-center gap-2">
                Event paling laris
                {usingSampleTop && <SampleDataNote />}
              </span>
            }
            description="Enam event dengan tiket terjual terbanyak."
          />
          <div className="mt-4">
            <HorizontalBarChart
              data={topData}
              formatValue={(value) => `${value.toLocaleString("id-ID")} tiket`}
            />
          </div>
        </Card>
      </div>

      <FilterBar
        className="mb-4"
        chips={statusFilters.map((filter) => ({
          label: filter.label,
          href: `/admin/events${filter.value ? `?status=${filter.value}` : ""}`,
          active: status === filter.value,
        }))}
        searchPlaceholder="Event, organizer, kota..."
        defaultValue={q}
        hidden={{ status }}
      />

      {filtered.length === 0 ? (
        <EmptyState
          icon={<CalendarDays className="h-6 w-6" />}
          title="Event tidak ditemukan"
          description="Coba ubah filter status atau kata kunci pencarian."
        />
      ) : (
        <div className="space-y-4">
          {filtered.map((event) => (
            <Card key={event.id} className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/admin/events/${event.id}`}
                      className="type-subhead truncate text-navy-900 transition hover:text-navy-700"
                    >
                      {event.title}
                    </Link>
                    <StatusBadge value={event.status} map={eventStatusMeta} />
                    <Badge tone="slate" className="uppercase tracking-wide">
                      {categoryMeta[event.category]?.label ?? event.category}
                    </Badge>
                  </div>
                  <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
                    <span>{event.organizerName}</span>
                    <span>
                      {formatDate(event.date, { dateStyle: "medium" })} · {event.venue}
                    </span>
                    <span>
                      {event.totalSold.toLocaleString("id-ID")} /{" "}
                      {event.totalQuota.toLocaleString("id-ID")} tiket terjual
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <ButtonLink
                    href={`/admin/events/${event.id}`}
                    variant="outline"
                    size="sm"
                  >
                    Review
                  </ButtonLink>
                  {event.status === "pending" && (
                    <>
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => handleDecision(event.id, "published")}
                      >
                        <Check className="h-3.5 w-3.5" /> Setujui
                      </Button>
                      <Button
                        type="button"
                        variant="danger"
                        size="sm"
                        onClick={() => handleDecision(event.id, "rejected")}
                      >
                        <X className="h-3.5 w-3.5" /> Tolak
                      </Button>
                    </>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </main>
  );
}
