import { api, unwrap, type QueryParams } from "@/lib/api";
import type { ApiResponse } from "@/types/api";

export interface ReviewItem {
  id: string;
  event_id: string;
  author_name: string;
  verified_attendee: boolean;
  rating: number;
  venue_rating?: number | null;
  sound_rating?: number | null;
  organization_rating?: number | null;
  comment: string;
  organizer_reply?: string | null;
  organizer_replied_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface RatingSummary {
  average_rating: number;
  total_reviews: number;
  distribution: Record<string, number>;
  sub_ratings: {
    venue_avg?: number | null;
    sound_avg?: number | null;
    organization_avg?: number | null;
  };
}

export interface ReviewPagination {
  page: number;
  limit: number;
  total_items: number;
  total_pages: number;
}

export interface ReviewListResponse {
  summary: RatingSummary;
  items: ReviewItem[];
  pagination: ReviewPagination;
}

export type EligibilityReason =
  | "eligible"
  | "already_reviewed"
  | "event_not_ended"
  | "review_window_closed"
  | "no_used_ticket";

export interface ReviewEligibility {
  can_review: boolean;
  reason: EligibilityReason;
  my_review?: ReviewItem | null;
}

export interface UpsertReviewInput {
  rating: number;
  venue_rating?: number | null;
  sound_rating?: number | null;
  organization_rating?: number | null;
  comment: string;
}

export async function getEventReviews(
  eventId: string,
  params: {
    sort?: "newest" | "highest" | "lowest";
    rating?: number;
    page?: number;
    limit?: number;
  } = {},
): Promise<ReviewListResponse> {
  const response = await api.get<ApiResponse<ReviewListResponse>>(
    `/events/${encodeURIComponent(eventId)}/reviews`,
    {
      sort: params.sort,
      rating: params.rating,
      page: params.page,
      limit: params.limit,
    } as QueryParams,
    { skipAuth: true },
  );
  return unwrap(response)!;
}

export async function getReviewEligibility(eventId: string): Promise<ReviewEligibility> {
  const response = await api.get<ApiResponse<ReviewEligibility>>(
    `/events/${encodeURIComponent(eventId)}/reviews/eligibility`,
  );
  return unwrap(response)!;
}

export async function createEventReview(
  eventId: string,
  input: UpsertReviewInput,
): Promise<ReviewItem> {
  const response = await api.post<ApiResponse<ReviewItem>>(
    `/events/${encodeURIComponent(eventId)}/reviews`,
    input,
  );
  return unwrap(response)!;
}

export async function updateMyEventReview(
  eventId: string,
  input: UpsertReviewInput,
): Promise<ReviewItem> {
  const response = await api.put<ApiResponse<ReviewItem>>(
    `/events/${encodeURIComponent(eventId)}/reviews/me`,
    input,
  );
  return unwrap(response)!;
}

export async function deleteMyEventReview(eventId: string): Promise<void> {
  await api.delete(`/events/${encodeURIComponent(eventId)}/reviews/me`);
}

export async function reportEventReview(reviewId: string, reason: string): Promise<void> {
  await api.post(`/reviews/${encodeURIComponent(reviewId)}/report`, { reason });
}

export async function replyOrganizerReview(
  eventId: string,
  reviewId: string,
  reply: string,
): Promise<ReviewItem> {
  const response = await api.put<ApiResponse<ReviewItem>>(
    `/organizer/events/${encodeURIComponent(eventId)}/reviews/${encodeURIComponent(reviewId)}/reply`,
    { reply },
  );
  return unwrap(response)!;
}
