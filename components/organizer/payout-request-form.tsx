"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Banknote } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/input";
import { getApiErrorMessage } from "@/lib/api";
import { formatRupiah } from "@/lib/utils";
import {
  requestOrganizerPayout,
  type OrganizerPayoutRecord,
} from "@/services/organizerServices";

const INDONESIAN_BANKS = [
  "BCA",
  "Bank Mandiri",
  "BNI",
  "BRI",
  "BSI (Bank Syariah Indonesia)",
  "CIMB Niaga",
  "Bank Permata",
  "Bank Danamon",
  "BTN",
  "OCBC",
  "Bank Mega",
  "Panin Bank",
  "Bank Jago",
  "SeaBank",
  "Blu by BCA Digital",
] as const;

export function PayoutRequestForm({
  available,
  onCreated,
}: {
  available: number;
  onCreated?: (payout: OrganizerPayoutRecord) => void;
}) {
  const router = useRouter();
  const [amountOverride, setAmountOverride] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const amountInput = amountOverride ?? (available > 0 ? String(available) : "");

  async function handleSubmit(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    const form = formEvent.currentTarget;
    const data = new FormData(form);
    const amount = Number(amountInput);
    const bankName = String(data.get("bankName") ?? "").trim();
    const bankAccountNumber = String(data.get("bankAccountNumber") ?? "").trim();
    const accountName = String(data.get("accountName") ?? "").trim();

    if (!Number.isFinite(amount) || amount <= 0) {
      setErrorMsg("Nominal pencairan harus lebih dari 0.");
      return;
    }
    if (amount > available) {
      setErrorMsg(`Nominal melebihi saldo tersedia (${formatRupiah(available)}).`);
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
      setAmountOverride(null);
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
    <form onSubmit={handleSubmit} className="space-y-4">
      <Card className="space-y-5 p-5 sm:p-6">
        <CardHeader
          title="Ajukan pencairan"
          description="Masukkan nominal saldo hak EO dan rekening tujuan transfer."
        />
        <p className="text-sm text-muted">
          Saldo tersedia:{" "}
          <span className="font-semibold text-navy-900">{formatRupiah(available)}</span>.{" "}
          Pajak hiburan 10% &amp; biaya platform Rp5.000 sudah dipisahkan sejak checkout — pencairan
          tanpa potongan tambahan (0%).
        </p>

        {errorMsg && <Alert tone="danger">{errorMsg}</Alert>}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Nominal pencairan (Rp)"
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
              value={amountInput}
              onChange={(event) => setAmountOverride(event.target.value)}
            />
          </Field>

          <Field label="Nama bank" htmlFor="bankName">
            <Select id="bankName" name="bankName" defaultValue="" required>
              <option value="" disabled>
                — Pilih bank tujuan —
              </option>
              {INDONESIAN_BANKS.map((bank) => (
                <option key={bank} value={bank}>
                  {bank}
                </option>
              ))}
            </Select>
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

          <Field label="Nama pemilik rekening" htmlFor="accountName">
            <Input
              id="accountName"
              name="accountName"
              placeholder="Nama sesuai buku rekening"
              autoComplete="name"
              required
            />
          </Field>
        </div>

        <div className="flex justify-end pt-1">
          <Button type="submit" disabled={available <= 0 || submitting}>
            <Banknote className="h-4 w-4" aria-hidden="true" />
            {submitting ? "Mengirim..." : "Ajukan pencairan"}
          </Button>
        </div>
      </Card>
    </form>
  );
}
