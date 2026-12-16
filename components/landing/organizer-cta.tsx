// STATIC MARKETING CONTENT — bukan data API
"use client";

import { ArrowRight, CheckCircle2 } from "lucide-react";
import { usePreferences } from "@/components/providers/preferences-provider";
import { ButtonLink } from "@/components/ui/button-link";
import { SectionContainer } from "@/components/ui/section-container";

const benefits = [
  "Dashboard penjualan & laporan real-time",
  "Atur venue 3D, kuota, dan harga per zona",
  "Pencairan dana transparan tanpa potongan tambahan",
  "Buat akun Gate Staff untuk scan QR di venue",
];

function OrganizerVectorIllustration() {
  return (
    <div className="relative mx-auto w-full max-w-[520px]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-4 -z-10 rounded-[2.5rem] bg-gradient-to-br from-gold-400/20 via-navy-900/5 to-sky-500/15 blur-2xl dark:from-gold-500/20 dark:via-navy-800/30 dark:to-sky-500/15"
      />

      <svg
        viewBox="0 0 540 420"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="h-auto w-full drop-shadow-2xl"
        role="img"
        aria-label="Ilustrasi Event Organizer mengelola konser, tiket QR, dan penjualan"
      >
        <defs>
          <linearGradient id="eoBg" x1="0" y1="0" x2="540" y2="420" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#0D192B" />
            <stop offset="100%" stopColor="#162945" />
          </linearGradient>
          <linearGradient id="eoGold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#F5C451" />
            <stop offset="100%" stopColor="#D49B27" />
          </linearGradient>
          <linearGradient id="eoSpot" x1="270" y1="24" x2="270" y2="210" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F5C451" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#F5C451" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="eoBar" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#F5C451" />
            <stop offset="100%" stopColor="#B88318" />
          </linearGradient>
        </defs>

        {/* Main Canvas Card */}
        <rect x="20" y="18" width="500" height="384" rx="28" fill="url(#eoBg)" stroke="#FFFFFF" strokeOpacity="0.12" strokeWidth="1.5" />

        {/* Stage Spotlight Beams */}
        <polygon points="150,18 65,205 225,205" fill="url(#eoSpot)" />
        <polygon points="390,18 315,205 475,205" fill="url(#eoSpot)" />

        {/* Decorative Grid Dots */}
        <g opacity="0.14" fill="#FFFFFF">
          <circle cx="52" cy="52" r="2" />
          <circle cx="70" cy="52" r="2" />
          <circle cx="88" cy="52" r="2" />
          <circle cx="52" cy="70" r="2" />
          <circle cx="70" cy="70" r="2" />
          <circle cx="88" cy="70" r="2" />
        </g>

        {/* Top Verified EO Pill */}
        <rect x="332" y="42" width="160" height="34" rx="17" fill="#10B981" fillOpacity="0.16" stroke="#34D399" strokeOpacity="0.5" />
        <circle cx="352" cy="59" r="7" fill="#34D399" />
        <path d="M349 59L351.2 61.2L355.5 56.8" stroke="#0D192B" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        <text x="367" y="63" fill="#A7F3D0" fontSize="11" fontWeight="700" fontFamily="system-ui, sans-serif">
          EO Terverifikasi
        </text>

        {/* Central Analytics Board */}
        <rect x="48" y="96" width="290" height="214" rx="20" fill="#FFFFFF" fillOpacity="0.06" stroke="#FFFFFF" strokeOpacity="0.12" />
        <text x="70" y="126" fill="#94A3B8" fontSize="11" fontWeight="600" fontFamily="system-ui, sans-serif">
          PENJUALAN TIKET REAL-TIME
        </text>
        <text x="70" y="156" fill="#FFFFFF" fontSize="24" fontWeight="800" fontFamily="system-ui, sans-serif">
          Rp 148.500.000
        </text>
        <rect x="256" y="137" width="60" height="22" rx="11" fill="#10B981" fillOpacity="0.2" />
        <text x="268" y="152" fill="#34D399" fontSize="11" fontWeight="700" fontFamily="system-ui, sans-serif">
          +24%
        </text>

        {/* Rising Bar Chart */}
        <g transform="translate(70, 182)">
          <line x1="0" y1="98" x2="246" y2="98" stroke="#FFFFFF" strokeOpacity="0.12" strokeDasharray="3 3" />
          <rect x="6" y="58" width="24" height="40" rx="6" fill="#FFFFFF" fillOpacity="0.18" />
          <rect x="42" y="42" width="24" height="56" rx="6" fill="#FFFFFF" fillOpacity="0.22" />
          <rect x="78" y="50" width="24" height="48" rx="6" fill="#FFFFFF" fillOpacity="0.2" />
          <rect x="114" y="26" width="24" height="72" rx="6" fill="#F5C451" fillOpacity="0.65" />
          <rect x="150" y="34" width="24" height="64" rx="6" fill="#F5C451" fillOpacity="0.78" />
          <rect x="186" y="12" width="24" height="86" rx="6" fill="url(#eoBar)" />
          <rect x="222" y="4" width="24" height="94" rx="6" fill="url(#eoBar)" />
        </g>

        {/* Floating QR Ticket Card (Right) */}
        <g transform="translate(358, 108)">
          <rect x="0" y="0" width="136" height="176" rx="18" fill="#FFFFFF" />
          <rect x="0" y="0" width="136" height="42" rx="18" fill="url(#eoGold)" />
          <rect x="0" y="24" width="136" height="18" fill="url(#eoGold)" />
          <text x="16" y="26" fill="#0D192B" fontSize="11" fontWeight="800" fontFamily="system-ui, sans-serif">
            VIP GATE PASS
          </text>
          {/* Minimalist QR Matrix */}
          <g transform="translate(26, 56)" fill="#0D192B">
            <rect x="0" y="0" width="24" height="24" rx="4" fill="none" stroke="#0D192B" strokeWidth="4" />
            <rect x="7" y="7" width="10" height="10" rx="2" />
            <rect x="60" y="0" width="24" height="24" rx="4" fill="none" stroke="#0D192B" strokeWidth="4" />
            <rect x="67" y="7" width="10" height="10" rx="2" />
            <rect x="0" y="60" width="24" height="24" rx="4" fill="none" stroke="#0D192B" strokeWidth="4" />
            <rect x="7" y="67" width="10" height="10" rx="2" />
            <rect x="34" y="4" width="8" height="8" rx="1.5" />
            <rect x="46" y="14" width="8" height="8" rx="1.5" />
            <rect x="34" y="26" width="16" height="8" rx="1.5" />
            <rect x="4" y="36" width="14" height="8" rx="1.5" />
            <rect x="26" y="40" width="12" height="12" rx="2" fill="#D49B27" />
            <rect x="46" y="38" width="14" height="8" rx="1.5" />
            <rect x="68" y="36" width="14" height="14" rx="2" />
            <rect x="36" y="60" width="10" height="10" rx="1.5" />
            <rect x="52" y="56" width="12" height="12" rx="2" />
            <rect x="70" y="62" width="14" height="22" rx="2" />
            <rect x="38" y="76" width="24" height="8" rx="1.5" />
          </g>
          {/* Perforation line */}
          <line x1="12" y1="152" x2="124" y2="152" stroke="#CBD5E1" strokeDasharray="4 4" />
          <text x="26" y="168" fill="#475569" fontSize="10" fontWeight="700" fontFamily="system-ui, sans-serif">
            SCAN CHECK-IN
          </text>
        </g>

        {/* Bottom Floating Stage & Payout Pill */}
        <rect x="48" y="328" width="212" height="52" rx="16" fill="#FFFFFF" fillOpacity="0.08" stroke="#FFFFFF" strokeOpacity="0.14" />
        <circle cx="76" cy="354" r="14" fill="url(#eoGold)" />
        <path d="M71 354L74.5 357.5L81.5 350.5" stroke="#0D192B" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        <text x="100" y="350" fill="#FFFFFF" fontSize="12" fontWeight="700" fontFamily="system-ui, sans-serif">
          Venue 3D &amp; Gate Staff
        </text>
        <text x="100" y="366" fill="#94A3B8" fontSize="10" fontFamily="system-ui, sans-serif">
          Siap kelola konser skala besar
        </text>

        <rect x="276" y="328" width="218" height="52" rx="16" fill="#10B981" fillOpacity="0.14" stroke="#34D399" strokeOpacity="0.35" />
        <text x="296" y="350" fill="#A7F3D0" fontSize="11" fontWeight="700" fontFamily="system-ui, sans-serif">
          Payout Cair 100% Hak EO
        </text>
        <text x="296" y="366" fill="#D1FAE5" fontSize="10" fontFamily="system-ui, sans-serif">
          Pajak &amp; fee terpisah otomatis
        </text>
      </svg>
    </div>
  );
}

