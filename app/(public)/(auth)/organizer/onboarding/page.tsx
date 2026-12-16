"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  FileCheck2,
  Loader2,
  Lock,
  ShieldCheck,
  Trash2,
  Upload,
  User,
} from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/input";
import { getApiErrorMessage } from "@/lib/api";
import { hasOrganizerRole } from "@/lib/organizer-access";
import { roleHomePath } from "@/lib/roles";
import { cn } from "@/lib/utils";
import {
  addOrganizerDocument,
  checkOrganizerProfile,
  createOrganizerProfile,
  deleteOrganizerDocument,
  listOrganizerDocuments,
  maskSensitiveFileName,
  requiredDocTypesForOrganizer,
  submitVerification,
  updateOrganizerProfile,
  type OrganizerDocumentRecord,
  type OrganizerEntityType,
  type OrganizerProfileRecord,
} from "@/services/organizerServices";

interface DocSlot {
  key: string;
  docType: OrganizerDocumentRecord["doc_type"];
  label: string;
  required: boolean;
  sensitive?: boolean;
  hint: string;
}

const INDIVIDUAL_DOCS: DocSlot[] = [
  {
    key: "ktp",
    docType: "ktp",
    label: "KTP Penanggung Jawab",
    required: true,
    sensitive: true,
    hint: "Foto/scan KTP asli sesuai nama penanggung jawab (maks. 5 MB)",
  },
  {
    key: "npwp",
    docType: "npwp",
    label: "NPWP Pribadi",
    required: true,
    sensitive: true,
    hint: "Foto/scan kartu NPWP pribadi (maks. 5 MB)",
  },
  {
    key: "portfolio",
    docType: "other",
    label: "Portofolio Event Sebelumnya",
    required: false,
    hint: "Opsional · PDF/gambar dokumentasi event sebelumnya",
  },
];

const BUSINESS_DOCS: DocSlot[] = [
  {
    key: "ktp",
    docType: "ktp",
    label: "KTP Penanggung Jawab",
    required: true,
    sensitive: true,
    hint: "Foto/scan KTP direktur atau PIC resmi (maks. 5 MB)",
  },
  {
    key: "npwp",
    docType: "npwp",
    label: "NPWP Badan Usaha",
    required: true,
    sensitive: true,
    hint: "Foto/scan NPWP atas nama PT/CV/Yayasan/Komunitas",
  },
  {
    key: "nib",
    docType: "nib",
    label: "NIB (Nomor Induk Berusaha)",
    required: true,
    hint: "Dokumen NIB aktif dari OSS (PDF/gambar)",
  },
  {
    key: "akta",
    docType: "akta",
    label: "Akta Pendirian + SK Kemenkumham",
    required: true,
    hint: "Salinan akta pendirian dan pengesahan Kemenkumham",
  },
  {
    key: "surat_kuasa",
    docType: "other",
    label: "Surat Kuasa / Portofolio Event",
    required: false,
    hint: "Opsional · Surat kuasa PIC atau portofolio event sebelumnya",
  },
];

