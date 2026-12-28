// Marketing › Posts and ads: one line, one picture and one colour become three pictures, a story, a post and a wide one for
// Facebook, LinkedIn and Google. Drawn on the page itself, so nothing is uploaded and nothing costs anything. The person
// saves them and posts or places them themselves.
import { ownerOf } from "../todo.js";
import { ARTWORK, TINTS, artSrc } from "../artwork.js";
import { pictureOf } from "../shopPicture.js";
import { FALLBACK, FOR, linkName, pricePostOf, pricePosts, priceText } from "../marketingWords.js";
import { qrSvg } from "../qr.js";
import { letterButton as press } from "./lettersUi.js";

export const SIZES = Object.freeze([
  { id: "story", words: "Story", width: 1080, height: 1920 }, { id: "post", words: "Post", width: 1080, height: 1080 }, { id: "wide", words: "Facebook, LinkedIn and Google", width: 1200, height: 628 },
]);
/** A business card, 3.5 by 2 inches, sharp enough for a print shop. */
const CARD = Object.freeze([{ id: "card", words: "Card, 3.5 by 2 inches", width: 1400, height: 800 }]);
const INK = "#1f1e1b";
const PAPER = "#ffffff";
const COLOURS = [["apricot", "Apricot"], ["mint", "Mint"], ["sky", "Blue"], ["lilac", "Lilac"], ["paper", "Paper"]];
const LOGO = "M7 2.5a4.5 4.5 0 1 0 0 9a4.5 4.5 0 1 0 0-9zM17 2.5a4.5 4.5 0 1 0 0 9a4.5 4.5 0 1 0 0-9zM6.5 12h11a4 4 0 0 1 4 4v2a4 4 0 0 1-4 4h-11a4 4 0 0 1-4-4v-2a4 4 0 0 1 4-4z";
const face = (weight, size) => `${weight} ${Math.round(size)}px Archivo, "Helvetica Neue", Arial, sans-serif`;

const kept = new Map();
export const loadPicture = (src) => kept.get(src) ?? (kept.set(src, new Promise((resolve, reject) => { const img = new Image(); img.onload = () => resolve(img); img.onerror = () => { kept.delete(src); reject(new Error("That picture couldn’t be read.")); }; img.src = src; })), kept.get(src));

/** Splits words into lines no wider than `width`. */
export function linesOf(ctx, words, width) {
  const lines = [];
  for (const word of String(words).split(/\s+/).filter(Boolean)) {
    const next = lines.length ? `${lines[lines.length - 1]} ${word}` : word;
    if (lines.length && ctx.measureText(next).width <= width) lines[lines.length - 1] = next; else lines.push(word);
  }
  return lines;
}
/** The same number of lines, as even as they go, so no word is left alone on the last one. */
function evenLines(ctx, words, width) {
  const lines = linesOf(ctx, words, width);
  for (let narrower = width * 0.97; narrower > width * 0.5; narrower -= width * 0.03) {
    const next = linesOf(ctx, words, narrower);
    if (next.length > lines.length || next.some((line) => ctx.measureText(line).width > narrower)) break;
    lines.splice(0, lines.length, ...next);
  }
  return lines;
}
/** The largest size, from `most` down, at which the words fit in the box. */
function fitted(ctx, words, width, height, most) {
  for (let size = most; ; size -= 3) {
    ctx.font = face(600, size);
    ctx.letterSpacing = `${-0.045 * size}px`;
    const lines = linesOf(ctx, words, width);
    if (size <= 26 || (lines.length * size <= height && lines.every((line) => ctx.measureText(line).width <= width))) return { size, lines };
  }
}

