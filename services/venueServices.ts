import { api, unwrap } from "@/lib/api";
import type { ApiResponse } from "@/types/api";
import type { EventCategory } from "@/types/event";

export type VenueZoneDefault = {
  code: string;
  name: string;
  kind: "seated" | "standing";
  gate: string;
  price: number;
  quota: number;
  description?: string;
};

/** Shape venue sesuai kontrak backend /api/v1/organizer/venues. */
export type VenueRecord = {
  id: string;
  name: string;
  address: string;
  city: string;
  capacity?: number;
  layout_template?: EventCategory | null;
  latitude?: number | null;
  longitude?: number | null;
  access_info?: string | null;
  zone_defaults?: VenueZoneDefault[] | null;
};

export type VenuePayload = {
  name: string;
  address: string;
  city: string;
  capacity?: number;
  layout_template?: EventCategory | "";
  latitude?: number | null;
  longitude?: number | null;
  access_info?: string;
  zone_defaults?: VenueZoneDefault[];
};

/** POST /api/v1/organizer/venues */
export async function createVenue(payload: VenuePayload): Promise<VenueRecord> {
  return unwrap(await api.post<ApiResponse<VenueRecord>>("/organizer/venues", payload));
}

/** GET /api/v1/organizer/venues */
export async function listVenues(): Promise<VenueRecord[]> {
  return unwrap(await api.get<ApiResponse<VenueRecord[]>>("/organizer/venues"));
}

/** GET /api/v1/organizer/venues/:id */
export async function getVenue(id: string): Promise<VenueRecord> {
  return unwrap(
    await api.get<ApiResponse<VenueRecord>>(
      `/organizer/venues/${encodeURIComponent(id)}`,
    ),
  );
}

/** PUT /api/v1/organizer/venues/:id */
export async function updateVenue(
  id: string,
  payload: VenuePayload,
): Promise<VenueRecord> {
  return unwrap(
    await api.put<ApiResponse<VenueRecord>>(
      `/organizer/venues/${encodeURIComponent(id)}`,
      payload,
    ),
  );
}

/** DELETE /api/v1/organizer/venues/:id */
export async function deleteVenue(id: string): Promise<void> {
  await api.delete(`/organizer/venues/${encodeURIComponent(id)}`);
}
