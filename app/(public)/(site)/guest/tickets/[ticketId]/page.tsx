"use client";

import { useEffect, useState } from "react";
import { notFound, useParams } from "next/navigation";
import { ETicket } from "@/components/ticket/ticket-card";
import { TicketActions } from "@/components/ticket/ticket-actions";
import { Alert } from "@/components/ui/alert";
import { BackLink } from "@/components/ui/back-link";
import { ButtonLink } from "@/components/ui/button-link";
import { getApiErrorMessage } from "@/lib/api";
import { getGuestSession, getGuestTicket } from "@/services/guest.service";
import type { Ticket } from "@/types/ticket";

export default function GuestTicketDetailPage() {
  const { ticketId } = useParams<{ ticketId: string }>();
  const [ticket, setTicket] = useState<Ticket | undefined>(undefined);
  const [authorized, setAuthorized] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    let active = true;

    void (async () => {
      if (!getGuestSession()) {
        if (active) setIsLoading(false);
        return;
      }
      if (active) setAuthorized(true);

      try {
        const data = await getGuestTicket(ticketId);
        if (active) {
          setTicket(data);
          setErrorMsg("");
        }
      } catch (error) {
        if (active) {
          setErrorMsg(getApiErrorMessage(error, "Gagal memuat e-ticket tamu."));
        }
      } finally {
        if (active) setIsLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [ticketId]);

  if (isLoading) {
    return (
      <main className="page-container py-8">
        <Alert tone="info">Memuat e-ticket...</Alert>
      </main>
    );
  }

  if (!authorized) {
    return (
      <main className="page-container py-8">
        <BackLink href="/guest/tickets" label="Kembali ke Tiket Saya" />
        <Alert tone="warning" className="mb-4">
          Sesi tamu tidak aktif atau sudah berakhir.
        </Alert>
        <ButtonLink href="/guest/access" size="sm">
          Kirim tautan verifikasi
        </ButtonLink>
      </main>
    );
  }

  if (!ticket) notFound();

  return (
    <main className="mx-auto w-full max-w-md px-4 py-6 sm:px-6">
      <BackLink href="/guest/tickets" label="Kembali ke Tiket Saya" />
      {errorMsg && (
        <Alert tone="danger" className="mb-5">
          {errorMsg}
        </Alert>
      )}

      <ETicket ticket={ticket} />

      <div className="mt-4">
        <TicketActions ticket={ticket} />
      </div>
    </main>
  );
}
