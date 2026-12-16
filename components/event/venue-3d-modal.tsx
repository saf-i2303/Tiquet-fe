"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Box,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Eye,
  Footprints,
  MapPin,
  RotateCcw,
  Users,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Price } from "@/components/ui/price";
import {
  computeViewpoint,
  defaultViewpoint,
  isSeatSoldOut,
  mapTicketsToVenueSections,
  STANDING_COLS,
  STANDING_ROWS,
  type Viewpoint,
} from "@/lib/venue-3d-layouts";
import { cn } from "@/lib/utils";
import type { EventCategory, TicketType } from "@/types/event";

// Lazy-load Three.js ONLY when the user opens the 3D simulator (0 KB on initial page load).
const Venue3DCanvas = dynamic(
  () => import("@/components/event/venue-3d-canvas").then((mod) => mod.Venue3DCanvas),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full min-h-[360px] items-center justify-center bg-navy-950 text-sm text-white/75">
        Memuat simulasi 3D venue…
      </div>
    ),
  },
);

interface Venue3DTriggerProps {
  eventId: string;
  eventTitle: string;
  category: EventCategory;
  ticketTypes: TicketType[];
  onSelectTicket?: (ticketId: string) => void;
  variant?: "outline" | "navy";
  mode?: "button" | "banner";
  /** When true (e.g. inside Venue master page), hides prices, stock badges & buy CTA. */
  previewOnly?: boolean;
  className?: string;
}

