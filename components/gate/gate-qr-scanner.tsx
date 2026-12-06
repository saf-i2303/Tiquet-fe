"use client";

import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from "react";
import type { Html5Qrcode } from "html5-qrcode";
import { Camera, RefreshCcw, ScanLine, ShieldAlert } from "lucide-react";
import { StatusBadge } from "@/components/shared/status-badge";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/input";
import { getApiErrorMessage } from "@/lib/api";
import { ticketStatusMeta, type Tone } from "@/lib/constants";
import { formatDateTime } from "@/lib/utils";
import {
  checkInByCode,
  getGateEvents,
  scanTicketQr,
  type GateEvent,
  type TicketScanVerification,
} from "@/services/checkin.service";

type ScanPhase = "starting" | "scanning" | "verifying" | "done" | "error";

interface ScanResult {
  rawValue: string;
  scannedAt: string;
  verification?: TicketScanVerification;
}

function getCameraErrorMessage(error: unknown): string {
  const name =
    error && typeof error === "object" && "name" in error
      ? String((error as { name?: unknown }).name ?? "")
      : "";
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : "";

  if (name === "NotAllowedError" || /permission denied/i.test(message)) {
    return "Izin kamera ditolak. Izinkan akses kamera di browser lalu coba lagi.";
  }
  if (
    name === "NotFoundError" ||
    name === "OverconstrainedError" ||
    /no cameras|requested device not found/i.test(message)
  ) {
    return "Kamera belakang tidak ditemukan pada perangkat ini.";
  }
  if (name === "NotReadableError" || /could not start video|track start/i.test(message)) {
    return "Kamera sedang dipakai aplikasi lain atau tidak bisa dibaca.";
  }
  if (name === "SecurityError") {
    return "Akses kamera diblokir oleh kebijakan keamanan browser.";
  }
  return "Kamera tidak dapat diakses. Pastikan izin kamera diberikan dan halaman dibuka lewat HTTPS atau localhost.";
}

function getUnsupportedReason(): string | null {
  if (!window.isSecureContext) {
    return "Scanner kamera membutuhkan HTTPS atau localhost. Buka halaman ini di lingkungan aman.";
  }
  if (!navigator.mediaDevices?.getUserMedia) {
    return "Browser ini tidak mendukung akses kamera (getUserMedia tidak tersedia).";
  }
  return null;
}

function formatScanTime(): string {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "medium",
  }).format(new Date());
}

