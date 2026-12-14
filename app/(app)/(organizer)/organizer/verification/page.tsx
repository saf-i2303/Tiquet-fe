"use client";

import { use, useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { BadgeCheck, Download, FileText, ShieldCheck, Trash2, Upload } from "lucide-react";
import { useOrganizerProfile } from "@/components/providers/organizer-profile-context";
import { StatusBadge } from "@/components/shared/status-badge";
import { getApiErrorMessage } from "@/lib/api";
import {
  addOrganizerDocument,
  checkOrganizerProfile,
  deleteOrganizerDocument,
  downloadOrganizerDocument,
  listOrganizerDocuments,
  submitVerification,
  type OrganizerDocumentRecord,
} from "@/services/organizerServices";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { SectionHeading } from "@/components/ui/section-heading";
import { documentStatusMeta, organizerStatusMeta } from "@/lib/constants";
import { organizerEntryRoute } from "@/lib/organizer-access";
import { formatDate } from "@/lib/utils";

const docTypeByLabel: Record<string, OrganizerDocumentRecord["doc_type"]> = {
  "Akta Perusahaan": "akta",
  NPWP: "npwp",
  "KTP Owner": "ktp",
  "Izin Usaha": "nib",
  "Dokumen pendukung": "other",
};

export default function OrganizerVerificationPage({
  searchParams,
}: {
  searchParams: Promise<{ submitted?: string; uploaded?: string; error?: string }>;
}) {
  const { submitted, uploaded, error } = use(searchParams);
  const { profile, setProfile } = useOrganizerProfile();
  const router = useRouter();
  const [documents, setDocuments] = useState<OrganizerDocumentRecord[] | null>(null);
  const [documentsError, setDocumentsError] = useState("");
  const [submittedLocally, setSubmittedLocally] = useState(false);
  const [uploadedLocally, setUploadedLocally] = useState(false);
  const [localError, setLocalError] = useState("");
  const [deletingId, setDeletingId] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [downloadingId, setDownloadingId] = useState("");
  const [downloadError, setDownloadError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCheckingStatus, setIsCheckingStatus] = useState(false);
  const [statusError, setStatusError] = useState("");
  const organizerId = profile?.id;
  const status = profile?.verification_status;

  useEffect(() => {
    if (!organizerId || status === "pending") return;
    let active = true;
    listOrganizerDocuments()
      .then((items) => {
        if (!active) return;
        setDocuments(items);
        setDocumentsError("");
      })
      .catch((loadError) => {
        if (active) {
          setDocuments([]);
          setDocumentsError(getApiErrorMessage(loadError, "Gagal memuat dokumen verifikasi."));
        }
      });

    return () => {
      active = false;
    };
  }, [organizerId, status]);

  async function handleCheckStatus() {
    setIsCheckingStatus(true);
    setStatusError("");
    try {
      const updated = await checkOrganizerProfile();
      setProfile(updated);
      if (!updated || updated.verification_status === "verified") {
        router.replace(organizerEntryRoute(updated));
      }
    } catch (checkError) {
      setStatusError(getApiErrorMessage(checkError, "Gagal memeriksa status verifikasi."));
    } finally {
      setIsCheckingStatus(false);
    }
  }

  async function handleDeleteDocument(id: string) {
    if (!window.confirm("Hapus dokumen ini?")) return;
    setDeletingId(id);
    setDeleteError("");
    try {
      await deleteOrganizerDocument(id);
      setDocuments((current) => (current ?? []).filter((document) => document.id !== id));
    } catch (delError) {
      setDeleteError(getApiErrorMessage(delError, "Gagal menghapus dokumen."));
    } finally {
      setDeletingId("");
    }
  }

  async function handleDownloadDocument(document: OrganizerDocumentRecord) {
    setDownloadingId(document.id);
    setDownloadError("");
    try {
      const blob = await downloadOrganizerDocument(document.id);
      const url = URL.createObjectURL(blob);
      const anchor = window.document.createElement("a");
      anchor.href = url;
      anchor.download = document.file_name || `${document.doc_type}-${document.id}`;
      window.document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (dlError) {
      setDownloadError(
        getApiErrorMessage(dlError, "Gagal mengunduh dokumen. Pastikan berkas tersedia."),
      );
    } finally {
      setDownloadingId("");
    }
  }

  async function handleUpload(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    const form = formEvent.currentTarget;
    const data = new FormData(form);
    const file = data.get("file");
    const label = String(data.get("type") ?? "Akta Perusahaan");

    if (!(file instanceof File) || !file.name) {
      setLocalError("file");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setLocalError("size");
      return;
    }

    try {
      const document = await addOrganizerDocument({
        doc_type: docTypeByLabel[label] ?? "other",
        file,
      });
      form.reset();
      setLocalError("");
      setUploadedLocally(true);
      setDocuments((current) => [...(current ?? []), document]);
    } catch (uploadError) {
      window.alert(
        uploadError instanceof Error ? uploadError.message : "Gagal mengunggah dokumen.",
      );
    }
  }

  async function handleSubmitVerification(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      const currentDocs = await listOrganizerDocuments();
      if (currentDocs.length === 0) {
        setLocalError("documents");
        return;
      }
      const updated = await submitVerification();
      setLocalError("");
      setSubmittedLocally(true);
      setProfile(updated);
    } catch (submitError) {
      window.alert(
        submitError instanceof Error ? submitError.message : "Gagal mengajukan verifikasi.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  if (!profile) return null;

  if (status === "pending") {
    return (
      <main>
        <PageHeader
          kicker="Verifikasi Organizer"
          title="Sedang Ditinjau"
          subtitle="Tim kami sedang meninjau pengajuan verifikasi profil bisnis kamu."
        />
        {(submitted || submittedLocally) && (
          <Alert tone="success" className="mb-5">
            Pengajuan verifikasi berhasil dikirim.
          </Alert>
        )}
        {statusError && <Alert tone="danger" className="mb-5">{statusError}</Alert>}
        <Button type="button" onClick={handleCheckStatus} disabled={isCheckingStatus}>
          {isCheckingStatus ? "Memeriksa…" : "Cek status"}
        </Button>
      </main>
    );
  }

  const activeError = localError || error;
  const canSubmit = status === "draft" || status === "rejected";

  return (
    <main>
      <PageHeader
        kicker="Kepatuhan"
        title="Verifikasi organizer"
        subtitle="Lengkapi dokumen agar event kamu bisa lolos moderasi dan tayang di marketplace."
      />

      {status === "rejected" && (
        <Alert tone="danger" className="mb-5">
          <p className="font-semibold">Pengajuan verifikasi ditolak.</p>
          {profile.rejection_reason && <p>{profile.rejection_reason}</p>}
        </Alert>
      )}
      {(uploaded || uploadedLocally) && (
        <Alert tone="success" className="mb-5">
          Dokumen berhasil diunggah dan menunggu peninjauan admin.
        </Alert>
      )}
      {activeError === "file" && (
        <Alert tone="danger" className="mb-5">
          Pilih file dokumen yang ingin diunggah terlebih dahulu.
        </Alert>
      )}
      {activeError === "size" && (
        <Alert tone="danger" className="mb-5">
          Ukuran file melebihi 5 MB. Kompres dokumen lalu coba lagi.
        </Alert>
      )}
      {activeError === "documents" && (
        <Alert tone="danger" className="mb-5">
          Unggah minimal satu dokumen sebelum mengajukan verifikasi.
        </Alert>
      )}
      {activeError === "not-found" && (
        <Alert tone="danger" className="mb-5">
          Data organizer tidak ditemukan.
        </Alert>
      )}
      {deleteError && (
        <Alert tone="danger" className="mb-5">
          {deleteError}
        </Alert>
      )}
      {downloadError && (
        <Alert tone="danger" className="mb-5">
          {downloadError}
        </Alert>
      )}
      {documentsError && <Alert tone="danger" className="mb-5">{documentsError}</Alert>}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Card className="p-5">
          <CardHeader
            title="Dokumen yang diunggah"
            action={<StatusBadge value={profile.verification_status} map={organizerStatusMeta} />}
          />

          <div className="mt-4 space-y-2">
            {documents?.map((document) => (
              <div
                key={document.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-control border border-line p-3"
              >
                <div className="flex items-center gap-3">
                  <span className="grid h-9 w-9 place-items-center rounded-control bg-info-soft text-info">
                    <FileText className="h-4 w-4" />
                  </span>
                  <div>
                    <div className="text-sm font-semibold text-navy-900">{document.doc_type}</div>
                    <div className="text-xs text-muted">
                      {document.file_name} · diunggah {formatDate(document.created_at ?? "")}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge value="pending" map={documentStatusMeta} />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDownloadDocument(document)}
                    aria-label={`Unduh ${document.file_name}`}
                    disabled={downloadingId === document.id}
                  >
                    <Download className="h-4 w-4 text-navy-700" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDeleteDocument(document.id)}
                    aria-label={`Hapus ${document.file_name}`}
                    disabled={!canSubmit || deletingId === document.id}
                  >
                    <Trash2 className="h-4 w-4 text-danger" />
                  </Button>
                </div>
              </div>
            ))}
          </div>

          <form
            onSubmit={handleUpload}
            hidden={!canSubmit}
            className="mt-5 rounded-control border border-dashed border-line bg-surface p-4"
          >
            <SectionHeading
              as="h3"
              title="Tambah dokumen baru"
              titleClassName="type-label"
              className="mt-0"
            />
            <p className="mt-1 text-xs text-muted">
              Unggah akta perusahaan, NPWP, atau KTP owner. Format PDF/JPG maksimal 5 MB.
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-[200px_1fr_auto]">
              <Field label="Jenis dokumen" htmlFor="type">
                <Select id="type" name="type" defaultValue="Akta Perusahaan">
                  <option value="Akta Perusahaan">Akta Perusahaan</option>
                  <option value="NPWP">NPWP</option>
                  <option value="KTP Owner">KTP Owner</option>
                  <option value="Izin Usaha">Izin Usaha</option>
                  <option value="Dokumen pendukung">Dokumen pendukung</option>
                </Select>
              </Field>
              <Field label="File dokumen" htmlFor="file">
                <Input
                  id="file"
                  name="file"
                  type="file"
                  required
                  accept=".pdf,.jpg,.jpeg,.png"
                />
              </Field>
              <div className="flex items-end">
                <Button type="submit" variant="outline" size="sm" disabled={documents === null}>
                  <Upload className="h-3.5 w-3.5" /> Unggah
                </Button>
              </div>
            </div>
          </form>
        </Card>

        <aside className="section-stack">
          <Card className="p-5">
            <CardHeader
              title={
                <span className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-navy-600" /> Kenapa perlu verifikasi?
                </span>
              }
            />
            <ul className="mt-3 space-y-2 text-sm text-navy-800">
              <li className="flex gap-2">
                <BadgeCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" />
                Meningkatkan kepercayaan calon pembeli.
              </li>
              <li className="flex gap-2">
                <BadgeCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" />
                Event bisa lolos moderasi dan tayang.
              </li>
              <li className="flex gap-2">
                <BadgeCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" />
                Pencairan dana lebih lancar.
              </li>
            </ul>
          </Card>

          <Card className="p-5">
            <form onSubmit={handleSubmitVerification}>
              <CardHeader title="Ajukan verifikasi" />
              <p className="mt-1 text-sm text-muted">
                Pastikan semua dokumen sudah benar. Pengajuan akan ditinjau oleh super admin.
              </p>
              <Button
                type="submit"
                size="sm"
                className="mt-3 w-full"
                disabled={!canSubmit || isSubmitting}
              >
                {canSubmit ? (isSubmitting ? "Mengirim…" : "Kirim pengajuan") : "Sudah terverifikasi"}
              </Button>
            </form>
          </Card>
        </aside>
      </div>
    </main>
  );
}
