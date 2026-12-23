// What a card can finish on reviews and messages (functions/shopDo/reviews.js). The reviews' words are read here and
// shown to the owner beside the button; the AI that picked them has never seen them.
import { adminApi } from "../api";
import { messagesData } from "../messagesApi";
import { getOrdersCached } from "../ordersCache";
import { isVerifiedPurchase, monthOfPurchase, purchaseIndex } from "../reviewInsights";
import { reviewsApi, type Review } from "../../lib/reviews";
import type { Finisher } from "./finish";

type Picked = { id: string; was: Review["status"] };
const LOST = { stop: "That review isn't there any more." };
const shown = (r: Review): [string, string] => [`${r.authorName || "Someone"}, ${Number(r.rating) || 0} ★`, String([r.title, r.body].filter(Boolean).join(". ") || "No words").slice(0, 400)];
const hasPhotos = (r: any) => !!r?.heldPhotos?.length;
const gone = (count: number) => (count === 1 ? "it" : `all ${count}`);

async function setStatus(reviews: Review[], to: (r: Review) => Review["status"], undoing = false) {
  // An approval leaves its "Verified purchase" mark, worked out as on the Reviews page.
  const approving = !undoing && reviews.some((r) => to(r) === "approved");
  const [contacts, orders] = approving ? await Promise.all([reviewsApi.contactsFor(reviews), getOrdersCached().catch(() => [])]) : [{} as Record<string, string>, []];
  const index = purchaseIndex(orders);
  const done = await Promise.allSettled(reviews.map((r) => {
    const status = to(r), known = { ...r, email: contacts[r.id] || r.email }, month = approving ? monthOfPurchase(known, orders) : "";
    const stamp = approving ? { verified: r.verified === true || r.source === "booking" || isVerifiedPurchase(known, index), ...(month ? { boughtMonth: month } : {}) } : {};
    return hasPhotos(r) ? adminApi.decideReviewPhotos(r.id, ({ approved: "show", rejected: "hide", pending: "wait" } as const)[status], stamp) : reviewsApi.setStatus(r.id, status, stamp);
  }));
  return done.filter((d) => d.status === "rejected").length;
}

const decideReviews: Finisher = {
  busy: "Working…",
  async check({ to, reviews }: { to: string; reviews: Picked[] }) {
    const found = await reviewsApi.byIds(reviews.map((r) => r.id));
    if (!found.length) return LOST;
    if (found.length !== reviews.length || found.some((r) => (r.status || "pending") !== reviews.find((p) => p.id === r.id)?.was)) return { stop: "Someone answered one of these in the meantime. Ask me again." };
    const word = to === "delete" ? "Delete" : to === "approved" ? "Show" : "Hide";
    return { yes: `${word} ${gone(found.length)}`, rows: [...found.map(shown), ["After", to === "delete" ? "It can't be brought back" : to === "approved" ? "On your website, for everyone. You can undo it." : "Nobody sees it. You can undo it."]] };
  },
  async run({ to, reviews }) {
    const found = await reviewsApi.byIds(reviews.map((r: Picked) => r.id));
    const failed = to === "delete"
      ? (await Promise.allSettled(found.map((r) => (hasPhotos(r) ? adminApi.decideReviewPhotos(r.id, "delete") : reviewsApi.remove(r.id))))).filter((d) => d.status === "rejected").length
      : await setStatus(found, () => to);
    if (failed === found.length) throw new Error("Nothing was changed. Try again.");
    return `${to === "delete" ? "Deleted" : to === "approved" ? "On your website now" : "Hidden"}.${failed ? ` ${failed} didn't change: do those on the Reviews page.` : ""}`;
  },
  async undo({ to, reviews }) {
    if (to === "delete") throw new Error("A deleted review can't be brought back.");
    const was = new Map<string, Review["status"]>(reviews.map((r: Picked) => [r.id, r.was]));
    if (await setStatus(await reviewsApi.byIds([...was.keys()]), (r) => was.get(r.id) || "pending", true)) throw new Error("Not all of them went back. Look at the Reviews page.");
    return "Put back as it was.";
  },
  undoIf: ({ to }) => to !== "delete",
};

const replyReview: Finisher = {
  busy: "Posting…",
  async check({ id, was }) {
    const [r] = await reviewsApi.byIds([id]);
    if (!r) return LOST;
    if ((r.reply?.body || "") !== was) return { stop: "This review was answered in the meantime. Ask me again." };
    return { yes: was ? "Change the reply" : "Post the reply", rows: [shown(r), ...(was ? [["Your reply now", was] as [string, string]] : []), ["Who sees it", r.status === "approved" ? "Everyone, under the review" : "Nobody yet: the review itself isn't on your website"]] };
  },
  async run({ id, words }) { await reviewsApi.setReply(id, words); return "Your reply is posted."; },
  async undo({ id, was }) { await reviewsApi.setReply(id, was); return was ? "Your earlier reply is back." : "The reply is taken off again."; },
};

const pinReview: Finisher = {
  busy: "Working…",
  async check({ id, on }) {
    const [r] = await reviewsApi.byIds([id]);
    return r ? { yes: on ? "Keep it at the top" : "Let it go down", rows: [shown(r)] } : LOST;
  },
  async run({ id, on }) { await reviewsApi.setFeatured(id, on); return on ? "It's at the top of its page now." : "It's back in order with the others."; },
  async undo({ id, on }) { await reviewsApi.setFeatured(id, !on); return "Put back as it was."; },
};

const each = async (messages: { id: string; was: any }[], status: (m: { was: any }) => any) => {
  const failed = (await Promise.allSettled(messages.map((m) => messagesData.setStatus(m.id, status(m))))).filter((d) => d.status === "rejected").length;
  if (failed) throw new Error(`${failed} of ${messages.length} didn't change. Look at the Messages page.`);
};
const archiveMessages: Finisher = {
  busy: "Putting them away…",
  async check({ messages }) { return { yes: messages.length === 1 ? "Put it away" : `Put ${messages.length} away`, rows: [["After", "You find them under Archived. You can undo it."]] }; },
  async run({ messages }) { await each(messages, () => "archived"); return "Put away."; },
  async undo({ messages }) { await each(messages, (m) => m.was); return "Back in the list."; },
};

export const REVIEW_FINISHERS: Record<string, Finisher> = { decideReviews, replyReview, pinReview, archiveMessages };