export function LandingOrganizerCta() {
  const { locale } = usePreferences();
  const isEn = locale === "en";
  const benefitList = isEn
    ? [
        "Real-time ticket sales & analytics dashboard",
        "Configure 3D venues, quotas, and zone pricing",
        "Transparent payouts with zero extra payout fees",
        "Create Gate Staff accounts for fast QR check-in",
      ]
    : benefits;

  return (
    <section
      id="organizer"
      className="scroll-mt-20 overflow-hidden border-t border-line/60 bg-white py-14 dark:bg-navy-950 lg:py-20"
    >
      <SectionContainer spacing="py-0">
        <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
          {/* SISI KIRI: Konten & 1 tombol CTA Daftar sebagai EO */}
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold-600 dark:text-gold-400">
              {isEn ? "For Event Organizers" : "Untuk Event Organizer"}
            </p>

            <h2 className="type-section mt-3 text-navy-900 dark:text-white">
              {isEn ? (
                <>
                  Manage ticket sales from{" "}
                  <span className="text-gold-500">one dashboard.</span>
                </>
              ) : (
                <>
                  Kelola penjualan tiket dari{" "}
                  <span className="text-gold-500">satu dashboard.</span>
                </>
              )}
            </h2>

            <p className="body-copy-lg mt-4 text-muted">
              {isEn
                ? "Focus on delivering an unforgettable show while we handle sales, 3D seating, gate check-in, and payouts."
                : "Fokus pada acaramu, biarkan TIQUET menangani penjualan tiket, peta venue 3D, scan QR di gate, dan pencairan dana secara otomatis."}
            </p>

            <ul className="mt-8 space-y-3.5">
              {benefitList.map((benefit, index) => (
                <li key={index} className="flex items-center gap-3">
                  <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gold-100 dark:bg-gold-400/20">
                    <CheckCircle2 className="h-4 w-4 text-gold-600 dark:text-gold-300" />
                  </div>
                  <span className="body-copy font-medium text-navy-800 dark:text-slate-200">
                    {benefit}
                  </span>
                </li>
              ))}
            </ul>

            <div className="mt-10">
              <ButtonLink
                href="/register?role=organizer"
                size="lg"
                className="shadow-lg shadow-navy-900/20 dark:bg-gold-500 dark:text-navy-950 dark:hover:bg-gold-400"
              >
                {isEn ? "Register as Organizer" : "Daftar sebagai EO"}{" "}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </ButtonLink>
            </div>
          </div>

          {/* SISI KANAN: Ilustrasi Vector EO */}
          <OrganizerVectorIllustration />
        </div>
      </SectionContainer>
    </section>
  );
}
