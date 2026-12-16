"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  Activity,
  BadgeCheck,
  CalendarDays,
  ChartColumn,
  ChevronDown,
  ChevronLeft,
  HelpCircle,
  LayoutDashboard,
  Receipt,
  RotateCcw,
  ScanLine,
  Settings,
  ShieldCheck,
  Ticket,
  Users,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import { Logo } from "@/components/layout/brand-logo";
import { usePreferences } from "@/components/providers/preferences-provider";
import type { NavGroup, NavItem } from "@/config/navigation";
import { cn } from "@/lib/utils";

const GROUP_EN: Record<string, string> = {
  utama: "Dashboard",
  event: "Events & Venues",
  penjualan: "Sales & Finance",
  tim: "Team & Verification",
  pengaturan: "Settings",
  pengguna: "Users & Organizers",
  keuangan: "Finance",
  sistem: "System",
  menu: "Menu",
};

const ITEM_EN: Record<string, string> = {
  "/organizer": "Overview",
  "/organizer/events": "Events",
  "/organizer/venues": "Venues",
  "/organizer/reports": "Sales Report",
  "/organizer/transactions": "Transactions",
  "/organizer/payouts": "Payouts",
  "/organizer/team": "Team & Staff",
  "/organizer/verification": "Verification",
  "/organizer/settings": "Settings",
  "/admin": "Overview",
  "/admin/users": "Users",
  "/admin/organizers": "EO Verification",
  "/admin/events": "Event Moderation",
  "/admin/transactions": "Transactions",
  "/admin/refunds": "Refunds",
  "/admin/payouts": "Payouts",
  "/admin/activity": "Activity",
  "/admin/settings": "Policies",
  "/events": "Events",
  "/tickets": "My Tickets",
  "/orders": "History",
};

const noScrollbar =
  "[scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden";

const icons: Record<NavItem["icon"], LucideIcon> = {
  dashboard: LayoutDashboard,
  events: CalendarDays,
  ticket: Ticket,
  orders: Receipt,
  verification: BadgeCheck,
  report: ChartColumn,
  transaction: Receipt,
  refund: RotateCcw,
  team: Users,
  payout: Wallet,
  users: Users,
  organizers: BadgeCheck,
  moderation: ShieldCheck,
  activity: Activity,
  settings: Settings,
};

/** Missing icon fallback for nav entries that have no dedicated glyph yet. */
const FallbackIcon = ScanLine;

function GroupIcon({ icon, className }: { icon: NavItem["icon"]; className?: string }) {
  const Icon = icons[icon] ?? FallbackIcon;
  return <Icon className={cn("h-4 w-4", className)} strokeWidth={1.8} aria-hidden="true" />;
}

function isItemActive(item: NavItem, pathname: string) {
  if (item.href === "/organizer" || item.href === "/admin" || item.href === "/dashboard") {
    return pathname === item.href;
  }
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

function isGroupActive(group: NavGroup, pathname: string) {
  return group.items.some((item) => isItemActive(item, pathname));
}

function FlyoutLink({
  item,
  pathname,
  onNavigate,
}: {
  item: NavItem;
  pathname: string;
  onNavigate?: () => void;
}) {
  const active = isItemActive(item, pathname);
  const { locale } = usePreferences();
  const label = locale === "en" ? (ITEM_EN[item.href] ?? item.label) : item.label;
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex items-center gap-2.5 rounded-control px-3 py-2 text-xs transition-colors",
        active
          ? "bg-navy-900 font-semibold text-white dark:bg-gold-500 dark:text-navy-950"
          : "font-medium text-navy-700 hover:bg-canvas hover:text-navy-900",
      )}
    >
      <span
        className={cn(
          "h-1.5 w-1.5 shrink-0 rounded-full",
          active ? "bg-white dark:bg-navy-950" : "bg-navy-900/20 dark:bg-white/25",
        )}
      />
      <span className="truncate">{label}</span>
    </Link>
  );
}

