"use client";

import { use, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useOrganizerProfile } from "@/components/providers/organizer-profile-context";
import { StatusBadge } from "@/components/shared/status-badge";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Field, Input, Textarea } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { SummaryRow } from "@/components/ui/summary-row";
import { organizerStatusMeta } from "@/lib/constants";
import { getApiErrorMessage } from "@/lib/api";
import { organizerEntryRoute } from "@/lib/organizer-access";
import { formatDate } from "@/lib/utils";
import {
  createOrganizerProfile,
  updateOrganizerProfile,
} from "@/services/organizerServices";

export default function OrganizerProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; error?: string }>;
}) {
  const { saved, error } = use(searchParams);
  const { profile, setProfile } = useOrganizerProfile();
  const router = useRouter();
  const [savedLocally, setSavedLocally] = useState(false);
  const [requiredError, setRequiredError] = useState(false);
  const [setupError, setSetupError] = useState("");
  const [isCreating, setIsCreating] = useState(false);

  async function handleCreateProfile(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    if (isCreating) return;
    const formData = new FormData(formEvent.currentTarget);
    const name = String(formData.get("name") ?? "").trim();
    const email = String(formData.get("contact_email") ?? "").trim();

    if (!name || !email) {
      setSetupError("Nama dan email wajib diisi.");
      return;
    }

    setIsCreating(true);
    setSetupError("");
    try {
      const created = await createOrganizerProfile({
        name,
        description: String(formData.get("description") ?? ""),
        contact_email: email,
        contact_phone: String(formData.get("contact_phone") ?? ""),
      });
      setProfile(created);
      router.replace(organizerEntryRoute(created));
    } catch (createError) {
      setSetupError(getApiErrorMessage(createError, "Gagal membuat profil organizer."));
      setIsCreating(false);
    }
  }

  async function handleSubmit(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    const data = new FormData(formEvent.currentTarget);
    const name = String(data.get("name") ?? "").trim();
    const email = String(data.get("email") ?? "").trim();

    if (!name || !email) {
      setRequiredError(true);
      window.alert("Nama dan email wajib diisi.");
      return;
    }

    try {
      const updated = await updateOrganizerProfile({
        name,
        description: String(data.get("description") ?? ""),
        contact_email: email,
        contact_phone: String(data.get("phone") ?? ""),
      });
      setRequiredError(false);
      setSavedLocally(true);
      setProfile(updated);
    } catch (submitError) {
      window.alert(
        submitError instanceof Error ? submitError.message : "Gagal menyimpan profil organizer.",
      );
    }
  }

  if (!profile) {
    return (
      <main>
        <PageHeader
          kicker="Pengaturan"
          title="Buat Profil Bisnis"
          subtitle="Lengkapi data dasar organizer sebelum mengajukan verifikasi dan mengelola event."
        />

        {setupError && (
          <Alert tone="danger" className="mb-5">{setupError}</Alert>
        )}

        <Card className="p-5">
          <form onSubmit={handleCreateProfile} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Nama organizer" htmlFor="setup-name">
                <Input id="setup-name" name="name" required placeholder="Nama organizer" />
              </Field>
              <Field label="Email resmi" htmlFor="setup-email">
                <Input
                  id="setup-email"
                  name="contact_email"
                  type="email"
                  required
                  placeholder="eo@contoh.com"
                />
              </Field>
              <Field label="Nomor telepon" htmlFor="setup-phone">
                <Input id="setup-phone" name="contact_phone" placeholder="081234567890" />
              </Field>
            </div>
            <Field label="Tentang organizer" htmlFor="setup-description">
              <Textarea id="setup-description" name="description" rows={5} />
            </Field>
            <div className="flex justify-end">
              <Button type="submit" variant="navy" disabled={isCreating}>
                {isCreating ? "Menyimpan…" : "Simpan profil"}
              </Button>
            </div>
          </form>
        </Card>
      </main>
    );
  }

  return (
    <main>
      <PageHeader
        kicker="Pengaturan"
        title="Profil organizer"
        subtitle="Informasi ini tampil di halaman event dan membantu peserta mengenal EO kamu."
      />

      {(saved || savedLocally) && (
        <Alert tone="success" className="mb-5">
          Profil organizer berhasil diperbarui.
        </Alert>
      )}
      {(error || requiredError) && (
        <Alert tone="danger" className="mb-5">
          Nama dan email wajib diisi.
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Card className="p-5">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Nama organizer" htmlFor="name">
                <Input id="name" name="name" required defaultValue={profile.name} />
              </Field>
              <Field label="Email resmi" htmlFor="email">
                <Input
                  id="email"
                  name="email"
                  type="email"
                  required
                  defaultValue={profile.contact_email}
                />
              </Field>
              <Field label="Nomor telepon" htmlFor="phone">
                <Input id="phone" name="phone" defaultValue={profile.contact_phone} />
              </Field>
              <Field label="Kota domisili" htmlFor="city">
                <Input id="city" name="city" />
              </Field>
            </div>
            <Field label="Tentang organizer" htmlFor="description">
              <Textarea
                id="description"
                name="description"
                rows={5}
                defaultValue={profile.description}
              />
            </Field>
            <div className="flex justify-end">
              <Button type="submit" variant="navy">
                Simpan profil
              </Button>
            </div>
          </form>
        </Card>

        <Card className="h-fit p-5">
          <CardHeader title="Status akun" />
          <div className="mt-2">
            <StatusBadge value={profile.verification_status} map={organizerStatusMeta} />
          </div>
          <div className="mt-4 space-y-2">
            <SummaryRow label="Bergabung">{formatDate(profile.created_at ?? "")}</SummaryRow>
            {profile.verified_at && (
              <SummaryRow label="Terverifikasi">
                {formatDate(profile.verified_at)}
              </SummaryRow>
            )}
          </div>
          <p className="body-copy mt-4 text-xs text-muted">
            Perubahan nama organizer akan tercermin pada event yang belum tayang. Event yang
            sudah tayang mengikuti nama saat publikasi.
          </p>
        </Card>
      </div>
    </main>
  );
}
