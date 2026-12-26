// Everyday questions answered from the shop's own records, at once and with no AI (25 December 2026, part 3 of "Make the
// Helper super useful"). Only a whole sentence it knows counts: anything more, or a product it can't tell, goes to the
// AI as before. Pure: chat.ts reads the records and shows the report.
import { addDays, bestSellers, splitRange, totals, type Book, type Order } from "../overview/overviewInsights";
import { trackedStockRows } from "../stockRules";
import { isOwnOrder } from "../../lib/ownerDevice";
import { money } from "../overview/OverviewParts";
import { shopDate } from "../../../shared/preorder";
import { saleActive } from "../../../shared/promotions";
import { cleanLinkPage, LINK_PLACES } from "../../../shared/linkPage";
import type { HelperActivity, HelperJob, HelperNotice, HelperRule } from "../shopHelper";
import { bestDay, daySpans, monthSpans, sparkOf, type Report, type ReportRow } from "./reports";

export type Span = "today" | "yesterday" | "this week" | "last week" | "this month" | "last month" | "in the last 30 days";
export type QuickAsk =
  | { kind: "sales" | "best"; span: Span }
  | { kind: "left"; name: string }
  | { kind: "needs" }
  | { kind: "price"; name: string }
  | { kind: "on_sale" }
  | { kind: "sold_out" }
  | { kind: "codes" }
  | { kind: "waiting_yes" }
  | { kind: "goals" }
  | { kind: "rules" }
  | { kind: "booked"; span: "today" | "this week" }
  | { kind: "link_page" };