function NavGroupItem({
  group,
  pathname,
  collapsed,
  open,
  hovered,
  onHoverChange,
  onToggle,
  onNavigate,
}: {
  group: NavGroup;
  pathname: string;
  collapsed: boolean;
  open: boolean;
  hovered: boolean;
  onHoverChange: (next: boolean) => void;
  onToggle: () => void;
  onNavigate?: () => void;
}) {
  const active = isGroupActive(group, pathname);
  const { locale } = usePreferences();
  const groupTitle = locale === "en" ? (GROUP_EN[group.id] ?? group.title) : group.title;
  const singleItem = group.items.length === 1 ? group.items[0] : null;
  const leaveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [flyoutTop, setFlyoutTop] = useState<number>(80);

  useEffect(() => {
    return () => {
      if (leaveTimeoutRef.current) clearTimeout(leaveTimeoutRef.current);
    };
  }, []);

  const updateFlyoutPosition = () => {
    const rect = buttonRef.current?.getBoundingClientRect();
    if (!rect) return;
    const estimatedHeight = Math.min(group.items.length * 40 + 56, window.innerHeight * 0.75);
    const clampedTop = Math.min(
      Math.max(rect.top, 12),
      Math.max(12, window.innerHeight - estimatedHeight - 12),
    );
    setFlyoutTop(clampedTop);
  };

  const handleMouseEnter = () => {
    if (!collapsed || singleItem) return;
    if (leaveTimeoutRef.current) clearTimeout(leaveTimeoutRef.current);
    updateFlyoutPosition();
    onHoverChange(true);
  };

  const handleMouseLeave = () => {
    if (!collapsed || singleItem) return;
    leaveTimeoutRef.current = setTimeout(() => {
      onHoverChange(false);
    }, 120);
  };

  if (collapsed) {
    if (singleItem) {
      return (
        <div className="flex justify-center">
          <Link
            href={singleItem.href}
            onClick={onNavigate}
            title={singleItem.label}
            aria-label={singleItem.label}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex h-10 w-10 items-center justify-center rounded-control transition-colors",
              active
                ? "bg-navy-900 text-white shadow-sm shadow-navy-900/20"
                : "text-navy-600 hover:bg-canvas hover:text-navy-900",
            )}
          >
            <GroupIcon icon={group.icon} />
          </Link>
        </div>
      );
    }

    return (
      <div
        className="relative flex justify-center"
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
      >
        <button
          ref={buttonRef}
          type="button"
          onClick={() => {
            updateFlyoutPosition();
            onHoverChange(!hovered);
          }}
          title={group.title}
          aria-label={`Buka menu ${group.title}`}
          aria-expanded={hovered}
          className={cn(
            "flex h-10 w-10 items-center justify-center rounded-control transition-colors",
            active || hovered
              ? "bg-navy-900 text-white shadow-sm shadow-navy-900/20"
              : "text-navy-600 hover:bg-canvas hover:text-navy-900",
          )}
        >
          <GroupIcon icon={group.icon} />
        </button>

        {hovered && (
          <div
            role="menu"
            aria-label={`Submenu ${group.title}`}
            style={{ top: `${flyoutTop}px` }}
            className={cn(
              "fixed left-[4.75rem] z-[100] max-h-[75vh] w-60 overflow-y-auto rounded-card border border-line bg-surface p-2 shadow-2xl ring-1 ring-navy-950/10",
              noScrollbar,
            )}
          >
            <div className="flex items-center justify-between px-3 py-1.5">
              <span className="text-xs font-semibold text-navy-900">{groupTitle}</span>
              <span className="rounded-md bg-canvas px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-muted">
                {group.items.length}
              </span>
            </div>

            <div className="my-1 border-t border-line" />

            <div className="space-y-0.5">
              {group.items.map((item) => (
                <FlyoutLink
                  key={item.href}
                  item={item}
                  pathname={pathname}
                  onNavigate={() => {
                    onHoverChange(false);
                    onNavigate?.();
                  }}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  // Grup dengan satu tujuan langsung menjadi tautan, tanpa toggle.
  if (singleItem) {
    return (
      <Link
        href={singleItem.href}
        onClick={onNavigate}
        aria-current={active ? "page" : undefined}
        className={cn(
          "flex w-full items-center gap-3 rounded-control px-3 py-2.5 text-left text-sm font-medium transition-colors",
          active
            ? "bg-navy-900 text-white shadow-sm shadow-navy-900/20 dark:bg-gold-500 dark:text-navy-950"
            : "text-navy-700 hover:bg-canvas hover:text-navy-900",
        )}
      >
        <span
          className={cn(
            "flex h-8 w-8 shrink-0 items-center justify-center rounded-control",
            active
              ? "bg-white/15 text-white dark:bg-navy-950/15 dark:text-navy-950"
              : "bg-surface text-navy-600 ring-1 ring-line",
          )}
        >
          <GroupIcon icon={group.icon} />
        </span>
        <span className="min-w-0 flex-1 truncate">{groupTitle}</span>
      </Link>
    );
  }

  return (
    <div className="rounded-control">
      <button
        type="button"
        onClick={onToggle}
        className={cn(
          "flex w-full items-center gap-3 rounded-control px-3 py-2.5 text-left text-sm font-medium transition-colors",
          active
            ? "bg-navy-900/[0.04] text-navy-900"
            : "text-navy-700 hover:bg-canvas hover:text-navy-900",
        )}
        aria-expanded={open}
        aria-controls={`nav-group-${group.id}`}
      >
        <span
          className={cn(
            "flex h-8 w-8 shrink-0 items-center justify-center rounded-control",
            active ? "bg-navy-900/10 text-navy-900" : "bg-surface text-muted ring-1 ring-line",
          )}
        >
          <GroupIcon icon={group.icon} />
        </span>
        <span className="min-w-0 flex-1 truncate">{groupTitle}</span>
        <ChevronDown
          className={cn(
            "h-4 w-4 shrink-0 text-muted transition-transform duration-200",
            open && "rotate-180",
          )}
          strokeWidth={1.8}
          aria-hidden="true"
        />
      </button>

      {open ? (
        <div id={`nav-group-${group.id}`} className="mt-1 space-y-0.5 pl-11 pr-1">
          {group.items.map((item) => {
            const itemActive = isItemActive(item, pathname);
            const itemLabel = locale === "en" ? (ITEM_EN[item.href] ?? item.label) : item.label;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                aria-current={itemActive ? "page" : undefined}
                className={cn(
                  "flex items-center gap-2 rounded-control px-3 py-2 text-sm transition-colors",
                  itemActive
                    ? "bg-navy-900 font-medium text-white shadow-sm shadow-navy-900/20 dark:bg-gold-500 dark:text-navy-950"
                    : "text-navy-600 hover:bg-canvas hover:text-navy-900",
                )}
              >
                <span
                  className={cn(
                    "h-1.5 w-1.5 shrink-0 rounded-full",
                    itemActive ? "bg-white/80 dark:bg-navy-950" : "bg-navy-900/20 dark:bg-white/25",
                  )}
                />
                <span className="truncate">{itemLabel}</span>
              </Link>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

function SidebarNav({
  groups,
  collapsed = false,
  onNavigate,
}: {
  groups: NavGroup[];
  collapsed?: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  // Simpan konteks navigasi bersama grup yang di-hover supaya flyout otomatis
  // tertutup saat path berubah atau sidebar diciutkan, tanpa effect reset.
  const navContext = `${pathname}:${collapsed}`;
  const [hovered, setHovered] = useState<{ groupId: string; context: string } | null>(null);
  const hoveredGroupId = hovered?.context === navContext ? hovered.groupId : null;
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});

  function toggle(id: string, current: boolean) {
    setOpenGroups((prev) => ({ ...prev, [id]: !current }));
  }

  return (
    <nav
      className={cn(
        "flex-1 space-y-1 overflow-y-auto py-4",
        noScrollbar,
        collapsed ? "px-2" : "px-3",
      )}
      aria-label="Navigasi aplikasi"
    >
      {!collapsed && (
        <p className="px-2 pb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
          Menu
        </p>
      )}
      {groups.map((group) => {
        const open = openGroups[group.id] ?? isGroupActive(group, pathname);
        return (
          <NavGroupItem
            key={group.id}
            group={group}
            pathname={pathname}
            collapsed={collapsed}
            open={open}
            hovered={hoveredGroupId === group.id}
            onHoverChange={(next) =>
              setHovered(next ? { groupId: group.id, context: navContext } : null)
            }
            onToggle={() => toggle(group.id, open)}
            onNavigate={onNavigate}
          />
        );
      })}
    </nav>
  );
}

function SidebarBrand({ collapsed = false }: { collapsed?: boolean }) {
  if (collapsed) {
    return (
      <div className="flex size-10 items-center justify-center">
        <Logo showWordmark={false} />
      </div>
    );
  }

  return <Logo showTagline />;
}

function SidebarFooter({ collapsed = false }: { collapsed?: boolean }) {
  const { locale } = usePreferences();
  const isEn = locale === "en";

  if (collapsed) {
    return (
      <div className="flex justify-center border-t border-line p-2">
        <span
          title={
            isEn
              ? "Hover an icon to view submenu"
              : "Arahkan kursor ke ikon untuk melihat submenu"
          }
          className="flex h-8 w-8 items-center justify-center rounded-control bg-canvas text-muted"
        >
          <HelpCircle className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
        </span>
      </div>
    );
  }

  return (
    <div className="border-t border-line px-4 py-3.5">
      <div className="rounded-control border border-line bg-surface px-3 py-2.5 shadow-card">
        <p className="text-xs font-medium text-navy-800">
          {isEn ? "Need help?" : "Butuh bantuan?"}
        </p>
        <p className="mt-0.5 text-xs leading-relaxed text-muted">
          {isEn
            ? "Pick a menu category to open the module you want to manage."
            : "Pilih kategori menu, lalu buka modul yang ingin dikelola."}
        </p>
      </div>
    </div>
  );
}

/** Sidebar desktop yang bisa diciutkan, dengan flyout saat menyempit. */
export function DashboardSidebar({ groups }: { groups: NavGroup[] }) {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <aside
      className={cn(
        "sticky top-0 z-30 hidden h-screen shrink-0 flex-col overflow-hidden border-r border-line bg-surface transition-[width] duration-200 lg:flex",
        collapsed ? "w-[4.5rem]" : "w-72",
      )}
    >
      <div
        className={cn(
          "flex items-center",
          collapsed
            ? "flex-col gap-1 py-3"
            : "justify-between gap-2 py-3 pl-4 pr-2",
        )}
      >
        <SidebarBrand collapsed={collapsed} />
        <button
          type="button"
          onClick={() => setCollapsed((prev) => !prev)}
          title={collapsed ? "Luaskan sidebar" : "Ciutkan sidebar"}
          aria-label={collapsed ? "Luaskan sidebar" : "Ciutkan sidebar"}
          aria-pressed={collapsed}
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-control border border-line bg-surface text-muted transition hover:bg-canvas hover:text-navy-900"
        >
          <ChevronLeft
            className={cn(
              "h-4 w-4 transition-transform duration-200",
              collapsed && "rotate-180",
            )}
            strokeWidth={1.8}
            aria-hidden="true"
          />
        </button>
      </div>

      <div className="border-t border-line" />
      <SidebarNav groups={groups} collapsed={collapsed} />
      <SidebarFooter collapsed={collapsed} />
    </aside>
  );
}

/** Drawer navigasi untuk layar kecil. */
export function DashboardMobileSidebar({
  groups,
  open,
  onClose,
}: {
  groups: NavGroup[];
  open: boolean;
  onClose: () => void;
}) {
  return (
    <div className={cn("lg:hidden", open ? "" : "pointer-events-none")}>
      <div
        className={cn(
          "fixed inset-0 z-40 bg-navy-950/40 transition-opacity duration-200",
          open ? "opacity-100" : "opacity-0",
        )}
        aria-hidden="true"
        onClick={onClose}
      />
      <aside
        id="mobile-sidebar"
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-[min(20rem,calc(100vw-3rem))] flex-col overflow-hidden border-r border-line bg-surface shadow-xl transition-transform duration-200",
          open ? "translate-x-0" : "-translate-x-full",
        )}
        aria-label="Menu navigasi"
        aria-hidden={!open}
      >
        <div className="flex items-center justify-between gap-3 py-3 pl-4 pr-3">
          <Logo />
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 w-9 items-center justify-center rounded-control text-muted transition hover:bg-canvas hover:text-navy-900"
            aria-label="Tutup menu"
          >
            <X className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
          </button>
        </div>

        <div className="border-t border-line" />
        <SidebarNav groups={groups} onNavigate={onClose} />
        <SidebarFooter />
      </aside>
    </div>
  );
}
