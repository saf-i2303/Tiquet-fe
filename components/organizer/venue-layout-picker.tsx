"use client";

import { useMemo } from "react";
import { Box, Layers, Sparkles, Ticket } from "lucide-react";
import { Venue3DTrigger } from "@/components/event/venue-3d-modal";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { VENUE_LAYOUTS, type VenueCategoryLayout } from "@/lib/venue-3d-layouts";
import { cn, formatRupiah } from "@/lib/utils";
import type { VenueZoneDefault } from "@/services/venueServices";
import type { EventCategory, TicketType } from "@/types/event";

export const VENUE_TEMPLATE_ORDER: EventCategory[] = [
  "showcase",
  "jazz-akustik",
  "indie-rock",
  "edm-dj",
  "konser",
  "festival",
];

/** Build default fixed zone pricing & quotas from a venue's 3D scale template. */
export function buildDefaultZonePricing(template: EventCategory): VenueZoneDefault[] {
  const layout = VENUE_LAYOUTS[template] ?? VENUE_LAYOUTS.konser;
  return layout.tiers.map((tier) => ({
    code: tier.code,
    name: tier.defaultName,
    kind: tier.kind,
    gate: tier.gateLabel,
    price: tier.defaultPrice,
    quota: tier.defaultQuota,
    description: tier.description,
  }));
}

/** Build preview tickets from EO's zone pricing (or template defaults) for live 3D inspection. */
export function buildSampleTicketsForLayout(
  template: EventCategory,
  zones?: VenueZoneDefault[],
): TicketType[] {
  const source = zones && zones.length > 0 ? zones : buildDefaultZonePricing(template);
  const nowIso = new Date().toISOString();
  const nextYearIso = new Date(Date.now() + 365 * 86400 * 1000).toISOString();

  return source.map((z) => ({
    id: `preview-${z.code}`,
    eventId: "preview",
    name: z.name,
    price: z.price,
    quota: Math.max(1, z.quota),
    sold: 0,
    maxPerOrder: 4,
    salesStart: nowIso,
    salesEnd: nextYearIso,
    description: z.description || `${z.gate} · ${z.kind === "seated" ? "Seated" : "Standing"}`,
    benefits: [],
  }));
}

