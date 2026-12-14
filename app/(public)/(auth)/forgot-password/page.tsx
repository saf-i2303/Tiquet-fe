"use client";

import { useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { Field, Input } from "@/components/ui/input";
import { getApiErrorMessage } from "@/lib/api";
import {
  requestPasswordReset,
  resetPassword,
  verifyResetOtp,
} from "@/services/authServices";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const otpPattern = /^\d{6}$/;

type Step = "email" | "otp" | "password" | "done";

export default function ForgotPasswordPage() {
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [infoMsg, setInfoMsg] = useState("");

  async function handleRequestEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isLoading) return;

    const value = String(new FormData(event.currentTarget).get("email") ?? "")
      .trim()
      .toLowerCase();
    if (!emailPattern.test(value)) {
      setErrorMsg("Format email belum benar. Coba lagi.");
      return;
    }

    setIsLoading(true);
    setErrorMsg("");
    try {
      await requestPasswordReset(value);
      setEmail(value);
      setInfoMsg(
        "Kalau email terdaftar, kode OTP 6 digit sudah dikirim. Cek inbox dan folder spam.",
      );
      setStep("otp");
    } catch (error) {
      setErrorMsg(
        getApiErrorMessage(error, "Gagal mengirim kode pemulihan. Coba lagi."),
      );
    } finally {
      setIsLoading(false);
    }
  }

  async function handleVerifyOtp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isLoading) return;

    const otp = String(new FormData(event.currentTarget).get("otp") ?? "").trim();
    if (!otpPattern.test(otp)) {
      setErrorMsg("Kode OTP harus terdiri dari 6 digit angka.");
      return;
    }

    setIsLoading(true);
    setErrorMsg("");
    try {
      const data = await verifyResetOtp(email, otp);
      setResetToken(data.reset_token);
      setInfoMsg("");
      setStep("password");
    } catch (error) {
      setErrorMsg(
        getApiErrorMessage(error, "Kode OTP tidak valid atau sudah kedaluwarsa."),
      );
    } finally {
      setIsLoading(false);
    }
  }

  async function handleResetPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isLoading) return;

    const formData = new FormData(event.currentTarget);
    const password = String(formData.get("password") ?? "");
    const confirmation = String(formData.get("confirmation") ?? "");

    if (password.length < 8 || password.length > 72) {
      setErrorMsg("Sandi baru harus terdiri dari 8 sampai 72 karakter.");
      return;
    }
    if (password !== confirmation) {
      setErrorMsg("Konfirmasi sandi belum sama.");
      return;
    }

    setIsLoading(true);
    setErrorMsg("");
    try {
      await resetPassword(resetToken, password);
      setStep("done");
    } catch (error) {
      setErrorMsg(
        getApiErrorMessage(
          error,
          "Gagal menyimpan sandi baru. Minta kode OTP baru lalu coba lagi.",
        ),
      );
    } finally {
      setIsLoading(false);
    }
  }

  async function handleResend() {
    if (isLoading) return;
    setIsLoading(true);
    setErrorMsg("");
    try {
      await requestPasswordReset(email);
      setInfoMsg("Kode OTP baru sudah dikirim kalau email terdaftar.");
    } catch (error) {
      setErrorMsg(
        getApiErrorMessage(error, "Gagal mengirim ulang kode. Coba lagi."),
      );
    } finally {
      setIsLoading(false);
    }
  }

  if (step === "done") {
    return (
      <>
        <h1 className="type-page mb-1 text-navy-900">Sandi berhasil diubah</h1>
        <p className="body-copy mb-5 text-muted">
          Semua sesi lama sudah dicabut. Masuk kembali dengan sandi baru.
        </p>

        <Alert tone="success" className="mb-4">
          Sandi akun {email} sudah diperbarui.
        </Alert>

        <ButtonLink href="/login" className="w-full">
          Masuk ke Akun
        </ButtonLink>

        <div className="mt-6 flex justify-center">
          <ButtonLink href="/" variant="ghost" size="sm">
            ← Kembali ke Beranda
          </ButtonLink>
        </div>
      </>
    );
  }

  return (
    <>
      <h1 className="type-page mb-1 text-navy-900">
        {step === "password" ? "Buat sandi baru" : "Pemulihan sandi"}
      </h1>
      <p className="body-copy mb-5 text-muted">
        {step === "email" &&
          "Masukkan email terdaftar, kami akan kirim kode OTP 6 digit."}
        {step === "otp" &&
          `Masukkan kode 6 digit yang dikirim ke ${email}.`}
        {step === "password" &&
          "Sandi baru minimal 8 karakter dan berbeda dari sandi sebelumnya."}
      </p>

      {errorMsg && (
        <Alert tone="danger" className="mb-4">
          {errorMsg}
        </Alert>
      )}
      {infoMsg && (
        <Alert tone="success" className="mb-4">
          {infoMsg}
        </Alert>
      )}

      {step === "email" && (
        <form onSubmit={handleRequestEmail} className="space-y-4">
          <Field label="Email" htmlFor="email">
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              placeholder="nama@email.com"
            />
          </Field>
          <Button type="submit" className="w-full" disabled={isLoading}>
            {isLoading ? "Mengirim..." : "Kirim Kode OTP"}
          </Button>
        </form>
      )}

      {step === "otp" && (
        <form onSubmit={handleVerifyOtp} className="space-y-4">
          <Field
            label="Kode OTP"
            htmlFor="otp"
            hint="Kode berlaku sampai 10 menit sejak diminta."
          >
            <Input
              id="otp"
              name="otp"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="\d{6}"
              maxLength={6}
              required
              placeholder="000000"
              className="text-center font-mono text-lg tracking-[0.4em]"
            />
          </Field>
          <Button type="submit" className="w-full" disabled={isLoading}>
            {isLoading ? "Memverifikasi..." : "Verifikasi Kode"}
          </Button>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <button
              type="button"
              onClick={handleResend}
              disabled={isLoading}
              className="font-semibold text-navy-900 underline-offset-4 transition hover:text-navy-600 hover:underline disabled:opacity-60"
            >
              Kirim ulang kode
            </button>
            <button
              type="button"
              onClick={() => {
                setStep("email");
                setInfoMsg("");
                setErrorMsg("");
              }}
              className="text-muted underline-offset-4 transition hover:text-navy-900 hover:underline"
            >
              Ganti email
            </button>
          </div>
        </form>
      )}

      {step === "password" && (
        <form onSubmit={handleResetPassword} className="space-y-4">
          <Field
            label="Sandi baru"
            htmlFor="password"
            hint="Minimal 8 karakter."
          >
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete="new-password"
              minLength={8}
              maxLength={72}
              required
              placeholder="••••••••"
            />
          </Field>
          <Field label="Ulangi sandi baru" htmlFor="confirmation">
            <Input
              id="confirmation"
              name="confirmation"
              type="password"
              autoComplete="new-password"
              minLength={8}
              maxLength={72}
              required
              placeholder="••••••••"
            />
          </Field>
          <Button type="submit" className="w-full" disabled={isLoading}>
            {isLoading ? "Menyimpan..." : "Simpan Sandi Baru"}
          </Button>
        </form>
      )}

      <div className="mt-6 flex justify-center">
        <ButtonLink href="/login" variant="ghost" size="sm">
          ← Kembali ke Login
        </ButtonLink>
      </div>
    </>
  );
}