const brand = (ctx, x, y, size) => {
  ctx.save(); ctx.translate(x, y); ctx.scale(size / 24, size / 24); ctx.fill(new Path2D(LOGO)); ctx.restore();
  ctx.font = face(700, size * 0.92); ctx.letterSpacing = `${-0.035 * size}px`;
  ctx.fillText("Colophon", x + size * 1.28, y + size * 0.83);
};
/** Lines of ordinary words from `y` down; answers where the next thing can start. */
function para(ctx, words, x, y, width, size, weight = 500) {
  ctx.font = face(weight, size); ctx.letterSpacing = "0px";
  const lines = evenLines(ctx, words, width);
  lines.forEach((line, i) => ctx.fillText(line, x, y + size * (0.85 + i * 1.25)));
  return y + lines.length * size * 1.25;
}

/** The fair card: black, the price in white and the code of its link. `image` is the code. */
function drawCard(canvas, size, what) {
  canvas.width = size.width; canvas.height = size.height;
  const ctx = canvas.getContext("2d");
  const pad = 84, code = 250;
  ctx.fillStyle = INK; ctx.fillRect(0, 0, size.width, size.height);
  ctx.fillStyle = PAPER; ctx.textBaseline = "alphabetic";
  const { size: type } = fitted(ctx, what.say, size.width - pad * 2, 330, 104);
  const lines = evenLines(ctx, what.say, size.width - pad * 2);
  lines.forEach((line, i) => ctx.fillText(line, pad, pad + type * (0.84 + i * 1.02)));
  const low = size.height - pad;
  brand(ctx, pad, low - 58, 58);
  para(ctx, what.under, pad, low - 168, 640, 38);
  ctx.beginPath(); ctx.roundRect(size.width - pad - code, low - code, code, code, 28); ctx.fill();
  if (what.image) { ctx.imageSmoothingEnabled = false; ctx.drawImage(what.image, size.width - pad - code + 18, low - code + 18, code - 36, code - 36); }
}

/** A price post: the words on top, then its one big number or two equal bars at the bottom, with a drawing where there is room. */
function drawPrice(canvas, size, what) {
  canvas.width = size.width; canvas.height = size.height;
  const ctx = canvas.getContext("2d");
  const { width: w, height: h } = size;
  const wide = size.id === "wide", tall = size.id === "story";
  const pad = wide ? 58 : tall ? 80 : 68;
  ctx.fillStyle = TINTS[what.tint]; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = INK; ctx.textBaseline = "alphabetic";
  const top = tall ? 220 : pad;
  const logo = wide ? 34 : tall ? 54 : 46;
  brand(ctx, pad, top, logo);
  const from = top + logo + (wide ? 34 : tall ? 60 : 44);
  const column = wide ? w * 0.42 - pad : w - pad * 2;
  const { size: type } = fitted(ctx, what.say, column, wide ? h - from - pad : tall ? 380 : 230, wide ? 76 : tall ? 118 : 98);
  const lines = evenLines(ctx, what.say, column);
  lines.forEach((line, i) => ctx.fillText(line, pad, from + type * (0.84 + i * 1.02)));
  const said = from + lines.length * type * 1.02;

  let low = h - (tall ? 260 : pad);
  if (tall) {
    ctx.font = face(600, 44); ctx.letterSpacing = "-0.8px";
    const long = ctx.measureText(what.button).width + 96;
    ctx.beginPath(); ctx.roundRect(pad, low - 108, long, 108, 54); ctx.fill();
    ctx.fillStyle = PAPER; ctx.fillText(what.button, pad + 48, low - 38); ctx.fillStyle = INK;
    low -= 172;
  }
  const x = wide ? w * 0.46 : pad;
  const room = w - pad - x;
  if (what.bars) {
    const gap = 14;
    const height = wide ? (h - pad * 2 - gap) / 2 : tall ? 300 : 236;
    what.bars.forEach(([name, amount], i) => {
      const y = low - height * (2 - i) - gap * (1 - i);
      ctx.fillStyle = i ? INK : PAPER;
      ctx.beginPath(); ctx.roundRect(x, y, room, height, 36); ctx.fill();
      ctx.fillStyle = i ? PAPER : INK;
      para(ctx, name, x + 40, y + 36, room - 80, wide ? 32 : tall ? 48 : 42, 600);
      ctx.font = face(600, height * 0.5); ctx.letterSpacing = `${-0.055 * height * 0.5}px`;
      ctx.fillText(amount, x + 36, y + height - 38);
    });
    return;
  }
  // The line under the number first, so the number sits on top of it however many lines it takes.
  const small = wide ? 34 : tall ? 54 : 46;
  ctx.font = face(500, small); ctx.letterSpacing = "0px";
  const under = linesOf(ctx, what.under, room).length * small * 1.25;
  para(ctx, what.under, x, low - under, room, small);
  let big = wide ? 250 : tall ? 390 : 320;
  const fits = (size) => { ctx.font = face(600, size); ctx.letterSpacing = `${-0.06 * size}px`; return ctx.measureText(what.num).width; };
  while (big > 60 && fits(big) > room) big -= 6;
  const base = low - under - (wide ? 30 : 40);
  ctx.fillText(what.num, x - big * 0.04, base);
  const free = { y: wide ? pad : said + 40, h: base - big * 0.76 - (wide ? pad : said + 40) - 30 };
  if (what.image && free.h > 170) {
    const scale = Math.min(room / what.image.width, free.h / what.image.height);
    const [dw, dh] = [what.image.width * scale, what.image.height * scale];
    ctx.drawImage(what.image, w - pad - dw, free.y + (free.h - dh) / 2, dw, dh);
  }
}

