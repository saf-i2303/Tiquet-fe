import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowRight,
  CalendarDays,
  Check,
  Clock,
  MapPin,
  ShieldCheck,
  Star,
} from "lucide-react";
import { CategoryIcon } from "@/components/event/category-icon";
import { EventDetailTabs } from "@/components/event/event-detail-tabs";
import { EventReviewsSection } from "@/components/event/event-reviews-section";
import { SeatmapPosterCard } from "@/components/event/seatmap-poster-card";
import { Venue3DTrigger } from "@/components/event/venue-3d-modal";
import { VenueMapPicker } from "@/components/organizer/venue-map-picker";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { BenefitList } from "@/components/ui/benefit-list";
import { ButtonLink } from "@/components/ui/button-link";
import { Card, CardHeader } from "@/components/ui/card";
import { Price } from "@/components/ui/price";
import { Progress } from "@/components/ui/progress";
import { categoryMeta } from "@/lib/constants";
import { formatDate, formatTime, percent } from "@/lib/utils";
import { VENUE_LAYOUTS } from "@/lib/venue-3d-layouts";
import { getEventById } from "@/services/eventServices";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const event = await getEventById(id);
  if (!event) return { title: "Event tidak ditemukan" };
  return {
    title: `${event.title}`,
    description: event.description.slice(0, 160),
  };
}

