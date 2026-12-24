// The emails Julian writes to shops in the control room (control-room/letters.js): "shop-news", which an owner can stop,
// and "shop-notice", a change they must know. The writing is kept as blocks, and this draws them in the Colophon look: a
// coloured tile with the headline and a drawing, white tiles of words with a black button, a photo, two small tiles side
// by side, the shop's own website, and the shop's own number.
//
// `data`: { subject, line (what the inbox shows after the subject), blocks, hello?, stop? }
//   { kind: "tile", title, tint, picture? }          the coloured tile; picture is a drawing from /mail/
//   { kind: "words", text }                          paragraphs, a blank line between them
//   { kind: "photo", src, alt }
//   { kind: "button", words, link }                  sits inside the words above it when there are any
//   { kind: "two", items: [{ title, text, tint, picture? }, …] }
//   { kind: "website", src, text, link? }
//   { kind: "numbers", figure, text, src? }
// Every value is a person's own words or an https address: escaped here, like every other email.
import { BENTO, FONT, FOOT, escapeHtml, pillButton, prose, safeLink } from "./look-parts.js";

export const LETTER_TINTS = Object.freeze({ sky: "#b0dcff", mint: "#a9e8c6", apricot: "#ffcca2", lilac: "#f0c7f9", paper: "#ffffff" });
const tintOf = (tint) => LETTER_TINTS[tint] ?? LETTER_TINTS.sky;
const gap = `<tr><td style="height:10px;line-height:10px;font-size:0">&nbsp;</td></tr>`;
const tile = (colour, inner, padding = "26px 28px") => `<tr><td bgcolor="${colour}" style="background:${colour};border-radius:24px;padding:${padding}">${inner}</td></tr>`;
const p = (words, last) => `<p style="margin:0 0 ${last ? 0 : 14}px;font-family:${FONT};font-size:16px;line-height:1.55;color:${BENTO.ink}">${prose(words)}</p>`;
const big = (words, size = 32) => `<div style="font-family:${FONT};font-size:${size}px;line-height:1.1;font-weight:600;letter-spacing:-0.03em;color:${BENTO.ink}">${escapeHtml(words)}</div>`;
const img = (src, alt, radius, link) => {
  const picture = `<img src="${escapeHtml(safeLink(src))}" alt="${escapeHtml(alt)}" width="560" style="display:block;width:100%;height:auto;border:0;border-radius:${radius}px">`;
  return link ? `<a href="${escapeHtml(safeLink(link))}" style="text-decoration:none">${picture}</a>` : picture;
};
const paragraphs = (text) => String(text ?? "").split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean);

const DRAW = {
  tile: ({ title, tint, picture }) => tile(tintOf(tint), `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td valign="middle">${big(title)}</td>${picture ? `<td valign="middle" align="right" width="156" style="width:156px;padding-left:16px"><img src="${escapeHtml(safeLink(picture))}" alt="" width="140" height="105" style="display:block;border:0;width:140px;height:105px"></td>` : ""}</tr></table>`, "24px 26px"),
  photo: ({ src, alt }) => `<tr><td>${img(src, alt ?? "", 24)}</td></tr>`,
  two: ({ items }) => `<tr><td><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate"><tr>${items.map((item, i) => `${i ? `<td width="10" style="width:10px;font-size:0">&nbsp;</td>` : ""}<td valign="top" width="50%" bgcolor="${tintOf(item.tint)}" style="width:50%;background:${tintOf(item.tint)};border-radius:22px;padding:20px">${item.picture ? `<img src="${escapeHtml(safeLink(item.picture))}" alt="" width="100" height="75" style="display:block;border:0;width:100px;height:75px;margin:0 0 14px">` : ""}<div style="font-family:${FONT};font-size:18px;line-height:1.2;font-weight:600;color:${BENTO.ink}">${escapeHtml(item.title)}</div>${item.text ? `<div style="margin-top:5px;font-family:${FONT};font-size:15px;line-height:1.45;color:#3f3d38">${prose(item.text)}</div>` : ""}</td>`).join("")}</tr></table></td></tr>`,
  website: ({ src, text, link }) => tile(LETTER_TINTS.mint, `${img(src, "", 15, link)}${text ? `<div style="padding:14px 14px 8px;font-family:${FONT};font-size:17px;line-height:1.4;font-weight:500;color:${BENTO.ink}">${prose(text)}</div>` : ""}`, "12px"),
  numbers: ({ figure, text, src }) => tile(LETTER_TINTS.mint, `${src ? img(src, "", 15) : ""}<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td valign="middle" style="padding:16px 0 10px 14px;white-space:nowrap;font-family:${FONT};font-size:52px;line-height:1;font-weight:600;letter-spacing:-0.05em;color:${BENTO.ink}">${escapeHtml(figure)}</td><td valign="middle" width="99%" style="padding:16px 14px 10px 16px;font-family:${FONT};font-size:16px;line-height:1.4;font-weight:500;color:${BENTO.ink}">${escapeHtml(text)}</td></tr></table>`, src ? "12px" : "8px 12px"),
};

