import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { SectionHeading } from "@/components/ui/section-heading";
import type { CategoryEventGroup } from "@/services/eventServices";
import type { EventCategory } from "@/types/event";

const CATEGORY_IMAGES: Record<EventCategory, string> = {
  konser:
    "url('https://images.unsplash.com/photo-1501386761578-eac5c94b800a?auto=format&fit=crop&w=900&q=80'), url('/images/events/neon-nights.jpg')",
  festival: "url('/images/events/soundscape-festival.jpg')",
  "jazz-akustik": "url('/images/events/jazz-under-stars.jpg')",
  "indie-rock":
    "url('https://images.unsplash.com/photo-1459749411175-04bf5292ceea?auto=format&fit=crop&w=900&q=80'), url('/images/events/neon-nights.jpg')",
  "edm-dj": "url('/images/events/neon-nights.jpg')",
  showcase:
    "url('https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3?auto=format&fit=crop&w=900&q=80'), url('/images/events/soundscape-festival.jpg')",
};

/**
 * Modern photo-first category strip below the catalogue.
 * Names smoothly reveal on hover on desktop (and remain readable on touch devices).
 */
export function CategoryEventGroups({ groups }: { groups: CategoryEventGroup[] }) {
  if (groups.length === 0) return null;

  return (
    <section className="mt-12 border-t border-line pt-8" aria-label="Kategori event">
      <SectionHeading
        title="Jelajahi berdasarkan kategori"
        description="Arahkan kursor ke foto kategori dan klik untuk menyaring konser."
        className="mb-5"
      />
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        {groups.map((group) => {
          const bgImage = CATEGORY_IMAGES[group.category] ?? CATEGORY_IMAGES.konser;
          return (
            <Link
              key={group.category}
              href={`/events?category=${group.category}`}
              className="group relative flex aspect-[4/5] flex-col justify-between overflow-hidden rounded-2xl border border-line bg-navy-950 p-4 text-white shadow-md transition-all duration-300 hover:-translate-y-1 hover:border-gold-400/80 hover:shadow-xl"
            >
              {/* Full-bleed concert photo */}
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-cover bg-center transition-transform duration-500 group-hover:scale-110"
                style={{ backgroundImage: bgImage }}
              />
              {/* Subtle base vignette that deepens cleanly on hover */}
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-navy-950/85 via-navy-950/20 to-navy-950/15 transition-all duration-300 sm:from-navy-950/45 sm:via-transparent sm:to-transparent sm:group-hover:from-navy-950/92 sm:group-hover:via-navy-950/55"
              />

              {/* Top pill: Event count */}
              <div className="relative z-10 flex items-center justify-between gap-2">
                <span className="rounded-full bg-navy-950/65 px-2.5 py-0.5 text-[11px] font-bold text-white/95 ring-1 ring-white/20 backdrop-blur-md">
                  {group.total} event
                </span>
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-gold-500 text-navy-950 opacity-0 shadow-md transition-all duration-300 group-hover:opacity-100">
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </span>
              </div>

              {/* Bottom hover-reveal category title */}
              <div className="relative z-10 mt-auto transition-all duration-300 sm:translate-y-2 sm:opacity-0 sm:group-hover:translate-y-0 sm:group-hover:opacity-100">
                <span className="block font-display text-base font-extrabold leading-tight text-white group-hover:text-gold-300">
                  {group.label}
                </span>
                <span className="mt-1 inline-block text-[11px] font-semibold text-white/80">
                  Lihat konser →
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
