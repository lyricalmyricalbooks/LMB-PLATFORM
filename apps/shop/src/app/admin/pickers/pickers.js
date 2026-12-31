// GENERATED from shared/pickers/pickers.js by shared/pickers/sync.mjs. Edit the source, never this copy.
// One look for every list, calendar, time list and colour box (design: https://claude.ai/artifact/66hcVuYiKjSkPJdFCTfNdE).
//
// The browser's own controls stay on the page and keep the value, the label, the checks and the page's own code. This
// only opens a panel in place of the browser's: `startPickers()` listens for a press on a <select>, a date or time box, a
// colour box or a box with suggestions, and writes the choice back the way a person would (input, then change). So no page
// has to know about it, and switching it off leaves every page as it was.
//
// On a computer the panel opens beside its box. On a phone it is a sheet from the bottom. It lives in a shadow root next to
// its box: the page's styles can't reach it, and a window that closes on an outside press still counts it as inside.
// No colours of its own: it reads the admin's --rp-* tokens from wherever it opens.

const pad = (n) => String(n).padStart(2, "0");
export const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const fromKey = (k) => { const [y, m, d] = k.split("-").map(Number); const x = new Date(y, m - 1, d); if (y < 100) x.setFullYear(y); return x; };
export const plusDays = (k, n) => { const d = fromKey(k); d.setDate(d.getDate() + n); return dayKey(d); };
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const plain = (s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const clamp = (n, low = 0, high = 1) => Math.max(low, Math.min(high, n));

/* ── Words ──────────────────────────────────────────────────────────── */

const FRENCH = {
  "Close": "Fermer", "Clear": "Effacer", "Type to find": "Écrivez pour trouver", "Nothing called “{x}”": "Rien ne s’appelle « {x} »", "Try fewer letters.": "Essayez moins de lettres.",
  "Suggestions": "Suggestions", "Choose": "Choisir", "Month before": "Mois précédent", "Month after": "Mois suivant", "Today": "Aujourd’hui", "Yesterday": "Hier", "Tomorrow": "Demain",
  "In a week": "Dans une semaine", "In a month": "Dans un mois", "A week ago": "Il y a une semaine", "A month ago": "Il y a un mois", "Type a date": "Écrire une date", "Or type it: Jan 5": "Ou écrivez : 5 janvier",
  "Try it like Jan 5": "Essayez comme 5 janvier", "That day can’t be picked here": "Ce jour ne peut pas être choisi ici", "Time": "Heure", "Type a time": "Écrire une heure", "Or type it: 9:05": "Ou écrivez : 9 h 05", "Try it like 9:05": "Essayez comme 9:05", "That time can’t be picked here": "Cette heure ne peut pas être choisie ici", "Pick a day": "Choisissez un jour", "Set": "Choisir",
  "Shade": "Nuance", "Colour": "Couleur", "Colour code": "Code de couleur", "Your website": "Votre site", "Last used": "Dernières utilisées", "Use {x}": "Choisir {x}",
};

/* ── Lists ──────────────────────────────────────────────────────────── */

/** What a <select> offers, in order: headings, lines and options. An empty "Choose…" that can't be picked is left out. */
export function optionsOf(select) {
  const out = [];
  const add = (o, off) => {
    if (o.hidden || (o.disabled && !o.value)) return;
    out.push({ at: o.index, label: (o.label || o.text || "").trim() || "\u2013", hint: o.dataset.hint || "", also: o.dataset.also || "", off: off || o.disabled, on: o.selected });
  };
  for (const child of select.children) {
    if (child.tagName === "OPTION") add(child, false);
    else if (child.tagName === "HR") out.push({ line: true });
    else if (child.tagName === "OPTGROUP") { out.push({ head: child.label }); for (const o of child.children) if (o.tagName === "OPTION") add(o, child.disabled); }
  }
  return tidy(out);
}
/** A heading only stands over options, and a line only between them. */
const tidy = (rows) => rows.filter((r, i) => !r.head || (rows[i + 1] && !rows[i + 1].head && !rows[i + 1].line)).filter((r, i, all) => !r.line || (i > 0 && i < all.length - 1 && !all[i - 1].line));

/** The rows whose words start with what was typed ("uk" finds United Kingdom), or hold it. "Something else" always stays. */
export function matching(rows, query) {
  const q = plain(query.trim());
  if (!q) return rows;
  const words = q.split(/\s+/);
  const hit = (r) => {
    const all = plain(`${r.label} ${r.also || ""}`).split(/[\s,()/&-]+/).filter(Boolean), first = plain(r.label).split(/[\s-]+/).map((w) => w[0]).join("");
    return words.every((w) => all.some((x) => x.startsWith(w))) || plain(r.label).includes(q) || (q.length > 1 && first.startsWith(q));
  };
  const found = rows.filter((r) => r.head || (!r.line && hit(r)));
  const own = found.some((r) => !r.head) ? [] : rows.filter((r) => /^(something else|other|autre)/i.test(r.label || ""));
  return tidy([...found, ...own]);
}
const marked = (label, query) => {
  const q = plain(query.trim()), at = q ? plain(label).indexOf(q) : -1;
  return at < 0 || plain(label).length !== label.length ? esc(label) : `${esc(label.slice(0, at))}<mark>${esc(label.slice(at, at + q.length))}</mark>${esc(label.slice(at + q.length))}`;
};
/** Lists longer than this get a box to type in. */
const LONG = 12;

/* ── Days and times ─────────────────────────────────────────────────── */

const MONTHS = ["jan", "feb fev", "mar", "apr avr", "may mai", "jun juin", "jul juil", "aug aou", "sep", "oct", "nov", "dec"];
/**
 * "Jan 5", "5 janvier", "Jan 5 27", "2027-01-05" as a day, or null. Without a year it is the next such day, with `back` the last
 * one, and with `near` the closest: an expense's date can be either side of today, and on 10 January "Dec 20" is last month.
 */
export function readDay(words, { back = false, near = false, today = dayKey(new Date()) } = {}) {
  const s = plain(words).trim();
  const real = (y, m, d) => { const x = new Date(y, m, d); return x.getMonth() === m && x.getDate() === d ? dayKey(x) : null; };
  if (/^\d{4}-\d{1,2}-\d{1,2}$/.test(s)) { const [y, m, d] = s.split("-").map(Number); return real(y, m - 1, d); }
  const name = s.match(/[a-z]{3,}/)?.[0], short = s.match(/\d.*?\D(\d{2})$/)?.[1], year = Number(s.match(/\b\d{4}\b/)?.[0]) || (short && 2000 + Number(short)), d = Number(s.match(/\b\d{1,2}(?=\b|st|nd|rd|th|er)/)?.[0]);
  const m = name ? MONTHS.findIndex((x) => x.split(" ").some((p) => name.startsWith(p))) : -1;
  if (m < 0 || !d) return null;
  const now = fromKey(today).getFullYear();
  if (year) return real(year, m, d);
  if (near) {
    const off = (k) => Math.abs(fromKey(k) - fromKey(today));
    return [now, now - 1, now + 1].map((y) => real(y, m, d)).filter(Boolean).sort((a, b) => off(a) - off(b))[0] ?? null;
  }
  const one = real(now, m, d);
  if (one && (back ? one <= today : one >= today)) return one;
  return real(now + (back ? -1 : 1), m, d) || one;
}
/** The quick days a box can take: ahead for something to come, back for something that happened. */
export function quickDays({ min, max, today }) {
  const all = min && min >= today ? [["Today", 0], ["Tomorrow", 1], ["In a week", 7], ["In a month", 30]] : max && max <= today ? [["Today", 0], ["Yesterday", -1], ["A week ago", -7], ["A month ago", -30]] : [["Yesterday", -1], ["Today", 0], ["Tomorrow", 1], ["In a week", 7]];
  return all.filter(([, n]) => { const k = plusDays(today, n); return (!min || k >= min) && (!max || k <= max); }).slice(0, 4);
}
/** The times a box offers: its own step (five minutes or more), or every quarter hour without one, and always the one it has now. */
export function timesFor({ step = 0, min = "", max = "", value = "" } = {}) {
  const every = step >= 60 ? Math.max(5, Math.round(step / 60)) : 15, out = [];
  for (let m = 0; m < 1440; m += every) { const x = `${pad(Math.floor(m / 60))}:${pad(m % 60)}`; if ((!min || x >= min) && (!max || x <= max)) out.push(x); }
  if (/^\d\d:\d\d$/.test(value) && !out.includes(value)) { out.push(value); out.sort(); }
  return out;
}

/** "9:05", "9am", "2:30 pm", "14h30" as a time, or null. With `half` (a 12-hour clock) a bare 1 to 6 means the afternoon. */
export function readTime(words, half = false) {
  const m = /^(\d{1,2})(?:[:h.\s]?(\d{2}))?\s*(?:h|(a|p)\.?m?\.?)?$/.exec(plain(words).trim());
  if (!m) return null;
  let h = Number(m[1]);
  const min = Number(m[2] || 0);
  if (min > 59 || h > 23 || (m[3] && (h < 1 || h > 12))) return null;
  if (m[3]) h = (h % 12) + (m[3] === "p" ? 12 : 0);
  else if (half && h >= 1 && h <= 6 && m[1][0] !== "0") h += 12;
  return `${pad(h)}:${pad(min)}`;
}

/* ── Colours ────────────────────────────────────────────────────────── */

export function hexToHsv(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex).trim()); if (!m) return null;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16) / 255), v = Math.max(r, g, b), c = v - Math.min(r, g, b);
  const h = c === 0 ? 0 : 60 * (v === r ? (g - b) / c : v === g ? 2 + (b - r) / c : 4 + (r - g) / c);
  return { h: (h + 360) % 360, s: v ? c / v : 0, v };
}
export function hsvToHex({ h, s, v }) {
  const f = (n) => { const k = (n + h / 60) % 6; return Math.round((v - v * s * clamp(Math.min(k, 4 - k))) * 255).toString(16).padStart(2, "0"); };
  return `#${f(5)}${f(3)}${f(1)}`;
}

