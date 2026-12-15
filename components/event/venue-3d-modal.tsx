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
  MapPin,
  RotateCcw,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Price } from "@/components/ui/price";
import {
  mapTicketsToVenueSections,
  type MappedVenueSection,
  type SeatSelection,
  type VenueCategoryLayout,
} from "@/lib/venue-3d-layouts";
import { cn } from "@/lib/utils";
import type { EventCategory, TicketType } from "@/types/event";

// Lazy-load Three.js ONLY when the user clicks the 3D button (0 KB on initial page load).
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

function buildSeatSelection(
  layout: VenueCategoryLayout,
  section: MappedVenueSection,
  rowIdx: number,
  seatNum: number,
): SeatSelection {
  const { spec } = section;
  const rows = spec.seatRows ?? 5;
  const perRow = spec.seatsPerRow ?? 10;
  const clampedRow = Math.max(0, Math.min(rows - 1, rowIdx));
  const clampedSeat = Math.max(1, Math.min(perRow, seatNum));
  const rowLabel = String.fromCharCode(65 + clampedRow);

  const rowDepth = spec.depth / rows;
  const rInner = spec.innerRadius + clampedRow * rowDepth;
  const tierY = spec.baseY + (clampedRow / rows) * spec.riseY;
  const usableArc = spec.arcDeg - 5;
  const startDeg = spec.angleDeg - usableArc / 2;
  const frac = perRow === 1 ? 0.5 : (clampedSeat - 1) / (perRow - 1);
  const deg = startDeg + usableArc * frac;
  const rad = (deg * Math.PI) / 180;
  const seatR = rInner + rowDepth * 0.55;

  const sx = Math.sin(rad) * seatR;
  const szSeat = layout.centerZ + Math.cos(rad) * seatR;
  const seatFloorY = tierY + 0.42;

  return {
    sectionCode: spec.code,
    rowLabel,
    seatNumber: clampedSeat,
    seatCode: `${spec.code}-${rowLabel}${String(clampedSeat).padStart(2, "0")}`,
    povPos: [sx, seatFloorY + 1.15, szSeat],
    povLookAt: [0, layout.stageHeight + 1.4, layout.stageZ],
  };
}

