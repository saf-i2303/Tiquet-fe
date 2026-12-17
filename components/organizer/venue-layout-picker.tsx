"use client";

import { useMemo } from "react";
import { Box, Layers, Sparkles, Ticket } from "lucide-react";
import { Venue3DTrigger } from "@/components/event/venue-3d-modal";
import { Badge } from "@/components/ui/badge";
import { Input, Select } from "@/components/ui/input";
import { VENUE_LAYOUTS, type VenueCategoryLayout } from "@/lib/venue-3d-layouts";
import { cn } from "@/lib/utils";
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
          previewOnly={!tickets || tickets.length === 0}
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
  const previewTickets = useMemo(
    () => buildSampleTicketsForLayout(selected, activeZones),
    [selected, activeZones],
  );

  function updateZone(index: number, patch: Partial<VenueZoneDefault>) {
    if (!onZonesChange) return;
    const next = activeZones.map((item, idx) => (idx === index ? { ...item, ...patch } : item));
    onZonesChange(next);
  }

  return (
    <div className="space-y-3.5">
      {/* Compact single-row selector + inline 3D preview button (zero scrolling needed) */}
      <div className="space-y-2 rounded-2xl border border-line bg-surface p-3.5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor="venue-layout-select"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-navy-900"
          >
            <Layers className="h-3.5 w-3.5 text-gold-600" />
            Skala &amp; Layout 3D Venue
          </label>
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-muted">
            <Box className="h-3 w-3 text-gold-600" />
            {layout.seatingMode === "numbered" ? "Numbered Seating" : "Zona Terkelompok"}
          </span>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <Select
            id="venue-layout-select"
            value={selected}
            onChange={(e) => onChange(e.target.value as EventCategory)}
            className="flex-1 text-xs font-semibold"
          >
            {VENUE_TEMPLATE_ORDER.map((slug) => {
              const tpl = VENUE_LAYOUTS[slug];
              return (
                <option key={slug} value={slug}>
                  {tpl.scaleLabel} — {tpl.venueTitle} ({tpl.capacityHint})
                </option>
              );
            })}
          </Select>

          <div className="shrink-0">
            <Venue3DTrigger
              eventId="preview"
              eventTitle={venueName ? `Preview 3D · ${venueName}` : layout.venueTitle}
              category={selected}
              ticketTypes={previewTickets}
              variant="navy"
              mode="button"
              previewOnly
            />
          </div>
        </div>

        <p className="text-[11px] leading-relaxed text-muted">
          <strong className="text-navy-900">{layout.venueTitle}:</strong> {layout.formatLabel} ·{" "}
          {layout.capacityHint}
        </p>
      </div>

      {/* Fixed Zone Capacity Editor (zones & physical capacity only — prices are set per Event) */}
      {onZonesChange && (
        <div className="space-y-2.5 rounded-2xl border border-line bg-canvas/60 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-navy-900">
              <Ticket className="h-3.5 w-3.5 text-gold-600" />
              Zona Tetap &amp; Kapasitas Fisik Venue
            </span>
            <span className="rounded-full bg-surface px-2.5 py-0.5 text-[11px] font-bold text-navy-900 shadow-2xs">
              Total Kapasitas: {totalZoneQuota.toLocaleString("id-ID")} tiket
            </span>
          </div>
          <p className="text-[11px] text-muted">
            Zona &amp; gate mengikuti layout 3D venue. Atur kapasitas fisik tiap zona di sini —
            harga tiket dan periode penjualan diatur pada masing-masing event.
          </p>

          <div className="space-y-2">
            {activeZones.map((zone, idx) => (
              <div
                key={zone.code}
                className="grid gap-2 rounded-xl border border-line bg-surface p-2.5 shadow-xs sm:grid-cols-[minmax(0,1fr)_120px] sm:items-center"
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
                  <label className="block text-[10px] font-semibold text-muted">
                    Kapasitas (tiket)
                  </label>
                  <Input
                    type="number"
                    min={1}
                    value={zone.quota}
                    onChange={(e) =>
                      updateZone(idx, { quota: Math.max(1, Number(e.target.value) || 1) })
                    }
                    className="mt-0.5 h-8 px-2 text-xs font-semibold"
                    aria-label={`Kapasitas ${zone.name}`}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="text-[11px] text-muted">
            Kapasitas total venue otomatis mengikuti jumlah kapasitas seluruh zona di atas.
          </div>
        </div>
      )}
    </div>
  );
}
