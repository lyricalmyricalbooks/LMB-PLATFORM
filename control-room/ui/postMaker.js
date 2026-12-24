// Marketing › Posts and ads: one line, one picture and one colour become three pictures, a story, a post and a wide one for
// Facebook, LinkedIn and Google. Drawn on the page itself, so nothing is uploaded and nothing costs anything. The person
// saves them and posts or places them themselves.
import { ARTWORK, TINTS, artSrc } from "../artwork.js";
import { pictureOf } from "../shopPicture.js";
import { FALLBACK, FOR, linkName } from "../marketingWords.js";
import { letterButton as press } from "./lettersUi.js";

export const SIZES = Object.freeze([
  { id: "story", words: "Story", width: 1080, height: 1920 }, { id: "post", words: "Post", width: 1080, height: 1080 }, { id: "wide", words: "Facebook, LinkedIn and Google", width: 1200, height: 628 },
]);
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
/** The largest size, from `most` down, at which the words fit in the box. */
function fitted(ctx, words, width, height, most) {
  for (let size = most; ; size -= 3) {
    ctx.font = face(600, size);
    ctx.letterSpacing = `${-0.045 * size}px`;
    const lines = linesOf(ctx, words, width);
    if (size <= 26 || (lines.length * size <= height && lines.every((line) => ctx.measureText(line).width <= width))) return { size, lines };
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
export function buildPostMaker({ el, view, start, say }) {
  const story = view.stories.find((s) => s.state === "yes" && start === `story-${s.shopId}`) ?? null;
  const first = view.campaigns.find((c) => c.id === start) ?? (story ? null : view.campaigns.find((c) => c.running) ?? null);
  const audienceOf = (c) => FOR.find((one) => one.id === c?.audience) ?? FALLBACK;
  // The large pictures of the websites (waitlist/pictures) stay sharp on a story; a style of its own has only the small one.
  const sites = view.starters.map((s) => ({ id: s.id, name: s.name, src: `/waitlist/pictures/website-${s.id}.webp`, thumb: pictureOf({ starter: s.id, style: s.styles[0]?.id })?.src }));
  const mine = story ? [{ id: "story", name: `${story.name}’s website`, src: story.picture ?? pictureOf(story.website)?.src, thumb: story.picture ?? pictureOf(story.website)?.src }].filter((s) => s.src) : [];
  const now = { say: story ? `“${story.words}”` : audienceOf(first).ad, typed: false, tint: story ? "mint" : "apricot", campaign: first?.id ?? "", picture: null, art: false };
  const siteFor = (c) => sites.find((s) => s.id === (c?.starter ?? "")) ?? sites[0];
  now.picture = mine[0] ?? siteFor(first);

  const line = el("textarea", { className: "rp-textarea", rows: 3, maxLength: story ? 230 : 90, value: now.say, id: "post-say" });
  const pictures = el("div", { className: "cr-mk-picks", role: "group", ariaLabel: "Picture" });
  const colours = el("div", { className: "cr-mk-dots", role: "group", ariaLabel: "Colour" });
  const campaign = el("select", { className: "rp-select", id: "post-campaign" }, el("option", { value: "", textContent: "None, just the website" }), ...view.campaigns.map((c) => el("option", { value: c.id, textContent: c.title, selected: c.id === now.campaign })));
  const kinds = el("div", { className: "cr-mk-kinds", role: "group", ariaLabel: "Show" });
  const boards = SIZES.map((size) => ({ size, canvas: el("canvas", { width: size.width, height: size.height, role: "img" }) }));

  let turn = 0;
  async function draw() {
    const mineTurn = (turn += 1);
    const said = line.value.trim() || audienceOf(null).ad;
    const src = now.art ? artSrc(now.art, now.tint) : now.picture?.src;
    await Promise.all([document.fonts?.load(face(600, 100), said), document.fonts?.load(face(700, 50), "Colophon")]).catch(() => {});
    let image = src ? await loadPicture(src).catch(() => null) : null;
    if (!image && !now.art && now.picture?.thumb) image = await loadPicture(now.picture.thumb).catch(() => null);
    if (mineTurn !== turn) return;
    for (const { size, canvas } of boards) {
      drawPost(canvas, size, { say: said, tint: now.tint, image, art: Boolean(now.art), foot: story ? [story.person, story.name].filter(Boolean).join(", ") : "", button: story ? "" : "Try it free for 14 days" });
      canvas.setAttribute("aria-label", `${size.words}: ${said}`);
    }
  }
  function choose() {
    const drawings = Boolean(now.art);
    kinds.replaceChildren(...[[false, "Websites"], [true, "Drawings"]].map(([on, words]) => { const b = el("button", { type: "button", ariaPressed: String(on === drawings), textContent: words }); b.addEventListener("click", () => { now.art = on ? now.art || "store" : false; choose(); draw(); }); return b; }));
    pictures.dataset.kind = drawings ? "art" : "site";
    const list = drawings ? ARTWORK.map((a) => ({ id: a.id, name: a.name, thumb: artSrc(a.id, now.tint) })) : [...mine, ...sites];
    pictures.replaceChildren(...list.map((p) => { const on = drawings ? p.id === now.art : p.id === now.picture?.id; const b = el("button", { type: "button", ariaPressed: String(on), title: p.name, ariaLabel: p.name, dataset: drawings ? { tint: now.tint } : {} }, el("img", { src: p.thumb ?? p.src, alt: "", loading: "lazy" })); b.addEventListener("click", () => { if (drawings) now.art = p.id; else now.picture = p; const at = pictures.scrollTop; choose(); pictures.scrollTop = at; draw(); }); return b; }));
    colours.replaceChildren(...COLOURS.map(([id, words]) => { const b = el("button", { type: "button", ariaPressed: String(id === now.tint), ariaLabel: words, title: words, dataset: { tint: id } }); b.addEventListener("click", () => { now.tint = id; choose(); draw(); }); return b; }));
  }
  line.addEventListener("input", () => { now.typed = true; draw(); });
  campaign.addEventListener("change", () => {
    now.campaign = campaign.value;
    const picked = view.campaigns.find((c) => c.id === now.campaign);
    if (picked && !story) { if (!now.typed) line.value = audienceOf(picked).ad; now.picture = siteFor(picked); }
    choose(); draw();
  });
  const link = () => view.campaigns.find((c) => c.id === now.campaign)?.link ?? view.site;
  const blobOf = (canvas) => new Promise((resolve) => { canvas.toBlob(resolve, "image/png"); });
  const nameOf = (size) => `${now.campaign || (story ? linkName(story.name) : "colophon")}-${size.id}.png`;
  const one = async ({ size, canvas }) => save(await blobOf(canvas), nameOf(size));
  const all = press({ el }, "Save all three pictures", "ink", async () => { for (const b of boards) { await one(b); await new Promise((r) => { setTimeout(r, 350); }); } say("Three pictures saved."); });
  const copy = press({ el }, "Copy the words and link", "outline", async () => { try { await navigator.clipboard.writeText(`${line.value.trim()}\n${link()}`); say("Copied."); } catch { say(link()); } });

  choose();
  draw();
  const field = (words, control, id = null) => el("div", { className: "cr-mk-field" }, id ? el("label", { className: "rp-label", htmlFor: id, textContent: words }) : el("span", { className: "rp-label", textContent: words }), control);
  return [el("div", { className: "cr-mk-maker" },
    el("section", { className: "cr-tile cr-mk-form", ariaLabel: "What it shows" }, field(story ? "In their words" : "Say", line, "post-say"), el("div", { className: "cr-mk-field" }, kinds, pictures), field("Colour", colours), view.campaigns.length ? field("For the campaign", campaign, "post-campaign") : null, el("div", { className: "cr-mk-saves" }, all, copy)),
    el("section", { className: "cr-tile cr-mk-canvas", ariaLabel: "Your pictures" }, ...boards.map((b) => { const save1 = el("button", { type: "button", className: "cr-link-btn", textContent: "Save" }); save1.setAttribute("aria-label", `Save ${b.size.words}`); save1.addEventListener("click", () => one(b)); return el("figure", { dataset: { size: b.size.id } }, b.canvas, el("figcaption", {}, el("span", { textContent: b.size.words }), save1)); })))];
}
