"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";

export interface MusicVibeItem {
  title: string;
  subtitle: string;
  href: string;
  badge?: string;
  image: string;
}

interface MusicCategoriesCarouselProps {
  items: MusicVibeItem[];
}

export function MusicCategoriesCarousel({
  items,
}: MusicCategoriesCarouselProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  const updateScrollState = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    const rafId = window.requestAnimationFrame(updateScrollState);
    const handleResize = () => updateScrollState();
    window.addEventListener("resize", handleResize);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", handleResize);
    };
  }, [updateScrollState]);

  const scrollByAmount = (direction: "left" | "right") => {
    const el = scrollRef.current;
    if (!el) return;
    const distance = Math.max(300, Math.round(el.clientWidth * 0.65));
    el.scrollBy({
      left: direction === "right" ? distance : -distance,
      behavior: "smooth",
    });
  };

  return (
    <div className="relative">
      {/* Left arrow button (appears once scrolled right) */}
      {canScrollLeft && (
        <button
          type="button"
          onClick={() => scrollByAmount("left")}
          aria-label="Geser kategori ke kiri"
          className="absolute -left-3 top-1/2 z-20 flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-line bg-white text-navy-900 shadow-md transition-colors hover:bg-navy-900 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-400"
        >
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        </button>
      )}

      {/* Horizontal track without native scrollbar */}
      <div
        ref={scrollRef}
        onScroll={updateScrollState}
        className="flex snap-x snap-mandatory gap-4 overflow-x-auto py-1 scroll-smooth [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {items.map(({ title, subtitle, href, badge, image }) => (
          <Link
            key={title}
            href={href}
            className="group relative flex min-h-[180px] w-[260px] shrink-0 snap-start flex-col justify-between overflow-hidden rounded-2xl border border-line bg-navy-950 p-5 text-white shadow-card transition-all duration-300 hover:-translate-y-1 hover:border-gold-400/80 hover:shadow-xl hover:shadow-navy-900/20 sm:w-[290px]"
          >
            {/* Background photo with subtle zoom on hover */}
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-cover bg-center transition-transform duration-500 group-hover:scale-105"
              style={{ backgroundImage: image }}
            />
            {/* Navy editorial gradient overlay */}
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-navy-950/92 via-navy-900/55 to-navy-900/15 transition-opacity duration-300 group-hover:via-navy-900/45"
            />

            {/* Top row: Optional pill badge */}
            <div className="relative z-10 flex justify-end">
              {badge && (
                <span className="rounded-full bg-gold-400/20 px-2.5 py-0.5 text-[11px] font-semibold text-gold-300 ring-1 ring-gold-400/40 backdrop-blur-md">
                  {badge}
                </span>
              )}
            </div>

            {/* Bottom row: Clean typography */}
            <div className="relative z-10 mt-auto pt-10">
              <h3 className="font-display text-lg font-bold tracking-tight text-white transition-colors group-hover:text-gold-300">
                {title}
              </h3>
              <p className="mt-1 text-xs text-white/80">{subtitle}</p>
            </div>
          </Link>
        ))}
      </div>

      {/* Right arrow button */}
      {canScrollRight && (
        <button
          type="button"
          onClick={() => scrollByAmount("right")}
          aria-label="Geser kategori ke kanan"
          className="absolute -right-3 top-1/2 z-20 flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-line bg-white text-navy-900 shadow-md transition-colors hover:bg-navy-900 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-400"
        >
          <ChevronRight className="h-5 w-5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
