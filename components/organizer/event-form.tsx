"use client";

import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ImagePlus, Save } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { ApiError, getApiErrorMessage, getFieldErrors, getUserFromStorage } from "@/lib/api";
import {
  BANNER_ACCEPT,
  prepareBannerFile,
  validateBannerFile,
} from "@/lib/image";
import { requireOrganizerId } from "@/lib/ownership";
import { toDateTimeInput } from "@/lib/utils";
import {
  listEventCategories,
  saveEvent,
  uploadEventBanner,
  type ApiCategory,
} from "@/services/eventServices";
import { listVenues, type VenueRecord } from "@/services/venueServices";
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
  const [categories, setCategories] = useState<ApiCategory[]>([]);
  const [venues, setVenues] = useState<VenueRecord[]>([]);
  const [loadingOptions, setLoadingOptions] = useState(true);
  const [optionsError, setOptionsError] = useState("");

  const [title, setTitle] = useState(event?.title ?? "");
  const [categoryId, setCategoryId] = useState<string>("");
  const [venueId, setVenueId] = useState<string>("");
  const [startAt, setStartAt] = useState(event ? toDateTimeInput(event.date) : "");
  const [endAt, setEndAt] = useState(event?.endDate ? toDateTimeInput(event.endDate) : "");
  const [description, setDescription] = useState(event?.description ?? "");
  const [status, setStatus] = useState<Event["status"]>(event?.status ?? "draft");

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const isPublished = event?.status === "published";

  useEffect(() => {
    let active = true;
    Promise.all([
      listEventCategories(),
      listVenues().catch(() => [] as VenueRecord[]),
    ])
      .then(([cats, venueList]) => {
        if (!active) return;
        setCategories(cats);
        setVenues(venueList);

        if (cats.length > 0) {
          const matchedCat = event
            ? cats.find(
                (item) =>
                  item.slug.toLowerCase() === event.category.toLowerCase() ||
                  item.name.toLowerCase() === event.category.toLowerCase(),
              )
            : undefined;
          setCategoryId((prev) => prev || String(matchedCat?.id ?? cats[0].id));
        }

        if (event?.venue && venueList.length > 0) {
          const matchedVenue = venueList.find(
            (v) => v.name === event.venue && (!event.city || v.city === event.city),
          );
          if (matchedVenue) {
            setVenueId((prev) => prev || matchedVenue.id);
          }
        }
      })
      .catch((err) => {
        if (active) {
          setOptionsError(getApiErrorMessage(err, "Gagal memuat kategori event dari server."));
        }
      })
      .finally(() => {
        if (active) setLoadingOptions(false);
      });

    return () => {
      active = false;
    };
  }, [event]);

  async function handleSubmit(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    if (submitting) return;
    setErrorMsg("");
    setFieldErrors({});

    const nextFieldErrors: Record<string, string> = {};
    const trimmedTitle = title.trim();
    if (trimmedTitle.length < 3 || trimmedTitle.length > 150) {
      nextFieldErrors.title = "Nama event harus 3 hingga 150 karakter.";
    }
    const parsedCategoryId = Number(categoryId);
    if (!Number.isInteger(parsedCategoryId) || parsedCategoryId < 1) {
      nextFieldErrors.category_id = "Pilih kategori event terlebih dahulu.";
    }
    if (!startAt) {
      nextFieldErrors.start_at = "Waktu mulai wajib diisi.";
    }
    if (!endAt) {
      nextFieldErrors.end_at = "Waktu selesai wajib diisi.";
    } else if (startAt && new Date(endAt).getTime() <= new Date(startAt).getTime()) {
      nextFieldErrors.end_at = "Waktu selesai harus lebih akhir dari waktu mulai.";
    }
    if (status === "pending" && !venueId) {
      nextFieldErrors.venue_id = "Venue wajib dipilih sebelum mengajukan moderasi.";
    }
    if (status === "pending" && !description.trim()) {
      nextFieldErrors.description = "Deskripsi wajib diisi sebelum mengajukan moderasi.";
    }

    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      setErrorMsg("Periksa kembali isian form yang ditandai.");
      return;
    }

    const user = getUserFromStorage();
    if (!user) {
      setErrorMsg("Sesi berakhir. Silakan masuk kembali.");
      return;
    }

    if (bannerFile) {
      const validationError = validateBannerFile(bannerFile);
      if (validationError) {
        setBannerError(validationError);
        return;
      }
    }

    setSubmitting(true);
    try {
      const saved = await saveEvent({
        id: currentEventId ?? event?.id,
        organizerId: requireOrganizerId(user),
        organizerName: user.name,
        title: trimmedTitle,
        categoryId: parsedCategoryId,
        venueId,
        date: startAt,
        endDate: endAt,
        description: description.trim(),
        status,
      });
      setCurrentEventId(saved.id);

      if (bannerFile) {
        try {
          const prepared = await prepareBannerFile(bannerFile);
          await uploadEventBanner(saved.id, prepared);
          setBannerFile(null);
          setBannerPreview(null);
        } catch (uploadError) {
          const message = getApiErrorMessage(uploadError, "Banner gagal diunggah.");
          setErrorMsg(`Event tersimpan, tetapi banner gagal diunggah. ${message}`);
          onSaved?.();
          setSubmitting(false);
          return;
        }
      }

      if (onSaved) {
        onSaved();
      } else {
        router.push(`/organizer/events/${saved.id}`);
      }
      router.refresh();
    } catch (error) {
      if (error instanceof ApiError) {
        const parsed = getFieldErrors(error.payload?.details);
        if (Object.keys(parsed).length > 0) {
          setFieldErrors(parsed);
        }
        setErrorMsg(getApiErrorMessage(error, "Gagal menyimpan event."));
      } else {
        setErrorMsg(error instanceof Error ? error.message : "Gagal menyimpan event.");
      }
      setSubmitting(false);
    }
  }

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

  const currentBanner = bannerPreview || event?.imageUrl || null;

  return (
    <form onSubmit={handleSubmit} className="space-y-6" noValidate>
      {event && <input type="hidden" name="id" value={event.id} />}

      {isPublished && (
        <Alert tone="warning">
          Event ini sudah <strong>dipublikasikan</strong>. Perubahan jadwal atau detail utama dapat
          dibatasi oleh aturan backend untuk menjaga konsistensi tiket yang sudah terjual.
        </Alert>
      )}
      {optionsError && <Alert tone="danger">{optionsError}</Alert>}
      {errorMsg && <Alert tone="danger">{errorMsg}</Alert>}

      <Card className="space-y-5 p-5 sm:p-6">
        <CardHeader
          title="Informasi utama"
          description="Kategori dan venue diambil langsung dari backend."
        />

        <Field label="Nama event" htmlFor="title" error={fieldErrors.title}>
          <Input
            id="title"
            name="title"
            required
            minLength={3}
            maxLength={150}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Contoh: Konser Akustik Jakarta 2027"
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Kategori event" htmlFor="category_id" error={fieldErrors.category_id}>
            <Select
              id="category_id"
              name="category_id"
              value={categoryId}
              disabled={loadingOptions || categories.length === 0}
              onChange={(e) => setCategoryId(e.target.value)}
            >
              {categories.length === 0 ? (
                <option value="">
                  {loadingOptions ? "Memuat kategori…" : "Kategori tidak tersedia"}
                </option>
              ) : (
                categories.map((cat) => (
                  <option key={cat.id} value={String(cat.id)}>
                    {cat.name}
                  </option>
                ))
              )}
            </Select>
          </Field>

          <Field
            label="Venue (opsional saat draft)"
            htmlFor="venue_id"
            error={fieldErrors.venue_id}
            hint={
              venues.length === 0
                ? "Belum ada venue tersimpan. Tambahkan di menu Venue sebelum moderasi."
                : "Wajib dipilih saat mengajukan moderasi."
            }
          >
            <Select
              id="venue_id"
              name="venue_id"
              value={venueId}
              disabled={loadingOptions}
              onChange={(e) => setVenueId(e.target.value)}
            >
              <option value="">— Belum pilih venue (draft) —</option>
              {venues.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name} ({v.city})
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <p className="text-xs text-muted">
          Butuh venue baru?{" "}
          <Link href="/organizer/venues" className="font-semibold text-navy-900 underline">
            Kelola daftar venue EO
          </Link>
          .
        </p>
      </Card>

      <Card className="space-y-5 p-5 sm:p-6">
        <CardHeader
          title={<>Jadwal &amp; deskripsi</>}
          description="Waktu lokal otomatis dikonversi ke format RFC 3339 sesuai zona waktu perangkat."
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Waktu mulai" htmlFor="start_at" error={fieldErrors.start_at}>
            <Input
              id="start_at"
              name="start_at"
              type="datetime-local"
              required
              value={startAt}
              onChange={(e) => setStartAt(e.target.value)}
            />
          </Field>

          <Field
            label="Waktu selesai"
            htmlFor="end_at"
            error={fieldErrors.end_at}
            hint="Wajib lebih akhir dari waktu mulai."
          >
            <Input
              id="end_at"
              name="end_at"
              type="datetime-local"
              required
              value={endAt}
              onChange={(e) => setEndAt(e.target.value)}
            />
          </Field>
        </div>

        <Field
          label="Deskripsi event"
          htmlFor="description"
          error={fieldErrors.description}
          hint="Opsional saat draft, wajib diisi sebelum mengajukan moderasi."
        >
          <Textarea
            id="description"
            name="description"
            rows={5}
            maxLength={5000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Contoh: Pertunjukan akustik dengan dua sesi, lineup musisi lokal, dan area kuliner."
          />
        </Field>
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
        <CardHeader title="Status publikasi" description="Tentukan kondisi event setelah disimpan." />
        <div className="grid gap-3 sm:grid-cols-2">
          {isPublished ? (
            <label className="flex cursor-pointer items-start gap-3 rounded-control border border-line p-3 transition has-checked:border-navy-900/30 has-checked:bg-canvas">
              <input
                type="radio"
                name="status"
                value="published"
                checked={status === "published"}
                onChange={() => setStatus("published")}
                className="mt-0.5 h-4 w-4 accent-gold-500"
              />
              <span>
                <span className="block text-sm font-semibold text-navy-900">Tetap tayang</span>
                <span className="block text-xs text-muted">
                  Simpan perubahan yang diizinkan pada event tayang.
                </span>
              </span>
            </label>
          ) : (
            <>
              <label className="flex cursor-pointer items-start gap-3 rounded-control border border-line p-3 transition has-checked:border-navy-900/30 has-checked:bg-canvas">
                <input
                  type="radio"
                  name="status"
                  value="draft"
                  checked={status === "draft"}
                  onChange={() => setStatus("draft")}
                  className="mt-0.5 h-4 w-4 accent-gold-500"
                />
                <span>
                  <span className="block text-sm font-semibold text-navy-900">
                    Simpan sebagai draft
                  </span>
                  <span className="block text-xs text-muted">
                    Venue &amp; deskripsi bisa dilengkapi sebelum moderasi.
                  </span>
                </span>
              </label>
              <label className="flex cursor-pointer items-start gap-3 rounded-control border border-line p-3 transition has-checked:border-navy-900/30 has-checked:bg-canvas">
                <input
                  type="radio"
                  name="status"
                  value="pending"
                  checked={status === "pending"}
                  onChange={() => setStatus("pending")}
                  className="mt-0.5 h-4 w-4 accent-gold-500"
                />
                <span>
                  <span className="block text-sm font-semibold text-navy-900">Ajukan moderasi</span>
                  <span className="block text-xs text-muted">
                    Super admin akan meninjau event (wajib venue, deskripsi, dan kategori tiket).
                  </span>
                </span>
              </label>
            </>
          )}
        </div>
      </Card>

      <div className="flex justify-end">
        <Button type="submit" disabled={submitting || loadingOptions}>
          <Save className="h-4 w-4" aria-hidden="true" />{" "}
          {submitting ? "Menyimpan…" : "Simpan event"}
        </Button>
      </div>
    </form>
  );
}


