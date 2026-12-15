import type { Metadata } from "next";
import { connection } from "next/server";
import {
  LandingCategories,
  LandingFeatured,
} from "@/components/landing/discovery";
import {
  LandingFaq,
  LandingFinalCta,
  LandingTestimonials,
} from "@/components/landing/closing";
import { LandingHero } from "@/components/landing/hero";
import { PageSpotlight } from "@/components/landing/page-spotlight";
import { LandingTrustStrip } from "@/components/landing/trust-strip";
import { LandingOrganizerCta } from "@/components/landing/organizer-cta";
import {
  LandingPillars,
  LandingStats,
  LandingSteps,
} from "@/components/landing/value";
import { siteConfig } from "@/config/site";
import { getFeaturedEvents } from "@/services/eventServices";

export const metadata: Metadata = {
  title: `${siteConfig.name} — ${siteConfig.tagline}`,
  description: siteConfig.description,
};

export default async function HomePage() {
  // Data event diambil dari backend saat request; jangan di-prerender saat build.
  await connection();
  const featured = await getFeaturedEvents(3);

  return (
    <main className="relative bg-white dark:bg-navy-950">
      <PageSpotlight />
      <LandingTrustStrip />
      <LandingHero />
      <LandingStats />
      <LandingCategories />
      <LandingFeatured events={featured} />
      <LandingPillars />
      <LandingSteps />
      <LandingOrganizerCta />
      <LandingTestimonials />
      <LandingFaq />
      <LandingFinalCta />
    </main>
  );
}
