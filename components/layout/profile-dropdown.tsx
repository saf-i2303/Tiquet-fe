"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ChevronDown, Globe, LogOut, Moon, Settings, Sun, UserCog } from "lucide-react";
import { LogoutForm } from "@/components/layout/logout-form";
import { usePreferences } from "@/components/providers/preferences-provider";
import { Avatar } from "@/components/ui/avatar";
import { accountProfileRoutes, routes } from "@/config/routes";
import { getPrimaryRole } from "@/lib/roles";
import type { Role, SessionUser } from "@/types/user";

/** Tujuan menu profil/pengaturan untuk tiap role. */
const destinations: Partial<Record<Role, { profile: string; settings: string }>> = {
  customer: {
    profile: accountProfileRoutes.customer,
    settings: routes.profile,
  },
  organizer: {
    profile: accountProfileRoutes.organizer,
    settings: routes.organizer.settings,
  },
  super_admin: {
    profile: accountProfileRoutes.super_admin,
    settings: routes.admin.settings,
  },
};

/**
 * Dropdown profil di navbar & dashboard.
 * Menyediakan navigasi profil, pengaturan, pilihan bahasa (ID/EN), mode gelap/terang, dan keluar.
 */
export function ProfileMenu({ user }: { user: SessionUser }) {
  const [open, setOpen] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const { locale, setLocale, theme, toggleTheme } = usePreferences();
  const isEn = locale === "en";
  const isDark = theme === "dark";
  const target = destinations[getPrimaryRole(user)] ?? destinations.customer!;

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
        aria-label={isEn ? `Profile menu ${user.name}` : `Menu profil ${user.name}`}
        className="flex cursor-pointer items-center gap-2 rounded-control border border-line bg-surface py-1 pl-1 pr-2.5 text-sm font-medium text-navy-900 transition hover:bg-canvas"
      >
        <Avatar name={user.name} size="sm" />
        <span className="hidden max-w-28 truncate sm:block">
          {user.name.split(" ")[0]}
        </span>
        <ChevronDown
          aria-hidden="true"
          className={`h-3.5 w-3.5 text-muted transition ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div
          role="menu"
          aria-label={isEn ? "Profile menu" : "Menu profil"}
          className="absolute right-0 top-full z-50 mt-2 w-60 overflow-hidden rounded-xl border border-line bg-surface shadow-card"
        >
          <div className="border-b border-line px-3.5 py-2.5">
            <div className="truncate text-sm font-semibold text-navy-900">
              {user.name}
            </div>
            <div className="truncate text-xs text-muted">{user.email}</div>
          </div>

          <div className="py-1">
            <Link
              role="menuitem"
              href={target.profile}
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 px-3.5 py-2 text-sm text-navy-800 transition hover:bg-canvas"
            >
              <UserCog className="h-4 w-4 text-muted" aria-hidden="true" />
              {isEn ? "Profile" : "Profil"}
            </Link>
            {target.settings !== target.profile && (
              <Link
                role="menuitem"
                href={target.settings}
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 px-3.5 py-2 text-sm text-navy-800 transition hover:bg-canvas"
              >
                <Settings className="h-4 w-4 text-muted" aria-hidden="true" />
                {isEn ? "Settings" : "Pengaturan"}
              </Link>
            )}
          </div>

          {/* Language & Theme controls */}
          <div className="space-y-2 border-t border-line px-3.5 py-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted">
                <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                {isEn ? "Language" : "Bahasa"}
              </span>
              <div className="inline-flex rounded-full border border-line bg-canvas p-0.5 text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => setLocale("id")}
                  className={`cursor-pointer rounded-full px-2 py-0.5 transition ${
                    locale === "id"
                      ? "bg-navy-900 text-white dark:bg-gold-500 dark:text-navy-950"
                      : "text-muted hover:text-navy-900"
                  }`}
                >
                  ID
                </button>
                <button
                  type="button"
                  onClick={() => setLocale("en")}
                  className={`cursor-pointer rounded-full px-2 py-0.5 transition ${
                    locale === "en"
                      ? "bg-navy-900 text-white dark:bg-gold-500 dark:text-navy-950"
                      : "text-muted hover:text-navy-900"
                  }`}
                >
                  EN
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted">
                {isDark ? (
                  <Moon className="h-3.5 w-3.5 text-gold-400" aria-hidden="true" />
                ) : (
                  <Sun className="h-3.5 w-3.5 text-gold-500" aria-hidden="true" />
                )}
                {isEn ? "Theme" : "Tampilan"}
              </span>
              <button
                type="button"
                onClick={toggleTheme}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-line bg-canvas px-2.5 py-1 text-[11px] font-semibold text-navy-900 transition hover:border-gold-400"
              >
                {isDark
                  ? isEn
                    ? "Dark"
                    : "Gelap"
                  : isEn
                    ? "Light"
                    : "Terang"}
              </button>
            </div>
          </div>

          <LogoutForm onComplete={() => setOpen(false)}>
            <button
              type="submit"
              role="menuitem"
              className="flex w-full cursor-pointer items-center gap-2.5 border-t border-line px-3.5 py-2.5 text-left text-sm text-danger transition hover:bg-danger-soft"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              {isEn ? "Sign Out" : "Keluar"}
            </button>
          </LogoutForm>
        </div>
      )}
    </div>
  );
}
