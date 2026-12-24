// Drafts of words for the shop (overnight round, step 6, 23 December 2026): blog posts and pages. A draft is seen only
// in the admin until the owner publishes it there. Undo takes an untouched draft away; one the owner has worked on stays.
"use strict";
const { cleanPost, postSlug } = require("../shared/journalPosts");
const { readGroups } = require("../shared/customerGroups");
const { refuse, text, several, given, listed, yes, whenAt, whenWords } = require("./common");
const { findOne } = require("./products");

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
const READERS = { list: "", buyers: "Everyone who bought from you", everyone: "Your mailing list and everyone who bought" };
/** The one saved group of customers the owner means, by its name. */
async function groupCalled(ctx, wanted) {
  const said = lower(wanted), all = readGroups((await ctx.read("adminPrefs/customerGroups")).data.data);
  if (!all.length) refuse("You have no saved groups yet. Save one on the Customers page, or ask me to.");
  const exact = all.filter((g) => lower(g.name) === said), near = exact.length ? exact : all.filter((g) => said && lower(g.name).includes(said));
  return near.length === 1 ? near[0] : refuse(`Say which group: ${listed(all.map((g) => g.name))}.`);
}
async function newsletterOpen(ctx, request) {
  const group = given(request.group) ? await groupCalled(ctx, request.group) : null;
  const to = group ? "group" : given(request.to) ? lower(request.to) : "list";
  if (!group && !Object.hasOwn(READERS, to)) refuse("A newsletter can go to your mailing list, to people who bought from you, to both, or to a group you saved on the Customers page.");
  const goes = { ...(to === "list" ? {} : { to }), ...(group ? { group: { id: group.id, name: group.name } } : {}) };
  const subject = text(request.subject, 150), body = text(request.body, 10000);
  if (!subject || !body) refuse("Give the newsletter a subject and what it says.");
  // A letter about the sale shows what is on sale, and anything else only when the owner named it.
  const named = (title) => lower(title).split(/[^a-z0-9]+/).some((word) => word.length > 3 && lower(request.asked).includes(word));
  const picked = (given(request.products) ? await ctx.products(request.products, { max: 3 }) : []).filter(({ book }) => !request.asked || book.isOnSale || named(book.title));
  if (picked.some(({ book }) => book.status !== "published")) refuse("A newsletter can only show products that are in your shop now.");
  const sendAt = whenAt(ctx, request), test = given(request.test) && yes(request.test);
  return {
    tab: "newsletter", title: test ? "Send yourself a test of this newsletter" : sendAt ? "Plan this newsletter" : "Send this newsletter", button: "Open it in Newsletter", hint: "Nothing is sent until you press Send there.",
    prefill: { newsletter: { subject, body, productIds: picked.map((p) => p.id), ...goes } },
    finish: { run: test ? "testNewsletter" : "sendNewsletter", args: { subject, body, itemIds: picked.map((p) => p.id), sendAt, ...goes } },
    rows: [["Subject", subject], ["Words", body], ...((group || READERS[to]) && !test ? [["Readers", group ? `${group.name}, those on your mailing list` : READERS[to]]] : []), ...(picked.length ? [["Shows", listed(picked.map((p) => text(p.book.title, 200)))]] : []), ...(sendAt ? [["When", whenWords(request)]] : [])],
  };
}

const lower = (value) => text(value, 200).toLowerCase();

/** The one post the owner means, by its title or a word in it, or null when that could be none or several. Blog posts are pages of their own kind; the older Journal keeps its own. */
async function postCalled(ctx, wanted) {
  const said = lower(wanted), found = await Promise.all(["pages", "posts"].map(async (from) => (await ctx.get(ctx.db.collection(from).limit(300))).docs.map((d) => ({ ...d.data(), id: d.id, from }))));
  const posts = found.flat().filter((p) => p.from === "posts" || p.kind === "post");
  const exact = posts.filter((p) => p.id === String(wanted ?? "").trim() || lower(p.title) === said);
  const near = exact.length ? exact : posts.filter((p) => said && `${lower(p.title)} ${lower(p.excerpt)}`.includes(said));
  return near.length === 1 ? near[0] : null;
}
const inJournal = (post, find = "") => ({ tab: "studio/pages", button: post ? "Open the post" : "Open your posts", prefill: { [post?.from === "pages" ? "blogPost" : "post"]: post ? { id: post.id } : { find } } });

