"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { useAuth } from "@/components/providers/auth-provider";
import { organizerNavGroups } from "@/config/navigation";
import { clearTokens, getAccessToken, UNAUTHORIZED_REDIRECT } from "@/lib/api";
import { hasRole, roleHomePath } from "@/lib/roles";

function isTokenExpired(token: string): boolean {
  try {
    const segment = token.split(".")[1];
    if (!segment) return false;
    const normalized = segment.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
    const payload = JSON.parse(atob(padded)) as { exp?: number };
    return typeof payload.exp === "number" ? payload.exp * 1000 <= Date.now() : false;
  } catch {
    return false;
  }
}

export default function OrganizerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const redirected = useRef(false);
  const allowed = hasRole(user, "organizer");

  useEffect(() => {
    if (isLoading || redirected.current) return;

    const redirectToLogin = () => {
      if (redirected.current) return;
      redirected.current = true;
      const next = encodeURIComponent(`${pathname}${window.location.search}`);
      router.replace(`${UNAUTHORIZED_REDIRECT}?next=${next}`);
    };

    void (async () => {
      const token = await getAccessToken();
      if (!token || isTokenExpired(token)) {
        clearTokens();
        redirectToLogin();
        return;
      }

      if (!user) {
        redirectToLogin();
        return;
      }

      if (!allowed) {
        redirected.current = true;
        router.replace(roleHomePath(user));
      }
    })();
  }, [allowed, isLoading, pathname, router, user]);

  if (isLoading || !user || !allowed) return null;

  return (
    <DashboardShell user={user} groups={organizerNavGroups} roleLabel="Event Organizer">
      {children}
    </DashboardShell>
  );
}
