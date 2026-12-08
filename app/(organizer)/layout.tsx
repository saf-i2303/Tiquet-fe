"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { useAuth } from "@/components/providers/auth-provider";
import { OrganizerProfileContext } from "@/components/providers/organizer-profile-context";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { organizerNav } from "@/config/navigation";
import { routes } from "@/config/routes";
import { getApiErrorMessage } from "@/lib/api";
import { hasOrganizerRole, organizerEntryRoute } from "@/lib/organizer-access";
import { checkOrganizerProfile, type OrganizerProfileRecord } from "@/services/organizerServices";
import type { SessionUser } from "@/types/user";

export default function OrganizerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const allowed = user && hasOrganizerRole(user);

  useEffect(() => {
    if (isLoading) return;
    if (!user) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
      return;
    }
    if (!allowed) {
      router.replace(user.role === "super_admin" ? "/admin" : "/events");
    }
  }, [allowed, isLoading, pathname, router, user]);

  if (isLoading || !user || !allowed) return null;

  return (
    <OrganizerAccess key={`${user.id}:${pathname}`} user={user} pathname={pathname}>
      {children}
    </OrganizerAccess>
  );
}

type ProfileCheck = { profile: OrganizerProfileRecord | null } | { error: string };

function OrganizerAccess({
  user,
  pathname,
  children,
}: {
  user: SessionUser;
  pathname: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const { setUser } = useAuth();
  const [check, setCheck] = useState<ProfileCheck | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    checkOrganizerProfile()
      .then((profile) => {
        if (active) setCheck({ profile });
      })
      .catch((error) => {
        if (active) {
          setCheck({ error: getApiErrorMessage(error, "Gagal memeriksa profil organizer.") });
        }
      });
    return () => {
      active = false;
    };
  }, [attempt]);

  const hasResult = check !== null && "profile" in check;
  const profile = hasResult ? check.profile : null;
  const status = profile?.verification_status;
  const organizerId = profile?.id;
  const canEditProfile = status === "draft" || status === "rejected";
  const destination =
    hasResult && status !== "verified" && !(canEditProfile && pathname === routes.organizer.profile)
      ? organizerEntryRoute(profile)
      : pathname;

  useEffect(() => {
    if (hasResult && user.organizerId !== organizerId) {
      setUser({ ...user, organizerId });
    }
  }, [hasResult, organizerId, setUser, user]);

  useEffect(() => {
    if (destination !== pathname) router.replace(destination);
  }, [destination, pathname, router]);

  const nav = status === "verified"
    ? organizerNav
    : organizerNav.filter(({ href }) => profile && href === routes.organizer.verification);

  return (
    <DashboardShell user={user} nav={nav} roleLabel="Event Organizer">
      {check && "error" in check ? (
        <>
          <Alert tone="danger">{check.error}</Alert>
          <Button
            type="button"
            className="mt-3"
            onClick={() => {
              setCheck(null);
              setAttempt((current) => current + 1);
            }}
          >
            Coba lagi
          </Button>
        </>
      ) : hasResult && destination === pathname && user.organizerId === organizerId ? (
        <OrganizerProfileContext.Provider value={{ profile, setProfile: (next) => setCheck({ profile: next }) }}>
          {children}
        </OrganizerProfileContext.Provider>
      ) : (
        <Alert tone="info">Memeriksa profil organizer…</Alert>
      )}
    </DashboardShell>
  );
}
