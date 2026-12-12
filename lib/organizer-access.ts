import { routes } from "@/config/routes";
import { ApiError } from "@/lib/api";
import { hasRole } from "@/lib/roles";
import { checkOrganizerProfile, type OrganizerProfileRecord } from "@/services/organizerServices";
import type { SessionUser } from "@/types/user";

export function hasOrganizerRole(user: SessionUser): boolean {
  return hasRole(user, "organizer");
}

export function organizerEntryRoute(profile: OrganizerProfileRecord | null): string {
  if (!profile) return routes.organizer.profile;
  return profile.verification_status === "verified"
    ? routes.organizer.dashboard
    : routes.organizer.verification;
}

export async function organizerSignInRoute(): Promise<string> {
  try {
    return organizerEntryRoute(await checkOrganizerProfile());
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) throw error;
    // Layout verifikasi mengulang pengecekan dan menyediakan tombol coba lagi.
    return routes.organizer.verification;
  }
}
