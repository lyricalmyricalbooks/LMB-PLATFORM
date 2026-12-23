// GENERATED from services/moving/words.js by services/moving/sync.mjs. Edit the source, never this copy.
// The words and pictures of another site's page, made plain: entities decoded, tags out, invisible characters gone, and a
// photo's address turned into its large version. Shared by every old-shop reader in this folder.

const NAMED = {
  nbsp: " ", quot: '"', apos: "'", lt: "<", gt: ">", ldquo: "“", rdquo: "”", bdquo: "„", lsquo: "‘", rsquo: "’", sbquo: "‚", laquo: "«", raquo: "»", ndash: "–", mdash: "—", hellip: "…",
  bull: "•", middot: "·", copy: "©", reg: "®", trade: "™", deg: "°", times: "×", frac12: "½", frac14: "¼", frac34: "¾", eacute: "é", egrave: "è", ecirc: "ê", euml: "ë", agrave: "à", acirc: "â",
  auml: "ä", aacute: "á", aring: "å", ccedil: "ç", icirc: "î", iuml: "ï", iacute: "í", ocirc: "ô", ouml: "ö", oacute: "ó", oslash: "ø", ugrave: "ù", ucirc: "û", uuml: "ü", uacute: "ú", ntilde: "ñ",
  szlig: "ß", aelig: "æ", oelig: "œ", pound: "£", euro: "€", yen: "¥", cent: "¢", sect: "§", shy: "", zwnj: "", zwj: "", ensp: " ", emsp: " ", thinsp: " ",
  Eacute: "É", Egrave: "È", Agrave: "À", Ccedil: "Ç", Ouml: "Ö", Uuml: "Ü", Auml: "Ä", Oslash: "Ø", Aring: "Å", Ntilde: "Ñ",
};
const safeChar = (n) => (n > 0 && n < 0x110000 && !(n >= 0xd800 && n < 0xe000) ? String.fromCodePoint(n) : "");
export const decode = (s) => String(s ?? "").replace(/&(?:#(\d{1,7})|#x([0-9a-f]{1,6})|([a-z][a-z0-9]{1,8}));/gi, (all, n, x, name) => {
  if (n) return safeChar(Number(n));
  if (x) return safeChar(parseInt(x, 16));
  return NAMED[name] ?? NAMED[name.toLowerCase()] ?? all;
}).replace(/&amp;/gi, "&");

/** Characters nobody sees: a heading made only of these is an empty heading. */
const UNSEEN = /[\u200b-\u200f\u2028-\u202e\u2060\ufeff\u00ad]/g;

/** Plain text from HTML or text: tags out, entities decoded, spaces folded. */
export const plainText = (s) => decode(String(s ?? "").replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ").replace(/<br\s*\/?>|<\/p>|<\/li>/gi, "\n").replace(/<[^>]*>/g, " "))
  .replace(UNSEEN, "").replace(/[ \t\f\v\u00a0]+/g, " ").replace(/\s*\n\s*/g, "\n").trim();

export const escapeHtml = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/**
 * The large version of a photo whose address asks for a small one. Shop builders put the size in the address, so a page
 * shows "…/v1/fit/w_500…" or "?format=300w" while the owner's own large photo is right behind it.
 */
export function largePhoto(url) {
  let u;
  try { u = new URL(url); } catch { return url; }
  const sized = /^(\/media\/[^/]+)\/v1\/(?:fit|fill|crop)\/.+?(\.[a-z]{3,4})?$/i.exec(u.pathname);
  if (/(^|\.)wixstatic\.com$/.test(u.hostname) && sized) {
    const kind = /\.(jpe?g|png|webp|gif)$/i.exec(sized[1])?.[0] || sized[2] || ".jpg";
    return `https://${u.hostname}${sized[1]}/v1/fit/w_2000,h_2000,q_90/file${kind}`;
  }
  if (/(^|\.)squarespace(-cdn)?\.com$/.test(u.hostname) && /^\d+w$|^original$/.test(u.searchParams.get("format") || "")) { u.searchParams.set("format", "2500w"); return u.href; }
  return url;
}
