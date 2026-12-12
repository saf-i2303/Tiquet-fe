"use client";

import { createContext, useContext } from "react";
import type { OrganizerProfileRecord } from "@/services/organizerServices";

export const OrganizerProfileContext = createContext<{
  profile: OrganizerProfileRecord | null;
  setProfile: (profile: OrganizerProfileRecord | null) => void;
} | null>(null);

export function useOrganizerProfile() {
  const context = useContext(OrganizerProfileContext);
  if (!context) {
    throw new Error("useOrganizerProfile harus dipakai di dalam layout organizer.");
  }
  return context;
}
