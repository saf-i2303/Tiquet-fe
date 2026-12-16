"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  CheckCircle2,
  Circle,
  Clock,
  FileText,
  Lock,
  RefreshCw,
} from "lucide-react";
import { useOrganizerProfile } from "@/components/providers/organizer-profile-context";
import { usePreferences } from "@/components/providers/preferences-provider";
import { ButtonLink } from "@/components/ui/button-link";
import { Card } from "@/components/ui/card";
import { ORGANIZER_ONBOARDING_ROUTE } from "@/lib/organizer-access";
import { cn, formatDateTime } from "@/lib/utils";
import {
  getOrganizerProfile,
  listOrganizerDocuments,
  maskSensitiveFileName,
  requiredDocTypesForOrganizer,
  type OrganizerDocumentRecord,
  type OrganizerProfileRecord,
} from "@/services/organizerServices";

export function VerificationProgressBanner() {
  const { profile: ctxProfile, setProfile: setCtxProfile } = useOrganizerProfile();
  const { locale } = usePreferences();
  const isEn = locale === "en";
  const [profile, setProfile] = useState<OrganizerProfileRecord | null>(ctxProfile);
  const [documents, setDocuments] = useState<OrganizerDocumentRecord[]>([]);
  const [refreshing, setRefreshing] = useState(true);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const [freshProfile, freshDocs] = await Promise.all([
          getOrganizerProfile(),
          listOrganizerDocuments().catch(() => [] as OrganizerDocumentRecord[]),
        ]);
        if (!active) return;
        setProfile(freshProfile);
        setCtxProfile(freshProfile);
        setDocuments(freshDocs);
      } catch {
        // Fallback to context profile if request fails transiently
      } finally {
        if (active) setRefreshing(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [setCtxProfile]);

  if (!profile) return null;

  const status = profile.verification_status;
  const requiredTypes = requiredDocTypesForOrganizer(profile.organizer_type);
  const uploadedTypes = new Set(documents.map((d) => d.doc_type));

  const profileDone = Boolean(
    profile.name?.trim() && profile.contact_email?.trim() && profile.contact_phone?.trim(),
  );
  const docsDone = requiredTypes.every((t) => uploadedTypes.has(t));
  const verifiedDone = status === "verified";

  const steps = [
    {
      label: isEn ? "Profile" : "Profil",
      done: profileDone,
      detail: profileDone ? profile.name : isEn ? "Incomplete" : "Belum lengkap",
    },
    {
      label: isEn ? "Documents" : "Dokumen",
      done: docsDone,
      detail: docsDone
        ? isEn
          ? `${documents.length} files uploaded`
          : `${documents.length} berkas terunggah`
        : isEn
          ? `${requiredTypes.filter((t) => uploadedTypes.has(t)).length}/${requiredTypes.length} required`
          : `${requiredTypes.filter((t) => uploadedTypes.has(t)).length}/${requiredTypes.length} wajib`,
    },
    {
      label: isEn ? "Verification" : "Verifikasi",
      done: verifiedDone,
      detail:
        status === "verified"
          ? isEn
            ? "Approved by admin"
            : "Disetujui admin"
          : status === "pending"
            ? isEn
              ? "Under admin review"
              : "Ditinjau admin"
            : status === "rejected"
              ? isEn
                ? "Needs revision"
                : "Perlu perbaikan"
              : isEn
                ? "Not submitted"
                : "Belum diajukan",
    },
  ];

  const submittedDate = profile.submitted_at || (status === "pending" ? profile.updated_at : null);

  return (
    <div className="space-y-3">
      {/* Status Banner from fresh GET /organizer/profile */}
      {status === "verified" && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/35 bg-emerald-50/80 px-5 py-4 text-emerald-950 dark:bg-emerald-950/30 dark:text-emerald-100">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
              <BadgeCheck className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-bold">Akun terverifikasi</p>
              <p className="text-xs opacity-85">
                Profil penyelenggara kamu telah disetujui admin. Kamu dapat membuat dan mengajukan
                event untuk tayang kapan saja.
              </p>
            </div>
          </div>
          {refreshing && <RefreshCw className="h-3.5 w-3.5 animate-spin opacity-60" />}
        </div>
      )}

      {status === "draft" && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-gold-500/40 bg-amber-50/80 px-5 py-4 text-navy-950 dark:bg-amber-950/25 dark:text-amber-100">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gold-500/20 text-gold-700 dark:text-gold-300">
              <FileText className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-bold">
                Lengkapi profil dan dokumen, lalu ajukan verifikasi.
              </p>
              <p className="mt-0.5 text-xs opacity-80">
                Kamu tetap bisa membuat draft event sekarang; pengajuan tayang aktif setelah akun
                terverifikasi admin.
              </p>
            </div>
          </div>
          <ButtonLink
            href={
              profileDone
                ? `${ORGANIZER_ONBOARDING_ROUTE}?step=documents`
                : ORGANIZER_ONBOARDING_ROUTE
            }
            size="sm"
          >
            Lanjutkan <ArrowRight className="h-3.5 w-3.5" />
          </ButtonLink>
        </div>
      )}

      {status === "pending" && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-sky-500/35 bg-sky-50/80 px-5 py-4 text-sky-950 dark:bg-sky-950/25 dark:text-sky-100">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-400">
              <Clock className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-bold">
                Menunggu verifikasi. Data Anda sedang ditinjau admin. Anda tetap bisa menyiapkan
                event sebagai draft.
              </p>
              {submittedDate && (
                <p className="mt-1 text-xs opacity-80">
                  Tanggal pengajuan: <strong>{formatDateTime(submittedDate)}</strong>
                </p>
              )}
            </div>
          </div>
          <ButtonLink href="/organizer/events/new" size="sm" variant="outline">
            Siapkan Draft Event
          </ButtonLink>
        </div>
      )}

      {status === "rejected" && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-red-500/40 bg-red-50/85 px-5 py-4 text-red-950 dark:bg-red-950/30 dark:text-red-100">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-red-500/15 text-red-600 dark:text-red-400">
              <AlertTriangle className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-bold">Verifikasi ditolak — perlu perbaikan data</p>
              {profile.rejection_reason && (
                <p className="mt-0.5 text-xs font-medium">Alasan: {profile.rejection_reason}</p>
              )}
              <p className="mt-1 text-xs opacity-80">Draft event Anda tetap tersimpan.</p>
            </div>
          </div>
          <ButtonLink href={ORGANIZER_ONBOARDING_ROUTE} size="sm" variant="navy">
            Perbaiki dan ajukan ulang <ArrowRight className="h-3.5 w-3.5" />
          </ButtonLink>
        </div>
      )}

      {/* 3-Step Progress Checklist: Profil · Dokumen · Verifikasi */}
      {status !== "verified" && (
        <Card className="p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-muted">
              Progres Verifikasi Organizer
            </h2>
            {documents.length > 0 && (
              <span className="inline-flex items-center gap-1 text-[11px] text-muted">
                <Lock className="h-3 w-3 text-gold-600" />
                KTP/NPWP disamarkan:{" "}
                <span className="font-mono">
                  {documents
                    .slice(0, 3)
                    .map((d) => maskSensitiveFileName(d.doc_type, d.file_name))
                    .join(", ")}
                </span>
              </span>
            )}
          </div>

          <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
            {steps.map((s) => (
              <div
                key={s.label}
                className={cn(
                  "flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5",
                  s.done
                    ? "border-emerald-500/30 bg-emerald-500/5"
                    : "border-line bg-canvas",
                )}
              >
                {s.done ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <Circle className="h-4 w-4 shrink-0 text-muted" />
                )}
                <div className="min-w-0">
                  <div className="text-xs font-bold text-navy-900">{s.label}</div>
                  <div className="truncate text-[11px] text-muted">{s.detail}</div>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
