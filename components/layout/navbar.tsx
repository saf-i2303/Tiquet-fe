"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo } from "@/components/layout/brand-logo";
import { ProfileMenu } from "@/components/layout/profile-dropdown";
import { NotificationMenu } from "@/components/layout/notification-menu";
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
import { customerNav } from "@/config/navigation";
import { cn } from "@/lib/utils";
import type { SessionUser } from "@/types/user";

const links = customerNav;

/** Di landing page, menu menuju bagian yang benar-benar ada di halaman tersebut. */
const landingLinks = [
  { href: "/#event", label: "Event" },
  { href: "/#keunggulan", label: "Keunggulan" },
  { href: "/#cara-kerja", label: "Cara Kerja" },
  { href: "/#organizer", label: "Untuk EO" },
  { href: "/#faq", label: "FAQ" },
];

export function SiteHeader({
  user,
  loading = false,
}: {
  user: SessionUser | null;
  loading?: boolean;
}) {
  const pathname = usePathname();
  const isLanding = pathname === "/";
  const tiketSayaHref = user ? "/tickets" : "/guest/tickets";
  const navLinks = isLanding
    ? [...landingLinks, { href: tiketSayaHref, label: "Tiket Saya" }]
    : links.map((item) =>
        item.href === "/tickets" && !user
          ? { ...item, href: "/guest/tickets" }
          : item,
      );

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

        <div className="relative z-20 flex shrink-0 items-center gap-2">
          {loading ? null : !isLanding && user ? (
            <>
              <NotificationMenu />
              <ProfileMenu user={user} />
            </>
          ) : (
            <>
              <ButtonLink href="/login" variant="ghost" size="sm">
                Masuk
              </ButtonLink>
              <ButtonLink href="/register" size="sm" className="rounded-full">
                Daftar
              </ButtonLink>
            </>
          )}
        </div>
      </NavBody>

      {/* Mobile Resizable Navbar */}
      <MobileNav>
        <MobileNavHeader>
          <Logo />
          <MobileNavToggle
            isOpen={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
          />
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
                    ? "bg-navy-900/5 font-semibold text-navy-900"
                    : "text-navy-700 hover:bg-canvas hover:text-navy-900",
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
              <div className="flex w-full flex-col gap-2">
                <ButtonLink
                  href="/login"
                  variant="outline"
                  className="w-full"
                  onClick={() => setMobileOpen(false)}
                >
                  Masuk
                </ButtonLink>
                <ButtonLink
                  href="/register"
                  className="w-full"
                  onClick={() => setMobileOpen(false)}
                >
                  Daftar
                </ButtonLink>
              </div>
            )}
          </div>
        </MobileNavMenu>
      </MobileNav>
    </Navbar>
  );
}
