"use client";

import { ArrowRight, Plus, Star, CheckCircle2 } from "lucide-react";
import { usePreferences } from "@/components/providers/preferences-provider";
import { Avatar } from "@/components/ui/avatar";
import { ButtonLink } from "@/components/ui/button-link";
import { Card } from "@/components/ui/card";
import { Marquee } from "@/components/ui/marquee";
import { SectionContainer } from "@/components/ui/section-container";

// ─────────────────────────────────────────────────────────────
// 1. DATA DUMMY UTAMA
// ─────────────────────────────────────────────────────────────
const testimonials = [
  {
    id: 1,
    name: "Andi",
    role: "Pengunjung event",
    quote:
      "Proses checkout cepat dan e-ticket langsung tersedia. Pengalaman belinya rapi dari awal sampai masuk venue.",
  },
  {
    id: 2,
    name: "Sari",
    role: "Event Organizer",
    quote:
      "Dashboard penjualan dan peserta mudah dipantau. Tim kami jadi lebih fokus menyiapkan jalannya acara.",
  },
  {
    id: 3,
    name: "Budi",
    role: "Penonton reguler",
    quote:
      "Informasi event jelas, pembayaran aman, dan tiket tersimpan rapi di akun. Praktis dipakai kapan saja.",
  },
  {
    id: 4,
    name: "Rina",
    role: "Pengunjung event",
    quote:
      "Fitur refund-nya transparan. Sempat batal nonton karena sakit, dananya kembali sesuai estimasi. Sangat profesional.",
  },
  {
    id: 5,
    name: "Dimas",
    role: "Event Organizer",
    quote:
      "Sangat membantu untuk scaling event. Fitur scan QR di gate benar-benar mempercepat antrean pengunjung.",
  },
  {
    id: 6,
    name: "Nadia",
    role: "Pengunjung konser",
    quote:
      "Beli tiket tanpa bikin akun juga gampang banget, tautan e-ticket langsung masuk email begitu pembayaran lunas.",
  },
];

type Testimonial = (typeof testimonials)[number];

function ReviewCard({ testimonial }: { testimonial: Testimonial }) {
  return (
    <Card className="w-[300px] shrink-0 p-6 transition-all duration-300 hover:-translate-y-1 hover:border-gold-300 hover:shadow-lg hover:shadow-gold-500/10 sm:w-[340px]">
      <div className="flex gap-0.5 text-gold-500" aria-label="5 dari 5 bintang">
        {Array.from({ length: 5 }).map((_, i) => (
          <Star key={i} className="h-4 w-4 fill-current" strokeWidth={0} aria-hidden />
        ))}
      </div>
      <p className="body-copy mt-4 line-clamp-4 text-navy-800 dark:text-slate-200">
        &ldquo;{testimonial.quote}&rdquo;
      </p>
      <div className="mt-6 flex items-center gap-3">
        <Avatar name={testimonial.name} />
        <div className="min-w-0">
          <div className="type-label truncate text-navy-900 dark:text-white">{testimonial.name}</div>
          <div className="truncate text-xs text-muted">{testimonial.role}</div>
        </div>
      </div>
    </Card>
  );
}

const faqs = [
  {
    q: "Apakah tiket yang dijual resmi?",
    a: "Ya. Tiket diterbitkan oleh organizer yang telah melalui proses verifikasi di platform.",
  },
  {
    q: "E-ticket dikirim ke mana?",
    a: "E-ticket tersedia di akun Anda pada menu Tiket Saya setelah pembayaran dikonfirmasi.",
  },
  {
    q: "Bagaimana cara memantau status pesanan?",
    a: "Status pembayaran dan detail pesanan dapat dilihat kapan saja melalui menu Riwayat Transaksi.",
  },
  {
    q: "Bagaimana cara menjual tiket event?",
    a: "Daftar sebagai Event Organizer, lengkapi verifikasi, buat event, lalu kelola penjualan dari dashboard.",
  },
];

