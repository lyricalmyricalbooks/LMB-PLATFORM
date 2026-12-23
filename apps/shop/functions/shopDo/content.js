// Drafts of words for the shop (overnight round, step 6, 23 December 2026): blog posts and pages. A draft is seen only
// in the admin until the owner publishes it there. Undo takes an untouched draft away; one the owner has worked on stays.
"use strict";
const { cleanPost, postSlug } = require("../shared/journalPosts");
const { refuse, text, several, given, listed } = require("./common");

const escape = (words) => words.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
/** Plain words with blank lines between paragraphs (and "## " before a heading) as the page editor keeps them. */
function asPage(words) {
  return String(words || "").replace(/\r\n?/g, "\n").split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean).flatMap((part) => {
    const heading = /^#{1,3}\s+([^\n]+)\n?([\s\S]*)$/.exec(part);
    const paragraph = (p) => `<p>${escape(p.trim()).replace(/\n/g, "<br>")}</p>`;
    return heading ? [`<h2>${escape(heading[1].trim())}</h2>`, ...(heading[2].trim() ? [paragraph(heading[2])] : [])] : [paragraph(part)];
  }).join("\n");
}

async function freeSlug(ctx, collection, title) {
  const base = postSlug(title, collection === "pages" ? "page" : "post");
  for (let n = 1; ; n += 1) {
    const slug = n === 1 ? base : `${base}-${n}`;
    if ((await ctx.get(ctx.db.collection(collection).where("slug", "==", slug))).empty) return slug;
  }
}

async function postDraft(ctx, request) {
  const title = text(request.title, 200), words = text(request.body, 40000);
  if (!title || !words) refuse("Give the post a title and what it says.");
  const picked = given(request.products) ? await ctx.products(request.products, { max: 12 }) : [];
  const { publishedAt: _day, ...data } = cleanPost({ title, slug: await freeSlug(ctx, "posts", title), body: asPage(words), excerpt: request.excerpt, tags: several(request.tags, 40), featuredProductIds: picked.map((p) => p.id), status: "draft" }, ctx.now.toISOString());
  return {
    lines: [], title,
    make: { type: "post", data, rows: [["Title", title], ["Words", words], ...(picked.length ? [["Shows", listed(picked.map((p) => text(p.book.title, 200)))]] : []), ["On your website", "Not until you publish it"]] },
  };
}

/** A newsletter isn't kept until it is sent, so the page opens with it written: the owner reads it and presses Send. */
async function newsletterOpen(ctx, request) {
  const subject = text(request.subject, 150), body = text(request.body, 10000);
  if (!subject || !body) refuse("Give the newsletter a subject and what it says.");
  const picked = given(request.products) ? await ctx.products(request.products, { max: 3 }) : [];
  if (picked.some(({ book }) => book.status !== "published")) refuse("A newsletter can only show products that are in your shop now.");
  return {
    tab: "newsletter", title: "Newsletter draft", button: "Open it in Newsletter", hint: "Nothing is sent until you press Send there.",
    prefill: { newsletter: { subject, body, productIds: picked.map((p) => p.id) } },
    rows: [["Subject", subject], ["Words", body], ...(picked.length ? [["Shows", listed(picked.map((p) => text(p.book.title, 200)))]] : [])],
  };
}

module.exports = {
  opens: { "newsletter.draft": { ai: "subject, body (plain words, a blank line between paragraphs, no greeting by name), products? (up to 3 ids to show): write a newsletter and open it ready to check; the owner sends it", plan: newsletterOpen } },
  actions: {
    "post.draft": { kind: "draft", ai: "title, body (the whole post, written by you: paragraphs with a blank line between them, \"## \" before a heading), excerpt?, products? (ids it is about): a blog post draft", plan: postDraft, summary: (p) => `Draft the blog post “${p.title}”` },
  },
  makes: {
    post: { collection: "posts", log: "settings", document: ({ data }, { at }) => ({ data: { ...data, publishedAt: at, createdAt: at, updatedAt: at } }), undo: "remove" },
  },
  asPage, freeSlug,
};
