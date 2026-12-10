"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { Receipt, Ticket, TrendingUp, Wallet } from "lucide-react";
import { AreaChart } from "@/components/charts/area-chart";
import { DonutChart, type DonutSlice } from "@/components/charts/donut-chart";
import { SampleDataNote } from "@/components/charts/sample-data-note";
import { StatusBadge } from "@/components/shared/status-badge";
import { Alert } from "@/components/ui/alert";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterBar } from "@/components/ui/filter-bar";
import { PageHeader } from "@/components/ui/page-header";
import { Price } from "@/components/ui/price";
import { StatTile } from "@/components/ui/stat-tile";
import { TableShell } from "@/components/ui/table-shell";
import { orderStatusMeta } from "@/lib/constants";
import { sampleAdminOrders } from "@/lib/sample-data";
import { formatDate, formatDateTime, formatRupiah, formatRupiahShort } from "@/lib/utils";
import {
  getAdminAnalyticsOverview,
  getAdminAnalyticsSales,
  getAllOrders,
} from "@/services/adminServices";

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

export default function AdminTransactionsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string }>;
}) {
  const { status = "", q = "" } = use(searchParams);
  const [orders, setOrders] = useState<Awaited<ReturnType<typeof getAllOrders>>>([]);
  const [sales, setSales] = useState<
    Awaited<ReturnType<typeof getAdminAnalyticsSales>>["series"]
  >([]);
  const [overview, setOverview] = useState<
    Awaited<ReturnType<typeof getAdminAnalyticsOverview>> | null
  >(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      getAllOrders(),
      getAdminAnalyticsSales({ groupBy: "day" }).catch(() => ({ series: [] })),
      getAdminAnalyticsOverview().catch(() => null),
    ])
      .then(([data, salesResponse, overviewData]) => {
        if (!active) return;
        setOrders(data);
        setSales(salesResponse.series);
        setOverview(overviewData);
        setErrorMsg("");
      })
      .catch(() => {
        if (!active) return;
        setOrders([]);
        setSales([]);
        setOverview(null);
        setErrorMsg("Gagal memuat data admin");
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Endpoint daftar order admin belum tersedia; tabel memakai data contoh.
  const usingSample = orders.length === 0;
  const source = usingSample ? sampleAdminOrders : orders;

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

  // Angka ringkasan memakai overview analytics; jumlah order belum punya list endpoint.
  const gmv = overview?.revenue ?? 0;
  const totalTransactions = overview?.orders ?? source.length;
  const tickets = overview?.tickets_sold ?? 0;
  const pending = overview
    ? Math.max(0, overview.orders - overview.paid_orders)
    : source.filter((order) => order.status === "pending").length;

  const statusData: DonutSlice[] = statusOrder
    .map((key) => ({
      label: orderStatusMeta[key]?.label ?? key,
      value: source.filter((order) => order.status === key).length,
      color: statusPalette[key],
    }))
    .filter((slice) => slice.value > 0);

  const salesPoints = sales.map((point) => ({
    label: formatDate(point.date, { day: "numeric", month: "short" }),
    value: point.revenue,
  }));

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
        kicker="Keuangan platform"
        title="Transaksi"
        subtitle="Pantau seluruh transaksi lintas organizer dan status pembayarannya."
      />

      <div className="stat-grid mb-6">
        <StatTile
          label="GMV lunas"
          value={formatRupiah(gmv)}
          hint="Dari order lunas"
          icon={<TrendingUp className="h-4 w-4" />}
          tone="green"
        />
        <StatTile
          label="Total transaksi"
          value={totalTransactions}
          hint="Semua status"
          icon={<Receipt className="h-4 w-4" />}
        />
        <StatTile
          label="Tiket terjual"
          value={tickets.toLocaleString("id-ID")}
          hint="Dari order lunas"
          icon={<Ticket className="h-4 w-4" />}
          tone="gold"
        />
        <StatTile
          label="Menunggu bayar"
          value={pending}
          hint="Order pending"
          icon={<Wallet className="h-4 w-4" />}
          tone="blue"
        />
      </div>

      <div className="mb-6 grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Card className="p-5">
          <CardHeader
            title={
              <span className="flex flex-wrap items-center gap-2">
                GMV platform harian
              </span>
            }
            description="Total nilai transaksi lunas per hari."
          />
          <div className="mt-4">
            <AreaChart
              data={salesPoints}
              tone="green"
              valueFormatter={formatRupiahShort}
              title="GMV platform harian"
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
            Daftar transaksi contoh. Endpoint daftar order admin belum tersedia.
          </SampleDataNote>
        </div>
      )}

      <FilterBar
        className="mb-4"
        chips={statusFilters.map((filter) => ({
          label: filter.label,
          href: `/admin/transactions${filter.value ? `?status=${filter.value}` : ""}`,
          active: status === filter.value,
        }))}
        searchPlaceholder="Order, event, pembeli..."
        defaultValue={q}
        hidden={{ status }}
      />

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Receipt className="h-6 w-6" />}
          title="Transaksi tidak ditemukan"
          description="Coba ubah filter status atau kata kunci pencarian."
        />
      ) : (
        <Card className="overflow-hidden">
          <TableShell>
            <table className="w-full min-w-[900px]">
              <thead className="bg-surface">
                <tr>
                  <th className="th">Order</th>
                  <th className="th">Event</th>
                  <th className="th">Pembeli</th>
                  <th className="th">Metode</th>
                  <th className="th">Tanggal</th>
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
                        href={`/admin/events/${order.eventId}`}
                        className="block max-w-56 truncate font-semibold text-navy-900 hover:text-navy-700"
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
                    <td className="td text-xs text-muted">{order.paymentMethod ?? "—"}</td>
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
      )}
    </main>
  );
}