/** Publishing a post is the owner's own press. Which post it is may be unclear: then the list opens, never a new draft. */
async function postPublishOpen(ctx, request) {
  const post = await postCalled(ctx, request.post);
  if (post?.status === "published") refuse(`${text(post.title, 200)} is already on your website.`);
  return { ...inJournal(post), ...(post ? { finish: { run: "publishPost", args: { id: post.id, from: post.from, was: text(post.status, 20) || "draft" } } } : {}), title: post ? `Publish ${text(post.title, 200)}` : "Publish a blog post", hint: post ? "It's on your website once you set it to Published there and save." : "Choose the post, set it to Published and save.", rows: post ? [["Post", text(post.title, 200)]] : [["Look for", text(request.post, 200) || "Your draft"]] };
}

/** Deleting can't be taken back, so it is always the owner's own press, on the thing's own page. */
async function deleteOpen(ctx, request) {
  const what = lower(request.what), which = text(request.which, 200);
  const card = (name, rest) => ({ title: `Delete ${name}`, rows: [["To delete", name]], ...rest });
  if (what === "product") {
    const [{ id, book }] = await ctx.products(request.which, { max: 1 }), name = text(book.title, 200);
    return card(name, { tab: "catalog", button: "Find it in Products", hint: "Choose Delete in its menu there.", prefill: { products: { find: name } }, finish: { run: "deleteProduct", args: { id } } });
  }
  if (what === "collection") {
    const { data } = await ctx.read("settings/website");
    const found = findOne(Array.isArray(data.collections) ? data.collections : [], which, "collection");
    return card(text(found.name, 80), { tab: "collections", button: "Open the collection", hint: "Delete is at the bottom of its page. The products in it stay.", prefill: { collection: { id: found.id } }, finish: { run: "deleteCollection", args: { id: found.id } } });
  }
  if (what === "post") {
    const post = await postCalled(ctx, which);
    // The list, not the post: that is where a post is deleted.
    return card(post ? text(post.title, 200) : which || "a post", { ...inJournal(null, post ? text(post.title, 200) : ""), ...(post ? { finish: { run: "deletePost", args: { id: post.id, from: post.from } } } : {}), hint: "Choose the bin beside it there." });
  }
  return refuse("Delete that one on its own page.");
}

module.exports = {
  opens: {
    "post.publish": { kind: "publish", ai: "post (its title, or the words the owner used for it): open a blog post that is already written, ready to publish; the owner publishes it. Never write a new post for this", plan: postPublishOpen },
    "delete.open": { kind: "remove", ai: "what (product, collection or post), which (a product or collection id, or the post's title): open the thing the owner wants deleted; the owner deletes it. Never take it out of something else instead", plan: deleteOpen },
 "newsletter.draft": { kind: "send", ai: "subject, body (plain words, a blank line between paragraphs, no greeting by name), to? (list: the mailing list, the usual; buyers: people who bought before; everyone: both), group? (instead of to: the name of a customer group saved on the Customers page), products? (up to 3 ids to show), day? and time? (24-hour) to send it later, test? (yes: only to the owner, to see it first): write a newsletter or any email to many customers, to send now or on a day", plan: newsletterOpen },
  },
  actions: {
    "post.draft": { kind: "draft", ai: "title, body (the whole post, written by you: paragraphs with a blank line between them, \"## \" before a heading), excerpt?, products? (ids it is about): a blog post draft", plan: postDraft, summary: (p) => `Draft the blog post “${p.title}”` },
  },
  makes: {
    post: { collection: "posts", log: "settings", document: ({ data }, { at }) => ({ data: { ...data, publishedAt: at, createdAt: at, updatedAt: at } }), undo: "remove" },
  },
  asPage, freeSlug,
};