// ─────────────────────────────────────────────────────────────
// 2. TESTIMONIAL CAROUSEL (FIXED STRUCTURE & STYLING)
// ─────────────────────────────────────────────────────────────
export function LandingTestimonials() {
  const { locale } = usePreferences();
  const isEn = locale === "en";

  return (
    <section className="overflow-hidden border-t border-line/60 bg-white py-14 dark:bg-navy-950 lg:py-20">
      <SectionContainer spacing="py-0">
        <div className="mx-auto mb-12 max-w-2xl text-center">
          {/* Social Proof: Avatar Stack + Rating Bintang */}
          <div className="flex flex-col items-center justify-center gap-4 sm:flex-row sm:gap-6">
            <div className="flex -space-x-3">
              <div className="relative inline-flex h-10 w-10 items-center justify-center rounded-full bg-navy-900 text-xs font-bold text-white ring-2 ring-white dark:ring-navy-950">
                A
              </div>
              <div className="relative inline-flex h-10 w-10 items-center justify-center rounded-full bg-gold-500 text-xs font-bold text-navy-900 ring-2 ring-white dark:ring-navy-950">
                S
              </div>
              <div className="relative inline-flex h-10 w-10 items-center justify-center rounded-full bg-blue-500 text-xs font-bold text-white ring-2 ring-white dark:ring-navy-950">
                B
              </div>
              <div className="relative inline-flex h-10 w-10 items-center justify-center rounded-full bg-white text-xs font-bold text-navy-900 shadow-sm ring-2 ring-white dark:bg-navy-800 dark:text-white dark:ring-navy-950">
                +10k
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="flex gap-0.5 text-gold-500">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star
                    key={i}
                    className="h-4 w-4 fill-current"
                    strokeWidth={0}
                  />
                ))}
              </div>
              <span className="text-sm font-bold text-navy-900 dark:text-white">4.9/5</span>
            </div>
          </div>

          <h2 className="type-section mt-5 text-navy-900 dark:text-white">
            {isEn ? (
              <>
                Trusted by concertgoers &amp;{" "}
                <span className="text-gold-500">organizers</span>
              </>
            ) : (
              <>
                Dipercaya penonton &amp;{" "}
                <span className="text-gold-500">organizer</span>
              </>
            )}
          </h2>

          <p className="body-copy mt-2.5 text-muted">
            {isEn
              ? "Real stories from ticket buyers and event organizers on TIQUET."
              : "Cerita langsung dari pembeli tiket dan penyelenggara acara di TIQUET."}
          </p>
        </div>
      </SectionContainer>

      {/* ───────────── AREA MAGIC UI MARQUEE ───────────── */}
      <div className="relative flex w-full flex-col items-center justify-center overflow-hidden gap-4">
        <Marquee pauseOnHover className="[--duration:34s] [--gap:1.25rem]">
          {testimonials.slice(0, 3).map((testimonial) => (
            <ReviewCard key={`row1-${testimonial.id}`} testimonial={testimonial} />
          ))}
        </Marquee>

        <Marquee reverse pauseOnHover className="[--duration:38s] [--gap:1.25rem]">
          {testimonials.slice(3).map((testimonial) => (
            <ReviewCard key={`row2-${testimonial.id}`} testimonial={testimonial} />
          ))}
        </Marquee>

        {/* Gradient Overlay Kiri & Kanan */}
        <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-white to-transparent dark:from-navy-950 sm:w-32" />
        <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-white to-transparent dark:from-navy-950 sm:w-32" />
      </div>
    </section>
  );
}

