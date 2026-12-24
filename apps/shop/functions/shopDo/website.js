// The helper and the website (overnight round, step 14, 23 December 2026). Everything here lands in Studio's private
// draft (themes/workspace) or in a page draft: shoppers see nothing until the owner publishes. The draft's revision
// moves on with each change (shopActions save), so a Studio open somewhere else takes it in instead of writing over it.
"use strict";
const { shopDate } = require("../shared/preorder");
const { refuse, text, given, listed, day, yes, idFrom, dayWords, lineAt } = require("./common");
const { asPage, freeSlug } = require("./content");

const DRAFT = "themes/workspace";
const HOME = ["draft", "heroPage", "sections"];
const WORDS = { heading: "Heading", title: "Heading", eyebrow: "Small line above", subtitle: "Second line", body: "Words", text: "Words", description: "Words", ctaText: "Button", buttonText: "Button" };
const COLOURS = { background: ["backgroundColor", "Background"], text: ["textColor", "Text"], main: ["primaryColor", "Main colour"] };
const lower = (value) => String(value ?? "").trim().toLowerCase();

async function draft(ctx) {
  const { exists, data } = await ctx.read(DRAFT);
  if (!exists || !data.draft || typeof data.draft !== "object") refuse("Open the designer once so your website has a draft. After that I can change it.");
  return data;
}
const sectionsOf = (data) => (Array.isArray(data.draft?.heroPage?.sections) ? data.draft.heroPage.sections : []);
const nameOf = (s) => text(s.settings?.title || s.settings?.heading || s.label || String(s.type || "").replace(/Section$/, "").replace(/([a-z])([A-Z])/g, "$1 $2"), 60) || "A section";
function find(list, wanted) {
  const said = lower(wanted);
  const hits = list.filter((s) => s.id === wanted);
  const named = hits.length ? hits : list.filter((s) => lower(nameOf(s)) === said || lower(s.label) === said);
  if (!named.length) refuse("I can't find that part of your home page.");
  if (named.length > 1) refuse("More than one part of your home page has that name. Change it in the designer.");
  return named[0];
}
const order = (list) => list.filter((s) => s.visible !== false).map((s, i) => `${i + 1}. ${nameOf(s)}`).join("\n");

async function words(ctx, request) {
  const data = await draft(ctx), section = find(sectionsOf(data), request.section);
  const settings = section.settings || {};
  const said = lower(request.which) || "heading";
  const wanted = { heading: ["heading", "title"], above: ["eyebrow"], second: ["subtitle"], words: ["body", "text", "description", "subtitle"], button: ["ctaText", "buttonText"] }[said] || refuse("Say if it's the heading, the words or the button.");
  const field = wanted.find((f) => typeof settings[f] === "string") || refuse(`${nameOf(section)} has no ${said === "button" ? "button" : said === "heading" ? "heading" : "words like that"} to change here. Open it in the designer.`);
  const to = text(request.to, ["body", "text", "description"].includes(field) ? 2000 : 200);
  if (!to) refuse("Say what it should say.");
  // Some parts keep their words as formatted text: plain words go in the same way.
  const kept = /<(p|br|h\d|strong|em)\b/i.test(settings[field]) ? asPage(to) : to;
  const bare = settings[field].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  return { name: nameOf(section), lines: bare === to ? [] : [lineAt(DRAFT, data, [...HOME, `#${section.id}`, "settings", field], kept, { on: nameOf(section), label: WORDS[field], show: { from: bare || "Nothing", to } })] };
}

async function show(ctx, request) {
  const data = await draft(ctx), section = find(sectionsOf(data), request.section), on = yes(request.shown);
  return { on, name: nameOf(section), lines: (section.visible !== false) === on ? [] : [lineAt(DRAFT, data, [...HOME, `#${section.id}`, "visible"], on, { on: nameOf(section), label: "On your home page", show: { from: on ? "Hidden" : "Shown", to: on ? "Shown" : "Hidden" } })] };
}

/** Where a part goes: "top" is right under the first thing shoppers see, which keeps the page's opening. */
function placed(list, item, where, after) {
  const rest = list.filter((s) => s.id !== item.id);
  let index = { first: 0, top: Math.min(1, rest.length), bottom: rest.length }[lower(where) || (after ? "" : "top")];
  if (after) index = rest.findIndex((s) => s.id === find(rest, after).id) + 1;
  if (index === undefined) refuse("Say where it goes: first, near the top, at the bottom or after another part.");
  return [...rest.slice(0, index), item, ...rest.slice(index)];
}

