// The words Google shows for every kind of page (platform search plan, stage 1, 23 December 2026): the home page,
// products, collections, services, pages and posts, all in one change. The words are written by the admin's own page
// (admin/helper/seo.ts) or by the weekly look, so the AI is never told of this action. Each line has a `key`
// ("page:about:title"), so the owner can say yes to some and put their own words in others (shopActions `picks`).
"use strict";
const { refuse, text, isId, same, getAt, lineAt, plural } = require("./common");

const WEBSITE = "settings/website", DRAFT = "themes/workspace";
const MAX_PLACES = 60;
/** As long as any of the pages' own editors take; Google shows about 60 and 160. */
const MOST = { title: 120, description: 320 };
const LABELS = { title: "Google title", description: "Google description" };
/** Where each kind keeps its two. */
const KEPT = {
  product: { in: "books", title: "metaTitle", description: "metaDescription", name: "title" },
  page: { in: "pages", title: "seoTitle", description: "metaDescription", name: "title" },
  post: { in: "pages", title: "seoTitle", description: "metaDescription", name: "title" },
  service: { in: "bookingServices", title: "searchTitle", description: "searchDescription", name: "name" },
  collection: { title: "seoTitle", description: "seoDescription", name: "name" },
};

async function homeLines(ctx, set, line) {
  const { data: site } = await ctx.read(WEBSITE);
  const lines = [];
  if (set.description) lines.push(line(WEBSITE, site, ["info", "description"], "description", { label: "Google description, also in your footer" }));
  if (set.title) {
    if (!site.design || typeof site.design !== "object") refuse("Publish your website once. After that I can change its Google title.");
    const at = ["copy", "siteDefaultTitle"];
    lines.push(line(WEBSITE, site, ["design", ...at], "title"));
    // Studio's own draft follows, or its next Publish would put the old title back. The owner sees one line.
    const draft = await ctx.read(DRAFT);
    if (draft.exists && draft.data.draft && same(getAt(draft.data, ["draft", ...at]), getAt(site, ["design", ...at]))) lines.push(line(DRAFT, draft.data, ["draft", ...at], "title", { twin: true }));
  }
  return lines;
}

async function words(ctx, request) {
  const items = Array.isArray(request.items) ? request.items : [];
  if (!items.length || items.length > MAX_PLACES) refuse(`Choose between 1 and ${MAX_PLACES} pages.`);
  const seen = new Set(), lines = [];
  for (const item of items) {
    const kind = text(item?.kind, 20), id = kind === "home" ? "home" : text(item?.id, 128);
    if (kind !== "home" && (!Object.hasOwn(KEPT, kind) || !(kind === "collection" ? id : isId(id)))) refuse("I can't change what Google shows for that.");
    if (seen.has(`${kind}:${id}`)) refuse("The same page is listed twice.");
    seen.add(`${kind}:${id}`);
    const set = Object.fromEntries(Object.keys(MOST).map((part) => [part, text(item[part], MOST[part]).replace(/\s+/g, " ")]).filter(([, value]) => value));
    const lineOf = (on) => (path, data, at, part, extra = {}) => lineAt(path, data, at, set[part], { on, label: LABELS[part], key: `${kind}:${id}:${part}`, kind, max: MOST[part], ...extra });
    if (kind === "home") { lines.push(...await homeLines(ctx, set, lineOf("Home page"))); continue; }
    const kept = KEPT[kind], path = kept.in ? `${kept.in}/${id}` : WEBSITE;
    const { exists, data } = await ctx.read(path);
    const under = kept.in ? [] : ["collections", `#${id}`];
    const it = kept.in ? (exists ? data : null) : getAt(data, under);
    if (!it) refuse("One of those pages isn't there any more. Ask me again.");
    for (const part of Object.keys(set)) lines.push(lineOf(text(it[kept.name], 200) || "Untitled")(path, data, [...under, kept[part]], part));
  }
  return { lines: lines.filter((l) => !same(l.from ?? "", l.to)) };
}

/** "Put the old words back" on some pages of an earlier change, where the words it wrote are still there. */
async function back(ctx, request) {
  const id = text(request.changeId, 128);
  const { exists, data: change } = isId(id) ? await ctx.read(`helperChanges/${id}`) : {};
  if (!exists || change.action !== "search.words" || !["done", "partly"].includes(change.status)) refuse("That change isn't there any more.");
  const wanted = new Set(Array.isArray(request.pages) ? request.pages : []);
  const lines = [];
  for (const [i, line] of change.lines.entries()) {
    if (!wanted.has(line.key?.slice(0, line.key.lastIndexOf(":"))) || (change.applied && !change.applied.includes(i))) continue;
    const { data } = await ctx.read(line.path);
    if (same(getAt(data, line.at) ?? "", line.to)) lines.push({ ...line, from: line.to, to: line.from ?? "", edited: undefined });
  }
  if (!lines.length) refuse("Those words have been changed since, so there's nothing to put back.");
  return { lines: lines.map(({ edited, ...line }) => line) };
}

/** A few lines at the top of a collection, written from what is in it. `key` as above, so each is its own yes. */
const LONGEST_INTRO = 700;
async function intros(ctx, request) {
  const items = Array.isArray(request.items) ? request.items : [];
  if (!items.length || items.length > MAX_PLACES) refuse(`Choose between 1 and ${MAX_PLACES} collections.`);
  const { data: site } = await ctx.read(WEBSITE);
  const seen = new Set();
  return { lines: items.map((item) => {
    const id = text(item?.id, 128), to = text(item?.description, LONGEST_INTRO), at = ["collections", `#${id}`];
    const it = id && getAt(site, at);
    if (!it) refuse("One of those collections isn't there any more. Ask me again.");
    if (!to || seen.has(id)) refuse("Give each collection one introduction.");
    seen.add(id);
    return lineAt(WEBSITE, site, [...at, "description"], to, { on: text(it.name, 80), label: "Introduction", key: `collection:${id}:introduction`, kind: "collection", max: LONGEST_INTRO });
  }).filter((l) => !same(l.from ?? "", l.to)) };
}

const pages = (plan) => new Set(plan.lines.map((l) => l.key.slice(0, l.key.lastIndexOf(":")))).size;
module.exports = { actions: {
  "search.words": { kind: "words", pick: true, log: "catalog", plan: words, summary: (p) => `Change what Google shows for ${plural(pages(p), "page")}` },
  "search.intros": { kind: "words", pick: true, log: "catalog", plan: intros, summary: (p) => `Write an introduction for ${plural(p.lines.length, "collection")}` },
  "search.back": { kind: "words", log: "catalog", plan: back, summary: (p) => `Put back the old Google words of ${plural(pages(p), "page")}` },
} };
