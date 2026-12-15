"use client";

import {
  Banknote,
  MousePointerClick,
  Shield,
  TrendingUp,
  ArrowRight,
  Search,
  Ticket,
  ScanLine,
} from "lucide-react";
import { AnimatedStat } from "@/components/landing/animated-stat";
import { usePreferences } from "@/components/providers/preferences-provider";
import { ButtonLink } from "@/components/ui/button-link";
import { Card } from "@/components/ui/card";
import { SectionContainer } from "@/components/ui/section-container";

const statsByLocale = {
  id: [
    { target: 10000, suffix: "+", formatThousands: true, label: "Event terdaftar" },
    { target: 500, suffix: "RB+", label: "Tiket terjual" },
    { target: 1200, suffix: "+", formatThousands: true, label: "Organizer aktif" },
    { target: 4.9, decimals: 1, suffix: "/5", label: "Rating pengguna" },
  ],
  en: [
    { target: 10000, suffix: "+", formatThousands: true, label: "Listed events" },
    { target: 500, suffix: "K+", label: "Tickets sold" },
    { target: 1200, suffix: "+", formatThousands: true, label: "Active organizers" },
    { target: 4.9, decimals: 1, suffix: "/5", label: "User rating" },
  ],
};

const pillarsByLocale = {
  id: [
    {
      Icon: Shield,
      title: "Tiket resmi & anti-calo",
      desc: "Semua tiket diterbitkan oleh organizer yang telah melalui proses verifikasi ketat.",
    },
    {
      Icon: MousePointerClick,
      title: "Checkout < 60 detik",
      desc: "Pilih tiket, bayar, lalu e-tiket langsung tersedia di akun atau emailmu tanpa ribet.",
    },
    {
      Icon: Banknote,
      title: "Refund transparan",
      desc: "Kebijakan pembatalan dan pengembalian dana dijelaskan dengan jelas.",
    },
    {
      Icon: TrendingUp,
      title: "EO terkurasi",
      desc: "Hanya organizer terverifikasi dan terpercaya yang dapat menjual tiket di sini.",
    },
  ],
  en: [
    {
      Icon: Shield,
      title: "Official & anti-scalper",
      desc: "Every ticket is issued directly by organizers who passed strict verification.",
    },
    {
      Icon: MousePointerClick,
      title: "Checkout < 60 seconds",
      desc: "Pick your seats, pay securely, and receive your instant QR e-ticket right away.",
    },
    {
      Icon: Banknote,
      title: "Transparent refunds",
      desc: "Clear cancellation and full refund policy with admin review tracking.",
    },
    {
      Icon: TrendingUp,
      title: "Curated organizers",
      desc: "Only verified and trusted concert organizers can publish events here.",
    },
  ],
};

const stepsByLocale = {
  id: [
    {
      n: "01",
      title: "Cari event",
      desc: "Saring berdasarkan kategori musik, kota, atau tanggal.",
      Icon: Search,
    },
    {
      n: "02",
      title: "Pesan tiket",
      desc: "Pilih kategori tiket dan selesaikan pembayaran.",
      Icon: Ticket,
    },
    {
      n: "03",
      title: "Masuk venue",
      desc: "Tunjukkan kode QR dari e-tiket saat check-in di gate.",
      Icon: ScanLine,
    },
  ],
  en: [
    {
      n: "01",
      title: "Discover concerts",
      desc: "Filter by music genre, city, or concert date.",
      Icon: Search,
    },
    {
      n: "02",
      title: "Book tickets",
      desc: "Choose your ticket zone and complete secure payment.",
      Icon: Ticket,
    },
    {
      n: "03",
      title: "Enter the venue",
      desc: "Show your QR e-ticket for fast gate check-in.",
      Icon: ScanLine,
    },
  ],
};

export function LandingStats() {
  const { locale } = usePreferences();
  const stats = statsByLocale[locale];

  return (
    <section className="relative z-10 -mt-10 bg-transparent pb-4">
      <SectionContainer spacing="py-0">
        <Card className="grid grid-cols-2 gap-px overflow-hidden border-line bg-line shadow-lg shadow-navy-900/5 sm:grid-cols-4">
          {stats.map((stat) => (
            <div
              key={stat.label}
              className="flex flex-col items-center justify-center bg-white p-5 text-center transition-colors hover:bg-canvas dark:bg-navy-900 dark:hover:bg-navy-800 sm:p-6"
            >
              <span className="text-3xl font-black tracking-tight text-navy-900 dark:text-white sm:text-4xl">
                <AnimatedStat
                  target={stat.target}
                  suffix={stat.suffix}
                  decimals={stat.decimals}
                  formatThousands={stat.formatThousands}
                />
              </span>
              <span className="mt-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">
                {stat.label}
              </span>
            </div>
          ))}
        </Card>
      </SectionContainer>
    </section>
  );
}

