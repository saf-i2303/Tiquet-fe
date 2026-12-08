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
import { ticketStatusMeta, type Tone } from "@/lib/constants";
import { getGateErrorMessage } from "@/lib/gate";
import { formatDateTime } from "@/lib/utils";
import {
  checkInByCode,
  getGateEvents,
  scanTicketQr,
  type GateEvent,
  type TicketScanVerification,
} from "@/services/checkin.service";

type ScanPhase = "idle" | "starting" | "scanning" | "verifying" | "done" | "error";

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
    return "Kamera tidak tersedia di perangkat ini. Gunakan check-in manual lewat kode tiket.";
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
    return "Scanner kamera membutuhkan HTTPS atau localhost.";
  }
  if (!navigator.mediaDevices?.getUserMedia) {
    return "Browser ini tidak mendukung akses kamera.";
  }
  return null;
}

function resultLabel(result: TicketScanVerification["result"]): string {
  if (result === "valid") return "Valid";
  if (result === "duplicate") return "Duplikat";
  return "Tidak valid";
}

/** Label singkat sesuai alasan backend, supaya penyebab tidak perlu dijelaskan panjang. */
function outcomeLabel(resultCode: string): string {
  switch (resultCode) {
    case "valid":
      return "Valid";
    case "already_used":
      return "Duplikat";
    case "wrong_event":
      return "Event lain";
    case "void":
      return "Void";
    case "event_not_active":
      return "Event belum aktif";
    case "outside_window":
      return "Di luar jam";
    default:
      return "Tidak valid";
  }
}

