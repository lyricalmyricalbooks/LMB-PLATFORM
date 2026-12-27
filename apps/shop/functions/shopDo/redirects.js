// The helper and old web addresses (step 4 of "the Helper does everything", 23 December 2026): where someone lands who
// follows a link to a page that moved. The list lives in numbered pages the admin writes in one go
// (site/redirects.ts), so the owner's press saves it there (admin/helper/finishCatalog.ts), and Undo takes it out again.
"use strict";
const { normalizePath, normalizeTarget } = require("../frontDoorRoutes");
const { lineAt, refuse, text } = require("./common");

const RESERVED = /^\/(admin|checkout|track|account|wishlist)(\/|$)/;
const REDIRECT_PAGES = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"];
const PER_PAGE = 500;
const MAX_HOPS = 5;
const MOST = 20;

const path = (value) => { const s = text(value, 500).replace(/^https?:\/\/[^/]+/i, ""); return s && !s.startsWith("/") ? `/${s}` : s; };
const page = (plan) => ({ tab: "settings/general", button: "Open Your shop", prefill: {}, ...plan });

function createsLoop(map, from, to) {
  let cur = to;
  for (let hop = 0; hop <= MAX_HOPS; hop += 1) {
    if (/^https:\/\//i.test(cur)) return false;
    const norm = normalizePath(cur);
    if (!norm) return false;
    if (norm === from) return true;
    const next = map.get(norm);
    if (!next) return false;
    cur = next;
  }
  return true;
}

async function planAddRedirects(ctx, request) {
  const rawItems = Array.isArray(request.items) ? request.items : (request.from || request.to ? [{ from: request.from, to: request.to }] : []);
  if (!rawItems.length || rawItems.length > MOST) refuse(`Choose between 1 and ${MOST} addresses.`);

  const [pageSnap, legacy] = await Promise.all([
    ctx.get(ctx.db.collection("redirects")),
    ctx.read("settings/redirects"),
  ]);
  const pageDocs = (pageSnap.docs || [])
    .map((d) => ({ id: d.id, data: d.data() || {} }))
    .filter((p) => REDIRECT_PAGES.includes(p.id))
    .sort((a, b) => Number(a.id) - Number(b.id));
  const hasPaged = pageDocs.length > 0 || legacy.data?.paged === true;
  const legacyItems = Array.isArray(legacy.data?.items) ? legacy.data.items.filter((i) => i?.from && i?.to) : [];
  const existing = hasPaged
    ? pageDocs.flatMap((p) => (Array.isArray(p.data.items) ? p.data.items.filter((i) => i?.from && i?.to) : []))
    : legacyItems;

  const map = new Map();
  for (const item of existing) {
    const f = normalizePath(item.from);
    const t = normalizeTarget(item.to);
    if (f && t) map.set(f, t);
  }

  const toAdd = [];
  for (const item of rawItems) {
    const from = normalizePath(item?.from);
    const to = normalizeTarget(item?.to);
    if (!from || from === "/") refuse("Give a valid old address, like /old-page.");
    if (RESERVED.test(from)) refuse("That address is used by your shop and can't be forwarded.");
    if (!to) refuse("Say where that old address should lead.");
    if (!/^https:\/\//i.test(to) && normalizePath(to) === from) refuse("An address can't forward to itself.");
    if (map.has(from)) continue;
    if (createsLoop(map, from, to)) refuse("That forward would go in a circle.");
    toAdd.push({ from, to });
    map.set(from, to);
  }

  if (!toAdd.length) return { lines: [], count: 0 };

  const lines = [];
  if (!hasPaged && existing.length > 0) {
    const combined = [...existing, ...toAdd];
    if (combined.length > REDIRECT_PAGES.length * PER_PAGE) refuse("You've reached the limit for saved forwards.");
    for (let i = 0; i < combined.length; i += PER_PAGE) {
      const pageId = REDIRECT_PAGES[Math.floor(i / PER_PAGE)];
      const chunk = combined.slice(i, i + PER_PAGE);
      const curDoc = pageDocs.find((p) => p.id === pageId)?.data || {};
      lines.push(lineAt(`redirects/${pageId}`, curDoc, ["items"], chunk, {
        on: "Redirects", label: "Broken links",
        show: { from: `${(curDoc.items || []).length} saved`, to: `${chunk.length} saved` },
      }));
    }
    lines.push(lineAt("settings/redirects", legacy.data, ["items"], [], { on: "Redirects", label: "Old list", show: { from: `${legacyItems.length} saved`, to: "Moved" } }));
    lines.push(lineAt("settings/redirects", legacy.data, ["paged"], true, { on: "Redirects", label: "List format", show: { from: "Old", to: "Updated" } }));
  } else {
    const pageMap = new Map(pageDocs.map((p) => [p.id, p.data]));
    let remaining = [...toAdd];
    for (const pageId of REDIRECT_PAGES) {
      if (!remaining.length) break;
      const curDoc = pageMap.get(pageId) || {};
      const curItems = Array.isArray(curDoc.items) ? curDoc.items : [];
      const room = PER_PAGE - curItems.length;
      if (room <= 0) continue;
      const batch = remaining.splice(0, room);
      const nextItems = [...curItems, ...batch];
      lines.push(lineAt(`redirects/${pageId}`, curDoc, ["items"], nextItems, {
        on: "Redirects", label: "Broken links",
        show: { from: `${curItems.length} saved`, to: `${nextItems.length} saved` },
      }));
    }
    if (remaining.length) refuse("You've reached the limit for saved forwards.");
  }

  return { lines, count: toAdd.length, firstFrom: toAdd[0].from, firstTo: toAdd[0].to };
}

async function add(ctx, request) {
  const from = path(request.from) || refuse("Say which old address, like /old-page.");
  const to = /^https:\/\//i.test(text(request.to, 500)) ? text(request.to, 500) : path(request.to) || refuse("Say where it should lead.");
  return page({ title: "Send an old address to a new page", finish: { run: "addRedirect", args: { from, to } }, rows: [["Old address", from], ["Leads to", to]] });
}
/** Several at once, from the Helper's list of addresses that lead nowhere; the AI is never told of it. */
async function these(ctx, request) {
  const items = (Array.isArray(request.items) ? request.items : []).map((i) => ({ from: path(i?.from), to: path(i?.to) })).filter((i) => i.from && i.to);
  if (!items.length || items.length > MOST) refuse(`Choose between 1 and ${MOST} addresses.`);
  return page({ title: items.length === 1 ? "Send this address to the right page" : `Send ${items.length} addresses to the right pages`, finish: { run: "addRedirects", args: { items } }, rows: items.map((i) => [i.from, i.to]) });
}
async function remove(ctx, request) {
  const from = path(request.from) || refuse("Say which old address.");
  return page({ title: "Stop sending an old address on", finish: { run: "dropRedirect", args: { from } }, rows: [["Old address", from]] });
}

module.exports = {
  actions: {
    "redirect.add": {
      kind: "setting",
      log: "settings",
      plan: planAddRedirects,
      summary: (p) => (p.count === 1 ? `Forward ${p.firstFrom} to ${p.firstTo}` : `Forward ${p.count} broken links`),
    },
  },
  opens: {
    "address.forward": { kind: "setting", ai: "from (the old address, like /old-page), to (the page it should lead to, like /books/mug): when a page moved, send people who follow the old link to the new one", plan: add },
    "address.forward_these": { kind: "setting", plan: these },
    "address.forward_stop": { kind: "setting", ai: "from (the old address): stop sending an old address on", plan: remove },
  },
};