const TEXT = {
  tile: (b) => b.title,
  words: (b) => paragraphs(b.text).join("\n\n"),
  button: (b) => `${b.words}: ${safeLink(b.link)}`,
  photo: (b) => b.alt ?? "",
  two: (b) => b.items.map((item) => [item.title, item.text].filter(Boolean).join(": ")).join("\n"),
  website: (b) => b.text ?? "",
  numbers: (b) => `${b.figure} ${b.text}`,
};

/** { subject, text, html } for a letter; `foot` holds the words under it in the reader's language. */
export function letterParts({ subject, line = "", blocks, stop = null }, { stopWords, stays }) {
  if (typeof subject !== "string" || !subject.trim()) throw new Error("a letter needs a subject");
  if (!Array.isArray(blocks) || !blocks.length) throw new Error("a letter needs something in it");
  const rows = [];
  for (let i = 0; i < blocks.length; i += 1) {
    const block = blocks[i];
    if (block.kind === "words" || block.kind === "button") {
      // Words and the buttons right after them share one white tile.
      const words = block.kind === "words" ? paragraphs(block.text) : [];
      const buttons = block.kind === "button" ? [block] : [];
      while (blocks[i + 1]?.kind === "button") buttons.push(blocks[(i += 1)]);
      rows.push(tile(BENTO.tile, `${words.map((w, n) => p(w, n === words.length - 1 && !buttons.length)).join("")}${buttons.length ? `<div style="padding:${words.length ? 6 : 0}px 0 0">${buttons.map((b, n) => pillButton([b.words, b.link], n)).join("")}</div>` : ""}`));
    } else rows.push(DRAW[block.kind](block));
  }
  const text = [...blocks.map((b) => TEXT[b.kind](b)).filter(Boolean), stop ? `${stopWords}: ${safeLink(stop)}` : ""].filter(Boolean).join("\n\n");
  const html = [
    `<div style="background:${BENTO.page};margin:0;padding:0">`,
    `<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${BENTO.page}">${escapeHtml(line)}</div>`,
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${BENTO.page}" style="background:${BENTO.page}"><tr><td align="center" style="padding:28px 12px">`,
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;width:100%;border-collapse:separate">`,
    `<tr><td style="padding:0 4px 12px"><span style="display:inline-block;padding:7px 14px;border-radius:999px;background:${BENTO.ink};color:${BENTO.page};font-family:${FONT};font-size:13px;font-weight:700;letter-spacing:0.01em">Colophon</span></td></tr>`,
    rows.join(gap),
    `<tr><td style="padding:16px 4px 0;font-family:${FONT};font-size:12px;line-height:1.6;color:${BENTO.faint}">${FOOT}${stop ? `<br><a href="${escapeHtml(safeLink(stop))}" style="color:${BENTO.faint};text-decoration:underline">${escapeHtml(stopWords)}</a>. ${escapeHtml(stays)}` : ""}</td></tr>`,
    `</table></td></tr></table></div>`,
  ].join("");
  // One press in the mail app's own Unsubscribe does the same as the link (gmail.js).
  return { subject: subject.trim(), text, html, ...(stop ? { listUnsubscribe: safeLink(stop) } : {}) };
}

const EN = { stopWords: "Stop news like this", stays: "Bills and safety notes still come." };
const FR = { stopWords: "Ne plus recevoir ces nouvelles", stays: "Les factures et les avis de sécurité arrivent toujours." };
export const letterTemplates = { "shop-news": (data) => letterParts(data, EN), "shop-notice": (data) => letterParts({ ...data, stop: null }, EN) };
/** The words are the writer's own French (letters.js sends them); only the foot is ours. */
const inFrench = ({ fr, ...data }) => ({ ...data, ...(fr ?? {}) });
export const letterTemplatesFr = { "shop-news": (data) => letterParts(inFrench(data), FR), "shop-notice": (data) => letterParts({ ...inFrench(data), stop: null }, FR) };
