// The new way to start a shop, on the sign-up page (Julian's approved design, 27 December 2026): the same page and the same
// questions, with `data-start="new"` on it. Sign-in asks for nothing else, the terms and the country sit by the shop's
// name, Colophon's shopfront goes up beside the questions, and while the shop is made its website comes into view.
// app.js turns it on once the control room gives it to every shop (GET /api/plans `newStart`).
import { siteFor } from "../signup/startSite.js";
import { shopFront } from "./front.js";

/** The website for these picks out of the gallery's list ([{ id, name, styles }]), or null when none is known. */
export function siteOf(picks, offered) {
  const id = siteFor(picks, offered.map((s) => s.id)), site = offered.find((s) => s.id === id);
  return site ? { id, name: site.name, style: site.styles?.[0]?.id ?? "" } : null;
}

export function turnOn(doc) {
  doc.documentElement.dataset.start = "new";
  doc.querySelector("#fine-name").append(doc.querySelector("#fine"));
}

/** How much of the shopfront is up on each screen: { stage, tone } (pure). */
export function frontAt(at, name) {
  if (at === "ask" || at === "bring" || at === "found") return { stage: 1, tone: "sky" };
  if (at === "name" || at === "later" || at === "soon") return { stage: name ? 3 : 2, tone: "apricot" };
  if (at === "making") return { stage: 3, tone: "apricot" };
  return { stage: 0, tone: "mint" };
}

export function drawFront(doc, { at, name, booked, things }) {
  const box = doc.querySelector("#front"), { stage, tone } = frontAt(at, name);
  const html = shopFront({ stage, name, services: booked && !things });
  doc.querySelector("#beside").dataset.tone = tone;
  // The website stays in place once it has come into view.
  if (box.dataset.drawn === html || (at === "making" && box.dataset.site)) return;
  delete box.dataset.site;
  box.dataset.drawn = html;
  box.innerHTML = html;
}

/** The three lines while the shop is made, each on a real step of the shop maker (signup/making.js rows) (pure). */
export function makingLines(view, { address = "", booked = false, word = (w) => w }) {
  const state = (id) => view.rows.find((r) => r.id === id)?.state ?? "waiting";
  return [
    { id: "shop", state: state("address"), title: word("Your shop"), note: address || word("On its own web address") },
    { id: "site", state: state("store"), title: word(booked ? "A website that suits bookings" : "A website that suits what you sell"), note: word("You can change all of it later") },
    { id: "rest", state: state("stockroom"), title: word(booked ? "Policies and sales tax" : "Delivery, policies and sales tax"), note: word("Filled in for you") },
  ];
}

const TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.500l4.500 4.500L19 7.500"/></svg>';
/** The real website with their name on it, from the sample shops (/demo/), over its picture until it has loaded. */
function drawSite(doc, box, { site, name, address, french, country }) {
  const query = new URLSearchParams({ embed: "1", starter: site.id, ...(site.style ? { style: site.style } : {}), ...(name ? { name } : {}), ...(country === "US" ? { country } : {}), ...(french ? { lang: "fr" } : {}) });
  const make = (tag, props = {}) => Object.assign(doc.createElement(tag), props);
  const win = make("div", { className: "window" }), bar = make("span", { textContent: address || name }), page = make("div", { className: "window-page" });
  const picture = make("img", { alt: "", src: `/control/pictures/${site.id}-${site.style}.webp` });
  picture.addEventListener("error", () => picture.remove());
  const frame = make("iframe", { title: name || site.name, tabIndex: -1 });
  const fit = () => { const scale = page.clientWidth / 1280; if (scale) Object.assign(frame.style, { transform: `scale(${scale})`, height: `${Math.ceil(page.clientHeight / scale)}px` }); };
  // Shown once the sample shop has drawn itself; when it can't be opened, its picture stays.
  const drawn = () => { try { return Boolean(frame.contentDocument?.querySelector("#root > *")); } catch { return false; } };
  const look = (left) => { if (drawn()) setTimeout(() => { frame.dataset.ready = ""; }, 900); else if (left && frame.isConnected) setTimeout(look, 300, left - 1); };
  frame.addEventListener("load", () => { fit(); look(40); });
  frame.src = `/demo/?${query}`;
  page.append(picture, frame);
  win.append(bar, page);
  box.replaceChildren(win);
  new ResizeObserver(fit).observe(page);
}

export function drawNewMaking(doc, view, { name, address, booked, site, country, french, word, say }) {
  const lines = makingLines(view, { address, booked, word });
  doc.querySelector("#start-rows").replaceChildren(...lines.map((line) => {
    const item = doc.createElement("li"), mark = doc.createElement("i"), words = doc.createElement("span");
    item.dataset.state = line.state;
    if (line.state === "done") mark.innerHTML = TICK;
    else if (line.state === "working") mark.innerHTML = '<em class="spin"></em>';
    words.append(Object.assign(doc.createElement("b"), { textContent: line.title }), Object.assign(doc.createElement("small"), { textContent: line.note }));
    item.append(mark, words);
    return item;
  }));
  const stopped = view.phase === "stuck" || view.phase === "soon";
  doc.querySelector("#start-rows").hidden = stopped;
  // Once the pages are online there is something to see: the website comes into view in the shopfront's place.
  const box = doc.querySelector("#front");
  if (site && !stopped && lines[0].state === "done" && box.dataset.site !== site.id) {
    box.dataset.site = site.id;
    drawSite(doc, box, { site, name, address, french, country });
  }
  return { title: name ? say(`Making ${name}`, `Création de ${name}`) : "" };
}
