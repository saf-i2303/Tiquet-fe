"use client";

import { useEffect, useMemo, useState } from "react";
import { Layers, Ticket as TicketIcon } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { TicketCard } from "@/components/ticket/ticket-card";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button-link";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { SectionHeading } from "@/components/ui/section-heading";
import { StatTile } from "@/components/ui/stat-tile";
import { getApiErrorMessage, getUserFromStorage } from "@/lib/api";
import { PREVIEW_MODE, previewSession } from "@/lib/preview";
import { cn } from "@/lib/utils";
import { getTicketsByCustomer } from "@/services/ticketServices";
import type { Ticket } from "@/types/ticket";

interface TicketOrderGroup {
  key: string;
  orderId: string;
  tickets: Ticket[];
}

function groupTicketsByOrder(list: Ticket[]): TicketOrderGroup[] {
  const map = new Map<string, TicketOrderGroup>();
  for (const ticket of list) {
    const key = ticket.orderId || ticket.id;
    const existing = map.get(key);
    if (existing) {
      existing.tickets.push(ticket);
    } else {
      map.set(key, { key, orderId: ticket.orderId, tickets: [ticket] });
    }
  }
  return Array.from(map.values());
}

function GroupedTicketCard({ group }: { group: TicketOrderGroup }) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const safeIndex = Math.min(selectedIndex, group.tickets.length - 1);
  const current = group.tickets[safeIndex];

  if (group.tickets.length === 1) {
    return <TicketCard ticket={current} />;
  }

  const orderShort = group.orderId ? `ORD-${group.orderId.slice(0, 8).toUpperCase()}` : "";

  return (
    <div className="space-y-2.5 rounded-2xl border border-gold-400/40 bg-canvas/60 p-3 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2">
          <Badge tone="gold" className="inline-flex items-center gap-1">
            <Layers className="h-3 w-3" aria-hidden="true" />
            {group.tickets.length} Tiket dalam 1 Pesanan
          </Badge>
          {orderShort && (
            <span className="font-mono text-[11px] font-semibold text-muted">{orderShort}</span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {group.tickets.map((t, idx) => {
            const active = idx === safeIndex;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSelectedIndex(idx)}
                className={cn(
                  "rounded-lg px-2.5 py-1 text-xs font-bold transition",
                  active
                    ? "bg-navy-900 text-white shadow-xs dark:bg-gold-500 dark:text-navy-950"
                    : "border border-line bg-surface text-navy-700 hover:bg-canvas",
                )}
              >
                Tiket {idx + 1}
              </button>
            );
          })}
        </div>
      </div>

      <TicketCard ticket={current} />
    </div>
  );
}

export default function MyTicketsPage() {
  const { user } = useAuth();
  const session = useMemo(
    () =>
      user ?? getUserFromStorage() ?? (PREVIEW_MODE ? previewSession("customer") : null),
    [user],
  );
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (!session) return;
    let active = true;

    getTicketsByCustomer(session.id)
      .then((data) => {
        if (!active) return;
        setTickets(data.map((ticket) => ({ ...ticket, holderName: ticket.holderName || session.name })));
        setErrorMsg("");
      })
      .catch((error) => {
        if (active) setErrorMsg(getApiErrorMessage(error, "Gagal memuat tiket"));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [session]);

  const active = tickets.filter((ticket) => ticket.status === "active");
  const used = tickets.filter((ticket) => ticket.status !== "active");
  const activeGroups = useMemo(() => groupTicketsByOrder(active), [active]);

  return (
    <main className="section-stack">
      {isLoading && (
        <Alert tone="info" className="mb-5">
          Memuat data...
        </Alert>
      )}
      {errorMsg && (
        <Alert tone="danger" className="mb-5">
          {errorMsg}
        </Alert>
      )}

      <PageHeader
        kicker="E-ticket"
        title="Tiket saya"
        subtitle="Semua tiket aktif dan riwayat check-in kamu ada di sini."
        action={
          <ButtonLink href="/events" size="sm">
            Cari event baru
          </ButtonLink>
        }
      />

      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <StatTile
          label="Tiket aktif"
          value={active.length}
          hint="Siap dipakai di gate"
          icon={<TicketIcon className="h-4 w-4" />}
        />
        <StatTile
          label="Sudah check-in"
          value={used.filter((ticket) => ticket.status === "used").length}
          hint="Riwayat kehadiran"
          tone="green"
        />
        <StatTile
          label="Total tiket"
          value={tickets.length}
          hint="Seluruh tiket yang dimiliki"
          tone="gold"
        />
      </div>

      {tickets.length === 0 ? (
        <EmptyState
          icon={<TicketIcon className="h-5 w-5" />}
          title="Belum ada tiket"
          description="Begitu kamu menyelesaikan pembayaran, e-ticket dan QR code akan muncul otomatis di sini."
          action={<ButtonLink href="/events">Jelajahi event</ButtonLink>}
        />
      ) : (
        <div className="space-y-6">
          <section>
            <SectionHeading title="Tiket aktif" className="mb-3" />
            {active.length === 0 ? (
              <EmptyState
                title="Tidak ada tiket aktif"
                description="Tiket yang sudah dipakai ada di bawah."
              />
            ) : (
              <div className="grid gap-4 lg:grid-cols-2">
                {activeGroups.map((group) => (
                  <GroupedTicketCard key={group.key} group={group} />
                ))}
              </div>
            )}
          </section>

          {used.length > 0 && (
            <section>
              <SectionHeading title="Riwayat tiket" className="mb-3" />
              <div className="grid gap-4 lg:grid-cols-2">
                {used.map((ticket) => (
                  <TicketCard key={ticket.id} ticket={ticket} />
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </main>
  );
}
