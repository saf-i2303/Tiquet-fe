import type { Metadata } from "next";
import { EventsListFull } from "@/components/event/events-list-full";

export const metadata: Metadata = {
  title: "Jelajahi Event",
  description: "Cari konser, konferensi, festival, komedi, dan workshop terbaik di sekitarmu.",
};

export default async function EventsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return <EventsListFull searchParams={searchParams} />;
}
