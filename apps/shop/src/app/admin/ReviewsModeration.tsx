import { useEffect, useMemo, useState } from "react";
import { Check, Mail, MessageSquare, Palette, Pin, PinOff, Star, Trash2, X } from "lucide-react";
import { openInDesigner } from "./studioBridge";
import { adminApi } from "./api";
import { getOrdersCached } from "./ordersCache";
import { bestLoved, filterReviews, isVerifiedPurchase, moderationOutcome, monthOfPurchase, purchaseIndex, reviewStats } from "./reviewInsights";
import { resolveProductRoutes } from "../features/site/productRoutes";
import { db } from "../../lib/firebase";
import { reviewsApi, type PhotoDecision, type Review } from "../lib/reviews";
import { PENDING_PAGE, reviewQueueData, type QueueDoc } from "./reviewQueue";
import { reviewReplies } from "./reviewReplies";
import "./riso/popup.css";
import { useShopWords } from "./shopWords";
import { BlogComments } from "./BlogComments";
import { ReviewDesk, ReviewThumb } from "./ReviewDesk";
import { usePhotoFinder } from "./productPhotos";
import { Board, BoardTile, FilterTabs, ListCard, Meter, Photo, TileList, TileRow } from "./riso/board";
import "./lists.css";
import {
  ActionMenu, Checkbox, ConfirmButton, ConfirmDialog, Dialog, EmptyState, ErrorState, LoadingState, PageActions, PrimaryButton,
  SearchField, SecondaryButton, StatusBadge, TextArea, ToastProvider, Toggle, useRisoToast, type BadgeTone,
} from "./riso/components";
import { productSegment } from "../lib/productHref";
import { shopMoment, shopShortDay } from "./shopMoments";

type Filter = "pending" | "approved" | "rejected" | "all";
const TONE: Record<Review["status"], BadgeTone> = { approved: "success", rejected: "danger", pending: "warning" };
const STATUS_WORD: Record<Review["status"], string> = { approved: "Published", rejected: "Hidden", pending: "Waiting" };

function Stars({ rating, size = 15 }: { rating: number; size?: number }) {
  return (
    <span role="img" aria-label={`${Number(rating.toFixed(1))} out of 5 stars`} className="rv-stars">
      {[1, 2, 3, 4, 5].map((n) => {
        // An average fills its last star only part of the way: 4.7 never looks like a perfect 5.
        const part = Math.max(0, Math.min(1, rating - (n - 1)));
        const full = <Star size={size} aria-hidden fill="currentColor" strokeWidth={1.5} />;
        if (part === 1) return <b key={n}>{full}</b>;
        return <i key={n}><Star size={size} aria-hidden strokeWidth={1.5} />{part > 0 && <b style={{ width: `${Math.round(part * 100)}%` }}>{full}</b>}</i>;
      })}
    </span>
  );
}

type Opens = { onOpenPost?: Parameters<typeof BlogComments>[0]["onOpenPost"] };

