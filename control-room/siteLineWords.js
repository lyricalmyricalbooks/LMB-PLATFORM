// What a line across Colophon's website can say and where it can lead (siteLine.js on the server, ui/siteLineUi.js on the
// page, so both agree). The words are the owner's; the link is always one of Colophon's own pages, in the reader's language.

export const LINE_LETTERS = 120;

/** Where the line can lead: [id, what the owner picks, English page and words, French page and words]. */
export const PLACES = Object.freeze([
  ["none", "Nowhere, it only says something", null, null],
  ["start", "Start your shop", ["/join/", "Start your shop"], ["/join/?lang=fr", "Créer ma boutique"]],
  ["pricing", "Pricing", ["/pricing", "See the price"], ["/fr/pricing/", "Voir le prix"]],
  ["websites", "Websites", ["/websites", "See the websites"], ["/fr/websites/", "Voir les sites"]],
  ["status", "Is everything working?", ["/status/", "See how it’s going"], ["/status/?lang=fr", "Voir l’état"]],
  ["help", "Help", ["/help/", "Read how"], ["/fr/help/", "Lire l’aide"]],
].map(([id, words, en, fr]) => Object.freeze({ id, words, en, fr })));

export const TINTS = Object.freeze([["mint", "Mint"], ["sky", "Sky"], ["lilac", "Lilac"], ["apricot", "Apricot"]]);

const toronto = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", year: "numeric", month: "2-digit", day: "2-digit" });
/** The day it is where Colophon is, as 2026-12-28. */
export const lineDay = (ms) => toronto.format(new Date(ms));

/** Whether a kept line shows now: put up, and its last day hasn't passed. */
export const lineShows = (line, ms) => Boolean(line?.on && line.words && !(line.until && line.until < lineDay(ms)));

/** One line as a page of the website draws it, or null when there is nothing to show in that language. */
export function lineIn(line, french) {
  const words = french ? line.wordsFr : line.words;
  if (!words) return null;
  const place = PLACES.find((one) => one.id === line.place)?.[french ? "fr" : "en"] ?? null;
  return { words, ...(place ? { href: place[0], label: place[1] } : {}) };
}
