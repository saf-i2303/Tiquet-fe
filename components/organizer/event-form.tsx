"use client";

import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ImagePlus, MapPin, Plus, Save, X } from "lucide-react";
import {
  buildDefaultZonePricing,
  VenueLayoutSummaryCard,
  VENUE_TEMPLATE_ORDER,
} from "@/components/organizer/venue-layout-picker";
import { VenueMapPicker } from "@/components/organizer/venue-map-picker";
import { useOrganizerProfile } from "@/components/providers/organizer-profile-context";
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
import { createVenue, listVenues, type VenueRecord } from "@/services/venueServices";
import { VENUE_LAYOUTS } from "@/lib/venue-3d-layouts";
import type { Event, EventCategory, EventWithStats } from "@/types/event";

export function EventForm({
  event,
  onSaved,
}: {
  event?: EventWithStats;
  onSaved?: () => void;
}) {
  const router = useRouter();
  const { profile } = useOrganizerProfile();
  const isVerified = profile?.verification_status === "verified";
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

  // Inline quick-create venue with Leaflet map directly inside the Event form
  const [showQuickVenue, setShowQuickVenue] = useState(false);
  const [newVenueName, setNewVenueName] = useState("");
  const [newVenueCity, setNewVenueCity] = useState("Jakarta");
  const [newVenueAddress, setNewVenueAddress] = useState("");
  const [newVenueTemplate, setNewVenueTemplate] = useState<EventCategory>("konser");
  const [newVenueLat, setNewVenueLat] = useState(-6.2186);
  const [newVenueLng, setNewVenueLng] = useState(106.8025);
  const [creatingVenue, setCreatingVenue] = useState(false);
  const [quickVenueError, setQuickVenueError] = useState("");

  async function handleQuickCreateVenue() {
    if (creatingVenue) return;
    setQuickVenueError("");
    const vName = newVenueName.trim();
    const vCity = newVenueCity.trim();
    const vAddr = newVenueAddress.trim();
    if (vName.length < 2 || vCity.length < 2 || vAddr.length < 5) {
      setQuickVenueError("Nama venue (min. 2), kota (min. 2), dan alamat (min. 5 karakter) wajib diisi.");
      return;
    }
    setCreatingVenue(true);
    try {
      const zones = buildDefaultZonePricing(newVenueTemplate);
      const totalCap = zones.reduce((sum, z) => sum + z.quota, 0);
      const created = await createVenue({
        name: vName,
        city: vCity,
        address: vAddr,
        capacity: totalCap,
        layout_template: newVenueTemplate,
        latitude: newVenueLat,
        longitude: newVenueLng,
        access_info: VENUE_LAYOUTS[newVenueTemplate].defaultAccessInfo,
        zone_defaults: zones,
      });
      setVenues((prev) => [created, ...prev]);
      setVenueId(created.id);
      setShowQuickVenue(false);
      setNewVenueName("");
      setNewVenueAddress("");
    } catch (err) {
      setQuickVenueError(getApiErrorMessage(err, "Gagal menambahkan venue baru."));
    } finally {
      setCreatingVenue(false);
    }
  }

  const isPublished = event?.status === "published";
  const hasTickets = Boolean(event && event.ticketTypes.length > 0);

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

        if (cats.length > 0 && event) {
          const matchedCat = cats.find(
            (item) =>
              item.slug.toLowerCase() === event.category.toLowerCase() ||
              item.name.toLowerCase() === event.category.toLowerCase(),
          );
          if (matchedCat) {
            setCategoryId((prev) => prev || String(matchedCat.id));
          }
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
      nextFieldErrors.category_id = "Pilih kategori konser terlebih dahulu.";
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
      nextFieldErrors.venue_id = "Venue wajib dipilih sebelum mengajukan tayang.";
    }
    if (status === "pending" && !description.trim()) {
      nextFieldErrors.description = "Deskripsi event wajib diisi sebelum mengajukan tayang.";
    }
    if (status === "pending" && !hasTickets) {
      nextFieldErrors.tickets =
        "Event belum bisa diajukan tayang karena belum memiliki kategori tiket. Simpan sebagai draft dulu, lalu tambahkan minimal 1 kategori tiket.";
    }

    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      const missingSummary = Object.values(nextFieldErrors).join(" ");
      setErrorMsg(missingSummary || "Periksa kembali isian form yang ditandai.");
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
      } else if (!event) {
        router.push(`/organizer/events/${saved.id}/tickets`);
      } else {
        router.push(`/organizer/events/${saved.id}`);
      }
      router.refresh();
    } catch (error) {
      if (error instanceof ApiError) {
        const parsed = getFieldErrors(error.payload?.details);
        if (Object.keys(parsed).length > 0) {
          setFieldErrors(parsed);
          const detailMessages = Object.values(parsed).join(" ");
          setErrorMsg(detailMessages || getApiErrorMessage(error, "Gagal menyimpan event."));
        } else {
          setErrorMsg(getApiErrorMessage(error, "Gagal menyimpan event."));
        }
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
          <Field label="Kategori konser" htmlFor="category_id" error={fieldErrors.category_id}>
            <Select
              id="category_id"
              name="category_id"
              value={categoryId}
              disabled={loadingOptions || categories.length === 0}
              onChange={(e) => setCategoryId(e.target.value)}
            >
              {categories.length === 0 ? (
                <option value="">
                  {loadingOptions ? "Memuat kategori konser…" : "Kategori tidak tersedia"}
                </option>
              ) : (
                <>
                  <option value="">— Pilih kategori konser —</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={String(cat.id)}>
                      {cat.name}
                    </option>
                  ))}
                </>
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

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
          <span>
            Ingin atur harga default per zona atau edit detail venue?{" "}
            <Link href="/organizer/venues" className="font-semibold text-navy-900 underline">
              Buka menu Venue EO
            </Link>
            .
          </span>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              setShowQuickVenue((prev) => !prev);
              setQuickVenueError("");
            }}
          >
            {showQuickVenue ? (
              <>
                <X className="h-3.5 w-3.5" /> Tutup Peta Tambah Lokasi
              </>
            ) : (
              <>
                <Plus className="h-3.5 w-3.5" /> Pin Lokasi Baru (Leaflet)
              </>
            )}
          </Button>
        </div>

        {showQuickVenue && (
          <div className="space-y-4 rounded-2xl border border-gold-500/40 bg-canvas/70 p-4 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-navy-900">
                <MapPin className="h-3.5 w-3.5 text-gold-600" />
                Tambah Lokasi Venue dengan Peta Leaflet
              </span>
            </div>

            {quickVenueError && <Alert tone="danger">{quickVenueError}</Alert>}

            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Nama venue" htmlFor="quick-venue-name">
                <Input
                  id="quick-venue-name"
                  value={newVenueName}
                  onChange={(e) => setNewVenueName(e.target.value)}
                  placeholder="Contoh: GBK Senayan"
                />
              </Field>
              <Field label="Kota" htmlFor="quick-venue-city">
                <Input
                  id="quick-venue-city"
                  value={newVenueCity}
                  onChange={(e) => setNewVenueCity(e.target.value)}
                  placeholder="Jakarta"
                />
              </Field>
              <Field label="Skala 3D Venue" htmlFor="quick-venue-template">
                <Select
                  id="quick-venue-template"
                  value={newVenueTemplate}
                  onChange={(e) => setNewVenueTemplate(e.target.value as EventCategory)}
                >
                  {VENUE_TEMPLATE_ORDER.map((slug) => (
                    <option key={slug} value={slug}>
                      {VENUE_LAYOUTS[slug].scaleLabel}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>

            <Field label="Alamat lengkap" htmlFor="quick-venue-address">
              <Input
                id="quick-venue-address"
                value={newVenueAddress}
                onChange={(e) => setNewVenueAddress(e.target.value)}
                placeholder="Jl. Pintu Satu Senayan, Gelora, Jakarta Pusat"
              />
            </Field>

            <VenueMapPicker
              lat={newVenueLat}
              lng={newVenueLng}
              label={newVenueName || "Lokasi Event"}
              onChange={(lat, lng) => {
                setNewVenueLat(lat);
                setNewVenueLng(lng);
              }}
            />

            <div className="flex justify-end">
              <Button
                type="button"
                variant="navy"
                size="sm"
                disabled={creatingVenue}
                onClick={() => void handleQuickCreateVenue()}
              >
                <MapPin className="h-3.5 w-3.5" />
                {creatingVenue ? "Menyimpan lokasi…" : "Simpan & Pilih Lokasi Ini"}
              </Button>
            </div>
          </div>
        )}

        {(() => {
          const selectedVenue = venues.find((v) => v.id === venueId);
          const selectedCat = categories.find((c) => String(c.id) === categoryId);
          const fallbackSlug = (selectedCat?.slug as EventCategory | undefined) ?? "konser";
          const template: EventCategory = selectedVenue?.layout_template ?? fallbackSlug;
          return (
            <div className="space-y-4">
              {selectedVenue && (
                <div className="space-y-2.5 rounded-2xl border border-line bg-canvas/60 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="inline-flex items-center gap-1.5 text-xs font-bold text-navy-900">
                        <MapPin className="h-3.5 w-3.5 text-gold-600" />
                        Lokasi Terpilih: {selectedVenue.name} ({selectedVenue.city})
                      </div>
                      <p className="mt-0.5 text-xs text-muted">{selectedVenue.address}</p>
                    </div>
                    {selectedVenue.capacity && (
                      <span className="rounded-full bg-surface px-2.5 py-0.5 text-[11px] font-bold text-navy-900 shadow-2xs">
                        Kapasitas {selectedVenue.capacity.toLocaleString("id-ID")} tiket
                      </span>
                    )}
                  </div>
                  {typeof selectedVenue.latitude === "number" &&
                    typeof selectedVenue.longitude === "number" && (
                      <VenueMapPicker
                        lat={selectedVenue.latitude}
                        lng={selectedVenue.longitude}
                        label={selectedVenue.name}
                        readOnly
                        heightClass="h-44"
                      />
                    )}
                </div>
              )}

              <VenueLayoutSummaryCard
                template={template}
                venueName={selectedVenue?.name || title || undefined}
                tickets={event?.ticketTypes}
                compact
              />
            </div>
          );
        })()}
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
              <label
                title={!isVerified ? "Tersedia setelah akun terverifikasi" : undefined}
                className={`flex items-start gap-3 rounded-control border border-line p-3 transition ${
                  isVerified
                    ? "cursor-pointer has-checked:border-navy-900/30 has-checked:bg-canvas"
                    : "cursor-not-allowed opacity-60"
                }`}
              >
                <input
                  type="radio"
                  name="status"
                  value="pending"
                  disabled={!isVerified}
                  checked={isVerified && status === "pending"}
                  onChange={() => isVerified && setStatus("pending")}
                  className="mt-0.5 h-4 w-4 accent-gold-500"
                />
                <span>
                  <span className="block text-sm font-semibold text-navy-900">
                    Ajukan event untuk tayang
                  </span>
                  <span className="block text-xs text-muted">
                    {isVerified
                      ? "Super admin akan meninjau event (wajib isi venue, deskripsi, dan minimal 1 kategori tiket)."
                      : "Tersedia setelah akun terverifikasi."}
                  </span>
                </span>
              </label>
            </>
          )}
        </div>
      </Card>

      {errorMsg && (
        <Alert tone="danger">
          <div className="space-y-2">
            <p>{errorMsg}</p>
            {fieldErrors.tickets && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setStatus("draft");
                  setErrorMsg("");
                  setFieldErrors((prev) => {
                    const next = { ...prev };
                    delete next.tickets;
                    return next;
                  });
                }}
              >
                Ganti ke Simpan sebagai Draft
              </Button>
            )}
          </div>
        </Alert>
      )}

      <div className="flex justify-end">
        <Button type="submit" disabled={submitting || loadingOptions}>
          <Save className="h-4 w-4" aria-hidden="true" />{" "}
          {submitting
            ? "Menyimpan…"
            : status === "pending"
              ? "Ajukan event untuk tayang"
              : "Simpan sebagai draft"}
        </Button>
      </div>
    </form>
  );
}