export function GateQrScanner() {
  const reactId = useId();
  const scannerRegionId = `gate-qr-scanner-${reactId.replace(/[^a-zA-Z0-9_-]/g, "")}`;

  const [events, setEvents] = useState<GateEvent[]>([]);
  const [eventId, setEventId] = useState("");
  const [phase, setPhase] = useState<ScanPhase>("starting");
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [verificationError, setVerificationError] = useState<string | null>(null);
  const [scanResult, setScanResult] = useState<ScanResult | null>(null);
  const [restartKey, setRestartKey] = useState(0);

  const handledRef = useRef(false);
  const stopScannerRef = useRef<() => Promise<void>>(async () => {});
  const onScanRef = useRef<
    (rawValue: string, stopScanner: () => Promise<void>) => void
  >(() => {});

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const data = await getGateEvents();
        if (!active) return;
        setEvents(data);
        setEventId((current) =>
          data.some((event) => event.id === current) ? current : (data[0]?.id ?? ""),
        );
      } catch (error) {
        if (active) setVerificationError(getApiErrorMessage(error, "Gagal memuat event gate."));
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const verifyTicket = useCallback(
    async (rawValue: string, method: "qr" | "code") => {
      const token = rawValue.trim();
      if (!token) return;
      if (!eventId) {
        setVerificationError("Pilih event gate terlebih dahulu.");
        return;
      }

      const scannedAt = formatScanTime();
      setScanResult({ rawValue: token, scannedAt });
      setCameraError(null);
      setVerificationError(null);
      setPhase("verifying");

      try {
        const verification =
          method === "code"
            ? await checkInByCode(eventId, token)
            : await scanTicketQr(eventId, token);
        setScanResult((current) => ({
          rawValue: token,
          scannedAt: current?.scannedAt ?? scannedAt,
          verification,
        }));
        setPhase("done");
      } catch (error) {
        setVerificationError(
          getApiErrorMessage(
            error,
            method === "code" ? "Gagal check-in dengan kode tiket." : "Gagal memverifikasi tiket.",
          ),
        );
        setPhase("done");
      }
    },
    [eventId],
  );

  const handleDecoded = useCallback(
    async (rawValue: string, stopScanner: () => Promise<void>) => {
      const token = rawValue.trim();
      if (!token) return;
      setScanResult({ rawValue: token, scannedAt: formatScanTime() });
      setCameraError(null);
      setVerificationError(null);
      setPhase("verifying");

      await stopScanner();
      await verifyTicket(token, "qr");
    },
    [verifyTicket],
  );

  useEffect(() => {
    let disposed = false;
    let activeScanner: Html5Qrcode | null = null;
    let stopInFlight: Promise<void> | null = null;

    const dispose = (): Promise<void> => {
      disposed = true;
      const instance = activeScanner;
      if (!instance) return Promise.resolve();

      if (!stopInFlight) {
        stopInFlight = (async () => {
          try {
            await instance.stop();
          } catch {
            // Kamera sudah berhenti atau sedang dalam transisi start.
          }
          try {
            instance.clear();
          } catch {
            // DOM sudah dibersihkan React saat unmount.
          }
        })().finally(() => {
          stopInFlight = null;
        });
      }
      return stopInFlight;
    };

    stopScannerRef.current = dispose;
    onScanRef.current = (rawValue, stopScanner) => {
      void handleDecoded(rawValue, stopScanner);
    };

    const startScanner = async () => {
      await Promise.resolve();
      if (disposed) return;

      const unsupportedReason = getUnsupportedReason();
      if (unsupportedReason) {
        setCameraError(unsupportedReason);
        setPhase("error");
        return;
      }

      try {
        const { Html5Qrcode } = await import("html5-qrcode");
        if (disposed) return;

        activeScanner = new Html5Qrcode(scannerRegionId, { verbose: false });
        await activeScanner.start(
          { facingMode: "environment" },
          {
            fps: 10,
            qrbox: (viewfinderWidth, viewfinderHeight) => {
              const edge = Math.max(
                120,
                Math.floor(Math.min(viewfinderWidth, viewfinderHeight) * 0.62),
              );
              return { width: edge, height: edge };
            },
          },
          (decodedText) => {
            if (disposed || handledRef.current) return;
            handledRef.current = true;
            onScanRef.current(decodedText, dispose);
          },
          undefined,
        );

        if (disposed) {
          await dispose();
          return;
        }
        setCameraError(null);
        setPhase("scanning");
      } catch (error) {
        if (disposed) return;
        await dispose();
        setCameraError(getCameraErrorMessage(error));
        setPhase("error");
      }
    };

    void startScanner();

    return () => {
      void dispose();
    };
  }, [restartKey, scannerRegionId, handleDecoded]);

  const handleReset = () => {
    handledRef.current = false;
    setScanResult(null);
    setCameraError(null);
    setVerificationError(null);
    setPhase("starting");
    setRestartKey((value) => value + 1);
  };

  async function handleManualCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const code = formData.get("code")?.toString().trim() ?? "";
    if (!code) return;
    if (!eventId) {
      setVerificationError("Pilih event gate terlebih dahulu.");
      return;
    }

    setPhase("verifying");
    setVerificationError(null);
    await stopScannerRef.current();
    await verifyTicket(code, "code");
  }

  const result = scanResult?.verification?.result;
  const resultTone: Tone =
    result === "valid" ? "green" : result === "duplicate" ? "amber" : "red";

  const phaseMeta: { label: string; tone: Tone } = (() => {
    if (phase === "verifying") return { label: "Memverifikasi", tone: "amber" };
    if (phase === "done" && result) {
      return {
        label:
          result === "valid"
            ? "Tiket valid"
            : result === "duplicate"
              ? "Duplikat"
              : "Tidak valid",
        tone: resultTone,
      };
    }
    if (phase === "error") return { label: "Perlu perhatian", tone: "red" };
    if (phase === "starting") return { label: "Menyiapkan", tone: "blue" };
    return { label: "Siap scan", tone: "blue" };
  })();

  const showCameraBlocked = phase === "error" && !scanResult;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
      <Card className="p-5">
        <CardHeader
          title={
            <span className="flex items-center gap-2">
              <Camera className="h-4 w-4 text-navy-600" /> Preview kamera
            </span>
          }
          description="Arahkan QR tiket ke area kamera. Scanner akan membaca otomatis dengan kamera belakang."
          action={<Badge tone={phaseMeta.tone}>{phaseMeta.label}</Badge>}
        />

        <div className="mt-4">
          <Field label="Event gate">
            <select
              value={eventId}
              onChange={(event) => setEventId(event.target.value)}
              className="h-10 w-full rounded-control border border-line bg-surface px-3 text-sm text-navy-900"
            >
              <option value="">Pilih event</option>
              {events.map((event) => (
                <option key={event.id} value={event.id}>
                  {event.title}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <div className="mt-4 overflow-hidden rounded-card border border-line bg-navy-950">
          <div className="relative mx-auto aspect-square max-h-[480px] w-full">
            <div id={scannerRegionId} className="absolute inset-0 h-full w-full" />
            <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
              <div className="h-52 w-52 rounded-card border-2 border-gold-400/90 shadow-[0_0_0_9999px_rgba(2,6,23,0.28)] sm:h-64 sm:w-64" />
            </div>
            {showCameraBlocked ? (
              <div className="absolute inset-0 z-20 flex items-center justify-center p-6 text-center">
                <div className="max-w-md space-y-3">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-control bg-danger-soft text-danger">
                    <ShieldAlert className="h-6 w-6" />
                  </div>
                  <p className="text-sm font-semibold text-white">Kamera tidak tersedia</p>
                  <p className="text-sm text-blue-100/80">{cameraError}</p>
                </div>
              </div>
            ) : null}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-3">
          <Button type="button" variant="outline" onClick={handleReset}>
            <RefreshCcw className="h-4 w-4" /> Reset scanner
          </Button>
        </div>
      </Card>

      <Card className="p-5">
        <CardHeader
          title={
            <span className="flex items-center gap-2">
              <ScanLine className="h-4 w-4 text-navy-600" /> Hasil scan
            </span>
          }
          description="QR terbaca -> verifikasi ke backend -> status check-in muncul di sini."
        />

        <div className="mt-4 space-y-4">
          {cameraError && !showCameraBlocked ? <Alert tone="danger">{cameraError}</Alert> : null}
          {verificationError ? <Alert tone="danger">{verificationError}</Alert> : null}
          {phase === "verifying" ? (
            <Alert tone="info">Memverifikasi tiket ke backend...</Alert>
          ) : null}

          {scanResult ? (
            <div className="rounded-control border border-line bg-surface p-4">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-semibold text-navy-900">Hasil verifikasi</p>
                {result ? (
                  <Badge tone={resultTone}>
                    {result === "valid"
                      ? "Valid"
                      : result === "duplicate"
                        ? "Duplikat"
                        : "Tidak valid"}
                  </Badge>
                ) : (
                  <Badge tone="blue">Memverifikasi</Badge>
                )}
              </div>

              {scanResult.verification ? (
                <>
                  <p className="mt-3 text-sm text-navy-800">
                    {scanResult.verification.message}
                  </p>
                  <p className="mt-3 break-all rounded-control bg-slate-50 px-3 py-2 font-mono text-xs text-navy-800">
                    {scanResult.rawValue}
                  </p>

                  {scanResult.verification.ticket ? (
                    <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                      <div className="min-w-0">
                        <dt className="text-xs text-muted">Kode tiket</dt>
                        <dd className="font-semibold text-navy-900">
                          {scanResult.verification.ticket.code}
                        </dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="text-xs text-muted">Jenis tiket</dt>
                        <dd className="text-navy-900">
                          {scanResult.verification.ticket.ticketName}
                        </dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="text-xs text-muted">Status tiket</dt>
                        <dd className="mt-1">
                          <StatusBadge
                            value={scanResult.verification.ticket.status}
                            map={ticketStatusMeta}
                          />
                        </dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="text-xs text-muted">Waktu check-in</dt>
                        <dd className="text-navy-900">
                          {scanResult.verification.ticket.usedAt
                            ? formatDateTime(scanResult.verification.ticket.usedAt)
                            : formatDateTime(scanResult.verification.at)}
                        </dd>
                      </div>
                    </dl>
                  ) : null}
                </>
              ) : null}

              <p className="mt-4 text-xs text-muted">Waktu scan: {scanResult.scannedAt}</p>
            </div>
          ) : (
            <div className="rounded-control border border-dashed border-line bg-slate-50 p-4 text-sm text-muted">
              Belum ada QR yang terbaca. Arahkan kamera ke kode QR tiket.
            </div>
          )}

          <form onSubmit={handleManualCode} className="rounded-control border border-line bg-slate-50 p-3">
            <p className="text-xs font-semibold text-navy-900">Check-in manual</p>
            <p className="mt-1 text-xs text-muted">
              Masukkan kode tiket jika QR tidak dapat dipindai.
            </p>
            <div className="mt-2 flex gap-2">
              <Input name="code" placeholder="Kode tiket" className="flex-1" />
              <Button type="submit" size="sm" disabled={phase === "verifying" || !eventId}>
                Cek
              </Button>
            </div>
            <Field className="sr-only" label="Event">
              <input type="hidden" name="eventId" value={eventId} />
            </Field>
          </form>

          <Alert tone="info">
            Scanner memakai <span className="font-semibold">html5-qrcode</span> dengan prioritas
            kamera belakang. Kamera dihentikan otomatis setelah QR terbaca.
          </Alert>
        </div>
      </Card>
    </div>
  );
}