async function move(ctx, request) {
  const data = await draft(ctx), list = sectionsOf(data), section = find(list, request.section);
  const next = placed(list, section, request.where, request.after);
  if (next.every((s, i) => s.id === list[i].id)) return { name: nameOf(section), lines: [] };
  return { name: nameOf(section), lines: [lineAt(DRAFT, data, HOME, next, { on: "Home page", label: "Order", show: { from: order(list), to: order(next) } })] };
}

async function productRow(ctx, request) {
  const data = await draft(ctx), list = sectionsOf(data), title = text(request.title, 80);
  if (!title) refuse("Give the row a heading.");
  const picked = await ctx.products(request.products, { max: 24 });
  const hidden = picked.filter((p) => p.book.status !== "published" || !p.book.slug);
  if (hidden.length) refuse(`${listed(hidden.map((p) => text(p.book.title, 200)))} ${hidden.length === 1 ? "isn't" : "aren't"} in your shop yet, so ${hidden.length === 1 ? "it" : "they"} can't be shown.`);
  // A row the page has already keeps its own look; only what it shows changes.
  const like = list.find((s) => s.type === "ProductShowcaseGridSection");
  const same = list.find((s) => s.type === "ProductShowcaseGridSection" && lower(s.settings?.title) === lower(title));
  const item = {
    ...(like ? { ...like } : { type: "ProductShowcaseGridSection", label: "Showcase Product Grid" }), id: same?.id || idFrom("row", title, picked.map((p) => p.id)), visible: true,
    settings: { ...(like?.settings || { columnsDesktop: 4, columnsMobile: 2, imageAspectRatio: "4:5", showPrices: true, showQuickAdd: true, overlayOpacity: 0, grainOpacity: 0 }), title, eyebrow: "", productSource: "manual", manualSlugs: picked.map((p) => p.book.slug).join(", "), productSort: "picked", productLimit: picked.length },
  };
  const next = placed(list, item, request.where, request.after);
  return { title, lines: [lineAt(DRAFT, data, HOME, next, { on: "Home page", label: same ? "Products in the row" : "New row of products", show: { from: same ? "As it was" : "Not there", to: `${title}: ${listed(picked.map((p) => text(p.book.title, 200)), 8)}. ${next[0].id === item.id ? "First on the page" : `After ${nameOf(next[next.findIndex((s) => s.id === item.id) - 1])}`}.` } })] };
}

