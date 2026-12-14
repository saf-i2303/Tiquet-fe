"use client";

import { use, useEffect, useState } from "react";
import { ArrowRight, Banknote, Clock, Landmark, Wallet } from "lucide-react";
import { DonutChart, type DonutSlice } from "@/components/charts/donut-chart";
import { StatusBadge } from "@/components/shared/status-badge";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterBar } from "@/components/ui/filter-bar";
import { PageHeader } from "@/components/ui/page-header";
import { Price } from "@/components/ui/price";
import { StatTile } from "@/components/ui/stat-tile";
import { TableShell } from "@/components/ui/table-shell";
import { payoutStatusFilters, payoutStatusMeta } from "@/lib/constants";
import { getApiErrorMessage } from "@/lib/api";
import { formatDate, formatDateTime } from "@/lib/utils";
import {
  approvePayout,
  getPayoutsList,
  markPayoutAsPaid,
  rejectPayout,
  type AdminPayoutRecord,
} from "@/services/adminServices";

export default function AdminPayoutsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; saved?: string }>;
}) {
  const { status = "", saved } = use(searchParams);
  const [payouts, setPayouts] = useState<Awaited<ReturnType<typeof getPayoutsList>>>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [notice, setNotice] = useState("");
  const [busyId, setBusyId] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    getPayoutsList()
      .then((data) => {
        if (!active) return;
        setPayouts(data);
        setErrorMsg("");
      })
      .catch(() => {
        if (!active) return;
        setPayouts([]);
        setErrorMsg("Gagal memuat data admin");
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  async function runAction(
    payout: AdminPayoutRecord,
    action: () => Promise<unknown>,
    successMessage: string,
    fallbackError: string,
  ) {
    setBusyId(payout.id);
    setErrorMsg("");
    setNotice("");
    try {
      await action();
      setNotice(successMessage);
      setReloadKey((value) => value + 1);
    } catch (error) {
      setErrorMsg(getApiErrorMessage(error, fallbackError));
    } finally {
      setBusyId("");
    }
  }

  function handleApprove(payout: AdminPayoutRecord) {
    void runAction(
      payout,
      () => approvePayout(payout.id),
      "Pencairan disetujui dan siap ditransfer.",
      "Gagal menyetujui pencairan",
    );
  }

  function handleReject(payout: AdminPayoutRecord) {
    const reason = window.prompt("Alasan penolakan pencairan:");
    if (reason === null) return;
    if (reason.trim().length < 3) {
      window.alert("Alasan penolakan minimal 3 karakter.");
      return;
    }
    void runAction(
      payout,
      () => rejectPayout(payout.id, reason.trim()),
      "Pencairan ditolak.",
      "Gagal menolak pencairan",
    );
  }

  function handleMarkPaid(payout: AdminPayoutRecord) {
    const reference = window.prompt("Nomor referensi transfer bank:");
    if (reference === null) return;
    if (!reference.trim()) {
      window.alert("Nomor referensi wajib diisi.");
      return;
    }
    void runAction(
      payout,
      () => markPayoutAsPaid(payout.id, reference.trim()),
      "Pencairan ditandai sudah dibayar.",
      "Gagal menandai pencairan sebagai dibayar",
    );
  }

  const filtered = status ? payouts.filter((payout) => payout.status === status) : payouts;
  const pending = payouts.filter((payout) => payout.status === "pending");
  const processing = payouts.filter((payout) => payout.status === "processing");
  const paid = payouts.filter((payout) => payout.status === "paid");
  const paidAmount = paid.reduce((total, payout) => total + payout.net, 0);

  const statusPalette: Record<string, string> = {
    pending: "#fbbf24",
    processing: "#2563eb",
    paid: "#047857",
    rejected: "#f87171",
  };
  const statusSlices: DonutSlice[] = (["pending", "processing", "paid", "rejected"] as const)
    .map((key) => ({
      label: payoutStatusMeta[key]?.label ?? key,
      value: payouts.filter((payout) => payout.status === key).length,
      color: statusPalette[key],
    }))
    .filter((slice) => slice.value > 0);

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
        kicker="Keuangan platform"
        title="Pencairan dana"
        subtitle="Tinjau pengajuan pencairan dari organizer dan tandai transfer yang sudah selesai."
      />

      {saved && (
        <Alert tone="success" className="mb-5">
          Status pencairan berhasil diperbarui.
        </Alert>
      )}
      {notice && (
        <Alert tone="success" className="mb-5">
          {notice}
        </Alert>
      )}

      <div className="stat-grid mb-6">
        <StatTile
          label="Total pengajuan"
          value={payouts.length}
          hint="Semua status"
          icon={<Wallet className="h-4 w-4" />}
        />
        <StatTile
          label="Menunggu"
          value={pending.length}
          hint="Belum diproses"
          icon={<Clock className="h-4 w-4" />}
          tone="gold"
        />
        <StatTile
          label="Diproses"
          value={processing.length}
          hint="Sedang ditransfer"
          icon={<Banknote className="h-4 w-4" />}
          tone="blue"
        />
        <StatTile
          label="Sudah cair"
          value={<Price value={paidAmount} />}
          hint={`${paid.length} pencairan selesai`}
          icon={<Landmark className="h-4 w-4" />}
          tone="green"
        />
      </div>

      <Card className="mb-6 p-5">
        <CardHeader
          title={
            <span className="flex flex-wrap items-center gap-2">
              Status pencairan dana
            </span>
          }
          description="Sebaran pengajuan pencairan berdasarkan status."
        />
        <div className="mt-4">
          <DonutChart data={statusSlices} centerLabel="pengajuan" />
        </div>
      </Card>

      <FilterBar
        className="mb-5"
        chips={payoutStatusFilters.map((filter) => ({
          label: filter.label,
          href: `/admin/payouts${filter.value ? `?status=${filter.value}` : ""}`,
          active: status === filter.value,
        }))}
        showSearch={false}
      />

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Wallet className="h-6 w-6" />}
          title="Belum ada pengajuan pencairan"
          description="Pengajuan dari organizer akan muncul di sini untuk ditinjau."
        />
      ) : (
        <Card className="overflow-hidden">
          <TableShell>
            <table className="w-full min-w-[900px]">
              <thead className="bg-surface">
                <tr>
                  <th className="th">ID</th>
                  <th className="th">Organizer</th>
                  <th className="th">Periode</th>
                  <th className="th">Nominal</th>
                  <th className="th">Diterima</th>
                  <th className="th">Status</th>
                  <th className="th">Diajukan</th>
                  <th className="th">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((payout) => (
                  <tr key={payout.id} className="table-row">
                    <td className="td font-mono text-xs">{payout.id}</td>
                    <td className="td">
                      <div className="text-sm font-semibold text-navy-900">
                        {payout.organizerName}
                      </div>
                      <div className="font-mono text-xs text-muted">{payout.organizerId}</div>
                    </td>
                    <td className="td text-sm">{payout.period}</td>
                    <td className="td">
                      <Price value={payout.amount} />
                    </td>
                    <td className="td">
                      <Price value={payout.net} />
                    </td>
                    <td className="td">
                      <StatusBadge value={payout.status} map={payoutStatusMeta} />
                      {payout.paidAt && (
                        <div className="mt-1 text-xs text-muted">
                          {formatDate(payout.paidAt, { dateStyle: "medium" })}
                        </div>
                      )}
                    </td>
                    <td className="td text-xs text-muted">
                      {formatDateTime(payout.requestedAt)}
                    </td>
                    <td className="td">
                      {payout.status === "pending" && (
                        <div className="flex flex-wrap gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={busyId === payout.id}
                            onClick={() => handleApprove(payout)}
                          >
                            Proses <ArrowRight className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="danger"
                            size="sm"
                            disabled={busyId === payout.id}
                            onClick={() => handleReject(payout)}
                          >
                            Tolak
                          </Button>
                        </div>
                      )}
                      {payout.status === "processing" && (
                        <Button
                          size="sm"
                          disabled={busyId === payout.id}
                          onClick={() => handleMarkPaid(payout)}
                        >
                          Tandai cair
                        </Button>
                      )}
                      {payout.status === "paid" && (
                        <span className="text-xs text-muted">Selesai</span>
                      )}
                      {payout.status === "rejected" && (
                        <span className="text-xs text-muted" title={payout.rejectionReason}>
                          {payout.rejectionReason ?? "Ditolak"}
                        </span>
                      )}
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