function Queue({ onOpenPost }: Opens) {
  const w = useShopWords();
  const toast = useRisoToast();
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [filter, setFilter] = useState<Filter>("pending");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [deleting, setDeleting] = useState<Review | null>(null);
  const [q, setQ] = useState("");
  const [rating, setRating] = useState("all");
  const [titles, setTitles] = useState<Record<string, string>>({});
  const [slugs, setSlugs] = useState<Record<string, string>>({});
  const [orders, setOrders] = useState<any[]>([]);
  const [replying, setReplying] = useState<Review | null>(null);
  const [replyText, setReplyText] = useState("");
  // The browse list is capped at the newest 200; pending reviews load one page at a time (reviewQueue.ts).
  const [capped, setCapped] = useState(false);
  const [pendingTotal, setPendingTotal] = useState<number | null>(null);
  const [cursor, setCursor] = useState<QueueDoc | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  // Reviewer emails are read one review at a time, only when the owner asks to see one.
  const [emails, setEmails] = useState<Record<string, string>>({});

  async function load() {
    setLoading(true); setError(false);
    try {
      // Newest 200 for browsing, plus the newest page of pending reviews (more on request) and the true pending count.
      const page = await reviewQueueData.load(db);
      setCapped(page.recent.length >= 200);
      setPendingTotal(page.pendingTotal);
      setCursor(page.cursor);
      const byId = new Map<string, Review>();
      for (const d of [...page.recent, ...page.pending]) byId.set(d.id, { id: d.id, ...(d.data() as any) });
      setReviews([...byId.values()].sort((a: any, b: any) => String(b.createdAt || "").localeCompare(String(a.createdAt || ""))));
    } catch { setError(true); } finally { setLoading(false); }
  }

  async function morePending() {
    if (!cursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const next = await reviewQueueData.loadMore(db, cursor);
      setCursor(next.cursor);
      setReviews((current) => {
        const byId = new Map(current.map((r) => [r.id, r] as const));
        for (const d of next.docs) byId.set(d.id, { id: d.id, ...(d.data() as any) });
        return [...byId.values()].sort((a: any, b: any) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
      });
    } catch { toast("Could not load more pending reviews."); } finally { setLoadingMore(false); }
  }

  async function showEmail(r: Review) {
    try {
      const found = await reviewsApi.contactsFor([r]);
      setEmails((current) => ({ ...current, [r.id]: found[r.id] || "(no email left)" }));
    } catch { toast("Could not load the reviewer's email. Choose More › Show email again.", { tone: "err" }); }
  }
  useEffect(() => { load(); }, []);
  // Photos in reviews: off until the owner turns it on here. Unknown (null) hides the switch rather than guessing.
  const [takesPhotos, setTakesPhotos] = useState<boolean | null>(null);
  useEffect(() => { adminApi.getSettings().then((s: any) => setTakesPhotos(s?.reviewPhotos === true)).catch(() => {}); }, []);
  const switchPhotos = async (on: boolean) => {
    setTakesPhotos(on);
    try { await adminApi.setReviewPhotos(on); toast(on ? "Shoppers can add photos to their reviews" : "Reviews are words only again"); }
    catch { setTakesPhotos(!on); toast("The switch wasn't saved. Try again.", { tone: "err" }); }
  };
  // Book titles are a nicety: if they fail to load, fall back to the raw book ID.
  useEffect(() => {
    adminApi.getAllBooks().then((bs: any[]) => {
      setTitles(Object.fromEntries(bs.map((b) => [b.id, b.title || b.id])));
      // The same collision-safe public URL the storefront uses.
      setSlugs(Object.fromEntries(resolveProductRoutes(bs).map((b: any) => [b.id, b.slug])));
    }).catch(() => {});
    // Paid orders, to mark reviews by people who bought the book. Best-effort.
    getOrdersCached().then(setOrders).catch(() => {});
  }, []);
  const purchases = useMemo(() => purchaseIndex(orders), [orders]);
  // A review of a visit came from the client's own booking link, so it is always a real client.
  const verified = (r: Review) => r.verified === true || r.source === "booking" || isVerifiedPurchase({ ...r, email: emails[r.id] || r.email }, purchases);
  // The mark an approval leaves on a review. The buyer's address is kept apart from the review, so it is read here.
  const stampFor = async (deciding: Review[]) => {
    const found = await reviewsApi.contactsFor(deciding);
    return (r: Review) => {
      const known = { ...r, email: found[r.id] || r.email };
      const boughtMonth = monthOfPurchase(known, orders);
      return { verified: r.verified === true || r.source === "booking" || isVerifiedPurchase(known, purchases), ...(boughtMonth ? { boughtMonth } : {}) };
    };
  };
  const hasPhotos = (r?: Review) => !!r?.heldPhotos?.length;
  // A review with photos goes through the server, which opens or closes the photos with it.
  const setStatus = (r: Review | undefined, id: string, status: Review["status"], stamp: { verified?: boolean; boughtMonth?: string } = {}, photos?: PhotoDecision) =>
    hasPhotos(r) ? adminApi.decideReviewPhotos(id, photos || ({ approved: "show", rejected: "hide", pending: "wait" } as const)[status], stamp) : reviewsApi.setStatus(id, status, stamp);
  const bookUrl = (id: string) => `${import.meta.env.BASE_URL}${productSegment()}/${encodeURIComponent(slugs[id] || id)}`;
  const stats = useMemo(() => reviewStats(reviews), [reviews]);
  const photoOf = usePhotoFinder();
  const live = useMemo(() => reviews.filter((r) => r.status === "approved" && Number(r.rating) >= 1), [reviews]);
  // The newest five-star review with something to say, a pinned one first.
  const praise = useMemo(() => live.filter((r) => Number(r.rating) === 5 && (r.body || "").trim().length > 10).sort((a, b) => Number(!!b.featured) - Number(!!a.featured))[0], [live]);
  const loved = useMemo(() => bestLoved(live), [live]);
  const startReply = (r: Review) => { setReplying(r); setReplyText(r.reply?.body || ""); };

  const counts = useMemo(() => ({
    pending: pendingTotal ?? reviews.filter((r) => r.status === "pending").length,
    approved: reviews.filter((r) => r.status === "approved").length,
    rejected: reviews.filter((r) => r.status === "rejected").length,
    all: reviews.length,
  }), [reviews]);
  const list = useMemo(() => filterReviews(reviews, { status: filter, rating, q, titles }), [reviews, filter, rating, q, titles]);
  const allSelected = list.length > 0 && list.every((r) => selected.has(r.id));

  const moderate = async (ids: string[], status: Review["status"], photos?: PhotoDecision) => {
    const previous = new Map(reviews.filter((r) => ids.includes(r.id)).map((r) => [r.id, r]));
    // Each review is its own write: some can succeed while others fail. Report both and
    // always reload, so the list never shows a state that isn't saved.
    // Approving stamps the public "Verified purchase" mark from the reviewer's paid orders.
    const byId = new Map(reviews.map((r) => [r.id, r]));
    // If the buyers' details can't load, every approval fails and stays selected for another try.
    const stamps = status === "approved" ? stampFor(ids.flatMap((id) => byId.get(id) || [])) : null;
    const results = await Promise.allSettled(ids.map(async (id) => {
      const review = byId.get(id);
      const stamp = stamps && review ? (await stamps)(review) : {};
      return setStatus(review, id, status, stamp, photos);
    }));
    const { done, failed, message } = moderationOutcome(ids, results, status);
    setSelected(new Set(failed));
    toast(message, {
      ...(failed.length ? { tone: done.length ? "warn" as const : "err" as const } : {}),
      ...(done.length ? {
        actionLabel: "Undo",
        onAction: async () => {
          await Promise.allSettled(done.map((id) => {
            const was = previous.get(id);
            return setStatus(was, id, was?.status || "pending", {}, was?.status === "approved" && !was.photos?.length ? "words" : undefined);
          }));
          load();
        },
      } : {}),
    });
    load();
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    const id = deleting.id;
    setDeleting(null);
    const gone = deleting;
    try { await (hasPhotos(gone) ? adminApi.decideReviewPhotos(id, "delete") : reviewsApi.remove(id)); toast("Review deleted"); } catch { toast("The review wasn't deleted. Try again.", { tone: "err" }); }
    load();
  };

  const saveReply = async (approve = false) => {
    if (!replying) return;
    const review = replying;
    setReplying(null);
    try {
      await reviewsApi.setReply(review.id, replyText);
    } catch { toast("Could not save the reply.", { tone: "err" }); load(); return; }
    if (approve) {
      try { await setStatus(review, review.id, "approved", (await stampFor([review]))(review)); }
      catch { toast("The reply was saved, but the review couldn't be approved. Approve it again from the list.", { tone: "err" }); load(); return; }
    }
    toast(approve ? "Reply saved and review approved" : replyText.trim() ? "Reply published" : "Reply removed");
    load();
  };

  const toggleFeatured = async (r: Review) => {
    try {
      await reviewsApi.setFeatured(r.id, !r.featured);
      toast(r.featured ? "Review unpinned" : w("Review pinned to the top of the book page"));
    } catch { toast("The pin wasn't changed. Try again.", { tone: "err" }); }
    load();
  };

  // Only reviews visible in the current search/rating view: a narrowed search must never
  // approve or reject reviews the owner can no longer see.
  const bulk = list.map((r) => r.id).filter((id) => selected.has(id));

  // Waiting reviews open one at a time beside the list while the shop takes photos, so each photo is seen in full.
  const desk = filter === "pending" && (takesPhotos === true || reviews.some((r) => r.status === "pending" && hasPhotos(r)));

  const board = stats.approvedAverage > 0 && (
        <Board label="What people say">
          <BoardTile title="What people say" tone="lilac">
            <div className="rv-score">
              <div><p className="rp-btile-big">{stats.approvedAverage.toFixed(1)}</p><Stars rating={stats.approvedAverage} size={22} /></div>
              <ul className="rv-spread" aria-label="Published reviews by star rating">
                {[5, 4, 3, 2, 1].map((n) => {
                  const count = live.filter((r) => Math.round(Number(r.rating)) === n).length;
                  return <li key={n}><span>{n} star{n === 1 ? "" : "s"}</span><Meter value={count} of={Math.max(1, live.length)} label={`${n} star${n === 1 ? "" : "s"}`} /><span>{count}</span></li>;
                })}
              </ul>
            </div>
          </BoardTile>
          {praise ? (
            <BoardTile title="A kind word">
              <p className="rv-quote">“{praise.body}”</p>
              <div className="rv-by"><Photo src={photoOf({ id: praise.bookId })} name={titles[praise.bookId] || praise.authorName} size={44} /><span><strong>{praise.authorName}</strong>{praise.source === "booking" ? praise.serviceName || "a booking" : titles[praise.bookId] || ""}</span></div>
            </BoardTile>
          ) : null}
          <BoardTile title="Best loved">
            <TileList label="Best loved">{loved.map((p) => <TileRow key={p.id} media={<Photo src={photoOf({ id: p.id })} name={titles[p.id] || ""} size={48} />} name={titles[p.id] || w("A book")} note={`${p.average.toFixed(1)} from ${p.count} review${p.count === 1 ? "" : "s"}`} />)}</TileList>
          </BoardTile>
        </Board>
      );

  return (
    <div className="rp-stack">
      <PageActions>
        <SecondaryButton size="sm" icon={<Palette size={15} aria-hidden />} onClick={() => openInDesigner({ templateId: "productPage", leftTab: "sections" })}>Design product page</SecondaryButton>
      </PageActions>
      {/* What needs an answer comes first: with photos to look at, the figures move under them. */}
      {!desk && board}

      <ListCard label="Reviews" head={<>
        <FilterTabs<Filter> label="Which reviews to show" value={filter} onChange={(f) => { setFilter(f); setSelected(new Set()); }} tabs={[
          { id: "pending", label: "Waiting", count: counts.pending },
          { id: "approved", label: "Published", count: `${counts.approved}${capped ? "+" : ""}` },
          { id: "rejected", label: "Hidden", count: `${counts.rejected}${capped ? "+" : ""}` },
          { id: "all", label: "All", count: `${counts.all}${capped ? "+" : ""}` },
        ]} />
        <SearchField label="Search reviews" placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} />
        <ActionMenu label="Filter by stars" text={rating === "all" ? "Stars" : `${rating} star${rating === "1" ? "" : "s"}`} actions={[
          { label: "All ratings", onSelect: () => setRating("all") },
          ...[5, 4, 3, 2, 1].map((n) => ({ label: `${n} star${n === 1 ? "" : "s"}`, onSelect: () => setRating(String(n)) })),
        ]} />
      </>}>
        {list.length > 1 && !desk && !loading && !error && (
          <div className="rv-pick" data-on={bulk.length > 0 || undefined}>
            <Checkbox label={bulk.length ? `${bulk.length} selected` : "Select all"} aria-label="Select all" checked={allSelected}
              onChange={(e) => setSelected(e.target.checked ? new Set(list.map((r) => r.id)) : new Set())} />
            {/* The bulk buttons appear once something is picked, instead of sitting greyed out on every visit. */}
            {bulk.length > 0 && <>
              <SecondaryButton size="sm" onClick={() => moderate(bulk, "approved")}>{`Approve ${bulk.length}`}</SecondaryButton>
              <SecondaryButton size="sm" onClick={() => moderate(bulk, "rejected")}>{`Reject ${bulk.length}`}</SecondaryButton>
            </>}
          </div>
        )}
        {loading ? <LoadingState label="Loading reviews…" />
          : desk && !error && list.length > 0 ? (
            <ReviewDesk list={list} live={live} titleOf={(r) => titles[r.bookId] || r.serviceName || ""} coverOf={(r) => photoOf({ id: r.bookId })} emails={emails}
              monthOf={(r) => monthOfPurchase({ ...r, email: emails[r.id] || r.email }, orders)} onNeedEmail={(r) => { void showEmail(r); }}
              onDecide={(r, status, photos) => { void moderate([r.id], status, photos); }} onReply={startReply} onDelete={setDeleting} />
          )
          : error ? <ErrorState description="Reviews could not be loaded." onRetry={load} />
          : list.length === 0 ? (
            (q.trim() || rating !== "all") ? (
              <EmptyState title="No reviews match" description="Nothing here matches your search or star filter."
                action={<SecondaryButton onClick={() => { setQ(""); setRating("all"); }}>Clear search and filter</SecondaryButton>} />
            ) : (
              <EmptyState title={filter === "pending" ? "All caught up" : "No reviews here"}
                description={filter === "pending" ? "New customer reviews wait here until you approve them. Nothing shows on the shop before that." : "Nothing has this status yet."} />
            )
          ) : (
            <ul className="rv-list" aria-label="Reviews">
              {list.map((r) => (
                <li key={r.id}>
                  <Checkbox label="" aria-label={`Select review by ${r.authorName}`} checked={selected.has(r.id)}
                    onChange={(e) => setSelected((s) => { const n = new Set(s); e.target.checked ? n.add(r.id) : n.delete(r.id); return n; })} />
                  <Photo src={photoOf({ id: r.bookId })} name={titles[r.bookId] || r.serviceName || r.authorName} size={96} />
                  <div>
                    <div className="rv-top">
                      <Stars rating={r.rating} />
                      <time dateTime={r.createdAt} title={shopMoment(r.createdAt)}>{shopShortDay(r.createdAt)}</time>
                      {filter === "all" && <StatusBadge glyph={false} tone={TONE[r.status as Review["status"]]}>{STATUS_WORD[r.status as Review["status"]] || r.status}</StatusBadge>}
                      {verified(r) && <StatusBadge tone="success">{r.source === "booking" ? "Real visit" : "Verified purchase"}</StatusBadge>}
                      {r.featured && <StatusBadge glyph={false} tone="info">Pinned to top</StatusBadge>}
                    </div>
                    {r.title && <h3 className="rv-title">{r.title}</h3>}
                    <p className="rv-body">{r.body}</p>
                    {hasPhotos(r) && <div className="rv-shots">{r.heldPhotos!.map((p: { path: string }) => <ReviewThumb key={p.path} photo={p} />)}{!r.photos?.length && r.status === "approved" ? <span>Words only on the website</span> : null}</div>}
                    <p className="rv-who"><strong>{r.authorName}</strong>{emails[r.id] ? `, ${emails[r.id]}` : ""} {r.source === "booking" ? <>on a visit: {r.serviceName || "a booking"}{r.staffName ? ` with ${r.staffName}` : ""}</> : <>on <a href={bookUrl(r.bookId)} target="_blank" rel="noreferrer">{titles[r.bookId] || r.bookId}</a></>}</p>
                    {r.reply?.body && <p className="rv-reply"><strong>Your reply</strong>{r.reply.body}</p>}
                  </div>
                  {/* The decision first (worded buttons), then the rarely used actions under More. */}
                  <div className="rv-acts">
                    {r.status !== "approved" && <ConfirmButton size="sm" icon={<Check size={16} aria-hidden />} aria-label={`Approve review by ${r.authorName}`} onClick={() => moderate([r.id], "approved")}>Approve</ConfirmButton>}
                    {r.status === "pending" && <SecondaryButton size="sm" icon={<X size={16} aria-hidden />} aria-label={`Reject review by ${r.authorName}`} onClick={() => moderate([r.id], "rejected")}>Reject</SecondaryButton>}
                    {r.status !== "rejected" && <SecondaryButton size="sm" icon={<MessageSquare size={16} aria-hidden />} aria-label={`${r.reply?.body ? "Edit reply to" : "Reply to"} review by ${r.authorName}`} onClick={() => startReply(r)}>{r.reply?.body ? "Edit reply" : "Reply"}</SecondaryButton>}
                    <ActionMenu label={`More actions for review by ${r.authorName}`} actions={[
                      ...(r.status === "rejected" ? [{ label: "Reply", icon: <MessageSquare size={16} aria-hidden />, onSelect: () => startReply(r) }] : []),
                      ...(r.status === "approved" ? [...(hasPhotos(r) ? [r.photos?.length
                        ? { label: "Show the words only", icon: <MessageSquare size={16} aria-hidden />, onSelect: () => { void moderate([r.id], "approved", "words"); } }
                        : { label: "Show its photos too", icon: <Check size={16} aria-hidden />, onSelect: () => { void moderate([r.id], "approved", "show"); } }] : []), { label: "Hide from the website", icon: <X size={16} aria-hidden />, onSelect: () => { void moderate([r.id], "rejected"); } }] : []),
                      ...(!emails[r.id] ? [{ label: "Show email", icon: <Mail size={16} aria-hidden />, onSelect: () => { void showEmail(r); } }] : []),
                      { label: r.featured ? w("Unpin from top of book page") : w("Pin to top of book page"), icon: r.featured ? <PinOff size={16} aria-hidden /> : <Pin size={16} aria-hidden />, onSelect: () => { void toggleFeatured(r); } },
                      { label: "Delete review…", tone: "danger" as const, icon: <Trash2 size={16} aria-hidden />, onSelect: () => setDeleting(r) },
                    ]} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        {cursor && !loading && !error && filter === "pending" && (
          <div className="rv-more">
            <SecondaryButton size="sm" disabled={loadingMore} onClick={morePending}>
              {loadingMore ? "Loading…" : `Load ${PENDING_PAGE} more waiting reviews`}
            </SecondaryButton>
          </div>
        )}
      </ListCard>

      {desk && board}

      {takesPhotos !== null && (
        <section className="rv-switch" aria-label="Photos in reviews">
          <div><h2>Photos in reviews</h2><p>{w("Shoppers can add up to three photos to a review. You see each one first.")}</p></div>
          <Toggle label={takesPhotos ? "On" : "Off"} checked={takesPhotos} onChange={(on) => { void switchPhotos(on); }} />
        </section>
      )}

      <BlogComments onOpenPost={onOpenPost} />
      <Dialog open={!!replying} onClose={() => setReplying(null)} title="Reply publicly" description={w("Shown under the review on the book page once the review is approved. Leave empty to remove your reply.")}
        footer={<>
          <SecondaryButton onClick={() => setReplying(null)}>Cancel</SecondaryButton>
          {replying && replying.status !== "approved"
            ? <><SecondaryButton onClick={() => saveReply(false)}>Save reply</SecondaryButton><PrimaryButton onClick={() => saveReply(true)}>Save &amp; approve</PrimaryButton></>
            : <PrimaryButton onClick={() => saveReply(false)}>Save reply</PrimaryButton>}
        </>}>
        {replying && (
          <div className="rv-start">
            <p><Stars rating={replying.rating} /> <strong>{replying.authorName}</strong></p>
            {replying.body && <blockquote>{replying.body}</blockquote>}
            <div className="rv-chips"><span>Start with</span>{reviewReplies(replying).map((r) => <button key={r.name} type="button" className="rp-pop-chip" onClick={() => setReplyText(r.body)}>{r.name}</button>)}</div>
          </div>
        )}
        <TextArea label="Your reply" rows={4} maxLength={1000} value={replyText} onChange={(e) => setReplyText(e.target.value)} />
      </Dialog>

      <ConfirmDialog open={!!deleting} title="Delete this review?" confirmLabel="Delete review"
        message="This permanently removes the review. Reject it instead if you may want to reverse the decision."
        onConfirm={confirmDelete} onCancel={() => setDeleting(null)} />
    </div>
  );
}

export default function ReviewsModeration({ onOpenPost }: Opens) {
  // Own provider: keeps the module usable wherever it is mounted.
  return <ToastProvider><Queue onOpenPost={onOpenPost} /></ToastProvider>;
}