export default function OrganizerOnboardingPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, isLoading: authLoading } = useAuth();

  const [step, setStep] = useState<"profile" | "documents">("profile");
  const [profile, setProfile] = useState<OrganizerProfileRecord | null>(null);
  const [documents, setDocuments] = useState<OrganizerDocumentRecord[]>([]);
  const [loading, setLoading] = useState(true);

  // Profile form state
  const [name, setName] = useState("");
  const [organizerType, setOrganizerType] = useState<OrganizerEntityType>("perorangan");
  const [useCustomPicOrEmail, setUseCustomPicOrEmail] = useState(false);
  const [picName, setPicName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [city, setCity] = useState("");
  const [address, setAddress] = useState("");
  const [description, setDescription] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [instagramUrl, setInstagramUrl] = useState("");
  const [websiteUrl, setWebsiteUrl] = useState("");

  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.replace("/login?next=/organizer/onboarding");
      return;
    }
    if (!hasOrganizerRole(user)) {
      router.replace(roleHomePath(user));
      return;
    }

    let active = true;
    void (async () => {
      try {
        const existing = await checkOrganizerProfile();
        if (!active) return;

        if (existing) {
          setProfile(existing);
          setName(existing.name ?? "");
          setOrganizerType(existing.organizer_type ?? "perorangan");
          const existingPic = existing.pic_name ?? user.name ?? "";
          const existingEmail = existing.contact_email ?? user.email ?? "";
          setPicName(existingPic);
          setContactPhone(existing.contact_phone ?? "");
          setContactEmail(existingEmail);
          setUseCustomPicOrEmail(
            existingPic.trim() !== (user.name ?? "").trim() ||
              existingEmail.trim().toLowerCase() !== (user.email ?? "").trim().toLowerCase(),
          );
          setCity(existing.city ?? "");
          setAddress(existing.address ?? "");
          setDescription(existing.description ?? "");
          setLogoUrl(existing.logo_url ?? "");
          setInstagramUrl(existing.instagram_url ?? "");
          setWebsiteUrl(existing.website_url ?? "");

          const docs = await listOrganizerDocuments().catch(() => [] as OrganizerDocumentRecord[]);
          if (active) setDocuments(docs);

          if (searchParams.get("step") === "documents") {
            setStep("documents");
          }
        } else {
          setPicName(user.name ?? "");
          setContactEmail(user.email ?? "");
        }
      } catch (err) {
        if (active) {
          setErrorMsg(getApiErrorMessage(err, "Gagal memuat data profil organizer."));
        }
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [authLoading, router, searchParams, user]);

  async function handleSaveProfile(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (savingProfile) return;

    const effectivePic = (useCustomPicOrEmail ? picName : user?.name || picName).trim();
    const effectiveEmail = (useCustomPicOrEmail ? contactEmail : user?.email || contactEmail).trim();

    if (!name.trim() || !effectivePic || !contactPhone.trim() || !effectiveEmail) {
      setErrorMsg("Nama EO, nomor WhatsApp, dan data PIC/email bisnis wajib diisi.");
      return;
    }
    if (!city.trim() || !address.trim()) {
      setErrorMsg("Kota dan alamat domisili usaha wajib diisi.");
      return;
    }

    setSavingProfile(true);
    setErrorMsg("");
    setSuccessMsg("");

    const payload = {
      name: name.trim(),
      organizer_type: organizerType,
      pic_name: effectivePic,
      contact_phone: contactPhone.trim(),
      contact_email: effectiveEmail,
      city: city.trim(),
      address: address.trim(),
      description: description.trim(),
      logo_url: logoUrl.trim() || undefined,
      instagram_url: instagramUrl.trim() || undefined,
      website_url: websiteUrl.trim() || undefined,
    };

    try {
      const saved = profile
        ? await updateOrganizerProfile(payload)
        : await createOrganizerProfile(payload);
      setProfile(saved);
      const docs = await listOrganizerDocuments().catch(() => documents);
      setDocuments(docs);
      setStep("documents");
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, "Gagal menyimpan profil organizer."));
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleUploadFile(slot: DocSlot, file: File | null) {
    if (!file || uploadingKey) return;
    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg("Ukuran file melebihi 5 MB. Kompres dokumen lalu coba lagi.");
      return;
    }

    setUploadingKey(slot.key);
    setErrorMsg("");
    setSuccessMsg("");
    try {
      const created = await addOrganizerDocument({ doc_type: slot.docType, file });
      setDocuments((prev) => [...prev, created]);
      setSuccessMsg(`Dokumen ${slot.label} berhasil diunggah.`);
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, `Gagal mengunggah ${slot.label}.`));
    } finally {
      setUploadingKey(null);
    }
  }

  async function handleDeleteDoc(docId: string) {
    if (deletingId) return;
    setDeletingId(docId);
    setErrorMsg("");
    try {
      await deleteOrganizerDocument(docId);
      setDocuments((prev) => prev.filter((d) => d.id !== docId));
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, "Gagal menghapus dokumen."));
    } finally {
      setDeletingId(null);
    }
  }

  async function handleSubmitVerification() {
    if (submitting) return;
    setSubmitting(true);
    setErrorMsg("");
    try {
      await submitVerification();
      router.replace("/organizer");
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, "Gagal mengajukan verifikasi."));
      setSubmitting(false);
    }
  }

  if (authLoading || loading) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <Loader2 className="h-6 w-6 animate-spin text-gold-500" />
        <p className="mt-3 text-sm text-muted">Menyiapkan formulir organizer…</p>
      </div>
    );
  }

  const docSlots = organizerType === "badan_usaha" ? BUSINESS_DOCS : INDIVIDUAL_DOCS;
  const requiredTypes = requiredDocTypesForOrganizer(organizerType);
  const uploadedTypes = new Set(documents.map((d) => d.doc_type));
  const missingRequiredCount = requiredTypes.filter((t) => !uploadedTypes.has(t)).length;
  const canSubmitVerification =
    profile !== null &&
    (profile.verification_status === "draft" || profile.verification_status === "rejected") &&
    missingRequiredCount === 0;

  return (
    <div className="w-full py-2">
      {/* Stepper indicator */}
      <div className="mb-4 flex items-center gap-2 text-xs font-semibold">
        <button
          type="button"
          onClick={() => setStep("profile")}
          className={cn(
            "inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 transition",
            step === "profile"
              ? "bg-navy-900 text-white"
              : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
          )}
        >
          {step === "documents" ? <CheckCircle2 className="h-3.5 w-3.5" /> : <span>1.</span>}
          <span>Profil EO</span>
        </button>
        <span className="text-muted">→</span>
        <button
          type="button"
          disabled={!profile}
          onClick={() => profile && setStep("documents")}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full px-3 py-1 transition",
            step === "documents"
              ? "bg-navy-900 text-white"
              : "border border-line bg-canvas text-muted",
            !profile && "cursor-not-allowed opacity-60",
          )}
        >
          2. Dokumen Verifikasi
        </button>
      </div>

      {errorMsg && (
        <Alert tone="danger" className="mb-4">
          {errorMsg}
        </Alert>
      )}
      {successMsg && !errorMsg && (
        <Alert tone="success" className="mb-4">
          {successMsg}
        </Alert>
      )}

      {profile?.verification_status === "rejected" && profile.rejection_reason && (
        <Alert tone="danger" className="mb-4">
          <p className="font-semibold">Perbaikan diperlukan dari peninjauan sebelumnya:</p>
          <p className="mt-0.5 text-xs">{profile.rejection_reason}</p>
        </Alert>
      )}

      {step === "profile" ? (
        <div>
          <h1 className="type-page text-navy-900">Profil Event Organizer</h1>
          <p className="body-copy mt-1 text-muted">
            Lengkapi identitas penyelenggara. Kamu tetap bisa menyiapkan event sebagai draft
            sambil menunggu verifikasi admin.
          </p>

          <form onSubmit={handleSaveProfile} className="mt-4 space-y-3">
            {/* Jenis Organizer */}
            <div>
              <span className="mb-1.5 block text-xs font-semibold text-navy-800">
                Jenis penyelenggara
              </span>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setOrganizerType("perorangan")}
                  className={cn(
                    "flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition",
                    organizerType === "perorangan"
                      ? "border-navy-900 bg-navy-900 text-white"
                      : "border-line bg-surface text-navy-800 hover:bg-canvas",
                  )}
                >
                  <User className="h-4 w-4 shrink-0" />
                  <div>
                    <div>Perorangan</div>
                    <div className="text-[10px] font-normal opacity-75">2 dokumen: KTP &amp; NPWP</div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setOrganizerType("badan_usaha")}
                  className={cn(
                    "flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition",
                    organizerType === "badan_usaha"
                      ? "border-navy-900 bg-navy-900 text-white"
                      : "border-line bg-surface text-navy-800 hover:bg-canvas",
                  )}
                >
                  <Building2 className="h-4 w-4 shrink-0" />
                  <div>
                    <div>Badan Usaha</div>
                    <div className="text-[10px] font-normal opacity-75">4 dokumen: PT/CV/NIB</div>
                  </div>
                </button>
              </div>
              <p className="mt-1 text-[11px] text-muted">
                Pilihan ini menentukan daftar dokumen verifikasi yang diminta di langkah berikutnya.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Nama EO / Brand" htmlFor="eo-name" hint="Tampil publik di halaman event">
                <Input
                  id="eo-name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Nusantara Live"
                />
              </Field>

              <Field label="Nomor Telepon / WhatsApp" htmlFor="eo-phone" hint="Untuk dihubungi admin">
                <Input
                  id="eo-phone"
                  required
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="081234567890"
                />
              </Field>
            </div>

            {/* Ringkasan PIC & Email dari akun register (opsional ubah jika berbeda) */}
            <div className="rounded-xl border border-line bg-canvas px-3.5 py-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="min-w-0 text-muted">
                  PIC &amp; Email Kontak:{" "}
                  <strong className="text-navy-900">{user?.name}</strong> ·{" "}
                  <span className="font-mono text-[11px] text-navy-800">{user?.email}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setUseCustomPicOrEmail((v) => !v)}
                  className="shrink-0 cursor-pointer text-[11px] font-semibold text-navy-900 underline underline-offset-2 hover:text-gold-600"
                >
                  {useCustomPicOrEmail ? "Pakai data akun" : "Bedakan PIC / email bisnis"}
                </button>
              </div>
              <p className="mt-1 text-[11px] text-muted">
                Email kontak resmi EO boleh sama atau berbeda dari email login akun.
              </p>

              {useCustomPicOrEmail && (
                <div className="mt-3 grid gap-3 border-t border-line/70 pt-3 sm:grid-cols-2">
                  <Field label="Nama Penanggung Jawab" htmlFor="eo-pic" hint="Sesuai KTP">
                    <Input
                      id="eo-pic"
                      required
                      value={picName}
                      onChange={(e) => setPicName(e.target.value)}
                      placeholder="Nama lengkap sesuai KTP"
                    />
                  </Field>
                  <Field label="Email Bisnis" htmlFor="eo-email">
                    <Input
                      id="eo-email"
                      type="email"
                      required
                      value={contactEmail}
                      onChange={(e) => setContactEmail(e.target.value)}
                      placeholder="eo@brandkamu.id"
                    />
                  </Field>
                </div>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Kota Domisili EO" htmlFor="eo-city" hint="Domisili kantor / penyelenggara">
                <Input
                  id="eo-city"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Jakarta / Bandung / Jogja"
                />
              </Field>
              <Field
                label="Alamat Kantor / Domisili EO"
                htmlFor="eo-address"
                hint="Alamat penyelenggara, bukan lokasi event"
              >
                <Input
                  id="eo-address"
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Jl. Sudirman No. 10"
                />
              </Field>
            </div>

            <Field label="Deskripsi Singkat" htmlFor="eo-desc" hint="Tampil publik">
              <Textarea
                id="eo-desc"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Ceritakan fokus konser atau event yang biasa kamu selenggarakan..."
              />
            </Field>

            <div className="rounded-xl border border-line/80 bg-canvas/50 p-3">
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted">
                Info Tambahan (Opsional)
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                <Field label="Instagram" htmlFor="eo-ig">
                  <Input
                    id="eo-ig"
                    value={instagramUrl}
                    onChange={(e) => setInstagramUrl(e.target.value)}
                    placeholder="@namapromotor"
                  />
                </Field>
                <Field label="Website" htmlFor="eo-web">
                  <Input
                    id="eo-web"
                    value={websiteUrl}
                    onChange={(e) => setWebsiteUrl(e.target.value)}
                    placeholder="https://brandkamu.id"
                  />
                </Field>
                <div className="sm:col-span-2">
                  <Field label="URL Logo" htmlFor="eo-logo">
                    <Input
                      id="eo-logo"
                      value={logoUrl}
                      onChange={(e) => setLogoUrl(e.target.value)}
                      placeholder="https://.../logo.png"
                    />
                  </Field>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2 pt-2">
              <Button type="submit" disabled={savingProfile} className="w-full">
                {savingProfile ? "Menyimpan profil…" : "Simpan & Lanjut ke Dokumen"}
                <ArrowRight className="h-4 w-4" />
              </Button>
              {profile && (
                <Link
                  href="/organizer"
                  className="text-center text-xs font-medium text-muted underline-offset-4 hover:text-navy-900 hover:underline"
                >
                  Masuk ke Dashboard EO dulu
                </Link>
              )}
            </div>
          </form>
        </div>
      ) : (
        <div>
          <h1 className="type-page text-navy-900">Dokumen Verifikasi</h1>
          <p className="body-copy mt-1 text-muted">
            Jenis akun:{" "}
            <strong className="text-navy-900">
              {organizerType === "badan_usaha" ? "Badan Usaha" : "Perorangan"}
            </strong>
            . Unggah dokumen wajib di bawah untuk mengajukan verifikasi admin.
          </p>

          <div className="mt-3 flex items-center gap-2 rounded-xl border border-line bg-canvas px-3 py-2 text-[11px] text-muted">
            <Lock className="h-3.5 w-3.5 shrink-0 text-gold-600" />
            <span>
              Dokumen KTP &amp; NPWP bersifat sensitif dan ditampilkan tersamar di ringkasan demi
              keamanan privasi.
            </span>
          </div>

          <div className="mt-4 space-y-2.5">
            {docSlots.map((slot) => {
              const matchedDocs = documents.filter((d) => d.doc_type === slot.docType);
              const isUploaded = matchedDocs.length > 0;
              const isUploading = uploadingKey === slot.key;

              return (
                <div
                  key={slot.key}
                  className={cn(
                    "rounded-xl border p-3.5 transition",
                    isUploaded
                      ? "border-emerald-500/35 bg-emerald-500/5"
                      : "border-line bg-surface",
                  )}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-bold text-navy-900 sm:text-sm">
                          {slot.label}
                        </span>
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-[10px] font-semibold",
                            slot.required
                              ? "bg-amber-500/15 text-amber-800 dark:text-amber-300"
                              : "bg-canvas text-muted",
                          )}
                        >
                          {slot.required ? "Wajib" : "Opsional"}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-muted">{slot.hint}</p>
                    </div>

                    <label
                      className={cn(
                        "inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition",
                        isUploaded
                          ? "border-emerald-600/30 bg-surface text-emerald-700 hover:bg-emerald-50 dark:text-emerald-300"
                          : "border-navy-900 bg-navy-900 text-white hover:bg-navy-800",
                        isUploading && "pointer-events-none opacity-60",
                      )}
                    >
                      {isUploading ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Upload className="h-3.5 w-3.5" />
                      )}
                      {isUploading ? "Mengunggah…" : isUploaded ? "Tambah" : "Unggah"}
                      <input
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png,.webp"
                        className="sr-only"
                        onChange={(e) => {
                          const file = e.target.files?.[0] ?? null;
                          e.currentTarget.value = "";
                          void handleUploadFile(slot, file);
                        }}
                      />
                    </label>
                  </div>

                  {matchedDocs.length > 0 && (
                    <div className="mt-2.5 space-y-1.5 border-t border-line/60 pt-2">
                      {matchedDocs.map((doc) => (
                        <div
                          key={doc.id}
                          className="flex items-center justify-between gap-2 text-xs"
                        >
                          <span className="inline-flex min-w-0 items-center gap-1.5 text-navy-800">
                            <FileCheck2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                            <span className="truncate font-mono text-[11px]">
                              {maskSensitiveFileName(doc.doc_type, doc.file_name)}
                            </span>
                          </span>
                          <button
                            type="button"
                            disabled={deletingId === doc.id}
                            onClick={() => void handleDeleteDoc(doc.id)}
                            aria-label="Hapus dokumen"
                            className="inline-flex cursor-pointer items-center text-muted transition hover:text-danger disabled:opacity-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="mt-5 space-y-2.5">
            <Button
              type="button"
              disabled={!canSubmitVerification || submitting}
              onClick={() => void handleSubmitVerification()}
              className="w-full bg-gold-500 text-navy-950 hover:bg-gold-400"
            >
              <ShieldCheck className="h-4 w-4" />
              {submitting
                ? "Mengajukan verifikasi…"
                : missingRequiredCount > 0
                  ? `Lengkapi ${missingRequiredCount} Dokumen Wajib Dulu`
                  : "Ajukan Verifikasi Admin"}
            </Button>

            <div className="flex items-center justify-between gap-2 pt-1 text-xs">
              <button
                type="button"
                onClick={() => setStep("profile")}
                className="inline-flex cursor-pointer items-center gap-1 font-medium text-muted hover:text-navy-900"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Kembali ke Profil
              </button>
              <Link
                href="/organizer"
                className="font-semibold text-navy-900 underline-offset-4 hover:text-gold-600 hover:underline"
              >
                Simpan Draft &amp; Masuk Dashboard →
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