// ─────────────────────────────────────────────────────────────
// 3. FAQ
// ─────────────────────────────────────────────────────────────
export function LandingFaq() {
  const { locale } = usePreferences();
  const isEn = locale === "en";
  const faqItems = isEn
    ? [
        {
          q: "Are all tickets sold official?",
          a: "Yes. Every ticket is issued directly by verified organizers on TIQUET.",
        },
        {
          q: "Where is my e-ticket delivered?",
          a: "Your QR e-ticket appears immediately in My Tickets (or your verified email for guest checkout) once payment is confirmed.",
        },
        {
          q: "How do I track my order status?",
          a: "You can check payment status and order history anytime in Order History or Guest Ticket Lookup.",
        },
        {
          q: "How can I sell tickets for my concert?",
          a: "Register as an Event Organizer, complete verification, create your event, and manage sales from the dashboard.",
        },
      ]
    : faqs;

  return (
    <section id="faq" className="scroll-mt-20 border-t border-line/60 bg-white dark:bg-navy-950">
      <SectionContainer spacing="py-14 lg:py-20">
        {/* Gunakan Grid 12 Kolom untuk Layout Kiri-Kanan */}
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-16">
          {/* SISI KIRI: Judul & Info Tambahan (Sticky di Desktop) */}
          <div className="lg:col-span-4 lg:sticky lg:top-24 lg:self-start">
            <h2 className="type-section text-navy-900 dark:text-white">
              {isEn ? "Frequently asked questions" : "Pertanyaan yang sering ditanyakan"}
            </h2>
            <p className="body-copy mt-3 text-muted">
              {isEn
                ? "Quick answers about ticket booking, QR e-tickets, and organizer registration."
                : "Jawaban singkat seputar pembelian tiket, e-ticket, dan pendaftaran organizer."}
            </p>
            <ButtonLink href="/contact" variant="outline" className="mt-6">
              {isEn ? "Contact Support" : "Hubungi Support"}{" "}
              <ArrowRight className="ml-2 h-4 w-4" />
            </ButtonLink>
          </div>

          {/* SISI KANAN: Daftar Accordion */}
          <div className="lg:col-span-8">
            <div className="flex flex-col gap-3">
              {faqItems.map((faq) => (
                <details
                  key={faq.q}
                  className="group rounded-2xl border border-line bg-white transition-all duration-300 open:border-navy-900/20 open:bg-canvas/50 open:shadow-sm dark:bg-navy-900 dark:open:border-gold-400/30"
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-5 sm:p-6">
                    <span className="text-base font-bold text-navy-900 dark:text-white sm:text-lg">
                      {faq.q}
                    </span>
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-canvas text-navy-900 transition-colors duration-300 group-open:bg-navy-900 group-open:text-white dark:bg-navy-800 dark:text-white dark:group-open:bg-gold-500 dark:group-open:text-navy-950">
                      <Plus
                        className="h-4 w-4 transition-transform duration-300 group-open:rotate-45"
                        aria-hidden
                      />
                    </div>
                  </summary>

                  <div className="px-5 pb-5 pt-0 sm:px-6 sm:pb-6">
                    <div className="mb-4 h-px w-full bg-line/60" />
                    <p className="body-copy leading-relaxed text-navy-800 dark:text-slate-300">
                      {faq.a}
                    </p>
                  </div>
                </details>
              ))}
            </div>
          </div>
        </div>
      </SectionContainer>
    </section>
  );
}

export function LandingFinalCta() {
  const { locale } = usePreferences();
  const isEn = locale === "en";

  return (
    <section className="bg-white py-12 dark:bg-navy-950 lg:py-16">
      <SectionContainer spacing="py-0">
        <div className="relative overflow-hidden rounded-3xl bg-navy-900 px-6 py-14 text-white shadow-xl shadow-navy-900/15 dark:border dark:border-white/10 sm:px-12 lg:py-16">
          <div className="pointer-events-none absolute inset-0 flex justify-center overflow-hidden">
            <div className="absolute -left-20 top-1/2 h-[360px] w-[360px] -translate-y-1/2 rounded-full bg-gold-500/20 blur-[110px]" />
            <div className="absolute -right-20 top-1/2 h-[360px] w-[360px] -translate-y-1/2 rounded-full bg-blue-500/20 blur-[110px]" />
          </div>

          <div className="relative z-10 mx-auto flex max-w-3xl flex-col items-center text-center">
            <h2 className="type-section text-white lg:text-5xl">
              {isEn ? (
                <>
                  Ready for your{" "}
                  <span className="text-gold-300">next live show?</span>
                </>
              ) : (
                <>
                  Siap menemukan{" "}
                  <span className="text-gold-300">event berikutnya?</span>
                </>
              )}
            </h2>

            <p className="body-copy-lg mt-4 max-w-xl text-white/75">
              {isEn
                ? "Explore curated concerts and music festivals, and secure your official e-ticket in seconds."
                : "Jelajahi konser dan event pilihan, amankan tiket resmimu dalam hitungan detik."}
            </p>

            <div className="mt-8 flex w-full flex-col justify-center gap-3 sm:w-auto sm:flex-row">
              <ButtonLink
                href="/events"
                size="lg"
                className="bg-white text-navy-900 shadow-xl shadow-white/10 hover:bg-white/90"
              >
                {isEn ? "Browse Events Now" : "Cari Event Sekarang"}{" "}
                <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
              </ButtonLink>
              <ButtonLink
                href="/register"
                variant="popGhost"
                size="lg"
                className="border-white/20 hover:bg-white/10"
              >
                {isEn ? "Create Free Account" : "Buat Akun Gratis"}
              </ButtonLink>
            </div>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-3 text-xs font-medium text-white/65">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-gold-300" />{" "}
                {isEn ? "Free for buyers" : "Gratis untuk pembeli"}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-gold-300" />{" "}
                {isEn ? "No credit card required" : "Tanpa kartu kredit"}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-gold-300" />{" "}
                {isEn ? "60-second checkout" : "Checkout 60 detik"}
              </span>
            </div>
          </div>
        </div>
      </SectionContainer>
    </section>
  );
}