/* ── Where it opens ─────────────────────────────────────────────────── */

const GAP = 8, EDGE = 12, TALL = 480;
/**
 * Under its box, or above when that fits better; never past an edge. A long list scrolls inside. A calendar or a colour
 * box (`whole`) is shown whole: it slides over its own box before it is ever cut.
 */
export function whereTo(a, size, room, whole) {
  const under = room.height - a.bottom - GAP - EDGE, above = a.top - GAP - EDGE;
  const tall = whole ? size.height : Math.min(size.height, TALL);
  const up = tall > under && above > under && (whole ? tall <= above : under < 320);
  const height = whole ? Math.min(tall, room.height - EDGE * 2) : Math.min(tall, Math.max(140, up ? above : under));
  const left = clamp((a.left + a.right) / 2 > room.width / 2 && size.width > a.right - a.left ? a.right - size.width : a.left, EDGE, Math.max(EDGE, room.width - size.width - EDGE));
  const top = up ? a.top - GAP - height : clamp(a.bottom + GAP, EDGE, Math.max(EDGE, room.height - EDGE - height));
  return { left, top, height };
}

/* ── The look ───────────────────────────────────────────────────────── */

const svg = (d, size = 18) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const ICONS = { check: "M20 6 9 17l-5-5", x: "M18 6 6 18M6 6l12 12", left: "m15 18-6-6 6-6", right: "m9 18 6-6-6-6", find: "M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0M21 21l-4.3-4.3" };

