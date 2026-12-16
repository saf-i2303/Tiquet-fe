import type { Metadata } from "next";
import { connection } from "next/server";
import {
  LandingCategories,
  LandingFeatured,
} from "@/components/landing/discovery";
import {
  LandingFaq,
  LandingTestimonials,
} from "@/components/landing/closing";
import { LandingHero } from "@/components/landing/hero";
import { LandingMemberPromo } from "@/components/landing/member-promo";
import { PageSpotlight } from "@/components/landing/page-spotlight";
import { LandingTrustStrip } from "@/components/landing/trust-strip";
import { LandingOrganizerCta } from "@/components/landing/organizer-cta";
import { LandingPillars, LandingStats } from "@/components/landing/value";
import { siteConfig } from "@/config/site";
import { getFeaturedEvents } from "@/services/eventServices";
import { listPublicVouchers } from "@/services/voucherServices";

export const metadata: Metadata = {
  title: `${siteConfig.name} — ${siteConfig.tagline}`,
  description: siteConfig.description,
};

export default async function HomePage() {
  // Data event diambil dari backend saat request; jangan di-prerender saat build.
  await connection();
  const [featured, vouchers] = await Promise.all([
    getFeaturedEvents(6),
    listPublicVouchers().catch(() => []),
  ]);

  return (
    <main className="relative bg-white dark:bg-navy-950">
      <PageSpotlight />
      <LandingTrustStrip />
      <LandingHero />
      <LandingStats />
      <LandingCategories />
      <LandingFeatured events={featured} />
      <LandingPillars />
      <LandingOrganizerCta />
      <LandingTestimonials />
      <LandingFaq />
      <LandingMemberPromo vouchers={vouchers} />
    </main>
  );
}
