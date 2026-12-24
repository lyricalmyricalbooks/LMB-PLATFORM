// Made-up trade accounts for Customers › Trade accounts in the admin fixture. Nothing here reaches a server.
import type { tradeApi, TradePage } from "../app/admin/trade/tradeApi";
import type { TradeShop } from "../app/admin/trade/tradeView";
import { cleanTradeRules } from "../shared/tradeRules";

const DAY = 86_400_000, at = (days: number) => new Date(Date.now() - days * DAY).toISOString();
/** Each shop's orders: how many days ago, how much, and for one still owed how many days until it is due. */
type Sample = [name: string, email: string, more: Partial<TradeShop>, orders: Array<[ago: number, total: number, due?: number]>];
const SAMPLES: Sample[] = [
  ["Harbour Goods", "orders@harbourgoods.example", { terms: 30 }, [[6, 720, 24], [31, 640], [58, 590], [92, 480], [118, 430], [151, 390]]],
  ["The Corner Pantry", "hello@cornerpantry.example", {}, [[15, 410], [47, 380], [80, 360], [124, 270]]],
  ["Juniper & Rye", "buying@juniperrye.example", { terms: 30 }, [[36, 545, -6], [71, 520], [105, 310]]],
  ["Ferry Street Market", "shop@ferrystreet.example", {}, [[27, 330], [62, 250], [95, 180]]],
  ["Little Fern", "studio@littlefern.example", { terms: 15 }, [[4, 265, 11], [40, 220]]], ["Oak Lane Gifts", "hello@oaklane.example", {}, [[20, 250]]],
  ["Marlow & Co", "stock@marlow.example", { status: "paused" }, [[170, 300]]], ["Pocket Bakery", "team@pocketbakery.example", {}, []], ["The Print Room", "desk@printroom.example", { terms: 60 }, []],
  ["Sunday Supply", "hi@sundaysupply.example", { status: "asked", createdAt: at(2), note: "We're a small gift shop by the water. We'd love to carry the mugs and the linen." }, []],
  ["Nine Elms Books", "orders@nineelms.example", { status: "asked", createdAt: at(1), note: "Bookshop with a homeware table." }, []],
];

/** `none`: nothing set up yet, `first`: prices set and nobody added, `asked`: only two asking, `error`: it can't be read. */
export function sampleTrade(kind: string): Partial<typeof tradeApi> {
  const chosen = kind === "none" || kind === "first" ? [] : kind === "asked" ? SAMPLES.filter((s) => s[2].status === "asked") : SAMPLES;
  const rules = cleanTradeRules(kind === "none" ? null : { percentOff: 40, steps: [{ minQty: 12, percentOff: 45 }, { minQty: 36, percentOff: 50 }], minFirst: 250, minNext: 100, asks: true });
  let page: TradePage = {
    rules, more: false, shops: chosen.map(([name, id, more]) => ({ id, name, status: "approved", createdAt: at(200), terms: 0, ...more })),
    orders: chosen.flatMap(([, id, , orders]) => orders.map(([ago, total, due], i) => ({
      id: `${id}-${i}`, stockistId: id, createdAt: at(ago), paymentStatus: "paid", status: "shipped", total, subtotal: total,
      ...(due === undefined ? {} : { invoice: { days: 30, dueAt: at(-due), paidAt: null } }),
    }))),
  };
  return {
    load: async () => { if (kind === "error") throw new Error("offline"); return page; },
    saveShop: async (id, change) => { page = { ...page, shops: [...page.shops.filter((s) => s.id !== id), { id, name: id, status: "approved", createdAt: "", ...page.shops.find((s) => s.id === id), ...change }] }; },
    removeShop: async (id) => { page = { ...page, shops: page.shops.filter((s) => s.id !== id) }; },
    saveRules: async (next) => { page = { ...page, rules: next }; },
    welcome: async () => ({ sent: true }),
  };
}
