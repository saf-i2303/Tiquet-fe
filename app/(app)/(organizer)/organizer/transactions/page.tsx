"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { Receipt, Ticket, TrendingUp } from "lucide-react";
import { AreaChart } from "@/components/charts/area-chart";
import { DonutChart, type DonutSlice } from "@/components/charts/donut-chart";
import { SampleDataNote } from "@/components/charts/sample-data-note";
import { useAuth } from "@/components/providers/auth-provider";
import { StatusBadge } from "@/components/shared/status-badge";
import { ButtonLink } from "@/components/ui/button-link";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterBar } from "@/components/ui/filter-bar";
import { PageHeader } from "@/components/ui/page-header";
import { Price } from "@/components/ui/price";
import { StatTile } from "@/components/ui/stat-tile";
import { TableShell } from "@/components/ui/table-shell";
import { orderStatusMeta } from "@/lib/constants";
import { requireOrganizerId } from "@/lib/ownership";
import { sampleOrganizerOrders, sampleOrganizerSales } from "@/lib/sample-data";
import { formatDate, formatDateTime, formatRupiahShort } from "@/lib/utils";
import { getOrganizerTransactions } from "@/services/organizerServices";
import type { Order } from "@/types/order";

const statusFilters = [
  { value: "", label: "Semua" },
  { value: "paid", label: "Lunas" },
  { value: "pending", label: "Menunggu" },
  { value: "expired", label: "Kedaluwarsa" },
  { value: "cancelled", label: "Dibatalkan" },
];

const statusPalette: Record<string, string> = {
  paid: "#047857",
  pending: "#fbbf24",
  expired: "#94a3b8",
  cancelled: "#f87171",
};

const statusOrder = ["paid", "pending", "expired", "cancelled"] as const;

