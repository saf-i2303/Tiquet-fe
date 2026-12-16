"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, BadgeCheck, Building2, Clock, ShieldCheck, Users } from "lucide-react";
import { DonutChart, type DonutSlice } from "@/components/charts/donut-chart";
import { HorizontalBarChart } from "@/components/charts/horizontal-bar-chart";
import { StatusBadge } from "@/components/shared/status-badge";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterBar } from "@/components/ui/filter-bar";
import { PageHeader } from "@/components/ui/page-header";
import { Price } from "@/components/ui/price";
import { StatTile } from "@/components/ui/stat-tile";
import { getApiErrorMessage } from "@/lib/api";
import { organizerStatusMeta } from "@/lib/constants";
import { formatDate, formatRupiah, formatRupiahShort } from "@/lib/utils";
import { getOrganizersList } from "@/services/adminServices";

const STATUS_PRIORITY: Record<string, number> = {
  pending: 0,
  rejected: 1,
  draft: 2,
  verified: 3,
  suspended: 4,
};

const STATUS_SECTION_META: Array<{
  key: "pending" | "rejected" | "draft" | "verified" | "suspended";
  title: string;
  subtitle: string;
}> = [
  {
    key: "pending",
    title: "Menunggu Approval",
    subtitle: "Prioritas utama — tinjau dokumen dan berikan keputusan verifikasi.",
  },
  {
    key: "rejected",
    title: "Ditolak (Perlu Perbaikan EO)",
    subtitle: "Menunggu organizer memperbaiki profil/dokumen dan mengajukan ulang.",
  },
  {
    key: "draft",
    title: "Draf (Belum Diajukan)",
    subtitle: "Organizer masih melengkapi profil atau dokumen sebelum mengajukan verifikasi.",
  },
  {
    key: "verified",
    title: "Terverifikasi",
    subtitle: "Organizer resmi yang sudah disetujui dan dapat mengajukan event tayang.",
  },
  {
    key: "suspended",
    title: "Ditangguhkan",
    subtitle: "Akun organizer yang sedang dinonaktifkan sementara.",
  },
];

