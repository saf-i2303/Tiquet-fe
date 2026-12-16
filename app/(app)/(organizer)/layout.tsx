"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { useAuth } from "@/components/providers/auth-provider";
import { OrganizerProfileContext } from "@/components/providers/organizer-profile-context";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { organizerNavGroups } from "@/config/navigation";
import { getApiErrorMessage } from "@/lib/api";
import { hasOrganizerRole, organizerEntryRoute } from "@/lib/organizer-access";
import { roleHomePath } from "@/lib/roles";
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
  const allowed = Boolean(user && hasOrganizerRole(user));

  useEffect(() => {
    if (isLoading) return;
    if (!user) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
      return;
    }
    if (!allowed) {
      router.replace(roleHomePath(user));
    }
  }, [allowed, isLoading, pathname, router, user]);

  // Jangan render shell sebelum data user terbaca (mencegah kedip/akses guest).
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
  const organizerId = profile?.id;
  // Jika EO belum membuat profil sama sekali, arahkan ke halaman onboarding (gaya Auth).
  // Setelah punya profil (draft/pending/rejected/verified), EO bisa masuk dashboard & membuat draft event.
  const destination =
    hasResult && !profile ? organizerEntryRoute(null) : pathname;

  useEffect(() => {
    if (hasResult && user.organizerId !== organizerId) {
      setUser({ ...user, organizerId });
    }
  }, [hasResult, organizerId, setUser, user]);

  useEffect(() => {
    if (destination !== pathname) router.replace(destination);
  }, [destination, pathname, router]);

  const visibleGroups = profile ? organizerNavGroups : [];

  return (
    <DashboardShell user={user} groups={visibleGroups} roleLabel="Event Organizer">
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
        <OrganizerProfileContext.Provider
          value={{ profile, setProfile: (next) => setCheck({ profile: next }) }}
        >
          {children}
        </OrganizerProfileContext.Provider>
      ) : (
        <Alert tone="info">Memeriksa profil organizer…</Alert>
      )}
    </DashboardShell>
  );
}
