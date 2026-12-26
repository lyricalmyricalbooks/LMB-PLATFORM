import { regionProps } from "./storefrontRegions";
import { useEffect, useState } from "react";
import { Star, Loader2, CheckCircle2, ThumbsUp, MessageSquare } from "lucide-react";
import { reviewsApi, type Review } from "../../lib/reviews";
import { useSiteData } from "./useSiteData";
import { getCopy } from "./storeCopy";
import { filterAndSortReviews, ratingHistogram, sortQuestions, type ProductQuestion, type ReviewSort } from "./reviewInsights";
import { PhotoReviewForm, PhotoReviewOpen, ReviewPhotosBand, ReviewPhotoThumbs, goToReviewForm } from "./ReviewPhotos.tsx";
import { REVIEW_PHOTOS_CSS } from "./reviewPhotosStyle";
import { PRODUCT_QUESTIONS_READY, listApprovedQuestions, submitProductQuestion } from "../../lib/productQa";

function Stars({ value, onChange, size = 16, design }: { value: number; onChange?: (v: number) => void; size?: number; design?: any }) {
  const interactive = !!onChange;
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map(n => (
        <button
          key={n}
          type="button"
          disabled={!interactive}
          onClick={() => onChange?.(n)}
          aria-label={getCopy(design, n > 1 ? "reviewsStarMany" : "reviewsStarOne", { n })}
          className={interactive ? "cursor-pointer" : "cursor-default"}
        >
          <Star
            size={size}
            className={n <= value ? "text-amber-400" : "text-white/15"}
            fill={n <= value ? "currentColor" : "none"}
          />
        </button>
      ))}
    </div>
  );
}

/** The open look of the shop's own pages (Studio, softPagesStyle.ts) reads at the page's size, with no small print. */
const smallText = (design: any) => (size: string) => (design?.utilityPagesDesign === "open" ? "" : size);

/** Pinned ("featured") reviews first, otherwise newest first as loaded. */
export function featuredFirst<T extends { featured?: boolean }>(list: T[]): T[] {
  return [...list].sort((a, b) => Number(b.featured === true) - Number(a.featured === true));
}

export function ReviewsSummary({ count, average }: { count: number; average: number }) {
  const { settings } = useSiteData();
  const c = (k: string, v?: Record<string, string | number>) => getCopy(settings?.design, k, v);
  const small = smallText(settings?.design);
  if (!count) {
    return (
      <p className={`${small("text-[9px]")} font-black tracking-widest text-white/60 uppercase`}>{c("reviewsNone")}</p>
    );
  }
  return (
    <div className="flex items-center gap-3">
      <Stars value={Math.round(average)} size={14} design={settings?.design} />
      <span className={`${small("text-[10px]")} font-black tracking-widest text-white/60 uppercase`}>
        {average.toFixed(1)} · {c(count === 1 ? "reviewsCountOne" : "reviewsCountMany", { count })}
      </span>
    </div>
  );
}

