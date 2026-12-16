"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { Logo } from "@/components/layout/brand-logo";
import { ProfileMenu } from "@/components/layout/profile-dropdown";
import { NotificationMenu } from "@/components/layout/notification-menu";
import { usePreferences } from "@/components/providers/preferences-provider";
import { ButtonLink } from "@/components/ui/button-link";
import {
  MobileNav,
  MobileNavHeader,
  MobileNavMenu,
  MobileNavToggle,
  Navbar,
  NavBody,
  NavItems,
} from "@/components/ui/resizable-navbar";
import { cn } from "@/lib/utils";
import type { SessionUser } from "@/types/user";

const navCopy = {
  id: {
    events: "Event",
    promo: "Promo",
    myTickets: "Tiket Saya",
    orders: "Pesanan",
    forEo: "Untuk EO",
    faq: "FAQ",
    signIn: "Masuk",
    switchTheme: "Ubah mode gelap/terang",
    switchLang: "Ganti bahasa ke Inggris",
  },
  en: {
    events: "Events",
    promo: "Promos",
    myTickets: "My Tickets",
    orders: "Orders",
    forEo: "For EOs",
    faq: "FAQ",
    signIn: "Sign In",
    switchTheme: "Toggle dark/light mode",
    switchLang: "Switch language to Indonesian",
  },
} as const;

