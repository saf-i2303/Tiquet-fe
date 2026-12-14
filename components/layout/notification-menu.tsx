"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Bell, CheckCheck, Inbox, Loader2 } from "lucide-react";
import { getApiErrorMessage } from "@/lib/api";
import { formatDateTime } from "@/lib/utils";
import {
  getNotificationsPage,
  getUnreadNotificationCount,
  markAllNotificationsAsRead,
  markNotificationAsRead,
  type Notification,
} from "@/services/notification.service";

/**
 * Tombol notifikasi di top bar.
 *
 * Data diambil dari `GET /notifications` (ter-scope ke user login), badge
 * menampilkan jumlah belum dibaca, dan tiap item bisa ditandai dibaca.
 */
export function NotificationMenu() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Notification[]>([]);
  const [unread, setUnread] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const container = useRef<HTMLDivElement>(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const fetchPage = useCallback(async () => {
    return Promise.all([
      getNotificationsPage({ limit: 8 }),
      getUnreadNotificationCount(),
    ]);
  }, []);

  const load = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg("");
    try {
      const [page, count] = await fetchPage();
      if (!mounted.current) return;
      setItems(page.items);
      setUnread(count);
    } catch (error) {
      if (!mounted.current) return;
      setErrorMsg(getApiErrorMessage(error, "Gagal memuat notifikasi."));
    } finally {
      if (mounted.current) setIsLoading(false);
    }
  }, [fetchPage]);

  useEffect(() => {
    let active = true;
    getUnreadNotificationCount()
      .then((count) => {
        if (active) setUnread(count);
      })
      .catch(() => {
        // Badge cukup tetap 0; pesan error ditampilkan saat panel dibuka.
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!open) return;

    let active = true;
    fetchPage()
      .then(([page, count]) => {
        if (!active) return;
        setItems(page.items);
        setUnread(count);
        setErrorMsg("");
      })
      .catch((error) => {
        if (active) {
          setErrorMsg(getApiErrorMessage(error, "Gagal memuat notifikasi."));
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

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
      active = false;
      document.removeEventListener("mousedown", closeOnOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open, fetchPage]);

  function handleToggle() {
    if (open) {
      setOpen(false);
      return;
    }
    setIsLoading(true);
    setErrorMsg("");
    setOpen(true);
  }

  async function handleItem(notification: Notification) {
    if (notification.isRead || isSaving) return;
    setIsSaving(true);
    setErrorMsg("");
    try {
      await markNotificationAsRead(notification.id);
      if (!mounted.current) return;
      setItems((current) =>
        current.map((item) =>
          item.id === notification.id
            ? { ...item, isRead: true, readAt: new Date().toISOString() }
            : item,
        ),
      );
      setUnread((current) => Math.max(0, current - 1));
    } catch (error) {
      if (mounted.current) {
        setErrorMsg(getApiErrorMessage(error, "Gagal menandai notifikasi."));
      }
    } finally {
      if (mounted.current) setIsSaving(false);
    }
  }

  async function handleReadAll() {
    if (unread === 0 || isSaving) return;
    setIsSaving(true);
    setErrorMsg("");
    try {
      await markAllNotificationsAsRead();
      if (!mounted.current) return;
      const now = new Date().toISOString();
      setItems((current) =>
        current.map((item) => ({
          ...item,
          isRead: true,
          readAt: item.readAt ?? now,
        })),
      );
      setUnread(0);
    } catch (error) {
      if (mounted.current) {
        setErrorMsg(getApiErrorMessage(error, "Gagal menandai semua notifikasi."));
      }
    } finally {
      if (mounted.current) setIsSaving(false);
    }
  }

  return (
    <div className="relative" ref={container}>
      <button
        type="button"
        onClick={handleToggle}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={unread > 0 ? `Notifikasi, ${unread} belum dibaca` : "Notifikasi"}
        title="Notifikasi"
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-control border border-line bg-white text-navy-700 transition hover:bg-canvas hover:text-navy-900"
      >
        <Bell className="h-4 w-4" aria-hidden="true" />
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-danger px-1 text-[10px] font-bold leading-none text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Notifikasi"
          className="absolute right-0 top-full z-50 mt-2 w-80 overflow-hidden rounded-card border border-line bg-white shadow-card"
        >
          <div className="flex items-start justify-between gap-3 border-b border-line px-3 py-2.5">
            <div>
              <div className="text-sm font-semibold text-navy-900">Notifikasi</div>
              <div className="text-xs text-muted">
                {unread > 0 ? `${unread} belum dibaca` : "Semua sudah dibaca"}
              </div>
            </div>
            <button
              type="button"
              onClick={handleReadAll}
              disabled={unread === 0 || isSaving}
              className="inline-flex items-center gap-1 rounded-control px-2 py-1 text-xs font-semibold text-navy-700 transition hover:bg-canvas disabled:cursor-not-allowed disabled:opacity-50"
            >
              <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Tandai semua
            </button>
          </div>

          {isLoading ? (
            <div className="flex items-center justify-center gap-2 px-4 py-8 text-sm text-muted">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Memuat notifikasi...
            </div>
          ) : errorMsg ? (
            <div className="px-4 py-6 text-center">
              <p className="text-sm font-medium text-danger">{errorMsg}</p>
              <button
                type="button"
                onClick={() => void load()}
                className="mt-2 text-xs font-semibold text-navy-800 underline underline-offset-2 hover:text-navy-900"
              >
                Coba lagi
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-4 py-8 text-center">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-canvas text-muted">
                <Inbox className="h-5 w-5" aria-hidden="true" />
              </span>
              <p className="text-sm font-medium text-navy-900">Belum ada notifikasi</p>
              <p className="max-w-56 text-xs text-muted">
                Pemberitahuan aktivitas akun akan muncul di sini.
              </p>
            </div>
          ) : (
            <ul className="max-h-80 divide-y divide-line overflow-y-auto">
              {items.map((notification) => (
                <li key={notification.id}>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => void handleItem(notification)}
                    disabled={isSaving || notification.isRead}
                    className={`flex w-full items-start gap-2.5 px-3 py-3 text-left transition ${
                      notification.isRead
                        ? "cursor-default bg-white"
                        : "bg-canvas/60 hover:bg-canvas"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                        notification.isRead ? "bg-transparent" : "bg-gold-500"
                      }`}
                    />
                    <span className="min-w-0">
                      <span
                        className={`block truncate text-sm ${
                          notification.isRead
                            ? "font-medium text-navy-800"
                            : "font-semibold text-navy-900"
                        }`}
                      >
                        {notification.title}
                      </span>
                      <span className="mt-0.5 block line-clamp-2 text-xs text-muted">
                        {notification.body}
                      </span>
                      <span className="mt-1 block text-[11px] text-muted">
                        {formatDateTime(notification.createdAt)}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
