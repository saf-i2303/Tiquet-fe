import { routes } from "@/config/routes";
import { ApiError } from "@/lib/api";
import { hasRole } from "@/lib/roles";
import { checkOrganizerProfile, type OrganizerProfileRecord } from "@/services/organizerServices";
import type { SessionUser } from "@/types/user";

export const ORGANIZER_ONBOARDING_ROUTE = "/organizer/onboarding";

export function hasOrganizerRole(user: SessionUser): boolean {
  return hasRole(user, "organizer");
}

/**
 * Setelah register / login:
 * - Belum punya profil bisnis -> masuk ke halaman onboarding (gaya Auth).
 * - Sudah punya profil (draft/pending/rejected/verified) -> bisa masuk dashboard
 *   untuk menyiapkan draft event & melihat checklist/banner status verifikasi.
 */
export function organizerEntryRoute(profile: OrganizerProfileRecord | null): string {
  if (!profile) return ORGANIZER_ONBOARDING_ROUTE;
  return routes.organizer.dashboard;
}

export async function organizerSignInRoute(): Promise<string> {
  try {
    return organizerEntryRoute(await checkOrganizerProfile());
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) throw error;
    return routes.organizer.dashboard;
  }
}
