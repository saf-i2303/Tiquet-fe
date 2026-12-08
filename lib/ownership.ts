import { notFound } from "next/navigation";
import type { Event } from "@/types/event";
import type { Order } from "@/types/order";
import type { SessionUser } from "@/types/user";

/** Objek yang bukan milik sesi diberi 404 agar keberadaannya tidak bocor. */
export function requireOwnedOrder<T extends Order>(
  order: T | null | undefined,
  session: SessionUser,
): T {
  if (!order) notFound();

  const sameId = order.customerId === session.id;
  const sameEmail = session.email
    ? order.customerEmail.toLowerCase() === session.email.toLowerCase()
    : false;
  if (!sameId && !sameEmail) notFound();

  return order;
}

/**
 * `organizerId` tidak selalu ada di sesi: payload `/auth/login` dan `/auth/me`
 * hanya berisi id/email/nama/roles. Jangan jadikan ketiadaannya sebagai 404 —
 * endpoint organizer di backend sudah membatasi data berdasarkan user JWT.
 * Fungsi ini tetap mengembalikan ID bila tersedia agar pemanggil dapat memakainya.
 */
export function requireOrganizerId(session: SessionUser): string {
  return session.organizerId ?? "";
}

export function requireOwnedEvent<T extends Event>(
  event: T | null | undefined,
  session: SessionUser,
): T {
  if (!event) notFound();

  // Verifikasi kepemilikan hanya bisa dilakukan bila kedua ID tersedia.
  // Backend tetap menjadi penentu akhir lewat endpoint /organizer/events/:id.
  if (
    session.organizerId &&
    event.organizerId &&
    event.organizerId !== session.organizerId
  ) {
    notFound();
  }

  return event;
}