/** Draws one picture. `what` is { say, tint, image, art (a drawing, not a website), foot (who said it), button }. */
export function drawPost(canvas, size, what) {
  canvas.width = size.width; canvas.height = size.height;
  const ctx = canvas.getContext("2d");
  const { width: w, height: h } = size;
  const wide = size.id === "wide", tall = size.id === "story";
  const pad = wide ? 58 : tall ? 80 : 68;
  ctx.fillStyle = TINTS[what.tint]; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = INK; ctx.textBaseline = "alphabetic";

  // A story keeps clear of what the phone itself puts at the top and bottom.
  const top = tall ? 220 : pad;
  const logo = wide ? 34 : tall ? 54 : 46;
  ctx.save(); ctx.translate(pad, top); ctx.scale(logo / 24, logo / 24); ctx.fill(new Path2D(LOGO)); ctx.restore();
  ctx.font = face(700, logo * 0.92); ctx.letterSpacing = `${-0.035 * logo}px`;
  ctx.fillText("Colophon", pad + logo * 1.28, top + logo * 0.83);

  const column = wide ? w * 0.47 - pad : w - pad * 2;
  const from = top + logo + (wide ? 34 : tall ? 60 : 40);
  const foot = what.foot ? (wide ? 26 : 36) : 0;
  const space = wide ? h - from - pad - (foot ? foot + 26 : 0) : tall ? 470 : what.foot ? 330 : 300;
  const { size: type, lines } = fitted(ctx, what.say, column, space, wide ? 84 : tall ? 142 : 118);
  lines.forEach((line, i) => ctx.fillText(line, pad, from + type * (0.84 + i)));
  let below = from + lines.length * type;
  if (foot) { ctx.font = face(500, foot); ctx.letterSpacing = "0px"; const names = linesOf(ctx, what.foot, column); const at = wide ? h - pad - (names.length - 1) * foot * 1.25 : below + foot * 1.5; names.forEach((line, i) => ctx.fillText(line, pad, at + i * foot * 1.25)); below += foot * (1.1 + names.length * 1.25); }
  if (tall && what.button) {
    ctx.font = face(600, 44); ctx.letterSpacing = "-0.8px";
    const long = ctx.measureText(what.button).width + 96;
    ctx.beginPath(); ctx.roundRect(pad, below + 44, long, 108, 54); ctx.fill();
    ctx.fillStyle = PAPER; ctx.fillText(what.button, pad + 48, below + 44 + 70); ctx.fillStyle = INK;
    below += 152;
  }
  if (!what.image) return;

  const box = wide ? { x: w * 0.5, y: pad, w: w * 0.5, h: h - pad } : { x: pad, y: below + (tall ? 76 : 52), w: w - pad * 2 };
  if (!wide) box.h = h - box.y;
  const { width: iw, height: ih } = what.image;
  if (what.art) {
    const scale = Math.min(box.w / iw, (box.h - (wide ? pad : tall ? 200 : pad)) / ih);
    const dw = iw * scale, dh = ih * scale;
    ctx.drawImage(what.image, box.x + (box.w - (wide ? pad : 0) - dw) / 2, box.y + (box.h - (wide ? pad : tall ? 200 : pad) - dh) / 2, dw, dh);
    return;
  }
  // A website runs off the edge of the picture, so it reads as a page that goes on.
  // Too tall a space for all of it: it keeps its left edge, where its words start, and runs off the right side too.
  const side = wide || box.h / ih > (box.w / iw) * 1.03;
  if (side && !wide) box.w = w - box.x;
  const scale = Math.max(box.w / iw, box.h / ih);
  const sw = box.w / scale, sh = box.h / scale;
  const round = side ? [30, 0, 0, 0] : [36, 36, 0, 0];
  ctx.save(); ctx.beginPath(); ctx.roundRect(box.x, box.y, box.w, box.h, round); ctx.clip();
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(what.image, side ? 0 : (iw - sw) / 2, 0, sw, sh, box.x, box.y, box.w, box.h);
  ctx.restore();
}

