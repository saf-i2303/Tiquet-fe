"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Alert } from "@/components/ui/alert";
import { ButtonLink } from "@/components/ui/button-link";
import { Card } from "@/components/ui/card";
import { getApiErrorMessage } from "@/lib/api";
import { verifyGuestEmail } from "@/services/guest.service";

/** Menukar fragmen #challenge_id=...&token=... dari email dengan sesi tamu. */
export default function GuestVerifyPage() {
  const router = useRouter();
  const started = useRef(false);
  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    const params = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const challengeId = params.get("challenge_id") ?? "";
    const token = params.get("token") ?? "";

    // Fragmen tidak boleh tertinggal di URL/history setelah token dibaca.
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}${window.location.search}`,
    );

    void (async () => {
      if (!challengeId || !token) {
        setStatus("error");
        setErrorMsg("Tautan verifikasi tidak lengkap atau sudah tidak berlaku.");
        return;
      }

      try {
        await verifyGuestEmail(challengeId, token);
        setStatus("success");
        router.replace("/guest/tickets");
      } catch (error) {
        setStatus("error");
        setErrorMsg(
          getApiErrorMessage(
            error,
            "Tautan verifikasi tidak valid, sudah dipakai, atau kedaluwarsa.",
          ),
        );
      }
    })();
  }, [router]);

  return (
    <main className="page-container flex min-h-[60vh] items-center py-8">
      <Card className="mx-auto w-full max-w-md p-6 text-center">
        {status === "loading" && (
          <>
            <h1 className="type-page text-navy-900">Memverifikasi tautan...</h1>
            <p className="body-copy mt-2 text-muted">
              Sebentar, kami membuka akses Tiket Saya untuk email kamu.
            </p>
            <Alert tone="info" className="mt-4 text-left">
              Jangan tutup halaman ini.
            </Alert>
          </>
        )}

        {status === "success" && (
          <>
            <h1 className="type-page text-navy-900">Email terverifikasi</h1>
            <p className="body-copy mt-2 text-muted">
              Sesi tamu aktif selama 30 menit. Membuka daftar e-ticket...
            </p>
            <ButtonLink href="/guest/tickets" className="mt-4">
              Buka Tiket Saya
            </ButtonLink>
          </>
        )}

        {status === "error" && (
          <>
            <h1 className="type-page text-navy-900">Tautan tidak berlaku</h1>
            <p className="body-copy mt-2 text-muted">{errorMsg}</p>
            <div className="mt-4 flex flex-col justify-center gap-2 sm:flex-row">
              <ButtonLink href="/guest/access" size="sm">
                Minta tautan baru
              </ButtonLink>
              <ButtonLink href="/events" variant="outline" size="sm">
                Lihat event
              </ButtonLink>
            </div>
          </>
        )}
      </Card>
    </main>
  );
}