const CSS = `
:host{color-scheme:inherit}
*{box-sizing:border-box;min-width:0}
.panel{position:absolute;pointer-events:auto;display:flex;flex-direction:column;width:max-content;min-width:220px;max-width:min(360px,calc(100vw - 24px));overflow:hidden;border:1px solid var(--rp-border);border-radius:14px;background:var(--rp-surface);color:var(--rp-text);box-shadow:var(--rp-shadow-float);font:500 14px/1.3 var(--rp-font-body,system-ui),system-ui,sans-serif;letter-spacing:normal;text-align:start;text-transform:none;animation:drop .14s ease-out;outline:0}
button,input{font:inherit;color:inherit;letter-spacing:inherit}button{cursor:pointer}
svg{display:block;flex:none;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
[hidden]{display:none!important}
@keyframes drop{from{opacity:0;transform:translateY(-6px)}}@keyframes rise{from{transform:translateY(100%)}}@keyframes fade{from{opacity:0}}
.rows{padding:6px;overflow-y:auto;overscroll-behavior:contain;outline:0;flex:0 1 auto;min-height:0}
.row{display:flex;align-items:center;gap:10px;min-height:40px;padding:6px 10px;border-radius:10px;cursor:pointer;outline:0;scroll-margin:8px}
.row:hover,.row:focus,.row[data-at]{background:var(--rp-primary-tint)}
.row:focus-visible{box-shadow:inset 0 0 0 2px var(--rp-focus)}
.row[aria-selected=true]{font-weight:700}
.row[aria-disabled]{cursor:default;color:var(--rp-text-faint);background:none}
.words{flex:1;display:grid;gap:1px;overflow-wrap:anywhere}
.hint{font-size:13px;font-weight:400;color:var(--rp-text-subtle)}
.tick{display:grid;place-items:center;width:22px;height:22px;flex:none;border-radius:50%;background:var(--rp-tile-mint,var(--rp-success-tint));color:var(--rp-text)}.tick svg{stroke-width:3}
.said{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.head{padding:12px 10px 4px;font-size:13px;font-weight:600;color:var(--rp-text-subtle)}.head:first-child{padding-top:6px}
.line{height:1px;margin:6px 10px;background:var(--rp-border)}
mark{background:var(--rp-tile-mint,var(--rp-success-tint));color:inherit;border-radius:3px}
.find{display:flex;align-items:center;gap:10px;min-height:44px;margin:6px 6px 0;padding:0 4px 0 12px;border-radius:10px;background:var(--rp-surface-2);flex:none}
.find:focus-within{box-shadow:inset 0 0 0 2px var(--rp-focus)}
.find input{flex:1;height:44px;padding:0;border:0;background:none;outline:0;font-size:16px;text-overflow:ellipsis}
input::placeholder{color:var(--rp-text-subtle);opacity:1}
.ib{display:grid;place-items:center;width:44px;height:44px;flex:none;padding:0;border:0;border-radius:50%;background:none}.find .ib{width:36px;height:36px}
.ib:hover{background:var(--rp-primary-tint)}.ib:disabled{opacity:.35;cursor:default;background:none}
:is(button,.times,.square,.hue):focus-visible{outline:2px solid var(--rp-focus);outline-offset:1px}
.say{display:grid;gap:4px;padding:14px 10px 12px}.say span{font-size:13px;font-weight:400;color:var(--rp-text-muted)}
.panel[data-long]{width:340px}
.panel[data-kind=date]{width:336px;overflow-y:auto}.panel[data-kind=when]{width:480px;max-width:calc(100vw - 24px)}.panel[data-kind=time]{min-width:160px}
.quick{display:flex;flex-wrap:wrap;gap:6px;padding:12px 14px 0}
.chip{min-height:36px;padding:0 13px;border:0;border-radius:999px;background:var(--rp-surface-2);font-weight:600;font-size:13px}.chip:hover{background:var(--rp-surface-inset)}
.cal{padding:8px 14px 12px}.month{display:flex;align-items:center}.month b{flex:1;font-size:15px}.month b::first-letter{text-transform:uppercase}
.week{display:grid;grid-template-columns:repeat(7,1fr);justify-items:center}
.week [role=columnheader]{padding:4px 0;font-size:13px;font-weight:400;color:var(--rp-text-subtle)}
.week [role=gridcell]{display:grid;place-items:center;height:44px}
.week button{position:relative;width:42px;height:42px;padding:0;border:0;border-radius:50%;background:none;font-variant-numeric:tabular-nums}.week button:hover{background:var(--rp-surface-2)}
.week [aria-current]::after{content:"";position:absolute;left:50%;bottom:6px;width:4px;height:4px;margin-left:-2px;border-radius:50%;background:currentColor}
.week [data-on],.times [aria-selected=true]{background:var(--rp-primary)!important;color:var(--rp-on-primary);font-weight:600}
.week [aria-disabled]{opacity:.35;cursor:default;background:none}
.type{display:block;padding:0 14px 14px}.type input{width:100%;height:44px;padding:0 14px;border:0;border-radius:10px;background:var(--rp-surface-2);font-size:16px}.type input:focus{outline:2px solid var(--rp-focus)}
.side .type{padding:0}.side .times{height:256px}.panel[data-kind=time] .type{padding:6px 14px 14px}.type span{display:block;font-size:13px;color:var(--rp-danger)}.type span:not(:empty){padding-top:6px}
.when{display:grid;grid-template-columns:minmax(0,1fr) 128px;overflow-y:auto}
.side{display:flex;flex-direction:column;gap:8px;padding:16px 10px 12px 0}.side b{padding-inline-start:12px;font-size:13px}
.times{height:308px;overflow-y:auto;overscroll-behavior:contain;border-radius:10px}.panel[data-kind=time] .times{height:auto;max-height:320px;padding:6px}
.times div{display:flex;align-items:center;min-height:40px;padding:0 12px;border-radius:10px;cursor:pointer;font-variant-numeric:tabular-nums;scroll-margin:80px}.times div:hover{background:var(--rp-surface-2)}
.foot{display:flex;align-items:center;gap:8px;padding:10px 14px;border-top:1px solid var(--rp-border);flex:none}.foot span{flex:1;font-weight:600}
.b{min-height:40px;padding:0 18px;border:0;border-radius:999px;background:var(--rp-primary);color:var(--rp-on-primary);font-weight:600}.b.q{background:none;color:inherit;padding:0 12px}.b:hover{opacity:.88}.b:disabled{opacity:.4;cursor:default}
.colour{display:grid;gap:14px;padding:14px;width:288px;overflow-y:auto}
.square{position:relative;height:150px;border-radius:10px;background:linear-gradient(to top,#000,transparent),linear-gradient(to right,#fff,hsl(var(--hue) 100% 50%));touch-action:none;cursor:crosshair}
.square i{position:absolute;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;border:3px solid #fff;box-shadow:0 0 0 1px rgba(0,0,0,.4);pointer-events:none}
.hue{appearance:none;width:100%;height:22px;margin:0;border-radius:11px;background:linear-gradient(to right,red,#ff0,#0f0,#0ff,#00f,#f0f,red)}
.hue::-webkit-slider-thumb{appearance:none;width:26px;height:26px;border-radius:50%;border:3px solid #fff;background:transparent;box-shadow:0 0 0 1px rgba(0,0,0,.4)}
.hue::-moz-range-thumb{width:20px;height:20px;border-radius:50%;border:3px solid #fff;background:transparent;box-shadow:0 0 0 1px rgba(0,0,0,.4)}
.code{display:flex;align-items:center;gap:12px}.code span{flex:1}.code input{width:120px;height:44px;padding:0 14px;border:0;border-radius:10px;background:var(--rp-surface-2);font-size:16px}
.dots{display:grid;gap:6px;font-size:13px;color:var(--rp-text-subtle)}.dots div{display:flex;flex-wrap:wrap;gap:8px}
.dots button{width:36px;height:36px;padding:0;border:0;border-radius:50%;background:var(--c);box-shadow:inset 0 0 0 1px rgba(120,115,105,.5)}.dots button[aria-pressed=true]{box-shadow:0 0 0 2px var(--rp-surface),0 0 0 4px var(--rp-text)}
.back{position:absolute;inset:0;pointer-events:auto;background:var(--rp-overlay);animation:fade .18s;touch-action:none}
.top{position:relative;display:flex;align-items:center;gap:12px;padding:20px 8px 6px 20px;flex:none;touch-action:none}.top b{flex:1;font-size:19px;line-height:1.25;letter-spacing:-.01em}
.top::before{content:"";position:absolute;top:8px;left:50%;width:36px;height:4px;margin-left:-18px;border-radius:2px;background:var(--rp-border-strong)}
.sheet .panel{inset:auto 0 0!important;width:100%;max-width:none;min-width:0;max-height:86%!important;border:0;border-radius:26px 26px 0 0;font-size:16px;animation:rise .24s cubic-bezier(.2,.8,.2,1);padding-bottom:max(10px,env(safe-area-inset-bottom))}
.sheet .rows{padding:8px}.sheet .row{min-height:52px;padding:6px 12px;gap:12px}.sheet .hint{font-size:14px}.sheet .find{margin:4px 12px 0}
.sheet .when{grid-template-columns:minmax(0,1fr)}.sheet .side{padding:0 14px 12px}.sheet .side .times{height:144px}.sheet .times div{min-height:48px}.sheet .colour{width:100%}
@media(prefers-reduced-motion:reduce){.panel,.back{animation:none!important}}
@media(forced-colors:active){.panel{border:1px solid CanvasText}.row:focus,.row[data-at],.times [aria-selected=true],.week [data-on]{outline:2px solid Highlight;outline-offset:-2px}}
`;

/* ── Opening, choosing and closing ──────────────────────────────────── */

const INPUTS = { date: "date", "datetime-local": "when", time: "time", color: "colour" };
let ids = 0;