export function VenueLayoutSummaryCard({
  template,
  venueName,
  tickets,
  zones,
  compact = false,
}: {
  template: EventCategory;
  venueName?: string;
  tickets?: TicketType[];
  zones?: VenueZoneDefault[];
  compact?: boolean;
}) {
  const layout: VenueCategoryLayout = VENUE_LAYOUTS[template] ?? VENUE_LAYOUTS.konser;
  const previewTickets = useMemo(
    () =>
      tickets && tickets.length > 0
        ? tickets
        : buildSampleTicketsForLayout(template, zones),
    [tickets, template, zones],
  );

  return (
    <div
      className={cn(
        "rounded-2xl border border-line bg-surface shadow-sm",
        compact ? "p-3.5" : "p-4",
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-xs font-extrabold uppercase tracking-wider text-gold-600">
              <Sparkles className="h-3.5 w-3.5" /> Template 3D Venue
            </span>
            <Badge tone="gold" className="shadow-xs">
              {layout.scaleLabel}
            </Badge>
            <Badge tone="slate" className="shadow-xs">
              {layout.seatingMode === "numbered" ? "Numbered Seating" : "Zona Terkelompok"}
            </Badge>
          </div>
          <div className="mt-1 text-sm font-bold text-navy-900">{layout.venueTitle}</div>
          <p className="mt-0.5 text-xs text-muted">
            {layout.formatLabel} · {layout.capacityHint}
          </p>
        </div>

        <Venue3DTrigger
          eventId="preview"
          eventTitle={venueName ? `Preview 3D · ${venueName}` : layout.venueTitle}
          category={template}
          ticketTypes={previewTickets}
          variant="navy"
          mode="button"
        />
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {layout.tiers.map((tier) => (
          <span
            key={tier.code}
            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-canvas px-2.5 py-1 text-[11px] font-semibold text-navy-800 shadow-2xs"
          >
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: tier.color }}
              aria-hidden="true"
            />
            {tier.defaultName}
            <span className="text-[10px] text-muted">· {tier.gateLabel}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

export function VenueLayoutPicker({
  value,
  onChange,
  venueName,
  zones,
  onZonesChange,
}: {
  value: EventCategory | "";
  onChange: (next: EventCategory) => void;
  venueName?: string;
  zones?: VenueZoneDefault[];
  onZonesChange?: (next: VenueZoneDefault[]) => void;
}) {
  const selected: EventCategory = value || "konser";
  const layout = VENUE_LAYOUTS[selected] ?? VENUE_LAYOUTS.konser;
  const activeZones = zones && zones.length > 0 ? zones : buildDefaultZonePricing(selected);
  const totalZoneQuota = activeZones.reduce((sum, z) => sum + Math.max(0, z.quota || 0), 0);

  function updateZone(index: number, patch: Partial<VenueZoneDefault>) {
    if (!onZonesChange) return;
    const next = activeZones.map((item, idx) => (idx === index ? { ...item, ...patch } : item));
    onZonesChange(next);
  }

  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 text-xs font-bold text-navy-900">
          <Layers className="h-3.5 w-3.5 text-gold-600" />
          Skala &amp; Layout 3D Venue (6 Pilihan)
        </div>
        <span className="text-[11px] font-medium text-muted">
          {layout.seatingModeLabel}
        </span>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        {VENUE_TEMPLATE_ORDER.map((slug) => {
          const tpl = VENUE_LAYOUTS[slug];
          const active = selected === slug;
          return (
            <button
              key={slug}
              type="button"
              onClick={() => onChange(slug)}
              className={cn(
                "flex cursor-pointer flex-col rounded-xl border p-3 text-left transition-all",
                active
                  ? "border-gold-500 bg-gold-500/10 shadow-md ring-1 ring-gold-500/35"
                  : "border-line bg-surface shadow-xs hover:border-navy-900/25 hover:shadow-sm",
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-navy-900">
                  <Box className="h-3.5 w-3.5 text-gold-600" />
                  {tpl.scaleLabel}
                </span>
                {active && (
                  <span className="rounded-full bg-gold-500 px-2 py-0.5 text-[10px] font-extrabold text-navy-950">
                    Dipilih
                  </span>
                )}
              </div>
              <div className="mt-1 text-[11px] font-semibold text-navy-800">{tpl.venueTitle}</div>
              <div className="mt-0.5 text-[11px] text-muted">
                {tpl.seatingMode === "numbered" ? "Numbered Seating" : "VVIP / VIP / CAT"} ·{" "}
                {tpl.capacityHint}
              </div>
            </button>
          );
        })}
      </div>

      <VenueLayoutSummaryCard
        template={selected}
        venueName={venueName}
        zones={activeZones}
        compact
      />

      {/* Fixed Zone Pricing & Quota Editor (zones fixed by venue, prices/quotas set by EO) */}
      {onZonesChange && (
        <div className="space-y-2.5 rounded-2xl border border-line bg-canvas/60 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-navy-900">
              <Ticket className="h-3.5 w-3.5 text-gold-600" />
              Harga &amp; Kuota per Zona Tetap Venue
            </span>
            <span className="rounded-full bg-surface px-2.5 py-0.5 text-[11px] font-bold text-navy-900 shadow-2xs">
              Total Kapasitas: {totalZoneQuota.toLocaleString("id-ID")} tiket
            </span>
          </div>
          <p className="text-[11px] text-muted">
            Zona &amp; gate mengikuti layout venue. EO bebas mengatur harga default (IDR) dan kuota
            tiket yang disediakan untuk setiap kategori.
          </p>

          <div className="space-y-2">
            {activeZones.map((zone, idx) => (
              <div
                key={zone.code}
                className="grid gap-2 rounded-xl border border-line bg-surface p-2.5 shadow-xs sm:grid-cols-[minmax(0,1.2fr)_115px_85px] sm:items-center"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="rounded bg-gold-500/15 px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-gold-600">
                      {zone.code}
                    </span>
                    <span className="truncate text-xs font-bold text-navy-900">{zone.name}</span>
                  </div>
                  <div className="mt-0.5 truncate text-[10px] text-muted">
                    {zone.gate} · {zone.kind === "seated" ? "Seated" : "Standing"}
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-semibold text-muted">Harga (IDR)</label>
                  <Input
                    type="number"
                    min={0}
                    step={5000}
                    value={zone.price}
                    onChange={(e) => updateZone(idx, { price: Math.max(0, Number(e.target.value) || 0) })}
                    className="mt-0.5 h-8 px-2 text-xs font-semibold"
                    aria-label={`Harga ${zone.name}`}
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-semibold text-muted">Kuota</label>
                  <Input
                    type="number"
                    min={1}
                    value={zone.quota}
                    onChange={(e) => updateZone(idx, { quota: Math.max(1, Number(e.target.value) || 1) })}
                    className="mt-0.5 h-8 px-2 text-xs font-semibold"
                    aria-label={`Kuota ${zone.name}`}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted">
            <span>
              Mulai dari{" "}
              <strong className="text-navy-900">
                {formatRupiah(Math.min(...activeZones.map((z) => z.price)))}
              </strong>
            </span>
            <span>Kapasitas venue otomatis mengikuti total kuota tiket.</span>
          </div>
        </div>
      )}
    </div>
  );
}
