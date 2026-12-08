"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BarChart3, Receipt, Ticket, TrendingUp, Wallet } from "lucide-react";
import { AreaChart } from "@/components/charts/area-chart";
import { DonutChart, type DonutSlice } from "@/components/charts/donut-chart";
import { HorizontalBarChart } from "@/components/charts/horizontal-bar-chart";
import { SampleDataNote } from "@/components/charts/sample-data-note";
import { useAuth } from "@/components/providers/auth-provider";
import { ButtonLink } from "@/components/ui/button-link";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { Price } from "@/components/ui/price";
import { StatTile } from "@/components/ui/stat-tile";
import { TableShell } from "@/components/ui/table-shell";
import { categoryMeta } from "@/lib/constants";
import { requireOrganizerId } from "@/lib/ownership";
import {
  sampleOrganizerCategoryRevenue,
  sampleOrganizerRevenueByEvent,
  sampleOrganizerSales,
} from "@/lib/sample-data";
import { formatRupiah, formatRupiahShort, sum } from "@/lib/utils";
import {
  getOrganizerAnalyticsSales,
  getOrganizerEvents,
  getOrganizerRevenueByEvent,
  getOrganizerStats,
  getOrganizerTransactions,
} from "@/services/organizerServices";
import type { EventWithStats } from "@/types/event";
import type { Order } from "@/types/order";

const monthLabel = (iso: string) =>
  new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric" }).format(new Date(iso));

const categoryColors = ["#2563eb", "#be123c", "#6d28d9", "#0f766e", "#c2410c", "#0f172a"];

