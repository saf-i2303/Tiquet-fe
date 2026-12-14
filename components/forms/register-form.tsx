"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Eye,
  EyeOff,
  MailCheck,
  RefreshCw,
  Users,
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

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function RegisterForm() {
  const router = useRouter();
  const { setUser } = useAuth();
  const [step, setStep] = useState<"form" | "otp">("form");
  const [role, setRole] = useState<"customer" | "organizer">("customer");
  const [pendingEmail, setPendingEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [infoMsg, setInfoMsg] = useState("");

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isLoading) return;

    const formData = new FormData(event.currentTarget);
    const fullName = String(formData.get("name") ?? "").trim();
    const email = String(formData.get("email") ?? "").trim();
    const password = String(formData.get("password") ?? "");

    if (fullName.length < 2) {
      setErrorMsg("Nama minimal 2 karakter.");
      return;
    }
    if (fullName.length > 100) {
      setErrorMsg("Nama maksimal 100 karakter.");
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

  return (
    <div className="w-full">
      <h1 className="type-page text-navy-900">Buat akun gratis</h1>
      <p className="body-copy mt-1 text-muted">
        Jelajahi event, amankan tiket, dan kelola pesanan dalam satu tempat.
      </p>

      {errorMsg && (
        <Alert tone="danger" className="mt-3">
          {errorMsg}
        </Alert>
      )}

      <form onSubmit={handleSubmit} className="mt-4 space-y-3">
        <Field label="Nama lengkap" htmlFor="name">
          <Input
            id="name"
            name="name"
            required
            maxLength={100}
            placeholder="Nama kamu"
          />
        </Field>

        <Field label="Email" htmlFor="email">
          <Input
            id="email"
            name="email"
            type="email"
            required
            autoComplete="email"
            placeholder="nama@email.com"
          />
        </Field>

        <Field label="Password" htmlFor="password" hint="8-72 karakter">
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

        <div>
          <span className="mb-1.5 block text-sm font-medium text-navy-800">
            Daftar sebagai
          </span>
          <div className="grid grid-cols-2 gap-3">
            <label
              className={cn(
                "flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-control border py-3 text-sm font-medium transition",
                role === "customer"
                  ? "border-navy-900 bg-navy-900 text-white"
                  : "border-line bg-white text-navy-700 hover:bg-canvas",
              )}
            >
              <input
                type="radio"
                name="role"
                value="customer"
                checked={role === "customer"}
                onChange={() => setRole("customer")}
                className="sr-only"
              />
              <Users className="h-5 w-5" />
              Customer
            </label>

            <label
              className={cn(
                "flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-control border py-3 text-sm font-medium transition",
                role === "organizer"
                  ? "border-navy-900 bg-navy-900 text-white"
                  : "border-line bg-white text-navy-700 hover:bg-canvas",
              )}
            >
              <input
                type="radio"
                name="role"
                value="organizer"
                checked={role === "organizer"}
                onChange={() => setRole("organizer")}
                className="sr-only"
              />
              <BadgeCheck className="h-5 w-5" />
              Organizer
            </label>
          </div>
        </div>

        <Button type="submit" disabled={isLoading} className="mt-5 w-full">
          {isLoading ? "Mengirim kode OTP..." : "Buat akun"}{" "}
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

      <p className="mt-2 text-center text-xs text-muted sm:text-sm">
        Sudah punya akun?{" "}
        <Link
          href="/login"
          className="font-semibold text-navy-900 underline-offset-4 transition hover:text-navy-600 hover:underline"
        >
          Masuk
        </Link>
      </p>
    </div>
  );
}
