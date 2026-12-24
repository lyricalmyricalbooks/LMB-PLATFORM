// Dates and money for ads, in one place: a day is a day in the ad account's own time zone, and a total is worked out the
// same way on the platform and on the shop's page (each day's amount times the days left, the last day included).
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const NO_CENTS = new Set(["JPY", "KRW", "CLP", "ISK", "VND"]);

export const isDay = (value) => typeof value === "string" && DAY.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
/** Today's date in a time zone ("2026-12-24"). */
export function dayIn(timeZone, ms) {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone: timeZone || "UTC", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ms));
  } catch {
    return new Date(ms).toISOString().slice(0, 10);
  }
}
/** How many days from `from` to `to`, both counted: the same day is 1, an earlier `to` is 0 or less. */
export const daysBetween = (from, to) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000) + 1;
export const addDays = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
/** An amount cut to what the currency has: cents, or whole units. */
export const money = (amount, currency) => (NO_CENTS.has(currency) ? Math.round(amount) : Math.round(amount * 100) / 100);
/** Roughly what one US dollar is worth, for the least a day only: a currency not here counts as a dollar. */
const TO_THE_DOLLAR = Object.freeze({
  AED: 4, BRL: 5, CLP: 950, CNY: 7, COP: 4000, CZK: 23, DKK: 7, HKD: 8, HUF: 360, IDR: 16000, ILS: 4, INR: 85, ISK: 140, JPY: 150, KRW: 1400,
  MXN: 18, MYR: 4, NOK: 10, PHP: 57, PLN: 4, RON: 5, SAR: 4, SEK: 10, THB: 34, TRY: 40, TWD: 32, UAH: 42, VND: 25000, ZAR: 18,
});
/** An amount in US dollars as a round one in another currency. */
export const aboutUsd = (dollars, currency) => dollars * (TO_THE_DOLLAR[currency] ?? 1);
/** Millionths, the unit most ad companies count in. */
export const micros = (amount, currency) => Math.round(money(amount, currency) * 100) * 10_000;
export const fromMicros = (value) => Number(value ?? 0) / 1_000_000;
/** The moment a day starts in a time zone, as "2026-12-24T05:00:00.000Z" (`end`: its last second). */
export function dayEdge(day, timeZone, { end = false } = {}) {
  const guess = Date.parse(`${day}T${end ? "23:59:59" : "00:00:00"}Z`);
  const offset = (ms) => {
    try {
      const parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(new Date(ms)).map((p) => [p.type, p.value]));
      return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second) - ms;
    } catch { return 0; }
  };
  const first = guess - offset(guess);
  return new Date(guess - offset(first)).toISOString();
}
