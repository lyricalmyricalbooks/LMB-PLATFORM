// "See it with sample shops" (control room, 24 December 2026): every page filled with made-up shops, for looking around
// before real ones arrive. The answers were kept from the walkthrough (make.mjs) and their dates are moved to today.
// While it is on, nothing is saved, sent or changed: anything that isn't a page reading its own list is refused here,
// before it could reach the platform.
//
//   sampleKey(method, path, body) -> the name an answer is kept under
//   moveDates(text, days, months) -> the same words with every date moved on
//   sampleRoom({ load, real }) -> async (method, path, body) -> answer, in place of the platform's

/** Pages about Colophon itself, the same with or without shops: read from the platform as always. */
export const FROM_THE_PLATFORM = Object.freeze(["/control/starters", "/control/emails", "/control/emails/shops", "/control/emergency", "/control/site-line"]);
export const REFUSED = "These are sample shops, so nothing is saved or sent. Go back to your shops to do this for real.";

const DAY = 86_400_000;
const SLOT = 4 * 60_000;

export function sampleKey(method, path, body) {
  const { since, midnight, after, have, ...rest } = body ?? {};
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

/** One made-up person's page (control-room/peopleDesk.js), from their line in the list. */
function samplePerson(known, nowMs) {
  const ago = (days) => new Date(nowMs - days * DAY).toISOString();
  const inside = known.shops.length > 0;
  return {
    ...known, hasAccount: inside, joinedAt: inside ? known.since : null, block: null, blockable: true, notes: inside ? [{ id: "n1", words: "Met at the spring fair. Likes a call better than an email.", at: ago(20) }] : [],
    devices: inside ? [{ browser: "Safari on iPhone or iPad", firstSeenAt: ago(60), lastSeenAt: ago(0) }, { browser: "Chrome on Mac", firstSeenAt: ago(90), lastSeenAt: ago(3) }] : [],
    emails: inside ? [{ id: "s1", words: "Bill paid (receipt)", subject: "Your Colophon bill is paid", at: ago(6), sent: true, again: true }, { id: "s2", words: "Sign-in code", subject: "Your sign-in code", at: ago(9), sent: true }] : [],
    moreEmails: false, waiting: [], tickets: [], recoveries: [], invites: [], invited: false,
  };
}

/** Made-up orders since midnight, the same ones each time the page asks: busier from late morning to the evening. */
export function sampleSales(shops, from, to) {
  const open = shops.filter((shop) => shop.live && !shop.testShop && !shop.down);
  const sales = [];
  if (!open.length) return sales;
  for (let slot = Math.ceil(from / SLOT); slot * SLOT <= to; slot += 1) {
    const roll = Math.imul(slot ^ (slot >>> 7), 2654435761) >>> 0;
    const hour = new Date(slot * SLOT).getHours();
    if (roll % 100 >= (hour < 6 ? 3 : hour < 9 ? 14 : hour < 21 ? 34 : 16)) continue;
    // Some shops sell more than others.
    const shop = open[Math.floor(((roll >>> 8) % 997) / 997 * ((roll >>> 18) % 997) / 997 * open.length)];
    sales.push({ id: `sample-${slot}`, shopId: shop.shopId, at: new Date(slot * SLOT).toISOString(), cents: 1400 + ((roll >>> 5) % 78) * 100, currency: "CAD" });
  }
  return sales;
}

export function sampleRoom({ load, real, now = () => new Date() }) {
  let kept = null;
  let extraAt = 0;
  const extra = [];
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
    if (path === "/control/live" && Object.hasOwn(answers, key)) {
      const nowMs = now().getTime();
      const { shops, ...rest } = structuredClone(answers[key]);
      const start = Date.parse(body.midnight);
      const all = sampleSales(shops, start, nowMs);
      // While someone watches, one more comes in now and then.
      if (body.after && nowMs - extraAt > 14_000) { extraAt = nowMs; extra.push({ ...sampleSales(shops, nowMs - DAY, nowMs)[extra.length], id: `sample-now-${nowMs}`, at: new Date(nowMs).toISOString() }); }
      if (!extraAt) extraAt = nowMs;
      return { ...rest, now: new Date(nowMs).toISOString(), sales: [...all, ...extra], lastWeek: Math.round(all.length * 0.8), ...(body.after ? {} : { shops }) };
    }
    if (path === "/control/week" && Object.hasOwn(answers, key)) {
      // The dates moved by days, so the week is put back on a Monday.
      const today = now();
      const monday = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()) - ((today.getUTCDay() + 6) % 7) * DAY - ((body.back ?? 0) + 1) * 7 * DAY;
      const on = (ms) => new Date(ms).toISOString().slice(0, 10);
      return { ...structuredClone(answers[key]), from: on(monday), to: on(monday + 6 * DAY) };
    }
    if (path === "/control/people/one") {
      const known = answers["GET /control/people"].people.find((one) => one.email === body?.email);
      if (known) return { person: samplePerson(structuredClone(known), now().getTime()) };
    }
    // A copy, because a page may sort or add to what it was given.
    if (Object.hasOwn(answers, key)) return structuredClone(answers[key]);
    throw new Error(method === "GET" ? "The sample shops don't have this. Go back to your shops to see it." : REFUSED);
  };
}