export default async function EventDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const event = await getEventById(id);
  if (!event) notFound();

  const meta = categoryMeta[event.category] ?? categoryMeta.konser;
  const venueTemplate = event.venueLayoutTemplate ?? event.category;
  const venueLayout = VENUE_LAYOUTS[venueTemplate] ?? VENUE_LAYOUTS.konser;
  const accessInfoText = event.venueAccessInfo || venueLayout.defaultAccessInfo;
  const soldRatio = percent(event.totalSold, event.totalQuota);
  const hasReviews = (event.reviewCount ?? 0) > 0;

  return (
    <main className="pb-12">
      {/* Full-Bleed Blurred Hero Band matching modern ticketing reference */}
      <section className="relative overflow-hidden bg-navy-950 text-white">
        {event.imageUrl ? (
          <>
            <Image
              src={event.imageUrl}
              alt=""
              fill
              priority
              sizes="100vw"
              aria-hidden="true"
              className="scale-110 object-cover opacity-70 blur-2xl"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-r from-navy-950/88 via-navy-950/68 to-navy-950/80"
            />
          </>
        ) : (
          <div
            aria-hidden="true"
            className={`absolute inset-0 bg-gradient-to-br opacity-90 ${meta.gradient}`}
          />
        )}

        <div className="page-container relative grid items-end gap-6 pt-6 lg:grid-cols-[1fr_360px]">
          {/* Left: Event Info */}
          <div className="pb-7">
            <nav
              className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-white/70"
              aria-label="Breadcrumb"
            >
              <Link href="/" className="transition hover:text-white">
                Beranda
              </Link>
              <span>/</span>
              <Link href="/events" className="transition hover:text-white">
                Events
              </Link>
              <span>/</span>
              <Link
                href={`/events?category=${event.category}`}
                className="transition hover:text-white"
              >
                {meta.label}
              </Link>
            </nav>

            <h1 className="mt-3 font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              {event.title}
            </h1>

            <ul className="mt-4 space-y-2 text-sm text-white/90">
              <li className="flex items-center gap-2.5">
                <MapPin className="h-4 w-4 shrink-0 text-white/80" aria-hidden="true" />
                <span className="font-medium">
                  {event.venue}
                  {event.city ? `, ${event.city}` : ""}
                </span>
              </li>
              <li className="flex items-center gap-2.5">
                <CalendarDays className="h-4 w-4 shrink-0 text-white/80" aria-hidden="true" />
                <span className="font-medium">
                  {formatDate(event.date, {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                  , {formatTime(event.date)}
                  {event.endDate ? ` - ${formatTime(event.endDate)}` : ""} WIB
                </span>
              </li>
              <li className="flex flex-wrap items-center gap-2.5">
                <CategoryIcon
                  category={event.category}
                  className="h-4 w-4 shrink-0 text-white/80"
                  strokeWidth={1.75}
                />
                <span className="font-medium">
                  {meta.label} · Musik · {event.organizerName}
                </span>
                {hasReviews && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-xs font-semibold text-gold-300">
                    <Star className="h-3 w-3 fill-gold-400 text-gold-400" />
                    {event.rating.toFixed(1)} ({event.reviewCount})
                  </span>
                )}
              </li>
            </ul>
          </div>

          {/* Right: Sharp 16:9 Banner Poster flush with bottom edge */}
          <div className="relative aspect-[16/9] w-full overflow-hidden rounded-t-2xl border border-b-0 border-white/20 bg-navy-900 shadow-2xl">
            {event.imageUrl ? (
              <Image
                src={event.imageUrl}
                alt={`Poster ${event.title}`}
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 360px"
                className="object-cover"
              />
            ) : (
              <div
                className={`flex h-full w-full flex-col items-center justify-center bg-gradient-to-br p-6 text-center ${meta.gradient}`}
              >
                <CategoryIcon
                  category={event.category}
                  className="h-10 w-10 text-gold-300"
                  strokeWidth={1.5}
                />
                <span className="mt-2 text-xs font-bold uppercase tracking-wider text-white/85">
                  {meta.label}
                </span>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Main Content + Seamlessly Connected Right Purchase Card */}
      <div className="page-container">
        <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
          <div className="min-w-0 space-y-6">
            <EventDetailTabs />

            <div id="deskripsi" className="scroll-mt-36">
            <Card className="p-5">
              <CardHeader title="Tentang event" />
            <p className="body-copy mt-3 text-navy-800">{event.description}</p>

            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <div className="rounded-control border border-line bg-canvas p-4">
                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted">
                  <CalendarDays className="h-3.5 w-3.5" /> Tanggal
                </div>
                <div className="mt-1 font-semibold text-navy-900">
                  {formatDate(event.date, {
                    weekday: "long",
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })}
                </div>
                <div className="mt-0.5 flex items-center gap-1 text-xs text-muted">
                  <Clock className="h-3 w-3" /> Mulai {formatTime(event.date)}
                  {event.endDate ? ` · Selesai ${formatTime(event.endDate)}` : ""}
                </div>
              </div>
              <div className="rounded-control border border-line bg-canvas p-4">
                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted">
                  <MapPin className="h-3.5 w-3.5" /> Lokasi
                </div>
                <div className="mt-1 font-semibold text-navy-900">{event.venue}</div>
                <div className="mt-0.5 text-xs text-muted">{event.address}</div>
                <div className="mt-2 inline-flex rounded-full bg-surface px-2.5 py-0.5 text-[11px] font-semibold text-navy-800 shadow-2xs">
                  {venueLayout.seatingModeLabel}
                </div>
              </div>
            </div>

            <div className="mt-4 rounded-control border border-line bg-canvas p-4">
              <div className="text-xs font-bold uppercase tracking-wide text-navy-900">
                Informasi Akses Gate &amp; Fasilitas Venue
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-navy-800">{accessInfoText}</p>
              {typeof event.venueLat === "number" && typeof event.venueLng === "number" && (
                <div className="mt-3">
                  <VenueMapPicker
                    lat={event.venueLat}
                    lng={event.venueLng}
                    label={event.venue}
                    readOnly
                    heightClass="h-48"
                  />
                </div>
              )}
            </div>
          </Card>
          </div>

          <div id="tiket" className="scroll-mt-36">
            <Card className="p-5">
              <CardHeader
                title="Kategori tiket"
                action={
                  <Badge tone={soldRatio >= 85 ? "amber" : "green"}>
                    {soldRatio >= 85 ? "Hampir habis" : "Tersedia"}
                  </Badge>
                }
              />

              <Venue3DTrigger
                eventId={event.id}
                eventTitle={event.title}
                category={venueTemplate}
                ticketTypes={event.ticketTypes}
                mode="banner"
                className="mt-4"
              />

              {event.seatmapUrl && (
                <SeatmapPosterCard seatmapUrl={event.seatmapUrl} eventTitle={event.title} />
              )}

            <div className="mt-4 space-y-3">
              {event.ticketTypes.map((ticket) => {
                const remaining = Math.max(0, ticket.quota - ticket.sold);
                return (
                  <div
                    key={ticket.id}
                    className="rounded-control border border-line p-4 transition hover:border-navy-900/25"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-semibold text-navy-900">{ticket.name}</div>
                        <p className="mt-0.5 text-sm text-muted">{ticket.description}</p>
                      </div>
                      <div className="text-right">
                        <Price value={ticket.price} className="text-lg" />
                        <div className="text-xs text-muted">
                          {remaining > 0 ? `Sisa ${remaining} tiket` : "Habis"}
                        </div>
                      </div>
                    </div>
                    <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
                      {ticket.salesStart && ticket.salesEnd && (
                        <span>
                          Periode jual: {formatDate(ticket.salesStart, { day: "numeric", month: "short", year: "numeric" })}
                          {" – "}
                          {formatDate(ticket.salesEnd, { day: "numeric", month: "short", year: "numeric" })}
                        </span>
                      )}
                      {ticket.maxPerOrder > 0 && (
                        <span>Maks. {ticket.maxPerOrder} tiket / transaksi</span>
                      )}
                    </div>
                    <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-navy-800">
                      {ticket.benefits.map((benefit) => (
                        <li key={benefit} className="flex items-center gap-1">
                          <Check className="h-3.5 w-3.5 text-gold-600" /> {benefit}
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          </Card>
          </div>

          <div id="syarat-ketentuan" className="scroll-mt-36">
            <Card className="p-5">
              <CardHeader
                title={
                  <span className="flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-gold-600" aria-hidden="true" />
                    Ketentuan &amp; Kebijakan Tiket
                  </span>
                }
              />
            <ul className="mt-3 space-y-2 text-sm text-navy-800">
              <li className="flex items-start gap-2">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-gold-600" aria-hidden="true" />
                <span>
                  <strong>E-ticket instan:</strong> 1 QR Code berlaku untuk 1 orang dan hanya dapat
                  di-scan 1 kali di gate masuk venue.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-gold-600" aria-hidden="true" />
                <span>
                  <strong>Kebijakan refund:</strong> pengembalian dana berlaku penuh (100% nominal
                  pesanan) melalui pengajuan refund dan persetujuan admin, serta{" "}
                  <strong>tidak dapat diajukan setelah tiket di-check-in</strong>.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-gold-600" aria-hidden="true" />
                <span>
                  <strong>Akses masuk:</strong> hadir sebelum jam mulai sesuai informasi open gate
                  pada kategori tiket dan ikuti ketentuan keamanan penyelenggara.
                </span>
              </li>
            </ul>
          </Card>
          </div>

          <div id="ulasan" className="scroll-mt-36">
            <EventReviewsSection eventId={event.id} />
          </div>
        </div>

          <aside className="space-y-6 lg:sticky lg:top-24 lg:h-fit">
            {/* Connected bottom half of the hero poster card */}
            <div className="rounded-b-2xl border border-t-0 border-line bg-surface p-5 shadow-md">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-medium text-muted">Harga mulai dari</div>
                  <Price
                    value={event.minPrice}
                    className="mt-0.5 block text-xl font-extrabold text-navy-900"
                  />
                </div>
                <ButtonLink
                  href={`/events/${event.id}/tickets`}
                  className="shrink-0 px-5 font-bold shadow-sm"
                >
                  Beli Tiket <ArrowRight className="h-4 w-4" />
                </ButtonLink>
              </div>

              <div className="mt-4 border-t border-line pt-4">
                <Progress
                  value={event.totalSold}
                  total={event.totalQuota}
                  label="Tiket terjual"
                />
              </div>

              <Venue3DTrigger
                eventId={event.id}
                eventTitle={event.title}
                category={venueTemplate}
                ticketTypes={event.ticketTypes}
                className="mt-3 w-full justify-center"
              />

              <BenefitList
                items={[
                  "Tiket resmi & e-ticket instan",
                  "Pembayaran aman & terenkripsi",
                  "Informasi event selalu terpantau",
                ]}
                itemClassName="text-xs"
                iconClassName="h-3.5 w-3.5"
              />
            </div>

            <Card className="p-5 shadow-sm">
              <div className="text-xs font-semibold uppercase tracking-wide text-muted">
                Diselenggarakan oleh
              </div>
              <div className="mt-3 flex items-center gap-3">
                <Avatar name={event.organizerName} />
                <div className="min-w-0">
                  <div className="truncate font-semibold text-navy-900">{event.organizerName}</div>
                  <div className="text-xs text-muted">Organizer terverifikasi</div>
                </div>
              </div>
              <ButtonLink
                href={`/events?q=${encodeURIComponent(event.organizerName)}`}
                variant="outline"
                size="sm"
                className="mt-4 w-full"
              >
                Lihat event lainnya
              </ButtonLink>
            </Card>
          </aside>
        </div>
      </div>
    </main>
  );
}
