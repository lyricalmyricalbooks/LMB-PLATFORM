// The week (control-room/week.js): last week's orders in one big tile, the shop of the week beside it, and a tile for each
// moment worth a card. The card itself is drawn here as it arrives, with a picture of it to copy.
import { shopPicture } from "../shopPicture.js";
import { blank } from "./rows.js";

const plural = (n, one) => `${n.toLocaleString("en")} ${one}${n === 1 ? "" : "s"}`;
const at = (day) => new Date(`${day.slice(0, 10)}T12:00:00`);
export const dayMonth = (day) => { const d = at(day); return `${d.getDate()} ${d.toLocaleDateString("en", { month: "long" })}`; };

/** What the big tile says over its figure. "Ever" only when every order there has been is in the bars. */
export function weekTitle({ orders, best, whole, bars, before }) {
  if (!orders) return "No orders this week";
  if (best) return whole ? "Your shops sold more than ever" : `The best of the last ${bars.length} weeks`;
  return before === null || orders >= before ? "What your shops sold" : "A quieter week";
}
export function weekChange({ orders, before }) {
  const word = orders === 1 ? "order" : "orders";
  if (before === null) return word;
  return orders === before ? `${word}, the same as the week before` : `${word}, ${Math.abs(orders - before).toLocaleString("en")} ${orders > before ? "more" : "fewer"} than the week before`;
}

function figures({ el, week, money }) {
  const top = Math.max(1, ...week.bars);
  const monday = (i) => { const d = at(week.from); d.setDate(d.getDate() - (week.bars.length - 1 - i) * 7); return `${d.getDate()} ${d.toLocaleDateString("en", { month: "long" })}`; };
  const sums = Object.entries(week.totals).sort(([a], [b]) => a.localeCompare(b)).map(([code, cents]) => money(cents, code).replace(/\.\d\d$/, "")).join(" and ");
  return el("section", { className: "cr-tile cr-week-big", dataset: { tint: "mint" } },
    el("h2", { textContent: weekTitle(week) }),
    el("div", { className: "cr-week-row" },
      el("div", {}, el("p", { className: "cr-week-figure", textContent: week.orders.toLocaleString("en") }), el("p", { className: "cr-week-change", textContent: weekChange(week) }), sums ? el("p", { textContent: sums }) : null),
      el("div", { className: "cr-growth-bars", role: "img", ariaLabel: `Orders each week, oldest first: ${week.bars.join(", ")}` }, ...week.bars.map((n, i) => el("i", { title: `Week of ${monday(i)}: ${plural(n, "order")}`, style: `height: ${n ? Math.max(4, Math.round((n / top) * 100)) : 2}%` })))));
}

const best = ({ el, week, onOpen }) => {
  const tile = el("button", { type: "button", className: "cr-tile cr-week-best" }, shopPicture({ name: week.top.name, website: week.top.website }),
    el("span", { className: "cr-week-best-words" }, el("span", { textContent: "Shop of the week" }), el("b", { textContent: `${week.top.name}, ${plural(week.top.orders, "order")}` })));
  tile.addEventListener("click", () => onOpen(week.top.shopId));
  return tile;
};

const lower = (title) => title[0].toLowerCase() + title.slice(1);
/** "Wabash Pottery: 100 orders" */
const heading = (moment) => `${moment.name}: ${lower(moment.title)}`;

function momentCard({ el, moment, onCard }) {
  let end;
  if (moment.sentAt) end = el("span", { className: "cr-week-sent", textContent: `Card sent on ${dayMonth(moment.sentAt)}` });
  else if (moment.kind === "address") end = el("a", { className: "rp-btn rp-btn-secondary", href: `https://${moment.domain}`, target: "_blank", rel: "noopener", textContent: "See it" });
  else {
    end = el("button", { type: "button", className: "rp-btn rp-btn-primary", textContent: "Send a card", ariaLabel: `Send ${moment.name} a card` });
    end.addEventListener("click", () => onCard(moment));
  }
  return el("li", { className: "cr-tile cr-moment", dataset: { tint: moment.tint } }, shopPicture({ name: moment.name, website: moment.website }),
    el("div", { className: "cr-moment-words" }, el("h3", { textContent: heading(moment) }), el("p", { textContent: moment.story }), end));
}

export function renderWeek({ el, week, money, onCard, onOpen }) {
  if (!week.shops) return [blank({ el }, { art: "shop", tint: "mint", title: "Your shops’ week shows here", words: "Every Monday: what they sold, the shop of the week, and first sales to say well done for." })];
  return [
    el("div", { className: "cr-week-top", dataset: week.top ? {} : { alone: "" } }, figures({ el, week, money }), week.top ? best({ el, week, onOpen }) : null),
    week.moments.length ? el("ul", { className: "cr-moments", ariaLabel: "Good moments" }, ...week.moments.map((moment) => momentCard({ el, moment, onCard })))
      : el("section", { className: "cr-tile cr-week-none" }, el("h2", { textContent: "No big moments this week" }), el("p", { textContent: "First sales, round numbers of orders, best weeks and birthdays show here, ready for a card." })),
  ];
}

