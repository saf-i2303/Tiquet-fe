"use client";

import { useEffect, useRef, useState } from "react";
import { Bell, Inbox } from "lucide-react";

/**
 * Tombol notifikasi di top bar.
 *
 * Endpoint /notifications belum tersedia di backend, jadi panel menampilkan
 * keadaan kosong yang jujur. Saat endpoint siap, isi panel tinggal diganti
 * dengan daftar notifikasi dari `getNotifications`.
 */
export function NotificationMenu() {
  const [open, setOpen] = useState(false);
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const closeOnOutside = (event: MouseEvent) => {
      if (container.current && !container.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("mousedown", closeOnOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", closeOnOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  return (
    <div className="relative" ref={container}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Notifikasi"
        title="Notifikasi"
        className="inline-flex h-9 w-9 items-center justify-center rounded-control border border-line bg-white text-navy-700 transition hover:bg-canvas hover:text-navy-900"
      >
        <Bell className="h-4 w-4" aria-hidden="true" />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Notifikasi"
          className="absolute right-0 top-full z-50 mt-2 w-72 overflow-hidden rounded-card border border-line bg-white shadow-card"
        >
          <div className="border-b border-line px-3 py-2.5">
            <div className="text-sm font-semibold text-navy-900">Notifikasi</div>
            <div className="text-xs text-muted">Pemberitahuan aktivitas akun.</div>
          </div>
          <div className="flex flex-col items-center gap-2 px-4 py-8 text-center">
            <span className="grid h-10 w-10 place-items-center rounded-full bg-canvas text-muted">
              <Inbox className="h-5 w-5" aria-hidden="true" />
            </span>
            <p className="text-sm font-medium text-navy-900">Belum ada notifikasi</p>
            <p className="max-w-52 text-xs text-muted">
              Pemberitahuan penting akan muncul di sini saat fitur notifikasi aktif.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
