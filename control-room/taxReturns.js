// Sales tax in the control room (Sales tax plan, step 10): for one shop, the returns past their due date that it hasn't
// marked filed in the Tax centre, and for US shops when the local rate files were last built. Read only.
//
// The periods are worked out the shop's way (apps/shop src/shared/returnPeriods.ts `unfiledReturns`); the server image
// doesn't carry the shop's code, so this is a small copy and taxReturns.test.js checks the two agree. Money isn't counted
// here, so a period with nothing to file is listed too: the words say "not marked filed", never "owes".
//
// Clients passed in:
//   shopData      get(shopId, "settings/website") (the Sales tax answers)
//   stockroomData optional: get(shopId, "settings/taxCenter") (saved returns, `{ data: "<json>" }`)
//   fetch         reads the public rate files' index (`<ratesUrl>/us/index.json`)

const STEP = { monthly: 1, quarterly: 3, yearly: 12, other: 3 };
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const PROVINCES = { BC: "British Columbia", SK: "Saskatchewan", MB: "Manitoba", QC: "Revenu Québec" };
const pad = (n) => String(n).padStart(2, "0");
const lastDay = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const addMonths = (y, m, n) => { const i = y * 12 + (m - 1) + n; return [Math.floor(i / 12), (i % 12) + 1]; };
export const DEFAULT_RATES_URL = "https://lmb-platform-prod.web.app/tax-rates";
/** Rate files older than this were missed by the monthly build. */
export const STALE_DAYS = 40;

/** The shop's calendar day (shops are in Toronto unless their profile says otherwise; a day either way is fine here). */
const dayOf = (now, zone = "America/Toronto") => new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);

function periods(frequency, anchor, now, count, us, zone) {
  const step = STEP[frequency || "quarterly"] || 3;
  const today = dayOf(now, zone);
  const anchorMonth = /^\d{4}-\d{2}/.test(anchor || "") ? Number(anchor.slice(5, 7)) : 1;
  const ty = Number(today.slice(0, 4)), tm = Number(today.slice(5, 7));
  const since = ((ty * 12 + tm - 1) - (ty * 12 + anchorMonth - 1) + 1200) % 1200;
  let [y, m] = addMonths(ty, tm, -(since % step));
  const out = [];
  for (let n = 0; n < count; n += 1) {
    const [ey, em] = addMonths(y, m, step - 1);
    const start = `${y}-${pad(m)}-01`;
    const end = `${ey}-${pad(em)}-${pad(lastDay(ey, em))}`;
    const [dy, dm] = addMonths(ey, em, us ? 1 : step === 12 ? 3 : 1);
    const due = us ? `${dy}-${pad(dm)}-20` : `${dy}-${pad(dm)}-${pad(lastDay(dy, dm))}`;
    const label = step === 12 ? (m === 1 ? String(y) : `${MONTHS[m - 1]} ${y} to ${MONTHS[em - 1]} ${ey}`)
      : step === 1 ? `${MONTHS[m - 1]} ${y}` : `${MONTHS[m - 1]} to ${MONTHS[em - 1]} ${ey}`;
    out.push({ id: `${start}~${end}`, label, start, end, due });
    [y, m] = addMonths(y, m, -step);
  }
  return out;
}

function offices(setup) {
  if (!setup?.registered) return [];
  if (setup.country === "US") return (setup.permits || []).filter((p) => /^[A-Z]{2}$/.test(p?.code || "")).map((p) => ({ id: `us-${p.code}`, name: p.code, frequency: p.frequency }));
  return [{ id: "ca-cra", name: "Canada Revenue Agency", frequency: setup.frequency },
    ...(setup.provinces || []).filter((p) => PROVINCES[p]).map((p) => ({ id: `ca-${p}`, name: PROVINCES[p], frequency: setup.frequency }))];
}

/** Returns past their due date not marked filed, oldest first: [{ key, office, label, due }]. */
export function unfiledReturns(setup, saved, now, count = 12, zone) {
  if (!setup?.registered) return [];
  const today = dayOf(now, zone);
  const first = String(setup.periodStart || setup.doneAt || "").slice(0, 10);
  const out = [];
  for (const office of offices(setup)) {
    const us = office.id.startsWith("us-");
    for (const p of periods(office.frequency, setup.periodStart, now, count, us, zone)) {
      const key = `${office.id}:${p.id}`;
      if ((first && p.end < first) || p.due >= today || saved?.[key]?.filedAt) continue;
      out.push({ key, office: office.name, label: p.label, due: p.due });
    }
  }
  return out.sort((a, b) => a.due.localeCompare(b.due));
}

const parse = (text) => { try { return typeof text === "string" ? JSON.parse(text) : text ?? null; } catch { return null; } };

/** The saved returns from the stockroom's Tax centre record, or {} when it can't be read. */
export async function savedReturnsOf(stockroomData, shopId) {
  if (!stockroomData?.get) return {};
  try {
    const doc = await stockroomData.get(shopId, "settings/taxCenter");
    const tc = parse(doc?.data);
    const saved = tc?.salesTaxReturns;
    return saved && typeof saved === "object" && !Array.isArray(saved) ? saved : {};
  } catch {
    return {};
  }
}

/**
 * When the US rate files were last built: { built, states, stale } or null when the index can't be read. Kept for an hour
 * so the record page doesn't fetch it for every shop.
 */
export function rateFilesStatus({ fetch = globalThis.fetch, ratesUrl = DEFAULT_RATES_URL, now = () => new Date() } = {}) {
  let kept = null;
  return async () => {
    const at = now().getTime();
    if (kept && at - kept.at < 3_600_000) return kept.value;
    let value = null;
    try {
      const res = await fetch(`${ratesUrl.replace(/\/+$/, "")}/us/index.json`, { signal: AbortSignal.timeout(4000) });
      if (res.ok) {
        const index = await res.json();
        const built = typeof index?.built === "string" ? index.built : null;
        value = built ? { built, states: Object.keys(index.states || {}).length, stale: at - Date.parse(built) > STALE_DAYS * 86_400_000 } : null;
      }
    } catch {
      value = null;
    }
    kept = { at, value };
    return value;
  };
}
