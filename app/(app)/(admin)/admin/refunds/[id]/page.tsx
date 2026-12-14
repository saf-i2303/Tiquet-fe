"use client";

import { use, useEffect, useState, type FormEvent } from "react";
import { notFound } from "next/navigation";
import { Check, X } from "lucide-react";
import { RefundStatusBadge } from "@/components/admin/refund-status-badge";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { DetailHeader } from "@/components/ui/detail-header";
import { Field, Input } from "@/components/ui/input";
import { Price } from "@/components/ui/price";
import { SummaryRow } from "@/components/ui/summary-row";
import { routes } from "@/config/routes";
import { ApiError, getApiErrorMessage, getFieldErrors } from "@/lib/api";
import { formatDateTime } from "@/lib/utils";
import {
  approveRefund,
  getRefundById,
  processRefund,
  rejectRefund,
  type RefundRecord,
} from "@/services/refund.service";

export default function AdminRefundDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [refund, setRefund] = useState<RefundRecord | undefined>(undefined);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    let active = true;
    getRefundById(id)
      .then((data) => {
        if (!active) return;
        setRefund(data);
        setErrorMsg("");
      })
      .catch((error) => {
        if (!active) return;
        setRefund(undefined);
        setErrorMsg(getApiErrorMessage(error, "Gagal memuat data refund"));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  function describeError(error: unknown, fallback: string) {
    setErrorMsg(getApiErrorMessage(error, fallback));
    setFieldErrors(
      error instanceof ApiError ? getFieldErrors(error.payload?.details) : {},
    );
  }

  async function runDecision(
    action: () => Promise<RefundRecord>,
    fallback: string,
    success: string,
  ) {
    setIsSaving(true);
    setErrorMsg("");
    setSuccessMsg("");
    setFieldErrors({});
    try {
      setRefund(await action());
      setSuccessMsg(success);
    } catch (error) {
      describeError(error, fallback);
    } finally {
      setIsSaving(false);
    }
  }

  function handleApprove() {
    void runDecision(
      () => approveRefund(id),
      "Gagal menyetujui refund.",
      "Refund disetujui. Lanjutkan ke tahap pencairan.",
    );
  }

  function handleProcess(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const gatewayRefundId = data.get("gatewayRefundId")?.toString().trim() ?? "";
    void runDecision(
      () => processRefund(id, gatewayRefundId || undefined),
      "Gagal memproses refund.",
      "Refund berhasil dicairkan.",
    );
  }

  function handleReject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const reason = data.get("reason")?.toString().trim() ?? "";
    if (!reason) {
      setFieldErrors({ reason: "Alasan penolakan wajib diisi." });
      return;
    }
    void runDecision(
      () => rejectRefund(id, reason),
      "Gagal menolak refund.",
      "Pengajuan refund ditolak.",
    );
  }

  if (isLoading) {
    return (
      <main className="section-stack">
        <Alert tone="info" className="mb-5">
          Memuat data...
        </Alert>
      </main>
    );
  }
  if (errorMsg && !refund) {
    return (
      <main className="section-stack">
        <Alert tone="danger" className="mb-5">
          {errorMsg}
        </Alert>
      </main>
    );
  }
  if (!refund) notFound();

  return (
    <main className="section-stack">
      {errorMsg && (
        <Alert tone="danger" className="mb-5">
          {errorMsg}
        </Alert>
      )}
      {successMsg && (
        <Alert tone="success" className="mb-5">
          {successMsg}
        </Alert>
      )}

      <DetailHeader
        backHref={routes.admin.refunds}
        backLabel="Kembali ke daftar refund"
        title={`Refund ${refund.id}`}
        subtitle={`Order ${refund.orderId} · diajukan ${formatDateTime(refund.requestedAt)}`}
        badge={<RefundStatusBadge status={refund.status} />}
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Card className="p-5">
          <CardHeader title="Informasi pengajuan" description="Data refund dari backend." />
          <div className="mt-4 space-y-2">
            <SummaryRow label="Nominal refund">
              <Price value={refund.amount} />
            </SummaryRow>
            <SummaryRow label="Customer">{refund.customerName || refund.customerId}</SummaryRow>
            <SummaryRow label="ID customer">
              <span className="font-mono text-xs">{refund.customerId}</span>
            </SummaryRow>
            <SummaryRow label="Alasan">{refund.reason}</SummaryRow>
            <SummaryRow label="Diajukan">{formatDateTime(refund.requestedAt)}</SummaryRow>
            {refund.rejectionReason && (
              <SummaryRow label="Alasan penolakan">{refund.rejectionReason}</SummaryRow>
            )}
            {refund.resolvedAt && (
              <SummaryRow label="Diselesaikan">{formatDateTime(refund.resolvedAt)}</SummaryRow>
            )}
          </div>
        </Card>

        <aside className="h-fit space-y-4">
          <Card className="p-5">
            <CardHeader title="Ringkasan" />
            <div className="mt-3 space-y-2">
              <SummaryRow label="Status">
                <RefundStatusBadge status={refund.status} />
              </SummaryRow>
              <SummaryRow label="Order">
                <span className="font-mono text-xs">{refund.orderId}</span>
              </SummaryRow>
            </div>
          </Card>

          {(refund.status === "requested" ||
            refund.status === "approved" ||
            refund.status === "processing") && (
            <Card className="p-5">
              <CardHeader
                title="Keputusan"
                description="Perubahan status dicatat backend ke dalam riwayat refund."
              />
              <div className="mt-4 space-y-4">
                {refund.status === "requested" && (
                  <Button
                    type="button"
                    size="sm"
                    disabled={isSaving}
                    onClick={handleApprove}
                  >
                    <Check className="h-3.5 w-3.5" /> Setujui
                  </Button>
                )}
                {(refund.status === "approved" || refund.status === "processing") && (
                  <form onSubmit={handleProcess} className="space-y-2">
                    <Field
                      label="Gateway refund ID (opsional)"
                      error={fieldErrors.gateway_refund_id}
                    >
                      <Input name="gatewayRefundId" placeholder="Refund ID dari gateway" />
                    </Field>
                    <Button type="submit" size="sm" disabled={isSaving}>
                      <Check className="h-3.5 w-3.5" /> Tandai cair
                    </Button>
                  </form>
                )}
                {refund.status === "requested" && (
                  <form onSubmit={handleReject} className="space-y-2">
                    <Field label="Alasan penolakan" error={fieldErrors.reason}>
                      <Input name="reason" placeholder="Alasan penolakan" />
                    </Field>
                    <Button type="submit" size="sm" variant="outline" disabled={isSaving}>
                      <X className="h-3.5 w-3.5" /> Tolak
                    </Button>
                  </form>
                )}
              </div>
            </Card>
          )}
        </aside>
      </div>
    </main>
  );
}
