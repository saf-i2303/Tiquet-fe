"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, Box, Building2, List, MapPin, Plus, Users } from "lucide-react";
import {
  buildDefaultZonePricing,
  VenueLayoutPicker,
} from "@/components/organizer/venue-layout-picker";
import { VenueMapPicker } from "@/components/organizer/venue-map-picker";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, Input, Textarea } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { StatTile } from "@/components/ui/stat-tile";
import { TableShell } from "@/components/ui/table-shell";
import { TableSkeleton } from "@/components/ui/skeleton";
import { getApiErrorMessage } from "@/lib/api";
import { cn } from "@/lib/utils";
import { VENUE_LAYOUTS } from "@/lib/venue-3d-layouts";
import {
  createVenue,
  listVenues,
  type VenueRecord,
  type VenueZoneDefault,
} from "@/services/venueServices";
import type { EventCategory } from "@/types/event";

type VenueTab = "list" | "create";

export default function OrganizerVenuesPage() {
  const [activeTab, setActiveTab] = useState<VenueTab>("list");
  const [venues, setVenues] = useState<VenueRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [needsProfile, setNeedsProfile] = useState(false);
  const [savedMessage, setSavedMessage] = useState("");

  // Create form state
  const [draftVenueName, setDraftVenueName] = useState("");
  const [draftCity, setDraftCity] = useState("");
  const [draftAddress, setDraftAddress] = useState("");
  const [draftCapacity, setDraftCapacity] = useState("");
  const [layoutTemplate, setLayoutTemplate] = useState<EventCategory>("konser");
  const [zoneDefaults, setZoneDefaults] = useState<VenueZoneDefault[]>(() =>
    buildDefaultZonePricing("konser"),
  );
  const [accessInfo, setAccessInfo] = useState(VENUE_LAYOUTS.konser.defaultAccessInfo);
  const [latitude, setLatitude] = useState(-6.2186);
  const [longitude, setLongitude] = useState(106.8025);

  function handleTemplateChange(next: EventCategory) {
    setLayoutTemplate(next);
    setZoneDefaults(buildDefaultZonePricing(next));
    setAccessInfo(VENUE_LAYOUTS[next].defaultAccessInfo);
  }

  function resetCreateForm() {
    setDraftVenueName("");
    setDraftCity("");
    setDraftAddress("");
    setDraftCapacity("");
    setLayoutTemplate("konser");
    setZoneDefaults(buildDefaultZonePricing("konser"));
    setAccessInfo(VENUE_LAYOUTS.konser.defaultAccessInfo);
    setLatitude(-6.2186);
    setLongitude(106.8025);
  }

  useEffect(() => {
    let active = true;
    listVenues()
      .then((data) => {
        if (!active) return;
        setVenues(data);
        setErrorMsg("");
        setNeedsProfile(false);
      })
      .catch((error) => {
        if (!active) return;
        setVenues([]);
        const status = (error as { status?: number })?.status;
        const notFound = status === 404 || /organizer profile not found/i.test(String(error));
        setNeedsProfile(notFound);
        setErrorMsg(
          notFound
            ? "Profil organizer belum tersedia."
            : getApiErrorMessage(error, "Gagal memuat data venue."),
        );
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleCreate(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    if (submitting) return;

    const name = draftVenueName.trim();
    const address = draftAddress.trim();
    const city = draftCity.trim();
    const capacityRaw = draftCapacity.trim();
    const totalZoneCapacity = zoneDefaults.reduce((sum, z) => sum + Math.max(0, z.quota || 0), 0);
    const capacity = capacityRaw ? Number(capacityRaw) : totalZoneCapacity || undefined;

    if (!name || !address || !city) {
      setErrorMsg("Nama venue, kota, dan alamat lengkap wajib diisi.");
      return;
    }
    if (capacity !== undefined && (!Number.isInteger(capacity) || capacity <= 0)) {
      setErrorMsg("Kapasitas harus berupa bilangan bulat positif.");
      return;
    }

    setSubmitting(true);
    setErrorMsg("");
    try {
      const created = await createVenue({
        name,
        address,
        city,
        ...(capacity !== undefined ? { capacity } : {}),
        layout_template: layoutTemplate,
        latitude,
        longitude,
        access_info: accessInfo.trim(),
        zone_defaults: zoneDefaults,
      });
      setVenues((current) => [created, ...current]);
      setSavedMessage(`Venue "${created.name}" berhasil ditambahkan dan siap dipakai untuk event.`);
      resetCreateForm();
      setActiveTab("list");
    } catch (error) {
      setErrorMsg(getApiErrorMessage(error, "Gagal menyimpan venue."));
    } finally {
      setSubmitting(false);
    }
  }

  const totalCapacity = venues.reduce((sum, v) => sum + (v.capacity ?? 0), 0);
  const venuesWith3D = venues.filter((v) => Boolean(v.layout_template)).length;
  const computedZoneCapacity = zoneDefaults.reduce((s, z) => s + Math.max(0, z.quota || 0), 0);

  return (
    <main className="section-stack">
      <PageHeader
        kicker="Lokasi acara"
        title="Venue"
        subtitle="Kelola daftar venue, pin peta lokasi, skala layout 3D, serta kapasitas fisik per zona."
        action={
          activeTab === "list" ? (
            <Button
              type="button"
              variant="navy"
              className="shadow-sm"
              onClick={() => {
                setErrorMsg("");
                setSavedMessage("");
                setActiveTab("create");
              }}
            >
              <Plus className="h-4 w-4" /> Tambah Venue
            </Button>
          ) : (
            <Button
              type="button"
              variant="outline"
              className="shadow-xs"
              onClick={() => {
                setErrorMsg("");
                setActiveTab("list");
              }}
            >
              <ArrowLeft className="h-4 w-4" /> Kembali ke Daftar Venue
            </Button>
          )
        }
      />

      {/* Clean Tab Switcher */}
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => {
            setErrorMsg("");
            setActiveTab("list");
          }}
          className={cn(
            "inline-flex cursor-pointer items-center gap-2 rounded-full border px-4 py-2 text-xs font-bold transition-all",
            activeTab === "list"
              ? "border-navy-900 bg-navy-900 text-white shadow-md"
              : "border-line bg-surface text-navy-800 shadow-sm hover:border-navy-900/25 hover:shadow-md",
          )}
        >
          <List className="h-3.5 w-3.5" />
          Daftar Venue ({venues.length})
        </button>
        <button
          type="button"
          onClick={() => {
            setErrorMsg("");
            setSavedMessage("");
            setActiveTab("create");
          }}
          className={cn(
            "inline-flex cursor-pointer items-center gap-2 rounded-full border px-4 py-2 text-xs font-bold transition-all",
            activeTab === "create"
              ? "border-navy-900 bg-navy-900 text-white shadow-md"
              : "border-line bg-surface text-navy-800 shadow-sm hover:border-navy-900/25 hover:shadow-md",
          )}
        >
          <Plus className="h-3.5 w-3.5" />
          Tambah Venue Baru
        </button>
      </div>

      {savedMessage && (
        <Alert tone="success" className="mb-5">
          {savedMessage}
        </Alert>
      )}
      {errorMsg && (
        <Alert tone="danger" className="mb-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{errorMsg}</span>
            {needsProfile && (
              <ButtonLink href="/organizer/profile" size="sm" variant="outline">
                Buka profil organizer
              </ButtonLink>
            )}
          </div>
        </Alert>
      )}

      {activeTab === "list" ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <StatTile
              label="Total Venue"
              value={venues.length}
              hint="Lokasi tersimpan"
              icon={<Building2 className="h-4 w-4" />}
            />
            <StatTile
              label="Total Kapasitas"
              value={totalCapacity.toLocaleString("id-ID")}
              hint="Akumulasi kapasitas tiket"
              tone="gold"
              icon={<Users className="h-4 w-4" />}
            />
            <StatTile
              label="Skala 3D Aktif"
              value={venuesWith3D}
              hint={`dari ${venues.length} venue`}
              tone="green"
              icon={<Box className="h-4 w-4" />}
            />
          </div>

          <Card className="overflow-hidden shadow-md">
            <div className="flex flex-wrap items-center justify-between gap-3 p-5">
              <CardHeader
                title="Daftar Venue"
                description="Klik Kelola untuk memperbarui peta lokasi, skala 3D, atau harga default zona."
              />
              <span className="rounded-full border border-line bg-canvas px-3 py-1 text-xs font-semibold text-navy-800">
                {venues.length} lokasi
              </span>
            </div>

            {isLoading ? (
              <TableSkeleton />
            ) : venues.length === 0 ? (
              <div className="p-6 pt-0">
                <EmptyState
                  icon={<MapPin className="h-6 w-6" />}
                  title="Belum ada venue"
                  description="Tambahkan lokasi event pertama lengkap dengan pin peta Leaflet dan skala 3D."
                  action={
                    <Button
                      type="button"
                      variant="navy"
                      onClick={() => setActiveTab("create")}
                      className="shadow-sm"
                    >
                      <Plus className="h-4 w-4" /> Tambah Venue Pertama
                    </Button>
                  }
                />
              </div>
            ) : (
              <TableShell>
                <table className="w-full min-w-[720px]">
                  <thead className="bg-surface">
                    <tr>
                      <th className="th">Venue &amp; Alamat</th>
                      <th className="th">Kota</th>
                      <th className="th">Skala 3D &amp; Mode</th>
                      <th className="th">Kapasitas</th>
                      <th className="th text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {venues.map((venue) => {
                      const tpl = venue.layout_template
                        ? VENUE_LAYOUTS[venue.layout_template]
                        : undefined;
                      const hasPin =
                        typeof venue.latitude === "number" && typeof venue.longitude === "number";
                      return (
                        <tr key={venue.id} className="table-row">
                          <td className="td">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-navy-900">{venue.name}</span>
                              {hasPin && (
                                <span
                                  title="Pin peta Leaflet tersimpan"
                                  className="inline-flex items-center gap-0.5 rounded-full bg-success-soft px-2 py-0.5 text-[10px] font-bold text-success"
                                >
                                  <MapPin className="h-2.5 w-2.5" /> Peta
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 max-w-md truncate text-xs text-muted">
                              {venue.address}
                            </div>
                          </td>
                          <td className="td text-sm font-medium text-navy-800">{venue.city}</td>
                          <td className="td">
                            {tpl ? (
                              <div className="flex flex-col gap-1">
                                <Badge tone="gold" className="w-fit shadow-xs">
                                  {tpl.scaleLabel}
                                </Badge>
                                <span className="text-[11px] text-muted">
                                  {tpl.seatingMode === "numbered"
                                    ? "Numbered Seating"
                                    : "Zona VVIP / VIP / CAT"}
                                </span>
                              </div>
                            ) : (
                              <span className="text-xs text-muted">Ikuti kategori event</span>
                            )}
                          </td>
                          <td className="td text-sm font-bold text-navy-900">
                            {venue.capacity ? `${venue.capacity.toLocaleString("id-ID")} tiket` : "—"}
                          </td>
                          <td className="td text-right">
                            <ButtonLink
                              href={`/organizer/venues/${venue.id}`}
                              variant="outline"
                              size="sm"
                              className="shadow-xs"
                            >
                              Kelola <ArrowRight className="h-3.5 w-3.5" />
                            </ButtonLink>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </TableShell>
            )}
          </Card>
        </div>
      ) : (
        /* Tab 2: Spacious 2-Column Create Venue Form */
        <form onSubmit={handleCreate} className="space-y-6">
          <div className="grid gap-6 xl:grid-cols-2">
            {/* Left Column: Basic Info + Leaflet Map + Access/Facilities */}
            <Card className="space-y-5 p-5 shadow-md sm:p-6">
              <CardHeader
                title="1. Informasi Lokasi &amp; Peta"
                description="Isi detail lokasi dan tandai titik koordinat venue pada peta Leaflet."
              />

              <Field label="Nama venue" htmlFor="venue-name">
                <Input
                  id="venue-name"
                  name="name"
                  required
                  placeholder="Contoh: Istora Senayan / GBK Arena"
                  value={draftVenueName}
                  onChange={(e) => setDraftVenueName(e.target.value)}
                />
              </Field>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Kota" htmlFor="venue-city">
                  <Input
                    id="venue-city"
                    name="city"
                    required
                    placeholder="Jakarta"
                    value={draftCity}
                    onChange={(e) => setDraftCity(e.target.value)}
                  />
                </Field>
                <Field
                  label="Total kapasitas tiket"
                  htmlFor="venue-capacity"
                  hint="Kosongkan untuk otomatis mengikuti total kuota zona"
                >
                  <Input
                    id="venue-capacity"
                    name="capacity"
                    type="number"
                    min={1}
                    placeholder={String(computedZoneCapacity)}
                    value={draftCapacity}
                    onChange={(e) => setDraftCapacity(e.target.value)}
                  />
                </Field>
              </div>

              <Field label="Alamat lengkap" htmlFor="venue-address">
                <Input
                  id="venue-address"
                  name="address"
                  required
                  placeholder="Jl. Pintu Satu Senayan, Gelora, Jakarta Pusat"
                  value={draftAddress}
                  onChange={(e) => setDraftAddress(e.target.value)}
                />
              </Field>

              <VenueMapPicker
                lat={latitude}
                lng={longitude}
                label={draftVenueName || "Lokasi Venue"}
                heightClass="h-64"
                onChange={(nextLat, nextLng) => {
                  setLatitude(nextLat);
                  setLongitude(nextLng);
                }}
                onSelectAddress={(fullAddress, detectedCity) => {
                  setDraftAddress(fullAddress);
                  if (detectedCity && !draftCity.trim()) {
                    setDraftCity(detectedCity);
                  }
                }}
              />

              <Field
                label="Informasi akses gate &amp; fasilitas"
                htmlFor="venue-access"
                hint="Tampil di halaman event agar penonton tahu gate masuk tiap kategori &amp; fasilitas."
              >
                <Textarea
                  id="venue-access"
                  rows={3}
                  value={accessInfo}
                  onChange={(e) => setAccessInfo(e.target.value)}
                  placeholder="Gate A untuk VIP, Gate B untuk Festival, parkir &amp; musholla tersedia..."
                />
              </Field>
            </Card>

            {/* Right Column: 6-Scale 3D Template + Zone Pricing & Quotas */}
            <Card className="space-y-5 p-5 shadow-md sm:p-6">
              <CardHeader
                title="2. Skala 3D &amp; Kapasitas Fisik per Zona"
                description="Pilih skala venue agar denah 3D akurat, lalu atur kapasitas fisik tiap zona. Harga tiket diatur pada masing-masing event."
              />

              <VenueLayoutPicker
                value={layoutTemplate}
                onChange={handleTemplateChange}
                venueName={draftVenueName || undefined}
                zones={zoneDefaults}
                onZonesChange={setZoneDefaults}
              />
            </Card>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 rounded-2xl border border-line bg-surface p-4 shadow-sm">
            <Button
              type="button"
              variant="outline"
              disabled={submitting}
              onClick={() => {
                setErrorMsg("");
                setActiveTab("list");
              }}
            >
              Batal
            </Button>
            <Button type="submit" variant="navy" disabled={submitting} className="shadow-md">
              <Plus className="h-4 w-4" />
              {submitting ? "Menyimpan Venue…" : "Simpan Venue"}
            </Button>
          </div>
        </form>
      )}
    </main>
  );
}
