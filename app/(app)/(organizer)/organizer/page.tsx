"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  Banknote,
  BarChart3,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  ChevronRight,
  Clock,
  Coins,
  LayoutDashboard,
  PieChart,
  Plus,
  Receipt,
  Ticket,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import { AreaChart } from "@/components/charts/area-chart";
import { DonutChart, type DonutSlice } from "@/components/charts/donut-chart";
import { HorizontalBarChart } from "@/components/charts/horizontal-bar-chart";
import { SampleDataNote } from "@/components/charts/sample-data-note";
import { TrendPill } from "@/components/dashboard/trend-pill";
import { useAuth } from "@/components/providers/auth-provider";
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
import { eventStatusMeta, orderStatusMeta, organizerStatusMeta } from "@/lib/constants";
import { computeTrend, ratio, seriesTotal, summarizeFinance } from "@/lib/finance";
import { requireOrganizerId } from "@/lib/ownership";
import {
  sampleOrganizerFinance,
  sampleOrganizerOrders,
  sampleOrganizerRevenueByEvent,
  sampleOrganizerSales,
  sampleOrganizerTickets,
} from "@/lib/sample-data";
import { formatDate, formatDateTime, formatRupiah, formatRupiahShort } from "@/lib/utils";
import {
  getOrganizer,
  getOrganizerAnalyticsSales,
  getOrganizerEvents,
  getOrganizerPayouts,
  getOrganizerRevenueByEvent,
  getOrganizerStats,
  getOrganizerTransactions,
} from "@/services/organizerServices";
import type { EventWithStats } from "@/types/event";
import type { Order } from "@/types/order";
import type { Organizer } from "@/types/organizer";
import type { OrganizerPayoutRecord } from "@/services/organizerServices";

const statusPalette: Record<string, string> = {
  paid: "#047857",
  pending: "#fbbf24",
  expired: "#94a3b8",
  cancelled: "#f87171",
};

const statusOrder = ["paid", "pending", "expired", "cancelled"] as const;

/** Judul kartu dengan ikon berwarna agar tiap section mudah dipindai. */
function SectionTitle({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-control bg-navy-900/5 text-navy-700">
        {icon}
      </span>
      <span className="min-w-0">{children}</span>
    </span>
  );
}

/** Label ringkasan dengan ikon kecil di kiri. */
function RowLabel({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="text-navy-600">{icon}</span>
      {children}
    </span>
  );
}

