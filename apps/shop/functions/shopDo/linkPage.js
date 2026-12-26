// The shop's link page (/links, Marketing › Links) as the helper updates it. Every action writes canonical
// `cleanLinkPage` data on `settings/website.linkPage`, so the admin editor, the public page and Undo always agree.
"use strict";
const { refuse, text, given, day, period, yes, lineAt, same } = require("./common");
const { shopDate } = require("../shared/preorder");
const {
  cleanLinkPage,
  putOnTop,
  newLinkCard,
  linkCardTo,
  readLinkInput,
  LINK_CARD_KINDS,
  LINK_LAYOUTS,
  LINK_WORDS,
  MAX_LINK_CARDS,
  MAX_CARD_ITEMS,
} = require("../shared/linkPage");

const WEBSITE = "settings/website";
const KIND_LABELS = {
  top: "Top card",
  products: "Products",
  services: "Services",
  events: "Events",
  classes: "Classes",
  signup: "Sign-up",
  link: "Link",
  gifts: "Gift cards",
  social: "Social links",
  hours: "Hours",
  text: "Note",
};

const none = (value) => ["none", "clear", "remove"].includes(String(value ?? "").trim().toLowerCase());
const cardName = (card) => card?.title || card?.to || KIND_LABELS[card?.kind] || card?.kind || "Card";
const resolveUrl = (value) => {
  const raw = String(value ?? "").trim();
  if (!raw) return "";
  return linkCardTo(raw) || readLinkInput(raw, "");
};

async function readPage(ctx) {
  const { data } = await ctx.read(WEBSITE);
  return { data, cur: cleanLinkPage(data.linkPage) };
}

async function productLink(ctx, id) {
  const [{ book }] = await ctx.products(id, { max: 1 });
  if (book.status !== "published") refuse("Publish that product before putting it on your link page.");
  const slug = text(book.slug, 160);
  if (!slug) refuse("That product doesn't have a web address yet.");
  return {
    to: `/products/${slug}`,
    title: text(book.title, LINK_WORDS.title),
    photo: text(book.photos?.[0]?.url || book.imageUrl || "", 2000),
  };
}

function findCard(cards, wanted) {
  if (!cards.length) refuse("Your link page doesn't have any cards yet.");
  const q = String(wanted ?? "").trim();
  if (!q) {
    if (cards.length === 1) return cards[0];
    refuse("Say which card on your link page.");
  }
  const low = q.toLowerCase();
  const byId = cards.find((c) => c.id.toLowerCase() === low);
  if (byId) return byId;

  const exact = cards.filter((c) => (c.title && c.title.toLowerCase() === low) || (c.to && c.to.toLowerCase() === low));
  if (exact.length === 1) return exact[0];
  if (exact.length > 1) refuse("More than one card matches that. Give the card id.");

  const byKind = cards.filter((c) => c.kind === low);
  if (byKind.length === 1) return byKind[0];
  if (byKind.length > 1) refuse(`You have ${byKind.length} ${low} cards. Say which one by title or id.`);

  const partial = cards.filter((c) => (c.title && c.title.toLowerCase().includes(low)) || (c.to && c.to.toLowerCase().includes(low)));
  if (partial.length === 1) return partial[0];
  if (partial.length > 1) refuse("More than one card matches that. Be more specific or give the card id.");

  refuse("There's no such card on your link page.");
}

function pageSummary(page) {
  const parts = [page.on ? "On" : "Off", `${page.layout} layout`, `${page.cards.length} card${page.cards.length === 1 ? "" : "s"}`];
  if (page.intro) parts.push(`“${page.intro.slice(0, 50)}”`);
  return parts.join(", ");
}

async function switchPage(ctx, request) {
  const on = yes(request.on);
  const { data, cur } = await readPage(ctx);
  const next = cleanLinkPage({ ...cur, on });
  if (same(cur, next)) return { lines: [], on };
  return {
    on,
    lines: [lineAt(WEBSITE, data, ["linkPage"], next, {
      on: "Link page",
      label: "Link page",
      show: { from: cur.on ? "On" : "Off", to: on ? "On" : "Off" },
    })],
  };
}

async function featureTop(ctx, request) {
  const { data, cur } = await readPage(ctx);
  let to = "", photo = "", productTitle = "";
  const rawPage = request.page ?? request.to ?? request.url;
  if (given(request.product) && !given(rawPage)) {
    const prod = await productLink(ctx, request.product);
    to = prod.to;
    photo = prod.photo;
    productTitle = prod.title;
  } else if (given(rawPage)) {
    to = resolveUrl(rawPage);
    if (!to) refuse("Give a page path like /about or an https link.");
  } else {
    refuse("Give a product or a page to feature at the top of your link page.");
  }

  const topped = putOnTop(cur, to, { photo });
  if (!topped) refuse(`Your link page already has ${MAX_LINK_CARDS} cards, which is the most. Remove one first.`);

  const top = { ...topped.cards[0] };
  if (given(request.title)) top.title = text(request.title, LINK_WORDS.title);
  if (given(request.note)) top.note = text(request.note, LINK_WORDS.note);
  if (given(request.button)) top.button = text(request.button, LINK_WORDS.button);
  if (given(request.from) || given(request.until)) {
    const { start, end } = period(request.from, request.until, ctx.now);
    if (given(request.from)) top.from = start;
    if (given(request.until)) top.until = end;
  }

  const next = cleanLinkPage({ ...topped, cards: [top, ...topped.cards.slice(1)] });
  const name = top.title || productTitle || to;
  if (same(cur, next)) return { lines: [], name };
  const prevTop = cur.cards.find((c) => c.kind === "top");
  return {
    name,
    lines: [lineAt(WEBSITE, data, ["linkPage"], next, {
      on: "Link page",
      label: "Top featured card",
      show: { from: prevTop ? cardName(prevTop) : "None", to: name },
    })],
  };
}

