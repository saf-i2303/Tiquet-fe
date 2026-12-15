"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { ArrowRight, Search, Sparkles } from "lucide-react";
import { usePreferences } from "@/components/providers/preferences-provider";
import { ButtonLink } from "@/components/ui/button-link";
import { Marquee } from "@/components/ui/marquee";
import { categoryMeta } from "@/lib/constants";

const QUICK_CATEGORIES = Object.keys(categoryMeta).slice(0, 4) as Array<
  keyof typeof categoryMeta
>;

const HERO_GALLERY_ROW_1 = [
  {
    title: "Live Vocal Stage",
    image:
      "url('https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?auto=format&fit=crop&w=900&q=80'), url('/images/events/neon-nights.jpg')",
  },
  {
    title: "Neon Nights Concert",
    image: "url('/images/events/neon-nights.jpg')",
  },
  {
    title: "Spotlight Singer",
    image:
      "url('https://images.unsplash.com/photo-1501386761578-eac5c94b800a?auto=format&fit=crop&w=900&q=80'), url('/images/events/soundscape-festival.jpg')",
  },
  {
    title: "Soundscape Festival",
    image: "url('/images/events/soundscape-festival.jpg')",
  },
];

const HERO_GALLERY_ROW_2 = [
  {
    title: "Jazz Under The Stars",
    image: "url('/images/events/jazz-under-stars.jpg')",
  },
  {
    title: "Main Stage Performance",
    image:
      "url('https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3?auto=format&fit=crop&w=900&q=80'), url('/images/events/jazz-under-stars.jpg')",
  },
  {
    title: "Live Band Crowd",
    image:
      "url('https://images.unsplash.com/photo-1459749411175-04bf5292ceea?auto=format&fit=crop&w=900&q=80'), url('/images/events/neon-nights.jpg')",
  },
  {
    title: "Summit & Showcase",
    image: "url('/images/events/startup-summit.jpg')",
  },
];

function InteractiveLetters({
  text,
  accentOnHover = false,
  className = "",
}: {
  text: string;
  accentOnHover?: boolean;
  className?: string;
}) {
  return (
    <span className={`inline-flex flex-wrap justify-center ${className}`}>
      {text.split("").map((char, idx) =>
        char === " " ? (
          <span key={`space-${idx}`} className="w-[0.28em]" aria-hidden="true" />
        ) : (
          <motion.span
            key={`${char}-${idx}`}
            whileHover={{
              y: -8,
              scale: 1.08,
              transition: { type: "spring", stiffness: 420, damping: 18 },
            }}
            className={`inline-block cursor-default transition-colors duration-200 ${
              accentOnHover
                ? "text-white hover:text-gold-300 hover:drop-shadow-[0_0_26px_rgba(251,191,36,0.65)]"
                : "text-white hover:text-white hover:drop-shadow-[0_0_28px_rgba(255,255,255,0.7)]"
            }`}
          >
            {char}
          </motion.span>
        ),
      )}
    </span>
  );
}

