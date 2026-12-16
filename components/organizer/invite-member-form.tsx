"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, Eye, EyeOff, KeyRound, RefreshCw, UserPlus, X } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/input";
import { getApiErrorMessage } from "@/lib/api";
import { createStaff } from "@/services/organizerServices";

const PASSWORD_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";

function generateReadablePassword(length = 12): string {
  const bytes = new Uint8Array(length);
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, (b) => PASSWORD_ALPHABET[b % PASSWORD_ALPHABET.length]).join("");
}

interface CreatedCredentials {
  fullName: string;
  email: string;
  password: string;
}

export function InviteMemberForm({ onInvited }: { onInvited?: () => void }) {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [created, setCreated] = useState<CreatedCredentials | null>(null);
  const [copied, setCopied] = useState(false);

  function handleGeneratePassword() {
    setPassword(generateReadablePassword(12));
    setShowPassword(true);
  }

  async function handleCopyCredentials() {
    if (!created) return;
    const text = [
      `Akun Gate Staff Tiquet (${created.fullName})`,
      `Email: ${created.email}`,
      `Password: ${created.password}`,
      `Login: ${typeof window !== "undefined" ? `${window.location.origin}/login` : "/login"}`,
    ].join("\n");

    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  }

  async function handleSubmit(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    setErrorMessage("");

    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();
    const rawPassword = password;

    if (trimmedName.length < 2) {
      setErrorMessage("Nama lengkap minimal 2 karakter.");
      return;
    }
    if (!trimmedEmail) {
      setErrorMessage("Email wajib diisi.");
      return;
    }
    if (rawPassword.length < 8 || rawPassword.length > 72) {
      setErrorMessage("Password minimal 8 karakter (maksimal 72 karakter).");
      return;
    }

    setIsSubmitting(true);
    try {
      await createStaff({
        email: trimmedEmail,
        password: rawPassword,
        full_name: trimmedName,
      });
      setCreated({
        fullName: trimmedName,
        email: trimmedEmail,
        password: rawPassword,
      });
      setFullName("");
      setEmail("");
      setPassword("");
      setShowPassword(false);
      setCopied(false);
      onInvited?.();
      router.refresh();
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, "Gagal membuat akun Gate Staff."));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <Card className="space-y-5 p-5 sm:p-6">
        <CardHeader
          title="Buat akun Gate Staff"
          description="Akun langsung aktif tanpa email undangan. Berikan email dan password ini kepada petugas untuk login di halaman masuk."
        />

        {errorMessage && <Alert tone="danger">{errorMessage}</Alert>}

        {created && (
          <div className="rounded-control border border-emerald-500/30 bg-emerald-500/10 p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <p className="flex items-center gap-1.5 text-sm font-semibold text-emerald-700 dark:text-emerald-300">
                  <KeyRound className="h-4 w-4" aria-hidden="true" />
                  Akun Gate Staff berhasil dibuat
                </p>
                <p className="text-xs text-muted">
                  Simpan dan kirimkan kredensial berikut ke{" "}
                  <span className="font-semibold text-navy-900">{created.fullName}</span>.
                  Password tidak ditampilkan lagi setelah ditutup.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreated(null)}
                className="rounded-control p-1 text-muted transition hover:bg-canvas hover:text-navy-900"
                aria-label="Tutup kredensial"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3 grid gap-2 rounded-control border border-line bg-surface p-3 text-xs sm:grid-cols-2">
              <div>
                <span className="text-muted">Email login</span>
                <p className="mt-0.5 font-mono font-semibold text-navy-900 select-all">
                  {created.email}
                </p>
              </div>
              <div>
                <span className="text-muted">Password</span>
                <p className="mt-0.5 font-mono font-semibold text-navy-900 select-all">
                  {created.password}
                </p>
              </div>
            </div>

            <div className="mt-3 flex justify-end">
              <Button type="button" size="sm" variant="outline" onClick={handleCopyCredentials}>
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                    Kredensial tersalin
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    Salin kredensial
                  </>
                )}
              </Button>
            </div>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nama lengkap" htmlFor="member-name">
            <Input
              id="member-name"
              name="name"
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
              required
              minLength={2}
              maxLength={100}
              placeholder="Contoh: Budi Santoso"
            />
          </Field>

          <Field label="Email login" htmlFor="member-email">
            <Input
              id="member-email"
              name="email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
              placeholder="petugas@email.com"
            />
          </Field>
        </div>

        <Field
          label="Password login"
          htmlFor="member-password"
          hint="Minimal 8 karakter. Kamu bisa buat sendiri atau klik Acak."
        >
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1">
              <Input
                id="member-password"
                name="password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
                minLength={8}
                maxLength={72}
                placeholder="Minimal 8 karakter"
                className="pr-10 font-mono"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute inset-y-0 right-0 flex items-center px-3 text-muted transition hover:text-navy-900"
                aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <Button
              type="button"
              variant="outline"
              onClick={handleGeneratePassword}
              className="shrink-0 whitespace-nowrap"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Acak password
            </Button>
          </div>
        </Field>

        <div className="flex justify-end pt-1">
          <Button type="submit" disabled={isSubmitting}>
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            {isSubmitting ? "Membuat akun..." : "Buat akun Gate Staff"}
          </Button>
        </div>
      </Card>
    </form>
  );
}