async function addCard(ctx, request) {
  const { data, cur } = await readPage(ctx);
  if (cur.cards.length >= MAX_LINK_CARDS) refuse(`Your link page already has ${MAX_LINK_CARDS} cards, which is the most. Remove one first.`);

  const kind = given(request.kind) ? String(request.kind).trim().toLowerCase() : "link";
  if (!LINK_CARD_KINDS.includes(kind)) refuse(`Choose a card kind: ${LINK_CARD_KINDS.join(", ")}.`);

  let title = given(request.title) ? text(request.title, LINK_WORDS.title) : "";
  const note = given(request.note) ? text(request.note, LINK_WORDS.note) : "";
  const button = given(request.button) ? text(request.button, LINK_WORDS.button) : "";
  const address = given(request.address) ? text(request.address, LINK_WORDS.address) : "";
  const { start, end } = period(request.from, request.until, ctx.now);

  let to = "", photo = "", items = [];
  if (kind === "products") {
    if (given(request.products)) {
      const picked = await ctx.products(request.products, { max: MAX_CARD_ITEMS });
      items = picked.map((p) => p.id);
    }
  } else {
    const rawTo = request.to ?? request.page ?? request.url;
    if (given(rawTo)) {
      to = resolveUrl(rawTo);
      if (!to) refuse("Give a page path like /about or an https link.");
    } else if (given(request.product) && (kind === "link" || kind === "top")) {
      const prod = await productLink(ctx, request.product);
      to = prod.to;
      photo = prod.photo;
      if (!title) title = prod.title;
    }
    if (kind === "link" && !to) refuse("Say where the link card should go (a page path, an https link, or a product).");
    if (kind === "text" && !title && !note) refuse("Give a title or a note for a text card.");
  }

  const card = newLinkCard(kind, cur.cards.map((c) => c.id), {
    title,
    note,
    photo,
    to,
    button,
    address,
    items,
    from: start,
    until: end,
    off: false,
  });
  const next = cleanLinkPage({ ...cur, cards: [...cur.cards, card] });
  const added = next.cards.find((c) => c.id === card.id) || card;
  const name = cardName(added);
  return {
    name,
    lines: [lineAt(WEBSITE, data, ["linkPage"], next, {
      on: "Link page",
      label: "New card",
      show: { from: `${cur.cards.length} card${cur.cards.length === 1 ? "" : "s"}`, to: `Add ${name}` },
    })],
  };
}

async function hideCard(ctx, request) {
  const { data, cur } = await readPage(ctx);
  const card = findCard(cur.cards, request.card);
  const off = given(request.hidden) ? yes(request.hidden) : given(request.show) ? !yes(request.show) : true;
  const next = cleanLinkPage({
    ...cur,
    cards: cur.cards.map((c) => (c.id === card.id ? { ...c, off } : c)),
  });
  const name = cardName(card);
  if (same(cur, next)) return { lines: [], name, off };
  return {
    name,
    off,
    lines: [lineAt(WEBSITE, data, ["linkPage"], next, {
      on: "Link page",
      label: name,
      show: { from: card.off ? "Hidden" : "Shown", to: off ? "Hidden" : "Shown" },
    })],
  };
}

