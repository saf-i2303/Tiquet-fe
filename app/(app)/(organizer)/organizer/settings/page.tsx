"use client";

import { useEffect, useState } from "react";
import {
  ArrowRight,
  CreditCard,
  FileCheck2,
  LineChart,
  ShieldCheck,
  UserCog,
  Users,
} from "lucide-react";
import { StatusBadge } from "@/components/shared/status-badge";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { Card, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { SummaryRow } from "@/components/ui/summary-row";
import { organizerStatusMeta } from "@/lib/constants";
import { getApiErrorMessage } from "@/lib/api";
import { formatDate } from "@/lib/utils";
import {
  getOrganizerProfile,
  listOrganizerDocuments,
  listStaff,
  type OrganizerDocumentRecord,
  type OrganizerProfileRecord,
  type StaffRecord,
} from "@/services/organizerServices";

function toOrganizerStatus(status?: string) {
  if (status === "verified" || status === "rejected" || status === "suspended") {
    return status;
  }
  return "pending";
}

interface HubItem {
  href: string;
  title: string;
  description: string;
  icon: React.ReactNode;
  meta: string;
}

export default function OrganizerSettingsPage() {
  const [profile, setProfile] = useState<OrganizerProfileRecord | null>(null);
  const [staff, setStaff] = useState<StaffRecord[]>([]);
  const [documents, setDocuments] = useState<OrganizerDocumentRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let active = true;

    Promise.all([
      getOrganizerProfile(),
      listStaff().catch(() => [] as StaffRecord[]),
      listOrganizerDocuments().catch(() => [] as OrganizerDocumentRecord[]),
    ])
      .then(([nextProfile, nextStaff, nextDocuments]) => {
        if (!active) return;
        setProfile(nextProfile);
        setStaff(nextStaff);
        setDocuments(nextDocuments);
        setErrorMsg("");
      })
      .catch((error) => {
        if (!active) return;
        setProfile(null);
        setStaff([]);
        setDocuments([]);
        setErrorMsg(
          getApiErrorMessage(error, "Gagal memuat pengaturan organizer."),
        );
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [reloadToken]);

  function handleRetry() {
    setIsLoading(true);
    setErrorMsg("");
    setReloadToken((value) => value + 1);
  }

  const hubItems: HubItem[] = [
    {
      href: "/organizer/profile",
      title: "Profil organizer",
      description:
        "Ubah nama, email resmi, telepon, dan deskripsi organizer yang tampil di halaman event.",
      icon: <UserCog className="h-4 w-4" aria-hidden="true" />,
      meta: "Identitas publik EO",
    },
    {
      href: "/organizer/verification",
      title: "Verifikasi & dokumen",
      description:
        "Unggah dokumen legal dan kirim pengajuan verifikasi agar event dapat tayang.",
      icon: <FileCheck2 className="h-4 w-4" aria-hidden="true" />,
      meta: `${documents.length} dokumen terunggah`,
    },
    {
      href: "/organizer/team",
      title: "Tim & petugas",
      description:
        "Kelola anggota tim dan akses gate staff untuk memindai tiket di lokasi acara.",
      icon: <Users className="h-4 w-4" aria-hidden="true" />,
      meta: `${staff.length} anggota terdaftar`,
    },
    {
      href: "/organizer/payouts",
      title: "Pencairan dana",
      description:
        "Pantau pengajuan pencairan hasil penjualan tiket dan status pembayarannya.",
      icon: <CreditCard className="h-4 w-4" aria-hidden="true" />,
      meta: "Keuangan organizer",
    },
    {
      href: "/organizer/reports",
      title: "Laporan penjualan",
      description:
        "Lihat performa penjualan tiket per event dan analisis pendapatan organizer.",
      icon: <LineChart className="h-4 w-4" aria-hidden="true" />,
      meta: "Analitik penjualan",
    },
    {
      href: "/organizer/account",
      title: "Akun & keamanan",
      description:
        "Perbarui profil akun login organizer dan kredensial keamanan akun.",
      icon: <ShieldCheck className="h-4 w-4" aria-hidden="true" />,
      meta: "Akun pengguna",
    },
  ];

  return (
    <main className="section-stack">
      <PageHeader
        kicker="Pengaturan organizer"
        title="Pusat pengaturan"
        subtitle="Kelola identitas organizer, verifikasi, tim, dan keuangan dari satu tempat."
      />

      {isLoading && (
        <Alert tone="info" className="mb-5">
          Memuat pengaturan organizer...
        </Alert>
      )}

      {errorMsg && !isLoading && (
        <div className="mb-5 space-y-3">
          <Alert tone="danger">{errorMsg}</Alert>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleRetry}
          >
            Coba lagi
          </Button>
        </div>
      )}

      {!isLoading && !errorMsg && profile && (
        <div className="section-stack">
          <Card className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="eyebrow text-muted">Organizer</p>
                <h2 className="type-subhead mt-1 text-lg text-navy-900">
                  {profile.name}
                </h2>
                <p className="body-copy mt-1 text-sm text-muted">
                  {profile.description || "Belum ada deskripsi organizer."}
                </p>
              </div>
              <StatusBadge
                value={toOrganizerStatus(profile.verification_status)}
                map={organizerStatusMeta}
              />
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <SummaryRow label="Email resmi">
                <span className="block max-w-[12rem] truncate">
                  {profile.contact_email || "Belum diatur"}
                </span>
              </SummaryRow>
              <SummaryRow label="Telepon">
                {profile.contact_phone || "Belum diatur"}
              </SummaryRow>
              <SummaryRow label="Bergabung">
                {formatDate(profile.created_at)}
              </SummaryRow>
              <SummaryRow label="Terverifikasi">
                {profile.verified_at ? formatDate(profile.verified_at) : "Belum"}
              </SummaryRow>
            </div>
          </Card>

          <div className="grid gap-5 sm:grid-cols-2">
            {hubItems.map((item) => (
              <Card key={item.href} className="flex flex-col p-5">
                <CardHeader
                  title={
                    <span className="flex items-center gap-2">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-control bg-canvas text-navy-700">
                        {item.icon}
                      </span>
                      {item.title}
                    </span>
                  }
                  description={item.description}
                />
                <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-4">
                  <span className="text-xs font-medium text-muted">{item.meta}</span>
                  <ButtonLink href={item.href} variant="ghost" size="sm">
                    Kelola <ArrowRight className="h-3.5 w-3.5" />
                  </ButtonLink>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}
    </main>
  );
}
