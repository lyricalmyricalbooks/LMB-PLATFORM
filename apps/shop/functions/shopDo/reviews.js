// The helper, reviews and messages (step 3 of "the Helper does everything", 23 December 2026). It picks reviews by
// product, stars and whether they wait, never by what they say: the words are shown to the owner in their own browser
// (admin/helper/finishReviews.ts) and never reach the AI, because anyone can write one. A reply to a message is drafted
// by the part that only writes (chat.ts draftReply).
"use strict";
const { refuse, text, given, plural, yes } = require("./common");

const MAX = 20;
const DO = { show: ["Show", "approved"], hide: ["Hide", "rejected"], delete: ["Delete", "delete"] };
const WAITS = { waiting: "pending", shown: "approved", hidden: "rejected" };

/** The reviews the owner means, newest first. */
async function reviewsFor(ctx, request, usual = "") {
  const state = WAITS[text(request.state, 20).toLowerCase()] || usual;
  const product = text(request.product, 128), stars = given(request.stars) ? Number(request.stars) : null;
  if (stars !== null && !(stars >= 1 && stars <= 5)) refuse("Stars go from 1 to 5.");
  const all = (await ctx.get(ctx.db.collection("reviews").limit(1000))).docs.map((d) => ({ id: d.id, ...d.data() }))
    .filter((r) => (!state || (r.status || "pending") === state) && (!product || r.bookId === product) && (stars === null || Number(r.rating) === stars))
    .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
  if (!all.length) refuse(state === "pending" ? "No review like that is waiting." : "I can't find a review like that.");
  return all;
}
const from = (reviews) => reviews.map((r) => ({ id: r.id, was: r.status || "pending" }));
const where = async (ctx, reviews) => {
  const names = await Promise.all([...new Set(reviews.map((r) => r.bookId).filter(Boolean))].slice(0, 5).map(async (id) => text((await ctx.read(`books/${id}`)).data.title, 120)));
  return names.filter(Boolean).join(", ") || "Your shop";
};
const card = (plan) => ({ tab: "reviews", button: "Open Reviews", prefill: {}, ...plan });

async function decide(ctx, request) {
  const to = text(request.to, 20).toLowerCase();
  if (!Object.hasOwn(DO, to)) refuse("Should I show, hide or delete it?");
  const [word, status] = DO[to];
  const found = (await reviewsFor(ctx, request, to === "show" ? "pending" : to === "hide" && !given(request.state) ? "approved" : "")).filter((r) => r.status !== status);
  if (!found.length) refuse("That's how it is already.");
  const picked = given(request.all) && yes(request.all) ? found.slice(0, MAX) : found.slice(0, 1);
  return card({
    title: `${word} ${picked.length === 1 ? "a review" : plural(picked.length, "review")}`,
    finish: { run: "decideReviews", args: { to: status, reviews: from(picked) } },
    rows: [["On", await where(ctx, picked)], ...(found.length > picked.length ? [["Not in this one", `${plural(found.length - picked.length, "more", "more")} like it`]] : [])],
  });
}

async function reply(ctx, request) {
  const words = text(request.words, 1000);
  if (!words) refuse("What should the reply say?");
  const [review] = await reviewsFor(ctx, request);
  return card({
    title: "Reply to a review", finish: { run: "replyReview", args: { id: review.id, words, was: text(review.reply?.body, 1000) } },
    rows: [["On", await where(ctx, [review])], ["Your reply", words]],
  });
}

async function pin(ctx, request) {
  const on = !given(request.pinned) || yes(request.pinned);
  const [review] = (await reviewsFor(ctx, request, "approved")).filter((r) => !!r.featured !== on);
  if (!review) refuse(on ? "That review is at the top already." : "No review like that is kept at the top.");
  return card({ title: on ? "Keep a review at the top" : "Stop keeping a review at the top", finish: { run: "pinReview", args: { id: review.id, on } }, rows: [["On", await where(ctx, [review])]] });
}

async function tidy(ctx, request) {
  const which = /read|all/i.test(text(request.which, 20)) ? "read" : "answered";
  const all = (await ctx.get(ctx.db.collection("contactMessages").limit(500))).docs.map((d) => ({ id: d.id, ...d.data() }));
  const done = all.filter((m) => m.status !== "archived" && (m.status === "replied" || (Array.isArray(m.replies) && m.replies.length) || (which === "read" && m.status === "read"))).slice(0, 100);
  if (!done.length) refuse(which === "read" ? "No message you have read is left in the list." : "No answered message is left in the list.");
  const ids = done.map((m) => ({ id: m.id, was: m.status })).sort((a, b) => a.id.localeCompare(b.id));
  return { tab: "messages", button: "Open Messages", prefill: {}, title: `Put away ${plural(ids.length, "message")}`, finish: { run: "archiveMessages", args: { messages: ids } }, rows: [["Which", which === "read" ? "The ones you have read or answered" : "The ones you have answered"]] };
}

/** To read, not to act on: the owner's page shows them, the AI never does. */
async function show(ctx, request) {
  const found = given(request.days) ? (await reviewsFor(ctx, request)).filter((r) => ctx.now - Date.parse(r.createdAt || "") <= Number(request.days) * 86400000) : await reviewsFor(ctx, request);
  if (!found.length) refuse("No review came in then.");
  const stars = found.map((r) => Number(r.rating)).filter((n) => n >= 1 && n <= 5);
  return card({
    title: "What your customers say", finish: { run: "showReviews", args: { reviews: found.slice(0, 8).map((r) => r.id) } },
    rows: [["Reviews", String(found.length)], ...(stars.length ? [["Stars", `${Math.round((stars.reduce((a, b) => a + b, 0) / stars.length) * 10) / 10} out of 5`]] : []), ...(found.length > 8 ? [["Below", "The newest 8"]] : [])],
  });
}

const PICK = "product? (id), stars?, state? (waiting, shown or hidden)";
module.exports = {
  actions: {},
  opens: {
    "review.show": { ai: `${PICK}, days? (only from the last so many days): show the owner what customers wrote in their reviews. You can't read them yourself`, plan: show },
    "review.decide": { kind: "review", ai: `to (show, hide or delete), ${PICK}, all? ("yes" for every one that fits, else the newest): approve, hide or delete reviews. You can't read what a review says`, plan: decide },
    "review.reply": { kind: "review", ai: `words (always: the reply, a sentence or two written by you when the owner doesn't give it), ${PICK}: answer the newest review that fits, for everyone to read`, plan: reply },
    "review.pin": { kind: "review", ai: `${PICK}, pinned? ("no" takes it off): keep a review at the top of its product's page`, plan: pin },
    "message.reply": { ai: "write a reply to a customer's message that is waiting; no fields, and you don't need to see it: the owner reads and sends it", plan: async () => ({ run: "reply", tab: "messages", title: "Reply to a customer", button: "Open Messages", rows: [] }) },
    "message.archive": { kind: "handle", ai: "which (answered or read): put finished messages away", plan: tidy },
  },
};
