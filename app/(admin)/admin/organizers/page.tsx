"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BadgeCheck, Building2, FileText, ShieldCheck } from "lucide-react";
import { StatusBadge } from "@/components/shared/status-badge";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterBar } from "@/components/ui/filter-bar";
import { PageHeader } from "@/components/ui/page-header";
import { StatTile } from "@/components/ui/stat-tile";
import { organizerStatusMeta } from "@/lib/constants";
import { getApiErrorMessage } from "@/lib/api";
import { formatDate } from "@/lib/utils";
import {
  getOrganizersList,
  rejectOrganizer,
  verifyOrganizer,
} from "@/services/adminServices";

const statusFilters = [
  { value: "", label: "Semua" },
  { value: "draft", label: "Draf" },
  { value: "pending", label: "Menunggu" },
  { value: "verified", label: "Terverifikasi" },
  { value: "rejected", label: "Ditolak" },
];

export default function AdminOrganizersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string; saved?: string }>;
}) {
  const { status = "", q = "", saved } = use(searchParams);
  const router = useRouter();
  const [organizers, setOrganizers] = useState<Awaited<ReturnType<typeof getOrganizersList>>>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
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
        setLoadError(getApiErrorMessage(error, "Gagal memuat antrean verifikasi EO."));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [loadAttempt]);

  const heading = (
    <PageHeader
      kicker="Kepatuhan"
      title="Verifikasi organizer"
      subtitle="Tinjau dokumen dan setujui Event Organizer sebelum mereka menjual tiket."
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

  async function handleDecision(id: string, decision: "verified" | "rejected") {
    setErrorMsg("");
    try {
      if (decision === "verified") {
        await verifyOrganizer(id);
      } else {
        const reason = window.prompt("Alasan penolakan organizer:");
        if (reason === null || !reason.trim()) return;
        await rejectOrganizer(id, reason.trim());
      }
      setOrganizers((current) =>
        current.map((item) => (item.id === id ? { ...item, status: decision } : item)),
      );
      router.refresh();
    } catch (error) {
      setErrorMsg(getApiErrorMessage(error, "Gagal menyimpan keputusan verifikasi."));
    }
  }

  const needle = q.trim().toLowerCase();
  const filtered = organizers.filter((organizer) => {
    const matchStatus = !status || organizer.status === status;
    const matchQuery =
      !needle ||
      organizer.name.toLowerCase().includes(needle) ||
      organizer.email.toLowerCase().includes(needle);
    return matchStatus && matchQuery;
  });

  const pending = organizers.filter((organizer) => organizer.status === "pending");
  const verified = organizers.filter((organizer) => organizer.status === "verified");
  const drafts = organizers.filter((organizer) => organizer.status === "draft");

  return (
    <main>
      {heading}
      {errorMsg && (
        <Alert tone="danger" className="mb-4">
          {errorMsg}
        </Alert>
      )}

      {saved && (
        <Alert tone="success" className="mb-4">
          Keputusan verifikasi organizer berhasil disimpan.
        </Alert>
      )}

      <div className="stat-grid mb-6">
        <StatTile
          label="Total organizer"
          value={organizers.length}
          hint="Terdaftar di platform"
          icon={<Building2 className="h-4 w-4" />}
        />
        <StatTile
          label="Menunggu verifikasi"
          value={pending.length}
          hint="Perlu ditinjau"
          tone="gold"
          icon={<BadgeCheck className="h-4 w-4" />}
        />
        <StatTile
          label="Terverifikasi"
          value={verified.length}
          hint="Boleh menjual tiket"
          tone="green"
          icon={<ShieldCheck className="h-4 w-4" />}
        />
        <StatTile
          label="Draf"
          value={drafts.length}
          hint="Belum diajukan"
          icon={<FileText className="h-4 w-4" />}
        />
      </div>

      <FilterBar
        className="mb-4"
        chips={statusFilters.map((filter) => ({
          label: filter.label,
          href: `/admin/organizers${filter.value ? `?status=${filter.value}` : ""}`,
          active: status === filter.value,
        }))}
        searchPlaceholder="Nama atau email organizer"
        defaultValue={q}
        hidden={{ status }}
      />

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Building2 className="h-6 w-6" />}
          title={organizers.length ? "Organizer tidak ditemukan" : "Belum ada organizer"}
          description={organizers.length ? "Coba ubah filter status atau kata kunci pencarian." : undefined}
        />
      ) : (
        <div className="space-y-4">
          {filtered.map((organizer) => (
            <Card key={organizer.id} className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/admin/organizers/${organizer.id}`}
                      className="type-subhead text-navy-900 transition hover:text-navy-700"
                    >
                      {organizer.name}
                    </Link>
                    <StatusBadge value={organizer.status} map={organizerStatusMeta} />
                  </div>
                  <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
                    {organizer.email && <span>{organizer.email}</span>}
                    <span>Bergabung {formatDate(organizer.joinedAt, { dateStyle: "medium" })}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <ButtonLink
                    href={`/admin/organizers/${organizer.id}`}
                    variant="outline"
                    size="sm"
                  >
                    Review dokumen
                  </ButtonLink>
                  {organizer.status === "pending" && (
                    <>
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => handleDecision(organizer.id, "verified")}
                      >
                        <ShieldCheck className="h-3.5 w-3.5" /> Setujui
                      </Button>
                      <Button
                        type="button"
                        variant="danger"
                        size="sm"
                        onClick={() => handleDecision(organizer.id, "rejected")}
                      >
                        Tolak
                      </Button>
                    </>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </main>
  );
}