interface Venue3DTriggerProps {
  eventId: string;
  eventTitle: string;
  category: EventCategory;
  ticketTypes: TicketType[];
  onSelectTicket?: (ticketId: string) => void;
  variant?: "outline" | "navy";
  mode?: "button" | "banner";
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
  className,
}: Venue3DTriggerProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [selectedSectionCode, setSelectedSectionCode] = useState<string | null>(null);
  const [selectedSeat, setSelectedSeat] = useState<SeatSelection | null>(null);

  const { layout, sections } = useMemo(
    () => mapTicketsToVenueSections(category, ticketTypes),
    [category, ticketTypes],
  );

  const activeSection = sections.find((s) => s.spec.code === selectedSectionCode) ?? null;

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  if (ticketTypes.length === 0) return null;

  function handleSelectSection(sectionCode: string, seat?: SeatSelection | null) {
    setSelectedSectionCode(sectionCode);
    if (seat) {
      setSelectedSeat(seat);
      return;
    }
    const target = sections.find((s) => s.spec.code === sectionCode);
    if (target && target.spec.kind === "seated") {
      // Default to middle seat of row B when clicking section button
      const midSeat = Math.ceil((target.spec.seatsPerRow ?? 10) / 2);
      setSelectedSeat(buildSeatSelection(layout, target, 1, midSeat));
    } else {
      setSelectedSeat(null);
    }
  }

  function handleResetOverview() {
    setSelectedSectionCode(null);
    setSelectedSeat(null);
  }

  function handleChooseTicket(ticketId: string) {
    setOpen(false);
    if (onSelectTicket) {
      onSelectTicket(ticketId);
      return;
    }
    router.push(`/events/${eventId}/tickets`);
  }

  const rowCount = activeSection?.spec.seatRows ?? 0;
  const seatsPerRow = activeSection?.spec.seatsPerRow ?? 0;
  const activeRowIdx = selectedSeat ? selectedSeat.rowLabel.charCodeAt(0) - 65 : 0;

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
                <h3 className="text-sm font-bold text-white sm:text-base">
                  Mau coba versi 3D biar tahu POV dari seat kamu?
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-white/75">
                  Putar arena {layout.venueTitle} 360°, klik langsung bangku atau zona pilihanmu,
                  dan lihat sudut pandang ke panggung sebelum pesan tiket.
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
          <div className="flex h-[90vh] max-h-[780px] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-navy-950 text-white shadow-2xl">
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
                <p className="mt-0.5 text-xs text-white/65">
                  {layout.scaleLabel} · {layout.formatLabel} · Klik bangku individual atau zona
                  untuk POV ke panggung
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
            <div className="relative grid min-h-0 flex-1 lg:grid-cols-[1fr_350px]">
              <div className="relative min-h-[340px] flex-1 overflow-hidden">
                <Venue3DCanvas
                  layout={layout}
                  sections={sections}
                  selectedSectionCode={selectedSectionCode}
                  selectedSeat={selectedSeat}
                  onSelectSection={handleSelectSection}
                />

                {/* Top-left POV HUD */}
                <div className="pointer-events-none absolute left-4 top-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-navy-950/80 px-3.5 py-1.5 text-xs font-medium text-white/95 backdrop-blur-md">
                  {selectedSeat ? (
                    <>
                      <Eye className="h-3.5 w-3.5 text-gold-300" />
                      <span>
                        POV Kursi <strong>{selectedSeat.seatCode}</strong> (Baris{" "}
                        {selectedSeat.rowLabel} · No. {selectedSeat.seatNumber}) · seret untuk
                        menoleh
                      </span>
                    </>
                  ) : activeSection ? (
                    <>
                      <Eye className="h-3.5 w-3.5 text-gold-300" />
                      <span>
                        POV Section <strong>{activeSection.spec.code}</strong> · seret untuk
                        menoleh 360°
                      </span>
                    </>
                  ) : (
                    <>
                      <Compass className="h-3.5 w-3.5 text-gold-300" />
                      <span>Overview Arena 3D · klik bangku mana saja untuk masuk POV</span>
                    </>
                  )}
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
                {activeSection ? (
                  <div className="space-y-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md bg-gold-500/20 px-2 py-0.5 font-mono text-xs font-bold text-gold-300 ring-1 ring-gold-400/40">
                          {selectedSeat
                            ? `Kursi ${selectedSeat.seatCode}`
                            : `Section ${activeSection.spec.code}`}
                        </span>
                        <Badge tone={activeSection.soldOut ? "red" : "green"}>
                          {activeSection.soldOut
                            ? "Habis"
                            : `Sisa ${activeSection.remaining} tiket`}
                        </Badge>
                      </div>
                      <h3 className="mt-2 text-lg font-bold text-white">
                        {activeSection.spec.label}
                      </h3>
                      <p className="text-xs font-medium text-gold-300/90">
                        Kategori tiket: {activeSection.ticket.name} · {activeSection.modeLabel}
                      </p>
                      <p className="mt-1 flex items-center gap-1.5 text-xs text-white/70">
                        <MapPin className="h-3.5 w-3.5 text-gold-300" />
                        Akses: {activeSection.spec.gateLabel}
                      </p>
                    </div>

                    {/* Per-Seat Row & Seat Number Navigator (for seated sections) */}
                    {activeSection.spec.kind === "seated" && selectedSeat && rowCount > 0 && (
                      <div className="space-y-2.5 rounded-xl border border-gold-400/30 bg-navy-950/70 p-3.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-white">Coba POV per Bangku</span>
                          <span className="font-mono text-gold-300">
                            Baris {selectedSeat.rowLabel} · No. #{selectedSeat.seatNumber}
                          </span>
                        </div>

                        {/* Row pills */}
                        <div className="flex flex-wrap items-center gap-1">
                          <span className="mr-1 text-[11px] text-white/60">Baris:</span>
                          {Array.from({ length: rowCount }).map((_, rIdx) => {
                            const label = String.fromCharCode(65 + rIdx);
                            const active = rIdx === activeRowIdx;
                            return (
                              <button
                                key={label}
                                type="button"
                                onClick={() =>
                                  setSelectedSeat(
                                    buildSeatSelection(
                                      layout,
                                      activeSection,
                                      rIdx,
                                      selectedSeat.seatNumber,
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

                        {/* Seat number stepper */}
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] text-white/60">
                            No. Kursi (1–{seatsPerRow}):
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={selectedSeat.seatNumber <= 1}
                              onClick={() =>
                                setSelectedSeat(
                                  buildSeatSelection(
                                    layout,
                                    activeSection,
                                    activeRowIdx,
                                    selectedSeat.seatNumber - 1,
                                  ),
                                )
                              }
                              aria-label="Kursi sebelumnya"
                              className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-white/15 bg-white/5 text-white transition hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <ChevronLeft className="h-4 w-4" />
                            </button>
                            <span className="min-w-9 text-center font-mono text-xs font-bold text-white">
                              #{selectedSeat.seatNumber}
                            </span>
                            <button
                              type="button"
                              disabled={selectedSeat.seatNumber >= seatsPerRow}
                              onClick={() =>
                                setSelectedSeat(
                                  buildSeatSelection(
                                    layout,
                                    activeSection,
                                    activeRowIdx,
                                    selectedSeat.seatNumber + 1,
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
                          Simulasi POV per kursi — alokasi tempat duduk akhir mengikuti ketentuan
                          kategori tiket.
                        </p>
                      </div>
                    )}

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
                  <div className="space-y-3">
                    <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-gold-400/15 text-gold-300">
                      <Eye className="h-5 w-5" />
                    </div>
                    <h3 className="text-base font-bold text-white">Pilih Section / Bangku</h3>
                    <p className="text-xs leading-relaxed text-white/75">
                      Klik langsung bangku 3D di tribun atau pilih section di bawah untuk melihat
                      simulasi POV konser dari tiap baris &amp; nomor kursi.
                    </p>
                    <div className="grid grid-cols-2 gap-2 pt-2">
                      {sections.map((sec) => (
                        <button
                          key={sec.spec.code}
                          type="button"
                          onClick={() => handleSelectSection(sec.spec.code)}
                          className="flex cursor-pointer flex-col rounded-xl border border-white/10 bg-white/5 p-2.5 text-left transition hover:border-gold-400/60 hover:bg-white/10"
                        >
                          <span className="flex items-center gap-1.5 text-xs font-bold text-white">
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: sec.spec.color }}
                            />
                            Sec {sec.spec.code}
                          </span>
                          <span className="mt-0.5 truncate text-[11px] text-white/65">
                            {sec.ticket.name}
                          </span>
                          <Price
                            value={sec.ticket.price}
                            short
                            className="mt-1 text-xs font-bold text-gold-300"
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {activeSection && (
                  <div className="mt-5 space-y-2 border-t border-white/10 pt-4">
                    <Button
                      type="button"
                      disabled={activeSection.soldOut}
                      onClick={() => handleChooseTicket(activeSection.ticket.id)}
                      className="w-full bg-gold-500 text-navy-950 hover:bg-gold-400"
                    >
                      {activeSection.soldOut ? "Kuota Habis" : "Pilih Tiket Ini"}
                      {!activeSection.soldOut && <ArrowRight className="h-4 w-4" />}
                    </Button>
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