const hex = (value) => { const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(value ?? "").trim()); return m ? `#${m[1].length === 3 ? [...m[1]].map((c) => c + c).join("") : m[1]}`.toUpperCase() : ""; };
const light = (colour) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(colour.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a, b) => { const [hi, lo] = [light(a), light(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };

async function colours(ctx, request) {
  const data = await draft(ctx), lines = [], next = {};
  for (const [name, [field, label]] of Object.entries(COLOURS)) {
    next[name] = hex(data.draft[field]);
    if (!given(request[name])) continue;
    const to = hex(request[name]) || refuse("Give each colour as a code like #1F3D2B.");
    if (to !== next[name]) lines.push(lineAt(DRAFT, data, ["draft", field], to, { on: "Your website's colours", label, show: { from: data.draft[field] || "The design's own", to } }));
    next[name] = to;
  }
  if (next.background && next.text && contrast(next.background, next.text) < 4.5) refuse("Those words would be hard to read on that background. Pick a darker or lighter one.");
  return { lines };
}

async function announce(ctx, request) {
  const data = await draft(ctx), on = yes(request.shown ?? "yes"), words_ = text(request.words, 200), look = data.draft, lines = [];
  const from = day(request.from), until = day(request.to);
  if (until && until < shopDate(ctx.now)) refuse("That last day has passed.");
  if (from && until && until < from) refuse("The last day must be on or after the first.");
  if ((look.showAnnouncement === true) !== on) lines.push(lineAt(DRAFT, data, ["draft", "showAnnouncement"], on, { on: "Announcement bar", label: "At the top of your website", show: { from: on ? "Off" : "On", to: on ? "On" : "Off" } }));
  const had = Array.isArray(look.announcements) ? look.announcements : [];
  if (on && !words_ && !had.length && !text(look.announcementText, 200)) refuse("Say what it should say.");
  if (on && words_) {
    const now = had.map((a) => text(a?.text, 200)).filter(Boolean).join("\n") || text(look.announcementText, 200);
    const item = { id: idFrom("announce", words_, from, until), text: words_, ...(from ? { from } : {}), ...(until ? { until } : {}) };
    lines.push(lineAt(DRAFT, data, ["draft", "announcements"], [item], { on: "Announcement bar", label: "It says", show: { from: now || "Nothing", to: `${words_}${from || until ? ` (${[from && `from ${dayWords(from)}`, until && `until ${dayWords(until)}`].filter(Boolean).join(", ")})` : ""}` } }));
  }
  return { on, lines };
}

async function pageDraft(ctx, request) {
  const title = text(request.title, 120), body = text(request.body, 40000);
  if (!title || !body) refuse("Give the page a title and what it says.");
  const pages = (await ctx.get(ctx.db.collection("pages").limit(300))).docs.map((d) => d.data());
  if (pages.some((p) => lower(p.title) === lower(title))) refuse(`You already have a page called ${title}.`);
  return {
    lines: [], title,
    make: { type: "page", data: { title, slug: await freeSlug(ctx, "pages", title), body: asPage(body), status: "draft", showInNav: false, order: pages.reduce((n, p) => Math.max(n, Number(p.order) || 0), 0) + 1 }, rows: [["Page", title], ["Words", body], ["On your website", "Not until you publish it in the designer"]] },
  };
}

/** Everything about the website's look that needs to be seen: the Helper beside the page in Studio does it (shopWebsite.js). */
const inStudio = () => ({
  tab: "studio/helper", title: "Let’s do this on the page", button: "Open the designer",
  hint: "I’ll be beside the page there, with what you asked. You see each change on the page and keep it or not. Shoppers see nothing until you publish.", prefill: {}, rows: [],
});

async function facts(ctx) {
  const { data } = await ctx.read(DRAFT);
  const list = sectionsOf(data).slice(0, 30);
  if (!list.length) return {};
  return {
    "home page parts, top to bottom": list.map((s) => ({ id: s.id, name: nameOf(s), ...(s.visible === false ? { hidden: true } : {}), ...Object.fromEntries(Object.keys(WORDS).filter((f) => typeof s.settings?.[f] === "string" && s.settings[f].trim() && f !== "title" && f !== "heading").slice(0, 3).map((f) => [f, text(s.settings[f].replace(/<[^>]+>/g, " ").replace(/\s+/g, " "), 60)])) })),
  };
}

const site = (action) => ({ kind: "site", log: "settings", ...action });
module.exports = {
  actions: {
    "site.words": site({ ai: "section (its id), which (heading, above, second, words or button), to: change words on the home page", plan: words, summary: (p) => `Change the words in “${p.name}”` }),
    "site.show": site({ ai: "section (its id), shown (\"yes\" or \"no\"): show or hide a part of the home page", plan: show, summary: (p) => `${p.on ? "Show" : "Hide"} “${p.name}” on the home page` }),
    "site.move": site({ ai: "section (its id), where? (first, top or bottom) or after? (another part's id): move a part of the home page", plan: move, summary: (p) => `Move “${p.name}” on the home page` }),
    "site.products": site({ ai: "title, products (ids), where? (first, top or bottom) or after? (a part's id): a row of chosen products on the home page", plan: productRow, summary: (p) => `Show “${p.title}” on the home page` }),
    "site.colours": site({ ai: "background?, text?, main? (each a code like #1F3D2B, picked by you when the owner names a colour): change the website's colours", plan: colours, summary: () => "Change your website's colours" }),
    "site.announcement": site({ ai: "words?, from?, to? (dates), shown? (\"no\" to switch it off): the line at the very top of the website, for being away, sales or news", plan: announce, summary: (p) => (p.on ? "Set the announcement bar" : "Switch off the announcement bar") }),
    "page.draft": site({ kind: "draft", ai: "title, body (the whole page, written by you from what the owner says, a blank line between paragraphs, \"## \" before a heading): a new page for the website, as a draft", plan: pageDraft, summary: (p) => `Draft the page “${p.title}”` }),
  },
  opens: {
    "site.design": { ai: "no fields: open the designer with you beside the page, for anything about how the website looks or reads that the site actions can't do: fonts and letters, a warmer or calmer feel, adding, swapping or removing parts, the menu, header or footer, the product and shop pages, rewriting a page", plan: inStudio },
  },
  makes: { page: { collection: "pages", log: "settings", document: ({ data }, { at }) => ({ data: { ...data, createdAt: at, updatedAt: at } }), undo: "remove" } },
  facts,
};
