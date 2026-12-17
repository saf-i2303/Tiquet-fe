"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Clock, Info, Receipt, RotateCcw, XCircle } from "lucide-react";
import { RefundStatusBadge } from "@/components/admin/refund-status-badge";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, Textarea } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { Price } from "@/components/ui/price";
import { StatTile } from "@/components/ui/stat-tile";
import { TableShell } from "@/components/ui/table-shell";
import { getApiErrorMessage } from "@/lib/api";
import { formatDateTime } from "@/lib/utils";
import {
  createRefund,
  getMyRefunds,
  getRefundableOrders,
  type ApiRefundableOrder,
  type RefundRecord,
} from "@/services/refund.service";

function formatOrderRef(id: string): string {
  return `ORD-${id.slice(0, 8).toUpperCase()}`;
}

function formatRefundRef(id: string): string {
  return `RFD-${id.slice(0, 8).toUpperCase()}`;
}

export default function CustomerRefundsPage() {
  const [refunds, setRefunds] = useState<RefundRecord[]>([]);
  const [eligible, setEligible] = useState<ApiRefundableOrder[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [notice, setNotice] = useState("");
  const [selectedOrder, setSelectedOrder] = useState<ApiRefundableOrder | null>(null);
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    const [nextRefunds, nextEligible] = await Promise.all([
      getMyRefunds({ limit: 100 }),
      getRefundableOrders(),
    ]);
    setRefunds(nextRefunds);
    setEligible(nextEligible);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([getMyRefunds({ limit: 100 }), getRefundableOrders()])
      .then(([nextRefunds, nextEligible]) => {
        if (!active) return;
        setRefunds(nextRefunds);
        setEligible(nextEligible);
      })
      .catch((error) => {
        if (!active) return;
        setErrorMsg(getApiErrorMessage(error, "Gagal memuat data refund."));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const requested = refunds.filter((item) => item.status === "requested").length;
  const approved = refunds.filter((item) => item.status === "approved").length;
  const completed = refunds.filter((item) => item.status === "refunded").length;
  const rejected = refunds.filter((item) => item.status === "rejected").length;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedOrder) return;
    const trimmed = reason.trim();
    if (trimmed.length < 5 || trimmed.length > 500) {
      setErrorMsg("Alasan refund harus 5–500 karakter.");
      return;
    }

    setSubmitting(true);
    setErrorMsg("");
    setNotice("");
    try {
      await createRefund({ orderId: selectedOrder.id, reason: trimmed });
      setSelectedOrder(null);
      setReason("");
      setNotice("Pengajuan refund berhasil dikirim.");
      await load();
    } catch (error) {
      setErrorMsg(getApiErrorMessage(error, "Gagal mengirim pengajuan refund."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="section-stack">
      <PageHeader
        kicker="Bantuan transaksi"
        title="Refund tiket"
        subtitle="Ajukan pengembalian dana untuk pesanan lunas dan pantau status pengajuannya."
        action={
          <ButtonLink href="/orders" variant="outline" size="sm">
            Kembali ke pesanan
          </ButtonLink>
        }
      />

      <Card className="mb-6 border-gold-400/40 bg-gold-500/5 p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-gold-600" aria-hidden="true" />
          <div className="space-y-1 text-xs leading-relaxed text-muted sm:text-sm">
            <p className="font-bold text-navy-900">Ketentuan Pengembalian Dana (Refund)</p>
            <ul className="list-disc space-y-1 pl-4">
              <li>
                Pengembalian dana berlaku <strong>penuh per pesanan (full refund)</strong> untuk
                kondisi khusus seperti pembatalan atau perubahan jadwal konser oleh penyelenggara.
              </li>
              <li>
                Hanya berlaku untuk pesanan berstatus <strong>lunas</strong> yang{" "}
                <strong>belum pernah check-in</strong> di gate venue.
              </li>
              <li>
                Setiap pengajuan wajib melalui verifikasi dan persetujuan{" "}
                <strong>Super Admin</strong>. Setelah diproses, seluruh QR tiket pada pesanan
                tersebut otomatis dinonaktifkan (void).
              </li>
            </ul>
          </div>
        </div>
      </Card>

      {isLoading && (
        <Alert tone="info" className="mb-5">
          Memuat data refund...
        </Alert>
      )}
      {errorMsg && (
        <Alert tone="danger" className="mb-5">
          {errorMsg}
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
          value={refunds.length}
          hint="Semua status"
          icon={<RotateCcw className="h-4 w-4" />}
        />
        <StatTile
          label="Menunggu"
          value={requested}
          hint="Belum ditinjau"
          icon={<Clock className="h-4 w-4" />}
          tone="gold"
        />
        <StatTile
          label="Disetujui"
          value={approved}
          hint="Sedang diproses"
          icon={<CheckCircle2 className="h-4 w-4" />}
          tone="blue"
        />
        <StatTile
          label="Selesai"
          value={completed}
          hint={`${rejected} ditolak`}
          icon={<Receipt className="h-4 w-4" />}
          tone="green"
        />
      </div>

      <Card className="mb-6 overflow-hidden">
        <div className="p-5">
          <CardHeader
            title="Pesanan yang bisa direfund"
            description="Pesanan lunas yang belum memiliki pengajuan refund."
            action={<span className="text-xs text-muted">{eligible.length} pesanan</span>}
          />
        </div>
        {eligible.length === 0 ? (
          <div className="p-5 pt-0">
            <EmptyState
              icon={<RotateCcw className="h-6 w-6" />}
              title="Tidak ada pesanan yang bisa direfund"
              description="Refund hanya tersedia untuk pesanan lunas yang belum pernah diajukan."
            />
          </div>
        ) : (
          <TableShell>
            <table className="w-full min-w-[640px]">
              <thead className="bg-surface">
                <tr>
                  <th className="th">ID pesanan</th>
                  <th className="th">Status</th>
                  <th className="th">Nominal</th>
                  <th className="th text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {eligible.map((order) => (
                  <tr key={order.id} className="table-row">
                    <td className="td font-mono text-xs font-semibold text-navy-900" title={order.id}>
                      {formatOrderRef(order.id)}
                    </td>
                    <td className="td text-sm">Lunas</td>
                    <td className="td">
                      <Price value={order.total} />
                    </td>
                    <td className="td">
                      <div className="flex justify-end">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setSelectedOrder(order);
                            setReason("");
                            setErrorMsg("");
                            setNotice("");
                          }}
                        >
                          Ajukan refund
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableShell>
        )}
      </Card>

      {selectedOrder && (
        <Card className="mb-6 p-5 sm:p-6">
          <CardHeader
            title="Form pengajuan refund"
            description={`Pesanan ${formatOrderRef(selectedOrder.id)} · ${new Intl.NumberFormat("id-ID", {
              style: "currency",
              currency: "IDR",
              maximumFractionDigits: 0,
            }).format(selectedOrder.total)}`}
          />
          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <Field
              label="Alasan refund"
              htmlFor="reason"
              hint="Jelaskan alasan pengajuan (5–500 karakter)."
            >
              <Textarea
                id="reason"
                name="reason"
                value={reason}
                maxLength={500}
                minLength={5}
                required
                placeholder="Contoh: Event dibatalkan oleh organizer."
                onChange={(event) => setReason(event.target.value)}
              />
            </Field>
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                disabled={submitting}
                onClick={() => {
                  setSelectedOrder(null);
                  setReason("");
                }}
              >
                Batal
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? "Mengirim..." : "Kirim pengajuan"}
              </Button>
            </div>
          </form>
        </Card>
      )}

      <Card className="overflow-hidden">
        <div className="p-5">
          <CardHeader
            title="Riwayat refund"
            description="Status pengajuan refund kamu di platform."
            action={<span className="text-xs text-muted">{refunds.length} pengajuan</span>}
          />
        </div>
        {refunds.length === 0 ? (
          <div className="p-5 pt-0">
            <EmptyState
              icon={<XCircle className="h-6 w-6" />}
              title="Belum ada pengajuan refund"
              description="Pengajuan yang kamu kirim akan muncul di sini."
            />
          </div>
        ) : (
          <TableShell>
            <table className="w-full min-w-[820px]">
              <thead className="bg-surface">
                <tr>
                  <th className="th">ID</th>
                  <th className="th">Pesanan</th>
                  <th className="th">Nominal</th>
                  <th className="th">Status</th>
                  <th className="th">Diajukan</th>
                  <th className="th">Alasan</th>
                </tr>
              </thead>
              <tbody>
                {refunds.map((refund) => (
                  <tr key={refund.id} className="table-row">
                    <td className="td font-mono text-xs font-semibold text-navy-900" title={refund.id}>
                      {formatRefundRef(refund.id)}
                    </td>
                    <td className="td font-mono text-xs font-semibold text-navy-800" title={refund.orderId}>
                      {formatOrderRef(refund.orderId)}
                    </td>
                    <td className="td">
                      <Price value={refund.amount} />
                    </td>
                    <td className="td">
                      <RefundStatusBadge status={refund.status} />
                      {refund.rejectionReason && (
                        <div className="mt-1 max-w-52 text-xs text-muted">
                          {refund.rejectionReason}
                        </div>
                      )}
                    </td>
                    <td className="td text-xs text-muted">
                      {formatDateTime(refund.requestedAt)}
                    </td>
                    <td className="td">
                      <div className="max-w-64 text-sm">{refund.reason}</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableShell>
        )}
      </Card>
    </main>
  );
}
