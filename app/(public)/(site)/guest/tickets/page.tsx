"use client";

import { useEffect, useState } from "react";
import { Ticket as TicketIcon } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { ButtonLink } from "@/components/ui/button-link";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { SectionHeading } from "@/components/ui/section-heading";
import { StatTile } from "@/components/ui/stat-tile";
import { TicketCard } from "@/components/ticket/ticket-card";
import { getApiErrorMessage } from "@/lib/api";
import {
  getGuestEmail,
  getGuestSession,
  hasGuestSession,
  listGuestTickets,
} from "@/services/guest.service";
import type { Ticket } from "@/types/ticket";

export default function GuestTicketsPage() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [checking, setChecking] = useState(true);
  const [authorized, setAuthorized] = useState(false);
  const [email, setEmail] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    let active = true;

    void (async () => {
      const session = getGuestSession();
      if (!session) {
        if (active) setChecking(false);
        return;
      }

      if (active) {
        setAuthorized(true);
        setEmail(getGuestEmail());
      }

      try {
        const data = await listGuestTickets({ limit: 100 });
        if (active) {
          setTickets(data.items);
          setErrorMsg("");
        }
      } catch (error) {
        if (active) {
          setErrorMsg(
            getApiErrorMessage(error, "Gagal memuat e-ticket tamu."),
          );
        }
      } finally {
        if (active) setChecking(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  if (checking) {
    return (
      <main className="page-container py-8">
        <Alert tone="info">Memeriksa sesi tamu...</Alert>
      </main>
    );
  }

  if (!authorized) {
    return (
      <main className="page-container py-8">
        <PageHeader
          kicker="Tiket tanpa akun"
          title="Tiket saya"
          subtitle="Buka pesanan dan e-ticket tamu lewat tautan verifikasi email."
        />
        <EmptyState
          icon={<TicketIcon className="h-5 w-5" />}
          title="Sesi tamu belum aktif"
          description="Minta tautan verifikasi ke email yang dipakai saat checkout. Tautan membuka akses Tiket Saya selama 30 menit."
          action={
            <ButtonLink href="/guest/access" size="sm">
              Kirim tautan verifikasi
            </ButtonLink>
          }
        />
      </main>
    );
  }

  const activeTickets = tickets.filter((ticket) => ticket.status === "active");
  const historyTickets = tickets.filter((ticket) => ticket.status !== "active");

  return (
    <main className="page-container py-8">
      <PageHeader
        kicker="Tiket tanpa akun"
        title="Tiket saya"
        subtitle={
          email
            ? `E-ticket untuk ${email}. Sesi tamu berakhir otomatis setelah 30 menit.`
            : "E-ticket tamu untuk email yang sudah diverifikasi."
        }
        action={
          <ButtonLink href="/guest/access" size="sm" variant="outline">
            Kirim tautan baru
          </ButtonLink>
        }
      />

      {errorMsg && (
        <Alert tone="danger" className="mb-5">
          {errorMsg}{" "}
          {hasGuestSession() && "Coba muat ulang atau minta tautan baru."}
        </Alert>
      )}

      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <StatTile label="Tiket aktif" value={activeTickets.length} />
        <StatTile label="Riwayat" value={historyTickets.length} />
        <StatTile label="Total tiket" value={tickets.length} />
      </div>

      {tickets.length === 0 ? (
        <EmptyState
          icon={<TicketIcon className="h-5 w-5" />}
          title="Belum ada e-ticket"
          description="E-ticket terbit setelah pembayaran dikonfirmasi. Kalau baru membayar, tunggu beberapa saat lalu muat ulang halaman ini."
          action={
            <ButtonLink href="/events" size="sm">
              Cari event
            </ButtonLink>
          }
        />
      ) : (
        <div className="space-y-6">
          {activeTickets.length > 0 && (
            <section>
              <SectionHeading title="Tiket aktif" className="mb-3" />
              <div className="space-y-4">
                {activeTickets.map((ticket) => (
                  <TicketCard
                    key={ticket.id}
                    ticket={ticket}
                    href={`/guest/tickets/${ticket.id}`}
                  />
                ))}
              </div>
            </section>
          )}

          {historyTickets.length > 0 && (
            <section>
              <SectionHeading title="Riwayat check-in" className="mb-3" />
              <div className="space-y-4">
                {historyTickets.map((ticket) => (
                  <TicketCard
                    key={ticket.id}
                    ticket={ticket}
                    href={`/guest/tickets/${ticket.id}`}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </main>
  );
}