export default function OrganizerDashboardPage() {
  const { user, isLoading } = useAuth();
  const [organizer, setOrganizer] = useState<Organizer | undefined>();
  const [stats, setStats] = useState<Awaited<ReturnType<typeof getOrganizerStats>> | null>(null);
  const [events, setEvents] = useState<EventWithStats[]>([]);
  const [transactions, setTransactions] = useState<Order[]>([]);
  const [payouts, setPayouts] = useState<OrganizerPayoutRecord[]>([]);
  const [now] = useState(() => Date.now());
  const [revenueByEvent, setRevenueByEvent] = useState<
    Awaited<ReturnType<typeof getOrganizerRevenueByEvent>>
  >([]);
  const [sales, setSales] = useState<
    Awaited<ReturnType<typeof getOrganizerAnalyticsSales>>["series"]
  >([]);
  const [isDataLoading, setIsDataLoading] = useState(true);

  useEffect(() => {
    if (isLoading || !user) return;
    let active = true;
    const organizerId = requireOrganizerId(user);

    Promise.all([
      getOrganizer(organizerId),
      getOrganizerStats(organizerId),
      getOrganizerEvents(organizerId),
      getOrganizerTransactions(organizerId),
      getOrganizerPayouts(organizerId, { limit: 100 }).catch(() => []),
      getOrganizerRevenueByEvent(organizerId),
      getOrganizerAnalyticsSales({ groupBy: "day" }).catch(() => ({ series: [] })),
    ])
      .then(([profile, summary, eventList, orderList, payoutList, revenue, salesResponse]) => {
        if (!active) return;
        setOrganizer(profile);
        setStats(summary);
        setEvents(eventList);
        setTransactions(orderList);
        setPayouts(payoutList);
        setRevenueByEvent(revenue);
        setSales(salesResponse.series);
      })
      .catch(() => {
        if (!active) return;
        setOrganizer(undefined);
        setStats(null);
        setEvents([]);
        setTransactions([]);
        setPayouts([]);
        setRevenueByEvent([]);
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

  // Order listing endpoint belum ada; gunakan data contoh sebagai pratinjau UI.
  const usingSampleOrders = transactions.length === 0;
  const orderSource = usingSampleOrders ? sampleOrganizerOrders : transactions;

  const orderStatusData: DonutSlice[] = statusOrder
    .map((status) => ({
      label: orderStatusMeta[status]?.label ?? status,
      value: orderSource.filter((order) => order.status === status).length,
      color: statusPalette[status],
    }))
    .filter((slice) => slice.value > 0);

  const usingSampleSales = sales.length === 0;
  const salesPoints = usingSampleSales
    ? sampleOrganizerSales
    : sales.map((point) => ({
        label: formatDate(point.date, { day: "numeric", month: "short" }),
        value: point.revenue,
      }));
  const ticketPoints = usingSampleSales
    ? sampleOrganizerTickets
    : sales.map((point) => ({
        label: formatDate(point.date, { day: "numeric", month: "short" }),
        value: point.tickets,
      }));

  // Bila analytics belum mengirim angka, tampilkan deret contoh agar board tetap terbaca.
  const usingSampleRevenue = stats.revenue === 0 && usingSampleSales;
  const headlineRevenue = usingSampleRevenue ? seriesTotal(sampleOrganizerSales) : stats.revenue;
  const trend = computeTrend(salesPoints);

  const usingSampleFinance = payouts.length === 0 && usingSampleRevenue;
  const finance = usingSampleFinance
    ? {
        paid: sampleOrganizerFinance.paid,
        pending: sampleOrganizerFinance.pending,
        balance: Math.max(
          0,
          headlineRevenue - sampleOrganizerFinance.paid - sampleOrganizerFinance.pending,
        ),
      }
    : summarizeFinance(payouts, headlineRevenue);
  const payoutProgress = ratio(finance.paid + finance.pending, headlineRevenue);

  const totalQuota = events.reduce((total, event) => total + event.totalQuota, 0);
  const upcomingEvents = events.filter(
    (event) => new Date(event.date).getTime() >= now,
  ).length;
  const checkInRate = ratio(stats.checkedIn, stats.ticketsSold);

  const hasRevenue = revenueByEvent.some((item) => item.revenue > 0);
  const revenueRows = hasRevenue
    ? revenueByEvent
        .slice()
        .sort((a, b) => b.revenue - a.revenue)
        .slice(0, 6)
        .map((item) => ({
          id: item.eventId,
          label: item.title,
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
        kicker={
          <span className="inline-flex items-center gap-1.5">
            <LayoutDashboard className="h-3.5 w-3.5" aria-hidden="true" /> Organizer
          </span>
        }
        title={`Halo, ${user.name.split(" ")[0]}!`}
        subtitle="Pantau penghasilan, penjualan tiket, dan pencairan dana dari satu tempat."
        action={
          <ButtonLink href="/organizer/events/new" size="sm">
            <Plus className="h-4 w-4" /> Buat event
          </ButtonLink>
        }
      />

      <div className="space-y-6">
        {organizer && organizer.status !== "verified" && (
          <Alert tone="warning">
            Status organizer kamu:{" "}
            <StatusBadge value={organizer.status} map={organizerStatusMeta} />. Lengkapi
            verifikasi agar event bisa tayang.{" "}
            <Link href="/organizer/verification" className="font-semibold underline">
              Cek verifikasi
            </Link>
          </Alert>
        )}

        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] lg:gap-6">
          <Card className="relative overflow-hidden p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="grid h-8 w-8 place-items-center rounded-control bg-success-soft text-success">
                    <Wallet className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <p className="eyebrow text-muted">Penghasilan</p>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <span className="font-display text-3xl font-bold tracking-tight text-navy-900 sm:text-4xl">
                    {formatRupiah(headlineRevenue)}
                  </span>
                  <TrendPill value={trend} suffix="vs paruh awal" />
                  {usingSampleRevenue && <SampleDataNote>Data contoh</SampleDataNote>}
                </div>
                <p className="body-copy mt-1 text-muted">
                  Total pendapatan dari order lunas di semua event.
                </p>
              </div>
              <ButtonLink href="/organizer/reports" variant="outline" size="sm">
                Laporan lengkap <ArrowRight className="h-3 w-3" />
              </ButtonLink>
            </div>

            <div className="mt-6">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <span className="type-label flex items-center gap-1.5 text-navy-900">
                  <TrendingUp className="h-4 w-4 text-navy-600" aria-hidden="true" />
                  Tren pendapatan
                </span>
                {usingSampleSales && <SampleDataNote />}
              </div>
              <AreaChart
                data={salesPoints}
                tone="green"
                valueFormatter={formatRupiahShort}
                title="Tren pendapatan harian organizer"
              />
            </div>
          </Card>

          <Card className="flex flex-col p-5 sm:p-6">
            <CardHeader
              title={
                <SectionTitle icon={<Banknote className="h-4 w-4" aria-hidden="true" />}>
                  Ringkasan pencairan
                </SectionTitle>
              }
              description="Dana yang sudah cair dan yang masih diproses."
              action={
                <ButtonLink href="/organizer/payouts" variant="ghost" size="sm">
                  Kelola
                </ButtonLink>
              }
            />

            <div className="mt-5 space-y-3.5">
              <SummaryRow
                label={
                  <RowLabel icon={<TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />}>
                    Total pendapatan
                  </RowLabel>
                }
              >
                <Price value={headlineRevenue} />
              </SummaryRow>
              <SummaryRow
                label={
                  <RowLabel icon={<CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}>
                    Sudah dicairkan
                  </RowLabel>
                }
              >
                <Price value={finance.paid} />
              </SummaryRow>
              <SummaryRow
                label={
                  <RowLabel icon={<Clock className="h-3.5 w-3.5" aria-hidden="true" />}>
                    Menunggu pencairan
                  </RowLabel>
                }
              >
                <Price value={finance.pending} />
              </SummaryRow>
              <div className="dashed-rule" />
              <SummaryRow
                label={
                  <RowLabel icon={<Coins className="h-3.5 w-3.5" aria-hidden="true" />}>
                    Estimasi saldo
                  </RowLabel>
                }
                strong
              >
                <Price value={finance.balance} />
              </SummaryRow>
            </div>

            <div className="mt-auto pt-6">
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
              {usingSampleFinance ? (
                <div className="mt-3">
                  <SampleDataNote>Data contoh</SampleDataNote>
                </div>
              ) : (
                <p className="mt-3 text-xs text-muted">
                  Estimasi saldo = pendapatan dikurangi dana yang sudah atau menunggu cair.
                </p>
              )}
            </div>
          </Card>
        </div>

        <div className="stat-grid">
          <StatTile
            label="Event aktif"
            value={stats.activeEvents}
            hint={`${stats.totalEvents} total · ${upcomingEvents} mendatang`}
            icon={<CalendarDays className="h-4 w-4" />}
            tone="gold"
          />
          <StatTile
            label="Tiket terjual"
            value={stats.ticketsSold.toLocaleString("id-ID")}
            hint={
              totalQuota > 0
                ? `${ratio(stats.ticketsSold, totalQuota)}% dari ${totalQuota.toLocaleString("id-ID")} kuota`
                : "Dari order lunas"
            }
            icon={<Ticket className="h-4 w-4" />}
          />
          <StatTile
            label="Check-in"
            value={stats.checkedIn.toLocaleString("id-ID")}
            hint={`${checkInRate}% dari tiket terjual`}
            icon={<Users className="h-4 w-4" />}
            tone="blue"
          />
          <StatTile
            label="Rata-rata order"
            value={<Price value={stats.avgOrderValue} />}
            hint={`${stats.transactions} order lunas`}
            icon={<Wallet className="h-4 w-4" />}
            tone="green"
          />
        </div>

        <div className="grid gap-4 lg:grid-cols-2 lg:gap-6">
          <Card className="p-5 sm:p-6">
            <CardHeader
              title={
                <SectionTitle icon={<Ticket className="h-4 w-4" aria-hidden="true" />}>
                  <span className="flex flex-wrap items-center gap-2">
                    Penjualan tiket
                    {usingSampleSales && <SampleDataNote />}
                  </span>
                </SectionTitle>
              }
              description="Jumlah tiket terjual per periode."
            />
            <div className="mt-5">
              <AreaChart
                data={ticketPoints}
                tone="blue"
                title="Penjualan tiket organizer"
              />
            </div>
          </Card>

          <Card className="p-5 sm:p-6">
            <CardHeader
              title={
                <SectionTitle icon={<PieChart className="h-4 w-4" aria-hidden="true" />}>
                  <span className="flex flex-wrap items-center gap-2">
                    Status order
                    {usingSampleOrders && <SampleDataNote>Data contoh</SampleDataNote>}
                  </span>
                </SectionTitle>
              }
              description="Komposisi transaksi berdasarkan status."
            />
            <div className="mt-5">
              <DonutChart
                data={orderStatusData}
                centerLabel="order"
                centerValue={orderSource.length.toLocaleString("id-ID")}
                valueFormatter={(value) => `${value.toLocaleString("id-ID")} order`}
              />
            </div>
          </Card>
        </div>

        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-6">
          <Card className="p-5 sm:p-6">
            <CardHeader
              title={
                <SectionTitle icon={<BarChart3 className="h-4 w-4" aria-hidden="true" />}>
                  <span className="flex flex-wrap items-center gap-2">
                    Pendapatan per event
                    {!hasRevenue && <SampleDataNote />}
                  </span>
                </SectionTitle>
              }
              description="Enam event dengan kontribusi pendapatan terbesar."
            />
            <div className="mt-5">
              <HorizontalBarChart data={revenueRows} formatValue={formatRupiahShort} />
            </div>
          </Card>

          <aside className="section-stack">
            <QuickLinksCard
              items={[
                {
                  href: "/organizer/events/new",
                  label: "Buat event baru",
                  icon: <Plus className="h-4 w-4" />,
                },
                {
                  href: "/organizer/verification",
                  label: "Verifikasi organizer",
                  icon: <BadgeCheck className="h-4 w-4" />,
                },
                {
                  href: "/organizer/payouts",
                  label: "Ajukan pencairan",
                  icon: <Wallet className="h-4 w-4" />,
                },
              ]}
            />

            <Card className="p-5 sm:p-6">
              <CardHeader
                title={
                  <SectionTitle icon={<CalendarDays className="h-4 w-4" aria-hidden="true" />}>
                    Event terbaru
                  </SectionTitle>
                }
                action={
                  <ButtonLink href="/organizer/events" variant="ghost" size="sm">
                    Semua
                  </ButtonLink>
                }
              />
              <div className="mt-4 space-y-2">
                {events.slice(0, 3).map((event) => (
                  <Link
                    key={event.id}
                    href={`/organizer/events/${event.id}`}
                    className="group flex items-center justify-between gap-3 rounded-control border border-line p-3 transition hover:border-navy-900/25 hover:bg-canvas"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-navy-900">
                        {event.title}
                      </div>
                      <div className="mt-1 flex items-center gap-1.5 text-xs text-muted">
                        <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                        {formatDate(event.date, {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <StatusBadge value={event.status} map={eventStatusMeta} />
                      <ChevronRight
                        className="h-4 w-4 text-muted transition group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </div>
                  </Link>
                ))}
                {events.length === 0 && (
                  <EmptyState
                    title="Belum ada event"
                    description="Mulai dengan membuat event pertama kamu."
                    icon={<CalendarPlus className="h-5 w-5" />}
                    action={
                      <ButtonLink href="/organizer/events/new" size="sm">
                        <Plus className="h-3.5 w-3.5" /> Buat event
                      </ButtonLink>
                    }
                    className="py-8"
                  />
                )}
              </div>
            </Card>
          </aside>
        </div>

        <Card className="overflow-hidden">
          <div className="p-5 sm:p-6">
            <CardHeader
              title={
                <SectionTitle icon={<Receipt className="h-4 w-4" aria-hidden="true" />}>
                  <span className="flex flex-wrap items-center gap-2">
                    Transaksi terbaru
                    {usingSampleOrders && <SampleDataNote />}
                  </span>
                </SectionTitle>
              }
              action={
                <ButtonLink href="/organizer/transactions" variant="ghost" size="sm">
                  Lihat semua <ArrowRight className="h-3 w-3" />
                </ButtonLink>
              }
            />
          </div>
          <TableShell>
            <table className="w-full min-w-[760px]">
              <thead className="bg-surface">
                <tr>
                  <th className="th">Order</th>
                  <th className="th">Event</th>
                  <th className="th">Pembeli</th>
                  <th className="th">Tanggal</th>
                  <th className="th">Total</th>
                  <th className="th">Status</th>
                </tr>
              </thead>
              <tbody>
                {orderSource.slice(0, 5).map((order) => (
                  <tr key={order.id} className="table-row">
                    <td className="td font-mono text-xs">{order.id}</td>
                    <td className="td">
                      <div className="max-w-52 truncate">{order.eventTitle}</div>
                    </td>
                    <td className="td text-xs">{order.customerName}</td>
                    <td className="td text-xs text-muted">{formatDateTime(order.createdAt)}</td>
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
    </main>
  );
}