const save = (blob, name) => { const link = document.createElement("a"); link.href = URL.createObjectURL(blob); link.download = name; link.click(); setTimeout(() => URL.revokeObjectURL(link.href), 20_000); };

/** The maker. `start` is a campaign's id, "story-<shop>" or "". Everything chosen stays on the page until it is left. */
export function buildPostMaker({ el, view, start, say, onLink = null }) {
  const story = view.stories.find((s) => s.state === "yes" && start === `story-${s.shopId}`) ?? null;
  const first = view.campaigns.find((c) => c.id === start) ?? (story ? null : view.campaigns.find((c) => c.running) ?? null);
  const audienceOf = (c) => FOR.find((one) => one.id === c?.audience) ?? FALLBACK;
  // The large pictures of the websites (waitlist/pictures) stay sharp on a story; a style of its own has only the small one.
  const sites = view.starters.map((s) => ({ id: s.id, name: s.name, src: `/waitlist/pictures/website-${s.id}.webp`, thumb: pictureOf({ starter: s.id, style: s.styles[0]?.id })?.src }));
  const mine = story ? [{ id: "story", name: `${ownerOf(story.name)} website`, src: story.picture ?? pictureOf(story.website)?.src, thumb: story.picture ?? pictureOf(story.website)?.src }].filter((s) => s.src) : [];
  const now = { say: story ? `“${story.words}”` : audienceOf(first).ad, typed: false, tint: story ? "mint" : "apricot", campaign: first?.id ?? "", picture: null, art: false, price: null };
  const prices = pricePosts(view.growth.feeCents, view.growth.currency);
  now.price = story ? null : prices.find((p) => p.id === (pricePostOf(first && start ? first : { id: start }))) ?? null;
  if (now.price) { now.say = now.price.say; now.tint = now.price.tint; }
  const siteFor = (c) => sites.find((s) => s.id === (c?.starter ?? "")) ?? sites[0];
  now.picture = mine[0] ?? siteFor(first);

  const line = el("textarea", { className: "rp-textarea", rows: 3, maxLength: story ? 230 : 90, value: now.say, id: "post-say" });
  const pictures = el("div", { className: "cr-mk-picks", role: "group", ariaLabel: "Picture" });
  const colours = el("div", { className: "cr-mk-dots", role: "group", ariaLabel: "Colour" });
  const campaign = el("select", { className: "rp-select", id: "post-campaign" }, el("option", { value: "", textContent: "None, just the website" }), ...view.campaigns.map((c) => el("option", { value: c.id, textContent: c.title, selected: c.id === now.campaign })));
  const kinds = el("div", { className: "cr-mk-kinds", role: "group", ariaLabel: "Show" });
  const boardsOf = (sizes) => sizes.map((size) => ({ size, canvas: el("canvas", { width: size.width, height: size.height, role: "img" }) }));
  const posts = boardsOf(SIZES), cards = boardsOf(CARD);
  const boards = () => (now.price?.card ? cards : posts);
  const shown = el("section", { className: "cr-tile cr-mk-canvas", ariaLabel: "Your pictures" });

  let turn = 0;
  async function draw() {
    const mineTurn = (turn += 1);
    const said = line.value.trim() || now.price?.say || audienceOf(null).ad;
    const { price } = now;
    // The days somebody who comes by this campaign's link gets, or the usual ones.
    const from = view.campaigns.find((c) => c.id === now.campaign && c.running);
    const days = Math.max(from?.trialDays ?? 0, view.trialDays ?? 14);
    const free = days ? `Try it free for ${days} days` : "Start your shop";
    const src = price ? (price.card ? `data:image/svg+xml,${encodeURIComponent(qrSvg(link()).replace("<svg ", '<svg width="640" height="640" '))}` : price.art ? artSrc(price.art, now.tint) : "") : now.art ? artSrc(now.art, now.tint) : now.picture?.src;
    await Promise.all([document.fonts?.load(face(600, 100), said), document.fonts?.load(face(700, 50), "Colophon")]).catch(() => {});
    let image = src ? await loadPicture(src).catch(() => null) : null;
    if (!image && !price && !now.art && now.picture?.thumb) image = await loadPicture(now.picture.thumb).catch(() => null);
    if (mineTurn !== turn) return;
    for (const { size, canvas } of boards()) {
      if (price) (price.card ? drawCard : drawPrice)(canvas, size, { ...price, say: said, tint: now.tint, image, button: free });
      else drawPost(canvas, size, { say: said, tint: now.tint, image, art: Boolean(now.art), foot: story ? [story.person, story.name].filter(Boolean).join(", ") : "", button: story ? "" : free });
      canvas.setAttribute("aria-label", `${size.words}: ${[said, price?.num, ...(price?.bars ?? []).flat(), price?.under].filter(Boolean).join(" ")}`);
    }
  }
  /** Websites, drawings or the price: the price has its own words, so typed ones are only kept within a kind. */
  function setKind(kind) {
    const was = now.price;
    now.price = kind === "price" ? now.price ?? prices[0] : null;
    now.art = kind === "art" ? now.art || "store" : false;
    if (now.price && !was) setPrice(now.price);
    if (was && !now.price) { line.value = audienceOf(view.campaigns.find((c) => c.id === now.campaign)).ad; now.typed = false; now.tint = "apricot"; }
  }
  /** One of the ready posts, with its own campaign when it has one. */
  function setPrice(post) {
    now.price = post; now.tint = post.tint; now.typed = false; line.value = post.say;
    const own = view.campaigns.find((c) => pricePostOf(c) === post.id && c.running);
    now.campaign = own?.id ?? "";
    campaign.value = now.campaign;
  }
  function choose() {
    const kind = now.price ? "price" : now.art ? "art" : "site";
    const pressed = (b, work) => { b.addEventListener("click", () => { work(); choose(); draw(); }); return b; };
    kinds.replaceChildren(...[["site", "Websites"], ["art", "Drawings"], ...(story ? [] : [["price", "Prices"]])].map(([id, words]) => pressed(el("button", { type: "button", ariaPressed: String(id === kind), textContent: words }), () => setKind(id))));
    kinds.dataset.count = String(kinds.childElementCount);
    pictures.dataset.kind = kind;
    const at = pictures.scrollTop;
    if (kind === "price") pictures.replaceChildren(...prices.map((p) => pressed(el("button", { type: "button", ariaPressed: String(p === now.price), dataset: { tint: p.tint } }, el("b", { textContent: p.num ?? p.bars?.[0][1] ?? "Card" }), el("span", { textContent: p.name })), () => setPrice(p))));
    else {
      const drawings = kind === "art";
      const list = drawings ? ARTWORK.map((a) => ({ id: a.id, name: a.name, thumb: artSrc(a.id, now.tint) })) : [...mine, ...sites];
      pictures.replaceChildren(...list.map((p) => pressed(el("button", { type: "button", ariaPressed: String(drawings ? p.id === now.art : p.id === now.picture?.id), title: p.name, ariaLabel: p.name, dataset: drawings ? { tint: now.tint } : {} }, el("img", { src: p.thumb ?? p.src, alt: "", loading: "lazy" })), () => { if (drawings) now.art = p.id; else now.picture = p; })));
    }
    pictures.scrollTop = at;
    colours.replaceChildren(...COLOURS.map(([id, words]) => pressed(el("button", { type: "button", ariaPressed: String(id === now.tint), ariaLabel: words, title: words, dataset: { tint: id } }), () => { now.tint = id; })));
    colourRow.hidden = Boolean(now.price?.card);
    all.textContent = now.price?.card ? "Save the card" : "Save all three pictures";
    ownLink.hidden = !(now.price && onLink) || Boolean(now.campaign);
    shown.replaceChildren(...boards().map((b) => {
      const save1 = el("button", { type: "button", className: "cr-link-btn", textContent: "Save" });
      save1.setAttribute("aria-label", `Save ${b.size.words}`);
      save1.addEventListener("click", () => one(b));
      return el("figure", { dataset: { size: b.size.id } }, b.canvas, el("figcaption", {}, el("span", { textContent: b.size.words }), save1));
    }), ...(now.price?.card ? [el("div", { className: "cr-mk-aloud" }, el("h2", { textContent: "Say it out loud" }), el("p", { textContent: now.price.aloud }))] : []));
  }
  line.addEventListener("input", () => { now.typed = true; draw(); });
  campaign.addEventListener("change", () => {
    now.campaign = campaign.value;
    const picked = view.campaigns.find((c) => c.id === now.campaign);
    if (picked && !story && !now.price) { if (!now.typed) line.value = audienceOf(picked).ad; now.picture = siteFor(picked); }
    choose(); draw();
  });
  const link = () => view.campaigns.find((c) => c.id === now.campaign)?.link ?? (now.price ? `${view.site}/pricing` : view.site);
  const blobOf = (canvas) => new Promise((resolve) => { canvas.toBlob(resolve, "image/png"); });
  const nameOf = (size) => `${now.campaign || now.price?.id || (story ? linkName(story.name) : "colophon")}-${size.id}.png`;
  const one = async ({ size, canvas }) => save(await blobOf(canvas), nameOf(size));
  const all = press({ el }, "Save all three pictures", "ink", async () => { for (const b of boards()) { await one(b); await new Promise((r) => { setTimeout(r, 350); }); } say(now.price?.card ? "Card saved." : "Three pictures saved."); });
  const copy = press({ el }, "Copy the words and link", "outline", async () => { try { await navigator.clipboard.writeText(`${now.price ? priceText(now.price, line.value.trim() || now.price.say) : line.value.trim()}\n${link()}`); say("Copied."); } catch { say(link()); } });

  const ownLink = press({ el }, "Give it its own link", "outline", () => onLink(now.price));
  const field = (words, control, id = null) => el("div", { className: "cr-mk-field" }, id ? el("label", { className: "rp-label", htmlFor: id, textContent: words }) : el("span", { className: "rp-label", textContent: words }), control);
  const colourRow = field("Colour", colours);
  choose();
  draw();
  return [el("div", { className: "cr-mk-maker" },
    el("section", { className: "cr-tile cr-mk-form", ariaLabel: "What it shows" }, field(story ? "In their words" : "Say", line, "post-say"), el("div", { className: "cr-mk-field" }, kinds, pictures), colourRow, view.campaigns.length ? field("For the campaign", campaign, "post-campaign") : null, el("div", { className: "cr-mk-saves" }, all, copy, ownLink)),
    shown)];
}
