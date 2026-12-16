"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Plus, Power, Tag, Trash2 } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/input";
import { getApiErrorMessage } from "@/lib/api";
import { formatDate, formatRupiah, toRfc3339Local } from "@/lib/utils";
import {
  createEventVoucher,
  deleteEventVoucher,
  listEventVouchers,
  toggleEventVoucher,
  type VoucherRecord,
} from "@/services/voucherServices";

export function EventVouchersPanel({ eventId }: { eventId: string }) {
  const [vouchers, setVouchers] = useState<VoucherRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [code, setCode] = useState("");
  const [discountType, setDiscountType] = useState<"percent" | "fixed">("percent");
  const [discountValue, setDiscountValue] = useState("10");
  const [maxDiscount, setMaxDiscount] = useState("");
  const [minSubtotal, setMinSubtotal] = useState("0");
  const [quota, setQuota] = useState("50");
  const [startsAt, setStartsAt] = useState("");
  const [expiresAt, setExpiresAt] = useState("");

  useEffect(() => {
    let active = true;
    listEventVouchers(eventId)
      .then((data) => {
        if (active) setVouchers(data);
      })
      .catch((err) => {
        if (active) setErrorMsg(getApiErrorMessage(err, "Gagal memuat daftar voucher."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [eventId]);

  async function handleCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg("");
    setSuccessMsg("");

    const trimmedCode = code.trim().toUpperCase();
    const val = Number(discountValue);
    const minSub = Number(minSubtotal || 0);
    const q = Number(quota);
    const maxDisc = maxDiscount.trim() ? Number(maxDiscount) : undefined;

    if (!trimmedCode || trimmedCode.length < 3) {
      setErrorMsg("Kode voucher minimal 3 karakter (huruf/angka).");
      return;
    }
    if (!Number.isFinite(val) || val <= 0) {
      setErrorMsg("Nilai diskon harus lebih dari 0.");
      return;
    }
    if (!startsAt || !expiresAt || new Date(expiresAt) <= new Date(startsAt)) {
      setErrorMsg("Periode berlaku voucher tidak valid.");
      return;
    }

    setSubmitting(true);
    try {
      const created = await createEventVoucher(eventId, {
        code: trimmedCode,
        discount_type: discountType,
        discount_value: Math.round(val),
        ...(maxDisc && maxDisc > 0 ? { max_discount: Math.round(maxDisc) } : {}),
        min_subtotal: Math.max(0, Math.round(minSub)),
        quota: Math.max(1, Math.round(q)),
        starts_at: toRfc3339Local(startsAt),
        expires_at: toRfc3339Local(expiresAt),
      });
      setVouchers((prev) => [created, ...prev]);
      setCode("");
      setSuccessMsg(`Voucher ${created.code} berhasil dibuat (khusus pembeli yang login).`);
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, "Gagal membuat voucher."));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggle(v: VoucherRecord) {
    setErrorMsg("");
    try {
      const updated = await toggleEventVoucher(eventId, v.id);
      setVouchers((prev) => prev.map((item) => (item.id === v.id ? updated : item)));
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, "Gagal mengubah status voucher."));
    }
  }

  async function handleDelete(v: VoucherRecord) {
    if (!window.confirm(`Hapus voucher ${v.code}?`)) return;
    setErrorMsg("");
    try {
      await deleteEventVoucher(eventId, v.id);
      setVouchers((prev) => prev.filter((item) => item.id !== v.id));
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, "Gagal menghapus voucher."));
    }
  }

  return (
    <Card className="mt-8 p-5 shadow-md sm:p-6">
      <CardHeader
        title={
          <span className="inline-flex items-center gap-2">
            <Tag className="h-4 w-4 text-gold-600" />
            Kode Promo &amp; Voucher Event
          </span>
        }
        description="Buat kode promo khusus event ini. Voucher hanya bisa dipakai oleh pembeli yang masuk dengan akun (1x per akun)."
      />

      {errorMsg && <Alert tone="danger" className="mt-4">{errorMsg}</Alert>}
      {successMsg && <Alert tone="success" className="mt-4">{successMsg}</Alert>}

      <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-3">
          {loading ? (
            <p className="text-sm text-muted">Memuat voucher…</p>
          ) : vouchers.length === 0 ? (
            <div className="rounded-xl border border-dashed border-line bg-canvas/50 p-6 text-center text-sm text-muted">
              Belum ada kode voucher untuk event ini.
            </div>
          ) : (
            vouchers.map((v) => (
              <div
                key={v.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface p-4 shadow-sm"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-extrabold tracking-wide text-navy-900">
                      {v.code}
                    </span>
                    <Badge tone={v.is_active ? "green" : "slate"} className="shadow-xs">
                      {v.is_active ? "Aktif" : "Nonaktif"}
                    </Badge>
                    <Badge tone="gold" className="shadow-xs">
                      {v.discount_type === "percent"
                        ? `Diskon ${v.discount_value}%${v.max_discount ? ` (maks ${formatRupiah(v.max_discount)})` : ""}`
                        : `Potongan ${formatRupiah(v.discount_value)}`}
                    </Badge>
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
                    <span>
                      Terpakai <strong className="text-navy-900">{v.used_count}</strong> / {v.quota}
                    </span>
                    {v.min_subtotal > 0 && <span>Min. belanja {formatRupiah(v.min_subtotal)}</span>}
                    <span>
                      Berlaku {formatDate(v.starts_at, { dateStyle: "medium" })} –{" "}
                      {formatDate(v.expires_at, { dateStyle: "medium" })}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => void handleToggle(v)}
                  >
                    <Power className="h-3.5 w-3.5" />
                    {v.is_active ? "Nonaktifkan" : "Aktifkan"}
                  </Button>
                  {v.used_count === 0 && (
                    <Button
                      type="button"
                      size="sm"
                      variant="danger"
                      onClick={() => void handleDelete(v)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        <form onSubmit={handleCreate} className="space-y-3 rounded-2xl border border-line bg-canvas/50 p-4">
          <div className="text-xs font-extrabold uppercase tracking-wider text-navy-900">
            Buat Voucher Baru
          </div>
          <Field label="Kode voucher" htmlFor="voucher-code">
            <Input
              id="voucher-code"
              required
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="Contoh: EARLY10 atau KONSER50K"
            />
          </Field>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Tipe diskon" htmlFor="voucher-type">
              <Select
                id="voucher-type"
                value={discountType}
                onChange={(e) => setDiscountType(e.target.value as "percent" | "fixed")}
              >
                <option value="percent">Persentase (%)</option>
                <option value="fixed">Nominal (IDR)</option>
              </Select>
            </Field>
            <Field
              label={discountType === "percent" ? "Diskon (%)" : "Potongan (IDR)"}
              htmlFor="voucher-val"
            >
              <Input
                id="voucher-val"
                type="number"
                min={1}
                max={discountType === "percent" ? 90 : undefined}
                required
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
              />
            </Field>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {discountType === "percent" && (
              <Field label="Maks. diskon (IDR)" htmlFor="voucher-max" hint="Opsional">
                <Input
                  id="voucher-max"
                  type="number"
                  min={1000}
                  value={maxDiscount}
                  onChange={(e) => setMaxDiscount(e.target.value)}
                  placeholder="50000"
                />
              </Field>
            )}
            <Field label="Kuota pemakaian" htmlFor="voucher-quota">
              <Input
                id="voucher-quota"
                type="number"
                min={1}
                required
                value={quota}
                onChange={(e) => setQuota(e.target.value)}
              />
            </Field>
          </div>

          <Field label="Minimal pembelian (IDR)" htmlFor="voucher-min">
            <Input
              id="voucher-min"
              type="number"
              min={0}
              value={minSubtotal}
              onChange={(e) => setMinSubtotal(e.target.value)}
            />
          </Field>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Mulai berlaku" htmlFor="voucher-start">
              <Input
                id="voucher-start"
                type="datetime-local"
                required
                value={startsAt}
                onChange={(e) => setStartsAt(e.target.value)}
              />
            </Field>
            <Field label="Berakhir" htmlFor="voucher-end">
              <Input
                id="voucher-end"
                type="datetime-local"
                required
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
              />
            </Field>
          </div>

          <Button type="submit" variant="navy" disabled={submitting} className="w-full shadow-sm">
            <Plus className="h-4 w-4" /> {submitting ? "Menyimpan…" : "Simpan Voucher"}
          </Button>
        </form>
      </div>
    </Card>
  );
}
