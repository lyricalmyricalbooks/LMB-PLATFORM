// The Getting started board (control room, December 2026): every new shop in the column it has reached, so one stuck on
// the way stands out. The waitlist is the board's first column and comes from its own call (platformControls.js).
//
//   setup  its shop is being made, or made and not open to shoppers yet, with the step it is on
//   open   open to shoppers, no sale yet
//   sold   got its first sale in the last 60 days
//
// Read only. A shop's steps are the same ones the sign-up funnel counts (signupFunnel.js). To keep the reading small,
// only shops made in the last year that haven't had a first sale longer ago are looked into.
//
// Clients passed in:
//   registry  listShops()
//   shopData  get(shopId, path)
//   presses   optional: the front door's store, list(), for older shops still in setup mode
//   signups   optional: list(), for the owner's first name
import { ControlError, adminOf, eachInTurn } from "./controlRoom.js";
import { FUNNEL_STAGES, funnelStage } from "./signupFunnel.js";
import { setupPress } from "./setupPresses.js";
import { salesOf } from "./sales.js";
import { PLANS } from "../setup/steps.js";

const DAY = 86_400_000;
/** A shop on the way that nobody has touched for this many days is marked stuck. */
export const STUCK_DAYS = 4;
/** A first sale stays on the board this long, then the shop is simply one of your shops. */
export const SOLD_DAYS = 60;
const LOOK_BACK_DAYS = 365;

/** What a shop is doing next at each stage, and its number out of STEPS. */
const NEXT = Object.freeze({
  signedUp: "Hasn’t opened its admin yet",
  reachedHome: "Adding a first product",
  firstProduct: "Setting up getting paid",
  paid: "Getting ready to open",
});
export const STEPS = Object.keys(NEXT).length;

/** The newest date written anywhere in the shop's own setup list, or null. */
export function lastTouched(start) {
  let newest = null;
  const look = (value, depth) => {
    if (typeof value === "string") {
      const at = /^\d{4}-\d{2}-\d{2}/.test(value) ? Date.parse(value) : NaN;
      if (Number.isFinite(at) && (newest === null || at > newest)) newest = at;
    } else if (value && typeof value === "object" && depth < 3) for (const inner of Object.values(value)) look(inner, depth + 1);
  };
  look(start, 0);
  return newest;
}

const wholeDays = (from, to) => Math.max(0, Math.floor((to - from) / DAY));

/** The column and words for one live shop, or null when it is past the board. */
export function boardCard({ row, start, settings, nowMs }) {
  const made = Date.parse(row.liveAt ?? row.createdAt ?? "");
  const joined = Date.parse(row.createdAt ?? "");
  const base = { shopId: row.shopId, name: row.pressName || row.shopId, website: row.website ?? null };
  const sales = salesOf(row, nowMs);
  const stage = funnelStage(start, settings);
  const sold = Date.parse(sales?.firstOrderOn ?? (typeof start?.done?.firstSale === "string" ? start.done.firstSale : ""));
  if (stage === "firstOrder" || sales?.weeks.some((week) => week.orders) || Number.isFinite(sold)) {
    if (!Number.isFinite(sold) || nowMs - sold > SOLD_DAYS * DAY) return null;
    return { column: "sold", ...base, soldOn: new Date(sold).toISOString(), days: Number.isFinite(joined) ? wholeDays(Date.parse(new Date(joined).toISOString().slice(0, 10)), sold) : null };
  }
  if (stage === "open") return { column: "open", ...base, days: Number.isFinite(joined) ? wholeDays(joined, nowMs) : null };
  const touched = Math.max(lastTouched(start) ?? 0, Number.isFinite(made) ? made : 0);
  const quiet = touched ? wholeDays(touched, nowMs) : null;
  return { column: "setup", ...base, step: FUNNEL_STAGES.findIndex((s) => s.id === stage) + 1, steps: STEPS, next: NEXT[stage], quiet, stuck: quiet !== null && quiet >= STUCK_DAYS };
}

export function createGettingStarted({ admins, registry, shopData, presses = null, signups = null, now = () => new Date() }) {
  return {
    async board(claims) {
      const nowMs = now().getTime();
      adminOf(claims, admins, nowMs);
      if (!shopData?.get) throw new ControlError(503, "The control room can't read the shops' own records yet.");
      const rows = await registry.listShops();
      const asked = signups ? await signups.list().catch(() => []) : [];
      const owners = new Map(asked.filter((s) => s.shopId && s.ownerName).map((s) => [s.shopId, String(s.ownerName).trim().split(/\s+/)[0]]));
      const cards = [];
      const unread = [];

      // Being made, or an older shop still in setup mode: it has no records of its own yet.
      const live = new Set(rows.filter((row) => row.status === "live").map((row) => row.shopId));
      for (const record of presses?.list ? await presses.list() : []) {
        if (record.status === "expired" || (record.shopId && live.has(record.shopId))) continue;
        const press = setupPress(record, { shop: null, now: nowMs });
        cards.push({
          column: "setup", shopId: null, pressId: press.pressId, name: press.pressName || "No name yet", owner: null, website: null,
          step: press.guide.done, steps: press.guide.total, next: press.stage === "making" ? "Its shop is being made" : press.guide.next,
          quiet: press.idleDays, stuck: press.flag === "stuck" || (press.stage === "setup" && press.idleDays !== null && press.idleDays >= STUCK_DAYS), email: press.ownerEmail,
        });
      }

      const wanted = rows.filter((row) => {
        if (row.status !== "live" || row.testShop === true || row.closure || row.billing?.access === "closed" || !(PLANS[row.plan] ?? { shop: true }).shop) return false;
        if (nowMs - Date.parse(row.createdAt ?? "") > LOOK_BACK_DAYS * DAY) return false;
        const sold = Date.parse(row.sales?.firstOrderOn ?? "");
        return !(nowMs - sold > SOLD_DAYS * DAY);
      });
      await eachInTurn(wanted, 6, async (row) => {
        try {
          const [start, settings] = await Promise.all([shopData.get(row.shopId, "firstWeek/start"), shopData.get(row.shopId, "settings/website")]);
          const card = boardCard({ row, start, settings, nowMs });
          if (card) cards.push({ ...card, owner: owners.get(row.shopId) ?? null, email: row.ownerEmail ?? null });
        } catch {
          unread.push(row.pressName ?? row.shopId);
        }
      });

      const of = (column, order) => cards.filter((card) => card.column === column).sort((a, b) => order(a, b) || a.name.localeCompare(b.name));
      return {
        // Stuck ones first, then the furthest along.
        setup: of("setup", (a, b) => Number(b.stuck) - Number(a.stuck) || (b.step / b.steps) - (a.step / a.steps)),
        open: of("open", (a, b) => (b.days ?? 0) - (a.days ?? 0)),
        sold: of("sold", (a, b) => String(b.soldOn).localeCompare(String(a.soldOn))),
        unread,
      };
    },
  };
}

//   GET /api/control/getting-started  new shops by how far they have got (read only)
export function gettingStartedRoutes(desk) {
  return { "GET /api/control/getting-started": (claims) => desk.board(claims) };
}
