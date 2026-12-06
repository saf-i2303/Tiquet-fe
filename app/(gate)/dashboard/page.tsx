"use client";

import { CalendarDays, MapPin, RefreshCcw, ScanLine } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { Card, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { getApiErrorMessage } from "@/lib/api";
import type { Tone } from "@/lib/constants";
import { formatDate, formatDateTime } from "@/lib/utils";
import {
  getCheckInSummary,
  getCheckIns,
  getGateEvents,
  type GateEvent,
} from "@/services/checkin.service";

const EMPTY_SUMMARY = { valid: 0, duplicate: 0, invalid: 0, total: 0 };

export default function GateDashboardPage() {
  const [events, setEvents] = useState<GateEvent[]>([]);
  const [selectedEventId, setSelectedEventId] = useState("");
  const [checkIns, setCheckIns] = useState<Awaited<ReturnType<typeof getCheckIns>>>([]);
  const [summary, setSummary] = useState({ ...EMPTY_SUMMARY });
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let active = true;

    async function load() {
      setIsLoading(true);
      setErrorMsg("");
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
        if (active) setErrorMsg(getApiErrorMessage(error, "Gagal memuat event gate."));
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
      } catch (error) {
        if (active) setErrorMsg(getApiErrorMessage(error, "Gagal memuat data check-in."));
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

  const statCards = [
    { label: "Total tiket", value: visibleSummary.total, tone: "blue" as Tone },
    { label: "Check-in valid", value: visibleSummary.valid, tone: "green" as Tone },
    { label: "Tiket void", value: visibleSummary.invalid, tone: "red" as Tone },
    {
      label: "Sisa tiket",
      value: Math.max(0, visibleSummary.total - visibleSummary.valid),
      tone: "amber" as Tone,
    },
  ];

  return (
    <>
      <PageHeader
        kicker="Gate Staff"
        title="Dashboard scan"
        subtitle="Pantau event yang ditugaskan dan rekap check-in dari backend."
        action={
          <ButtonLink href="/scan" variant="navy">
            <ScanLine className="mr-2 h-4 w-4" /> Mulai scan
          </ButtonLink>
        }
      />

      <div className="space-y-6">
        {errorMsg && <Alert tone="danger">{errorMsg}</Alert>}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {statCards.map((stat) => (
            <Card key={stat.label} className="p-4">
              <p className="text-xs font-medium text-muted">{stat.label}</p>
              <div className="mt-2 flex items-center justify-between gap-3">
                <span className="text-2xl font-bold text-navy-900">{stat.value}</span>
                <Badge tone={stat.tone}>{stat.label}</Badge>
              </div>
            </Card>
          ))}
        </div>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
          <Card className="p-5">
            <CardHeader
              title="Event gate aktif"
              description={`${events.length} event dalam jendela check-in`}
              action={
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setRefreshKey((value) => value + 1)}
                >
                  <RefreshCcw className="mr-1.5 h-3.5 w-3.5" /> Muat ulang
                </Button>
              }
            />

            <div className="mt-4 space-y-3">
              {isLoading ? (
                <Alert tone="info">Memuat event gate...</Alert>
              ) : events.length === 0 ? (
                <div className="rounded-control border border-dashed border-line bg-canvas p-6 text-center text-sm text-muted">
                  Belum ada event yang aktif untuk check-in.
                </div>
              ) : (
                events.map((event) => {
                  const active = event.id === selectedEventId;
                  const location = [event.venueName, event.city].filter(Boolean).join(", ");
                  return (
                    <button
                      key={event.id}
                      type="button"
                      onClick={() => setSelectedEventId(event.id)}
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
                })
              )}
            </div>
          </Card>

          <Card className="p-5">
            <CardHeader
              title="Riwayat check-in"
              description={
                selectedEvent
                  ? `Event: ${selectedEvent.title}`
                  : "Pilih event untuk melihat riwayat."
              }
            />
            <div className="mt-4 max-h-[480px] space-y-2 overflow-y-auto pr-1">
              {visibleCheckIns.length === 0 ? (
                <div className="rounded-control border border-dashed border-line bg-canvas p-6 text-center text-sm text-muted">
                  Belum ada check-in untuk event ini.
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
                          {entry.holderName}
                        </p>
                        <p className="mt-1 break-all font-mono text-[11px] text-muted">
                          {entry.ticketId}
                        </p>
                      </div>
                      <p className="shrink-0 text-[11px] text-muted">
                        {formatDateTime(entry.at)}
                      </p>
                    </div>
                    <p className="mt-2 text-[11px] text-muted">
                      {entry.gate} • {entry.staffName}
                    </p>
                  </div>
                ))
              )}
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}
