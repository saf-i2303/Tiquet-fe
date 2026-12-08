"use client";

import { useEffect, useState } from "react";
import {
  Activity,
  ArrowRight,
  BadgeCheck,
  CalendarDays,
  Receipt,
  ShieldCheck,
  Ticket,
  Users,
  Wallet,
} from "lucide-react";
import { AreaChart } from "@/components/charts/area-chart";
import { DonutChart, type DonutSlice } from "@/components/charts/donut-chart";
import { HorizontalBarChart } from "@/components/charts/horizontal-bar-chart";
import { SampleDataNote } from "@/components/charts/sample-data-note";
import { TrendPill } from "@/components/dashboard/trend-pill";
import { QuickLinksCard } from "@/components/shared/quick-links-card";
import { StatusBadge } from "@/components/shared/status-badge";
import { Alert } from "@/components/ui/alert";
import { ButtonLink } from "@/components/ui/button-link";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { Price } from "@/components/ui/price";
import { StatTile } from "@/components/ui/stat-tile";
import { SummaryRow } from "@/components/ui/summary-row";
import { TableShell } from "@/components/ui/table-shell";
import {
  categoryMeta,
  eventStatusMeta,
  orderStatusMeta,
  organizerStatusMeta,
} from "@/lib/constants";
import { computeTrend, ratio, seriesTotal, summarizeFinance } from "@/lib/finance";
import {
  sampleAdminFinance,
  sampleAdminOrders,
  sampleCategoryShare,
  samplePlatformSales,
  samplePlatformTickets,
  sampleTopEvents,
  sampleTopOrganizerTickets,
} from "@/lib/sample-data";
import { formatDate, formatDateTime, formatRupiah, formatRupiahShort } from "@/lib/utils";
import {
  getAdminAnalyticsSales,
  getAuditLogs,
  getAllEvents,
  getAllOrders,
  getPayoutsList,
  getPendingOrganizers,
  getPlatformStats,
} from "@/services/adminServices";
import { getRefunds } from "@/services/refund.service";

const emptyStats = {
  totalUsers: 0,
  totalOrganizers: 0,
  pendingOrganizers: 0,
  publishedEvents: 0,
  pendingEvents: 0,
  grossRevenue: 0,
  ticketsSold: 0,
  transactions: 0,
  totalOrders: 0,
  checkedIn: 0,
};

const statusPalette: Record<string, string> = {
  paid: "#047857",
  pending: "#fbbf24",
  expired: "#94a3b8",
  cancelled: "#f87171",
};

const statusOrder = ["paid", "pending", "expired", "cancelled"] as const;
const categoryColors = ["#2563eb", "#be123c", "#6d28d9", "#0f766e", "#c2410c", "#0f172a"];

