"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { useAuth } from "@/components/providers/auth-provider";
import { gateNavGroups } from "@/config/navigation";
import { hasRole, roleHomePath } from "@/lib/roles";

export default function GateLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  // TODO: Jika backend belum mengirim role gate_staff, guard sementara bisa
  // hanya mengecek login (user ada) dan izinkan akses halaman gate.
  const allowed = hasRole(user, "gate_staff");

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
    <DashboardShell user={user} groups={gateNavGroups} roleLabel="Gate Staff">
      {children}
    </DashboardShell>
  );
}
