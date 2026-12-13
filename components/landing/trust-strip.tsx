import {
  BadgeCheck,
  CheckCircle2,
  QrCode,
  RotateCcw,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { Marquee } from "@/components/ui/marquee";

const signals = [
  { icon: BadgeCheck, label: "100% Tiket Resmi Organizer Terverifikasi" },
  { icon: ShieldCheck, label: "Pembayaran Aman & Terlindungi" },
  { icon: Wallet, label: "Harga Transparan Tanpa Biaya Tersembunyi" },
  { icon: QrCode, label: "E-Ticket & QR Code Langsung Terbit" },
  { icon: RotateCcw, label: "Kebijakan Refund Jelas & Transparan" },
  { icon: CheckCircle2, label: "Checkout Cepat — Bisa Tanpa Akun" },
];

export function LandingTrustStrip() {
  return (
    <div className="relative flex w-full overflow-hidden border-b border-line/70 bg-white py-2.5">
      <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-white to-transparent sm:w-28" />
      <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-white to-transparent sm:w-28" />

      <Marquee pauseOnHover className="py-0 [--duration:30s] [--gap:0.875rem]">
        {signals.map(({ icon: Icon, label }) => (
          <span
            key={label}
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-line bg-white px-3.5 py-1.5 text-xs font-medium text-navy-800 shadow-2xs transition hover:border-gold-400/80"
          >
            <Icon className="size-3.5 shrink-0 text-gold-600" aria-hidden />
            {label}
          </span>
        ))}
      </Marquee>
    </div>
  );
}
