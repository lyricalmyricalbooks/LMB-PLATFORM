// "See it with sample shops" (control room, 24 December 2026): every page filled with made-up shops, for looking around
// before real ones arrive. The answers were kept from the walkthrough (make.mjs) and their dates are moved to today.
// While it is on, nothing is saved, sent or changed: anything that isn't a page reading its own list is refused here,
// before it could reach the platform.
//
//   sampleKey(method, path, body) -> the name an answer is kept under
//   moveDates(text, days, months) -> the same words with every date moved on
//   sampleRoom({ load, real }) -> async (method, path, body) -> answer, in place of the platform's

/** Pages about Colophon itself, the same with or without shops: read from the platform as always. */
export const FROM_THE_PLATFORM = Object.freeze(["/control/starters", "/control/emails", "/control/emails/shops", "/control/emergency"]);
export const REFUSED = "These are sample shops, so nothing is saved or sent. Go back to your shops to do this for real.";

const DAY = 86_400_000;

export function sampleKey(method, path, body) {
  const { since, ...rest } = body ?? {};
  return `${method} ${path}${Object.keys(rest).length ? ` ${JSON.stringify(rest)}` : ""}`;
}

/** Every full date and time, day and month in the text, moved on. Months move by whole months, so "this month" stays it. */
export function moveDates(text, days, months) {
  const day = (iso) => new Date(Date.parse(`${iso}T12:00:00Z`) + days * DAY).toISOString().slice(0, 10);
  return text.replace(/\b(20\d\d-(?:0[1-9]|1[0-2]))(-(?:0[1-9]|[12]\d|3[01]))?(?![\d-])/g, (all, month, rest) => {
    if (rest) return day(all);
    const [y, m] = month.split("-").map(Number);
    return new Date(Date.UTC(y, m - 1 + months, 1)).toISOString().slice(0, 7);
  });
}

export function sampleRoom({ load, real, now = () => new Date() }) {
  let kept = null;
  const open = () => (kept ??= load().then((text) => {
    const made = new Date(JSON.parse(text).madeAt);
    const today = now();
    const midnight = (date) => Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
    const days = Math.round((midnight(today) - midnight(made)) / DAY);
    const months = (today.getUTCFullYear() - made.getUTCFullYear()) * 12 + today.getUTCMonth() - made.getUTCMonth();
    return JSON.parse(moveDates(text, days, months)).answers;
  }));
  return async (method, path, body) => {
    if (method === "GET" && FROM_THE_PLATFORM.includes(path)) return real(method, path, body);
    const answers = await open();
    const key = sampleKey(method, path, body);
    // A copy, because a page may sort or add to what it was given.
    if (Object.hasOwn(answers, key)) return structuredClone(answers[key]);
    throw new Error(method === "GET" ? "The sample shops don't have this. Go back to your shops to see it." : REFUSED);
  };
}
