"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { CustomerShell } from "@/components/layout/customer-shell";
import { useAuth } from "@/components/providers/auth-provider";
import { getAccessToken, UNAUTHORIZED_REDIRECT } from "@/lib/api";
import { PREVIEW_MODE } from "@/lib/preview";

export default function MemberLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, isLoading } = useAuth();
  const redirected = useRef(false);

  useEffect(() => {
    if (PREVIEW_MODE || isLoading || redirected.current) return;

    void (async () => {
      const token = await getAccessToken();
      if (!token || !user) {
        if (redirected.current) return;
        redirected.current = true;
        const next = encodeURIComponent(`${pathname}${window.location.search}`);
        router.replace(`${UNAUTHORIZED_REDIRECT}?next=${next}`);
      }
    })();
  }, [isLoading, pathname, router, user]);

  if (!PREVIEW_MODE && (isLoading || !user)) return null;

  return (
    <CustomerShell>
      <div className="page-container py-6 lg:py-8">{children}</div>
    </CustomerShell>
  );
}
