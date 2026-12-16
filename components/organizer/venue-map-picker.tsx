"use client";

import dynamic from "next/dynamic";
import { MapPin } from "lucide-react";

const VenueMapInner = dynamic(
  () =>
    import("@/components/organizer/venue-map-picker-inner").then((mod) => mod.VenueMapInner),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-56 w-full items-center justify-center rounded-xl border border-line bg-canvas text-xs text-muted">
        Memuat peta lokasi (Leaflet)…
      </div>
    ),
  },
);

export const CITY_COORDINATE_PRESETS = [
  { label: "Jakarta", lat: -6.2186, lng: 106.8025 },
  { label: "Bandung", lat: -6.9175, lng: 107.6191 },
  { label: "Yogyakarta", lat: -7.7956, lng: 110.3695 },
  { label: "Surabaya", lat: -7.2575, lng: 112.7521 },
  { label: "Bali", lat: -8.6705, lng: 115.2126 },
] as const;

export function VenueMapPicker({
  lat,
  lng,
  label,
  readOnly = false,
  heightClass = "h-56",
  onChange,
}: {
  lat: number;
  lng: number;
  label?: string;
  readOnly?: boolean;
  heightClass?: string;
  onChange?: (lat: number, lng: number) => void;
}) {
  return (
    <div className="space-y-2">
      {!readOnly && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-navy-900">
            <MapPin className="h-3.5 w-3.5 text-gold-600" />
            Pin Lokasi di Peta (Klik / Geser Marker)
          </span>
          <div className="flex flex-wrap gap-1">
            {CITY_COORDINATE_PRESETS.map((city) => (
              <button
                key={city.label}
                type="button"
                onClick={() => onChange?.(city.lat, city.lng)}
                className="cursor-pointer rounded-full border border-line bg-surface px-2 py-0.5 text-[10px] font-semibold text-navy-800 shadow-2xs transition hover:border-gold-500"
              >
                {city.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <VenueMapInner
        lat={lat}
        lng={lng}
        label={label}
        readOnly={readOnly}
        heightClass={heightClass}
        onChange={onChange}
      />

      <div className="flex items-center justify-between text-[11px] text-muted">
        <span>
          Koordinat:{" "}
          <strong className="font-mono text-navy-900">
            {lat.toFixed(5)}, {lng.toFixed(5)}
          </strong>
        </span>
        {readOnly && (
          <a
            href={`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=16/${lat}/${lng}`}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-navy-900 underline"
          >
            Buka di Maps
          </a>
        )}
      </div>
    </div>
  );
}
