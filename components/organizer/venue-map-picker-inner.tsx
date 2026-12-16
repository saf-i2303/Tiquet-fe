"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";
import L from "leaflet";

export interface VenueMapInnerProps {
  lat: number;
  lng: number;
  label?: string;
  readOnly?: boolean;
  heightClass?: string;
  onChange?: (lat: number, lng: number) => void;
}

/** Custom SVG pin icon so Leaflet never depends on external PNG asset paths in Next.js. */
function createPinIcon() {
  return L.divIcon({
    className: "tiquet-leaflet-pin",
    html: `<div style="width:28px;height:28px;border-radius:9999px;background:#f5b82e;border:3px solid #0b1329;box-shadow:0 4px 12px rgba(0,0,0,0.35);display:flex;align-items:center;justify-content:center;">
      <div style="width:8px;height:8px;border-radius:9999px;background:#0b1329;"></div>
    </div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

export function VenueMapInner({
  lat,
  lng,
  label,
  readOnly = false,
  heightClass = "h-56",
  onChange,
}: VenueMapInnerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const onChangeRef = useRef(onChange);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: [lat, lng],
      zoom: 14,
      scrollWheelZoom: !readOnly,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
    }).addTo(map);

    const marker = L.marker([lat, lng], {
      icon: createPinIcon(),
      draggable: !readOnly,
    }).addTo(map);

    if (label) {
      marker.bindTooltip(label, { direction: "top", offset: [0, -14] });
    }

    if (!readOnly) {
      marker.on("dragend", () => {
        const pos = marker.getLatLng();
        onChangeRef.current?.(Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6)));
      });
      map.on("click", (ev: L.LeafletMouseEvent) => {
        const { lat: nextLat, lng: nextLng } = ev.latlng;
        marker.setLatLng([nextLat, nextLng]);
        onChangeRef.current?.(Number(nextLat.toFixed(6)), Number(nextLng.toFixed(6)));
      });
    }

    mapRef.current = map;
    markerRef.current = marker;

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync external coordinate changes (e.g. city preset buttons)
  useEffect(() => {
    if (!mapRef.current || !markerRef.current) return;
    const current = markerRef.current.getLatLng();
    if (Math.abs(current.lat - lat) > 0.00001 || Math.abs(current.lng - lng) > 0.00001) {
      markerRef.current.setLatLng([lat, lng]);
      mapRef.current.setView([lat, lng], mapRef.current.getZoom(), { animate: true });
    }
  }, [lat, lng]);

  return (
    <div
      ref={containerRef}
      className={`${heightClass} w-full overflow-hidden rounded-xl border border-line bg-canvas z-0`}
    />
  );
}
