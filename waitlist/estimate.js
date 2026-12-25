// The pricing page's calculator. The page is built with a typical month already worked out (site/pages/pricing.js uses the
// same functions), so it reads right without this script; here the sliders, the example months, the currency and "what
// you pay now" put the numbers right. All amounts are in the currency shown: a Canadian total is never converted.
import { MICROS, MONTHS, monthUse, useCost } from "./bill.js";
import { money } from "./pricing.js";

/** What each slider can be set to. Every example month is one of the stops. */
export const STEPS = Object.freeze({
  visits: Object.freeze([100, 250, 500, 1_000, 2_000, 3_500, 5_000, 7_500, 10_000, 15_000, 20_000, 30_000]),
  orders: Object.freeze([0, 5, 10, 20, 40, 75, 100, 150, 200, 300, 500, 800]),
  products: Object.freeze([5, 10, 30, 60, 100, 200, 300, 500, 1_000, 2_000]),
  newsletters: Object.freeze([0, 100, 300, 600, 1_000, 1_800, 3_000, 5_000, 10_000]),
});

/** What one lot of each thing costs: [id, how many, which price]. Background work is the calls and the time they take. */
export const LOTS = Object.freeze([
  ["pages", 1, "egressGb"], ["photos", 1, "storageGb"], ["lookups", 100_000, "reads"], ["saves", 100_000, "writes"],
  ["kept", 1, "firestoreGb"], ["work", 1_000, "invocations"], ["emails", 100, "emails"],
]);

export function lotCents(id, currency) {
  const [, many, kind] = LOTS.find((lot) => lot[0] === id);
  const prices = MICROS[currency];
  // A call takes a twentieth of a second of a quarter-GB server, as in monthUse().
  const micros = id === "work" ? many * (prices.invocations + 0.05 * prices.computeGbSeconds) : many * prices[kind];
  return micros / 10_000;
}

/** 21.51 -> "21.5¢" or "21,5 ¢". */
export const lotWords = (cents, french) => (french ? `${cents.toFixed(1).replace(".", ",")}\u00a0¢` : `${cents.toFixed(1)}¢`);

const size = (gb, french) => {
  const big = gb >= 1;
  const n = (big ? gb : gb * 1_000).toLocaleString(french ? "fr-CA" : "en-CA", { maximumFractionDigits: big && gb < 10 ? 1 : 0 });
  return `${n}\u00a0${big ? (french ? "Go" : "GB") : french ? "Mo" : "MB"}`;
};

/** The bill for a month, row by row: { totalCents, rows: [{ id, cents, used }] }, the plan first. The rows add up exactly. */
export function monthBill({ month, feeCents, currency = "CAD", french = false }) {
  const use = monthUse(month);
  const { cents, parts } = useCost(use, currency);
  const used = { visitors: size(use.egressGb, french), photos: size(use.storageGb, french), emails: use.emails.toLocaleString(french ? "fr-CA" : "en-CA") };
  return { totalCents: feeCents + cents, rows: [{ id: "plan", cents: feeCents }, ...Object.entries(parts).map(([id, c]) => ({ id, cents: c, used: used[id] }))] };
}

function decimal(raw) {
  const match = /^(\d{1,7})(?:[.,](\d{1,2}))?$/.exec(String(raw).trim());
  return match ? Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0")) : null;
}

/** What someone would keep in a year, in words, or null when `raw` isn't an amount. */
export function keepWords(raw, totalCents, french = false) {
  const now = decimal(raw);
  if (now === null) return null;
  const year = Math.round(((now - totalCents) * 12) / 100);
  const n = Math.abs(year).toLocaleString(french ? "fr-CA" : "en-CA");
  if (year > 0) return french ? `Vous garderiez environ ${n}\u00a0$ par an` : `You’d keep about $${n} a year`;
  if (year === 0) return french ? "Vous paieriez à peu près la même chose" : "You’d pay about the same";
  return french ? `Vous payez déjà moins. Colophon coûterait environ ${n}\u00a0$ de plus par an` : `You already pay less. Colophon would be about $${n} more a year`;
}

// Apply the entered percentage to one representative payment before multiplying by volume.
export function processingEstimate([count, average, percent, fixed], bill) {
  const sales = /^\d{1,6}$/.test(String(count).trim()) ? Number(count) : null;
  const [value, rate, flat] = [average, percent, fixed].map(decimal);
  if (!sales || !value || rate === null || rate > 10000 || flat === null || !Number.isSafeInteger(bill) || bill < 0) return null;
  const perSale = Math.round(value * rate / 10000) + flat;
  const processing = perSale * sales;
  return { perSale, processing, combined: processing + bill };
}