export function SiteHeader({
  user,
  loading = false,
}: {
  user: SessionUser | null;
  loading?: boolean;
}) {
  const pathname = usePathname();
  const { locale, toggleLocale, theme, toggleTheme } = usePreferences();
  const copy = navCopy[locale];
  const isLanding = pathname === "/";
  const tiketSayaHref = user ? "/tickets" : "/guest/tickets";

  const navLinks = user
    ? [
        { href: "/events", label: copy.events },
        { href: "/promo", label: copy.promo },
        { href: "/tickets", label: copy.myTickets },
        { href: "/orders", label: copy.orders },
      ]
    : [
        { href: "/events", label: copy.events },
        { href: tiketSayaHref, label: copy.myTickets },
        { href: "/#organizer", label: copy.forEo },
        { href: "/#faq", label: copy.faq },
      ];

  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeHash, setActiveHash] = useState("");

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  useEffect(() => {
    const syncHash = () => setActiveHash(window.location.hash);
    syncHash();
    window.addEventListener("hashchange", syncHash);
    window.addEventListener("popstate", syncHash);
    return () => {
      window.removeEventListener("hashchange", syncHash);
      window.removeEventListener("popstate", syncHash);
    };
  }, [pathname]);

  const isActive = (href: string) => {
    if (isLanding && href.startsWith("/#")) return activeHash === href.slice(1);
    return pathname === href || (href !== "/" && pathname.startsWith(`${href}/`));
  };

  const handleNavClick = (href: string) => {
    if (isLanding && href.startsWith("/#")) setActiveHash(href.slice(1));
    setMobileOpen(false);
  };

  const navItems = navLinks.map((item) => ({
    name: item.label,
    link: item.href,
  }));

  return (
    <Navbar>
      {/* Desktop Resizable Navbar */}
      <NavBody>
        <div className="relative z-20 shrink-0">
          <Logo />
        </div>

        <NavItems
          items={navItems}
          activeHref={isActive}
          onItemClick={handleNavClick}
        />

        <div className="relative z-20 flex shrink-0 items-center gap-2.5">
          {/* Segmented Language Switcher (ID / EN) */}
          <div
            role="group"
            aria-label={copy.switchLang}
            className="inline-flex h-8 items-center rounded-full border border-navy-900/15 bg-canvas p-0.5 text-[11px] font-bold dark:border-white/20 dark:bg-navy-800"
          >
            <button
              type="button"
              onClick={() => locale !== "id" && toggleLocale()}
              className={cn(
                "cursor-pointer rounded-full px-2 py-0.5 transition",
                locale === "id"
                  ? "bg-navy-900 text-white shadow-xs dark:bg-gold-500 dark:text-navy-950"
                  : "text-navy-600 hover:text-navy-900 dark:text-white/65 dark:hover:text-white",
              )}
            >
              ID
            </button>
            <button
              type="button"
              onClick={() => locale !== "en" && toggleLocale()}
              className={cn(
                "cursor-pointer rounded-full px-2 py-0.5 transition",
                locale === "en"
                  ? "bg-navy-900 text-white shadow-xs dark:bg-gold-500 dark:text-navy-950"
                  : "text-navy-600 hover:text-navy-900 dark:text-white/65 dark:hover:text-white",
              )}
            >
              EN
            </button>
          </div>

          {/* High-contrast Sliding Dark / Light Mode Switch */}
          <button
            type="button"
            role="switch"
            aria-checked={theme === "dark"}
            onClick={toggleTheme}
            aria-label={copy.switchTheme}
            title={copy.switchTheme}
            className={cn(
              "relative inline-flex h-8 w-14 shrink-0 cursor-pointer items-center rounded-full border p-1 transition-colors duration-200",
              theme === "dark"
                ? "border-gold-400/60 bg-navy-800"
                : "border-navy-900/15 bg-gold-100",
            )}
          >
            <Sun
              className="h-3.5 w-3.5 text-gold-600 transition-opacity dark:text-white/35"
              aria-hidden="true"
            />
            <Moon
              className="ml-auto h-3.5 w-3.5 text-navy-600/50 transition-opacity dark:text-gold-300"
              aria-hidden="true"
            />
            <span
              aria-hidden="true"
              className={cn(
                "absolute top-1 flex h-6 w-6 items-center justify-center rounded-full shadow-md transition-transform duration-200",
                theme === "dark"
                  ? "translate-x-6 bg-gold-400 text-navy-950"
                  : "translate-x-0 bg-navy-900 text-gold-300",
              )}
            >
              {theme === "dark" ? (
                <Moon className="h-3.5 w-3.5" />
              ) : (
                <Sun className="h-3.5 w-3.5" />
              )}
            </span>
          </button>

          {loading ? null : !isLanding && user ? (
            <>
              <NotificationMenu />
              <ProfileMenu user={user} />
            </>
          ) : (
            <ButtonLink
              href="/login"
              size="sm"
              className="rounded-full px-5 dark:bg-gold-500 dark:text-navy-950 dark:hover:bg-gold-400"
            >
              {copy.signIn}
            </ButtonLink>
          )}
        </div>
      </NavBody>

      {/* Mobile Resizable Navbar */}
      <MobileNav>
        <MobileNavHeader>
          <Logo />
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={toggleLocale}
              aria-label={copy.switchLang}
              className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full border border-line bg-surface px-2.5 text-xs font-semibold text-navy-800 dark:border-white/15 dark:bg-navy-900 dark:text-white"
            >
              {locale.toUpperCase()}
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={copy.switchTheme}
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-line bg-surface text-navy-800 dark:border-white/15 dark:bg-navy-900 dark:text-gold-300"
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <MobileNavToggle
              isOpen={mobileOpen}
              onClick={() => setMobileOpen((prev) => !prev)}
            />
          </div>
        </MobileNavHeader>

        <MobileNavMenu isOpen={mobileOpen}>
          <div className="flex w-full flex-col gap-1">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => handleNavClick(link.href)}
                className={cn(
                  "w-full rounded-control px-3 py-2 text-sm font-medium transition",
                  isActive(link.href)
                    ? "bg-navy-900/5 font-semibold text-navy-900 dark:bg-white/10 dark:text-white"
                    : "text-navy-700 hover:bg-canvas hover:text-navy-900 dark:text-white/80 dark:hover:bg-white/5 dark:hover:text-white",
                )}
              >
                {link.label}
              </Link>
            ))}
          </div>

          <div className="w-full border-t border-line pt-3">
            {loading ? null : !isLanding && user ? (
              <ProfileMenu user={user} />
            ) : (
              <ButtonLink
                href="/login"
                className="w-full"
                onClick={() => setMobileOpen(false)}
              >
                {copy.signIn}
              </ButtonLink>
            )}
          </div>
        </MobileNavMenu>
      </MobileNav>
    </Navbar>
  );
}