/**
 * Opens these panels for every box inside `root` until the function it returns is called.
 *   phone()      whether to open as a sheet (default: a narrow window)
 *   leave        a selector for boxes to leave to the browser
 *   colours()    { site, last }: colours to offer under the colour box; `used(colour)` hears the one that was kept
 *   also(label)  more words a long list finds an option by ("tape" for Packaging materials)
 */
export function startPickers({ root = document, phone, leave = "", colours, used, also } = {}) {
  const doc = root.ownerDocument || root, win = doc.defaultView;
  const narrow = phone || (() => win.innerWidth < 700);
  const lists = new Map(); // boxes whose browser suggestions are ours for now, and the list each one named
  let now = null, touch = null, frame = 0;

  const t = (words, vars) => { let out = (now?.french && FRENCH[words]) || words; for (const [k, v] of Object.entries(vars || {})) out = out.replace(`{${k}}`, v); return out; };
  const $ = (sel) => now.panel.querySelector(sel), $$ = (sel) => [...now.panel.querySelectorAll(sel)];
  const today = () => dayKey(new Date());
  const tongue = () => (now.french ? "fr-CA" : undefined);
  const dayWords = (k, how = { weekday: "short", month: "short", day: "numeric" }) => fromKey(k).toLocaleDateString(tongue(), how);
  const clock = (hm) => new Date(2000, 0, 1, ...hm.split(":").map(Number)).toLocaleTimeString(tongue(), { hour: "numeric", minute: "2-digit" });

  function kindOf(el) {
    if (!el || (el.tagName !== "SELECT" && el.tagName !== "INPUT") || el.disabled || el.readOnly || el.matches(":disabled") || (leave && el.closest(leave))) return null;
    if (el.tagName === "SELECT") return el.multiple || el.size > 1 ? null : "list";
    return INPUTS[el.type] || (el.hasAttribute("list") || lists.has(el) ? "hints" : null);
  }
  /** The words a person knows the box by. */
  function nameOf(el) {
    const by = el.getAttribute("aria-labelledby")?.split(/\s+/).map((id) => doc.getElementById(id)?.textContent || "").join(" ").trim();
    const label = el.labels?.[0], own = label && [...label.childNodes].filter((n) => n !== el && !n.contains?.(el)).map((n) => n.textContent).join(" ");
    return (by || el.getAttribute("aria-label") || own || el.title || el.placeholder || "").replace(/\s*\*\s*$/, "").replace(/\s+/g, " ").trim();
  }

  function open(control, { keys = false, byTouch = false } = {}) {
    const kind = kindOf(control);
    if (!kind) return;
    close(false);
    const host = doc.createElement("div"), sheet = kind !== "hints" && narrow();
    host.dataset.picker = kind; host.dataset.notTyped = "";
    // The page's own rules could match a plain box; these can't be outvoted.
    host.style.cssText = "all:initial!important;position:fixed!important;inset:0!important;width:auto!important;height:auto!important;margin:0!important;padding:0!important;border:0!important;background:none!important;overflow:visible!important;pointer-events:none!important;z-index:2147483000!important";
    const shadow = host.attachShadow({ mode: "open" });
    try { const css = new win.CSSStyleSheet(); css.replaceSync(CSS); shadow.adoptedStyleSheets = [css]; } catch { const css = doc.createElement("style"); css.textContent = CSS; shadow.append(css); }
    const wrap = doc.createElement("div"), panel = doc.createElement("div");
    wrap.className = sheet ? "sheet" : "";
    wrap.style.cssText = "position:absolute;inset:0";
    panel.className = "panel"; panel.dataset.kind = kind; panel.tabIndex = -1;
    if (sheet) { const back = doc.createElement("div"); back.className = "back"; wrap.append(back); }
    wrap.append(panel); shadow.append(wrap);
    now = { control, kind, host, shadow, wrap, panel, sheet, keys, byTouch, base: `p${++ids}`, name: nameOf(control), query: "", french: /^fr/i.test(control.closest("[lang]")?.lang || "") };
    // Beside its box, but never inside a label: a press there would land on the box again.
    let home = control.parentElement;
    for (let up = home?.closest("label"); up; up = home.closest("label")) home = up.parentElement;
    for (const type of ["click", "dblclick", "mousedown", "mouseup", "pointerdown", "pointerup", "touchstart", "touchend", "keydown", "keyup", "keypress", "input", "change", "wheel"]) host.addEventListener(type, (e) => e.stopPropagation(), { passive: true });
    home.append(host);
    if (host.showPopover) { host.popover = "manual"; try { host.showPopover(); } catch { /* without it, the box above still sits on top */ } }
    panel.addEventListener("click", onClick);
    panel.addEventListener("input", onInput);
    panel.addEventListener("pointerdown", onPress);
    // Leaving a box can save what it holds so far (a product's tags), so a press on a suggestion never takes the focus.
    if (kind === "hints") panel.addEventListener("mousedown", (e) => e.preventDefault());
    wrap.querySelector(".back")?.addEventListener("click", () => close());
    draw();
    startFocus();
    now.gone = new win.MutationObserver((changes) => {
      if (now && (!now.control.isConnected || !now.host.isConnected || now.control.disabled)) close(false);
      // A list whose choices arrive while it is open (the shop's orders) shows them, and never picks by an old place.
      else if (now?.kind === "list" && changes.some((one) => now.control.contains(one.target))) { now.rows = rowsNow(); drawRows(); place(); }
    });
    now.gone.observe(doc.body, { childList: true, subtree: true });
  }

  function close(giveBack = true) {
    if (!now) return;
    const { control, host, gone, kind, kept, byTouch, shadow } = now, inside = !!shadow.activeElement;
    now = null;
    gone?.disconnect();
    host.remove();
    if (kind === "colour" && kept) { tell(control, "change"); used?.(kept); }
    // On a phone, focus on a list or a date would open the browser's own.
    if (giveBack && inside && !byTouch && control.isConnected) control.focus({ preventScroll: true });
  }

  const tell = (el, type) => el.dispatchEvent(new win.Event(type, { bubbles: true }));
  /** Writes a value the way typing does, so the page's own code hears it. */
  function write(input, value) {
    Object.getOwnPropertyDescriptor(win.HTMLInputElement.prototype, "value").set.call(input, value);
    tell(input, "input");
  }
  function settle(value) { const { control } = now, was = control.value; close(); if (value !== was) { write(control, value); tell(control, "change"); } }
  function pick(at) { const { control } = now, was = control.selectedIndex; close(); if (at !== was) { control.selectedIndex = at; tell(control, "input"); tell(control, "change"); } }

  /* Drawing */

  function draw() {
    const { panel, kind, sheet, name, control } = now;
    const top = sheet ? `<div class="top"><b id="${now.base}t">${esc(name || t("Choose"))}</b><button type="button" class="ib" data-shut aria-label="${esc(t("Close"))}">${svg(ICONS.x, 20)}</button></div>` : "";
    panel.innerHTML = top + (kind === "list" ? listHtml() : kind === "hints" ? `<div class="rows" role="listbox" aria-label="${esc(t("Suggestions"))}"></div><span class="said" role="status"></span>` : kind === "time" ? timesHtml() : kind === "colour" ? colourHtml() : calendarHtml());
    panel.toggleAttribute("data-long", !!now.long);
    if (sheet || (kind !== "list" && kind !== "hints" && kind !== "time")) { panel.setAttribute("role", "dialog"); panel.setAttribute("aria-label", name || t("Choose")); if (sheet) panel.setAttribute("aria-modal", "true"); }
    if (kind === "list" || kind === "hints") drawRows();
    if (!sheet) panel.style.minWidth = `${Math.min(360, Math.max(kind === "time" ? 160 : 220, Math.round(control.getBoundingClientRect().width)))}px`;
    place();
  }

  const rowsNow = () => optionsOf(now.control).map((r) => (r.at === undefined ? r : { ...r, also: `${r.also} ${also?.(r.label) || ""}` }));
  function listHtml() {
    now.rows = rowsNow();
    now.long = now.rows.filter((r) => r.at !== undefined).length > LONG;
    const find = now.long ? `<label class="find">${svg(ICONS.find)}<input type="text" data-find role="combobox" aria-expanded="true" aria-autocomplete="list" aria-controls="${now.base}l" aria-label="${esc(`${now.name}: ${t("Type to find")}`)}" placeholder="${esc(t("Type to find"))}" autocomplete="off" autocapitalize="off" spellcheck="false"><button type="button" class="ib" data-clear aria-label="${esc(t("Clear"))}" hidden>${svg(ICONS.x, 16)}</button></label>` : "";
    return `${find}<div class="rows" id="${now.base}l" role="listbox" tabindex="-1" aria-label="${esc(now.name || t("Choose"))}"></div>`;
  }
  function drawRows() {
    const rows = matching(now.rows || [], now.kind === "list" ? now.query : ""), box = $(".rows");
    const empty = `<div class="say" role="status"><b>${esc(t("Nothing called “{x}”", { x: now.query.trim() }))}</b><span>${esc(t("Try fewer letters."))}</span></div>`;
    box.innerHTML = rows.length ? rows.map((r, i) => r.line ? '<div class="line" role="separator"></div>' : r.head ? `<div class="head" role="presentation">${esc(r.head)}</div>`
      : `<div class="row" id="${now.base}-${i}" role="option" tabindex="-1" data-at-option="${r.at}" aria-selected="${!!r.on}"${r.off ? ' aria-disabled="true"' : ""}><span class="words"><span>${marked(r.label, now.query)}</span>${r.hint ? `<span class="hint">${esc(r.hint)}</span>` : ""}</span>${r.on ? `<span class="tick" aria-hidden="true">${svg(ICONS.check, 14)}</span>` : ""}</div>`).join("") : empty;
    const input = $("[data-find]");
    if (input) { $("[data-clear]").hidden = !now.query; at(now.query ? 0 : -1); }
  }
  const rowEls = () => $$(".row:not([aria-disabled])");
  /** The row the keys are on while the person types, in the list's own box or in the page's. */
  function at(n) {
    const rows = rowEls(), input = $("[data-find]");
    now.at = rows.length ? clamp(n, -1, rows.length - 1) : -1;
    rows.forEach((r, i) => r.toggleAttribute("data-at", i === now.at));
    const row = rows[now.at];
    row?.scrollIntoView?.({ block: "nearest" });
    if (!input) { $(".said").textContent = row?.textContent ?? ""; return; } // the page's box can't point in here, so it is said
    if (row) input.setAttribute("aria-activedescendant", row.id); else input.removeAttribute("aria-activedescendant");
  }

  const bounds = () => { const { min, max } = now.control; return { min: min.slice(0, 10), max: max.slice(0, 10) }; };
  function calendarHtml() {
    const { min, max } = bounds(), value = now.control.value.slice(0, 10), day = today();
    now.day ??= value || (min > day ? min : max && max < day ? max : day);
    now.month ??= now.day.slice(0, 7);
    now.chosen ??= value;
    let start = 0; try { const w = new Intl.Locale(tongue() || win.navigator.language); start = (w.getWeekInfo?.() ?? w.weekInfo)?.firstDay % 7 || 0; } catch { /* Sunday */ }
    const first = fromKey(`${now.month}-01`), from = plusDays(`${now.month}-01`, -((first.getDay() - start + 7) % 7));
    const weeks = Array.from({ length: 6 }, (_, w) => Array.from({ length: 7 }, (_, d) => plusDays(from, w * 7 + d))).filter((week) => week.some((k) => k.slice(0, 7) === now.month));
    const held = now.day.slice(0, 7) === now.month ? now.day : `${now.month}-01`;
    const cell = (k) => {
      if (k.slice(0, 7) !== now.month) return '<span role="gridcell"></span>';
      const off = (min && k < min) || (max && k > max), on = k === now.chosen;
      return `<span role="gridcell" aria-selected="${on}"><button type="button" data-day="${k}" tabindex="${k === held ? 0 : -1}"${off ? ' aria-disabled="true"' : ""}${k === day ? ' aria-current="date"' : ""}${on ? " data-on" : ""} aria-label="${esc(dayWords(k, { weekday: "long", year: "numeric", month: "long", day: "numeric" }))}">${Number(k.slice(8))}</button></span>`;
    };
    const turn = (n, words, icon, off) => `<button type="button" class="ib" data-turn="${n}" aria-label="${esc(t(words))}"${off ? " disabled" : ""}>${svg(icon)}</button>`;
    const quick = quickDays({ min, max, today: day }).map(([words, n]) => `<button type="button" class="chip" data-quick="${n}">${esc(t(words))}</button>`).join("");
    const calendar = `${quick ? `<div class="quick">${quick}</div>` : ""}<div class="cal"><div class="month"><b aria-live="polite">${esc(first.toLocaleDateString(tongue(), { month: "long", year: "numeric" }))}</b>${turn(-1, "Month before", ICONS.left, min && now.month <= min.slice(0, 7))}${turn(1, "Month after", ICONS.right, max && now.month >= max.slice(0, 7))}</div>
      <div role="grid" aria-label="${esc(now.name)}"><div class="week" role="row">${weeks[0].map((k) => `<span role="columnheader" aria-label="${esc(dayWords(k, { weekday: "long" }))}">${esc(dayWords(k, { weekday: "short" }).slice(0, 2))}</span>`).join("")}</div>${weeks.map((week) => `<div class="week" role="row">${week.map(cell).join("")}</div>`).join("")}</div></div>`;
    const clear = now.control.value && !now.control.required ? `<button type="button" class="b q" data-none>${esc(t("Clear"))}</button>` : "";
    if (now.kind === "date") return `${calendar}${typeBox("Type a date", "Or type it: Jan 5")}${clear ? `<div class="foot"><span></span>${clear}</div>` : ""}`;
    now.time ??= now.control.value.slice(11, 16) || "10:00";
    return `<div class="when"><div>${calendar}</div><div class="side"><b id="${now.base}h">${esc(t("Time"))}</b>${timesHtml(now.time)}</div></div>
      <div class="foot"><span role="status">${esc(now.chosen ? `${dayWords(now.chosen)}, ${clock(now.time)}` : t("Pick a day"))}</span>${clear}<button type="button" class="b" data-set${now.chosen ? "" : " disabled"}>${esc(t("Set"))}</button></div>`;
  }
  const typeBox = (words, hint) => `<label class="type"><input type="text" data-type aria-label="${esc(t(words))}" placeholder="${esc(t(hint))}" autocomplete="off" autocapitalize="off" aria-describedby="${now.base}n"><span id="${now.base}n" role="status"></span></label>`;
  /** What was typed under the calendar or the times: takes it, or says why not. */
  function takeTyped(words) {
    const say = (why) => { $(".type span").textContent = t(why); };
    if (now.kind === "date") {
      const { min, max } = bounds(), k = readDay(words, { back: !!max && max <= today(), near: !min && !max });
      if (!k) say("Try it like Jan 5"); else if (!takeDay(k)) say("That day can’t be picked here");
      return;
    }
    const x = readTime(words, /[ap]/i.test(clock("01:00"))), { step, min, max } = now.control, own = now.kind === "time", every = Number(step) || 60;
    if (!x) { say("Try it like 9:05"); return; }
    const [h, m] = x.split(":").map(Number), [fh, fm] = (own && min ? min : "00:00").split(":").map(Number);
    if ((own && ((min && x < min) || (max && x > max))) || ((h * 60 + m - fh * 60 - fm) * 60) % every) { say("That time can’t be picked here"); return; }
    if (own) { settle(x); return; }
    // A minute between two on the list joins it, picked.
    if (!$(`[data-time="${x}"]`)) { now.time = x; redraw(false); }
    takeTime(x);
  }
  function timesHtml(value = now.control.value.slice(0, 5)) {
    const { step, min, max } = now.control, own = now.kind === "time";
    const times = timesFor({ step: Number(step) || 0, value, ...(own ? { min, max } : {}) });
    now.time = value;
    const clear = own && value && !now.control.required ? `<div class="foot"><span></span><button type="button" class="b q" data-none>${esc(t("Clear"))}</button></div>` : "";
    return `<div class="times" role="listbox" tabindex="0" aria-label="${esc(own ? now.name || t("Time") : t("Time"))}"${times.includes(value) ? ` aria-activedescendant="${now.base}x${value.replace(":", "")}"` : ""}>${times.map((x) => `<div role="option" id="${now.base}x${x.replace(":", "")}" data-time="${x}" aria-selected="${x === value}">${esc(clock(x))}</div>`).join("")}</div>${typeBox("Type a time", "Or type it: 9:05")}${clear}`;
  }
  function redraw(focusDay = true) {
    const top = $(".times")?.scrollTop, had = now.shadow.activeElement?.closest?.("[data-turn]")?.dataset.turn;
    draw();
    const list = $(".times"); if (list && top !== undefined) list.scrollTop = top;
    if (focusDay) $("[data-day][tabindex='0']")?.focus({ preventScroll: true });
    else if (had) ($(`[data-turn="${had}"]:not(:disabled)`) || $("[data-turn]:not(:disabled)"))?.focus();
  }
  function takeDay(k) {
    const { min, max } = bounds();
    if ((min && k < min) || (max && k > max)) return false;
    if (now.kind === "date") { settle(k); return true; }
    now.day = now.chosen = k; now.month = k.slice(0, 7); redraw(); return true;
  }
  function takeTime(x, stay) {
    if (now.kind === "time" && !stay) { settle(x); return; }
    now.time = x;
    for (const el of $$("[data-time]")) el.setAttribute("aria-selected", String(el.dataset.time === x));
    const list = $(".times"), row = $(`[data-time="${x}"]`);
    list.setAttribute("aria-activedescendant", row.id);
    row.scrollIntoView?.({ block: "nearest" });
    list.focus({ preventScroll: true });
    if (now.kind === "when" && now.chosen) $(".foot span").textContent = `${dayWords(now.chosen)}, ${clock(x)}`;
  }

  function colourHtml() {
    now.hsv ??= hexToHsv(now.control.value) || { h: 20, s: 0.6, v: 0.6 };
    const hex = hsvToHex(now.hsv), { site = [], last = [] } = colours?.() || {};
    const dots = (words, list) => list.length ? `<div class="dots" role="group" aria-label="${esc(t(words))}"><span>${esc(t(words))}</span><div>${list.map((c) => `<button type="button" data-colour="${esc(c)}" style="--c:${esc(c)}" aria-label="${esc(t("Use {x}", { x: c }))}" aria-pressed="${c === hex}"></button>`).join("")}</div></div>` : "";
    return `<div class="colour"><div class="square" role="slider" tabindex="0" aria-label="${esc(t("Shade"))}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(now.hsv.v * 100)}" aria-valuetext="${hex}" style="--hue:${now.hsv.h}"><i style="left:${now.hsv.s * 100}%;top:${(1 - now.hsv.v) * 100}%;background:${hex}"></i></div>
      <input type="range" class="hue" min="0" max="359" value="${Math.round(now.hsv.h)}" aria-label="${esc(t("Colour"))}">
      <label class="code"><span>${esc(t("Colour code"))}</span><input type="text" data-code value="${hex}" maxlength="7" spellcheck="false" autocomplete="off"></label>${dots("Your website", site)}${dots("Last used", last)}</div>`;
  }
  function setColour(hsv, typing) {
    now.hsv = hsv;
    const hex = hsvToHex(hsv), square = $(".square"), dot = $(".square i");
    square.style.setProperty("--hue", hsv.h); square.setAttribute("aria-valuenow", Math.round(hsv.v * 100)); square.setAttribute("aria-valuetext", hex);
    dot.style.cssText = `left:${hsv.s * 100}%;top:${(1 - hsv.v) * 100}%;background:${hex}`;
    $(".hue").value = Math.round(hsv.h);
    if (!typing) $("[data-code]").value = hex;
    for (const b of $$("[data-colour]")) b.setAttribute("aria-pressed", String(b.dataset.colour === hex));
    if (now.control.value !== hex) { now.kept = hex; write(now.control, hex); }
  }
  const shadeAt = (e) => { const r = $(".square").getBoundingClientRect(); setColour({ ...now.hsv, s: clamp((e.clientX - r.left) / r.width), v: 1 - clamp((e.clientY - r.top) / r.height) }); };

  function place() {
    if (!now || now.sheet) return;
    const { panel, control, kind } = now, room = { width: doc.documentElement.clientWidth || win.innerWidth, height: win.innerHeight };
    panel.style.maxHeight = "";
    const a = control.getBoundingClientRect(), size = { width: panel.offsetWidth, height: panel.offsetHeight };
    const to = whereTo(a, size, room, kind !== "list" && kind !== "hints" && kind !== "time");
    panel.style.left = `${Math.round(to.left)}px`; panel.style.top = `${Math.round(to.top)}px`; panel.style.maxHeight = `${Math.ceil(to.height)}px`;
  }

  function startFocus() {
    const { kind, sheet, keys } = now, soft = { preventScroll: true };
    const time = $(".times [aria-selected='true']") || $("[data-time='09:00']"); if (time) time.parentElement.scrollTop = time.offsetTop - time.parentElement.offsetTop - 80;
    if (kind === "hints") return; // the typing stays in the page's own box, which may save what it holds when it is left
    const on = $(".row[aria-selected='true']");
    on?.scrollIntoView?.({ block: "nearest" });
    // On a phone the keyboard would cover half the list, so its box waits for a press.
    if (kind === "list") (now.long && !sheet ? $("[data-find]") : on || (keys ? rowEls()[0] : null) || $(".rows")).focus(soft);
    else if (sheet) now.panel.focus(soft);
    // A mouse on a date or a time leaves the typing in the box itself; the keyboard way in goes to the calendar.
    else if (keys || kind === "colour") (kind === "colour" ? $(".square") : $("[data-day][tabindex='0']") || $(".times"))?.focus(soft);
  }

  /* What a press in the panel does */

  function onClick(e) {
    const el = e.target, hit = (sel) => el.closest?.(sel);
    if (hit("[data-shut]")) close();
    else if (hit("[data-clear]")) { now.query = ""; const input = $("[data-find]"); input.value = ""; drawRows(); place(); input.focus(); }
    else if (hit(".row")) takeRow(hit(".row"));
    else if (hit("[data-day]")) takeDay(hit("[data-day]").dataset.day);
    else if (hit("[data-quick]")) takeDay(plusDays(today(), Number(hit("[data-quick]").dataset.quick)));
    else if (hit("[data-turn]")) { const d = fromKey(`${now.month}-01`); d.setMonth(d.getMonth() + Number(hit("[data-turn]").dataset.turn)); now.month = dayKey(d).slice(0, 7); redraw(false); }
    else if (hit("[data-time]")) takeTime(hit("[data-time]").dataset.time);
    else if (hit("[data-set]")) settle(`${now.chosen}T${now.time}`);
    else if (hit("[data-none]")) settle("");
    else if (hit("[data-colour]")) setColour(hexToHsv(hit("[data-colour]").dataset.colour) || now.hsv);
  }
  function takeRow(row) {
    if (row.hasAttribute("aria-disabled")) return;
    const n = Number(row.dataset.atOption);
    if (now.kind === "list") pick(n);
    else { const { control } = now, value = now.rows.find((r) => r.at === n).label; close(); if (doc.activeElement !== control) control.focus({ preventScroll: true }); write(control, value); tell(control, "change"); }
  }
  function onInput(e) {
    const el = e.target;
    if (el.matches("[data-find]")) { now.query = el.value; drawRows(); place(); }
    else if (el.matches(".hue")) setColour({ h: Number(el.value), s: now.hsv.s < 0.05 ? 0.5 : now.hsv.s, v: now.hsv.v < 0.05 ? 0.5 : now.hsv.v });
    else if (el.matches("[data-code]")) { const hsv = hexToHsv(el.value); if (hsv) setColour(hsv, true); }
    else if (el.matches("[data-type]")) $(".type span").textContent = "";
  }
  // Dragging the shade, or pulling a sheet down to put it away.
  function onPress(e) {
    const el = e.target, mine = now;
    const follow = (move, end = () => {}) => { const done = (x) => { panelOff(); if (now === mine) end(x); }, step = (x) => { if (now === mine) move(x); }, panelOff = () => { win.removeEventListener("pointermove", step, true); win.removeEventListener("pointerup", done, true); win.removeEventListener("pointercancel", panelOff, true); }; win.addEventListener("pointermove", step, true); win.addEventListener("pointerup", done, true); win.addEventListener("pointercancel", panelOff, true); };
    if (el.closest(".square")) { e.preventDefault(); $(".square").focus({ preventScroll: true }); shadeAt(e); follow(shadeAt); }
    else if (el.closest(".top") && !el.closest("button")) { const from = e.clientY; follow((x) => { now.panel.style.transform = `translateY(${Math.max(0, x.clientY - from)}px)`; }, (x) => { if (x.clientY - from > 80) close(); else now.panel.style.transform = ""; }); }
  }

  /* Keys */

  let typed = "", typedAt = 0;
  function panelKeys(e) {
    const { kind, sheet, shadow } = now, on = shadow.activeElement, soft = { preventScroll: true };
    const done = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    if (e.key === "Escape") { done(); const box = now.control; close(); if (!on && kind !== "hints") box.focus?.(soft); return; }
    if (!on) { // still typing in the box itself
      if (kind === "hints") {
        const row = rowEls()[now.at ?? -1];
        if (e.key === "ArrowDown" || e.key === "ArrowUp") { done(); at((now.at ?? -1) + (e.key === "ArrowDown" ? 1 : -1)); }
        else if (e.key === "Enter" && row) { done(); takeRow(row); }
        else if (e.key === "Tab" || e.key === "Enter") close(false);
      }
      else if (e.key === "Enter") close(false);
      return;
    }
    e.stopImmediatePropagation();
    if (e.key === "Tab") {
      if (!sheet && (kind === "list" || kind === "hints" || kind === "time")) { close(); return; } // on to the page's next box
      const stops = $$("button:not([hidden],:disabled,[tabindex='-1'],[aria-disabled]),input,[tabindex='0']").filter((x, i, all) => all.indexOf(x) === i && !x.closest("[hidden]")), i = stops.indexOf(on);
      e.preventDefault();
      if (stops.length) stops[(i + (e.shiftKey ? -1 : 1) + stops.length) % stops.length].focus();
      return;
    }
    if (on.matches("[data-type]")) { if (e.key === "Enter") { e.preventDefault(); takeTyped(on.value); } return; }
    if (on.matches(".times")) {
      const all = $$("[data-time]"), i = all.findIndex((x) => x.dataset.time === now.time), to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: all.length - 1, PageDown: i + 4, PageUp: i - 4 }[e.key];
      if (to !== undefined) { e.preventDefault(); takeTime(all[clamp(to, 0, all.length - 1)].dataset.time, true); }
      else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (kind === "time" && now.time) settle(now.time); else $("[data-set]:not(:disabled)")?.click(); }
      return;
    }
    if (on.matches("[data-day]")) {
      const k = on.dataset.day, col = [...on.closest(".week").querySelectorAll("[role=gridcell]")].indexOf(on.parentElement);
      const month = (n) => { const d = fromKey(`${k.slice(0, 7)}-01`); d.setMonth(d.getMonth() + n); d.setDate(Math.min(Number(k.slice(8)), new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); return dayKey(d); };
      const to = { ArrowLeft: () => plusDays(k, -1), ArrowRight: () => plusDays(k, 1), ArrowUp: () => plusDays(k, -7), ArrowDown: () => plusDays(k, 7), Home: () => plusDays(k, -col), End: () => plusDays(k, 6 - col), PageUp: () => month(-1), PageDown: () => month(1) }[e.key];
      if (to) { e.preventDefault(); const { min, max } = bounds(); let day = to(); if (min && day < min) day = min; if (max && day > max) day = max; now.day = day; now.month = day.slice(0, 7); redraw(); }
      return;
    }
    if (on.matches(".square")) {
      const step = e.shiftKey ? 0.1 : 0.02, by = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }[e.key];
      if (by) { e.preventDefault(); setColour({ ...now.hsv, s: clamp(now.hsv.s + by[0]), v: clamp(now.hsv.v + by[1]) }); }
      return;
    }
    if (kind !== "list") return;
    const rows = rowEls();
    if (on.matches("[data-find]")) {
      const to = { ArrowDown: now.at + 1, ArrowUp: now.at - 1, PageDown: now.at + 8, PageUp: Math.max(0, now.at - 8) }[e.key];
      if (to !== undefined) { e.preventDefault(); at(now.at < 0 ? Math.max(0, rows.findIndex((r) => r.getAttribute("aria-selected") === "true")) : Math.max(0, to)); }
      else if (e.key === "Enter") { e.preventDefault(); if (rows[now.at]) takeRow(rows[now.at]); }
      return;
    }
    const i = rows.indexOf(on), to = { ArrowDown: i + 1, ArrowUp: i < 0 ? rows.length - 1 : i - 1, Home: 0, End: rows.length - 1, PageDown: i + 8, PageUp: i - 8 }[e.key];
    if (to !== undefined) { e.preventDefault(); rows[clamp(to, 0, rows.length - 1)]?.focus(); }
    else if ((e.key === "Enter" || e.key === " ") && i >= 0) { e.preventDefault(); takeRow(on); }
    else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      if ($("[data-find]")) { $("[data-find]").focus(soft); return; }
      e.preventDefault();
      typed = e.timeStamp - typedAt < 700 ? typed + plain(e.key) : plain(e.key); typedAt = e.timeStamp;
      const from = typed.length > 1 ? Math.max(i, 0) : i + 1, turned = [...rows.slice(from), ...rows.slice(0, from)];
      turned.find((r) => plain(r.querySelector(".words").firstElementChild.textContent).startsWith(typed))?.focus();
    }
  }

  /* Suggestions beside a box you type in */

  function claim(el) { if (el.hasAttribute("list")) { lists.set(el, { list: el.getAttribute("list"), auto: el.getAttribute("autocomplete") }); el.removeAttribute("list"); el.setAttribute("autocomplete", "off"); } }
  function suggest(el, keys = false) {
    claim(el);
    const from = doc.getElementById(lists.get(el)?.list || ""), q = plain(el.value.trim());
    const all = [...(from?.querySelectorAll("option") || [])].map((o, i) => ({ at: i, label: o.value || o.textContent.trim() })).filter((r) => r.label);
    const rows = all.filter((r) => !q || plain(r.label).includes(q)).slice(0, 60);
    if (!rows.length || (rows.length === 1 && plain(rows[0].label) === q)) { if (now?.control === el) close(false); return; }
    if (now?.control !== el) { open(el); if (!now) return; }
    now.rows = rows; now.query = el.value; drawRows(); place();
    now.at = -1;
    if (keys) at(0);
  }

  /* Listening to the page */

  const within = (e) => !!now && e.composedPath().includes(now.host);
  const boxOf = (e) => { const el = e.target?.closest?.("select,input"); return el && kindOf(el) ? el : null; };
  const on = [
    [doc, "mousedown", (e) => {
      if (e.button || within(e)) return;
      const box = boxOf(e), same = !!now && now.control === box;
      if (kindOf(box) === "list") { e.preventDefault(); if (same) { close(); return; } box.focus({ preventScroll: true }); open(box); }
      else if (now && !same) close(false);
    }],
    [doc, "click", (e) => {
      if (within(e)) return;
      const box = boxOf(e), kind = kindOf(box);
      if (kind === "hints") { suggest(box); return; }
      if (!kind || kind === "list") return;
      e.preventDefault(); // the browser's own calendar or colour box
      if (now?.control === box) { if (kind === "colour") close(); return; }
      open(box, { keys: e.detail === 0 && kind === "colour" });
    }],
    [doc, "touchstart", (e) => { const p = e.touches[0]; touch = e.touches.length === 1 && !within(e) ? { x: p.clientX, y: p.clientY } : null; if (now && !within(e) && boxOf(e) !== now.control) close(false); }],
    [doc, "touchend", (e) => {
      const p = e.changedTouches[0], was = touch; touch = null;
      if (!was || within(e) || Math.hypot(p.clientX - was.x, p.clientY - was.y) > 10) return;
      const label = !boxOf(e) && !e.target.closest?.("button,a,textarea,input,select") && e.target.closest?.("label"), box = boxOf(e) || (label && kindOf(label.control) ? label.control : null), kind = kindOf(box);
      if (!kind || kind === "hints") return;
      e.preventDefault(); // no click follows, so the browser's own list or wheel stays away
      doc.activeElement?.blur?.();
      open(box, { byTouch: true });
    }, { passive: false }],
    [win, "keydown", (e) => {
      if (e.isComposing) return;
      if (now && (within(e) || e.target === now.control)) { panelKeys(e); return; }
      const box = e.target?.matches?.("select,input") ? e.target : null, kind = kindOf(box);
      if (!kind || e.ctrlKey || e.metaKey || e.defaultPrevented) return;
      const down = e.key === "ArrowDown", ask = e.key === "F4" || (e.altKey && (down || e.key === "ArrowUp"));
      if (kind === "hints" ? !down : kind === "colour" ? !ask : kind === "list" ? !(ask || down || e.key === "ArrowUp" || e.key === " ") : !(ask || e.key === " ")) return;
      if (kind === "hints") { suggest(box, true); if (now) { e.preventDefault(); e.stopImmediatePropagation(); } return; }
      e.preventDefault(); e.stopImmediatePropagation();
      open(box, { keys: true });
    }],
    [doc, "focusin", (e) => { const el = e.target; if (el?.tagName === "INPUT" && kindOf(el) === "hints") claim(el); }],
    [doc, "focusout", (e) => { if (now && e.target === now.control && e.relatedTarget && e.relatedTarget !== now.host) close(false); }],
    [doc, "input", (e) => {
      const el = e.target;
      if (!el || within(e) || el.tagName !== "INPUT") return;
      if (kindOf(el) === "hints") { if (e.isTrusted !== false || now?.control === el) { if (doc.activeElement === el) suggest(el); } return; }
      if (now?.control === el && (now.kind === "date" || now.kind === "when") && el.value) { now.day = now.chosen = el.value.slice(0, 10); now.month = now.day.slice(0, 7); if (now.kind === "when") now.time = el.value.slice(11, 16); redraw(false); }
      else if (now?.control === el && now.kind === "time" && el.value) draw();
    }],
    [win, "scroll", (e) => { if (!now || within(e) || e.target === now.host) return; win.cancelAnimationFrame(frame); frame = win.requestAnimationFrame(() => { if (!now) return; const r = now.control.getBoundingClientRect(); if (!now.sheet && (r.bottom < 0 || r.top > win.innerHeight)) close(false); else place(); }); }],
    [win, "resize", () => { if (now) { if (now.sheet !== (now.kind !== "hints" && narrow())) close(false); else place(); } }],
    [win, "blur", () => { if (now && !now.sheet && doc.activeElement?.tagName === "IFRAME") close(false); }],
  ];
  for (const [where, type, act, how] of on) where.addEventListener(type, act, { capture: true, ...how });
  return () => {
    close(false);
    for (const [where, type, act] of on) where.removeEventListener(type, act, true);
    for (const [el, was] of lists) { el.setAttribute("list", was.list); if (was.auto === null) el.removeAttribute("autocomplete"); else el.setAttribute("autocomplete", was.auto); }
    lists.clear();
  };
}