export default function AdminOrganizersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string; saved?: string }>;
}) {
  const { status: rawStatus, q = "", saved } = use(searchParams);
  // Default ke antrean "pending" (Menunggu Approval) agar admin langsung fokus ke yang butuh tindakan.
  const status = rawStatus === undefined ? "pending" : rawStatus;

  const [organizers, setOrganizers] = useState<Awaited<ReturnType<typeof getOrganizersList>>>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [loadAttempt, setLoadAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    getOrganizersList()
      .then((data) => {
        if (!active) return;
        setOrganizers(data);
        setLoadError("");
      })
      .catch((error) => {
        if (!active) return;
        setOrganizers([]);
        setLoadError(getApiErrorMessage(error, "Gagal memuat daftar organizer."));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [loadAttempt]);

  const counts = {
    pending: organizers.filter((o) => o.status === "pending").length,
    rejected: organizers.filter((o) => o.status === "rejected").length,
    verified: organizers.filter((o) => o.status === "verified").length,
    draft: organizers.filter((o) => o.status === "draft").length,
    all: organizers.length,
  };

  const statusFilters = [
    { value: "pending", label: `Menunggu Approval (${counts.pending})` },
    { value: "rejected", label: `Ditolak (${counts.rejected})` },
    { value: "verified", label: `Terverifikasi (${counts.verified})` },
    { value: "draft", label: `Draf (${counts.draft})` },
    { value: "all", label: `Semua (${counts.all})` },
  ];

  const needle = q.trim().toLowerCase();
  const filtered = organizers
    .filter((organizer) => {
      const matchStatus = status === "all" || organizer.status === status;
      const matchQuery =
        !needle ||
        organizer.name.toLowerCase().includes(needle) ||
        organizer.ownerName.toLowerCase().includes(needle) ||
        organizer.city.toLowerCase().includes(needle) ||
        organizer.email.toLowerCase().includes(needle);
      return matchStatus && matchQuery;
    })
    .slice()
    .sort((a, b) => (STATUS_PRIORITY[a.status] ?? 9) - (STATUS_PRIORITY[b.status] ?? 9));

  const totalRevenue = organizers.reduce((total, organizer) => total + organizer.revenue, 0);

  const statusPalette: Record<string, string> = {
    pending: "#fbbf24",
    verified: "#047857",
    rejected: "#f87171",
    draft: "#cbd5e1",
    suspended: "#94a3b8",
  };
  const statusSlices: DonutSlice[] = (["pending", "verified", "rejected", "draft", "suspended"] as const)
    .map((key) => ({
      label: organizerStatusMeta[key]?.label ?? key,
      value: organizers.filter((organizer) => organizer.status === key).length,
      color: statusPalette[key],
    }))
    .filter((slice) => slice.value > 0);

  const topRows = organizers
    .filter((organizer) => organizer.revenue > 0)
    .slice()
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 6)
    .map((organizer) => ({
      id: organizer.id,
      label: organizer.name,
      value: organizer.revenue,
      hint: `${organizer.events} event · ${organizer.city || "Indonesia"}`,
    }));

  const heading = (
    <PageHeader
      kicker="Kepatuhan"
      title="Antrean Verifikasi Organizer"
      subtitle="Utamakan pengajuan yang menunggu approval, lalu tinjau dokumen secara lengkap di halaman detail review."
    />
  );

  if (isLoading || loadError) {
    return (
      <main>
        {heading}
        {isLoading ? (
          <Alert tone="info">Memuat antrean verifikasi EO…</Alert>
        ) : (
          <>
            <Alert tone="danger">{loadError}</Alert>
            <Button
              type="button"
              className="mt-3"
              onClick={() => {
                setIsLoading(true);
                setLoadError("");
                setLoadAttempt((attempt) => attempt + 1);
              }}
            >
              Coba lagi
            </Button>
          </>
        )}
      </main>
    );
  }

  function renderOrganizerCard(organizer: (typeof organizers)[number]) {
    const isPending = organizer.status === "pending";
    return (
      <Card
        key={organizer.id}
        className={`p-5 shadow-md transition-all hover:shadow-lg ${isPending ? "border-gold-500/50 ring-1 ring-gold-500/25" : "border-line"}`}
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={`/admin/organizers/${organizer.id}`}
                className="type-subhead font-bold text-navy-900 transition hover:text-gold-600"
              >
                {organizer.name}
              </Link>
              <StatusBadge value={organizer.status} map={organizerStatusMeta} className="shadow-sm" />
            </div>
            <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
              <span>
                PIC / Owner: <strong className="font-semibold text-navy-900">{organizer.ownerName || "—"}</strong>
              </span>
              {organizer.city && <span className="font-medium text-navy-800">{organizer.city}</span>}
              <span>Daftar {formatDate(organizer.joinedAt, { dateStyle: "medium" })}</span>
            </div>
            <div className="mt-2 flex flex-wrap gap-3 text-xs font-medium text-muted">
              <span className="flex items-center gap-1">
                <Users className="h-3 w-3" /> {organizer.members.length} anggota
              </span>
              <span>{organizer.events} event</span>
              <span className="font-semibold text-navy-800">
                <Price value={organizer.revenue} /> GMV
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <ButtonLink
              href={`/admin/organizers/${organizer.id}`}
              variant={isPending ? "navy" : "outline"}
              size="sm"
              className="shadow-sm"
            >
              {isPending ? "Review & Verifikasi" : "Lihat Detail"}
              <ArrowRight className="h-3.5 w-3.5" />
            </ButtonLink>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <main className="section-stack">
      {heading}

      {saved && (
        <Alert tone="success" className="mb-5">
          Keputusan verifikasi organizer berhasil disimpan.
        </Alert>
      )}

      <div className="stat-grid mb-6">
        <StatTile
          label="Menunggu approval"
          value={counts.pending}
          hint="Prioritas untuk ditinjau"
          tone="gold"
          icon={<Clock className="h-4 w-4" />}
        />
        <StatTile
          label="Terverifikasi"
          value={counts.verified}
          hint="Boleh mengajukan event"
          tone="green"
          icon={<ShieldCheck className="h-4 w-4" />}
        />
        <StatTile
          label="Total organizer"
          value={counts.all}
          hint={`${counts.draft} draf · ${counts.rejected} ditolak`}
          icon={<BadgeCheck className="h-4 w-4" />}
        />
        <StatTile label="Total GMV EO" value={formatRupiah(totalRevenue)} hint="Akumulasi" tone="blue" />
      </div>

      <FilterBar
        className="mb-5"
        chips={statusFilters.map((filter) => ({
          label: filter.label,
          href: `/admin/organizers?status=${filter.value}`,
          active: status === filter.value,
        }))}
        searchPlaceholder="Cari nama EO, PIC, email, kota..."
        defaultValue={q}
        hidden={{ status }}
      />

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Building2 className="h-6 w-6" />}
          title={
            status === "pending"
              ? "Tidak ada pengajuan menunggu approval"
              : "Organizer tidak ditemukan"
          }
          description={
            status === "pending"
              ? "Semua antrean verifikasi sudah ditinjau. Kamu bisa melihat daftar organizer lain di tab Terverifikasi atau Semua."
              : "Coba ubah filter status atau kata kunci pencarian."
          }
        />
      ) : status === "all" ? (
        <div className="space-y-8">
          {STATUS_SECTION_META.map((sec) => {
            const groupItems = filtered.filter((o) => o.status === sec.key);
            if (groupItems.length === 0) return null;
            return (
              <section key={sec.key} className="space-y-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line pb-2">
                  <div>
                    <h2 className="text-sm font-bold text-navy-900">
                      {sec.title} ({groupItems.length})
                    </h2>
                    <p className="text-xs text-muted">{sec.subtitle}</p>
                  </div>
                </div>
                <div className="space-y-3">{groupItems.map(renderOrganizerCard)}</div>
              </section>
            );
          })}
        </div>
      ) : (
        <div className="space-y-3">{filtered.map(renderOrganizerCard)}</div>
      )}

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <Card className="p-5 shadow-md">
          <CardHeader
            title="Distribusi status verifikasi"
            description="Ringkasan seluruh organizer berdasarkan status saat ini."
          />
          <div className="mt-4">
            <DonutChart data={statusSlices} centerLabel="organizer" />
          </div>
        </Card>

        <Card className="p-5 shadow-md">
          <CardHeader
            title="GMV per organizer"
            description="Organizer dengan kontribusi penjualan terbesar."
          />
          <div className="mt-4">
            <HorizontalBarChart data={topRows} formatValue={formatRupiahShort} />
          </div>
        </Card>
      </div>
    </main>
  );
}
