"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  BadgeCheck,
  Flag,
  MessageSquareReply,
  Pencil,
  Star,
  Trash2,
} from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { Card, CardHeader } from "@/components/ui/card";
import { Textarea } from "@/components/ui/input";
import { getApiErrorMessage } from "@/lib/api";
import { hasOrganizerRole } from "@/lib/organizer-access";
import { cn, formatDate } from "@/lib/utils";
import {
  createEventReview,
  deleteMyEventReview,
  getEventReviews,
  getReviewEligibility,
  replyOrganizerReview,
  reportEventReview,
  updateMyEventReview,
  type ReviewEligibility,
  type ReviewItem,
  type ReviewListResponse,
} from "@/services/review.service";

const MAX_COMMENT = 1000;
const STAR_LEVELS = [5, 4, 3, 2, 1] as const;

function StarPicker({
  label,
  value,
  onChange,
  optional = false,
}: {
  label: string;
  value: number;
  onChange: (next: number) => void;
  optional?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span className="text-xs font-medium text-navy-800">
        {label}{" "}
        {optional && <span className="font-normal text-muted">(opsional)</span>}
      </span>
      <div className="flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            onClick={() => onChange(optional && value === star ? 0 : star)}
            aria-label={`${label}: ${star} bintang`}
            className="cursor-pointer rounded p-0.5 transition hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-400"
          >
            <Star
              className={cn(
                "h-5 w-5",
                star <= value
                  ? "fill-gold-400 text-gold-400"
                  : "text-line hover:text-gold-300",
              )}
            />
          </button>
        ))}
      </div>
    </div>
  );
}

