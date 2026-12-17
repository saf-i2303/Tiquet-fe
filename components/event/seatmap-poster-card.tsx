"use client";

import { useEffect, useState } from "react";
import { Map, Maximize2, X } from "lucide-react";

export function SeatmapPosterCard({
  seatmapUrl,
  eventTitle,
}: {
  seatmapUrl: string;
  eventTitle: string;
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <div className="mt-4 overflow-hidden rounded-2xl border border-line bg-canvas/70 p-3.5">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-navy-900">
            <Map className="h-3.5 w-3.5 text-gold-600" aria-hidden="true" />
            Poster Seatmap / Denah Konser
          </div>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2.5 py-1 text-[11px] font-semibold text-navy-900 shadow-2xs transition hover:border-gold-500"
          >
            <Maximize2 className="h-3 w-3" aria-hidden="true" />
            Perbesar Denah
          </button>
        </div>

        <button
          type="button"
          onClick={() => setOpen(true)}
          className="group relative block w-full overflow-hidden rounded-xl border border-line bg-surface text-left"
          aria-label={`Perbesar poster seatmap ${eventTitle}`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- served via API proxy path */}
          <img
            src={seatmapUrl}
            alt={`Poster seatmap ${eventTitle}`}
            className="max-h-80 w-full object-contain transition-transform duration-300 group-hover:scale-[1.01]"
          />
        </button>
      </div>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Poster seatmap ${eventTitle}`}
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/85 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-surface shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <div className="text-sm font-bold text-navy-900">
                Poster Seatmap — {eventTitle}
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Tutup denah"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-line bg-canvas text-navy-900 transition hover:bg-surface"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-auto bg-canvas p-4">
              {/* eslint-disable-next-line @next/next/no-img-element -- served via API proxy path */}
              <img
                src={seatmapUrl}
                alt={`Poster seatmap ${eventTitle}`}
                className="mx-auto max-h-[78vh] w-auto rounded-lg object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
