"use client";

import { CalendarDays, CheckCircle2, Clock, MapPin, RefreshCcw, ScanLine, Ticket, XCircle } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { AreaChart } from "@/components/charts/area-chart";
import { DonutChart, type DonutSlice } from "@/components/charts/donut-chart";
import { SampleDataNote } from "@/components/charts/sample-data-note";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { Card, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { StatTile } from "@/components/ui/stat-tile";
import { getGateErrorMessage } from "@/lib/gate";
import { sampleGateStatus, sampleHourlyCheckIns } from "@/lib/sample-data";
import { formatDate, formatDateTime } from "@/lib/utils";
import {
  getCheckInSummary,
  getCheckIns,
  getGateEvents,
  type GateEvent,
} from "@/services/checkin.service";
import type { CheckIn, GateSummary } from "@/types/checkin";

const EMPTY_SUMMARY: GateSummary = {
  total: 0,
  checkedIn: 0,
  remaining: 0,
  voided: 0,
};

export default function GateDashboardPage() {
  const [events, setEvents] = useState<GateEvent[]>([]);
  const [selectedEventId, setSelectedEventId] = useState("");
  const [checkIns, setCheckIns] = useState<CheckIn[]>([]);
  const [summary, setSummary] = useState<GateSummary>(EMPTY_SUMMARY);
  const [isLoading, setIsLoading] = useState(true);
  const [eventsError, setEventsError] = useState("");
  const [dataError, setDataError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let active = true;

    async function load() {
      setIsLoading(true);
      setEventsError("");
      try {
        const gateEvents = await getGateEvents();
        if (!active) return;
        setEvents(gateEvents);
        setSelectedEventId((current) =>
          gateEvents.some((event) => event.id === current)
            ? current
            : (gateEvents[0]?.id ?? ""),
        );
      } catch (error) {
        if (active) setEventsError(getGateErrorMessage(error, "Gagal memuat event gate."));
      } finally {
        if (active) setIsLoading(false);
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [refreshKey]);

  useEffect(() => {
    if (!selectedEventId) return;

    let active = true;
    void (async () => {
      try {
        const [history, totals] = await Promise.all([
          getCheckIns(selectedEventId, { limit: 100 }),
          getCheckInSummary(selectedEventId),
        ]);
        if (!active) return;
        setCheckIns(history);
        setSummary(totals);
        setDataError("");
      } catch (error) {
        if (active) setDataError(getGateErrorMessage(error, "Gagal memuat data check-in."));
      }
    })();

    return () => {
      active = false;
    };
  }, [selectedEventId, refreshKey]);

  const selectedEvent = useMemo(
    () => events.find((event) => event.id === selectedEventId),
    [events, selectedEventId],
  );
  const visibleSummary = selectedEventId ? summary : EMPTY_SUMMARY;
  const visibleCheckIns = selectedEventId ? checkIns : [];

  const hourlyBuckets = new Map<string, number>();
  for (const entry of visibleCheckIns) {
    const date = new Date(entry.at);
    if (Number.isNaN(date.getTime())) continue;
    const label = `${String(date.getHours()).padStart(2, "0")}:00`;
    hourlyBuckets.set(label, (hourlyBuckets.get(label) ?? 0) + 1);
  }
  const hourlyPoints = [...hourlyBuckets.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([label, value]) => ({ label, value }));
  const usingSampleHourly = hourlyPoints.length === 0;
  const hourlyData = usingSampleHourly ? sampleHourlyCheckIns : hourlyPoints;

  const statusSlices: DonutSlice[] = [
    { label: "Sudah check-in", value: visibleSummary.checkedIn, color: "#047857" },
    { label: "Belum check-in", value: visibleSummary.remaining, color: "#fbbf24" },
    { label: "Void", value: visibleSummary.voided, color: "#f87171" },
  ].filter((slice) => slice.value > 0);
  const usingSampleStatus = statusSlices.length === 0;
  const statusData = usingSampleStatus ? sampleGateStatus : statusSlices;

  const checkedInPercent =
    visibleSummary.total > 0
      ? Math.round((visibleSummary.checkedIn / visibleSummary.total) * 100)
      : 0;
  const isComplete = visibleSummary.remaining === 0 && visibleSummary.total > 0;

  const refresh = () => {
    setDataError("");
    setSummary(EMPTY_SUMMARY);
    setCheckIns([]);
    setRefreshKey((value) => value + 1);
  };

  return (
    <>
      <PageHeader
        kicker="Gate Staff"
        title="Dashboard gate"
        subtitle="Pantau check-in event yang ditugaskan."
        action={
          <ButtonLink href="/scan" variant="navy">
            <ScanLine className="mr-2 h-4 w-4" /> Mulai scan
          </ButtonLink>
        }
      />

      {eventsError ? (
        <Alert tone="danger">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{eventsError}</span>
            <Button type="button" size="sm" variant="outline" onClick={refresh}>
              Coba lagi
            </Button>
          </div>
        </Alert>
      ) : isLoading ? (
        <Card className="p-8 text-center text-sm text-muted">Memuat data gate…</Card>
      ) : events.length === 0 ? (
        <Card className="p-8 text-center">
          <p className="text-sm font-semibold text-navy-900">Belum ada event gate aktif.</p>
          <p className="mt-1 text-sm text-muted">
            Event akan muncul di sini saat jadwal check-in dimulai.
          </p>
          <Button type="button" size="sm" variant="outline" className="mt-4" onClick={refresh}>
            Muat ulang
          </Button>
        </Card>
      ) : (
        <div className="space-y-6">
          {dataError && <Alert tone="warning">{dataError}</Alert>}

          <div className="stat-grid">
            <StatTile
              label="Total tiket"
              value={visibleSummary.total.toLocaleString("id-ID")}
              hint={selectedEvent?.title}
              icon={<Ticket className="h-4 w-4" />}
            />
            <StatTile
              label="Sudah check-in"
              value={visibleSummary.checkedIn.toLocaleString("id-ID")}
              hint={`${checkedInPercent}% dari total`}
              icon={<CheckCircle2 className="h-4 w-4" />}
              tone="green"
            />
            <StatTile
              label="Belum check-in"
              value={visibleSummary.remaining.toLocaleString("id-ID")}
              hint="Sisa tiket"
              icon={<Clock className="h-4 w-4" />}
              tone="gold"
            />
            <StatTile
              label="Tiket void"
              value={visibleSummary.voided.toLocaleString("id-ID")}
              hint="Dibatalkan"
              icon={<XCircle className="h-4 w-4" />}
            />
          </div>

          <Card className="p-5">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="min-w-0">
                <p className="eyebrow text-muted">Progres check-in</p>
                <div className="mt-1 flex flex-wrap items-end gap-2">
                  <span className="font-display text-3xl font-bold tracking-tight text-navy-900 sm:text-4xl">
                    {checkedInPercent}%
                  </span>
                  <span className="body-copy text-muted">
                    {visibleSummary.checkedIn.toLocaleString("id-ID")} dari{" "}
                    {visibleSummary.total.toLocaleString("id-ID")} tiket
                  </span>
                </div>
              </div>
              <Badge
                tone={
                  checkedInPercent >= 80 ? "green" : checkedInPercent >= 40 ? "amber" : "slate"
                }
              >
                {isComplete ? "Selesai" : "Berlangsung"}
              </Badge>
            </div>
            <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-navy-900/10">
              <div
                className="h-full rounded-full bg-success transition-all"
                style={{ width: `${checkedInPercent}%` }}
              />
            </div>
          </Card>

          <div className="grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
            <Card className="p-5">
              <CardHeader
                title={
                  <span className="flex flex-wrap items-center gap-2">
                    Check-in per jam
                    {usingSampleHourly && <SampleDataNote />}
                  </span>
                }
              />
              <div className="mt-4">
                <AreaChart data={hourlyData} tone="blue" title="Check-in per jam" />
              </div>
            </Card>

            <Card className="p-5">
              <CardHeader
                title={
                  <span className="flex flex-wrap items-center gap-2">
                    Status tiket
                    {usingSampleStatus && <SampleDataNote />}
                  </span>
                }
              />
              <div className="mt-4">
                <DonutChart data={statusData} centerLabel="tiket" />
              </div>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
            <Card className="p-5">
              <CardHeader
                title="Event gate"
                description={`${events.length} event aktif`}
                action={
                  <Button type="button" size="sm" variant="outline" onClick={refresh}>
                    <RefreshCcw className="mr-1.5 h-3.5 w-3.5" /> Muat ulang
                  </Button>
                }
              />

              <div className="mt-4 space-y-3">
                {events.map((event) => {
                  const active = event.id === selectedEventId;
                  const location = [event.venueName, event.city].filter(Boolean).join(", ");
                  return (
                    <button
                      key={event.id}
                      type="button"
                      onClick={() => {
                        setDataError("");
                        setSummary(EMPTY_SUMMARY);
                        setCheckIns([]);
                        setSelectedEventId(event.id);
                      }}
                      className={`w-full rounded-control border p-4 text-left transition ${
                        active
                          ? "border-navy-900 bg-canvas"
                          : "border-line bg-surface hover:border-navy-900/30"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-navy-900">
                            {event.title}
                          </p>
                          <p className="mt-1 flex items-center gap-1.5 text-xs text-muted">
                            <CalendarDays className="h-3.5 w-3.5" />
                            {formatDate(event.startAt, {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            })}
                          </p>
                        </div>
                        <Badge tone={active ? "green" : "slate"}>
                          {active ? "Dipilih" : "Aktif"}
                        </Badge>
                      </div>
                      {location ? (
                        <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-muted">
                          <MapPin className="h-3.5 w-3.5" /> {location}
                        </p>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </Card>

            <Card className="p-5">
              <CardHeader
                title="Riwayat check-in"
                description={selectedEvent?.title}
              />
              <div className="mt-4 max-h-[480px] space-y-2 overflow-y-auto pr-1">
                {visibleCheckIns.length === 0 ? (
                  <div className="rounded-control border border-dashed border-line bg-canvas p-6 text-center text-sm text-muted">
                    Belum ada check-in di event ini.
                  </div>
                ) : (
                  visibleCheckIns.map((entry) => (
                    <div
                      key={entry.id}
                      className="rounded-control border border-line bg-canvas p-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-navy-900">
                            {entry.ticketName || "Tiket"}
                          </p>
                          <p className="mt-1 break-all font-mono text-[11px] text-muted">
                            {entry.ticketCode}
                          </p>
                        </div>
                        <p className="shrink-0 text-[11px] text-muted">
                          {formatDateTime(entry.at)}
                        </p>
                      </div>
                      <p className="mt-2 text-[11px] text-muted">Check-in via {entry.method}</p>
                    </div>
                  ))
                )}
              </div>
            </Card>
          </div>
        </div>
      )}
    </>
  );
}
