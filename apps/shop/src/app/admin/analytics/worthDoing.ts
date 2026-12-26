// "Worth doing next" on Analytics: up to four things the figures themselves point at, the most costly first. Each is only
// said when the numbers really show it, and names the number. Pure and tested; OverviewTab draws it.
import { stockInfo } from "../catalogList";
import type { AnalyticsModel, Row } from "./analyticsModel";
import { busiestWords, busyTimes, cantBuy, checkoutInside, pageSpeed } from "./salesModel";

export type Nudge = { key: "declined" | "soldout" | "nothing" | "unsold" | "fields" | "slow" | "busiest"; title: string; note: string;
  /** Opens this line's own window… */ row?: Row; /** …or goes to a page. */ hash?: string };

const times = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-CA")} ${n === 1 ? one : many}`;

export function worthDoing(model: AnalyticsModel, books: any[], limit = 4): Nudge[] {
  const out: Nudge[] = [];
  const inside = checkoutInside(model.rows);
  if (inside && inside.declined >= 2) out.push({ key: "declined", title: `${times(inside.declined, "card was", "cards were")} turned down`, note: "A second way to pay gives those people another try.", hash: "#settings/payments" });
  const byId = new Map(books.map((b) => [String(b.id), b]));
  const gone = (cantBuy(model.rows, books) || []).find((r) => r.count >= 3 && stockInfo(byId.get(r.id)).kind === "soldout");
  if (gone) out.push({ key: "soldout", title: `${gone.title} is sold out`, note: `Opened ${times(gone.count, "time")} anyway. Bring it back, or let them ask to be told.`, hash: `#catalog/book/${encodeURIComponent(gone.id)}` });
  const nothing = (model.noResults || []).find((r) => r.value >= 2);
  if (nothing) out.push({ key: "nothing", title: `“${nothing.label}” finds nothing`, note: `Searched for ${times(nothing.value, "time")}.`, row: nothing });
  // Sold out products are looked at and never bought too: that is the line above, not this one.
  const unsold = (model.products || []).find((r) => !r.sold && r.value >= 20 && byId.has(r.key) && stockInfo(byId.get(r.key)).kind !== "soldout");
  if (unsold) out.push({ key: "unsold", title: `${unsold.label} gets looks, not sales`, note: `${times(unsold.value, "view")} and none bought.`, row: unsold });
  if (inside && inside.fields >= 5 && inside.fields > inside.declined) out.push({ key: "fields", title: "People miss a box at checkout", note: `Pay was pressed ${times(inside.fields, "time")} with something left empty.`, hash: "#settings/questions" });
  const phone = pageSpeed(model.rows)?.find((s) => s.device === "phone");
  if (phone && phone.visits >= 20 && phone.slow >= 25) out.push({ key: "slow", title: "Your shop opens slowly on phones", note: `${Math.round(phone.slow)}% of phone visits waited more than 4 seconds. Lighter photos help most.`, hash: "#analytics/traffic" });
  const busiest = busiestWords(busyTimes(model.paid));
  if (busiest) out.push({ key: "busiest", title: "Write just before people buy", note: `Your busiest time is ${busiest}.`, hash: "#newsletter" });
  return out.slice(0, limit);
}