const many = (n: number, one: string, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;
/** The ask in plain letters, without a greeting in front or a thank you behind (English & Canadian French). */
export const plain = (words: string) => words.toLowerCase().replace(/[’']/g, "").replace(/[^\p{L}\p{N}\s-]/gu, " ").replace(/\s+/g, " ").trim()
  .replace(/^((hey|hi|hello|bonjour|salut|allo|allô|ok|okay|so|and|good morning|bon matin|please|sil vous plait|svp|quick question|helper|assistant) )+/, "")
  .replace(/^(can|could|would) you (please )?(tell|show) me /, "")
  .replace(/^(peux|pourrais|pouvez|pourriez) (?:tu|vous) (me )?(dire|montrer) /, "")
  .replace(/( (please|thanks|thank you|merci|sil vous plait|svp|right now|now|at the moment|currently|so far|en ce moment|maintenant|jusqua present))+$/, "");

const SPAN = "(today|yesterday|this week|last week|this month|last month|the week|the month)";
const FR_SPAN = "(aujourdhui|aujourd hui|hier|cette semaine|la semaine derniere|la semaine dernière|la semaine passee|la semaine passée|ce mois|ce mois ci|ce mois-ci|le mois dernier|le mois passe|le mois passé)";
const spanOf = (said: string | undefined, usual: Span): Span => {
  if (!said) return usual;
  if (said === "the week" || said === "cette semaine") return "this week";
  if (said === "the month" || said === "ce mois" || said === "ce mois ci" || said === "ce mois-ci") return "this month";
  if (said === "aujourdhui" || said === "aujourd hui") return "today";
  if (said === "hier") return "yesterday";
  if (said.startsWith("la semaine")) return "last week";
  if (said.startsWith("le mois")) return "last month";
  return said as Span;
};

const SALES = [
  new RegExp(`^(?:what (?:did|have) (?:i|we) (?:sell|sold|make|made)|how much (?:did|have) (?:i|we) (?:sell|sold|make|made)|how many (?:orders|sales) (?:did|have) (?:i|we) (?:get|got|had|have)|how (?:are|were) (?:my |our )?sales(?: doing| going)?|(?:show me )?(?:my |our )?sales|(?:show me )?(?:my |our )?orders) ${SPAN}$`),
  new RegExp(`^how (?:am i|are we) doing ${SPAN}$`), new RegExp(`^hows? (?:is )?${SPAN} (?:going|looking|been)$`), new RegExp(`^how did (yesterday|last month) go$`), new RegExp(`^how was (yesterday|last month)$`), /^any sales (today|yesterday)$/,
  new RegExp(`^(?:combien (?:ai[- ]je|jai|avons[- ]nous|on a) (?:vendu|fait)|(?:quelles sont |montre[- ]moi )?mes ventes|mes commandes) ${FR_SPAN}$`),
  new RegExp(`^comment (?:vont|se portent) mes ventes ${FR_SPAN}$`),
  new RegExp(`^combien de commandes ${FR_SPAN}$`),
];
const BEST = new RegExp(`^(?:show me )?(?:(?:what|which) (?:is|are|was|were) )?(?:whats )?(?:my |our |the )?(?:best|top) (?:sellers?|selling products?|products?)(?: (?:of )?${SPAN})?$`);
const BEST_TOO = new RegExp(`^(?:whats|(?:what|which)(?: products?)?(?: is| are| was| were)?) (?:selling|sells|sold)(?: the)? (?:best|most)(?: ${SPAN})?$`);
const BEST_FR = new RegExp(`^(?:(?:quels? sont|cest quoi|montre moi) )?(?:mes |nos |les )?(?:meilleurs? vendeurs?|meilleurs? produits?|produits? les plus vendus)(?: ${FR_SPAN})?$`);
const LEFT = [
  /^how many are left of (.{2,60})$/, /^how many (.{2,60}?) (?:do (?:i|we) have|have (?:i|we) got|are|is there|are there)(?: left| in stock| on hand)?(?: in stock)?$/, /^how many (.{2,60}?) (?:left|in stock)$/, /^(?:is|are) (?:the |my |our )?(.{2,60}?) (?:in stock|sold out|out of stock)$/, /^(?:do (?:i|we) have) (?:any |enough )?(.{2,60}?) left$/,
  /^combien (?:de |d |reste t il de |il reste de )(.{2,60}?) (?:en stock|restant|restants|de disponible)?$/, /^est ce que (?:le |la |les |l )?(.{2,60}?) est (?:en stock|epuise|épuisé|rupture de stock)$/,
];
const NEEDS = /^(?:(?:what|does anything|is there anything that|anything that) needs? (?:me|my attention|doing)|what (?:should|do) i (?:need to )?do (?:today|first|next)|whats (?:next|on today|waiting for me|on my list)|what is waiting for me|(?:is there )?anything (?:i should know|for me)(?: today)?|what needs (?:me|my attention|doing) today|ques?t[- ]ce qui (?:mattend|m attend|a besoin de moi)(?: aujourdhui)?|quoi faire aujourdhui|quai je a faire)$/;
const PRICE = [
  /^(?:what is|whats|how much is|how much are|check) (?:the price of |the cost of )?(?:the |my |our )?(.{2,60}?)(?: price| cost)?$/,
  /^price (?:of |for )?(?:the |my |our )?(.{2,60})$/,
  /^(?:quel est le prix (?:de |du |de la |des |d )?|combien coute |combien coûte )(?:le |la |les |l |mon |ma |mes )?(.{2,60})$/,
];
const PRICE_CHECK = /^(?:what is|whats|how much is|how much are|price of|price for|quel est le prix|combien coute|combien coûte)/;
const ON_SALE = /^(?:what(?:s| is| are)?(?: currently)? on sale|which products? are on sale|(?:show me )?(?:my |our |the )?(?:current )?sales items|products? on sale|ques?t[- ]ce qui est en solde|quels? produits? sont en solde|en solde|mes soldes|en rabais|en promo(?:tion)?)$/;
const SOLD_OUT = /^(?:what(?:s| is| are)? (?:sold out|out of stock)|which products? are (?:sold out|out of stock)|(?:show me )?(?:my |our |the )?(?:sold out|out of stock)(?: products?| items?)?|ques?t[- ]ce qui est (?:epuise|épuisé|en rupture(?: de stock)?)|quels? produits? sont (?:epuises|épuisés|en rupture(?: de stock)?)|produits? (?:epuises|épuisés)|rupture de stock)$/;
const CODES = /^(?:(?:what|which) (?:discount )?codes? are (?:active|working|live|running|on)|(?:show me )?(?:my |our |the )?(?:active |working |live )?(?:discount )?codes?|what discounts? (?:are active|are working|do i have)|any active (?:discount )?codes?|quels? codes?(?: promo| de rabais)? sont actifs?|mes codes?(?: promo| de rabais)?(?: actifs?)?)$/;
const WAITING_YES = /^(?:what(?:s| is| are)? waiting (?:for|on) (?:a yes|my yes|approval)|anything waiting for (?:a yes|my yes|approval)|(?:show me )?(?:pending|waiting) (?:changes|approvals)|what changes need my yes|ques?t[- ]ce qui attend (?:mon oui|mon approbation|une reponse|une réponse)|changements en attente)$/;
const GOALS = /^(?:(?:what are |show me |how are )?(?:my |our )?goals?(?: doing| going)?|how am i doing on (?:my |our )?goals?|quels? sont mes objectifs?|comment vont mes objectifs?|mes objectifs?)$/;
const RULES = /^(?:what do you remember|what are (?:my |our )?(?:helper )?rules|(?:show me )?(?:my |our )?(?:remembered )?rules|what did i ask you to remember|de quoi te souviens[- ]tu|que retiens[- ]tu|quelles? sont mes regles|quelles? sont mes règles|mes regles|mes règles)$/;
const BOOKED = [
  /^(?:whats|what is|anything|show me what is|show me whats) booked (today|this week)$/,
  /^(?:my |our )?bookings (today|this week)$/,
  /^(?:ques?t[- ]ce qui est|quoi de) reserve (aujourdhui|aujourd hui|cette semaine)$/,
  /^mes rendez[- ]vous (aujourdhui|aujourd hui|cette semaine)$/,
];
const LINK_PAGE = /^(?:hows? (?:is )?(?:my |our )?link page(?: doing| going)?|how did (?:my |our )?link page do|link page (?:stats|results|numbers|status)|(?:show me )?(?:my |our )?link page(?: stats| results| numbers)?|comment va ma page de liens|resultats de ma page de liens|résultats de ma page de liens|ma page de liens)$/;
/** Not things on a shelf: questions about these belong to another answer. */
const NOT_GOODS = /\b(orders?|sales?|customers?|people|visitors?|bookings?|subscribers?|reviews?|messages?|tickets?|members?|days?|products?|things?|items?|returns?|emails?|appointments?|spots?|places?|seats?|gift cards?|points|goal|goals|rules?|codes?|discounts?|link page|sold out|on sale|shipping|tax|taxes|today|yesterday|week|month|year|weather)\b/;

export function quickAsk(words: string): QuickAsk | null {
  const said = plain(words);
  if (!said || said.length > 140) return null;
  if (NEEDS.test(said)) return { kind: "needs" };
  if (ON_SALE.test(said)) return { kind: "on_sale" };
  if (SOLD_OUT.test(said)) return { kind: "sold_out" };
  if (CODES.test(said)) return { kind: "codes" };
  if (WAITING_YES.test(said)) return { kind: "waiting_yes" };
  if (GOALS.test(said)) return { kind: "goals" };
  if (RULES.test(said)) return { kind: "rules" };
  if (LINK_PAGE.test(said)) return { kind: "link_page" };
  for (const like of BOOKED) {
    const m = like.exec(said);
    if (m) return { kind: "booked", span: spanOf(m[1], "this week") === "today" ? "today" : "this week" };
  }
  for (const like of SALES) { const m = like.exec(said); if (m) return { kind: "sales", span: spanOf(m[1], "today") }; }
  const best = BEST.exec(said) || BEST_TOO.exec(said) || BEST_FR.exec(said);
  if (best) return { kind: "best", span: spanOf(best[1], "in the last 30 days") };
  if (PRICE_CHECK.test(said) && !/\b(compare|versus|vs|shipping|tax|plan|colophon|in |for me|discount|sale|change|set|raise|lower)\b/.test(said)) {
    for (const like of PRICE) {
      const m = like.exec(said);
      if (m && m[1] && !NOT_GOODS.test(m[1])) return { kind: "price", name: m[1].replace(/^(?:the price of|the cost of) /, "").replace(/ (?:price|cost)$/, "").trim() };
    }
  }
  for (const like of LEFT) { const m = like.exec(said); if (m) return NOT_GOODS.test(m[1]) ? null : { kind: "left", name: m[1] }; }
  return null;
}

/** The days it covers, and as many days before it to compare with. */
export function spanDays(span: Span, now = new Date()) {
  const today = shopDate(now), monday = addDays(today, -((new Date(`${today}T12:00:00Z`).getUTCDay() + 6) % 7)), first = `${today.slice(0, 7)}-01`;
  const lastEnd = addDays(first, -1), lastFirst = `${lastEnd.slice(0, 7)}-01`, beforeEnd = addDays(lastFirst, -1);
  const [startKey, endKey, prevStartKey, prevEndKey] = ({
    today: [today, today, addDays(today, -7), addDays(today, -7)], yesterday: [addDays(today, -1), addDays(today, -1), addDays(today, -8), addDays(today, -8)],
    "this week": [monday, today, addDays(monday, -7), addDays(today, -7)], "last week": [addDays(monday, -7), addDays(monday, -1), addDays(monday, -14), addDays(monday, -8)],
    // The same day of last month, or its last day when it was shorter.
    "this month": [first, today, lastFirst, [`${lastEnd.slice(0, 7)}-${today.slice(8)}`, lastEnd].sort()[0]], "last month": [lastFirst, lastEnd, `${beforeEnd.slice(0, 7)}-01`, beforeEnd],
    "in the last 30 days": [addDays(today, -29), today, addDays(today, -59), addDays(today, -30)],
  } as Record<Span, string[]>)[span];
  return { startKey, endKey, prevStartKey, prevEndKey };
}
const BEFORE: Record<Span, string> = { today: "the same day last week", yesterday: "the same day a week before", "this week": "the same days last week", "last week": "the week before", "this month": "the same days last month", "last month": "the month before", "in the last 30 days": "in the 30 days before" };
const ofSpan = (orders: Order[], span: Span, now: Date) => splitRange(orders.filter((o) => !isOwnOrder(o as any)), spanDays(span, now));
const WEBSITE = "From your website's orders. What you sold in person is on All sales.";

/** `counter`: the shop also sells in person, which these orders don't hold. */
export function salesReport(orders: Order[], span: Span, { now = new Date(), counter = false } = {}): Report {
  const real = orders.filter((o) => !isOwnOrder(o as any)), days = spanDays(span, now), { current, previous } = ofSpan(orders, span, now), t = totals(current), before = totals(previous);
  const versus = previous.length ? `${money(before.net)} from ${many(before.orders, "order")} ${BEFORE[span]}` : `Nothing sold ${BEFORE[span]}`;
  const top = bestSellers(current, 3);
  return {
    tone: "mint", title: `Sales ${span}`, ...(counter ? {} : { from: "your website’s orders" }),
    spark: span === "in the last 30 days" ? undefined : / week$/.test(span) ? bestDay(sparkOf(real, daySpans(days.startKey, 7))) : sparkOf(real, / month$/.test(span) ? monthSpans(days.endKey) : daySpans(addDays(days.endKey, -6), 7, days.endKey)),
    groups: [
      { rows: [{ title: current.length ? many(t.orders, "order") : span === "today" ? "No orders yet" : "No orders", detail: `${versus}${counter ? `. ${WEBSITE}` : ""}`, figure: money(t.net) }] },
      ...(top.length ? [{ heading: "What sold", rows: top.map((b) => ({ title: b.title, figure: `${b.units} sold`, open: `products/${b.id}` })) }] : []),
    ],
    next: [{ label: counter ? "Open All sales" : "Open Analytics", open: counter ? "sales" : "analytics" }],
  };
}

export function bestReport(orders: Order[], span: Span, { now = new Date(), counter = false } = {}): Report {
  const { current } = ofSpan(orders, span, now), all = bestSellers(current, 500).sort((a, b) => b.units - a.units || b.revenue - a.revenue), rows = all.slice(0, 5);
  if (!rows.length) return { title: `Nothing sold ${span}`, intro: counter ? WEBSITE : undefined, groups: [] };
  return { tone: "mint", title: `Best sellers ${span}`, ...(rows.length > 1 ? { headline: rows[0].title } : {}), ...(counter ? {} : { from: "your website’s orders" }), intro: counter ? WEBSITE : undefined, groups: [{ rows: rows.map((b) => ({ title: b.title, figure: `${b.units} sold`, open: `products/${b.id}` })) }], next: [{ label: "Open Analytics", open: "analytics" }] };
}

const wordsOf = (s: unknown) => String(s ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f’']/g, "").split(/[^\p{L}\p{N}]+/u).filter((w) => w && !["the", "a", "an", "of", "my", "our", "copies", "copy", "and"].includes(w)).map((w) => (w.length > 3 ? w.replace(/(?<=ss|sh|ch|x)es$|(?<!s)s$/, "") : w));
/** The products an owner's words name: the one called exactly that, else each whose name or size holds every word. */
export function named(books: Book[], name: string) {
  const want = wordsOf(name);
  if (!want.length) return [];
  const live = books.filter((b: any) => b.status !== "archived");
  const same = live.filter((b) => wordsOf(b.title).join(" ") === want.join(" "));
  return same.length ? same : live.filter((b) => { const has = new Set(wordsOf(b.title)); return want.every((w) => has.has(w)); });
}

/** What is left of what they named, or null when it can't be told: then the AI is asked. */
export function leftReport(books: Book[], name: string): Report | null {
  const found = named(books, name);
  if (!found.length || found.length > 8) return null;
  const rows = trackedStockRows(books), of = (b: Book) => rows.filter((r) => r.bookId === b.id), sum = (list: { stock: number }[]) => list.reduce((n, r) => n + r.stock, 0);
  const says = (n: number) => (n > 0 ? `${n} left` : "Sold out");
  if (found.length === 1) {
    const [b] = found, mine = of(b), title = String(b.title || "Untitled");
    if (!mine.length) return { tone: "sky", title, from: "your products", intro: "You don't count this one, so it never sells out.", groups: [], next: [{ label: "Open the product", open: `products/${b.id}` }] };
    const sizes: ReportRow[] = mine.length > 1 ? mine.map((r: any) => ({ title: String((b as any).variants?.find((v: any) => String(v.id) === String(r.variantId))?.name || "Other"), figure: says(r.stock) })) : [];
    return { tone: "sky", title, from: "your stock", groups: [{ rows: [{ title: b.status === "published" ? "In your shop" : "Not in your shop yet", figure: says(sum(mine)) }] }, ...(sizes.length ? [{ heading: "Each one", rows: sizes }] : [])], next: [{ label: "Open the product", open: `products/${b.id}` }] };
  }
  return { tone: "sky", title: `${found.length} products match`, from: "your stock", groups: [{ rows: found.map((b) => ({ title: String(b.title || "Untitled"), figure: of(b).length ? says(sum(of(b))) : "Not counted", open: `products/${b.id}` })) }] };
}

/** The price of what they named (and any active sale price), or null when ambiguous/missing. */
export function priceReport(books: Book[], name: string, now = new Date()): Report | null {
  const found = named(books, name);
  if (!found.length || found.length > 8) return null;
  const priceLine = (b: any) => {
    const regular = Number(b.retailPrice) || 0;
    if (saleActive(b, now) && Number(b.salePrice) > 0) return { figure: money(Number(b.salePrice)), detail: `On sale (was ${money(regular)})` };
    return { figure: money(regular), detail: b.status === "published" ? "Regular price" : "Draft price" };
  };
  if (found.length === 1) {
    const [b] = found as any[];
    const variants = Array.isArray(b.variants) ? b.variants.filter((v: any) => v && Number(v.price) > 0) : [];
    return {
      tone: "mint", from: "your products", title: String(b.title || "Untitled"),
      groups: [
        { rows: [{ title: "Current price", ...priceLine(b) }] },
        ...(variants.length ? [{ heading: "Each option", rows: variants.map((v: any) => ({ title: String(v.name || "Option"), figure: money(Number(v.price)) })) }] : []),
      ],
      next: [{ label: "Open the product", open: `products/${b.id}` }],
    };
  }
  return {
    tone: "mint", from: "your products", title: `${found.length} products match`,
    groups: [{ rows: found.map((b: any) => ({ title: String(b.title || "Untitled"), ...priceLine(b), open: `products/${b.id}` })) }],
  };
}

/** Every live product currently on sale. */
export function onSaleReport(books: Book[], now = new Date()): Report {
  const active = books.filter((b: any) => b.status === "published" && saleActive(b, now));
  if (!active.length) return { tone: "mint", from: "your products", title: "Nothing is on sale right now", groups: [], next: [{ label: "Plan a sale", does: "sale" }] };
  return {
    tone: "mint", from: "your products", title: `${many(active.length, "product")} on sale`,
    groups: [{
      rows: active.slice(0, 12).map((b: any) => {
        const reg = Number(b.retailPrice) || 0, sale = Number(b.salePrice) || 0;
        const end = b.saleEndsAt ? `Ends ${String(b.saleEndsAt).slice(0, 10)}` : "No end date";
        return { title: String(b.title || "Untitled"), detail: `${reg > 0 ? `Was ${money(reg)}. ` : ""}${end}`, figure: sale > 0 ? money(sale) : "On sale", open: `products/${b.id}` };
      }),
    }],
    next: [{ label: "Open Products", open: "catalog" }],
  };
}

/** Published tracked products with 0 left. */
export function soldOutReport(books: Book[]): Report {
  const live = books.filter((b: any) => b.status === "published");
  const rows = trackedStockRows(live);
  const out = live.filter((b: any) => {
    const mine = rows.filter((r) => r.bookId === b.id);
    return mine.length > 0 && mine.reduce((sum, r) => sum + r.stock, 0) <= 0;
  });
  if (!out.length) return { tone: "sky", from: "your stock", title: "Nothing is sold out", intro: "Every tracked product in your shop has stock left.", groups: [] };
  return {
    tone: "apricot", from: "your stock", title: `${many(out.length, "product")} sold out`,
    groups: [{ rows: out.slice(0, 12).map((b: any) => ({ title: String(b.title || "Untitled"), figure: "Sold out", open: `products/${b.id}` })) }],
    next: [{ label: "What should I restock?", does: "restock" }],
  };
}

/** Active owner-created discount codes (excludes customer-specific madeFor codes — zero PII). */
export function codesReport(discounts: any[], now = new Date()): Report {
  const today = shopDate(now);
  const active = (discounts || []).filter((d) => {
    if (!d || d.isActive === false || d.madeFor) return false;
    const start = d.startDate ? String(d.startDate).slice(0, 10) : "";
    const end = d.expiryDate ? String(d.expiryDate).slice(0, 10) : "";
    return (!start || start <= today) && (!end || end >= today);
  });
  if (!active.length) return { tone: "lilac", from: "your discounts", title: "No active discount codes", groups: [], next: [{ label: "Open Discounts", open: "discounts" }] };
  return {
    tone: "lilac", from: "your discounts", title: `${many(active.length, "active discount")}`,
    groups: [{
      rows: active.slice(0, 12).map((d) => {
        const label = String(d.code || d.title || "Discount");
        const value = d.type === "percentage" ? `${d.value}% off` : d.type === "fixed" ? `${money(Number(d.value) || 0)} off` : d.type === "freeship" ? "Free shipping" : "Offer";
        const end = d.expiryDate ? `Ends ${String(d.expiryDate).slice(0, 10)}` : "No end date";
        const uses = Number(d.usageCount) || 0;
        return { title: label, detail: `${end}${uses ? ` · Used ${uses} ${uses === 1 ? "time" : "times"}` : ""}`, figure: value, open: "discounts" };
      }),
    }],
    next: [{ label: "Open Discounts", open: "discounts" }],
  };
}

/** Helper changes/jobs currently waiting for a yes. */
export function waitingYesReport(items: HelperActivity[]): Report {
  const waiting = (items || []).filter((i) => i.status === "proposed" || i.status === "needs-you");
  if (!waiting.length) return { tone: "mint", from: "Helper activity", title: "Nothing is waiting for a yes", groups: [] };
  return {
    tone: "apricot", from: "Helper activity", title: `${many(waiting.length, "item")} waiting for you`,
    groups: [{
      long: true,
      rows: waiting.slice(0, 10).map((i) => ({
        title: i.summary,
        detail: i.outside ? `Prepared by ${i.by || "your connected AI"}` : i.status === "needs-you" ? "Needs attention on a step" : "Waiting for a yes in Activity",
        figure: i.status === "needs-you" ? "Needs you" : "Waiting",
      })),
    }],
  };
}

/** Active helper goals (zero customer PII). */
export function goalsReport(jobs: HelperJob[]): Report {
  const active = (jobs || []).filter((j) => j.goal?.active);
  if (!active.length) return { tone: "lilac", from: "your Helper goals", title: "No active goals", intro: "Ask me to clear out slow stock or hit a target by a date.", groups: [] };
  return {
    tone: "lilac", from: "your Helper goals", title: `${many(active.length, "active goal")}`,
    groups: [{
      long: true,
      rows: active.slice(0, 10).map((j) => ({
        title: j.title,
        detail: `${j.goal!.aim} · By ${j.goal!.by}`,
        figure: j.status === "needs-you" ? "Needs you" : "Active",
      })),
    }],
  };
}

/** Remembered Helper rules. */
export function rulesReport(rules: HelperRule[]): Report {
  if (!rules.length) return { tone: "lilac", from: "Helper memory", title: "I’m not remembering any rules yet", intro: "Tell me things like “never put the gift set on sale”.", groups: [] };
  return {
    tone: "lilac", from: "Helper memory", title: `I’m remembering ${many(rules.length, "rule")}`,
    groups: [{ long: true, rows: rules.slice(0, 15).map((r) => ({ title: r.text })) }],
  };
}

/** Bookings for today or this week — strictly service name and time only (zero customer PII). */
export function bookedReport(bookings: any[], span: "today" | "this week", now = new Date()): Report {
  const live = (bookings || []).filter((b) => b && b.status !== "cancelled");
  if (!live.length) return { tone: "sky", from: "your calendar", title: `Nothing booked ${span}`, groups: [], next: [{ label: "Open Bookings", open: "bookings" }] };
  const sorted = [...live].sort((a, b) => String(a.start || "").localeCompare(String(b.start || "")));
  const when = (iso: string) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return span === "today"
      ? d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })
      : d.toLocaleString(undefined, { weekday: "short", hour: "numeric", minute: "2-digit" });
  };
  void now;
  return {
    tone: "sky", from: "your calendar", title: `${many(sorted.length, "booking")} ${span}`,
    groups: [{ rows: sorted.slice(0, 12).map((b) => ({ title: String(b.serviceName || "Appointment"), detail: when(String(b.start || "")), figure: b.status === "requested" ? "Requested" : "Booked", open: "bookings" })) }],
    next: [{ label: "Open Bookings", open: "bookings" }],
  };
}

/** Link page status and 28-day visits/taps/places (zero PII). */
export function linkPageReport(settings: any, counts: { days?: { visits?: number; taps?: number; places?: Record<string, number> }[] } | null): Report {
  const page = cleanLinkPage(settings?.linkPage);
  const days = counts?.days || [];
  const visits = days.reduce((s, d) => s + (Number(d.visits) || 0), 0);
  const taps = days.reduce((s, d) => s + (Number(d.taps) || 0), 0);
  const placeTotals = new Map<string, number>();
  for (const d of days) {
    for (const [k, n] of Object.entries(d.places || {})) {
      const label = Object.hasOwn(LINK_PLACES, k) ? (LINK_PLACES as Record<string, string>)[k] : k;
      placeTotals.set(label, (placeTotals.get(label) || 0) + (Number(n) || 0));
    }
  }
  const topPlaces = [...placeTotals.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
  const liveCards = page.cards.filter((c) => !c.off).length;
  return {
    tone: "mint", from: "your link page",
    title: page.on ? "Your link page is on" : "Your link page is off",
    intro: `${many(liveCards, "live card")} · ${page.layout} layout.`,
    groups: [
      {
        rows: [
          { title: "Visits (last 28 days)", figure: visits.toLocaleString() },
          { title: "Card taps (last 28 days)", figure: taps.toLocaleString() },
        ],
      },
      ...(topPlaces.length ? [{ heading: "Where visitors came from", rows: topPlaces.map(([name, n]) => ({ title: name, figure: `${n}` })) }] : []),
    ],
    next: [{ label: "Open Link page", open: "linkPage" }],
  };
}

/** The morning list, asked for. Each row opens its page, or asks for a report that costs nothing. */
export function needsReport(items: HelperNotice[]): Report {
  const left = items.filter((n) => !n.done);
  if (!left.length) return { title: "Nothing needs you", intro: "No late orders, no unread messages, and nothing is running low.", groups: [] };
  const ASKS = { week: "How was my week?", search: "What should I do for Google this week?" } as const;
  return {
    tone: "apricot", from: "your orders, messages and stock", title: `${many(left.length, "thing")} ${left.length === 1 ? "needs" : "need"} you`, ...(left.length > 1 ? { intro: "The most pressing first." } : {}),
    groups: [{ long: true, rows: left.slice(0, 10).map((n): ReportRow => ({ title: n.title, detail: n.why, ...(n.tab ? { open: n.tab } : n.report ? { ask: ASKS[n.report], askLabel: "Show me" } : n.routine === "slow-stock" ? { ask: "Plan a sale", askLabel: "Show me" } : {}) })) }],
  };
}

/** What a later ask is told of it: product names and counts only. */
export const reportSaid = (r: Report) => [r.title, r.intro, ...r.groups.flatMap((g) => g.rows.map((x) => [x.title, x.figure || x.detail].filter(Boolean).join(": ")))].filter(Boolean).join("; ");
