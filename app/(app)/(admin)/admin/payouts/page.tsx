"use client";

import { use, useEffect, useState } from "react";
import { ArrowRight, Banknote, CheckCircle2, Clock, Landmark, Wallet, X, XCircle } from "lucide-react";
import { StatusBadge } from "@/components/shared/status-badge";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterBar } from "@/components/ui/filter-bar";
import { Field, Input, Textarea } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { Price } from "@/components/ui/price";
import { StatTile } from "@/components/ui/stat-tile";
import { SummaryRow } from "@/components/ui/summary-row";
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

function buildDefaultTransferRef(payout: AdminPayoutRecord): string {
  const bankCode = (payout.bankName || "BANK")
    .replace(/[^a-zA-Z0-9]/g, "")
    .slice(0, 6)
    .toUpperCase();
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const shortId = payout.id.slice(0, 6).toUpperCase();
  return `TRF-${bankCode}-${datePart}-${shortId}`;
}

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

  // Modal state for Transfer Confirmation & Rejection (no browser window.prompt)
  const [transferTarget, setTransferTarget] = useState<AdminPayoutRecord | null>(null);
  const [transferRef, setTransferRef] = useState("");
  const [rejectTarget, setRejectTarget] = useState<AdminPayoutRecord | null>(null);
  const [rejectReason, setRejectReason] = useState("");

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
        setErrorMsg("Gagal memuat data pencairan dana.");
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
      return true;
    } catch (error) {
      setErrorMsg(getApiErrorMessage(error, fallbackError));
      return false;
    } finally {
      setBusyId("");
    }
  }

  function handleApprove(payout: AdminPayoutRecord) {
    void runAction(
      payout,
      () => approvePayout(payout.id),
      "Pencairan disetujui dan siap ditransfer ke rekening EO.",
      "Gagal menyetujui pencairan",
    );
  }

  function openTransferModal(payout: AdminPayoutRecord) {
    setTransferTarget(payout);
    setTransferRef(buildDefaultTransferRef(payout));
    setErrorMsg("");
  }

  async function handleConfirmTransfer() {
    if (!transferTarget) return;
    const trimmed = transferRef.trim();
    if (!trimmed) {
      setErrorMsg("Nomor referensi transfer wajib diisi.");
      return;
    }
    const ok = await runAction(
      transferTarget,
      () => markPayoutAsPaid(transferTarget.id, trimmed),
      `Dana ke ${transferTarget.bankName} (${transferTarget.accountName}) berhasil dikonfirmasi cair.`,
      "Gagal mengonfirmasi transfer pencairan",
    );
    if (ok) {
      setTransferTarget(null);
      setTransferRef("");
    }
  }

  function openRejectModal(payout: AdminPayoutRecord) {
    setRejectTarget(payout);
    setRejectReason("");
    setErrorMsg("");
  }

  async function handleConfirmReject() {
    if (!rejectTarget) return;
    const trimmed = rejectReason.trim();
    if (trimmed.length < 3) {
      setErrorMsg("Alasan penolakan minimal 3 karakter.");
      return;
    }
    const ok = await runAction(
      rejectTarget,
      () => rejectPayout(rejectTarget.id, trimmed),
      "Pengajuan pencairan ditolak dan saldo dikembalikan ke EO.",
      "Gagal menolak pencairan",
    );
    if (ok) {
      setRejectTarget(null);
      setRejectReason("");
    }
  }

  const filtered = status ? payouts.filter((payout) => payout.status === status) : payouts;
  const pending = payouts.filter((payout) => payout.status === "pending");
  const processing = payouts.filter((payout) => payout.status === "processing");
  const paid = payouts.filter((payout) => payout.status === "paid");
  const paidAmount = paid.reduce((total, payout) => total + payout.net, 0);

  return (
    <main className="section-stack">
      {isLoading && (
        <Alert tone="info" className="mb-5">
          Memuat data pencairan dana…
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
        subtitle="Tinjau pengajuan pencairan hak EO dan konfirmasi transfer ke rekening tujuan yang didaftarkan."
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
          hint="Siap dikonfirmasi transfer"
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
            <table className="w-full min-w-[920px]">
              <thead className="bg-surface">
                <tr>
                  <th className="th">ID</th>
                  <th className="th">Organizer</th>
                  <th className="th">Rekening Tujuan</th>
                  <th className="th">Nominal Diterima EO</th>
                  <th className="th">Status</th>
                  <th className="th">Diajukan</th>
                  <th className="th">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((payout) => (
                  <tr key={payout.id} className="table-row">
                    <td className="td font-mono text-xs font-semibold text-navy-900">
                      PAY-{payout.id.slice(0, 8).toUpperCase()}
                    </td>
                    <td className="td">
                      <div className="text-sm font-semibold text-navy-900">
                        {payout.organizerName || "Organizer"}
                      </div>
                      <div className="font-mono text-[11px] text-muted">
                        EO-{payout.organizerId.slice(0, 8).toUpperCase()}
                      </div>
                    </td>
                    <td className="td">
                      <div className="text-sm font-semibold text-navy-900">
                        {payout.bankName || "-"} ·{" "}
                        <span className="font-mono">{payout.bankAccountNumber || "-"}</span>
                      </div>
                      <div className="text-xs text-muted">a.n. {payout.accountName || "-"}</div>
                    </td>
                    <td className="td font-semibold text-navy-900">
                      <Price value={payout.net} />
                      <div className="text-[11px] font-normal text-muted">Bersih 100% hak EO</div>
                    </td>
                    <td className="td">
                      <StatusBadge value={payout.status} map={payoutStatusMeta} />
                      {payout.paidAt && (
                        <div className="mt-1 text-xs text-muted">
                          {formatDate(payout.paidAt, { dateStyle: "medium" })}
                        </div>
                      )}
                      {payout.reference && (
                        <div className="mt-0.5 font-mono text-[10px] text-muted">
                          Ref: {payout.reference}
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
                            Setujui <ArrowRight className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="danger"
                            size="sm"
                            disabled={busyId === payout.id}
                            onClick={() => openRejectModal(payout)}
                          >
                            Tolak
                          </Button>
                        </div>
                      )}
                      {payout.status === "processing" && (
                        <Button
                          size="sm"
                          disabled={busyId === payout.id}
                          onClick={() => openTransferModal(payout)}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Konfirmasi Transfer
                        </Button>
                      )}
                      {payout.status === "paid" && (
                        <span className="text-xs font-medium text-success">Sudah ditransfer</span>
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

      {/* Modal Konfirmasi Transfer ke Rekening EO */}
      {transferTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Konfirmasi Transfer Pencairan Dana"
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/70 p-4 backdrop-blur-xs"
        >
          <div className="relative w-full max-w-lg rounded-2xl border border-line bg-surface p-6 shadow-2xl">
            <button
              type="button"
              onClick={() => setTransferTarget(null)}
              aria-label="Tutup modal"
              className="absolute right-4 top-4 inline-flex h-8 w-8 items-center justify-center rounded-full border border-line bg-canvas text-navy-900 transition hover:bg-surface"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600">
                <Landmark className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-lg font-extrabold text-navy-900">
                  Konfirmasi Transfer Dana
                </h2>
                <p className="text-xs text-muted">
                  Pastikan transfer dilakukan sesuai rekening tujuan yang dicantumkan EO di bawah.
                </p>
              </div>
            </div>

            <div className="mt-5 space-y-2 rounded-xl border border-line bg-canvas p-4 text-sm">
              <SummaryRow label="Organizer">
                <span className="font-semibold text-navy-900">
                  {transferTarget.organizerName || "Organizer"}
                </span>
              </SummaryRow>
              <SummaryRow label="Bank tujuan">
                <span className="font-semibold text-navy-900">{transferTarget.bankName}</span>
              </SummaryRow>
              <SummaryRow label="Nomor rekening">
                <span className="font-mono font-bold text-navy-900 select-all">
                  {transferTarget.bankAccountNumber || "-"}
                </span>
              </SummaryRow>
              <SummaryRow label="Atas nama">
                <span className="font-semibold text-navy-900">{transferTarget.accountName}</span>
              </SummaryRow>
              <div className="border-t border-line pt-2">
                <SummaryRow label="Nominal transfer (bersih EO)">
                  <span className="text-base font-extrabold text-emerald-600">
                    <Price value={transferTarget.net} />
                  </span>
                </SummaryRow>
              </div>
            </div>

            <div className="mt-4">
              <Field
                label="Nomor bukti / referensi transfer"
                htmlFor="transfer-ref"
                hint="Sudah terisi otomatis untuk catatan sistem; kamu juga bisa ganti dengan nomor referensi asli dari bukti transfer bank."
              >
                <Input
                  id="transfer-ref"
                  value={transferRef}
                  onChange={(event) => setTransferRef(event.target.value)}
                  className="font-mono"
                  required
                />
              </Field>
            </div>

            <div className="mt-6 flex justify-end gap-2.5">
              <Button
                type="button"
                variant="outline"
                disabled={busyId === transferTarget.id}
                onClick={() => setTransferTarget(null)}
              >
                Batal
              </Button>
              <Button
                type="button"
                disabled={busyId === transferTarget.id || !transferRef.trim()}
                onClick={() => void handleConfirmTransfer()}
              >
                <CheckCircle2 className="h-4 w-4" />
                {busyId === transferTarget.id ? "Memproses…" : "Konfirmasi & Cairkan"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Tolak Pengajuan Pencairan */}
      {rejectTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Tolak Pengajuan Pencairan"
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/70 p-4 backdrop-blur-xs"
        >
          <div className="relative w-full max-w-md rounded-2xl border border-line bg-surface p-6 shadow-2xl">
            <button
              type="button"
              onClick={() => setRejectTarget(null)}
              aria-label="Tutup modal"
              className="absolute right-4 top-4 inline-flex h-8 w-8 items-center justify-center rounded-full border border-line bg-canvas text-navy-900 transition hover:bg-surface"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-danger-soft text-danger">
                <XCircle className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-lg font-extrabold text-navy-900">
                  Tolak Pencairan Dana
                </h2>
                <p className="text-xs text-muted">
                  Saldo <Price value={rejectTarget.net} /> akan otomatis dikembalikan ke EO.
                </p>
              </div>
            </div>

            <div className="mt-4">
              <Field label="Alasan penolakan" htmlFor="reject-payout-reason">
                <Textarea
                  id="reject-payout-reason"
                  rows={3}
                  value={rejectReason}
                  onChange={(event) => setRejectReason(event.target.value)}
                  placeholder="Contoh: Nama pemilik rekening tidak sesuai dengan profil EO."
                />
              </Field>
            </div>

            <div className="mt-5 flex justify-end gap-2.5">
              <Button
                type="button"
                variant="outline"
                disabled={busyId === rejectTarget.id}
                onClick={() => setRejectTarget(null)}
              >
                Batal
              </Button>
              <Button
                type="button"
                variant="danger"
                disabled={busyId === rejectTarget.id || rejectReason.trim().length < 3}
                onClick={() => void handleConfirmReject()}
              >
                {busyId === rejectTarget.id ? "Mengirim…" : "Tolak Pengajuan"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
