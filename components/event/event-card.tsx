import Link from "next/link";
import { ArrowRight, Building2, CalendarDays, MapPin, Sparkles, Star } from "lucide-react";
import { EventCover } from "@/components/event/event-cover";
import { Badge } from "@/components/ui/badge";
import { Price } from "@/components/ui/price";
import { categoryMeta } from "@/lib/constants";
import { cn, formatDate, percent } from "@/lib/utils";
import type { EventWithStats } from "@/types/event";

export function EventCard({
  event,
  tilt,
  className,
}: {
  event: EventWithStats;
  tilt?: string;
  className?: string;
}) {
  const meta = categoryMeta[event.category] ?? categoryMeta.konser;
  const soldRatio = percent(event.totalSold, event.totalQuota);
  const remaining = Math.max(0, event.totalQuota - event.totalSold);
  const promo = event.promoLabel ?? (soldRatio >= 85 ? "HAMPIR HABIS" : null);
  const hasReviews = (event.reviewCount ?? 0) > 0;

  const dateLabel = event.endDate
    ? `${formatDate(event.date, { day: "numeric", month: "short" })} – ${formatDate(event.endDate, {
        day: "numeric",
        month: "short",
        year: "numeric",
      })}`
    : formatDate(event.date, { weekday: "short", day: "numeric", month: "short", year: "numeric" });

  const locationLabel = [event.venue, event.city].filter(Boolean).join(", ");

  return (
    <article
      className={cn(
        "group relative flex h-[410px] flex-col justify-between overflow-hidden rounded-2xl border border-line bg-navy-950 text-white shadow-card transition-all duration-300 hover:-translate-y-1 hover:border-gold-400/70 hover:shadow-2xl hover:shadow-navy-900/25",
        tilt,
        className,
      )}
    >
      {/* Full-bleed background image */}
      <div className="absolute inset-0 overflow-hidden">
        <EventCover
          event={event}
          className="h-full w-full transition-transform duration-500 ease-out group-hover:scale-105"
        />
        {/* Resting gradient for crisp legibility */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-navy-950/95 via-navy-950/35 to-navy-950/20 transition-opacity duration-300 group-hover:opacity-0"
        />
        {/* Deeper editorial gradient on hover */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-navy-950 via-navy-950/85 to-navy-950/30 opacity-0 backdrop-blur-[1px] transition-opacity duration-300 group-hover:opacity-100 group-focus-within:opacity-100"
        />
      </div>

      {/* Stretched link to event detail */}
      <Link
        href={`/events/${event.id}`}
        aria-label={`Lihat detail ${event.title}`}
        className="absolute inset-0 z-10 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-400"
      />

      {/* Top pills: category, promo & rating */}
      <div className="pointer-events-none relative z-20 flex items-start justify-between gap-2 p-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge tone="navy" className="border-white/20 bg-navy-950/55 text-white backdrop-blur-md">
            {meta.label}
          </Badge>
          {promo && (
            <span className="inline-flex items-center gap-1 rounded-full bg-gold-500 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-navy-950 shadow-sm">
              <Sparkles aria-hidden="true" className="h-3 w-3 shrink-0" />
              <span className="truncate">{promo}</span>
            </span>
          )}
        </div>

        {hasReviews ? (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-white/20 bg-navy-950/55 px-2.5 py-0.5 text-xs font-semibold text-white backdrop-blur-md">
            <Star aria-hidden="true" className="h-3.5 w-3.5 fill-gold-400 text-gold-400" />
            {event.rating.toFixed(1)}
            <span className="text-[11px] font-normal text-white/75">({event.reviewCount})</span>
          </span>
        ) : (
          <span className="inline-flex shrink-0 items-center rounded-full border border-white/20 bg-navy-950/55 px-2.5 py-0.5 text-[11px] font-medium text-white/85 backdrop-blur-md">
            Baru
          </span>
        )}
      </div>

      {/* Bottom content: always visible summary + smooth hover-reveal details */}
      <div className="pointer-events-none relative z-20 mt-auto p-5">
        {/* Resting quick meta */}
        <p className="text-xs font-medium text-gold-300/95">
          {dateLabel}
          {event.city ? ` · ${event.city}` : ""}
        </p>

        <h3 className="mt-1.5 font-display text-xl font-bold leading-snug tracking-tight text-white line-clamp-2 transition-colors group-hover:text-gold-300">
          {event.title}
        </h3>

        {/* Hover-revealed details drawer */}
        <div className="grid grid-rows-[0fr] opacity-0 transition-all duration-300 ease-out group-hover:mt-3 group-hover:grid-rows-[1fr] group-hover:opacity-100 group-focus-within:mt-3 group-focus-within:grid-rows-[1fr] group-focus-within:opacity-100">
          <div className="overflow-hidden">
            <div className="space-y-2 border-t border-white/15 pt-3 text-xs text-white/80">
              <p className="flex items-center gap-1.5">
                <Building2 aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-gold-400" />
                <span className="truncate">oleh {event.organizerName}</span>
              </p>

              <p className="flex items-center gap-1.5">
                <CalendarDays aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-gold-400" />
                <span className="truncate">{dateLabel}</span>
              </p>

              {locationLabel && (
                <p className="flex items-center gap-1.5">
                  <MapPin aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-gold-400" />
                  <span className="truncate">{locationLabel}</span>
                </p>
              )}

              {/* Compact stock bar */}
              <div className="pt-1">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                  <div
                    className="h-full rounded-full bg-gold-400 transition-all duration-500"
                    style={{ width: `${Math.min(100, soldRatio)}%` }}
                  />
                </div>
                <p className="mt-1.5 text-[11px] text-white/75">
                  <span className="font-semibold text-white">
                    {remaining.toLocaleString("id-ID")}
                  </span>{" "}
                  tiket tersisa · {soldRatio}% terjual
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom price + CTA row */}
        <div className="mt-4 flex items-end justify-between gap-3 border-t border-white/15 pt-3.5">
          <div className="min-w-0">
            <div className="text-[11px] uppercase tracking-wider text-white/65">Mulai dari</div>
            <Price value={event.minPrice} short className="text-base font-bold text-gold-300" />
          </div>

          <Link
            href={`/events/${event.id}/tickets`}
            className="pointer-events-auto inline-flex shrink-0 items-center gap-1.5 rounded-full bg-gold-500 px-4 py-2 text-xs font-bold text-navy-950 shadow-md transition-all duration-200 hover:bg-gold-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-300"
          >
            Pesan Tiket
            <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </article>
  );
}
