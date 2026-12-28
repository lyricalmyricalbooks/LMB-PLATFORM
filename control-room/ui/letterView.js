// One email to shops as the owner sees it, drawn on the page in the same shapes as services/email/letterParts.js: for
// the small pictures on Emails and news, and for the writer, which makes the words in it editable. The email is light by
// day and by night, like the real one.
import { artSrc } from "../artwork.js";
import { personal } from "../letterWords.js";
import { shopPicture } from "../shopPicture.js";

const art = ({ el }, item, size) => (item.art ? el("img", { className: "cr-epost-art", src: artSrc(item.art, item.tint), alt: "", ...(size ? { width: size } : {}) }) : null);
const chip = ({ el }, id, words) => el("span", { className: "cr-epost-fill", contentEditable: "false", dataset: { fill: id }, title: id === "name" ? "Each owner’s own first name" : "Each shop’s own name", textContent: words });

/** Words with the owner's name and the shop's name as chips in them. */
export function wordsInto({ el }, node, text, shop) {
  node.replaceChildren(...String(text ?? "").split(/(\{name\}|\{shop\})/).filter(Boolean).map((part) => (part === "{name}" ? chip({ el }, "name", shop?.owner || "their name") : part === "{shop}" ? chip({ el }, "shop", shop?.name || "their shop") : part)));
  return node;
}
/** The words back out of an edited box, chips as {name} and {shop}. */
export function wordsFrom(node) {
  let out = "";
  const walk = (at) => {
    for (const child of at.childNodes) {
      if (child.nodeType === 3) out += child.data;
      else if (child.dataset?.fill) out += `{${child.dataset.fill}}`;
      else if (child.nodeName === "BR") out += "\n";
      else { if (/^(DIV|P)$/.test(child.nodeName) && out && !out.endsWith("\n")) out += "\n"; walk(child); }
    }
  };
  walk(node);
  return out.replace(/\u00a0/g, " ").replace(/\n+$/, (end) => end.slice(1));
}

const websiteOf = (shop) => shopPicture({ name: shop?.name, website: shop?.website });
const hint = ({ el }, words) => el("p", { className: "cr-epost-hint", textContent: words });

/**
 * One block. `edit(node, get, set, words)` makes a box of words editable in the writer; without it they are plain.
 * `month` is the number to show for "Their numbers" ({ figure, text }) or null when this shop has none.
 */
export function drawBlock({ el }, block, { shop = null, edit = null, month = null } = {}) {
  const write = (tag, className, get, set, placeholder) => {
    const node = el(tag, { className });
    if (edit) return edit(node, get, set, placeholder);
    node.textContent = personal(get(), { name: shop?.owner ?? "Maya", shop: shop?.name ?? "their shop" });
    return node;
  };
  if (block.kind === "tile") return el("div", { className: "cr-epost-tile", dataset: { tint: block.tint } }, write("b", "cr-epost-title", () => block.title, (v) => { block.title = v; }, "Write the headline"), art({ el }, block));
  if (block.kind === "words") return el("div", { className: "cr-epost-words" }, write("div", "cr-epost-text", () => block.text, (v) => { block.text = v; }, "Write here"));
  if (block.kind === "button") return el("div", { className: "cr-epost-words cr-epost-press" }, write("span", "cr-epost-button", () => block.words, (v) => { block.words = v; }, "Words on it"));
  if (block.kind === "photo") return el("div", { className: "cr-epost-photo" }, block.photo ? el("img", { src: block.src ?? `/n/photo?id=${block.photo}`, alt: block.alt || "" }) : hint({ el }, "Choose a photo"));
  if (block.kind === "ask") return el("div", { className: "cr-epost-words cr-epost-ask" }, write("b", "cr-epost-question", () => block.text, (v) => { block.text = v; }, "Write the question"),
    ...block.answers.map((words, i) => write("span", "cr-epost-answer", () => words, (v) => { block.answers[i] = v; words = v; }, `Answer ${i + 1}`)));
  if (block.kind === "two") return el("div", { className: "cr-epost-two" }, ...block.items.map((item) => el("div", { dataset: { tint: item.tint } }, art({ el }, item),
    write("b", "", () => item.title, (v) => { item.title = v; }, "A few words"), write("p", "", () => item.text, (v) => { item.text = v; }, "One line more"))));
  if (block.kind === "website") return el("div", { className: "cr-epost-own" }, shop && !shop.picture ? hint({ el }, `${shop.name} has no picture of its website yet, so this is left out of its email.`) : websiteOf(shop), write("p", "cr-epost-own-words", () => block.text, (v) => { block.text = v; }, "A line under it, if you like"));
  return el("div", { className: "cr-epost-own" }, shop?.picture || shop?.website ? websiteOf(shop) : null, month
    ? el("div", { className: "cr-epost-figure" }, el("b", { textContent: month.figure }), el("p", { textContent: month.text }))
    : hint({ el }, `${shop?.name ?? "This shop"} had no orders then, so this is left out of its email.`));
}

/** The whole email, small and still. */
export function smallMail({ el }, blocks, shop, month = null) {
  return el("div", { className: "cr-epost", ariaHidden: "true" }, el("span", { className: "cr-epost-brand", textContent: "Colophon" }), ...blocks.map((block) => el("div", { className: "cr-epost-block", dataset: { kind: block.kind } }, drawBlock({ el }, block, { shop, month }))));
}