/** On Today: one moment, and the way to say well done. */
export function momentTile({ el, moment, onCard }) {
  const send = el("button", { type: "button", className: "rp-btn rp-btn-primary", textContent: "Congratulate" });
  send.addEventListener("click", onCard);
  return el("section", { className: "cr-tile cr-moment-today", dataset: { tint: "lilac" } }, el("h2", { textContent: heading(moment) }), el("p", { textContent: moment.story }), send);
}

const MAX_LINE = 400;
export function renderCard({ el, moment, owner = "", onSend }) {
  const shot = shopPicture({ name: moment.name, website: moment.website });
  const own = el("p", { className: "cr-card-line", hidden: true });
  const card = el("section", { className: "cr-card", dataset: { tint: moment.tint }, ariaLabel: "The card" }, shot,
    el("div", { className: "cr-card-words" }, el("b", { textContent: moment.title }), el("p", { textContent: moment.story }), own, el("p", { className: "cr-card-from", textContent: owner ? `${owner}, colophon` : "colophon" })));
  const line = el("textarea", { className: "rp-textarea", rows: 3, maxLength: MAX_LINE, placeholder: "Congratulations. That’s lovely to see." });
  line.addEventListener("input", () => { own.textContent = line.value.trim(); own.hidden = !own.textContent; });
  const said = el("p", { className: "cr-fix-said", role: "status" });
  const send = el("button", { type: "submit", className: "rp-btn rp-btn-primary", textContent: "Send the card" });
  const copy = el("button", { type: "button", className: "rp-btn rp-btn-secondary", textContent: "Copy the picture" });
  copy.addEventListener("click", async () => {
    try {
      // Safari only allows the copy when the picture is promised inside the press itself.
      await navigator.clipboard.write([new ClipboardItem({ "image/png": drawCard({ card, moment }) })]);
      said.textContent = "Copied. Paste it anywhere.";
    } catch {
      said.textContent = "This browser wouldn’t copy it. Take a screenshot instead.";
    }
  });
  const form = el("form", { className: "cr-write cr-card-form" }, card,
    el("label", { className: "rp-field" }, el("span", { className: "rp-label", textContent: "A line from you, if you like" }), line),
    el("p", { className: "rp-hint", textContent: "It goes to the owner by email and shows on the shop’s Home for two weeks. They can share the picture." }),
    said, el("div", { className: "cr-write-foot" }, send, copy));
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    send.disabled = true;
    said.textContent = "Sending…";
    try { await onSend(line.value.trim()); } catch (failure) { said.textContent = failure.message; send.disabled = false; }
  });
  return form;
}

/** The card as a square picture, drawn in the page: nothing is uploaded. */
async function drawCard({ card, moment }) {
  const look = getComputedStyle(card);
  const S = 1200;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = S;
  const g = canvas.getContext("2d");
  g.fillStyle = look.backgroundColor;
  g.fillRect(0, 0, S, S);
  const image = card.querySelector(".cr-shot img");
  if (image) {
    await image.decode?.().catch(() => {});
    const [x, y, w, h] = [50, 50, S - 100, 640];
    const scale = Math.max(w / image.naturalWidth, h / image.naturalHeight);
    g.save();
    g.beginPath();
    g.roundRect(x, y, w, h, 40);
    g.clip();
    g.drawImage(image, x + (w - image.naturalWidth * scale) / 2, y, image.naturalWidth * scale, image.naturalHeight * scale);
    // A picture drawn from the starter has the shop's name across the top (shopPicture.js); so does this one.
    const band = card.querySelector(".cr-shot > b");
    if (band) {
      g.fillStyle = band.style.background;
      g.fillRect(x, y, w, 104);
      g.fillStyle = band.style.color;
      g.font = `600 54px ${look.fontFamily}`;
      g.textAlign = "center";
      g.fillText(moment.name, S / 2, y + 71, w - 60);
      g.textAlign = "left";
    }
    g.restore();
  }
  g.fillStyle = look.color;
  const face = look.fontFamily;
  const write = (words, size, weight, y, most) => {
    g.font = `${weight} ${size}px ${face}`;
    const lines = [""];
    for (const word of words.split(" ")) { const next = `${lines.at(-1)} ${word}`.trim(); if (lines.at(-1) && g.measureText(next).width > S - 140) lines.push(word); else lines[lines.length - 1] = next; }
    for (const [i, one] of lines.slice(0, most).entries()) g.fillText(one, 70, y + i * size * 1.25);
    return y + Math.min(lines.length, most) * size * 1.25;
  };
  let y = image ? 830 : 420;
  y = write(moment.title, 120, 600, y, 1);
  y = write(moment.name, 48, 600, y - 40, 1);
  write(moment.story, 40, 400, y, 2);
  g.font = `600 38px ${face}`;
  g.fillText("colophon", 70, S - 56);
  return new Promise((done, no) => canvas.toBlob((blob) => (blob ? done(blob) : no(new Error("no picture"))), "image/png"));
}