async function updatePage(ctx, request) {
  const { data, cur } = await readPage(ctx);
  const next = { ...cur, cards: cur.cards.map((c) => ({ ...c })) };
  let touched = false;

  if (given(request.intro)) {
    next.intro = none(request.intro) ? "" : text(request.intro, LINK_WORDS.intro);
    touched = true;
  }
  if (given(request.layout)) {
    const layout = String(request.layout).trim().toLowerCase();
    if (!LINK_LAYOUTS.includes(layout)) refuse(`Choose a layout: ${LINK_LAYOUTS.join(", ")}.`);
    next.layout = layout;
    touched = true;
  }

  const rawTo = request.to ?? request.page ?? request.url;
  const hasCardField = [request.title, request.note, rawTo, request.button, request.address, request.products, request.from, request.until, request.move].some(given);
  if (given(request.card) || hasCardField) {
    const card = findCard(next.cards, request.card);
    const idx = next.cards.findIndex((c) => c.id === card.id);
    const updated = { ...card };

    if (given(request.title)) { updated.title = none(request.title) ? "" : text(request.title, LINK_WORDS.title); touched = true; }
    if (given(request.note)) { updated.note = none(request.note) ? "" : text(request.note, LINK_WORDS.note); touched = true; }
    if (given(request.button)) { updated.button = none(request.button) ? "" : text(request.button, LINK_WORDS.button); touched = true; }
    if (given(request.address)) { updated.address = none(request.address) ? "" : text(request.address, LINK_WORDS.address); touched = true; }
    if (given(rawTo)) {
      if (none(rawTo)) {
        if (updated.kind === "link") refuse("A link card needs a destination.");
        updated.to = "";
      } else {
        const url = resolveUrl(rawTo);
        if (!url) refuse("Give a page path like /about or an https link.");
        updated.to = url;
      }
      touched = true;
    }
    if (given(request.products)) {
      if (updated.kind !== "products") refuse("Only a products card holds a list of products.");
      updated.items = none(request.products) ? [] : (await ctx.products(request.products, { max: MAX_CARD_ITEMS })).map((p) => p.id);
      touched = true;
    }
    if (given(request.from)) {
      updated.from = none(request.from) ? "" : day(request.from);
      touched = true;
    }
    if (given(request.until)) {
      const u = none(request.until) ? "" : day(request.until);
      if (u && u < shopDate(ctx.now)) refuse("That end date has passed.");
      updated.until = u;
      touched = true;
    }
    if (updated.from && updated.until && updated.until < updated.from) {
      refuse("The end date must be on or after the start date.");
    }
    if (updated.kind === "text" && !updated.title && !updated.note) {
      refuse("Give a title or a note for a text card.");
    }

    next.cards[idx] = updated;
    if (given(request.move)) {
      const dir = String(request.move).trim().toLowerCase();
      if (dir !== "top" && dir !== "bottom") refuse("Say top or bottom to move a card.");
      const rest = next.cards.filter((_, i) => i !== idx);
      next.cards = dir === "top" ? [updated, ...rest] : [...rest, updated];
      touched = true;
    }
  }

  if (!touched) refuse("Say what to change on your link page.");
  const cleaned = cleanLinkPage(next);
  if (same(cur, cleaned)) return { lines: [] };
  return {
    lines: [lineAt(WEBSITE, data, ["linkPage"], cleaned, {
      on: "Link page",
      label: "Link page",
      show: { from: pageSummary(cur), to: pageSummary(cleaned) },
    })],
  };
}

async function facts(ctx) {
  const { data } = await ctx.read(WEBSITE);
  if (!data.linkPage || typeof data.linkPage !== "object") return {};
  const page = cleanLinkPage(data.linkPage);
  return {
    "link page": {
      on: page.on,
      layout: page.layout,
      ...(page.intro ? { intro: page.intro } : {}),
      cards: page.cards.map((c) => ({
        id: c.id,
        kind: c.kind,
        ...(c.title ? { title: c.title } : {}),
        ...(c.to ? { to: c.to } : {}),
        ...(c.items.length ? { items: c.items } : {}),
        ...(c.from ? { from: c.from } : {}),
        ...(c.until ? { until: c.until } : {}),
        ...(c.off ? { hidden: true } : {}),
      })),
    },
  };
}

const actions = {
  "linkpage.switch": {
    kind: "setting",
    log: "settings",
    ai: "on (yes or no): switch the shop's link page (/links) on or off",
    plan: switchPage,
    summary: (p) => `${p.on ? "Turn on" : "Turn off"} your link page`,
  },
  "linkpage.feature": {
    kind: "setting",
    log: "settings",
    ai: "product? (one id) or page? (page path like /about, or https link), title?, note?, button?: feature a product or link at the top of the link page",
    plan: featureTop,
    summary: (p) => `Feature “${p.name}” on your link page`,
  },
  "linkpage.card_add": {
    kind: "setting",
    log: "settings",
    ai: "kind? (link, top, products, services, events, classes, signup, gifts, social, hours or text; default link), title?, note?, to? (page path or https link), product? (id), products? (ids, for products card), button?, address?, from? and until? (YYYY-MM-DD): add a card to the link page",
    plan: addCard,
    summary: (p) => `Add “${p.name}” to your link page`,
  },
  "linkpage.card_hide": {
    kind: "setting",
    log: "settings",
    ai: "card (card id, title, or kind), hidden? (yes or no; default yes): hide or show a card on the link page",
    plan: hideCard,
    summary: (p) => `${p.off ? "Hide" : "Show"} “${p.name}” on your link page`,
  },
  "linkpage.update": {
    kind: "setting",
    log: "settings",
    ai: "intro? (short line, or none), layout? (list, tiles or photo), card? (id, title or kind to edit), title?, note?, to?, button?, address?, products?, from?, until?, move? (top or bottom): update the link page intro, layout, or an existing card",
    plan: updatePage,
    summary: () => "Update your link page",
  },
};

module.exports = { actions, facts };
