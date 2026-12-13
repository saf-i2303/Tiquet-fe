"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Field, Input, Textarea } from "@/components/ui/input";
import { ApiError, getApiErrorMessage, getFieldErrors } from "@/lib/api";
import { toDateTimeInput } from "@/lib/utils";
import { saveTicketType } from "@/services/eventServices";
import type { TicketType } from "@/types/event";

export function TicketTypeForm({
  eventId,
  ticket,
  onSaved,
}: {
  eventId: string;
  ticket?: TicketType;
  onSaved?: () => void;
}) {
  const router = useRouter();
  const [name, setName] = useState(ticket?.name ?? "");
  const [price, setPrice] = useState(ticket ? String(ticket.price) : "");
  const [totalQuota, setTotalQuota] = useState(ticket ? String(ticket.quota) : "");
  const [maxPerOrder, setMaxPerOrder] = useState(String(ticket?.maxPerOrder ?? 4));
  const [saleStart, setSaleStart] = useState(ticket ? toDateTimeInput(ticket.salesStart) : "");
  const [saleEnd, setSaleEnd] = useState(ticket ? toDateTimeInput(ticket.salesEnd) : "");
  const [description, setDescription] = useState(ticket?.description ?? "");

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  async function handleSubmit(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    if (submitting) return;
    setErrorMsg("");
    setFieldErrors({});

    const nextFieldErrors: Record<string, string> = {};
    const trimmedName = name.trim();
    const parsedPrice = Number(price);
    const parsedQuota = Number(totalQuota);
    const parsedMax = Number(maxPerOrder);

    if (!trimmedName) {
      nextFieldErrors.name = "Nama kategori wajib diisi.";
    }
    if (!Number.isInteger(parsedPrice) || parsedPrice < 0) {
      nextFieldErrors.price = "Harga harus berupa bilangan bulat IDR (minimal 0).";
    }
    if (!Number.isInteger(parsedQuota) || parsedQuota < 1) {
      nextFieldErrors.total_quota = "Kuota kategori minimal 1 tiket.";
    }
    if (!Number.isInteger(parsedMax) || parsedMax < 1 || parsedMax > 10) {
      nextFieldErrors.max_per_order = "Maksimal per pesanan antara 1 hingga 10 tiket.";
    }
    if (!saleStart) {
      nextFieldErrors.sale_start = "Waktu mulai penjualan wajib diisi.";
    }
    if (!saleEnd) {
      nextFieldErrors.sale_end = "Waktu akhir penjualan wajib diisi.";
    } else if (saleStart && new Date(saleEnd).getTime() <= new Date(saleStart).getTime()) {
      nextFieldErrors.sale_end = "Akhir penjualan harus lebih akhir dari mulai penjualan.";
    }

    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      setErrorMsg("Periksa kembali isian kategori tiket yang ditandai.");
      return;
    }

    setSubmitting(true);
    try {
      await saveTicketType({
        id: ticket?.id,
        eventId,
        name: trimmedName,
        price: parsedPrice,
        quota: parsedQuota,
        maxPerOrder: parsedMax,
        salesStart: saleStart,
        salesEnd: saleEnd,
        description: description.trim(),
        benefits: [],
      });
      if (!ticket) {
        setName("");
        setPrice("");
        setTotalQuota("");
        setDescription("");
      }
      onSaved?.();
      router.refresh();
    } catch (error) {
      if (error instanceof ApiError) {
        const parsed = getFieldErrors(error.payload?.details);
        if (Object.keys(parsed).length > 0) {
          setFieldErrors(parsed);
        }
        setErrorMsg(getApiErrorMessage(error, "Gagal menyimpan kategori tiket."));
      } else {
        setErrorMsg(error instanceof Error ? error.message : "Gagal menyimpan kategori tiket.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6" noValidate>
      <input type="hidden" name="eventId" value={eventId} />
      {ticket && <input type="hidden" name="ticketTypeId" value={ticket.id} />}

      {errorMsg && <Alert tone="danger">{errorMsg}</Alert>}

      <Card className="space-y-5 p-5 sm:p-6">
        <CardHeader
          title={ticket ? `Edit kategori: ${ticket.name}` : "Tambah kategori tiket"}
          description="Atur harga (IDR), kuota kategori, deskripsi, dan periode penjualan."
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nama kategori" htmlFor="name" error={fieldErrors.name}>
            <Input
              id="name"
              name="name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Reguler / VIP / Early Bird"
            />
          </Field>

          <Field label="Harga (IDR)" htmlFor="price" error={fieldErrors.price}>
            <Input
              id="price"
              name="price"
              type="number"
              min={0}
              step={1000}
              required
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="Contoh: 75000"
            />
          </Field>

          <Field
            label="Kuota kategori (total_quota)"
            htmlFor="total_quota"
            error={fieldErrors.total_quota}
          >
            <Input
              id="total_quota"
              name="total_quota"
              type="number"
              min={1}
              required
              value={totalQuota}
              onChange={(e) => setTotalQuota(e.target.value)}
              placeholder="Contoh: 100"
            />
          </Field>

          <Field
            label="Maks. per pesanan"
            htmlFor="max_per_order"
            error={fieldErrors.max_per_order}
            hint="1 hingga 10 tiket per pesanan."
          >
            <Input
              id="max_per_order"
              name="max_per_order"
              type="number"
              min={1}
              max={10}
              value={maxPerOrder}
              onChange={(e) => setMaxPerOrder(e.target.value)}
              placeholder="Contoh: 4"
            />
          </Field>

          <Field label="Mulai penjualan" htmlFor="sale_start" error={fieldErrors.sale_start}>
            <Input
              id="sale_start"
              name="sale_start"
              type="datetime-local"
              required
              value={saleStart}
              onChange={(e) => setSaleStart(e.target.value)}
            />
          </Field>

          <Field label="Akhir penjualan" htmlFor="sale_end" error={fieldErrors.sale_end}>
            <Input
              id="sale_end"
              name="sale_end"
              type="datetime-local"
              required
              value={saleEnd}
              onChange={(e) => setSaleEnd(e.target.value)}
            />
          </Field>
        </div>

        <Field label="Deskripsi kategori" htmlFor="description" error={fieldErrors.description}>
          <Textarea
            id="description"
            name="description"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Contoh: Akses ke area utama (standing zone) termasuk gelang masuk."
          />
        </Field>
      </Card>

      <div className="flex justify-end">
        <Button type="submit" disabled={submitting}>
          <Plus className="h-4 w-4" aria-hidden="true" />{" "}
          {submitting
            ? "Menyimpan…"
            : ticket
              ? "Simpan perubahan"
              : "Tambah kategori"}
        </Button>
      </div>
    </form>
  );
}
