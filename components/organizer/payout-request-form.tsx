"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Banknote } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/input";
import { getApiErrorMessage } from "@/lib/api";
import { formatRupiah } from "@/lib/utils";
import {
  requestOrganizerPayout,
  type OrganizerPayoutRecord,
} from "@/services/organizerServices";

export function PayoutRequestForm({
  available,
  onCreated,
}: {
  available: number;
  onCreated?: (payout: OrganizerPayoutRecord) => void;
}) {
  const router = useRouter();
  const [errorMsg, setErrorMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    const form = formEvent.currentTarget;
    const data = new FormData(form);
    const amount = Number(data.get("amount"));
    const bankName = String(data.get("bankName") ?? "").trim();
    const bankAccountNumber = String(data.get("bankAccountNumber") ?? "").trim();
    const accountName = String(data.get("accountName") ?? "").trim();

    if (!Number.isFinite(amount) || amount <= 0) {
      setErrorMsg("Nominal pencairan harus lebih dari 0.");
      return;
    }
    if (!bankName || !bankAccountNumber || !accountName) {
      setErrorMsg("Nama bank, nomor rekening, dan nama pemilik rekening wajib diisi.");
      return;
    }

    setErrorMsg("");
    setSubmitting(true);
    try {
      const created = await requestOrganizerPayout({
        amount,
        bankName,
        bankAccountNumber,
        accountName,
      });
      form.reset();
      onCreated?.(created);
      router.push("/organizer/payouts?requested=1");
      router.refresh();
    } catch (error) {
      setErrorMsg(getApiErrorMessage(error, "Gagal mengirim pengajuan pencairan."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <Card className="space-y-5 p-5 sm:p-6">
        <CardHeader title="Ajukan pencairan" description="Pilih periode dan nominal yang ingin dicairkan." />
        <p className="text-sm text-muted">
          Saldo tersedia: <span className="font-semibold text-navy-900">{formatRupiah(available)}</span>.
          Biaya pencairan 3%.
        </p>

        {errorMsg && <Alert tone="danger">{errorMsg}</Alert>}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Periode" htmlFor="period">
            <Input
              id="period"
              name="period"
              defaultValue={new Intl.DateTimeFormat("id-ID", {
                month: "long",
                year: "numeric",
              }).format(new Date())}
            />
          </Field>

          <Field
            label="Nominal (Rp)"
            htmlFor="amount"
            hint={`Maksimal ${formatRupiah(available)}.`}
          >
            <Input
              id="amount"
              name="amount"
              type="number"
              min={1}
              max={available}
              step={1000}
              required
              defaultValue={available}
            />
          </Field>

          <Field label="Nama bank" htmlFor="bankName">
            <Input
              id="bankName"
              name="bankName"
              placeholder="BCA / Mandiri / BNI"
              autoComplete="organization"
              required
            />
          </Field>

          <Field label="Nomor rekening" htmlFor="bankAccountNumber">
            <Input
              id="bankAccountNumber"
              name="bankAccountNumber"
              inputMode="numeric"
              placeholder="1234567890"
              required
            />
          </Field>

          <Field label="Nama pemilik rekening" htmlFor="accountName" className="sm:col-span-2">
            <Input
              id="accountName"
              name="accountName"
              placeholder="Nama sesuai buku rekening"
              autoComplete="name"
              required
            />
          </Field>
        </div>
      </Card>

      <div className="flex justify-end">
        <Button type="submit" disabled={available <= 0 || submitting}>
          <Banknote className="h-4 w-4" aria-hidden="true" />
          {submitting ? "Mengirim..." : "Ajukan pencairan"}
        </Button>
      </div>
    </form>
  );
}