export default function ReviewsSection({ bookId, title: product = "", photo, hideHeader = false }: { bookId: string; title?: string; photo?: string; hideHeader?: boolean }) {
  const { settings } = useSiteData();
  const c = (k: string, v?: Record<string, string | number>) => getCopy(settings?.design, k, v);
  const small = smallText(settings?.design);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  // Firestore's own count and average of ALL approved reviews (the list below is paged, 50 at a time).
  const [summary, setSummary] = useState<{ count: number; average: number } | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  // A failed read says so (with Try again) instead of looking like a book nobody has reviewed.
  const [loadError, setLoadError] = useState(false);
  const [moreError, setMoreError] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  const [authorName, setAuthorName] = useState("");
  const [email, setEmail] = useState("");
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [starFilter, setStarFilter] = useState<number | null>(null);
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [sortBy, setSortBy] = useState<ReviewSort>("featured");
  const [helpfulIds, setHelpfulIds] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem("fm_helpful_reviews") || "[]"); } catch { return []; }
  });
  const [questions, setQuestions] = useState<ProductQuestion[]>([]);
  const [qaName, setQaName] = useState("");
  const [qaText, setQaText] = useState("");
  const [qaBusy, setQaBusy] = useState(false);
  const [qaSent, setQaSent] = useState(false);
  const [qaError, setQaError] = useState("");

  async function load() {
    setLoading(true);
    setLoadError(false);
    setMoreError(false);
    try {
      const [list, total, qaList] = await Promise.all([
        reviewsApi.listApproved(bookId),
        reviewsApi.summary(bookId).catch(() => null),
        listApprovedQuestions(bookId).catch((): ProductQuestion[] => []),
      ]);
      setReviews(featuredFirst(list));
      setSummary(total);
      setQuestions(sortQuestions(qaList));
    } catch {
      setReviews([]);
      setSummary(null);
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }

  // Older approved reviews beyond the first page.
  async function loadMore() {
    const oldest = [...reviews].map(r => r.createdAt).sort()[0];
    if (!oldest || loadingMore) return;
    setLoadingMore(true);
    setMoreError(false);
    try {
      const more = await reviewsApi.listApprovedBefore(bookId, oldest);
      setReviews(current => featuredFirst([...current, ...more.filter(m => !current.some(r => r.id === m.id))]));
    } catch { setMoreError(true); /* the button stays; the shopper can try again */ } finally {
      setLoadingMore(false);
    }
  }

  useEffect(() => {
    if (bookId) load();
  }, [bookId]);

  const aggregate = summary && summary.count >= reviews.length && summary.count > 0
    ? summary
    : reviews.length
      ? { count: reviews.length, average: reviews.reduce((a, r) => a + r.rating, 0) / reviews.length }
      : { count: 0, average: 0 };
  const hasMore = !!summary && summary.count > reviews.length;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!authorName.trim() || !body.trim()) {
      setError(c("reviewsErrRequired"));
      return;
    }
    setSubmitting(true);
    try {
      await reviewsApi.create({
        bookId,
        authorName: authorName.trim(),
        email: email.trim(),
        rating,
        title: title.trim(),
        body: body.trim(),
      });
      setSubmitted(true);
      setBody("");
      setTitle("");
      setAuthorName("");
      setEmail("");
      setRating(5);
    } catch (err: any) {
      setError(c("reviewsError"));
    } finally {
      setSubmitting(false);
    }
  };

  // Photos in reviews (off until the owner switches it on): the form that takes photos.
  const takesPhotos = (settings as any)?.reviewPhotos === true;
  const [open, setOpen] = useState<Review | null>(null);
  return (
    <div className={hideHeader ? "w-full" : "border-t border-white/[0.06] mt-16"}>
      <style>{REVIEW_PHOTOS_CSS}</style>
      {/* In a tab the row has the full width of the page instead (BookDetail.tsx). */}
      {!hideHeader && <ReviewPhotosBand reviews={reviews} title={product} photo={photo} summary={aggregate} settings={settings} onWrite={goToReviewForm} />}
      <PhotoReviewOpen review={open} title={product} design={settings?.design} onClose={() => setOpen(null)} />
      <div className={hideHeader ? "w-full" : "max-w-4xl mx-auto px-6 py-16"}>
        {!hideHeader && (
          <header {...regionProps("reviewsHeading")} className="flex items-center justify-between mb-10">
            <div>
              <p className={`${small("text-[9px]")} font-black tracking-[0.4em] uppercase text-white/60 mb-2`}>{c("reviewsHeading")}</p>
              {!loadError && <ReviewsSummary count={aggregate.count} average={aggregate.average} />}
            </div>
          </header>
        )}

        {loading ? (
          <p {...regionProps("reviewsEmpty")} className={`${small("text-[10px]")} tracking-widest text-white/60 uppercase`}>{c("reviewsLoading")}</p>
        ) : loadError ? (
          <div {...regionProps("reviewsEmpty")} role="alert" className="mb-12 flex flex-wrap items-center gap-4">
            <p className="text-white/60 text-sm">{c("reviewsLoadError")}</p>
            <button type="button" onClick={load} className={`${small("text-[10px]")} tracking-[0.3em] font-bold uppercase underline underline-offset-4`}>{c("reviewsRetry")}</button>
          </div>
        ) : reviews.length === 0 ? (
          <p {...regionProps("reviewsEmpty")} className="text-white/40 text-sm mb-12">{c("reviewsEmpty")}</p>
        ) : (
          <>
            <div className="mb-8 p-5 rounded-2xl border border-white/10 bg-white/[0.02] space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
                <div className="space-y-1.5">
                  {ratingHistogram(reviews).buckets.map((b) => (
                    <button
                      key={b.star}
                      type="button"
                      onClick={() => setStarFilter(starFilter === b.star ? null : b.star)}
                      className={`w-full flex items-center gap-3 text-left ${small("text-xs")} transition-opacity ${starFilter && starFilter !== b.star ? "opacity-40" : "opacity-100"}`}
                    >
                      <span className={`w-10 font-mono ${small("text-[11px]")}`}>{b.star}★</span>
                      <span className="flex-1 h-2 rounded-full bg-white/10 overflow-hidden">
                        <span className="block h-full rounded-full" style={{ width: `${b.percent}%`, backgroundColor: "var(--accent, #ffffff)" }} />
                      </span>
                      <span className={`w-10 text-right font-mono ${small("text-[10px]")} opacity-60`}>{b.count}</span>
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-3 md:justify-end">
                  {starFilter !== null && (
                    <button
                      type="button"
                      onClick={() => setStarFilter(null)}
                      className={`px-3 py-1.5 rounded-full border border-white/20 ${small("text-[10px]")} uppercase tracking-wider`}
                    >
                      {c("reviewsFilterAllStars")}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setVerifiedOnly(v => !v)}
                    className={`px-3 py-1.5 rounded-full border ${small("text-[10px]")} uppercase tracking-wider transition-colors ${verifiedOnly ? "border-white text-white" : "border-white/20 text-white/60"}`}
                  >
                    {c("reviewsFilterVerifiedOnly")}
                  </button>
                  <select
                    aria-label={c("reviewsSortLabel")}
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as ReviewSort)}
                    className={`bg-transparent border border-white/20 rounded-full px-3 py-1.5 ${small("text-[10px]")} uppercase tracking-wider`}
                  >
                    <option value="featured">{c("reviewsSortFeatured")}</option>
                    <option value="newest">{c("reviewsSortNewest")}</option>
                    <option value="highest">{c("reviewsSortHighest")}</option>
                    <option value="lowest">{c("reviewsSortLowest")}</option>
                    <option value="helpful">{c("reviewsSortHelpful")}</option>
                  </select>
                </div>
              </div>
            </div>
            <ul {...regionProps("reviewsList")} className="space-y-8 mb-16">
              {filterAndSortReviews(
                reviews.map((r) => ({
                  ...r,
                  helpfulCount: ((r as any).helpfulCount || 0) + (helpfulIds.includes(r.id) ? 1 : 0),
                })),
                { star: starFilter, verifiedOnly, sort: sortBy },
              ).map(r => (
              <li key={r.id} className="border-t border-white/[0.06] pt-8 first:border-t-0 first:pt-0">
                {r.featured === true && (
                  <p {...regionProps("reviewsFeatured")} className={`${small("text-[9px]")} tracking-widest uppercase mb-2`} style={{ color: "var(--accent)" }}>{c("reviewsFeatured")}</p>
                )}
                <div className="flex items-center justify-between mb-3">
                  <span className="flex items-center gap-3">
                    <Stars value={r.rating} size={13} design={settings?.design} />
                    {r.verified === true && (
                      <span {...regionProps("reviewsVerified")} className={`inline-flex items-center gap-1 ${small("text-[9px]")} tracking-widest uppercase text-white/50`}>
                        <CheckCircle2 size={11} aria-hidden /> {c("reviewsVerified")}
                      </span>
                    )}
                  </span>
                  <span {...regionProps("reviewsDate")} className={`${small("text-[9px]")} tracking-widest text-white/60 uppercase`}>
                    {new Date(r.createdAt).toLocaleDateString()}
                  </span>
                </div>
                {r.title && <h4 {...regionProps("reviewsTitle")} className="text-sm font-bold text-white mb-2">{r.title}</h4>}
                <p {...regionProps("reviewsBody")} className="text-white/70 text-sm leading-relaxed mb-3">{r.body}</p>
                <ReviewPhotoThumbs review={r} design={settings?.design} onOpen={setOpen} />
                <div className="flex items-center justify-between gap-4">
                  <p {...regionProps("reviewsAuthor")} className={`${small("text-[10px]")} tracking-widest text-white/40 uppercase`}>{c("reviewsAuthor", { author: r.authorName })}</p>
                  <button
                    type="button"
                    onClick={() => {
                      const next = helpfulIds.includes(r.id)
                        ? helpfulIds.filter((id) => id !== r.id)
                        : [...helpfulIds, r.id];
                      setHelpfulIds(next);
                      try { localStorage.setItem("fm_helpful_reviews", JSON.stringify(next)); } catch { /* ignore */ }
                    }}
                    className={`inline-flex items-center gap-1.5 ${small("text-[10px]")} tracking-wider uppercase px-2.5 py-1 rounded-full border ${helpfulIds.includes(r.id) ? "border-white/40 text-white" : "border-white/15 text-white/50"}`}
                  >
                    <ThumbsUp size={11} aria-hidden="true" />
                    <span>{c("reviewsHelpfulButton")}{r.helpfulCount ? ` (${r.helpfulCount})` : ""}</span>
                  </button>
                </div>
                {r.reply?.body && (
                  <div {...regionProps("reviewsReply")} className="mt-4 border-l-2 border-white/20 pl-3">
                    <p className={`${small("text-[10px]")} tracking-widest text-white/50 uppercase mb-1`}>{c("reviewsReply")}</p>
                    <p className="text-white/70 text-sm leading-relaxed">{r.reply.body}</p>
                  </div>
                )}
              </li>
              ))}
            </ul>
          </>
        )}
        {hasMore && (
          <div {...regionProps("reviewsMore")} className="mb-12">
            <button type="button" onClick={loadMore} disabled={loadingMore}
              className={`px-6 py-3 rounded-full border border-white/20 ${small("text-[10px]")} tracking-[0.3em] font-bold uppercase disabled:opacity-50`}>
              {c("reviewsMore")}
            </button>
            {moreError && <p role="alert" className="mt-3 text-sm" style={{ color: "var(--danger)" }}>{c("reviewsMoreError")}</p>}
          </div>
        )}

        {takesPhotos ? <PhotoReviewForm bookId={bookId} title={product} photo={photo} design={settings?.design} /> : <div {...regionProps("reviewsForm")} id="write-a-review" tabIndex={-1} className="border border-white/10 rounded-3xl p-8 bg-white/[0.02]">
          {submitted ? (
            <div className="flex items-center gap-3 text-sm" style={{ color: "var(--success)" }}>
              <CheckCircle2 size={18} />
              <span>{c("reviewsThanks")}</span>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-5">
              <h3 className="text-lg font-bold tracking-tight">{c("reviewsWrite")}</h3>
              <div className="flex items-center gap-3">
                <span className={`${small("text-[10px]")} tracking-widest uppercase text-white/40`}>{c("reviewsRating")}</span>
                <Stars value={rating} onChange={setRating} design={settings?.design} />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <input
                  required
                  value={authorName}
                  onChange={e => setAuthorName(e.target.value)}
                  maxLength={80}
                  placeholder={c("reviewsName")}
                  className="bg-white/[0.04] border border-white/10 rounded-xl px-4 py-3 text-sm text-white placeholder:text-[var(--muted)] outline-none focus:border-white/30"
                />
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  maxLength={254}
                  placeholder={c("reviewsEmail")}
                  className="bg-white/[0.04] border border-white/10 rounded-xl px-4 py-3 text-sm text-white placeholder:text-[var(--muted)] outline-none focus:border-white/30"
                />
              </div>
              <input
                value={title}
                onChange={e => setTitle(e.target.value)}
                maxLength={200}
                placeholder={c("reviewsHeadline")}
                className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-4 py-3 text-sm text-white placeholder:text-[var(--muted)] outline-none focus:border-white/30"
              />
              <textarea
                required
                value={body}
                onChange={e => setBody(e.target.value)}
                maxLength={4000}
                placeholder={c("reviewsBody")}
                rows={4}
                className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-4 py-3 text-sm text-white placeholder:text-[var(--muted)] outline-none focus:border-white/30 resize-none"
              />
              {error && <p className={`${small("text-[11px]")} text-rose-400`}>{error}</p>}
              <button
                type="submit"
                disabled={submitting}
                className={`fm-active px-8 py-3 rounded-full ${small("text-[10px]")} tracking-[0.3em] font-bold uppercase hover:bg-white/90 transition-colors disabled:opacity-50 flex items-center gap-2`}
              >
                {submitting ? <Loader2 size={12} className="animate-spin" /> : null}
                {c("reviewsSubmit")}
              </button>
              <p {...regionProps("reviewsGuidance")} className={`${small("text-[9px]")} tracking-widest text-white/60 uppercase`}>
                {c("reviewsModerated")}
              </p>
            </form>
          )}
        </div>}

        {PRODUCT_QUESTIONS_READY && <div className="fm-qa mt-14 border-t border-white/10 pt-10 space-y-6">
          <div className="flex items-center gap-2">
            <MessageSquare size={16} aria-hidden="true" />
            <h3 className="text-sm font-bold tracking-widest uppercase">{c("qaHeading")}</h3>
          </div>
          {questions.length === 0 ? (
            <p className="text-sm text-white/50">{c("qaEmpty")}</p>
          ) : (
            <ul className="space-y-5">
              {questions.map((q) => (
                <li key={q.id} className="border border-white/10 rounded-2xl p-4 space-y-2">
                  <p className="text-sm font-semibold text-white">{q.question}</p>
                  <p className={`${small("text-[10px]")} tracking-widest uppercase text-white/40`}>{q.authorName}</p>
                  {q.answer && (
                    <div className="border-l-2 border-white/20 pl-3 pt-1">
                      <p className={`${small("text-[10px]")} tracking-widest uppercase text-white/50`}>{c("qaStoreReply")}</p>
                      <p className="text-sm text-white/80">{q.answer}</p>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
          {qaSent ? (
            <p className="text-sm" style={{ color: "var(--success)" }}>{c("qaThanks")}</p>
          ) : (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setQaBusy(true);
                setQaError("");
                try {
                  await submitProductQuestion({ bookId, authorName: qaName, question: qaText });
                  setQaSent(true);
                  setQaName("");
                  setQaText("");
                } catch (err: any) {
                  setQaError(err?.message === "qa_required" ? c("qaErrRequired") : c("qaError"));
                } finally {
                  setQaBusy(false);
                }
              }}
              className="space-y-3 border border-white/10 rounded-2xl p-5 bg-white/[0.02]"
            >
              <p className={`${small("text-xs")} font-bold uppercase tracking-wider`}>{c("qaAskHeading")}</p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <input
                  required
                  value={qaName}
                  onChange={(e) => setQaName(e.target.value)}
                  maxLength={80}
                  placeholder={c("reviewsName")}
                  className="bg-white/[0.04] border border-white/10 rounded-xl px-3 py-2 text-sm text-white placeholder:text-[var(--muted)] outline-none"
                />
                <input
                  required
                  value={qaText}
                  onChange={(e) => setQaText(e.target.value)}
                  maxLength={600}
                  placeholder={c("qaQuestionPlaceholder")}
                  className="md:col-span-2 bg-white/[0.04] border border-white/10 rounded-xl px-3 py-2 text-sm text-white placeholder:text-[var(--muted)] outline-none"
                />
              </div>
              {qaError && <p className={`${small("text-xs")} text-rose-400`}>{qaError}</p>}
              <button
                type="submit"
                disabled={qaBusy}
                className={`px-5 py-2 rounded-full border border-white/20 ${small("text-[10px]")} tracking-[0.25em] font-bold uppercase disabled:opacity-50`}
              >
                {c("qaSubmit")}
              </button>
            </form>
          )}
        </div>}
      </div>
    </div>
  );
}
