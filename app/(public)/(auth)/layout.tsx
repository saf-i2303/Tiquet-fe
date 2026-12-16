import { Logo } from "@/components/layout/brand-logo";
import { Marquee } from "@/components/ui/marquee";

const AUTH_GALLERY_ROW_1 = [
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

const AUTH_GALLERY_ROW_2 = [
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

export default function AuthLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="flex min-h-screen w-full bg-surface">
      {/* Left 50%: Hero-style concert photo marquee */}
      <section className="relative hidden min-h-screen w-1/2 flex-col justify-between overflow-hidden bg-navy-950 px-12 py-12 text-white lg:flex xl:px-16">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex flex-col justify-center gap-4 overflow-hidden opacity-55"
        >
          <div className="-rotate-2 scale-110 space-y-4">
            <Marquee className="py-0 [--duration:42s] [--gap:1rem]">
              {AUTH_GALLERY_ROW_1.map((item) => (
                <div
                  key={item.title}
                  className="h-44 w-64 shrink-0 rounded-2xl border border-white/10 bg-cover bg-center shadow-lg"
                  style={{ backgroundImage: item.image }}
                />
              ))}
            </Marquee>
            <Marquee reverse className="py-0 [--duration:46s] [--gap:1rem]">
              {AUTH_GALLERY_ROW_2.map((item) => (
                <div
                  key={item.title}
                  className="h-44 w-64 shrink-0 rounded-2xl border border-white/10 bg-cover bg-center shadow-lg"
                  style={{ backgroundImage: item.image }}
                />
              ))}
            </Marquee>
            <Marquee className="py-0 [--duration:50s] [--gap:1rem]">
              {AUTH_GALLERY_ROW_1.map((item) => (
                <div
                  key={`${item.title}-3`}
                  className="h-44 w-64 shrink-0 rounded-2xl border border-white/10 bg-cover bg-center shadow-lg"
                  style={{ backgroundImage: item.image }}
                />
              ))}
            </Marquee>
          </div>
        </div>

        {/* Rich navy vignette overlay so text stays crisp */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-navy-950/90 via-navy-950/70 to-navy-950/95"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-28 -left-28 h-80 w-80 rounded-full bg-gold-500/20 blur-[110px]"
        />

        <Logo tone="light" className="relative z-10" />

        <div className="relative z-10 max-w-md">
          <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-gold-500/35 bg-navy-950/60 px-3.5 py-1.5 text-xs font-medium text-gold-300 backdrop-blur-md">
            <span className="size-1.5 animate-pulse rounded-full bg-gold-400" />
            Platform Tiket Konser &amp; Event Musik
          </p>
          <h1 className="font-display text-4xl leading-[1.12] font-semibold tracking-[-0.03em] text-white xl:text-5xl">
            Dari panggung musik sampai{" "}
            <span className="text-gold-300">pintu masuk venue.</span>
          </h1>
          <p className="mt-5 text-sm leading-relaxed text-white/80 sm:text-base">
            Beli tiket resmi dengan simulasi 3D Seat POV atau kelola konsermu
            sebagai Event Organizer terverifikasi dalam satu tempat.
          </p>
        </div>

        <div className="relative z-10 flex items-center gap-3 border-t border-white/15 pt-5 text-xs text-white/80">
          <span className="flex -space-x-2">
            {["AT", "RK", "DP"].map((initials) => (
              <span
                key={initials}
                className="flex size-7 items-center justify-center rounded-full border-2 border-navy-950 bg-navy-800 text-[11px] font-semibold text-white shadow-sm ring-1 ring-gold-500/30"
              >
                {initials}
              </span>
            ))}
          </span>
          Dipercaya oleh penyelenggara konser dan penikmat musik.
        </div>
      </section>

      {/* Right 50%: Clean Form Area */}
      <section className="relative flex min-h-screen w-full flex-col items-center justify-center bg-surface px-6 py-16 sm:px-10 lg:w-1/2 lg:px-16">
        <Logo tone="dark" className="absolute left-6 top-6 lg:hidden" />

        <div className="relative z-10 w-full max-w-[420px]">{children}</div>

        <p className="absolute bottom-6 text-xs font-medium text-muted">
          © {new Date().getFullYear()} Tiquet. Hak cipta dilindungi.
        </p>
      </section>
    </div>
  );
}
