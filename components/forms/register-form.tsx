"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Building2,
  ChevronRight,
  Eye,
  EyeOff,
  Info,
  MailCheck,
  RefreshCw,
  ShieldCheck,
  Ticket,
} from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { useAuth } from "@/components/providers/auth-provider";
import { getApiErrorMessage, saveTokensToStorage } from "@/lib/api";
import { hasOrganizerRole, organizerSignInRoute } from "@/lib/organizer-access";
import { roleHomePath } from "@/lib/roles";
import { cn } from "@/lib/utils";
import {
  requestRegisterOtpRequest,
  resendRegisterOtpRequest,
  toSessionUser,
  verifyRegisterOtpRequest,
} from "@/services/authServices";

export type RegisterRole = "customer" | "organizer";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function RegisterForm({ initialRole }: { initialRole?: RegisterRole }) {
  const router = useRouter();
  const { setUser } = useAuth();

  const [step, setStep] = useState<"role" | "form" | "otp">(
    initialRole ? "form" : "role",
  );
  const [role, setRole] = useState<RegisterRole>(initialRole ?? "customer");
  const [pendingEmail, setPendingEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [infoMsg, setInfoMsg] = useState("");

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  function handleSelectRole(selected: RegisterRole) {
    setRole(selected);
    setErrorMsg("");
    setInfoMsg("");
    setStep("form");
    router.replace(`/register?role=${selected}`, { scroll: false });
  }

  function handleChangeRole() {
    setErrorMsg("");
    setInfoMsg("");
    setStep("role");
    router.replace("/register", { scroll: false });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isLoading) return;

    const formData = new FormData(event.currentTarget);
    const fullName = String(formData.get("name") ?? "").trim();
    const email = String(formData.get("email") ?? "").trim();
    const password = String(formData.get("password") ?? "");
    const confirmPassword = String(formData.get("confirmPassword") ?? "");

    if (fullName.length < 2) {
      setErrorMsg("Nama lengkap minimal 2 karakter.");
      return;
    }
    if (fullName.length > 100) {
      setErrorMsg("Nama lengkap maksimal 100 karakter.");
      return;
    }
    if (!emailPattern.test(email)) {
      setErrorMsg("Format email belum benar.");
      return;
    }
    if (password.length < 8) {
      setErrorMsg("Password minimal 8 karakter.");
      return;
    }
    if (password.length > 72) {
      setErrorMsg("Password maksimal 72 karakter.");
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg("Konfirmasi password tidak cocok.");
      return;
    }

    setIsLoading(true);
    setErrorMsg("");
    setInfoMsg("");
    try {
      const result = await requestRegisterOtpRequest({
        email,
        password,
        full_name: fullName,
        role,
      });
      setPendingEmail(result.email);
      setOtp("");
      setCooldown(result.cooldown_seconds || 30);
      setInfoMsg(`Kode OTP 6 digit telah dikirim ke ${result.email}.`);
      setStep("otp");
    } catch (error) {
      setErrorMsg(
        getApiErrorMessage(error, "Registrasi gagal, silakan coba lagi."),
      );
    } finally {
      setIsLoading(false);
    }
  }

  async function handleVerifyOtp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isLoading) return;

    const cleanOtp = otp.replace(/\D/g, "");
    if (cleanOtp.length !== 6) {
      setErrorMsg("Masukkan 6 digit kode OTP dari email kamu.");
      return;
    }

    setIsLoading(true);
    setErrorMsg("");
    try {
      const data = await verifyRegisterOtpRequest({
        email: pendingEmail,
        otp: cleanOtp,
      });
      const user = toSessionUser(data.user);
      saveTokensToStorage(data.access_token, data.refresh_token);
      setUser(user);
      const destination = hasOrganizerRole(user)
        ? await organizerSignInRoute()
        : roleHomePath(user);
      router.push(destination);
    } catch (error) {
      setErrorMsg(
        getApiErrorMessage(error, "Kode OTP tidak valid atau sudah kedaluwarsa."),
      );
      setIsLoading(false);
    }
  }

  async function handleResendOtp() {
    if (isResending || cooldown > 0 || !pendingEmail) return;
    setIsResending(true);
    setErrorMsg("");
    setInfoMsg("");
    try {
      const result = await resendRegisterOtpRequest(pendingEmail);
      setCooldown(result.cooldown_seconds || 30);
      setInfoMsg(`Kode OTP baru telah dikirim ke ${pendingEmail}.`);
    } catch (error) {
      setErrorMsg(
        getApiErrorMessage(error, "Gagal mengirim ulang kode OTP."),
      );
    } finally {
      setIsResending(false);
    }
  }

  /* ------------------------------------------------------------------------ */
  /*  Langkah 1: Halaman Pilihan Role                                         */
  /* ------------------------------------------------------------------------ */
  if (step === "role") {
    return (
      <div className="w-full">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-line bg-canvas px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-muted">
          Langkah 1 dari 2 · Pilih Peran
        </div>
        <h1 className="type-page mt-3 text-navy-900">Daftar sebagai apa?</h1>
        <p className="body-copy mt-1 text-muted">
          Pilih jenis akun terlebih dahulu agar formulir dan dashboard sesuai kebutuhanmu.
        </p>

        <div className="mt-6 space-y-3.5">
          {/* Kartu 1: Customer */}
          <button
            type="button"
            onClick={() => handleSelectRole("customer")}
            className="group flex w-full cursor-pointer items-start gap-4 rounded-2xl border border-line bg-surface p-4 text-left shadow-xs transition hover:border-navy-900 hover:bg-canvas focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-500"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-navy-900/10 text-navy-900 transition group-hover:bg-navy-900 group-hover:text-gold-300">
              <Ticket className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-navy-900 sm:text-base">
                  Saya ingin membeli tiket
                </span>
                <ChevronRight
                  className="h-4 w-4 shrink-0 text-muted transition group-hover:translate-x-0.5 group-hover:text-navy-900"
                  aria-hidden="true"
                />
              </div>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                Akun penonton untuk mencari konser &amp; festival musik, mencoba
                3D Seat POV, dan menyimpan QR e-ticket.
              </p>
            </div>
          </button>

          {/* Kartu 2: Event Organizer */}
          <button
            type="button"
            onClick={() => handleSelectRole("organizer")}
            className="group flex w-full cursor-pointer items-start gap-4 rounded-2xl border border-line bg-surface p-4 text-left shadow-xs transition hover:border-gold-500 hover:bg-canvas focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-500"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gold-500/15 text-gold-600 transition group-hover:bg-gold-500 group-hover:text-navy-950">
              <Building2 className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-navy-900 sm:text-base">
                  Saya penyelenggara event
                </span>
                <ChevronRight
                  className="h-4 w-4 shrink-0 text-muted transition group-hover:translate-x-0.5 group-hover:text-navy-900"
                  aria-hidden="true"
                />
              </div>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                Akun Event Organizer (EO) untuk membuat event, mengatur kategori
                tiket, memantau penjualan, dan mengelola tim.
              </p>
              <div className="mt-2.5 flex items-start gap-1.5 rounded-lg border border-amber-500/25 bg-amber-500/10 px-2.5 py-2 text-[11px] leading-snug text-amber-800 dark:text-amber-300">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  Akun perlu diverifikasi admin sebelum event bisa diajukan tayang.
                </span>
              </div>
            </div>
          </button>
        </div>

        <p className="mt-6 text-center text-xs text-muted sm:text-sm">
          Sudah punya akun?{" "}
          <Link
            href="/login"
            className="font-semibold text-navy-900 underline-offset-4 transition hover:text-gold-600 hover:underline"
          >
            Masuk
          </Link>
        </p>
      </div>
    );
  }

  /* ------------------------------------------------------------------------ */
  /*  Langkah 3: Verifikasi OTP Email                                         */
  /* ------------------------------------------------------------------------ */
  if (step === "otp") {
    return (
      <div className="w-full">
        <div className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-gold-100 text-gold-600">
          <MailCheck className="h-5 w-5" aria-hidden="true" />
        </div>
        <h1 className="type-page text-navy-900">Verifikasi email kamu</h1>
        <p className="body-copy mt-1 text-muted">
          Masukkan 6 digit kode OTP yang kami kirimkan ke{" "}
          <span className="font-semibold text-navy-900">{pendingEmail}</span>.
        </p>

        {errorMsg && (
          <Alert tone="danger" className="mt-3">
            {errorMsg}
          </Alert>
        )}

        {infoMsg && !errorMsg && (
          <Alert tone="success" className="mt-3">
            {infoMsg}
          </Alert>
        )}

        <form onSubmit={handleVerifyOtp} className="mt-4 space-y-4">
          <Field
            label="Kode OTP (6 digit)"
            htmlFor="register-otp"
            hint="Berlaku 10 menit. Cek folder inbox atau spam."
          >
            <Input
              id="register-otp"
              name="otp"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              required
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="000000"
              className="text-center font-mono text-xl font-bold tracking-[0.45em]"
            />
          </Field>

          <Button type="submit" disabled={isLoading || otp.length !== 6} className="w-full">
            {isLoading ? "Memverifikasi..." : "Verifikasi & Aktifkan Akun"}{" "}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </form>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
          <button
            type="button"
            onClick={() => {
              setStep("form");
              setErrorMsg("");
              setInfoMsg("");
            }}
            className="inline-flex cursor-pointer items-center gap-1 font-medium text-muted transition hover:text-navy-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Ubah data / email
          </button>

          <button
            type="button"
            onClick={handleResendOtp}
            disabled={isResending || cooldown > 0}
            className="inline-flex cursor-pointer items-center gap-1.5 font-semibold text-navy-900 transition hover:text-gold-600 disabled:cursor-not-allowed disabled:text-muted"
          >
            <RefreshCw
              className={cn("h-3.5 w-3.5", isResending && "animate-spin")}
              aria-hidden="true"
            />
            {cooldown > 0
              ? `Kirim ulang (${cooldown}s)`
              : isResending
                ? "Mengirim..."
                : "Kirim ulang OTP"}
          </button>
        </div>
      </div>
    );
  }

  /* ------------------------------------------------------------------------ */
  /*  Langkah 2: Form Khusus Customer vs Form Khusus Event Organizer          */
  /* ------------------------------------------------------------------------ */
  const isOrganizer = role === "organizer";

  return (
    <div className="w-full">
      {/* Badge role terpilih + tombol Ganti */}
      <div
        className={cn(
          "flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5",
          isOrganizer
            ? "border-gold-500/35 bg-gold-500/10"
            : "border-line bg-canvas",
        )}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className={cn(
              "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
              isOrganizer
                ? "bg-gold-500 text-navy-950"
                : "bg-navy-900 text-white",
            )}
          >
            {isOrganizer ? (
              <BadgeCheck className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Ticket className="h-4 w-4" aria-hidden="true" />
            )}
          </span>
          <div className="min-w-0">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-muted">
              Langkah 2 dari 2 · {isOrganizer ? "Event Organizer" : "Customer"}
            </div>
            <div className="truncate text-xs font-bold text-navy-900 sm:text-sm">
              {isOrganizer ? "Akun Penyelenggara Event" : "Akun Pembeli Tiket"}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={handleChangeRole}
          className="shrink-0 cursor-pointer rounded-lg border border-line bg-surface px-2.5 py-1 text-xs font-semibold text-navy-900 transition hover:border-navy-900 hover:bg-navy-900 hover:text-white"
        >
          Ganti
        </button>
      </div>

      <h1 className="type-page mt-4 text-navy-900">
        {isOrganizer ? "Daftar Event Organizer" : "Daftar Akun Pembeli"}
      </h1>
      <p className="body-copy mt-1 text-muted">
        {isOrganizer
          ? "Buat akun PIC penyelenggara terlebih dahulu, lalu lengkapi profil & dokumen untuk verifikasi admin."
          : "Buat akun gratis untuk memesan tiket dan menyimpan e-ticket resmi di satu tempat."}
      </p>

      {/* Catatan khusus alur EO */}
      {isOrganizer && (
        <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-500/25 bg-amber-500/10 px-3 py-2.5 text-xs leading-relaxed text-amber-900 dark:text-amber-200">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <span>
            Setelah verifikasi OTP, kamu akan diarahkan melengkapi profil EO &amp;
            dokumen legalitas agar diverifikasi admin sebelum event dapat tayang.
          </span>
        </div>
      )}

      {errorMsg && (
        <Alert tone="danger" className="mt-3">
          {errorMsg}
        </Alert>
      )}

      <form onSubmit={handleSubmit} className="mt-4 space-y-3">
        <Field
          label={isOrganizer ? "Nama lengkap PIC / Penanggung Jawab" : "Nama lengkap"}
          htmlFor="name"
        >
          <Input
            id="name"
            name="name"
            required
            maxLength={100}
            autoComplete="name"
            placeholder={
              isOrganizer ? "Contoh: Budi Santoso (Promotor)" : "Nama lengkap sesuai identitas"
            }
          />
        </Field>

        <Field
          label={isOrganizer ? "Email bisnis / penyelenggara" : "Email"}
          htmlFor="email"
        >
          <Input
            id="email"
            name="email"
            type="email"
            required
            autoComplete="email"
            placeholder={isOrganizer ? "halo@namapromotor.id" : "nama@email.com"}
          />
        </Field>

        <Field label="Password" htmlFor="password" hint="Minimal 8 karakter">
          <div className="relative">
            <Input
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              required
              minLength={8}
              maxLength={72}
              autoComplete="new-password"
              placeholder="Buat password"
              className="pr-11"
            />
            <button
              type="button"
              onClick={() => setShowPassword((current) => !current)}
              className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted transition hover:text-navy-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-navy-900/20"
              aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
              aria-pressed={showPassword}
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </Field>

        <Field label="Konfirmasi password" htmlFor="confirmPassword">
          <div className="relative">
            <Input
              id="confirmPassword"
              name="confirmPassword"
              type={showConfirmPassword ? "text" : "password"}
              required
              minLength={8}
              maxLength={72}
              autoComplete="new-password"
              placeholder="Ulangi password"
              className="pr-11"
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword((current) => !current)}
              className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted transition hover:text-navy-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-navy-900/20"
              aria-label={
                showConfirmPassword
                  ? "Sembunyikan konfirmasi password"
                  : "Tampilkan konfirmasi password"
              }
              aria-pressed={showConfirmPassword}
            >
              {showConfirmPassword ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </Field>

        <Button
          type="submit"
          disabled={isLoading}
          className={cn(
            "mt-4 w-full",
            isOrganizer && "bg-gold-500 text-navy-950 hover:bg-gold-400",
          )}
        >
          {isLoading
            ? "Mengirim kode OTP..."
            : isOrganizer
              ? "Daftar sebagai Organizer"
              : "Daftar Akun Pembeli"}{" "}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Button>
      </form>

      <p className="mt-3 text-center text-xs leading-relaxed text-muted/80">
        Dengan daftar, kamu menyetujui{" "}
        <Link href="/terms" className="underline hover:text-navy-900">
          syarat &amp; ketentuan
        </Link>{" "}
        serta{" "}
        <Link href="/privacy" className="underline hover:text-navy-900">
          kebijakan privasi
        </Link>
        .
      </p>

      <p className="mt-2.5 text-center text-xs text-muted sm:text-sm">
        Sudah punya akun?{" "}
        <Link
          href="/login"
          className="font-semibold text-navy-900 underline-offset-4 transition hover:text-gold-600 hover:underline"
        >
          Masuk
        </Link>
      </p>
    </div>
  );
}
