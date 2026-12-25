// The front page's moving drawings: flat rounded blocks, the same hand as control-room/artwork.js. Each stands still and
// reads right without its script; waitlist/front.css moves it and waitlist/front.js gives it the shop's own numbers.
import { artSvg } from "../../control-room/artwork.js";

const person = (head, body) => `<circle cx="0" cy="-49" r="11" fill="${head}"/><path d="M-19-4a19 31 0 0138 0z" fill="${body}"/>`;
const WALKERS = [["#1f1e1b", "#1f1e1b"], ["#fff", "#fff"], ["#1f1e1b", "#f0c7f9"], ["#fff", "#1f1e1b"], ["#1f1e1b", "#b0dcff"], ["#1f1e1b", "#a9e8c6"], ["#fff", "#f0c7f9"], ["#1f1e1b", "#fff"]];
const coin = (x, y, cls = "", style = "") => `<g transform="translate(${x} ${y})"><g${cls ? ` class="${cls}"` : ""}${style ? ` style="${style}"` : ""}><circle r="17" fill="#ffd166"/><circle r="11" fill="none" stroke="#1f1e1b" stroke-width="3"/><path d="M0-5V5" stroke="#1f1e1b" stroke-width="3.5" stroke-linecap="round"/></g></g>`;

/** People walk to the shop's door; a coin pops out of the roof as they go in. */
export const shopScene = (label) => `<svg class="scene" viewBox="0 0 640 270" role="img" aria-label="${label}">
<g class="pops">${[0, 1, 2].map((i) => coin(474 + i * 34, 62, "pop", `--i:${i}`)).join("")}</g>
<rect x="408" y="92" width="206" height="160" rx="18" fill="#fff"/>
<rect x="428" y="152" width="88" height="68" rx="12" fill="#b0dcff"/><circle cx="455" cy="196" r="13" fill="#1f1e1b"/><rect x="476" y="176" width="26" height="33" rx="7" fill="#f0c7f9"/><rect x="428" y="209" width="88" height="11" rx="5" fill="#1f1e1b"/>
<path d="M534 252v-68a28 28 0 0156 0v68z" fill="#1f1e1b"/><g class="door"><path d="M534 252v-68a28 28 0 0156 0v68z" fill="#a9e8c6"/><circle cx="578" cy="212" r="4.500" fill="#1f1e1b"/></g>
${[0, 1, 2, 3, 4].map((i) => `<path d="M${396 + i * 46} 72h46v44a23 19 0 01-46 0z" fill="${i % 2 ? "#f0c7f9" : "#1f1e1b"}"/>`).join("")}<rect x="396" y="66" width="230" height="18" rx="9" fill="#1f1e1b"/>
<g class="walkers">${WALKERS.map(([head, body], i) => `<g class="walk" style="--i:${i};--x:${30 + i * 48}px"><g class="bob">${person(head, body)}</g></g>`).join("")}</g>
<rect x="8" y="252" width="624" height="10" rx="5" fill="#1f1e1b"/></svg>`;

/** Coins land on the owner's pile; ours stays empty. */
export const pilesScene = (label, you, us) => `<svg class="scene" viewBox="0 0 320 210" role="img" aria-label="${label}">
${[0, 1, 2, 3, 4, 5].map((i) => `<g class="drop" style="--i:${i}"><rect x="34" y="${134 - i * 20}" width="108" height="17" rx="8.500" fill="${i % 2 ? "#fff" : "#ffd166"}"/></g>`).join("")}
<rect x="18" y="154" width="140" height="48" rx="16" fill="#1f1e1b"/><text x="88" y="185" text-anchor="middle" fill="#fff">${you}</text>
<rect x="176" y="154" width="126" height="48" rx="16" fill="#fff"/><text x="239" y="185" text-anchor="middle" fill="#1f1e1b">${us}</text>
<g class="fly"><circle cx="239" cy="112" r="5" fill="#1f1e1b"/><ellipse cx="233" cy="105" rx="6" ry="4" fill="#fff"/><ellipse cx="245" cy="105" rx="6" ry="4" fill="#fff"/></g></svg>`;

/** Two equal weights on a scale that settles level. */
export const scaleScene = (label, amount, we, you) => `<svg class="scene" viewBox="0 0 320 210" role="img" aria-label="${label}">
<path d="M160 74l34 118a8 8 0 01-8 10h-52a8 8 0 01-8-10z" fill="#1f1e1b"/><g class="beam"><rect x="16" y="66" width="288" height="14" rx="7" fill="#1f1e1b"/>
${[[20, "#fff", "#1f1e1b", we], [190, "#ffcca2", "#1f1e1b", you]].map(([x, fill, ink, who]) => `<g><rect x="${x}" y="2" width="110" height="64" rx="16" fill="${fill}"/><text x="${x + 55}" y="28" text-anchor="middle" fill="${ink}" class="s">${who}</text><text x="${x + 55}" y="54" text-anchor="middle" fill="${ink}" data-thousand>${amount}</text></g>`).join("")}</g><circle cx="160" cy="73" r="12" fill="#a9e8c6"/></svg>`;

/** The free days, turning over one by one. */
export const daysScene = (label, days) => {
  const n = Math.min(days, 21);
  return `<svg class="scene" viewBox="0 0 310 ${Math.ceil(n / 7) * 49 + 4}" role="img" aria-label="${label}">${Array.from({ length: n }, (_, i) => {
    const [x, y, last] = [4 + (i % 7) * 44, 4 + Math.floor(i / 7) * 49, i === n - 1];
    return `<g class="day" style="--i:${i}"><rect x="${x}" y="${y}" width="38" height="43" rx="11" fill="${last ? "#1f1e1b" : i % 3 === 1 ? "#ffcca2" : "#fff"}"/>${last ? `<path d="M${x + 11} ${y + 22}l6 6 11-13" fill="none" stroke="#a9e8c6" stroke-width="4.500" stroke-linecap="round" stroke-linejoin="round"/>` : `<text x="${x + 19}" y="${y + 28}" text-anchor="middle" class="s" fill="#1f1e1b">${i + 1}</text>`}</g>`;
  }).join("")}</svg>`;
};

/** A piggy bank that grows with what the owner would keep. */
export const pigScene = (label) => `<svg class="scene pig" viewBox="0 0 460 330" role="img" aria-label="${label}"><g class="coins">${[0, 1, 2, 3].map((i) => coin(236, 40, "in", `--i:${i}`)).join("")}</g>
<g class="fat"><path d="M372 176c34-4 40-34 20-42" fill="none" stroke="#1f1e1b" stroke-width="10" stroke-linecap="round"/><rect x="142" y="248" width="42" height="62" rx="14" fill="#1f1e1b"/><rect x="292" y="248" width="42" height="62" rx="14" fill="#1f1e1b"/>
<ellipse cx="236" cy="184" rx="146" ry="104" fill="#f0c7f9"/><path d="M118 122l-4-54a10 10 0 0116-8l46 34z" fill="#1f1e1b"/><rect x="66" y="158" width="64" height="66" rx="24" fill="#ffcca2"/><circle cx="87" cy="191" r="6" fill="#1f1e1b"/><circle cx="108" cy="191" r="6" fill="#1f1e1b"/>
<g class="eye"><circle cx="154" cy="152" r="9" fill="#1f1e1b"/></g><rect x="196" y="84" width="80" height="13" rx="6.500" fill="#1f1e1b"/><circle cx="164" cy="196" r="17" fill="#ffcca2"/><path d="M138 226q18 14 34 2" fill="none" stroke="#1f1e1b" stroke-width="6" stroke-linecap="round"/></g><rect x="60" y="306" width="350" height="10" rx="5" fill="#1f1e1b"/></svg>`;

const GOODS = [["mug", "apricot"], ["tee", "sky"], ["plant", "mint"], ["frame", "lilac"], ["candle", "apricot"], ["tote", "mint"], ["notebook", "sky"], ["lamp", "lilac"], ["jar", "mint"], ["pin", "apricot"], ["stickers", "lilac"]];
/** Things for sale riding a belt. Drawn twice so it goes round without a gap. */
export const belt = () => `<div class="belt" aria-hidden="true"><div class="run">${[...GOODS, ...GOODS].map(([id, tint]) => `<span class="${{ apricot: "apr", sky: "sky", mint: "mint", lilac: "lil" }[tint]}">${artSvg(id, tint)}</span>`).join("")}</div><div class="rollers">${"<i></i>".repeat(16)}</div></div>`;
export const truck = () => `<div class="road" aria-hidden="true"><span>${artSvg("truck", "mint")}</span></div>`;
