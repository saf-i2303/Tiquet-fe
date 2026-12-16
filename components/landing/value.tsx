"use client";

import {
  Box,
  CheckCircle2,
  CreditCard,
  ShieldCheck,
  Sparkles,
  Tag,
} from "lucide-react";
import { AnimatedStat } from "@/components/landing/animated-stat";
import { usePreferences } from "@/components/providers/preferences-provider";
import { Badge } from "@/components/ui/badge";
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
      Icon: ShieldCheck,
      badge: "100% Resmi & Anti-Calo",
      title: "E-Ticket QR Terverifikasi",
      desc: "Setiap tiket diterbitkan langsung oleh EO yang lolos verifikasi legalitas & dipindai resmi di gate venue.",
      accent: "from-emerald-500/15 to-emerald-500/0",
      iconClass: "bg-emerald-500/10 text-emerald-600 dark:bg-emerald-400/15 dark:text-emerald-300",
    },
    {
      Icon: Box,
      badge: "POV 3D Interaktif",
      title: "Cek View Panggung Sebelum Beli",
      desc: "Lihat simulasi pandangan langsung dari kursi tribun, balkon, atau zona standing 3D agar tidak salah pilih seat.",
      accent: "from-gold-500/20 to-gold-500/0",
      iconClass: "bg-gold-500/15 text-gold-700 dark:bg-gold-400/20 dark:text-gold-300",
    },
    {
      Icon: CreditCard,
      badge: "Checkout < 60 Detik",
      title: "Pembayaran Aman via Midtrans",
      desc: "Bayar cepat pakai QRIS, Virtual Account, e-Wallet, atau kartu. E-ticket langsung aktif begitu lunas.",
      accent: "from-sky-500/15 to-sky-500/0",
      iconClass: "bg-sky-500/10 text-sky-600 dark:bg-sky-400/15 dark:text-sky-300",
    },
    {
      Icon: Tag,
      badge: "Harga Jujur & Hemat",
      title: "Transparan + Promo Member",
      desc: "Rincian harga tiket, pajak, dan biaya layanan tampil jelas di awal, ditambah kode voucher hemat khusus akun terdaftar.",
      accent: "from-violet-500/15 to-violet-500/0",
      iconClass: "bg-violet-500/10 text-violet-600 dark:bg-violet-400/15 dark:text-violet-300",
    },
  ],
  en: [
    {
      Icon: ShieldCheck,
      badge: "100% Official",
      title: "Verified QR E-Tickets",
      desc: "Every ticket is issued directly by KYC-verified organizers and validated live at the venue gate.",
      accent: "from-emerald-500/15 to-emerald-500/0",
      iconClass: "bg-emerald-500/10 text-emerald-600 dark:bg-emerald-400/15 dark:text-emerald-300",
    },
    {
      Icon: Box,
      badge: "Interactive 3D POV",
      title: "Preview Stage View Before Buying",
      desc: "Inspect the 3D line-of-sight from your exact seat or standing zone before locking in your tickets.",
      accent: "from-gold-500/20 to-gold-500/0",
      iconClass: "bg-gold-500/15 text-gold-700 dark:bg-gold-400/20 dark:text-gold-300",
    },
    {
      Icon: CreditCard,
      badge: "< 60s Checkout",
      title: "Protected Midtrans Payments",
      desc: "Pay effortlessly with QRIS, Virtual Account, e-Wallets, or cards. Instant QR e-ticket delivery.",
      accent: "from-sky-500/15 to-sky-500/0",
      iconClass: "bg-sky-500/10 text-sky-600 dark:bg-sky-400/15 dark:text-sky-300",
    },
    {
      Icon: Tag,
      badge: "Member Perks",
      title: "Transparent Pricing & Promos",
      desc: "No hidden fees—full breakdown upfront plus exclusive member voucher codes for lower ticket prices.",
      accent: "from-violet-500/15 to-violet-500/0",
      iconClass: "bg-violet-500/10 text-violet-600 dark:bg-violet-400/15 dark:text-violet-300",
    },
  ],
};

const trustHighlightsByLocale = {
  id: [
    "QR Terenkripsi Anti-Duplikasi",
    "Payment Gateway Midtrans",
    "EO Terverifikasi Legalitas",
    "Refund Penuh Sebelum Check-in",
  ],
  en: [
    "Encrypted Anti-Duplicate QR",
    "Midtrans Payment Gateway",
    "KYC-Verified Organizers",
    "Full Refund Before Check-in",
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
  const trustHighlights = trustHighlightsByLocale[locale];

  return (
    <section
      id="keunggulan"
      className="scroll-mt-20 border-t border-line/60 bg-canvas/50 py-14 dark:bg-navy-950 lg:py-20"
    >
      <SectionContainer spacing="py-0">
        <div className="mx-auto mb-12 max-w-2xl text-center">
          <Badge tone="gold" className="mb-3 inline-flex items-center gap-1.5 shadow-sm">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            {isEn ? "Why Concertgoers Trust TIQUET" : "Kenapa Penonton Memilih TIQUET"}
          </Badge>
          <h2 className="type-section text-navy-900 dark:text-white">
            {isEn ? (
              <>
                Built for safe, effortless{" "}
                <span className="text-gold-500">live experiences</span>
              </>
            ) : (
              <>
                Beli tiket konser lebih{" "}
                <span className="text-gold-500">aman, jelas, dan tenang</span>
              </>
            )}
          </h2>
          <p className="body-copy mt-3 text-muted">
            {isEn
              ? "From previewing your 3D stage view to scanning in at the venue gate—everything is designed to earn your trust."
              : "Dari mengecek view panggung 3D hingga scan masuk di gate venue—dirancang untuk pengalaman nonton tanpa rasa khawatir."}
          </p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {pillars.map(({ Icon, badge, title, desc, accent, iconClass }) => (
            <Card
              key={title}
              className="group relative flex flex-col overflow-hidden border-line bg-white p-6 shadow-sm transition-all duration-300 hover:-translate-y-1.5 hover:border-gold-400/70 hover:shadow-xl hover:shadow-navy-900/10 dark:bg-navy-900/90"
            >
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b ${accent} opacity-80 transition-opacity group-hover:opacity-100`}
              />

              <div className="relative flex items-center justify-between gap-2">
                <span
                  className={`inline-flex h-12 w-12 items-center justify-center rounded-2xl shadow-sm transition-transform duration-300 group-hover:scale-105 ${iconClass}`}
                >
                  <Icon className="h-6 w-6" strokeWidth={2} aria-hidden="true" />
                </span>
                <span className="rounded-full border border-line bg-surface/90 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-navy-800 dark:text-slate-200">
                  {badge}
                </span>
              </div>

              <h3 className="relative mt-5 text-base font-bold leading-snug text-navy-900 dark:text-white">
                {title}
              </h3>
              <p className="relative mt-2 text-xs leading-relaxed text-muted sm:text-[13px]">
                {desc}
              </p>

              <div className="relative mt-auto pt-5">
                <div className="h-1 w-10 rounded-full bg-gold-500/40 transition-all duration-300 group-hover:w-full group-hover:bg-gold-500" />
              </div>
            </Card>
          ))}
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2.5 rounded-2xl border border-line bg-white px-5 py-3.5 text-xs font-medium text-navy-800 shadow-sm dark:bg-navy-900 dark:text-slate-200">
          {trustHighlights.map((item) => (
            <span key={item} className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" aria-hidden="true" />
              {item}
            </span>
          ))}
        </div>
      </SectionContainer>
    </section>
  );
}