export function GateQrScanner() {
  const reactId = useId();
  const scannerRegionId = `gate-qr-scanner-${reactId.replace(/[^a-zA-Z0-9_-]/g, "")}`;

  const [events, setEvents] = useState<GateEvent[]>([]);
  const [eventId, setEventId] = useState("");
  const [phase, setPhase] = useState<ScanPhase>("idle");
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [verificationError, setVerificationError] = useState<string | null>(null);
  const [eventsError, setEventsError] = useState<string | null>(null);
  const [scanResult, setScanResult] = useState<TicketScanVerification | null>(null);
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
        if (active) setEventsError(getGateErrorMessage(error, "Gagal memuat event gate."));
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Hasil scan lama tidak relevan lagi setelah event berganti.
  const handleEventChange = (nextEventId: string) => {
    setEventId(nextEventId);
    setScanResult(null);
    setVerificationError(null);
    setCameraError(null);
    if (!nextEventId) setPhase("idle");
  };

  const verifyTicket = useCallback(
    async (rawValue: string, method: "qr" | "code") => {
      const token = rawValue.trim();
      if (!token) return;
      if (!eventId) {
        setVerificationError("Pilih event gate terlebih dahulu.");
        return;
      }

      setScanResult(null);
      setCameraError(null);
      setVerificationError(null);
      setPhase("verifying");

      try {
        const verification =
          method === "code"
            ? await checkInByCode(eventId, token)
            : await scanTicketQr(eventId, token);
        setScanResult(verification);
        setPhase("done");
      } catch (error) {
        setVerificationError(
          getGateErrorMessage(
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
      await stopScanner();
      await verifyTicket(token, "qr");
    },
    [verifyTicket],
  );

  useEffect(() => {
    if (!eventId) return;

    let disposed = false;
    let activeScanner: Html5Qrcode | null = null;
    let stopInFlight: Promise<void> | null = null;
    handledRef.current = false;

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

      setPhase("starting");
      setCameraError(null);

      try {
        const { Html5Qrcode } = await import("html5-qrcode");
        if (disposed) return;

        // Pakai kamera apa pun yang tersedia agar perangkat tanpa kamera
        // belakang tetap bisa scan, bukan langsung "kamera tidak ditemukan".
        let target: string | MediaTrackConstraints = { facingMode: "environment" };
        try {
          const cameras = await Html5Qrcode.getCameras();
          if (cameras.length > 0) {
            const rear = cameras.find((camera) =>
              /back|rear|environment|belakang/i.test(camera.label),
            );
            target = rear?.id ?? cameras[0].id;
          }
        } catch {
          // getCameras bisa gagal saat izin ditolak; biarkan start() yang melapor.
        }
        if (disposed) return;

        activeScanner = new Html5Qrcode(scannerRegionId, { verbose: false });
        await activeScanner.start(
          target,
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
  }, [restartKey, scannerRegionId, handleDecoded, eventId]);

  const handleReset = () => {
    handledRef.current = false;
    setScanResult(null);
    setCameraError(null);
    setVerificationError(null);
    setPhase(eventId ? "starting" : "idle");
    setRestartKey((value) => value + 1);
  };

  async function handleManualCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const code = new FormData(form).get("code")?.toString().trim() ?? "";
    form.reset();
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

  const result = scanResult?.result;
  const resultTone: Tone =
    result === "valid" ? "green" : result === "duplicate" ? "amber" : "red";

  const phaseMeta: { label: string; tone: Tone } = (() => {
    if (phase === "verifying") return { label: "Memverifikasi", tone: "amber" };
    if (phase === "done" && verificationError) return { label: "Gagal", tone: "red" };
    if (phase === "done" && result) return { label: resultLabel(result), tone: resultTone };
    if (phase === "error") return { label: "Kamera bermasalah", tone: "red" };
    if (phase === "starting") return { label: "Menyiapkan kamera", tone: "blue" };
    if (phase === "idle") {
      return {
        label: events.length === 0 ? "Tanpa event" : "Menunggu event",
        tone: "slate",
      };
    }
    return { label: "Siap scan", tone: "blue" };
  })();

  const showCameraBlocked = phase === "error";

  return (
    <div className="space-y-4">
      {eventsError && <Alert tone="danger">{eventsError}</Alert>}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
        <Card className="p-5">
          <CardHeader
            title={
              <span className="flex items-center gap-2">
                <Camera className="h-4 w-4 text-navy-600" /> Preview kamera
              </span>
            }
            description="Arahkan QR ke kamera."
            action={<Badge tone={phaseMeta.tone}>{phaseMeta.label}</Badge>}
          />

          <div className="mt-4">
            <Field label="Event gate">
              <select
                value={eventId}
                onChange={(event) => handleEventChange(event.target.value)}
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

              {phase === "idle" ? (
                <div className="absolute inset-0 z-20 flex items-center justify-center p-6 text-center">
                  <div className="max-w-sm space-y-2">
                    <Camera className="mx-auto h-8 w-8 text-blue-100/60" />
                    <p className="text-sm font-semibold text-white">
                      {events.length === 0 ? "Belum ada event aktif" : "Pilih event untuk mulai scan"}
                    </p>
                    <p className="text-xs text-blue-100/70">
                      {events.length === 0
                        ? "Hubungi organizer jika event belum tersedia."
                        : "Kamera aktif setelah event dipilih."}
                    </p>
                  </div>
                </div>
              ) : showCameraBlocked ? (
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
          />

          <div className="mt-4 space-y-4">
            {cameraError && !showCameraBlocked ? <Alert tone="danger">{cameraError}</Alert> : null}
            {verificationError ? <Alert tone="danger">{verificationError}</Alert> : null}
            {phase === "verifying" ? (
              <Alert tone="info">Memverifikasi tiket…</Alert>
            ) : null}

            {scanResult ? (
              <div className="rounded-control border border-line bg-surface p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={resultTone}>{outcomeLabel(scanResult.resultCode)}</Badge>
                  <p className="text-sm text-navy-800">{scanResult.message}</p>
                </div>

                {scanResult.ticket ? (
                  <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                    <div className="min-w-0">
                      <dt className="text-xs text-muted">Kode tiket</dt>
                      <dd className="font-semibold text-navy-900">
                        {scanResult.ticket.code}
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-xs text-muted">Jenis tiket</dt>
                      <dd className="text-navy-900">{scanResult.ticket.ticketName}</dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-xs text-muted">Status tiket</dt>
                      <dd className="mt-1">
                        <StatusBadge
                          value={scanResult.ticket.status}
                          map={ticketStatusMeta}
                        />
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-xs text-muted">Waktu check-in</dt>
                      <dd className="text-navy-900">
                        {formatDateTime(scanResult.ticket.usedAt ?? scanResult.at)}
                      </dd>
                    </div>
                  </dl>
                ) : null}
              </div>
            ) : phase !== "verifying" && !verificationError ? (
              <div className="rounded-control border border-dashed border-line bg-slate-50 p-4 text-sm text-muted">
                Belum ada tiket dipindai.
              </div>
            ) : null}

            <form onSubmit={handleManualCode} className="rounded-control border border-line bg-slate-50 p-3">
              <p className="text-xs font-semibold text-navy-900">Check-in manual</p>
              <div className="mt-2 flex gap-2">
                <Input name="code" placeholder="Kode tiket" className="flex-1" />
                <Button type="submit" size="sm" disabled={phase === "verifying" || !eventId}>
                  Cek
                </Button>
              </div>
            </form>
          </div>
        </Card>
      </div>
    </div>
  );
}
