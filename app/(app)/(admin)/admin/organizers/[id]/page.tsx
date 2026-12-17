"use client";

import { use, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { notFound, useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  BadgeCheck,
  CheckCheck,
  CheckCircle2,
  ClipboardCheck,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Loader2,
  Lock,
  Maximize2,
  ShieldCheck,
  X,
  XCircle,
} from "lucide-react";
import { StatusBadge } from "@/components/shared/status-badge";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { EmptyState } from "@/components/ui/empty-state";
import { Textarea } from "@/components/ui/input";
import { getApiErrorMessage } from "@/lib/api";
import { organizerStatusMeta } from "@/lib/constants";
import { cn, formatDate, formatDateTime } from "@/lib/utils";
import {
  getAdminOrganizer,
  logAdminOrganizerDocumentAccess,
  rejectOrganizer,
  verifyOrganizer,
  type AdminOrganizerDocument,
  type AdminOrganizerRecord,
} from "@/services/adminServices";
import {
  downloadOrganizerDocument,
  maskSensitiveFileName,
  type OrganizerDocumentRecord,
} from "@/services/organizerServices";

const DOC_TYPE_LABELS: Record<string, string> = {
  ktp: "KTP Penanggung Jawab",
  npwp: "NPWP",
  nib: "NIB",
  akta: "Akta + SK Kemenkumham",
  other: "Dokumen Pendukung",
};

const REJECTION_TEMPLATES = [
  "Dokumen tidak terbaca atau buram. Mohon unggah ulang scan/foto yang jelas.",
  "Nama penanggung jawab di profil tidak sesuai dengan KTP yang diunggah.",
  "Dokumen verifikasi belum lengkap sesuai jenis penyelenggara.",
  "Nama badan usaha tidak sesuai dengan dokumen NPWP, NIB, atau Akta.",
  "Nomor telepon/WhatsApp atau email bisnis tidak dapat dihubungi.",
];

interface ChecklistItem {
  id: string;
  label: string;
  description: string;
  businessOnly?: boolean;
}

const CHECKLIST_ITEMS: ChecklistItem[] = [
  {
    id: "docs_complete",
    label: "Kelengkapan dokumen sesuai jenis organizer",
    description: "Perorangan: KTP & NPWP. Badan usaha: KTP, NPWP, NIB, Akta.",
  },
  {
    id: "pic_matches_ktp",
    label: "Nama penanggung jawab sama dengan nama di KTP",
    description: "Cocokkan akun, profil EO, dan dokumen KTP.",
  },
  {
    id: "entity_matches_docs",
    label: "Nama badan usaha sama dengan NPWP/NIB/Akta",
    description: "Khusus penyelenggara berbentuk badan usaha.",
    businessOnly: true,
  },
  {
    id: "doc_format_valid",
    label: "Nomor dokumen berformat valid",
    description: "KTP 16 digit, NPWP 15/16 digit, NIB 13 digit.",
  },
  {
    id: "contact_reachable",
    label: "Kontak bisa dihubungi",
    description: "Telepon/WhatsApp dan email bisnis aktif.",
  },
  {
    id: "no_duplicate",
    label: "Tidak ada duplikasi",
    description: "KTP/NPWP/email tidak terpakai organizer lain.",
  },
  {
    id: "no_fraud_signal",
    label: "Tidak ada indikasi penipuan",
    description: "Portofolio, deskripsi, atau media sosial wajar.",
  },
];

function isSensitiveDoc(docType: string): boolean {
  return docType === "ktp" || docType === "npwp";
}

interface PreviewEntry {
  url: string;
  mime: string;
  isImage: boolean;
  isPdf: boolean;
}

export default function AdminOrganizerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();

  const [organizer, setOrganizer] = useState<AdminOrganizerRecord | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [actionSuccess, setActionSuccess] = useState("");

  // Inline document viewer state
  const [activeDocId, setActiveDocId] = useState<string | null>(null);
  const [previews, setPreviews] = useState<Record<string, PreviewEntry>>({});
  const [loadingPreviewId, setLoadingPreviewId] = useState<string | null>(null);
  const [previewErrors, setPreviewErrors] = useState<Record<string, string>>({});
  const [revealedDocs, setRevealedDocs] = useState<Record<string, boolean>>({});
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const previewUrlsRef = useRef<string[]>([]);

  // Checklist & decision state
  const [checkedMap, setCheckedMap] = useState<Record<string, boolean>>({});
  const [confirmApprove, setConfirmApprove] = useState(false);
  const [approveSuccessOpen, setApproveSuccessOpen] = useState(false);
  const [rejectSuccessOpen, setRejectSuccessOpen] = useState(false);
  const [showRejectBox, setShowRejectBox] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [submittingDecision, setSubmittingDecision] = useState(false);
  const profileSectionRef = useRef<HTMLDivElement | null>(null);

  const loadPreviewForDoc = useCallback(
    async (doc: AdminOrganizerDocument, currentOrganizerId: string, logAccess: boolean) => {
      setLoadingPreviewId(doc.id);
      setPreviewErrors((prev) => ({ ...prev, [doc.id]: "" }));
      try {
        if (logAccess && isSensitiveDoc(doc.doc_type)) {
          void logAdminOrganizerDocumentAccess(
            currentOrganizerId,
            doc.id,
            doc.doc_type,
            "reveal",
          ).catch(() => undefined);
        }
        const blob = await downloadOrganizerDocument(doc.id);
        const mime = blob.type || "";
        const lowerName = doc.file_name.toLowerCase();
        const isImage =
          mime.startsWith("image/") || /\.(jpg|jpeg|png|webp|gif)$/i.test(lowerName);
        const isPdf = mime === "application/pdf" || lowerName.endsWith(".pdf");
        const typedBlob = !mime && isPdf ? new Blob([blob], { type: "application/pdf" }) : blob;
        const url = URL.createObjectURL(typedBlob);
        previewUrlsRef.current.push(url);
        setPreviews((prev) => ({
          ...prev,
          [doc.id]: { url, mime: typedBlob.type, isImage, isPdf },
        }));
      } catch (err) {
        setPreviewErrors((prev) => ({
          ...prev,
          [doc.id]: getApiErrorMessage(
            err,
            "Berkas dokumen tidak tersedia di server (mungkin data seed lama tanpa file fisik).",
          ),
        }));
      } finally {
        setLoadingPreviewId((curr) => (curr === doc.id ? null : curr));
      }
    },
    [],
  );

  useEffect(() => {
    return () => {
      previewUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
      previewUrlsRef.current = [];
    };
  }, []);

  useEffect(() => {
    if (!modalOpen && !approveSuccessOpen && !rejectSuccessOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setModalOpen(false);
        setApproveSuccessOpen(false);
        setRejectSuccessOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [modalOpen, approveSuccessOpen, rejectSuccessOpen]);

  useEffect(() => {
    let active = true;
    getAdminOrganizer(id)
      .then((data) => {
        if (!active) return;
        setOrganizer(data);
        setLoadError("");
        const firstDoc = data.documents?.[0];
        if (firstDoc) {
          setActiveDocId(firstDoc.id);
          if (!isSensitiveDoc(firstDoc.doc_type)) {
            void loadPreviewForDoc(firstDoc, data.id, false);
          }
        }
      })
      .catch((error) => {
        if (!active) return;
        setOrganizer(null);
        setLoadError(getApiErrorMessage(error, "Gagal memuat detail organizer."));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, loadPreviewForDoc]);

  function handleSelectDoc(doc: AdminOrganizerDocument) {
    setActiveDocId(doc.id);
    if (!organizer) return;
    if (!previews[doc.id] && (!isSensitiveDoc(doc.doc_type) || revealedDocs[doc.id])) {
      void loadPreviewForDoc(doc, organizer.id, false);
    }
  }

  function handleRevealAndLoad(doc: AdminOrganizerDocument) {
    if (!organizer) return;
    setRevealedDocs((prev) => ({ ...prev, [doc.id]: true }));
    if (!previews[doc.id]) {
      void loadPreviewForDoc(doc, organizer.id, true);
    } else {
      void logAdminOrganizerDocumentAccess(organizer.id, doc.id, doc.doc_type, "reveal").catch(
        () => undefined,
      );
    }
  }

  async function handleDownloadDocument(doc: AdminOrganizerDocument) {
    if (!organizer || downloadingId) return;
    setDownloadingId(doc.id);
    setActionError("");
    try {
      if (isSensitiveDoc(doc.doc_type)) {
        void logAdminOrganizerDocumentAccess(organizer.id, doc.id, doc.doc_type, "download").catch(
          () => undefined,
        );
      }
      const existingUrl = previews[doc.id]?.url;
      let downloadUrl = existingUrl;
      let shouldRevoke = false;
      if (!downloadUrl) {
        const blob = await downloadOrganizerDocument(doc.id);
        downloadUrl = URL.createObjectURL(blob);
        shouldRevoke = true;
      }
      const anchor = window.document.createElement("a");
      anchor.href = downloadUrl;
      anchor.download = doc.file_name || `${doc.doc_type}-${doc.id}`;
      window.document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      if (shouldRevoke) {
        const toRevoke = downloadUrl;
        window.setTimeout(() => URL.revokeObjectURL(toRevoke), 1000);
      }
    } catch (err) {
      setActionError(
        getApiErrorMessage(err, "Gagal mengunduh berkas dokumen. Pastikan file tersedia."),
      );
    } finally {
      setDownloadingId(null);
    }
  }

  async function handleApprove() {
    if (!organizer || submittingDecision) return;
    setSubmittingDecision(true);
    setActionError("");
    setActionSuccess("");
    try {
      const updated = await verifyOrganizer(organizer.id);
      setOrganizer((prev) =>
        prev
          ? {
              ...prev,
              verification_status: updated.verification_status ?? "verified",
              verified_at: updated.verified_at ?? new Date().toISOString(),
              verified_by: updated.verified_by ?? prev.verified_by,
              rejection_reason: null,
            }
          : prev,
      );
      setConfirmApprove(false);
      setActionSuccess("Organizer berhasil diverifikasi dan tercatat di audit log.");
      setApproveSuccessOpen(true);
      router.refresh();
    } catch (err) {
      setActionError(getApiErrorMessage(err, "Gagal menyetujui verifikasi organizer."));
    } finally {
      setSubmittingDecision(false);
    }
  }

  async function handleReject() {
    if (!organizer || submittingDecision) return;
    const trimmed = rejectReason.trim();
    if (trimmed.length < 5 || trimmed.length > 500) {
      setActionError("Alasan penolakan wajib diisi antara 5 hingga 500 karakter.");
      return;
    }
    setSubmittingDecision(true);
    setActionError("");
    setActionSuccess("");
    try {
      const updated = await rejectOrganizer(organizer.id, trimmed);
      setOrganizer((prev) =>
        prev
          ? {
              ...prev,
              verification_status: updated.verification_status ?? "rejected",
              rejection_reason: updated.rejection_reason ?? trimmed,
            }
          : prev,
      );
      setShowRejectBox(false);
      setRejectReason("");
      setActionSuccess(
        "Pengajuan verifikasi ditolak. Alasan dikirim ke organizer & tercatat di audit log.",
      );
      setRejectSuccessOpen(true);
      router.refresh();
    } catch (err) {
      setActionError(getApiErrorMessage(err, "Gagal menolak verifikasi organizer."));
    } finally {
      setSubmittingDecision(false);
    }
  }

  if (isLoading) {
    return (
      <main className="section-stack">
        <Alert tone="info">Memuat workspace review organizer…</Alert>
      </main>
    );
  }
  if (loadError) {
    return (
      <main className="section-stack">
        <Alert tone="danger">{loadError}</Alert>
      </main>
    );
  }
  if (!organizer) notFound();

  const status = organizer.verification_status ?? "draft";
  const isPending = status === "pending";
  const isBusiness = organizer.organizer_type === "badan_usaha";
  const documents = organizer.documents ?? [];
  const activeDoc = documents.find((d) => d.id === activeDocId) ?? documents[0] ?? null;
  const activePreview = activeDoc ? previews[activeDoc.id] : undefined;
  const activeSensitive = activeDoc ? isSensitiveDoc(activeDoc.doc_type) : false;
  const activeRevealed = activeDoc ? Boolean(revealedDocs[activeDoc.id]) : false;
  const canShowActivePreview = Boolean(activePreview && (!activeSensitive || activeRevealed));

  const activeChecklist = CHECKLIST_ITEMS.filter((item) => !item.businessOnly || isBusiness);
  const checkedCount = activeChecklist.filter((item) => checkedMap[item.id]).length;
  const allChecked = activeChecklist.length > 0 && checkedCount === activeChecklist.length;

  function handleToggleCheckAll() {
    if (allChecked) {
      setCheckedMap({});
      return;
    }
    const next: Record<string, boolean> = {};
    for (const item of activeChecklist) {
      next[item.id] = true;
    }
    setCheckedMap(next);
  }

  const initial = (organizer.name.trim()[0] || "E").toUpperCase();

  return (
    <main className="space-y-4">
      {actionError && <Alert tone="danger">{actionError}</Alert>}
      {actionSuccess && <Alert tone="success">{actionSuccess}</Alert>}

      {/* Unified 3-Column Assessment Shell matching reference */}
      <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-lg">
        {/* TOP COMPACT BAR */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-surface px-4 py-3.5 shadow-xs sm:px-5">
          <div className="flex min-w-0 flex-wrap items-center gap-3">
            <Link
              href="/admin/organizers"
              className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs font-bold uppercase tracking-wider text-navy-800 shadow-xs transition hover:border-navy-900/30 hover:text-navy-900 hover:shadow-sm"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Antrean
            </Link>
            <span className="h-5 w-px bg-line" aria-hidden="true" />
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line bg-canvas font-display text-sm font-extrabold text-navy-900 shadow-sm">
              {initial}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate text-base font-extrabold text-navy-900">
                  {organizer.name}
                </h1>
                <StatusBadge value={status} map={organizerStatusMeta} className="shadow-sm" />
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] font-semibold text-muted">
                <span className="rounded-md border border-line bg-canvas px-1.5 py-0.5 font-mono text-[10px] font-semibold shadow-2xs">
                  EO-{organizer.id.slice(0, 8).toUpperCase()}
                </span>
                <span>· {isBusiness ? "Badan Usaha" : "Perorangan"}</span>
                {organizer.city && <span>· {organizer.city}</span>}
              </div>
            </div>
          </div>

          <div
            className={cn(
              "inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold tracking-wide shadow-md",
              allChecked
                ? "bg-emerald-500 text-white"
                : "bg-gold-500 text-navy-950",
            )}
          >
            <ShieldCheck className="h-4 w-4" />
            <span>
              {checkedCount}/{activeChecklist.length} CHECKLIST TERPENUHI
            </span>
          </div>
        </header>

        {/* 3-COLUMN BODY: Left (Documents + Entity Metadata) | Center (Document Viewer) | Right (Checklist + Decision) */}
        <div className="grid xl:grid-cols-[280px_minmax(0,1fr)_330px]">
          {/* LEFT RAIL: Numbered Evidence List + Entity Metadata */}
          <aside className="flex flex-col border-b border-line bg-canvas/50 xl:border-b-0 xl:border-r">
            {/* Document List */}
            <div className="p-4">
              <div className="mb-3 text-[11px] font-extrabold uppercase tracking-wider text-navy-800">
                Dokumen Verifikasi ({documents.length})
              </div>

              {documents.length === 0 ? (
                <p className="rounded-xl border border-dashed border-line bg-surface p-3 text-xs font-medium text-muted shadow-xs">
                  Belum ada dokumen diunggah.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {documents.map((doc, idx) => {
                    const isActive = activeDoc?.id === doc.id;
                    const sensitive = isSensitiveDoc(doc.doc_type);
                    const revealed = Boolean(revealedDocs[doc.id]);
                    const label = DOC_TYPE_LABELS[doc.doc_type] ?? doc.doc_type.toUpperCase();
                    const fileDisplay =
                      sensitive && !revealed
                        ? maskSensitiveFileName(
                            doc.doc_type as OrganizerDocumentRecord["doc_type"],
                            doc.file_name,
                          )
                        : doc.file_name;

                    return (
                      <button
                        key={doc.id}
                        type="button"
                        onClick={() => handleSelectDoc(doc)}
                        className={cn(
                          "flex w-full cursor-pointer items-center gap-3 rounded-xl border p-2.5 text-left transition-all",
                          isActive
                            ? "border-gold-500 bg-surface shadow-md ring-1 ring-gold-500/35"
                            : "border-line bg-surface shadow-sm hover:border-navy-900/25 hover:shadow-md",
                        )}
                      >
                        <span
                          className={cn(
                            "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold shadow-xs",
                            isActive
                              ? "bg-gold-500 text-navy-950"
                              : "border border-line bg-canvas text-navy-800",
                          )}
                        >
                          {idx + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-xs font-bold text-navy-900">{label}</div>
                          <div className="mt-1 flex items-center gap-1.5">
                            {sensitive && (
                              <span className="inline-flex items-center gap-0.5 rounded-md bg-warning-soft px-1.5 py-0.5 text-[9px] font-extrabold uppercase text-warning shadow-2xs">
                                <Lock className="h-2.5 w-2.5" /> Sensitif
                              </span>
                            )}
                            <span className="truncate font-mono text-[10px] font-semibold text-muted">
                              {fileDisplay}
                            </span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Entity Metadata (below document list, matching reference) */}
            <div ref={profileSectionRef} id="profil-organizer" className="border-t border-line p-4">
              <div className="mb-3 text-[11px] font-extrabold uppercase tracking-wider text-navy-800">
                Informasi Organizer
              </div>

              <dl className="space-y-3 rounded-xl border border-line bg-surface p-3.5 text-xs shadow-sm">
                <div>
                  <dt className="text-[10px] font-bold uppercase tracking-wider text-muted">
                    Penanggung Jawab (PIC)
                  </dt>
                  <dd className="mt-0.5 text-[13px] font-bold text-navy-900">
                    {organizer.pic_name || organizer.owner_name || "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-[10px] font-bold uppercase tracking-wider text-muted">
                    Email Akun &amp; Bisnis
                  </dt>
                  <dd className="mt-0.5 truncate font-bold text-navy-900">
                    {organizer.owner_email || "—"}
                  </dd>
                  {organizer.contact_email &&
                    organizer.contact_email !== organizer.owner_email && (
                      <dd className="truncate text-[11px] font-semibold text-muted">
                        {organizer.contact_email}
                      </dd>
                    )}
                </div>
                <div>
                  <dt className="text-[10px] font-bold uppercase tracking-wider text-muted">
                    Telepon / WhatsApp
                  </dt>
                  <dd className="mt-0.5 font-bold text-navy-900">
                    {organizer.contact_phone || "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-[10px] font-bold uppercase tracking-wider text-muted">
                    Domisili &amp; Alamat
                  </dt>
                  <dd className="mt-0.5 font-semibold leading-snug text-navy-900">
                    {[organizer.city, organizer.address].filter(Boolean).join(" · ") || "—"}
                  </dd>
                </div>
                <div className="grid grid-cols-2 gap-2 border-t border-line/70 pt-2.5">
                  <div>
                    <dt className="text-[10px] font-bold uppercase tracking-wider text-muted">
                      Daftar
                    </dt>
                    <dd className="mt-0.5 text-[11px] font-bold text-navy-900">
                      {organizer.created_at
                        ? formatDate(organizer.created_at, { dateStyle: "medium" })
                        : "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[10px] font-bold uppercase tracking-wider text-muted">
                      Pengajuan
                    </dt>
                    <dd className="mt-0.5 text-[11px] font-bold text-navy-900">
                      {organizer.submitted_at
                        ? formatDate(organizer.submitted_at, { dateStyle: "medium" })
                        : status === "pending" && organizer.updated_at
                          ? formatDate(organizer.updated_at, { dateStyle: "medium" })
                          : "Belum"}
                    </dd>
                  </div>
                </div>
                {(organizer.instagram_url || organizer.website_url) && (
                  <div className="border-t border-line/70 pt-2.5">
                    <dt className="text-[10px] font-bold uppercase tracking-wider text-muted">
                      Media Sosial / Web
                    </dt>
                    <dd className="mt-0.5 truncate text-[11px] font-semibold text-navy-900">
                      {[organizer.instagram_url, organizer.website_url].filter(Boolean).join(" · ")}
                    </dd>
                  </div>
                )}
                {organizer.description && (
                  <div className="border-t border-line/70 pt-2.5">
                    <dt className="text-[10px] font-bold uppercase tracking-wider text-muted">
                      Deskripsi
                    </dt>
                    <dd className="mt-0.5 font-medium leading-relaxed text-navy-800">
                      {organizer.description}
                    </dd>
                  </div>
                )}
              </dl>

              {organizer.rejection_reason && (
                <div className="mt-3 rounded-xl border border-red-500/35 bg-danger-soft p-3 text-[11px] text-danger shadow-sm">
                  <div className="flex items-center gap-1 font-extrabold">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" /> Penolakan Sebelumnya
                  </div>
                  <p className="mt-1 font-medium leading-relaxed">{organizer.rejection_reason}</p>
                </div>
              )}

              {organizer.verified_at && status === "verified" && (
                <div className="mt-3 flex items-center gap-1.5 rounded-xl border border-emerald-500/35 bg-success-soft px-3 py-2.5 text-[11px] font-bold text-success shadow-sm">
                  <BadgeCheck className="h-4 w-4 shrink-0" />
                  <span>Terverifikasi {formatDateTime(organizer.verified_at)}</span>
                </div>
              )}
            </div>
          </aside>

          {/* CENTER STAGE: Inline Document Previewer */}
          <section className="flex min-w-0 flex-col border-b border-line bg-surface xl:border-b-0 xl:border-r">
            {!activeDoc ? (
              <div className="flex flex-1 items-center justify-center p-8">
                <EmptyState
                  title="Belum ada dokumen"
                  description="Organizer belum mengunggah berkas verifikasi."
                />
              </div>
            ) : (
              <>
                {/* Center Document Header Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line bg-canvas text-gold-600">
                      <FileText className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold text-navy-900">
                        {DOC_TYPE_LABELS[activeDoc.doc_type] ?? activeDoc.doc_type.toUpperCase()}
                      </div>
                      <div className="truncate font-mono text-[11px] text-muted">
                        {activeDoc.doc_type.toUpperCase()}
                        {activeDoc.created_at
                          ? ` · DIUNGGAH ${formatDateTime(activeDoc.created_at)}`
                          : ""}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {canShowActivePreview && (
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => setModalOpen(true)}
                        className="bg-gold-500 font-bold text-navy-950 shadow-sm hover:bg-gold-400"
                      >
                        <Maximize2 className="h-3.5 w-3.5" /> Modal Penuh
                      </Button>
                    )}
                    {canShowActivePreview && activePreview && (
                      <a
                        href={activePreview.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-outline btn-sm shadow-xs"
                      >
                        <ExternalLink className="h-3.5 w-3.5" /> Tab Baru
                      </a>
                    )}
                    {activeSensitive && activeRevealed && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="shadow-xs"
                        onClick={() =>
                          setRevealedDocs((prev) => ({ ...prev, [activeDoc.id]: false }))
                        }
                      >
                        <EyeOff className="h-3.5 w-3.5" /> Samarkan
                      </Button>
                    )}
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="shadow-xs"
                      disabled={downloadingId === activeDoc.id}
                      onClick={() => void handleDownloadDocument(activeDoc)}
                    >
                      <Download className="h-3.5 w-3.5" />
                      {downloadingId === activeDoc.id ? "…" : "Unduh"}
                    </Button>
                  </div>
                </div>

                {/* Center Document Canvas */}
                <div className="relative flex min-h-[560px] flex-1 items-center justify-center bg-canvas p-4">
                  {activeSensitive && !activeRevealed ? (
                    <div className="max-w-sm rounded-2xl border border-line bg-surface p-6 text-center shadow-card">
                      <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-warning-soft text-warning">
                        <Lock className="h-5 w-5" />
                      </div>
                      <h3 className="mt-3 text-sm font-bold text-navy-900">
                        Dokumen Sensitif ({activeDoc.doc_type.toUpperCase()}) Disamarkan
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-muted">
                        Klik tombol di bawah untuk membuka pratinjau dokumen. Akses ini dicatat
                        otomatis di audit log admin.
                      </p>
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => handleRevealAndLoad(activeDoc)}
                        className="mt-4 w-full"
                      >
                        <Eye className="h-4 w-4" /> Tampilkan Isi Dokumen
                      </Button>
                    </div>
                  ) : loadingPreviewId === activeDoc.id ? (
                    <div className="flex flex-col items-center gap-2 text-sm text-muted">
                      <Loader2 className="h-6 w-6 animate-spin text-gold-500" />
                      <span>Memuat pratinjau dokumen…</span>
                    </div>
                  ) : previewErrors[activeDoc.id] ? (
                    <div className="max-w-md text-center">
                      <Alert tone="warning">{previewErrors[activeDoc.id]}</Alert>
                    </div>
                  ) : activePreview ? (
                    activePreview.isImage ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={activePreview.url}
                        alt={DOC_TYPE_LABELS[activeDoc.doc_type] ?? activeDoc.file_name}
                        className="max-h-[620px] w-auto rounded-xl border border-line object-contain shadow-md"
                      />
                    ) : activePreview.isPdf ? (
                      <iframe
                        src={activePreview.url}
                        title={activeDoc.file_name}
                        className="h-[620px] w-full rounded-xl border border-line bg-white shadow-md"
                      />
                    ) : (
                      <div className="text-center text-sm text-muted">
                        <p>Pratinjau langsung tidak tersedia untuk format berkas ini.</p>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => void handleDownloadDocument(activeDoc)}
                          className="mt-3"
                        >
                          <Download className="h-3.5 w-3.5" /> Unduh Berkas
                        </Button>
                      </div>
                    )
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => void loadPreviewForDoc(activeDoc, organizer.id, false)}
                    >
                      <Eye className="h-3.5 w-3.5" /> Muat Pratinjau Dokumen
                    </Button>
                  )}
                </div>
              </>
            )}
          </section>

          {/* RIGHT RAIL: Checklist Pemeriksaan + Keputusan */}
          <aside className="flex flex-col justify-between bg-canvas/50 p-4">
            <div className="space-y-4">
              {/* Checklist Header */}
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-navy-900">
                  <ClipboardCheck className="h-4 w-4 text-gold-600" /> Checklist Pemeriksaan
                </span>
                {isPending && (
                  <button
                    type="button"
                    onClick={handleToggleCheckAll}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-line bg-surface px-2.5 py-1 text-[11px] font-bold text-navy-900 shadow-sm transition hover:border-gold-500 hover:shadow-md"
                  >
                    <CheckCheck className="h-3.5 w-3.5 text-gold-600" />
                    {allChecked ? "Reset" : "Centang Semua"}
                  </button>
                )}
              </div>

              {/* Checklist Items */}
              <div className="space-y-2.5">
                {activeChecklist.map((item) => {
                  const checked = Boolean(checkedMap[item.id]);
                  return (
                    <label
                      key={item.id}
                      className={cn(
                        "flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 transition-all",
                        checked
                          ? "border-emerald-500/45 bg-success-soft/80 shadow-md"
                          : "border-line bg-surface shadow-sm hover:border-navy-900/25 hover:shadow-md",
                        !isPending && "cursor-default opacity-80",
                      )}
                    >
                      <input
                        type="checkbox"
                        disabled={!isPending}
                        checked={checked}
                        onChange={(e) =>
                          setCheckedMap((prev) => ({ ...prev, [item.id]: e.target.checked }))
                        }
                        className="mt-0.5 h-4 w-4 shrink-0 accent-emerald-600"
                      />
                      <span className="min-w-0">
                        <span className="block text-[13px] font-bold leading-snug text-navy-900">
                          {item.label}
                        </span>
                        <span className="mt-0.5 block text-[11px] font-medium leading-snug text-muted">
                          {item.description}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Decision Section */}
            <div className="mt-5 rounded-2xl border border-line bg-surface p-4 shadow-md">
              <div className="mb-3 text-[11px] font-extrabold uppercase tracking-wider text-navy-800">
                Keputusan Verifikasi
              </div>

              {!isPending ? (
                <div className="space-y-2.5">
                  <Alert
                    tone={
                      status === "verified"
                        ? "success"
                        : status === "rejected"
                          ? "danger"
                          : "info"
                    }
                  >
                    {status === "verified"
                      ? "Organizer sudah terverifikasi."
                      : status === "rejected"
                        ? "Pengajuan telah ditolak."
                        : "Masih berstatus draft."}
                  </Alert>
                  <ButtonLink
                    href="/admin/organizers"
                    variant="outline"
                    size="sm"
                    className="w-full"
                  >
                    Kembali ke Antrean
                  </ButtonLink>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {!confirmApprove && !showRejectBox && (
                    <>
                      <Button
                        type="button"
                        disabled={!allChecked || submittingDecision}
                        onClick={() => setConfirmApprove(true)}
                        className="w-full"
                        title={
                          !allChecked
                            ? "Centang semua checklist pemeriksaan sebelum menyetujui"
                            : undefined
                        }
                      >
                        <ShieldCheck className="h-4 w-4" />
                        {allChecked
                          ? "Setujui Verifikasi"
                          : `Setujui (${checkedCount}/${activeChecklist.length})`}
                      </Button>
                      <Button
                        type="button"
                        variant="danger"
                        disabled={submittingDecision}
                        onClick={() => setShowRejectBox(true)}
                        className="w-full"
                      >
                        <XCircle className="h-4 w-4" /> Tolak Pengajuan
                      </Button>
                    </>
                  )}

                  {confirmApprove && (
                    <div className="space-y-2.5 rounded-xl border border-emerald-500/35 bg-success-soft p-3">
                      <div className="flex items-start gap-2 text-xs font-semibold text-success">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>
                          Semua pemeriksaan terpenuhi. Setujui <strong>{organizer.name}</strong>?
                        </span>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          size="sm"
                          disabled={submittingDecision}
                          onClick={() => void handleApprove()}
                          className="flex-1"
                        >
                          {submittingDecision ? "Menyimpan…" : "Ya, Setujui"}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={submittingDecision}
                          onClick={() => setConfirmApprove(false)}
                        >
                          Batal
                        </Button>
                      </div>
                    </div>
                  )}

                  {showRejectBox && (
                    <div className="space-y-2.5 rounded-xl border border-red-500/30 bg-danger-soft/60 p-3">
                      <div className="text-xs font-bold text-danger">
                        Alasan Penolakan (5–500 karakter)
                      </div>

                      <div className="flex flex-wrap gap-1">
                        {REJECTION_TEMPLATES.map((tpl) => (
                          <button
                            key={tpl}
                            type="button"
                            onClick={() => setRejectReason(tpl)}
                            className="cursor-pointer rounded-full border border-line bg-surface px-2 py-0.5 text-left text-[10px] font-medium text-navy-800 transition hover:border-danger hover:text-danger"
                          >
                            + {tpl.slice(0, 28)}…
                          </button>
                        ))}
                      </div>

                      <Textarea
                        rows={4}
                        maxLength={500}
                        value={rejectReason}
                        onChange={(e) => setRejectReason(e.target.value)}
                        placeholder="Tuliskan alasan spesifik agar EO tahu bagian yang perlu diperbaiki..."
                      />

                      <div className="flex items-center justify-between text-[11px] text-muted">
                        <span>Min. 5 karakter</span>
                        <span
                          className={cn(
                            "font-mono font-semibold",
                            rejectReason.trim().length < 5 ? "text-danger" : "text-success",
                          )}
                        >
                          {rejectReason.trim().length}/500
                        </span>
                      </div>

                      <div className="flex gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="danger"
                          disabled={
                            submittingDecision ||
                            rejectReason.trim().length < 5 ||
                            rejectReason.trim().length > 500
                          }
                          onClick={() => void handleReject()}
                          className="flex-1"
                        >
                          {submittingDecision ? "Mengirim…" : "Kirim Penolakan"}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={submittingDecision}
                          onClick={() => setShowRejectBox(false)}
                        >
                          Batal
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </aside>
        </div>
      </div>

      {/* Approval Success Pop-up Modal */}
      {approveSuccessOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Verifikasi Organizer Berhasil"
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/70 p-4 backdrop-blur-xs"
        >
          <div className="relative w-full max-w-md rounded-2xl border border-line bg-surface p-6 text-center shadow-2xl">
            <button
              type="button"
              onClick={() => setApproveSuccessOpen(false)}
              aria-label="Tutup pop-up"
              className="absolute right-4 top-4 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-line bg-canvas text-navy-900 transition hover:bg-surface"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-success-soft text-success shadow-md">
              <BadgeCheck className="h-8 w-8" />
            </div>

            <h2 className="mt-4 font-display text-lg font-extrabold text-navy-900">
              Organizer Berhasil Diverifikasi
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Akun <strong className="font-bold text-navy-900">{organizer.name}</strong> kini
              berstatus <strong className="font-bold text-success">Terverifikasi</strong> dan dapat
              mengajukan event untuk tayang. Keputusan ini telah dicatat di audit log admin.
            </p>

            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setApproveSuccessOpen(false);
                  profileSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
                }}
                className="flex-1 shadow-sm"
              >
                Lihat Profil EO
              </Button>
              <ButtonLink href="/admin/organizers" className="flex-1 shadow-md">
                Kembali ke Antrean
              </ButtonLink>
            </div>
          </div>
        </div>
      )}

      {/* Rejection Success Pop-up Modal */}
      {rejectSuccessOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Pengajuan Organizer Ditolak"
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/70 p-4 backdrop-blur-xs"
        >
          <div className="relative w-full max-w-md rounded-2xl border border-line bg-surface p-6 text-center shadow-2xl">
            <button
              type="button"
              onClick={() => setRejectSuccessOpen(false)}
              aria-label="Tutup pop-up"
              className="absolute right-4 top-4 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-line bg-canvas text-navy-900 transition hover:bg-surface"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-danger-soft text-danger shadow-md">
              <XCircle className="h-8 w-8" />
            </div>

            <h2 className="mt-4 font-display text-lg font-extrabold text-navy-900">
              Pengajuan Organizer Ditolak
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Pengajuan <strong className="font-bold text-navy-900">{organizer.name}</strong> telah
              ditolak. Alasan penolakan sudah dikirimkan ke EO agar dapat memperbaiki dokumen dan
              mengajukan ulang.
            </p>

            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
              <Button
                type="button"
                variant="outline"
                onClick={() => setRejectSuccessOpen(false)}
                className="flex-1 shadow-sm"
              >
                Tetap di Halaman
              </Button>
              <ButtonLink href="/admin/organizers" className="flex-1 shadow-md">
                Kembali ke Antrean
              </ButtonLink>
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen Document Preview Modal */}
      {modalOpen && activeDoc && activePreview && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Pratinjau ${activeDoc.file_name}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/85 p-4 backdrop-blur-xs"
        >
          <div className="flex h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl">
            <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3">
              <div className="min-w-0">
                <div className="truncate text-sm font-bold text-navy-900">
                  {DOC_TYPE_LABELS[activeDoc.doc_type] ?? activeDoc.doc_type.toUpperCase()}
                </div>
                <div className="truncate font-mono text-xs text-muted">{activeDoc.file_name}</div>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Tutup modal dokumen"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-line bg-canvas text-navy-900 transition hover:bg-surface"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex flex-1 items-center justify-center overflow-auto bg-canvas p-4">
              {activePreview.isImage ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={activePreview.url}
                  alt={activeDoc.file_name}
                  className="max-h-full max-w-full rounded-lg object-contain"
                />
              ) : (
                <iframe
                  src={activePreview.url}
                  title={activeDoc.file_name}
                  className="h-full w-full rounded-lg bg-white"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
