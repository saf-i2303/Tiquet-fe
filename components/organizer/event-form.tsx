"use client";

import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ImagePlus, Save } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Card, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { categoryMeta, cities } from "@/lib/constants";
import { getUserFromStorage, getApiErrorMessage } from "@/lib/api";
import {
  BANNER_ACCEPT,
  prepareBannerFile,
  validateBannerFile,
} from "@/lib/image";
import { requireOrganizerId } from "@/lib/ownership";
import { saveEvent, uploadEventBanner } from "@/services/eventServices";
import { toDateTimeInput } from "@/lib/utils";
import type { Event, EventWithStats } from "@/types/event";

export function EventForm({
  event,
  onSaved,
}: {
  event?: EventWithStats;
  onSaved?: () => void;
}) {
  const router = useRouter();
  const [currentEventId, setCurrentEventId] = useState(event?.id);
  const [bannerFile, setBannerFile] = useState<File | null>(null);
  const [bannerPreview, setBannerPreview] = useState<string | null>(null);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    return () => {
      if (bannerPreview) URL.revokeObjectURL(bannerPreview);
    };
  }, [bannerPreview]);

  function handleBannerChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] ?? null;
    setBannerError(null);
    if (bannerPreview) {
      URL.revokeObjectURL(bannerPreview);
      setBannerPreview(null);
    }
    if (!file) {
      setBannerFile(null);
      return;
    }
    const validationError = validateBannerFile(file);
    if (validationError) {
      setBannerFile(null);
      e.target.value = "";
      setBannerError(validationError);
      return;
    }
    setBannerFile(file);
    setBannerPreview(URL.createObjectURL(file));
  }

  async function handleSubmit(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    setFormError(null);
    setBannerError(null);

    const data = new FormData(formEvent.currentTarget);
    const title = String(data.get("title") ?? "").trim();
    const venue = String(data.get("venue") ?? "").trim();
    const date = String(data.get("date") ?? "").trim();

    if (!title || !venue || !date) {
      setFormError("Nama event, venue, dan tanggal wajib diisi.");
      return;
    }

    const user = getUserFromStorage();
    if (!user) {
      setFormError("Sesi berakhir. Silakan masuk kembali.");
      return;
    }

    if (bannerFile) {
      const validationError = validateBannerFile(bannerFile);
      if (validationError) {
        setBannerError(validationError);
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const saved = await saveEvent({
        id: currentEventId,
        organizerId: requireOrganizerId(user),
        organizerName: user.name,
        title,
        category: String(data.get("category") ?? "music") as Event["category"],
        city: String(data.get("city") ?? "Jakarta"),
        venue,
        address: String(data.get("address") ?? ""),
        date,
        endDate: String(data.get("endDate") ?? "") || undefined,
        description: String(data.get("description") ?? ""),
        status: String(data.get("status") ?? "draft") as Event["status"],
      });
      setCurrentEventId(saved.id);

      if (bannerFile) {
        try {
          const prepared = await prepareBannerFile(bannerFile);
          await uploadEventBanner(saved.id, prepared);
          setBannerFile(null);
          setBannerPreview("");
        } catch (uploadError) {
          const message = getApiErrorMessage(
            uploadError,
            "Banner gagal diunggah.",
          );
          // Event sudah tersimpan; jangan redirect agar pesan error tetap terlihat dan user bisa retry.
          setFormError(`Event tersimpan, tetapi banner gagal diunggah. ${message}`);
          onSaved?.();
          return;
        }
      }

      onSaved?.();
      router.refresh();
      if (!event) {
        router.replace(`/organizer/events/${saved.id}/edit`);
      }
    } catch (error) {
      setFormError(getApiErrorMessage(error, "Gagal menyimpan event."));
    } finally {
      setIsSubmitting(false);
    }
  }

  const currentBanner = bannerPreview || event?.imageUrl || null;

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {event && <input type="hidden" name="id" value={event.id} />}

      {formError && <Alert tone="danger">{formError}</Alert>}

      <Card className="space-y-5 p-5 sm:p-6">
        <CardHeader title="Informasi utama" description="Detail dasar yang tampil di halaman event." />

        <Field label="Nama event" htmlFor="title">
          <Input
            id="title"
            name="title"
            required
            defaultValue={event?.title}
            placeholder="Contoh: Neon Nights Festival 2026"
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Kategori" htmlFor="category">
            <Select
              id="category"
              name="category"
              defaultValue={event?.category ?? "music"}
            >
              {Object.entries(categoryMeta).map(([value, meta]) => (
                <option key={value} value={value}>
                  {meta.label}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Kota" htmlFor="city">
            <Select id="city" name="city" defaultValue={event?.city ?? "Jakarta"}>
              {cities.map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Venue" htmlFor="venue">
            <Input
              id="venue"
              name="venue"
              required
              defaultValue={event?.venue}
              placeholder="Nama venue"
            />
          </Field>

          <Field
            label="Alamat lengkap"
            htmlFor="address"
            hint="Membantu peserta menemukan lokasi event."
          >
            <Input
              id="address"
              name="address"
              defaultValue={event?.address}
              placeholder="Jl. ..."
            />
          </Field>
        </div>
      </Card>

      <Card className="space-y-5 p-5 sm:p-6">
        <CardHeader
          title="Banner event"
          description="Tampilkan identitas visual event di halaman publik."
        />

        <div className="grid gap-4 sm:grid-cols-[minmax(0,280px)_1fr] sm:items-start">
          <div className="overflow-hidden rounded-control border border-line bg-canvas">
            {currentBanner ? (
              // eslint-disable-next-line @next/next/no-img-element -- preview can be blob/data/local API path
              <img
                src={currentBanner}
                alt={bannerPreview ? "Preview banner baru" : `Banner ${event?.title ?? "event"}`}
                className="aspect-[16/9] h-full w-full object-cover"
              />
            ) : (
              <div className="flex aspect-[16/9] items-center justify-center text-muted">
                <div className="flex flex-col items-center gap-2 px-4 text-center">
                  <ImagePlus className="h-6 w-6" aria-hidden="true" />
                  <span className="text-xs">Belum ada banner</span>
                </div>
              </div>
            )}
          </div>

          <div className="space-y-3">
            <Field
              label="Unggah banner"
              htmlFor="banner"
              hint="Format JPG, PNG, atau WebP. Maksimal 5 MiB. Gambar akan diperkecil otomatis bila terlalu besar."
            >
              <Input
                id="banner"
                name="banner"
                type="file"
                accept={BANNER_ACCEPT}
                onChange={handleBannerChange}
              />
            </Field>
            {bannerPreview && (
              <p className="text-xs text-muted">
                Preview menampilkan banner baru. Banner akan diunggah setelah event berhasil disimpan.
              </p>
            )}
            {!bannerPreview && event?.imageUrl && (
              <p className="text-xs text-muted">
                Banner saat ini akan tetap dipakai jika Anda tidak memilih file baru.
              </p>
            )}
            {bannerError && <Alert tone="danger">{bannerError}</Alert>}
          </div>
        </div>
      </Card>

      <Card className="space-y-5 p-5 sm:p-6">
        <CardHeader title={<>Jadwal &amp; deskripsi</>} description="Atur waktu tayang dan ceritakan acaranya." />

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Mulai" htmlFor="date">
            <Input
              id="date"
              name="date"
              type="datetime-local"
              required
              defaultValue={event ? toDateTimeInput(event.date) : ""}
            />
          </Field>

          <Field label="Selesai (opsional)" htmlFor="endDate">
            <Input
              id="endDate"
              name="endDate"
              type="datetime-local"
              defaultValue={event?.endDate ? toDateTimeInput(event.endDate) : ""}
            />
          </Field>
        </div>

        <Field
          label="Deskripsi event"
          htmlFor="description"
          hint="Ceritakan lineup, agenda, dan hal yang bikin event ini seru."
        >
          <Textarea
            id="description"
            name="description"
            rows={5}
            defaultValue={event?.description}
            placeholder="Ceritakan lineup, agenda, dan hal yang bikin event ini seru."
          />
        </Field>
      </Card>

      <Card className="space-y-5 p-5 sm:p-6">
        <CardHeader title="Status publikasi" description="Tentukan kondisi event setelah disimpan." />
        <div className="grid gap-3 sm:grid-cols-2">
          {event?.status === "published" && (
            <label className="flex cursor-pointer items-start gap-3 rounded-control border border-line p-3 transition has-checked:border-navy-900/30 has-checked:bg-canvas">
              <input
                type="radio"
                name="status"
                value="published"
                defaultChecked
                className="mt-0.5 h-4 w-4 accent-gold-500"
              />
              <span>
                <span className="block text-sm font-semibold text-navy-900">Tetap tayang</span>
                <span className="block text-xs text-muted">
                  Perubahan langsung tampil tanpa moderasi ulang.
                </span>
              </span>
            </label>
          )}
          <label className="flex cursor-pointer items-start gap-3 rounded-control border border-line p-3 transition has-checked:border-navy-900/30 has-checked:bg-canvas">
            <input
              type="radio"
              name="status"
              value="draft"
              defaultChecked={!event || event.status === "draft"}
              className="mt-0.5 h-4 w-4 accent-gold-500"
            />
            <span>
              <span className="block text-sm font-semibold text-navy-900">
                Simpan sebagai draft
              </span>
              <span className="block text-xs text-muted">Bisa diedit kapan saja.</span>
            </span>
          </label>
          <label className="flex cursor-pointer items-start gap-3 rounded-control border border-line p-3 transition has-checked:border-navy-900/30 has-checked:bg-canvas">
            <input
              type="radio"
              name="status"
              value="pending"
              defaultChecked={event?.status === "pending" || event?.status === "rejected"}
              className="mt-0.5 h-4 w-4 accent-gold-500"
            />
            <span>
              <span className="block text-sm font-semibold text-navy-900">Ajukan moderasi</span>
              <span className="block text-xs text-muted">Super admin akan meninjau event.</span>
            </span>
          </label>
        </div>
      </Card>

      <div className="flex justify-end">
        <Button type="submit" disabled={isSubmitting}>
          <Save className="h-4 w-4" aria-hidden="true" />
          {isSubmitting ? "Menyimpan..." : "Simpan event"}
        </Button>
      </div>
    </form>
  );
}