export function LandingHero() {
  const router = useRouter();
  const { locale } = usePreferences();
  const [query, setQuery] = useState("");
  const isEn = locale === "en";

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = query.trim();
    router.push(trimmed ? `/events?q=${encodeURIComponent(trimmed)}` : "/events");
  }

  return (
    <section className="relative overflow-hidden bg-navy-950 text-white">
      {/* 1. Background Concert & Artist Photo Marquee (2 opposite rows) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex flex-col justify-center gap-4 overflow-hidden opacity-60"
      >
        <div className="-rotate-2 scale-105 space-y-4">
          <Marquee className="py-0 [--duration:42s] [--gap:1rem]">
            {HERO_GALLERY_ROW_1.map((item) => (
              <div
                key={item.title}
                className="h-44 w-64 shrink-0 rounded-2xl border border-white/10 bg-cover bg-center shadow-lg sm:h-52 sm:w-80"
                style={{ backgroundImage: item.image }}
              />
            ))}
          </Marquee>

          <Marquee reverse className="py-0 [--duration:46s] [--gap:1rem]">
            {HERO_GALLERY_ROW_2.map((item) => (
              <div
                key={item.title}
                className="h-44 w-64 shrink-0 rounded-2xl border border-white/10 bg-cover bg-center shadow-lg sm:h-52 sm:w-80"
                style={{ backgroundImage: item.image }}
              />
            ))}
          </Marquee>
        </div>
      </div>

      {/* 2. Cinematic Navy Vignette + Stage Light Glows for Crisp White Text Contrast */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-navy-950/80 via-navy-950/65 to-navy-950/92"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_15%,rgba(2,6,23,0.75)_100%)]"
      />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-28 left-1/4 h-[340px] w-[340px] -translate-x-1/2 rounded-full bg-blue-500/20 blur-[110px]" />
        <div className="absolute -bottom-24 right-1/4 h-[300px] w-[360px] translate-x-1/2 rounded-full bg-gold-500/20 blur-[100px]" />
      </div>

      {/* 3. Foreground Content */}
      <div className="page-container relative z-10 flex flex-col items-center pt-14 pb-24 text-center lg:pt-20 lg:pb-32">
        {/* Eyebrow Pill */}
        <motion.span
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3.5 py-1 text-xs font-semibold text-white backdrop-blur-md"
        >
          <Sparkles className="h-3.5 w-3.5 text-gold-300" aria-hidden />
          Platform Tiket Resmi #1 di Indonesia
        </motion.span>

        {/* Interactive Alive White Typography */}
        <motion.h1
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.05 }}
          className="mt-6 flex flex-col items-center justify-center font-display leading-[0.9] tracking-[-0.04em] text-white"
        >
          <InteractiveLetters
            text="TIQUET"
            className="text-[clamp(3.75rem,13vw,8.75rem)] font-black uppercase drop-shadow-[0_10px_30px_rgba(2,6,23,0.6)]"
          />
          <InteractiveLetters
            text="LIVE STAGE"
            accentOnHover
            className="mt-1 text-[clamp(2.5rem,9.5vw,6.25rem)] font-black uppercase drop-shadow-[0_10px_30px_rgba(2,6,23,0.6)]"
          />
        </motion.h1>

        {/* Subtitle */}
        <motion.p
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.14 }}
          className="body-copy-lg mt-6 max-w-xl text-white/85 drop-shadow-xs"
        >
          {isEn
            ? "Concerts, music festivals, jazz sessions, and live gigs in one platform. Fast checkout, instant official e-tickets."
            : "Konser, festival musik, jazz, hingga live gigs dalam satu platform. Checkout cepat, e-ticket resmi langsung terbit."}
        </motion.p>

        {/* Interactive Search Bar */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.2 }}
          className="mt-8 w-full max-w-xl"
        >
          <form
            onSubmit={handleSearch}
            className="flex items-center gap-2 rounded-full border border-white/25 bg-white/95 p-1.5 pl-4 shadow-2xl shadow-navy-950/50 backdrop-blur-md transition duration-200 hover:scale-[1.01] focus-within:border-gold-400 focus-within:ring-4 focus-within:ring-gold-400/20 dark:bg-navy-900/95"
          >
            <Search className="h-4 w-4 shrink-0 text-muted" aria-hidden />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                isEn
                  ? "Search concerts, festivals, artists, or cities..."
                  : "Cari konser, festival, artis, atau kota..."
              }
              aria-label={isEn ? "Search events" : "Cari event"}
              className="w-full bg-transparent text-sm text-navy-900 outline-none placeholder:text-muted dark:text-white"
            />
            <button
              type="submit"
              className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-navy-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-gold-500 hover:text-navy-950 dark:bg-gold-500 dark:text-navy-950 dark:hover:bg-gold-400"
            >
              {isEn ? "Explore" : "Jelajahi"} <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          {/* Quick Category Chips */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <span className="mr-1 text-xs font-medium text-white/65">
              {isEn ? "Popular:" : "Populer:"}
            </span>
            {QUICK_CATEGORIES.map((cat) => (
              <Link
                key={cat}
                href={`/events?category=${cat}`}
                className="rounded-full border border-white/20 bg-white/10 px-3.5 py-1 text-xs font-medium text-white backdrop-blur-md transition duration-200 hover:-translate-y-0.5 hover:border-gold-300 hover:bg-white hover:text-navy-900"
              >
                {categoryMeta[cat].label}
              </Link>
            ))}
          </div>
        </motion.div>

        {/* Secondary CTA for EO */}
        <div className="mt-7 flex flex-wrap items-center justify-center gap-2 text-sm text-white/75">
          <span>{isEn ? "Hosting an event?" : "Punya event?"}</span>
          <ButtonLink
            href="/register"
            variant="ghost"
            size="sm"
            className="h-auto p-0 font-semibold text-gold-300 hover:bg-transparent hover:text-gold-400"
          >
            {isEn ? "Sell your tickets here" : "Jual tiket eventmu di sini"}{" "}
            <ArrowRight className="ml-1 h-3.5 w-3.5" />
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}