export function Venue3DTrigger({
  eventId,
  eventTitle,
  category,
  ticketTypes,
  onSelectTicket,
  variant = "outline",
  mode = "button",
  previewOnly = false,
  className,
}: Venue3DTriggerProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [selectedSectionCode, setSelectedSectionCode] = useState<string | null>(null);
  const [selectedViewpoint, setSelectedViewpoint] = useState<Viewpoint | null>(null);

  const { layout, sections } = useMemo(
    () => mapTicketsToVenueSections(category, ticketTypes),
    [category, ticketTypes],
  );

  const activeSection = sections.find((s) => s.spec.code === selectedSectionCode) ?? null;

  // Group sections by ticket category for a clean CAT-level overview legend
  const ticketGroups = useMemo(() => {
    const groups = new Map<
      string,
      { ticket: TicketType; color: string; sectionCodes: string[]; modeLabel: string }
    >();
    for (const sec of sections) {
      const existing = groups.get(sec.ticket.id);
      if (existing) {
        existing.sectionCodes.push(sec.spec.code);
      } else {
        groups.set(sec.ticket.id, {
          ticket: sec.ticket,
          color: sec.spec.color,
          sectionCodes: [sec.spec.code],
          modeLabel: sec.modeLabel,
        });
      }
    }
    return Array.from(groups.values());
  }, [sections]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  if (ticketTypes.length === 0) return null;

  function handleSelectSection(sectionCode: string, viewpoint?: Viewpoint | null) {
    setSelectedSectionCode(sectionCode);
    if (viewpoint) {
      setSelectedViewpoint(viewpoint);
      return;
    }
    const target = sections.find((s) => s.spec.code === sectionCode);
    if (target) {
      setSelectedViewpoint(defaultViewpoint(layout, target.spec));
    } else {
      setSelectedViewpoint(null);
    }
  }

  function handleResetOverview() {
    setSelectedSectionCode(null);
    setSelectedViewpoint(null);
  }

  function handleChooseTicket(ticketId: string) {
    setOpen(false);
    if (onSelectTicket) {
      onSelectTicket(ticketId);
      return;
    }
    router.push(`/events/${eventId}/tickets`);
  }

  const rowCount = activeSection?.spec.rows ?? 0;
  const seatsPerRow = activeSection?.spec.seatsPerRow ?? 0;
  const isSeated = activeSection?.spec.kind === "seated";
  const isStanding = activeSection?.spec.kind === "standing";

  return (
    <>
      {mode === "banner" ? (
        <div
          className={cn(
            "relative overflow-hidden rounded-2xl border border-gold-400/35 bg-gradient-to-r from-navy-950 via-navy-900 to-navy-950 p-5 text-white shadow-card",
            className,
          )}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-gold-400/15 blur-3xl"
          />
          <div className="relative flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3.5">
              <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gold-400/15 text-gold-300 ring-1 ring-gold-400/35">
                <Eye className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-bold text-white sm:text-base">
                    Mau coba versi 3D biar tahu POV dari seat kamu?
                  </h3>
                  <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-gold-300">
                    {layout.scaleLabel}
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-white/75">
                  Jelajahi arena <strong>{layout.venueTitle}</strong> ({layout.formatLabel}), klik
                  bangku individual atau titik standing untuk melihat sudut pandang ke panggung.
                </p>
              </div>
            </div>

            <Button
              type="button"
              size="sm"
              onClick={() => {
                handleResetOverview();
                setOpen(true);
              }}
              className="shrink-0 bg-gold-500 text-navy-950 shadow-md hover:bg-gold-400"
            >
              <Box className="h-4 w-4" aria-hidden="true" />
              Coba Simulasi 3D &amp; POV
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </div>
      ) : (
        <Button
          type="button"
          variant={variant}
          size="sm"
          onClick={() => {
            handleResetOverview();
            setOpen(true);
          }}
          className={cn("gap-2", className)}
        >
          <Box className="h-4 w-4 text-gold-500" aria-hidden="true" />
          Coba Simulasi 3D &amp; POV
        </Button>
      )}

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Simulasi 3D ${eventTitle}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/85 p-3 backdrop-blur-sm sm:p-6"
        >
          <div className="flex h-[90vh] max-h-[800px] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-navy-950 text-white shadow-2xl">
            {/* Modal Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-3.5">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="truncate text-sm font-bold text-white sm:text-base">
                    Simulasi 3D &amp; POV — {eventTitle}
                  </h2>
                  <span className="rounded-full bg-gold-400/15 px-2.5 py-0.5 text-[11px] font-semibold text-gold-300 ring-1 ring-gold-400/30">
                    {layout.venueTitle}
                  </span>
                </div>
                <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-white/65">
                  <span>{layout.scaleLabel}</span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1">
                    <Users className="h-3 w-3 text-gold-300" />
                    {layout.capacityHint}
                  </span>
                  <span>·</span>
                  <span>{layout.formatLabel}</span>
                </p>
              </div>

              <div className="flex items-center gap-2">
                {selectedSectionCode && (
                  <button
                    type="button"
                    onClick={handleResetOverview}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition hover:border-gold-400 hover:bg-white/15"
                  >
                    <RotateCcw className="h-3.5 w-3.5 text-gold-300" />
                    Overview Arena 3D
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Tutup simulasi 3D"
                  className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-white/5 text-white/80 transition hover:bg-white/15 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div className="relative grid min-h-0 flex-1 lg:grid-cols-[1fr_360px]">
              <div className="relative min-h-[340px] flex-1 overflow-hidden">
                <Venue3DCanvas
                  layout={layout}
                  sections={sections}
                  selectedSectionCode={selectedSectionCode}
                  selectedViewpoint={selectedViewpoint}
                  onSelectSection={handleSelectSection}
                />

                {/* Top-left POV HUD */}
                <div className="pointer-events-none absolute left-4 top-4 inline-flex max-w-[90%] items-center gap-2 rounded-full border border-white/15 bg-navy-950/85 px-3.5 py-1.5 text-xs font-medium text-white/95 backdrop-blur-md">
                  {selectedViewpoint ? (
                    <>
                      <Eye className="h-3.5 w-3.5 shrink-0 text-gold-300" />
                      <span className="truncate">
                        POV <strong>{selectedViewpoint.code}</strong> ({selectedViewpoint.label}) ·
                        seret untuk menoleh 360°
                      </span>
                    </>
                  ) : (
                    <>
                      <Compass className="h-3.5 w-3.5 shrink-0 text-gold-300" />
                      <span className="truncate">
                        Overview 3D · klik kursi, sofa, atau titik berdiri untuk masuk POV
                      </span>
                    </>
                  )}
                </div>

                {/* Top-right Seat Status Legend */}
                <div className="pointer-events-none absolute right-4 top-4 hidden items-center gap-3 rounded-full border border-white/15 bg-navy-950/85 px-3 py-1.5 text-[11px] font-medium text-white/90 backdrop-blur-md sm:inline-flex">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-gold-400" /> Tersedia
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-red-700 ring-1 ring-white/30" /> Sold Out
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-white" /> Dipilih
                  </span>
                </div>

                {/* Bottom Section Quick Bar */}
                <div className="absolute inset-x-4 bottom-4 flex flex-wrap gap-1.5">
                  {sections.map((sec) => {
                    const isSelected = sec.spec.code === selectedSectionCode;
                    return (
                      <button
                        key={sec.spec.code}
                        type="button"
                        onClick={() => handleSelectSection(sec.spec.code)}
                        className={cn(
                          "inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold backdrop-blur-md transition",
                          isSelected
                            ? "border-gold-400 bg-gold-500 text-navy-950 shadow-lg"
                            : "border-white/20 bg-navy-950/80 text-white hover:border-gold-300/70 hover:bg-navy-900",
                        )}
                      >
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: sec.spec.color }}
                        />
                        {sec.spec.code}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Right Panel */}
              <aside className="flex flex-col justify-between overflow-y-auto border-t border-white/10 bg-navy-900/95 p-5 lg:border-l lg:border-t-0">
                {activeSection && selectedViewpoint ? (
                  <div className="space-y-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md bg-gold-500/20 px-2 py-0.5 font-mono text-xs font-bold text-gold-300 ring-1 ring-gold-400/40">
                          {selectedViewpoint.code}
                        </span>
                        {!previewOnly && selectedViewpoint.soldOut && (
                          <Badge tone="red">Bangku Terjual</Badge>
                        )}
                        {!previewOnly ? (
                          <Badge tone={activeSection.soldOut ? "red" : "green"}>
                            {activeSection.soldOut
                              ? "Zona Habis"
                              : `Sisa ${activeSection.remaining} tiket`}
                          </Badge>
                        ) : (
                          <Badge tone="gold">
                            Kapasitas {activeSection.ticket.quota.toLocaleString("id-ID")}
                          </Badge>
                        )}
                      </div>
                      <h3 className="mt-2 text-lg font-bold text-white">
                        {activeSection.spec.label}
                      </h3>
                      <p className="text-xs font-medium text-gold-300/90">
                        Kategori: {activeSection.ticket.name} · {activeSection.modeLabel}
                      </p>
                      <p className="mt-1 flex items-center gap-1.5 text-xs text-white/70">
                        <MapPin className="h-3.5 w-3.5 text-gold-300" />
                        Akses: {activeSection.spec.gateLabel}
                      </p>
                    </div>

                    {/* Seated / Sofa Per-Seat Navigator */}
                    {isSeated && rowCount > 0 && (
                      <div className="space-y-2.5 rounded-xl border border-gold-400/30 bg-navy-950/75 p-3.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-white">
                            POV per {activeSection.spec.seatStyle === "sofa" ? "Sofa" : "Bangku"}
                          </span>
                          <span className="font-mono text-gold-300">
                            {selectedViewpoint.label}
                          </span>
                        </div>

                        {/* Row pills */}
                        <div className="flex flex-wrap items-center gap-1">
                          <span className="mr-1 text-[11px] text-white/60">Baris:</span>
                          {Array.from({ length: rowCount }).map((_, rIdx) => {
                            const label = String.fromCharCode(65 + rIdx);
                            const active = rIdx === selectedViewpoint.row;
                            return (
                              <button
                                key={label}
                                type="button"
                                onClick={() =>
                                  setSelectedViewpoint(
                                    computeViewpoint(
                                      layout,
                                      activeSection.spec,
                                      rIdx,
                                      selectedViewpoint.col,
                                      isSeatSoldOut(activeSection, rIdx, selectedViewpoint.col),
                                    ),
                                  )
                                }
                                className={cn(
                                  "h-6 w-6 cursor-pointer rounded text-[11px] font-bold transition",
                                  active
                                    ? "bg-gold-500 text-navy-950"
                                    : "bg-white/10 text-white/80 hover:bg-white/20",
                                )}
                              >
                                {label}
                              </button>
                            );
                          })}
                        </div>

                        {/* Seat number stepper + clickable quick pills for smaller rows */}
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] text-white/60">
                            No. {activeSection.spec.seatStyle === "sofa" ? "Sofa" : "Kursi"} (1–
                            {seatsPerRow}):
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={selectedViewpoint.col <= 0}
                              onClick={() =>
                                setSelectedViewpoint(
                                  computeViewpoint(
                                    layout,
                                    activeSection.spec,
                                    selectedViewpoint.row,
                                    selectedViewpoint.col - 1,
                                    isSeatSoldOut(
                                      activeSection,
                                      selectedViewpoint.row,
                                      selectedViewpoint.col - 1,
                                    ),
                                  ),
                                )
                              }
                              aria-label="Kursi sebelumnya"
                              className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-white/15 bg-white/5 text-white transition hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <ChevronLeft className="h-4 w-4" />
                            </button>
                            <span className="min-w-9 text-center font-mono text-xs font-bold text-white">
                              #{selectedViewpoint.col + 1}
                            </span>
                            <button
                              type="button"
                              disabled={selectedViewpoint.col >= seatsPerRow - 1}
                              onClick={() =>
                                setSelectedViewpoint(
                                  computeViewpoint(
                                    layout,
                                    activeSection.spec,
                                    selectedViewpoint.row,
                                    selectedViewpoint.col + 1,
                                    isSeatSoldOut(
                                      activeSection,
                                      selectedViewpoint.row,
                                      selectedViewpoint.col + 1,
                                    ),
                                  ),
                                )
                              }
                              aria-label="Kursi berikutnya"
                              className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-white/15 bg-white/5 text-white transition hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <ChevronRight className="h-4 w-4" />
                            </button>
                          </div>
                        </div>

                        <p className="text-[10px] leading-snug text-white/55">
                          Klik langsung kursi di layar 3D atau ganti baris &amp; nomor di atas untuk
                          membandingkan sudut pandang.
                        </p>
                      </div>
                    )}

                    {/* Standing 3×3 Spot Picker */}
                    {isStanding && (
                      <div className="space-y-2.5 rounded-xl border border-sky-400/30 bg-navy-950/75 p-3.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="inline-flex items-center gap-1.5 font-semibold text-white">
                            <Footprints className="h-3.5 w-3.5 text-sky-300" />
                            Titik Berdiri (Standing POV)
                          </span>
                          <span className="font-mono text-[11px] text-sky-300">
                            {STANDING_ROWS[selectedViewpoint.row]} ·{" "}
                            {STANDING_COLS[selectedViewpoint.col]}
                          </span>
                        </div>

                        <div className="rounded-md bg-white/5 py-1 text-center text-[10px] font-semibold uppercase tracking-widest text-gold-300/90">
                          ▲ Arah Panggung ▲
                        </div>

                        <div className="grid grid-cols-3 gap-1.5">
                          {STANDING_ROWS.map((rowName, rIdx) =>
                            STANDING_COLS.map((colName, cIdx) => {
                              const active =
                                selectedViewpoint.row === rIdx && selectedViewpoint.col === cIdx;
                              return (
                                <button
                                  key={`${rowName}-${colName}`}
                                  type="button"
                                  onClick={() =>
                                    setSelectedViewpoint(
                                      computeViewpoint(layout, activeSection.spec, rIdx, cIdx),
                                    )
                                  }
                                  className={cn(
                                    "cursor-pointer rounded-lg border px-2 py-1.5 text-[10px] font-semibold transition",
                                    active
                                      ? "border-gold-400 bg-gold-500 text-navy-950 shadow-sm"
                                      : "border-white/10 bg-white/5 text-white/80 hover:border-sky-300/60 hover:bg-white/10",
                                  )}
                                >
                                  {rowName}
                                  <span className="block text-[9px] font-normal opacity-80">
                                    {colName}
                                  </span>
                                </button>
                              );
                            }),
                          )}
                        </div>

                        <p className="text-[10px] leading-snug text-white/55">
                          Area berdiri tanpa nomor kursi — pilih titik depan, tengah, atau belakang
                          untuk simulasi jarak ke panggung.
                        </p>
                      </div>
                    )}

                    {!previewOnly && (
                      <div className="rounded-xl border border-white/10 bg-navy-950/60 p-3.5">
                        <div className="text-[11px] uppercase tracking-wider text-white/60">
                          Harga tiket
                        </div>
                        <Price
                          value={activeSection.ticket.price}
                          className="mt-0.5 block text-2xl font-bold text-gold-300"
                        />
                        {activeSection.ticket.maxPerOrder > 0 && (
                          <div className="mt-1 text-xs text-white/65">
                            Maks. {activeSection.ticket.maxPerOrder} tiket per transaksi
                          </div>
                        )}
                      </div>
                    )}

                    {activeSection.ticket.description && (
                      <div>
                        <div className="text-xs font-semibold uppercase tracking-wide text-white/60">
                          Deskripsi &amp; Posisi
                        </div>
                        <p className="mt-1 text-sm leading-relaxed text-white/85">
                          {activeSection.ticket.description}
                        </p>
                      </div>
                    )}

                    {activeSection.ticket.benefits.length > 0 && (
                      <div>
                        <div className="text-xs font-semibold uppercase tracking-wide text-white/60">
                          Fasilitas
                        </div>
                        <ul className="mt-1.5 space-y-1.5 text-xs text-white/85">
                          {activeSection.ticket.benefits.map((benefit) => (
                            <li key={benefit} className="flex items-start gap-2">
                              <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold-300" />
                              <span>{benefit}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div>
                      <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-gold-400/15 text-gold-300">
                        <Eye className="h-5 w-5" />
                      </div>
                      <h3 className="mt-2.5 text-base font-bold text-white">
                        Pilih Kategori / Zona POV
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-white/75">
                        Klik langsung kursi, sofa, atau titik berdiri di arena 3D, atau pilih
                        kategori tiket di bawah untuk masuk ke POV.
                      </p>
                    </div>

                    {/* Ticket Category / Venue Zone Legend */}
                    <div className="space-y-2">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-white/55">
                        {previewOnly ? "Daftar Zona Venue" : "Pemetaan Kategori Tiket"}
                      </div>
                      {ticketGroups.map((group) => (
                        <button
                          key={group.ticket.id}
                          type="button"
                          onClick={() => handleSelectSection(group.sectionCodes[0])}
                          className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/5 p-3 text-left transition hover:border-gold-400/60 hover:bg-white/10"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span
                                className="h-2.5 w-2.5 shrink-0 rounded-full"
                                style={{ backgroundColor: group.color }}
                              />
                              <span className="truncate text-xs font-bold text-white">
                                {group.ticket.name}
                              </span>
                            </div>
                            <div className="mt-0.5 truncate text-[11px] text-white/60">
                              Zona: {group.sectionCodes.join(", ")} · {group.modeLabel}
                            </div>
                          </div>
                          {previewOnly ? (
                            <span className="shrink-0 text-[11px] font-semibold text-gold-300">
                              {group.ticket.quota.toLocaleString("id-ID")} kap.
                            </span>
                          ) : (
                            <Price
                              value={group.ticket.price}
                              short
                              className="shrink-0 text-xs font-bold text-gold-300"
                            />
                          )}
                        </button>
                      ))}
                    </div>

                    {/* Individual Section Chips */}
                    <div>
                      <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-white/55">
                        Semua Zona ({sections.length})
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {sections.map((sec) => (
                          <button
                            key={sec.spec.code}
                            type="button"
                            onClick={() => handleSelectSection(sec.spec.code)}
                            className="flex cursor-pointer flex-col rounded-lg border border-white/10 bg-white/5 px-2.5 py-2 text-left transition hover:border-gold-400/60 hover:bg-white/10"
                          >
                            <span className="flex items-center gap-1.5 text-xs font-bold text-white">
                              <span
                                className="h-2 w-2 rounded-full"
                                style={{ backgroundColor: sec.spec.color }}
                              />
                              {sec.spec.code}
                            </span>
                            <span className="mt-0.5 truncate text-[10px] text-white/65">
                              {sec.spec.label}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {activeSection && (
                  <div className="mt-5 space-y-2 border-t border-white/10 pt-4">
                    {!previewOnly && (
                      <Button
                        type="button"
                        disabled={activeSection.soldOut}
                        onClick={() => handleChooseTicket(activeSection.ticket.id)}
                        className="w-full bg-gold-500 text-navy-950 hover:bg-gold-400"
                      >
                        {activeSection.soldOut ? "Kuota Habis" : "Pilih Tiket Ini"}
                        {!activeSection.soldOut && <ArrowRight className="h-4 w-4" />}
                      </Button>
                    )}
                    <button
                      type="button"
                      onClick={handleResetOverview}
                      className="w-full cursor-pointer rounded-control border border-white/15 py-2 text-xs font-medium text-white/80 transition hover:bg-white/10 hover:text-white"
                    >
                      Kembali ke Overview Arena 3D
                    </button>
                  </div>
                )}
              </aside>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
