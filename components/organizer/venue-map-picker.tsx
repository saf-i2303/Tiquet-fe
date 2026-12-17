"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { Loader2, MapPin, Search } from "lucide-react";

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

interface NominatimResult {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
  address?: {
    city?: string;
    town?: string;
    county?: string;
    state_district?: string;
    state?: string;
  };
}

export function VenueMapPicker({
  lat,
  lng,
  label,
  readOnly = false,
  heightClass = "h-56",
  onChange,
  onSelectAddress,
}: {
  lat: number;
  lng: number;
  label?: string;
  readOnly?: boolean;
  heightClass?: string;
  onChange?: (lat: number, lng: number) => void;
  onSelectAddress?: (address: string, city?: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<NominatimResult[]>([]);
  const [searchError, setSearchError] = useState("");

  async function handleSearch() {
    const trimmed = query.trim();
    if (!trimmed || searching) return;
    setSearching(true);
    setSearchError("");
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&countrycodes=id&limit=5&addressdetails=1&q=${encodeURIComponent(trimmed)}`;
      const res = await fetch(url, {
        headers: { Accept: "application/json" },
      });
      if (!res.ok) throw new Error("Gagal mencari alamat");
      const data = (await res.json()) as NominatimResult[];
      setResults(data);
      if (data.length === 0) {
        setSearchError("Lokasi tidak ditemukan. Coba kata kunci yang lebih umum (misal: GBK Senayan, ICE BSD).");
      }
    } catch {
      setSearchError("Pencarian alamat sedang tidak tersedia. Klik langsung pada peta untuk menentukan pin.");
      setResults([]);
    } finally {
      setSearching(false);
    }
  }

  function handlePickResult(item: NominatimResult) {
    const nextLat = Number(Number(item.lat).toFixed(6));
    const nextLng = Number(Number(item.lon).toFixed(6));
    if (Number.isFinite(nextLat) && Number.isFinite(nextLng)) {
      onChange?.(nextLat, nextLng);
    }
    const city =
      item.address?.city ||
      item.address?.town ||
      item.address?.state_district ||
      item.address?.county ||
      item.address?.state;
    onSelectAddress?.(item.display_name, city);
    setResults([]);
    setQuery(item.display_name.split(",").slice(0, 2).join(", "));
  }

  return (
    <div className="space-y-2.5">
      {!readOnly && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-navy-900">
              <MapPin className="h-3.5 w-3.5 text-gold-600" />
              Pin Lokasi di Peta (Cari Alamat / Klik Marker)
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

          {/* Search Address Bar (OpenStreetMap Nominatim) */}
          <div className="relative">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void handleSearch();
                    }
                  }}
                  placeholder="Cari nama venue atau alamat (cth: GBK Senayan, ICE BSD, Prambanan)…"
                  className="input h-9 pl-8 text-xs"
                />
              </div>
              <button
                type="button"
                onClick={() => void handleSearch()}
                disabled={searching || !query.trim()}
                className="btn-outline btn-sm shrink-0"
              >
                {searching ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" /> Mencari…
                  </>
                ) : (
                  "Cari"
                )}
              </button>
            </div>

            {searchError && (
              <p className="mt-1.5 text-[11px] text-danger">{searchError}</p>
            )}

            {results.length > 0 && (
              <ul className="mt-1.5 divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface shadow-lg">
                {results.map((item) => (
                  <li key={item.place_id}>
                    <button
                      type="button"
                      onClick={() => handlePickResult(item)}
                      className="flex w-full items-start gap-2 px-3 py-2 text-left text-xs text-navy-900 transition hover:bg-canvas"
                    >
                      <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold-600" />
                      <span className="line-clamp-2 leading-snug">{item.display_name}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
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