export default function OrganizerReportsPage() {
  const { user, isLoading } = useAuth();
  const [stats, setStats] = useState<Awaited<ReturnType<typeof getOrganizerStats>> | null>(null);
  const [events, setEvents] = useState<EventWithStats[]>([]);
  const [revenueByEvent, setRevenueByEvent] = useState<
    Awaited<ReturnType<typeof getOrganizerRevenueByEvent>>
  >([]);
  const [transactions, setTransactions] = useState<Order[]>([]);
  const [sales, setSales] = useState<
    Awaited<ReturnType<typeof getOrganizerAnalyticsSales>>["series"]
  >([]);
  const [isDataLoading, setIsDataLoading] = useState(true);

  useEffect(() => {
    if (isLoading || !user) return;
    let active = true;
    const organizerId = requireOrganizerId(user);

    Promise.all([
      getOrganizerStats(organizerId),
      getOrganizerEvents(organizerId),
      getOrganizerRevenueByEvent(organizerId),
      getOrganizerTransactions(organizerId),
      getOrganizerAnalyticsSales({ groupBy: "month" }).catch(() => ({ series: [] })),
    ])
      .then(([summary, eventList, revenue, orderList, salesResponse]) => {
        if (!active) return;
        setStats(summary);
        setEvents(eventList);
        setRevenueByEvent(revenue);
        setTransactions(orderList);
        setSales(salesResponse.series);
      })
      .catch(() => {
        if (!active) return;
        setStats(null);
        setEvents([]);
        setRevenueByEvent([]);
        setTransactions([]);
        setSales([]);
      })
      .finally(() => {
        if (active) setIsDataLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isLoading, user]);

  if (isLoading || !user || isDataLoading || !stats) return null;

  const paidOrders = transactions.filter((order) => order.status === "paid");

  const monthly = new Map<string, { revenue: number; orders: number }>();
  for (const order of paidOrders) {
    const key = monthLabel(order.createdAt);
    const current = monthly.get(key) ?? { revenue: 0, orders: 0 };
    monthly.set(key, {
      revenue: current.revenue + order.total,
      orders: current.orders + 1,
    });
  }
  const monthlyRows = [...monthly.entries()].sort(
    (a, b) => new Date(`1 ${b[0]}`).getTime() - new Date(`1 ${a[0]}`).getTime(),
  );

  const salesPoints = sales.map((point) => ({
    label: formatDateMonth(point.date),
    value: point.revenue,
  }));
  const usingSampleTrend = monthlyRows.length === 0 && salesPoints.length === 0;
  const trendPoints = usingSampleTrend
    ? sampleOrganizerSales
    : monthlyRows.length > 0
      ? monthlyRows.map(([label, value]) => ({ label, value: value.revenue })).reverse()
      : salesPoints;

  const categoryRows = Object.keys(categoryMeta)
    .map((category) => {
      const matched = events.filter((event) => event.category === category);
      const revenue = revenueByEvent
        .filter((item) => matched.some((event) => event.id === item.eventId))
        .reduce((total, item) => total + item.revenue, 0);
      const tickets = revenueByEvent
        .filter((item) => matched.some((event) => event.id === item.eventId))
        .reduce((total, item) => total + item.tickets, 0);
      return { category, events: matched.length, revenue, tickets };
    })
    .filter((row) => row.events > 0);

  const categoryTotal = sum(categoryRows.map((row) => row.revenue));
  const usingSampleCategory = categoryTotal === 0;
  const categorySlices: DonutSlice[] = usingSampleCategory
    ? sampleOrganizerCategoryRevenue
    : categoryRows
        .filter((row) => row.revenue > 0)
        .map((row, index) => ({
          label: categoryMeta[row.category as keyof typeof categoryMeta]?.label ?? row.category,
          value: row.revenue,
          color: categoryColors[index % categoryColors.length],
        }));

  const hasRevenue = revenueByEvent.some((item) => item.revenue > 0);
  const revenueRows = hasRevenue
    ? revenueByEvent
        .slice()
        .sort((a, b) => b.revenue - a.revenue)
        .map((item) => ({
          id: item.eventId,
          label: (
            <Link
              href={`/organizer/events/${item.eventId}`}
              className="hover:text-navy-700"
            >
              {item.title}
            </Link>
          ),
          value: item.revenue,
          hint: `${item.tickets.toLocaleString("id-ID")} tiket terjual`,
        }))
    : sampleOrganizerRevenueByEvent.map((item, index) => ({
        id: `sample-${index}`,
        label: item.label,
        value: item.value,
        hint: "Data contoh",
      }));

  return (
    <main>
      <PageHeader
        kicker="Analitik"
        title="Laporan penjualan"
        subtitle="Ringkasan performa penjualan tiket dari seluruh event kamu."
        action={
          <ButtonLink href="/organizer/transactions" variant="outline" size="sm">
            <Receipt className="h-3.5 w-3.5" /> Lihat transaksi
          </ButtonLink>
        }
      />

      <div className="stat-grid mb-6">
        <StatTile
          label="Total pendapatan"
          value={formatRupiah(stats.revenue)}
          hint="Dari order lunas"
          icon={<TrendingUp className="h-4 w-4" />}
          tone="green"
        />
        <StatTile
          label="Tiket terjual"
          value={stats.ticketsSold.toLocaleString("id-ID")}
          hint={`${stats.totalEvents} event`}
          icon={<Ticket className="h-4 w-4" />}
        />
        <StatTile
          label="Transaksi lunas"
          value={stats.transactions}
          hint={`${stats.totalEvents} event aktif`}
          icon={<Receipt className="h-4 w-4" />}
          tone="gold"
        />
        <StatTile
          label="Rata-rata order"
          value={formatRupiah(stats.avgOrderValue)}
          hint="Per transaksi lunas"
          icon={<Wallet className="h-4 w-4" />}
          tone="blue"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <CardHeader
            title={
              <span className="flex flex-wrap items-center gap-2">
                Tren pendapatan
                {usingSampleTrend && <SampleDataNote />}
              </span>
            }
            description="Pendapatan dari order lunas per periode."
          />
          <div className="mt-4">
            <AreaChart
              data={trendPoints}
              tone="green"
              valueFormatter={formatRupiahShort}
              title="Tren pendapatan organizer"
            />
          </div>
        </Card>

        <Card className="p-5">
          <CardHeader
            title={
              <span className="flex flex-wrap items-center gap-2">
                Komposisi kategori
                {usingSampleCategory && <SampleDataNote />}
              </span>
            }
            description="Kontribusi pendapatan per kategori event."
          />
          <div className="mt-4">
            <DonutChart
              data={categorySlices}
              centerLabel="pendapatan"
              centerValue={formatRupiahShort(sum(categorySlices.map((slice) => slice.value)))}
              valueFormatter={formatRupiahShort}
            />
          </div>
        </Card>
      </div>

      <Card className="mt-6 p-5">
        <CardHeader
          title={
            <span className="flex flex-wrap items-center gap-2">
              Pendapatan per event
              {!hasRevenue && <SampleDataNote />}
            </span>
          }
          description={
            <>
              Total{" "}
              <Price value={sum(revenueByEvent.map((item) => item.revenue))} /> dari{" "}
              {revenueByEvent.length} event.
            </>
          }
        />
        <div className="mt-4">
          <HorizontalBarChart data={revenueRows} formatValue={formatRupiahShort} />
        </div>
      </Card>

      <Card className="mt-6 p-5">
        <CardHeader title="Performa per kategori" />
        {categoryRows.length === 0 ? (
          <EmptyState
            className="mt-4"
            icon={<BarChart3 className="h-6 w-6" />}
            title="Belum ada data kategori"
            description="Data kategori akan muncul setelah event kamu memiliki penjualan."
          />
        ) : (
          <div className="mt-3">
            <TableShell>
              <table className="w-full">
                <thead className="bg-surface">
                  <tr>
                    <th className="th">Kategori</th>
                    <th className="th text-right">Event</th>
                    <th className="th text-right">Tiket</th>
                    <th className="th text-right">Pendapatan</th>
                  </tr>
                </thead>
                <tbody>
                  {categoryRows.map((row) => (
                    <tr key={row.category} className="table-row">
                      <td className="td text-sm font-semibold">
                        {categoryMeta[row.category as keyof typeof categoryMeta]?.label ??
                          row.category}
                      </td>
                      <td className="td text-right text-sm">{row.events}</td>
                      <td className="td text-right text-sm">
                        {row.tickets.toLocaleString("id-ID")}
                      </td>
                      <td className="td text-right text-sm">
                        <Price value={row.revenue} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableShell>
          </div>
        )}
      </Card>
    </main>
  );
}

function formatDateMonth(iso: string) {
  return new Intl.DateTimeFormat("id-ID", { month: "short", year: "2-digit" }).format(
    new Date(iso),
  );
}
