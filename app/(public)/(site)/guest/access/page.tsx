"use client";

import { useEffect, useState, type FormEvent } from "react";
import { MailCheck } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { BackLink } from "@/components/ui/back-link";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { Card } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { getApiErrorMessage } from "@/lib/api";
import { hasGuestSession, requestGuestVerification } from "@/services/guest.service";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function GuestAccessPage() {
  const [sentTo, setSentTo] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [sessionActive, setSessionActive] = useState(false);

  // sessionStorage hanya ada di browser; defer agar tidak memicu hydration mismatch.
  useEffect(() => {
    queueMicrotask(() => setSessionActive(hasGuestSession()));
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isLoading) return;

    const email = String(new FormData(event.currentTarget).get("email") ?? "")
      .trim()
      .toLowerCase();
    if (!emailPattern.test(email)) {
      setErrorMsg("Format email belum benar. Coba lagi.");
      return;
    }

    setIsLoading(true);
    setErrorMsg("");
    try {
      await requestGuestVerification(email);
      setSentTo(email);
    } catch (error) {
      setErrorMsg(
        getApiErrorMessage(error, "Gagal mengirim tautan. Silakan coba lagi."),
      );
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <main className="page-container py-8">
      <BackLink href="/events" label="Kembali ke daftar event" />

      <PageHeader
        kicker="Tiket tanpa akun"
        title="Akses Tiket Saya"
        subtitle="Masukkan email yang kamu pakai saat checkout. Kami kirim tautan satu kali untuk membuka pesanan dan e-ticket."
      />

      <div className="mx-auto max-w-xl">
        {sessionActive && (
          <Alert tone="info" className="mb-4">
            Kamu masih punya sesi tamu aktif.{" "}
            <ButtonLink href="/guest/tickets" variant="ghost" size="sm">
              Buka Tiket Saya
            </ButtonLink>
          </Alert>
        )}
        {sentTo && (
          <Alert tone="success" className="mb-4">
            Kalau email {sentTo} memiliki pesanan tamu, tautan verifikasi sudah
            dikirim. Cek inbox dan folder spam, lalu buka tautan tersebut.
          </Alert>
        )}
        {errorMsg && (
          <Alert tone="danger" className="mb-4">
            {errorMsg}
          </Alert>
        )}

        <Card className="p-5 sm:p-6">
          <div className="mb-4 flex items-center gap-2 text-navy-900">
            <MailCheck className="h-5 w-5 text-gold-600" aria-hidden />
            <h2 className="type-subhead">Kirim tautan verifikasi</h2>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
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
              {isLoading ? "Mengirim..." : "Kirim Tautan"}
            </Button>
          </form>

          <p className="mt-4 text-xs text-muted">
            Tautan permintaan manual berlaku 30 menit dan hanya bisa dipakai
            sekali. Email setelah pembayaran berlaku 24 jam.
          </p>
        </Card>
      </div>
    </main>
  );
}