export function LandingPillars() {
  const { locale } = usePreferences();
  const isEn = locale === "en";
  const pillars = pillarsByLocale[locale];

  return (
    <section id="keunggulan" className="scroll-mt-20 border-t border-line/60 bg-white py-12 dark:bg-navy-950 lg:py-16">
      <SectionContainer>
        <div className="mx-auto mb-10 max-w-2xl text-center">
          <h2 className="type-section text-navy-900 dark:text-white">
            {isEn ? (
              <>
                A calmer way to book{" "}
                <span className="text-gold-500">live tickets</span>
              </>
            ) : (
              <>
                Pengalaman beli tiket yang{" "}
                <span className="text-gold-500">lebih tenang</span>
              </>
            )}
          </h2>
          <p className="body-copy mt-2 text-muted">
            {isEn
              ? "From picking your concert to scanning in at the venue gate."
              : "Dari detik pertama memilih konser hingga masuk ke gate venue."}
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {pillars.map(({ Icon, title, desc }) => (
            <Card
              key={title}
              className="group relative overflow-hidden p-5 transition-all duration-300 hover:-translate-y-1 hover:border-gold-400/50 hover:shadow-lg"
            >
              <div className="absolute -right-4 -top-4 h-24 w-24 rounded-full bg-gold-400/10 opacity-0 blur-2xl transition-opacity group-hover:opacity-100" />

              <div className="relative">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-navy-900/5 transition-colors group-hover:bg-gold-100 dark:bg-white/10 dark:group-hover:bg-gold-400/20">
                  <Icon
                    className="h-5 w-5 text-navy-900 transition-colors group-hover:text-gold-600 dark:text-gold-300"
                    strokeWidth={2}
                    aria-hidden
                  />
                </span>
                <h3 className="type-subhead mt-4 text-navy-900 dark:text-white">{title}</h3>
                <p className="body-copy mt-1.5 text-[13px] leading-relaxed text-muted">
                  {desc}
                </p>
              </div>
            </Card>
          ))}
        </div>
      </SectionContainer>
    </section>
  );
}

export function LandingSteps() {
  const { locale } = usePreferences();
  const isEn = locale === "en";
  const steps = stepsByLocale[locale];

  return (
    <section
      id="cara-kerja"
      className="scroll-mt-20 overflow-hidden border-t border-line/60 bg-white py-12 dark:bg-navy-950 lg:py-16"
    >
      <SectionContainer>
        <div className="mx-auto mb-10 max-w-2xl text-center">
          <h2 className="type-section text-navy-900 dark:text-white">
            {isEn ? (
              <>
                Three steps to the <span className="text-gold-500">stage gate</span>
              </>
            ) : (
              <>
                Tiga langkah menuju <span className="text-gold-500">venue</span>
              </>
            )}
          </h2>
          <p className="body-copy mt-2 text-muted">
            {isEn
              ? "Streamlined booking with zero unnecessary steps."
              : "Proses ringkas tanpa langkah yang tidak perlu."}
          </p>
        </div>

        <div className="relative grid gap-8 md:grid-cols-3 md:gap-6">
          <div className="absolute left-[15%] right-[15%] top-8 hidden h-px border-t-2 border-dashed border-navy-900/10 dark:border-white/15 md:block" />

          {steps.map((step) => (
            <div
              key={step.n}
              className="relative flex flex-col items-center text-center"
            >
              <div className="relative mb-3 flex h-16 w-16 items-center justify-center">
                <span className="select-none absolute text-6xl font-black text-navy-900/5 dark:text-white/5">
                  {step.n}
                </span>
                <div className="relative z-10 flex h-12 w-12 items-center justify-center rounded-2xl border border-line bg-white shadow-sm dark:bg-navy-900">
                  <step.Icon className="h-5 w-5 text-navy-900 dark:text-gold-300" />
                </div>
              </div>

              <h3 className="type-subhead text-navy-900 dark:text-white">{step.title}</h3>
              <p className="body-copy mt-1.5 max-w-[250px] text-[13px] text-muted">
                {step.desc}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-10 flex justify-center">
          <ButtonLink
            href="/events"
            size="lg"
            className="shadow-md shadow-navy-900/10 dark:bg-gold-500 dark:text-navy-950 dark:hover:bg-gold-400"
          >
            {isEn ? "Start Exploring" : "Mulai Cari Event"}{" "}
            <ArrowRight className="ml-2 h-4 w-4" />
          </ButtonLink>
        </div>
      </SectionContainer>
    </section>
  );
}
