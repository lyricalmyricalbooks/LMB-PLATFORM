// The front page's moving parts: the visits slider fills the street and the bill, the "what you pay now" slider feeds the
// piggy bank. Drawings move only while they are on screen (front.css), and never for someone who asked for less motion.
import { MONTHS, monthUse, useCost } from "./bill.js";
import { amounts, money } from "./pricing.js";

const french = document.documentElement.lang === "fr-CA";
const t = (en, fr) => (french ? fr : en);
const $ = (id) => document.getElementById(id);
const VISITS = [100, 300, 500, 1_000, 2_000, 3_500, 5_000, 7_500, 10_000, 15_000, 20_000, 30_000];
const number = (n) => n.toLocaleString(french ? "fr-CA" : "en-CA");
const visits = $("visits");
const now = $("now");
const digits = (text) => Number(text.replace(/[^\d.,]/g, "").replace(",", ".")) * 100;
let feeCents = Math.round(digits(document.querySelector('[data-price="fee-cents"]').textContent));
let shown = null;

/** A shop with this many visits: one order for every fifty, and the typical shop's things for sale and newsletter. */
const running = (v) => useCost(monthUse({ ...MONTHS.typical, visits: v, orders: v / 50 })).cents;

/** Rolls the big number to its new amount. */
function roll(to) {
  const from = shown ?? to;
  shown = to;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const start = performance.now();
  const step = (time) => {
    if (shown !== to) return;
    const part = still || from === to ? 1 : Math.min(1, (time - start) / 350);
    $("total").textContent = money(Math.round(from + (to - from) * (1 - (1 - part) ** 3)), french, false);
    if (part < 1) requestAnimationFrame(step);
  };
  step(start);
}

function say(input, words) {
  input.previousElementSibling.querySelector("output").textContent = words;
  input.setAttribute("aria-valuetext", words);
  input.style.setProperty("--at", `${(input.value / input.max) * 100}%`);
}

function draw() {
  const v = VISITS[visits.value];
  const run = running(v);
  say(visits, number(v));
  $("running").textContent = money(run, french, false);
  roll(run + feeCents);
  const street = $("street");
  const busy = visits.value / visits.max;
  street.style.setProperty("--pace", `${(9 - busy * 5).toFixed(1)}s`);
  const people = Math.round(1 + busy * 7);
  street.querySelectorAll(".walk").forEach((one, i) => { one.style.display = i < people ? "" : "none"; });

  const pays = Number(now.value) * 100;
  say(now, money(pays, french));
  const year = Math.round((pays - run - feeCents) * 12 / 100);
  $("keep").textContent = year > 0 ? t(`You’d keep about $${number(year)} a year`, `Vous garderiez environ ${number(year)}\u00a0$ par an`)
    : year === 0 ? t("You’d pay about the same", "Vous paieriez à peu près la même chose") : t("You already pay less than this", "Vous payez déjà moins");
  const pig = document.querySelector(".pig");
  pig.style.setProperty("--fat", (0.72 + Math.min(1, Math.max(0, year) / 1_500) * 0.33).toFixed(3));
  pig.classList.toggle("hungry", year <= 0);
}
visits.addEventListener("input", draw);
now.addEventListener("input", draw);
document.addEventListener("colophon:plans", ({ detail }) => {
  const fee = amounts(detail, french).words["fee-cents"];
  if (fee) { feeCents = Math.round(digits(fee)); draw(); }
});
draw();

const watch = new IntersectionObserver((entries) => { for (const e of entries) e.target.classList.toggle("on", e.isIntersecting); }, { threshold: 0.25 });
for (const part of document.querySelectorAll("[data-moves], .belt, .road")) watch.observe(part);

// One button stops everything that keeps moving.
const stop = $("still");
stop.hidden = false;
stop.addEventListener("click", () => {
  const still = document.body.classList.toggle("still");
  stop.setAttribute("aria-pressed", String(still));
  stop.lastElementChild.textContent = still ? t("Move again", "Animer") : t("Stop moving", "Arrêter");
});
