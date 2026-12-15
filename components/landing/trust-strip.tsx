"use client";

import {
  BadgeCheck,
  CheckCircle2,
  QrCode,
  RotateCcw,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { usePreferences } from "@/components/providers/preferences-provider";
import { Marquee } from "@/components/ui/marquee";

const signalsByLocale = {
  id: [
    { icon: BadgeCheck, label: "100% Tiket Resmi Organizer Terverifikasi" },
    { icon: ShieldCheck, label: "Pembayaran Aman & Terlindungi" },
    { icon: Wallet, label: "Harga Transparan Tanpa Biaya Tersembunyi" },
    { icon: QrCode, label: "E-Ticket & QR Code Langsung Terbit" },
    { icon: RotateCcw, label: "Kebijakan Refund Jelas & Transparan" },
    { icon: CheckCircle2, label: "Checkout Cepat — Bisa Tanpa Akun" },
  ],
  en: [
    { icon: BadgeCheck, label: "100% Official Verified Organizer Tickets" },
    { icon: ShieldCheck, label: "Secure & Protected Payments" },
    { icon: Wallet, label: "Transparent Pricing, No Hidden Fees" },
    { icon: QrCode, label: "Instant E-Ticket & QR Code Delivery" },
    { icon: RotateCcw, label: "Clear & Transparent Refund Policy" },
    { icon: CheckCircle2, label: "Fast Checkout — Guest Checkout Supported" },
  ],
} as const;

export function LandingTrustStrip() {
  const { locale } = usePreferences();
  const signals = signalsByLocale[locale];

  return (
    <div className="relative flex w-full overflow-hidden border-b border-line/70 bg-white py-2.5 dark:bg-navy-950">
      <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-white to-transparent dark:from-navy-950 sm:w-28" />
      <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-white to-transparent dark:from-navy-950 sm:w-28" />

      <Marquee pauseOnHover className="py-0 [--duration:30s] [--gap:0.875rem]">
        {signals.map(({ icon: Icon, label }) => (
          <span
            key={label}
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-line bg-white px-3.5 py-1.5 text-xs font-medium text-navy-800 shadow-2xs transition hover:border-gold-400/80 dark:border-white/10 dark:bg-navy-900 dark:text-slate-200"
          >
            <Icon className="size-3.5 shrink-0 text-gold-600 dark:text-gold-400" aria-hidden />
            {label}
          </span>
        ))}
      </Marquee>
    </div>
  );
}
