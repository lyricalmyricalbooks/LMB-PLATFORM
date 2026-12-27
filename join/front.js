// Colophon's own shopfront (site/pages/scenes.js), put up piece by piece beside the sign-up questions as they are answered
// (the new way to start a shop, 27 December 2026): the walls, then what's in the window, then the awning and the name on
// the sign. The admin draws the same one (apps/shop/src/app/admin/overview/ShopFront.tsx). Colours are the look's tokens.
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const INK = "var(--cl-on-tile, #1f1e1b)", WHITE = "var(--rp-surface)", MINT = "var(--cl-mint)", SKY = "var(--cl-sky)", APRICOT = "var(--cl-apricot)", LILAC = "var(--cl-lilac)";
const rect = (x, y, w, h, r, fill, more = "") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"${more}/>`;

/** `stage` 0 to 3: how much of it is up. `services` puts a mirror and bottles in the window in place of a cup and a vase. */
export function shopFront({ stage = 3, name = "", services = false } = {}) {
  const shown = name || "Your shop", size = Math.min(19, (190 / Math.max(7, shown.length)) * 1.75).toFixed(1);
  const door = "M534 252v-68a28 28 0 0156 0v68z";
  const things = services
    ? `<path d="M452 206v-28a14 14 0 0128 0v28z" fill="${INK}"/><circle cx="466" cy="181" r="7" fill="${APRICOT}"/>${rect(490, 184, 14, 25, 5, LILAC)}`
    : `${rect(444, 182, 27, 27, 7, WHITE)}${rect(444, 191, 27, 7, 0, APRICOT)}<path d="M471 188h4a7 7 0 010 14h-4" fill="none" stroke="${INK}" stroke-width="5"/>${rect(486, 176, 22, 33, 6, LILAC)}`;
  const faint = ` fill-opacity=".09"`;
  return `<svg viewBox="372 16 268 254" data-stage="${stage}" focusable="false">${rect(-900, 252, 2400, 10, 0, INK)}
${rect(408, 92, 206, 160, 18, WHITE, stage > 0 ? "" : ` fill-opacity=".55"`)}
${stage > 1 ? `${rect(428, 152, 88, 68, 12, SKY)}${things}${rect(428, 209, 88, 11, 5, INK)}` : rect(428, 152, 88, 68, 12, INK, faint)}
<path d="${door}" fill="${stage > 0 ? MINT : INK}"${stage > 0 ? "" : faint}/>${stage > 0 ? `<circle cx="578" cy="212" r="4.5" fill="${INK}"/>` : ""}
${stage > 2 ? `${[0, 1, 2, 3, 4].map((i) => `<path d="M${396 + i * 46} 82h46v36a23 19 0 01-46 0z" fill="${i % 2 ? LILAC : INK}"/>`).join("")}${rect(396, 78, 230, 16, 8, INK)}${rect(418, 30, 186, 40, 12, WHITE)}<text x="511" y="${(50 + size * 0.35).toFixed(1)}" text-anchor="middle" font-weight="700" font-size="${size}" letter-spacing="-.4" fill="${INK}">${esc(shown)}</text>${rect(452, 69, 8, 10, 0, INK)}${rect(562, 69, 8, 10, 0, INK)}` : ""}</svg>`;
}