export default function AdminDashboardPage() {
  const [stats, setStats] = useState(emptyStats);
  const [pendingOrganizers, setPendingOrganizers] = useState<
    Awaited<ReturnType<typeof getPendingOrganizers>>
  >([]);
  const [allEvents, setAllEvents] = useState<Awaited<ReturnType<typeof getAllEvents>>>([]);
  const [orders, setOrders] = useState<Awaited<ReturnType<typeof getAllOrders>>>([]);
  const [payouts, setPayouts] = useState<Awaited<ReturnType<typeof getPayoutsList>>>([]);
  const [refunds, setRefunds] = useState<Awaited<ReturnType<typeof getRefunds>>>([]);
  const [logs, setLogs] = useState<Awaited<ReturnType<typeof getAuditLogs>>>([]);
  const [sales, setSales] = useState<
    Awaited<ReturnType<typeof getAdminAnalyticsSales>>["series"]
  >([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      getPlatformStats(),
      getPendingOrganizers(),
      getAllEvents(),
      getAllOrders(),
      getPayoutsList({ limit: 100 }).catch(() => []),
      getRefunds({ page: 1, limit: 100 }).catch(() => []),
      getAuditLogs(),
      getAdminAnalyticsSales({ groupBy: "day" }).catch(() => ({ series: [] })),
    ])
      .then(
        ([
          nextStats,
          nextPending,
          nextEvents,
          nextOrders,
          nextPayouts,
          nextRefunds,
          nextLogs,
          salesResponse,
        ]) => {
          if (!active) return;
          setStats(nextStats);
          setPendingOrganizers(nextPending);
          setAllEvents(nextEvents);
          setOrders(nextOrders);
          setPayouts(nextPayouts);
          setRefunds(nextRefunds);
          setLogs(nextLogs);
          setSales(salesResponse.series);
          setErrorMsg("");
        },
      )
      .catch(() => {
        if (!active) return;
        setErrorMsg("Gagal memuat data admin");
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const pendingEventList = allEvents
    .filter((event) => event.status === "pending")
    .slice(0, 5);

  // Endpoint daftar order platform belum tersedia; pakai contoh untuk pratinjau.
  const usingSampleOrders = orders.length === 0;
  const orderSource = usingSampleOrders ? sampleAdminOrders : orders;

  const orderStatusData: DonutSlice[] = statusOrder
    .map((status) => ({
      label: orderStatusMeta[status]?.label ?? status,
      value: orderSource.filter((order) => order.status === status).length,
      color: statusPalette[status],
    }))
    .filter((slice) => slice.value > 0);

  const usingSampleSales = sales.length === 0;
  const salesPoints = usingSampleSales
    ? samplePlatformSales
    : sales.map((point) => ({
        label: formatDate(point.date, { day: "numeric", month: "short" }),
        value: point.revenue,
      }));
  const ticketPoints = usingSampleSales
    ? samplePlatformTickets
    : sales.map((point) => ({
        label: formatDate(point.date, { day: "numeric", month: "short" }),
        value: point.tickets,
      }));

  const usingSampleRevenue = stats.grossRevenue === 0 && usingSampleSales;
  const headlineRevenue = usingSampleRevenue ? seriesTotal(samplePlatformSales) : stats.grossRevenue;
  const trend = computeTrend(salesPoints);

  const usingSamplePayouts = payouts.length === 0 && usingSampleRevenue;
  const finance = usingSamplePayouts
    ? {
        paid: sampleAdminFinance.paid,
        pending: sampleAdminFinance.pending,
        balance: Math.max(
          0,
          headlineRevenue - sampleAdminFinance.paid - sampleAdminFinance.pending,
        ),
      }
    : summarizeFinance(payouts, headlineRevenue);
  const payoutProgress = ratio(finance.paid + finance.pending, headlineRevenue);

  const usingSampleRefunds = refunds.length === 0 && usingSampleRevenue;
  const refundedTotal = usingSampleRefunds
    ? sampleAdminFinance.refunded
    : refunds
        .filter((refund) => refund.status === "refunded")
        .reduce((total, refund) => total + refund.amount, 0);
  const pendingRefundCount = refunds.filter(
    (refund) => refund.status === "requested" || refund.status === "approved",
  ).length;

  const checkInRate = ratio(stats.checkedIn, stats.ticketsSold);

  const categoryCounts = new Map<string, number>();
  for (const event of allEvents) {
    categoryCounts.set(event.category, (categoryCounts.get(event.category) ?? 0) + 1);
  }
  const categoryData: DonutSlice[] = Object.keys(categoryMeta)
    .map((category, index) => ({
      label: categoryMeta[category as keyof typeof categoryMeta].label,
      value: categoryCounts.get(category) ?? 0,
      color: categoryColors[index % categoryColors.length],
    }))
    .filter((slice) => slice.value > 0);
  const usingSampleCategory = categoryData.length === 0;
  const categoryChartData = usingSampleCategory ? sampleCategoryShare : categoryData;

  const topEvents = allEvents
    .slice()
    .sort((a, b) => b.totalSold - a.totalSold)
    .slice(0, 6)
    .map((event) => ({
      id: event.id,
      label: event.title,
      value: event.totalSold,
      hint: event.organizerName,
    }));
  const topEventRows =
    topEvents.length > 0
      ? topEvents
      : sampleTopEvents.map((item, index) => ({
          id: `sample-${index}`,
          label: item.label,
          value: item.value,
          hint: "Data contoh",
        }));
  const usingSampleTopEvents = topEvents.length === 0;

  const organizerCounts = new Map<string, number>();
  for (const event of allEvents) {
    organizerCounts.set(
      event.organizerName,
      (organizerCounts.get(event.organizerName) ?? 0) + event.totalSold,
    );
  }
  const topOrganizers = [...organizerCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([name, value], index) => ({
      id: `organizer-${index}`,
      label: name,
      value,
      hint: "tiket terjual",
    }));
  const usingSampleTopOrganizers =
    topOrganizers.length === 0 || topOrganizers.every((item) => item.value === 0);
  const organizerChartData = usingSampleTopOrganizers
    ? sampleTopOrganizerTickets.map((item, index) => ({
        id: `sample-organizer-${index}`,
        label: item.label,
        value: item.value,
        hint: "Data contoh",
      }))
    : topOrganizers;

  return (
    <main>
      {isLoading && (
        <Alert tone="info" className="mb-4">
          Memuat data...
        </Alert>
      )}
      {errorMsg && (
        <Alert tone="danger" className="mb-4">
          {errorMsg}
        </Alert>
      )}

      <PageHeader
        kicker="Control center"
        title="Dashboard super admin"
        subtitle="Pantau pendapatan platform, penjualan tiket, dan antrean moderasi."
        action={
          <ButtonLink href="/admin/events" size="sm">
            <ShieldCheck className="h-4 w-4" /> Moderasi event
          </ButtonLink>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <Card className="p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="eyebrow text-muted">Pendapatan platform</p>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <span className="font-display text-3xl font-bold tracking-tight text-navy-900 sm:text-4xl">
                  {formatRupiah(headlineRevenue)}
                </span>
                <TrendPill value={trend} suffix="vs paruh awal" />
                {usingSampleRevenue && <SampleDataNote>Data contoh</SampleDataNote>}
              </div>
              <p className="body-copy mt-1 text-muted">
                GMV dari seluruh order lunas lintas organizer.
              </p>
            </div>
            <ButtonLink href="/admin/transactions" variant="outline" size="sm">
              Semua transaksi <ArrowRight className="h-3 w-3" />
            </ButtonLink>
          </div>

          <div className="mt-5">
            <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
              <span className="type-label text-navy-900">GMV harian</span>
              {usingSampleSales && <SampleDataNote />}
            </div>
            <AreaChart
              data={salesPoints}
              tone="green"
              valueFormatter={formatRupiahShort}
              title="GMV platform harian"
            />
          </div>
        </Card>

        <Card className="flex flex-col p-5">
          <CardHeader
            title="Ringkasan keuangan"
            description="Pendapatan, pencairan, dan refund platform."
            action={
              <ButtonLink href="/admin/payouts" variant="ghost" size="sm">
                Kelola
              </ButtonLink>
            }
          />

          <div className="mt-4 space-y-3">
            <SummaryRow label="GMV platform">
              <Price value={headlineRevenue} />
            </SummaryRow>
            <SummaryRow label="Dana dicairkan">
              <Price value={finance.paid} />
            </SummaryRow>
            <SummaryRow label="Menunggu pencairan">
              <Price value={finance.pending} />
            </SummaryRow>
            <SummaryRow label="Refund selesai">
              <Price value={refundedTotal} />
            </SummaryRow>
            <div className="dashed-rule" />
            <SummaryRow label="Estimasi dana tersedia" strong>
              <Price value={finance.balance} />
            </SummaryRow>
          </div>

          <div className="mt-auto pt-5">
            <div className="mb-1.5 flex items-center justify-between text-xs text-muted">
              <span>Dana diajukan</span>
              <span className="font-semibold text-navy-900">{payoutProgress}%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-navy-900/10">
              <div
                className="h-full rounded-full bg-success"
                style={{ width: `${payoutProgress}%` }}
              />
            </div>
            {(usingSamplePayouts || usingSampleRefunds) ? (
              <div className="mt-3 flex flex-wrap gap-2">
                {usingSamplePayouts && <SampleDataNote>Pencairan contoh</SampleDataNote>}
                {usingSampleRefunds && <SampleDataNote>Refund contoh</SampleDataNote>}
              </div>
            ) : (
              <p className="mt-3 text-xs text-muted">
                {pendingRefundCount} pengajuan refund masih perlu ditinjau.
              </p>
            )}
          </div>
        </Card>
      </div>

      <div className="stat-grid mt-4">
        <StatTile
          label="Tiket terjual"
          value={stats.ticketsSold.toLocaleString("id-ID")}
          hint={`${checkInRate}% sudah check-in`}
          icon={<Ticket className="h-4 w-4" />}
        />
        <StatTile
          label="Order lunas"
          value={stats.transactions.toLocaleString("id-ID")}
          hint={`${stats.totalOrders.toLocaleString("id-ID")} total order`}
          icon={<Receipt className="h-4 w-4" />}
          tone="green"
        />
        <StatTile
          label="Pengguna"
          value={stats.totalUsers.toLocaleString("id-ID")}
          hint={`${stats.totalOrganizers} organizer`}
          icon={<Users className="h-4 w-4" />}
          tone="blue"
        />
        <StatTile
          label="Event tayang"
          value={stats.publishedEvents}
          hint={`${stats.pendingEvents} menunggu moderasi`}
          icon={<CalendarDays className="h-4 w-4" />}
          tone="gold"
        />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <CardHeader
            title={
              <span className="flex flex-wrap items-center gap-2">
                Status order
                {usingSampleOrders && <SampleDataNote>Data contoh</SampleDataNote>}
              </span>
            }
            description="Komposisi transaksi seluruh platform."
          />
          <div className="mt-4">
            <DonutChart
              data={orderStatusData}
              centerLabel="order"
              centerValue={orderSource.length.toLocaleString("id-ID")}
              valueFormatter={(value) => `${value.toLocaleString("id-ID")} order`}
            />
          </div>
        </Card>

        <Card className="p-5">
          <CardHeader
            title={
              <span className="flex flex-wrap items-center gap-2">
                Distribusi kategori
                {usingSampleCategory && <SampleDataNote />}
              </span>
            }
            description="Jumlah event per kategori."
          />
          <div className="mt-4">
            <DonutChart data={categoryChartData} centerLabel="event" />
          </div>
        </Card>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <CardHeader
            title={
              <span className="flex flex-wrap items-center gap-2">
                Event paling laris
                {usingSampleTopEvents && <SampleDataNote />}
              </span>
            }
            description="Enam event dengan tiket terjual terbanyak."
          />
          <div className="mt-4">
            <HorizontalBarChart
              data={topEventRows}
              formatValue={(value) => `${value.toLocaleString("id-ID")} tiket`}
            />
          </div>
        </Card>

        <Card className="p-5">
          <CardHeader
            title={
              <span className="flex flex-wrap items-center gap-2">
                Organizer teratas
                {usingSampleTopOrganizers && <SampleDataNote />}
              </span>
            }
            description="Organizer dengan tiket terjual terbanyak."
          />
          <div className="mt-4">
            <HorizontalBarChart
              data={organizerChartData}
              formatValue={(value) => `${value.toLocaleString("id-ID")} tiket`}
            />
          </div>
        </Card>
      </div>

      <Card className="mt-6 p-5">
        <CardHeader
          title={
            <span className="flex flex-wrap items-center gap-2">
              Penjualan tiket harian
              {usingSampleSales && <SampleDataNote />}
            </span>
          }
          description="Jumlah tiket terjual per hari di seluruh platform."
        />
        <div className="mt-4">
          <AreaChart data={ticketPoints} tone="blue" title="Penjualan tiket platform" />
        </div>
      </Card>

      <QuickLinksCard
        className="my-6"
        items={[
          {
            href: "/admin/organizers",
            label: "Verifikasi EO",
            icon: <BadgeCheck className="h-4 w-4" />,
          },
          {
            href: "/admin/events",
            label: "Moderasi event",
            icon: <ShieldCheck className="h-4 w-4" />,
          },
          {
            href: "/admin/payouts",
            label: "Proses pencairan dana",
            icon: <Wallet className="h-4 w-4" />,
          },
        ]}
      />

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="section-stack">
          <Card className="overflow-hidden">
            <CardHeader
              title="Antrean verifikasi organizer"
              className="p-4"
              action={
                <ButtonLink href="/admin/organizers" variant="ghost" size="sm">
                  Lihat semua <ArrowRight className="h-3.5 w-3.5" />
                </ButtonLink>
              }
            />
            {pendingOrganizers.length === 0 ? (
              <EmptyState title="Tidak ada pengajuan verifikasi baru." className="m-4" />
            ) : (
              <div className="divide-y divide-line border-t border-line">
                {pendingOrganizers.map((organizer) => (
                  <div
                    key={organizer.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-navy-900">
                        {organizer.name}
                      </div>
                      <div className="text-xs text-muted">
                        {organizer.ownerName} · {organizer.city} · diajukan{" "}
                        {formatDate(organizer.joinedAt, { dateStyle: "medium" })}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge value={organizer.status} map={organizerStatusMeta} />
                      <ButtonLink
                        href={`/admin/organizers/${organizer.id}`}
                        variant="outline"
                        size="sm"
                      >
                        Review
                      </ButtonLink>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="overflow-hidden">
            <CardHeader
              title="Event menunggu moderasi"
              className="p-4"
              action={
                <ButtonLink href="/admin/events" variant="ghost" size="sm">
                  Lihat semua <ArrowRight className="h-3.5 w-3.5" />
                </ButtonLink>
              }
            />
            {pendingEventList.length === 0 ? (
              <EmptyState title="Tidak ada event yang menunggu." className="m-4" />
            ) : (
              <div className="divide-y divide-line border-t border-line">
                {pendingEventList.map((event) => (
                  <div
                    key={event.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-navy-900">{event.title}</div>
                      <div className="text-xs text-muted">
                        {event.organizerName} · {event.venue} ·{" "}
                        {formatDate(event.date, { dateStyle: "medium" })}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge value={event.status} map={eventStatusMeta} />
                      <ButtonLink
                        href={`/admin/events/${event.id}`}
                        variant="outline"
                        size="sm"
                      >
                        Review
                      </ButtonLink>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="overflow-hidden">
            <CardHeader
              title={
                <span className="flex flex-wrap items-center gap-2">
                  Transaksi terbaru
                  {usingSampleOrders && <SampleDataNote />}
                </span>
              }
              className="p-4"
              action={
                <ButtonLink href="/admin/transactions" variant="ghost" size="sm">
                  Lihat semua <ArrowRight className="h-3.5 w-3.5" />
                </ButtonLink>
              }
            />
            <TableShell>
              <table className="w-full min-w-[720px]">
                <thead className="bg-surface">
                  <tr>
                    <th className="th">Order</th>
                    <th className="th">Event</th>
                    <th className="th">Pembeli</th>
                    <th className="th">Total</th>
                    <th className="th">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {orderSource.slice(0, 5).map((order) => (
                    <tr key={order.id} className="table-row">
                      <td className="td font-mono text-xs">{order.id}</td>
                      <td className="td">
                        <div className="max-w-48 truncate text-sm">{order.eventTitle}</div>
                      </td>
                      <td className="td text-xs">{order.customerName}</td>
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
        </div>

        <aside className="section-stack">
          <section className="card p-5">
            <CardHeader
              title={
                <span className="flex items-center gap-2">
                  <Activity className="h-4 w-4 text-navy-600" /> Aktivitas terbaru
                </span>
              }
            />
            <ol className="mt-3 space-y-3">
              {logs.slice(0, 5).map((log) => (
                <li key={log.id} className="border-l-2 border-line pl-3">
                  <div className="text-sm font-semibold text-navy-900">{log["action"]}</div>
                  <div className="text-xs text-muted">{log.target}</div>
                  <div className="mt-0.5 text-xs text-muted">
                    {log.actor} · {formatDateTime(log.at)}
                  </div>
                </li>
              ))}
            </ol>
            <ButtonLink
              href="/admin/activity"
              variant="outline"
              size="sm"
              className="mt-4 w-full"
            >
              Lihat semua aktivitas
            </ButtonLink>
          </section>

          <section className="card p-5">
            <CardHeader
              title={
                <span className="flex items-center gap-2">
                  <Receipt className="h-4 w-4 text-gold-600" /> Aksi cepat
                </span>
              }
            />
            <div className="mt-3 grid gap-2">
              <ButtonLink
                href="/admin/users"
                variant="outline"
                size="sm"
                className="w-full justify-start"
              >
                <Users className="h-3.5 w-3.5" /> Kelola pengguna
              </ButtonLink>
              <ButtonLink
                href="/admin/organizers"
                variant="outline"
                size="sm"
                className="w-full justify-start"
              >
                <BadgeCheck className="h-3.5 w-3.5" /> Verifikasi organizer
              </ButtonLink>
              <ButtonLink
                href="/admin/payouts"
                variant="outline"
                size="sm"
                className="w-full justify-start"
              >
                <Wallet className="h-3.5 w-3.5" /> Proses pencairan dana
              </ButtonLink>
              <ButtonLink
                href="/admin/settings"
                variant="outline"
                size="sm"
                className="w-full justify-start"
              >
                <ShieldCheck className="h-3.5 w-3.5" /> Atur kebijakan platform
              </ButtonLink>
            </div>
          </section>
        </aside>
      </div>
    </main>
  );
}