export function EventReviewsSection({ eventId }: { eventId: string }) {
  const { user, isLoading: authLoading } = useAuth();
  const isOrganizer = Boolean(user && hasOrganizerRole(user));

  const [data, setData] = useState<ReviewListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [sort, setSort] = useState<"newest" | "highest" | "lowest">("newest");
  const [ratingFilter, setRatingFilter] = useState<number | undefined>(undefined);
  const [page, setPage] = useState(1);

  // Eligibility & own review form state
  const [eligibility, setEligibility] = useState<ReviewEligibility | null>(null);
  const [rating, setRating] = useState(5);
  const [venueRating, setVenueRating] = useState(0);
  const [soundRating, setSoundRating] = useState(0);
  const [orgRating, setOrgRating] = useState(0);
  const [comment, setComment] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [formMsg, setFormMsg] = useState<{ tone: "success" | "danger"; text: string } | null>(null);

  // Report modal/inline state
  const [reportingId, setReportingId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState("");
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const [reportFeedback, setReportFeedback] = useState<{ tone: "success" | "danger"; text: string } | null>(null);

  // Organizer reply inline state
  const [replyingId, setReplyingId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [replySubmitting, setReplySubmitting] = useState(false);

  const loadReviews = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const res = await getEventReviews(eventId, {
        sort,
        rating: ratingFilter,
        page,
        limit: 5,
      });
      setData(res);
    } catch (err) {
      setLoadError(getApiErrorMessage(err, "Gagal memuat ulasan event."));
    } finally {
      setLoading(false);
    }
  }, [eventId, sort, ratingFilter, page]);

  const loadEligibility = useCallback(async () => {
    if (!user) {
      setEligibility(null);
      return;
    }
    try {
      const res = await getReviewEligibility(eventId);
      setEligibility(res);
      if (res.my_review) {
        setRating(res.my_review.rating);
        setVenueRating(res.my_review.venue_rating ?? 0);
        setSoundRating(res.my_review.sound_rating ?? 0);
        setOrgRating(res.my_review.organization_rating ?? 0);
        setComment(res.my_review.comment ?? "");
      }
    } catch {
      setEligibility(null);
    }
  }, [eventId, user]);

  useEffect(() => {
    let active = true;
    void (async () => {
      await Promise.resolve();
      if (active) await loadReviews();
    })();
    return () => {
      active = false;
    };
  }, [loadReviews]);

  useEffect(() => {
    if (authLoading) return;
    let active = true;
    void (async () => {
      await Promise.resolve();
      if (active) await loadEligibility();
    })();
    return () => {
      active = false;
    };
  }, [authLoading, loadEligibility]);

  async function handleSubmitReview(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting) return;
    setFormMsg(null);

    if (rating < 1 || rating > 5) {
      setFormMsg({ tone: "danger", text: "Pilih rating 1 sampai 5 bintang." });
      return;
    }
    if (comment.trim().length > MAX_COMMENT) {
      setFormMsg({ tone: "danger", text: `Komentar maksimal ${MAX_COMMENT} karakter.` });
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        rating,
        venue_rating: venueRating > 0 ? venueRating : null,
        sound_rating: soundRating > 0 ? soundRating : null,
        organization_rating: orgRating > 0 ? orgRating : null,
        comment: comment.trim(),
      };
      if (eligibility?.my_review) {
        await updateMyEventReview(eventId, payload);
        setFormMsg({ tone: "success", text: "Ulasan kamu berhasil diperbarui." });
        setIsEditing(false);
      } else {
        await createEventReview(eventId, payload);
        setFormMsg({ tone: "success", text: "Terima kasih! Ulasan kamu sudah diterbitkan." });
      }
      await Promise.all([loadReviews(), loadEligibility()]);
    } catch (err) {
      setFormMsg({ tone: "danger", text: getApiErrorMessage(err, "Gagal menyimpan ulasan.") });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteMyReview() {
    if (deleting || !window.confirm("Hapus ulasan kamu untuk event ini?")) return;
    setDeleting(true);
    setFormMsg(null);
    try {
      await deleteMyEventReview(eventId);
      setRating(5);
      setVenueRating(0);
      setSoundRating(0);
      setOrgRating(0);
      setComment("");
      setIsEditing(false);
      setFormMsg({ tone: "success", text: "Ulasan kamu berhasil dihapus." });
      await Promise.all([loadReviews(), loadEligibility()]);
    } catch (err) {
      setFormMsg({ tone: "danger", text: getApiErrorMessage(err, "Gagal menghapus ulasan.") });
    } finally {
      setDeleting(false);
    }
  }

  async function handleSubmitReport(e: FormEvent<HTMLFormElement>, reviewId: string) {
    e.preventDefault();
    if (reportSubmitting) return;
    const trimmed = reportReason.trim();
    if (trimmed.length < 5) {
      setReportFeedback({ tone: "danger", text: "Alasan laporan minimal 5 karakter." });
      return;
    }
    setReportSubmitting(true);
    setReportFeedback(null);
    try {
      await reportEventReview(reviewId, trimmed);
      setReportFeedback({ tone: "success", text: "Laporan berhasil dikirim untuk ditinjau admin." });
      setReportingId(null);
      setReportReason("");
    } catch (err) {
      setReportFeedback({ tone: "danger", text: getApiErrorMessage(err, "Gagal mengirim laporan.") });
    } finally {
      setReportSubmitting(false);
    }
  }

  async function handleSubmitReply(e: FormEvent<HTMLFormElement>, review: ReviewItem) {
    e.preventDefault();
    if (replySubmitting) return;
    const trimmed = replyText.trim();
    if (!trimmed) return;
    setReplySubmitting(true);
    try {
      await replyOrganizerReview(eventId, review.id, trimmed);
      setReplyingId(null);
      setReplyText("");
      await loadReviews();
    } catch (err) {
      setReportFeedback({ tone: "danger", text: getApiErrorMessage(err, "Gagal menyimpan balasan organizer.") });
    } finally {
      setReplySubmitting(false);
    }
  }

  const summary = data?.summary;
  const totalReviews = summary?.total_reviews ?? 0;
  const avgRating = summary?.average_rating ?? 0;
  const items = data?.items ?? [];
  const pagination = data?.pagination;

  return (
    <Card className="p-5 sm:p-6">
      <CardHeader
        title="Ulasan & Rating Penonton"
        description="Hanya penonton yang telah melakukan check-in tiket resmi yang dapat menulis ulasan."
      />

      {loadError && (
        <Alert tone="danger" className="mt-4">
          {loadError}
        </Alert>
      )}

      {/* Rating Summary + Distribution */}
      <div className="mt-5 grid gap-6 rounded-xl border border-line bg-canvas p-4 sm:grid-cols-[180px_1fr] sm:p-5">
        <div className="flex flex-col items-center justify-center text-center sm:border-r sm:border-line sm:pr-5">
          <div className="text-4xl font-black tracking-tight text-navy-900">
            {totalReviews > 0 ? avgRating.toFixed(1) : "—"}
          </div>
          <div className="mt-1.5 flex gap-0.5 text-gold-500">
            {[1, 2, 3, 4, 5].map((s) => (
              <Star
                key={s}
                className={cn(
                  "h-4 w-4",
                  totalReviews > 0 && s <= Math.round(avgRating)
                    ? "fill-gold-400 text-gold-400"
                    : "text-line",
                )}
              />
            ))}
          </div>
          <div className="mt-1.5 text-xs text-muted">
            {totalReviews > 0 ? `${totalReviews} ulasan terverifikasi` : "Belum ada ulasan"}
          </div>
        </div>

        <div className="space-y-2">
          {STAR_LEVELS.map((star) => {
            const count = summary?.distribution?.[String(star)] ?? 0;
            const pct = totalReviews > 0 ? Math.round((count / totalReviews) * 100) : 0;
            const active = ratingFilter === star;
            return (
              <button
                key={star}
                type="button"
                onClick={() => {
                  setRatingFilter((prev) => (prev === star ? undefined : star));
                  setPage(1);
                }}
                className={cn(
                  "flex w-full cursor-pointer items-center gap-3 rounded-lg px-2 py-1 text-xs transition",
                  active ? "bg-gold-100/80 font-semibold text-navy-900" : "hover:bg-white",
                )}
              >
                <span className="flex w-10 shrink-0 items-center gap-1 text-navy-900">
                  {star} <Star className="h-3 w-3 fill-gold-400 text-gold-400" />
                </span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-line/70">
                  <div
                    className="h-full rounded-full bg-gold-500 transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span className="w-8 shrink-0 text-right text-muted">{count}</span>
              </button>
            );
          })}

          {/* Sub-rating averages (if available) */}
          {(summary?.sub_ratings?.venue_avg ||
            summary?.sub_ratings?.sound_avg ||
            summary?.sub_ratings?.organization_avg) && (
            <div className="flex flex-wrap gap-3 border-t border-line pt-3 text-xs text-navy-800">
              {summary.sub_ratings.venue_avg != null && (
                <span>
                  Venue: <strong>{summary.sub_ratings.venue_avg.toFixed(1)}/5</strong>
                </span>
              )}
              {summary.sub_ratings.sound_avg != null && (
                <span>
                  Suara/Audio: <strong>{summary.sub_ratings.sound_avg.toFixed(1)}/5</strong>
                </span>
              )}
              {summary.sub_ratings.organization_avg != null && (
                <span>
                  Organisasi: <strong>{summary.sub_ratings.organization_avg.toFixed(1)}/5</strong>
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Write / Edit Review Box (handles all 5 conditions cleanly) */}
      <div className="mt-5 rounded-xl border border-line bg-white p-4 sm:p-5">
        <h3 className="text-sm font-bold text-navy-900">Tulis ulasan kamu</h3>

        {formMsg && (
          <Alert tone={formMsg.tone} className="mt-3">
            {formMsg.text}
          </Alert>
        )}

        {!authLoading && !user ? (
          <div className="mt-2 flex flex-wrap items-center justify-between gap-3 text-sm text-muted">
            <span>Masuk ke akunmu untuk menulis ulasan setelah menghadiri event ini.</span>
            <ButtonLink
              href={`/login?next=${encodeURIComponent(`/events/${eventId}`)}`}
              variant="outline"
              size="sm"
            >
              Masuk untuk mengulas
            </ButtonLink>
          </div>
        ) : eligibility?.reason === "event_not_ended" ? (
          <p className="mt-2 text-xs text-muted">
            Ulasan akan dibuka setelah jadwal acara selesai.
          </p>
        ) : eligibility?.reason === "review_window_closed" ? (
          <p className="mt-2 text-xs text-muted">
            Batas waktu penulisan ulasan (30 hari setelah acara selesai) telah berakhir.
          </p>
        ) : eligibility?.reason === "no_used_ticket" ? (
          <p className="mt-2 text-xs text-muted">
            Hanya pemegang tiket resmi berstatus <strong>sudah check-in</strong> yang dapat
            menulis ulasan (tiket yang dibatalkan/refund tidak termasuk).
          </p>
        ) : eligibility?.my_review && !isEditing ? (
          <div className="mt-3 rounded-lg border border-gold-300/60 bg-gold-100/30 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-navy-900">Ulasan kamu</span>
                <span className="inline-flex items-center gap-0.5 text-xs font-bold text-gold-600">
                  <Star className="h-3.5 w-3.5 fill-gold-400 text-gold-400" />
                  {eligibility.my_review.rating}/5
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsEditing(true)}
                >
                  <Pencil className="h-3.5 w-3.5" /> Edit
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleDeleteMyReview}
                  disabled={deleting}
                  className="text-danger hover:text-danger"
                >
                  <Trash2 className="h-3.5 w-3.5" /> {deleting ? "Menghapus…" : "Hapus"}
                </Button>
              </div>
            </div>
            {eligibility.my_review.comment && (
              <p className="mt-2 whitespace-pre-line break-words text-sm text-navy-800">
                {eligibility.my_review.comment}
              </p>
            )}
          </div>
        ) : eligibility?.can_review || (eligibility?.my_review && isEditing) ? (
          <form onSubmit={handleSubmitReview} className="mt-3 space-y-3">
            <div className="space-y-2 rounded-lg border border-line bg-canvas p-3">
              <StarPicker label="Rating keseluruhan" value={rating} onChange={setRating} />
              <div className="border-t border-line/70 pt-2 space-y-1.5">
                <StarPicker label="Venue & lokasi" value={venueRating} onChange={setVenueRating} optional />
                <StarPicker label="Kualitas suara / audio" value={soundRating} onChange={setSoundRating} optional />
                <StarPicker label="Organisasi & alur gate" value={orgRating} onChange={setOrgRating} optional />
              </div>
            </div>

            <div>
              <Textarea
                rows={3}
                maxLength={MAX_COMMENT}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Ceritakan pengalamanmu menonton konser ini (suasana, sound system, kenyamanan venue)..."
              />
              <div className="mt-1 text-right text-[11px] text-muted">
                {comment.length} / {MAX_COMMENT} karakter
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2">
              {isEditing && (
                <Button type="button" variant="outline" size="sm" onClick={() => setIsEditing(false)}>
                  Batal
                </Button>
              )}
              <Button type="submit" size="sm" disabled={submitting}>
                {submitting
                  ? "Menyimpan…"
                  : eligibility?.my_review
                    ? "Simpan perubahan"
                    : "Kirim ulasan"}
              </Button>
            </div>
          </form>
        ) : null}
      </div>

      {/* Filter & Sort Controls */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setRatingFilter(undefined);
              setPage(1);
            }}
            className={cn(
              "cursor-pointer rounded-full px-3 py-1 text-xs font-medium transition",
              ratingFilter === undefined
                ? "bg-navy-900 text-white"
                : "border border-line bg-white text-navy-800 hover:bg-canvas",
            )}
          >
            Semua
          </button>
          {STAR_LEVELS.map((star) => (
            <button
              key={star}
              type="button"
              onClick={() => {
                setRatingFilter(star);
                setPage(1);
              }}
              className={cn(
                "cursor-pointer rounded-full px-3 py-1 text-xs font-medium transition",
                ratingFilter === star
                  ? "bg-navy-900 text-white"
                  : "border border-line bg-white text-navy-800 hover:bg-canvas",
              )}
            >
              {star} ★
            </button>
          ))}
        </div>

        <select
          aria-label="Urutkan ulasan"
          value={sort}
          onChange={(e) => {
            setSort(e.target.value as "newest" | "highest" | "lowest");
            setPage(1);
          }}
          className="rounded-control border border-line bg-white px-3 py-1.5 text-xs font-medium text-navy-900"
        >
          <option value="newest">Terbaru</option>
          <option value="highest">Rating tertinggi</option>
          <option value="lowest">Rating terendah</option>
        </select>
      </div>

      {reportFeedback && (
        <Alert tone={reportFeedback.tone} className="mt-4">
          {reportFeedback.text}
        </Alert>
      )}

      {/* Review List */}
      <div className="mt-4 space-y-4">
        {loading ? (
          <p className="py-6 text-center text-sm text-muted">Memuat ulasan…</p>
        ) : items.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted">
            {ratingFilter
              ? `Belum ada ulasan dengan rating ${ratingFilter} bintang.`
              : "Belum ada ulasan untuk event ini."}
          </p>
        ) : (
          items.map((review) => (
            <article
              key={review.id}
              className="rounded-xl border border-line bg-white p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-navy-900">
                      {review.author_name}
                    </span>
                    {review.verified_attendee && (
                      <Badge tone="green" className="gap-1 text-[11px]">
                        <BadgeCheck className="h-3 w-3" aria-hidden="true" />
                        Penonton terverifikasi
                      </Badge>
                    )}
                  </div>
                  <div className="mt-1 flex items-center gap-2 text-xs text-muted">
                    <span className="flex gap-0.5 text-gold-500">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star
                          key={s}
                          className={cn(
                            "h-3.5 w-3.5",
                            s <= review.rating
                              ? "fill-gold-400 text-gold-400"
                              : "text-line",
                          )}
                        />
                      ))}
                    </span>
                    <span>· {formatDate(review.created_at, { dateStyle: "medium" })}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {isOrganizer && (
                    <button
                      type="button"
                      onClick={() => {
                        setReplyingId(replyingId === review.id ? null : review.id);
                        setReplyText(review.organizer_reply ?? "");
                      }}
                      className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-navy-700 hover:text-gold-600"
                    >
                      <MessageSquareReply className="h-3.5 w-3.5" />
                      {review.organizer_reply ? "Ubah balasan" : "Balas"}
                    </button>
                  )}
                  {user && (
                    <button
                      type="button"
                      onClick={() => {
                        setReportingId(reportingId === review.id ? null : review.id);
                        setReportReason("");
                      }}
                      className="inline-flex cursor-pointer items-center gap-1 text-xs text-muted hover:text-danger"
                    >
                      <Flag className="h-3.5 w-3.5" /> Laporkan
                    </button>
                  )}
                </div>
              </div>

              {(review.venue_rating || review.sound_rating || review.organization_rating) && (
                <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-muted">
                  {review.venue_rating && <span>Venue {review.venue_rating}/5</span>}
                  {review.sound_rating && <span>Suara {review.sound_rating}/5</span>}
                  {review.organization_rating && <span>Organisasi {review.organization_rating}/5</span>}
                </div>
              )}

              {review.comment && (
                <p className="mt-2.5 whitespace-pre-line break-words text-sm leading-relaxed text-navy-800">
                  {review.comment}
                </p>
              )}

              {/* Organizer Reply */}
              {review.organizer_reply && (
                <div className="mt-3 rounded-lg border-l-2 border-gold-400 bg-canvas p-3 text-xs">
                  <div className="font-semibold text-navy-900">Balasan Organizer</div>
                  <p className="mt-1 whitespace-pre-line break-words text-navy-800">
                    {review.organizer_reply}
                  </p>
                </div>
              )}

              {/* Inline Organizer Reply Form */}
              {replyingId === review.id && (
                <form
                  onSubmit={(e) => handleSubmitReply(e, review)}
                  className="mt-3 space-y-2 rounded-lg border border-line bg-canvas p-3"
                >
                  <Textarea
                    rows={2}
                    maxLength={MAX_COMMENT}
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Tulis balasan resmi dari organizer…"
                  />
                  <div className="flex justify-end gap-2">
                    <Button type="button" variant="outline" size="sm" onClick={() => setReplyingId(null)}>
                      Batal
                    </Button>
                    <Button type="submit" size="sm" disabled={replySubmitting}>
                      {replySubmitting ? "Mengirim…" : "Kirim balasan"}
                    </Button>
                  </div>
                </form>
              )}

              {/* Inline Report Form */}
              {reportingId === review.id && (
                <form
                  onSubmit={(e) => handleSubmitReport(e, review.id)}
                  className="mt-3 space-y-2 rounded-lg border border-danger/30 bg-danger-soft/20 p-3"
                >
                  <Textarea
                    rows={2}
                    maxLength={500}
                    value={reportReason}
                    onChange={(e) => setReportReason(e.target.value)}
                    placeholder="Jelaskan alasan pelaporan ulasan ini (minimal 5 karakter)…"
                  />
                  <div className="flex justify-end gap-2">
                    <Button type="button" variant="outline" size="sm" onClick={() => setReportingId(null)}>
                      Batal
                    </Button>
                    <Button type="submit" size="sm" disabled={reportSubmitting}>
                      {reportSubmitting ? "Mengirim…" : "Kirim laporan"}
                    </Button>
                  </div>
                </form>
              )}
            </article>
          ))
        )}
      </div>

      {/* Pagination */}
      {pagination && pagination.total_pages > 1 && (
        <div className="mt-5 flex items-center justify-between border-t border-line pt-4 text-xs">
          <span className="text-muted">
            Halaman {pagination.page} dari {pagination.total_pages}
          </span>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Sebelumnya
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page >= pagination.total_pages}
              onClick={() => setPage((p) => p + 1)}
            >
              Berikutnya
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}
