"use client";

import { useState } from "react";
import { Menu } from "lucide-react";
import { Logo } from "@/components/layout/brand-logo";
import { NotificationMenu } from "@/components/layout/notification-menu";
import { ProfileMenu } from "@/components/layout/profile-dropdown";
import {
  DashboardMobileSidebar,
  DashboardSidebar,
} from "@/components/layout/role-menu";
import { usePreferences } from "@/components/providers/preferences-provider";
import type { NavGroup, NavItem } from "@/config/navigation";
import type { SessionUser } from "@/types/user";

/**
 * Bungkus standar halaman dashboard: sidebar berkelompok + header atas + konten.
 * `groups` dipakai untuk menu bertingkat; `nav` tetap didukung sebagai fallback
 * datar (satu grup) agar pemakai lama tidak perlu berubah.
 */
export function DashboardShell({
  user,
  nav,
  groups,
  roleLabel,
  children,
}: {
  user: SessionUser;
  nav?: NavItem[];
  groups?: NavGroup[];
  roleLabel: string;
  children: React.ReactNode;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { locale } = usePreferences();
  const isEn = locale === "en";

  const resolvedGroups: NavGroup[] =
    groups ??
    (nav
      ? [{ id: "menu", title: "Menu", icon: "dashboard", items: nav }]
      : []);

  return (
    <div className="min-h-screen bg-canvas lg:flex">
      <DashboardSidebar groups={resolvedGroups} />
      <DashboardMobileSidebar
        groups={resolvedGroups}
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 px-4 py-3 lg:px-6">
          <div className="flex items-center justify-between gap-3 rounded-card border border-line bg-surface px-3 py-2.5 shadow-lg shadow-navy-900/5 sm:px-4">
            <div className="flex items-center gap-2 lg:hidden">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Buka menu"
                aria-expanded={mobileOpen}
                aria-controls="mobile-sidebar"
                className="inline-flex h-9 w-9 items-center justify-center rounded-control border border-line bg-surface text-navy-700 transition hover:bg-canvas"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </button>
              <Logo />
            </div>
            <div className="hidden min-w-0 lg:block">
              <div className="eyebrow text-muted">{roleLabel}</div>
              <div className="truncate text-sm font-semibold text-navy-900">
                {isEn ? `Welcome, ${user.name}` : `Selamat datang, ${user.name}`}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <NotificationMenu />
              <ProfileMenu user={user} />
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