export default function OrganizerTransactionsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string }>;
}) {
  const { status = "", q = "" } = use(searchParams);
  const { user, isLoading } = useAuth();
  const [transactions, setTransactions] = useState<Order[]>([]);
  const [isDataLoading, setIsDataLoading] = useState(true);

  useEffect(() => {
    if (isLoading || !user) return;
    let active = true;
    const organizerId = requireOrganizerId(user);

    getOrganizerTransactions(organizerId)
      .then((data) => {
        if (active) setTransactions(data);
      })
      .catch(() => {
        if (active) setTransactions([]);
      })
      .finally(() => {
        if (active) setIsDataLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isLoading, user]);

  if (isLoading || !user || isDataLoading) return null;

  // Endpoint organizer/transactions belum tersedia; tampilkan contoh untuk pratinjau UI.
  const usingSample = transactions.length === 0;
  const source = usingSample ? sampleOrganizerOrders : transactions;

  const needle = q.trim().toLowerCase();
  const filtered = source.filter((order) => {
    const matchStatus = !status || order.status === status;
    const matchQuery =
      !needle ||
      order.id.toLowerCase().includes(needle) ||
      order.eventTitle.toLowerCase().includes(needle) ||
      order.customerName.toLowerCase().includes(needle) ||
      order.customerEmail.toLowerCase().includes(needle);
    return matchStatus && matchQuery;
  });

  const paid = source.filter((order) => order.status === "paid");
  const revenue = paid.reduce((total, order) => total + order.total, 0);
  const tickets = paid.reduce(
    (total, order) => total + order.items.reduce((count, item) => count + item.qty, 0),
    0,
  );

  const statusData: DonutSlice[] = statusOrder
    .map((key) => ({
      label: orderStatusMeta[key]?.label ?? key,
      value: source.filter((order) => order.status === key).length,
      color: statusPalette[key],
    }))
    .filter((slice) => slice.value > 0);

  const buckets = new Map<string, { time: number; label: string; value: number }>();
  for (const order of paid) {
    const date = new Date(order.createdAt);
    const key = date.toISOString().slice(0, 10);
    const bucket = buckets.get(key) ?? {
      time: date.getTime(),
      label: formatDate(order.createdAt, { day: "numeric", month: "short" }),
      value: 0,
    };
    bucket.value += order.total;
    buckets.set(key, bucket);
  }
  const trendPoints = [...buckets.values()]
    .sort((a, b) => a.time - b.time)
    .map((bucket) => ({ label: bucket.label, value: bucket.value }));
  const trendData = trendPoints.length === 0 ? sampleOrganizerSales : trendPoints;

  return (
    <main>
      <PageHeader
        kicker="Keuangan"
        title="Transaksi"
        subtitle="Semua order untuk event yang kamu selenggarakan, lengkap dengan status pembayarannya."
        action={
          <ButtonLink href="/organizer/reports" variant="outline" size="sm">
            <TrendingUp className="h-3.5 w-3.5" /> Laporan penjualan
          </ButtonLink>
        }
      />

      <div className="stat-grid mb-6">
        <StatTile
          label="Total transaksi"
          value={source.length}
          hint="Semua status"
          icon={<Receipt className="h-4 w-4" />}
        />
        <StatTile
          label="Transaksi lunas"
          value={paid.length}
          hint="Pembayaran terverifikasi"
          tone="green"
        />
        <StatTile
          label="Tiket terjual"
          value={tickets.toLocaleString("id-ID")}
          hint="Dari order lunas"
          icon={<Ticket className="h-4 w-4" />}
          tone="gold"
        />
        <StatTile
          label="Pendapatan"
          value={<Price value={revenue} />}
          hint="Sebelum bagi hasil"
          tone="blue"
        />
      </div>

      <div className="mb-6 grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Card className="p-5">
          <CardHeader
            title={
              <span className="flex flex-wrap items-center gap-2">
                Tren transaksi lunas
                {trendPoints.length === 0 && <SampleDataNote />}
              </span>
            }
            description="Nilai transaksi lunas per hari."
          />
          <div className="mt-4">
            <AreaChart
              data={trendData}
              tone="green"
              valueFormatter={formatRupiahShort}
              title="Tren transaksi lunas organizer"
            />
          </div>
        </Card>

        <Card className="p-5">
          <CardHeader
            title={
              <span className="flex flex-wrap items-center gap-2">
                Status transaksi
                {usingSample && <SampleDataNote />}
              </span>
            }
            description="Komposisi order berdasarkan status."
          />
          <div className="mt-4">
            <DonutChart
              data={statusData}
              centerLabel="order"
              centerValue={source.length.toLocaleString("id-ID")}
              valueFormatter={(value) => `${value.toLocaleString("id-ID")} order`}
            />
          </div>
        </Card>
      </div>

      {usingSample && (
        <div className="mb-4">
          <SampleDataNote>
            Daftar transaksi contoh. Endpoint daftar order organizer belum tersedia.
          </SampleDataNote>
        </div>
      )}

      <FilterBar
        chips={statusFilters.map((filter) => ({
          label: filter.label,
          href: `/organizer/transactions${filter.value ? `?status=${filter.value}` : ""}`,
          active: status === filter.value,
        }))}
        searchPlaceholder="Order, event, pembeli..."
        defaultValue={q}
        hidden={{ status }}
        className="mb-5"
      />

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Receipt className="h-6 w-6" />}
          title="Transaksi tidak ditemukan"
          description="Coba ubah filter status atau kata kunci. Transaksi baru akan muncul otomatis."
          action={
            <ButtonLink href="/organizer/transactions" size="sm">
              Reset filter
            </ButtonLink>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <TableShell>
            <table className="w-full min-w-[880px]">
              <thead className="bg-surface">
                <tr>
                  <th className="th">Order</th>
                  <th className="th">Event</th>
                  <th className="th">Pembeli</th>
                  <th className="th">Tanggal</th>
                  <th className="th">Tiket</th>
                  <th className="th">Total</th>
                  <th className="th">Status</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((order) => (
                  <tr key={order.id} className="table-row">
                    <td className="td font-mono text-xs">{order.id}</td>
                    <td className="td">
                      <Link
                        href={`/organizer/events/${order.eventId}`}
                        className="block max-w-52 truncate font-semibold text-navy-900 hover:text-navy-700"
                      >
                        {order.eventTitle}
                      </Link>
                    </td>
                    <td className="td">
                      <div className="text-sm font-semibold text-navy-900">
                        {order.customerName}
                      </div>
                      <div className="text-xs text-muted">{order.customerEmail}</div>
                    </td>
                    <td className="td text-xs text-muted">{formatDateTime(order.createdAt)}</td>
                    <td className="td text-sm">
                      {order.items.reduce((total, item) => total + item.qty, 0)}
                    </td>
                    <td className="td">
                      <Price value={order.total} />
                    </td>
                    <td className="td">
                      <StatusBadge value={order.status} map={orderStatusMeta} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableShell>
        </Card>
      )}
    </main>
  );
}