/** US dollars for someone whose clock is on American time, Canadian dollars for everyone else. */
export function guessCurrency(zone = "") {
  const american = /^(America\/(New_York|Chicago|Denver|Los_Angeles|Phoenix|Detroit|Boise|Anchorage|Juneau|Indiana\/.+|Kentucky\/.+|North_Dakota\/.+)|Pacific\/Honolulu)$/;
  return american.test(zone) ? "USD" : "CAD";
}

function mount(root) {
  const french = document.documentElement.lang === "fr-CA";
  const t = (en, fr) => (french ? fr : en);
  const all = (selector) => [...document.querySelectorAll(selector)];
  const inputs = Object.keys(STEPS).map((id) => document.getElementById(id));
  const now = document.getElementById("now");
  const fees = JSON.parse(root.dataset.fees);
  let currency = guessCurrency(Intl.DateTimeFormat().resolvedOptions().timeZone);
  let total = 0;

  const month = () => Object.fromEntries(inputs.map((input) => [input.id, STEPS[input.id][input.value]]));
  function draw() {
    const chosen = month();
    for (const input of inputs) {
      const words = chosen[input.id].toLocaleString(french ? "fr-CA" : "en-CA");
      input.previousElementSibling.querySelector("output").textContent = words;
      input.setAttribute("aria-valuetext", words);
      input.style.setProperty("--at", `${(input.value / input.max) * 100}%`);
    }
    const bill = monthBill({ month: chosen, feeCents: fees[currency], currency, french });
    total = bill.totalCents;
    for (const spot of all("[data-total]")) spot.textContent = money(total, french, false);
    for (const { id, cents, used } of bill.rows) {
      root.querySelector(`.whole [data-part=${id}]`).style.setProperty("--c", cents);
      root.querySelector(`[data-cents=${id}]`).textContent = money(cents, french, false);
      if (used) root.querySelector(`[data-used=${id}]`).textContent = used;
    }
    for (const button of all("[data-month]")) button.setAttribute("aria-pressed", String(Object.entries(MONTHS[button.dataset.month]).every(([id, n]) => chosen[id] === n)));
    for (const button of all("[data-currency]")) button.setAttribute("aria-pressed", String(button.dataset.currency === currency));
    for (const spot of all("[data-lot]")) spot.textContent = lotWords(lotCents(spot.dataset.lot, currency), french);
    keep();
    cards();
  }
  function keep() {
    const words = keepWords(now.value, total, french);
    now.setAttribute("aria-invalid", String(words === null));
    document.getElementById("keep").textContent = words ?? t("Type what you pay, like 40", "Écrivez ce que vous payez, par exemple 40");
  }

  const own = document.getElementById("own");
  const card = [...own.querySelectorAll("input")];
  let typed = false;
  function cards() {
    if (!typed) card[0].value = String(month().orders);
    const found = processingEstimate(card.map((input) => input.value), total);
    own.querySelector("output").textContent = found
      ? t(`${money(found.processing, false, false)} in card fees, so ${money(found.combined, false, false)} a month with Colophon`, `${money(found.processing, true, false)} de frais de carte, donc ${money(found.combined, true, false)} par mois avec Colophon`)
      : t("Fill in all four. Put 0 for a fee you don’t pay.", "Remplissez les quatre cases. Mettez 0 pour des frais que vous ne payez pas.");
  }

  for (const input of inputs) input.addEventListener("input", draw);
  for (const button of all("[data-month]")) button.addEventListener("click", () => {
    for (const input of inputs) input.value = STEPS[input.id].indexOf(MONTHS[button.dataset.month][input.id]);
    draw();
  });
  for (const button of all("[data-currency]")) button.addEventListener("click", () => { currency = button.dataset.currency; draw(); });
  now.addEventListener("input", keep);
  card[0].addEventListener("input", () => { typed = true; });
  for (const input of card) input.addEventListener("input", cards);
  // The control room's fee, if it has changed since the page was built.
  document.addEventListener("colophon:plans", ({ detail }) => {
    for (const code of Object.keys(fees)) if (Number.isSafeInteger(detail.fees?.[code]?.feeCents)) fees[code] = detail.fees[code].feeCents;
    draw();
  });
  for (const part of all("[data-live]")) part.hidden = false;
  own.hidden = false;
  draw();
}

if (typeof document !== "undefined" && document.getElementById("calc")) mount(document.getElementById("calc"));
