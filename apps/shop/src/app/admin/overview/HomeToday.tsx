// Home for a shop that sells things (Home redesign, 22 December 2026, design A "One list"): the To do list beside the
// day's takings, then the latest orders and this week's best sellers, and slim lines for the till and Connect Google.
// The greeting is HomeHead (HomePage.tsx). Nothing here reads Firestore: the figures come from HomePage.
import { TileArt } from "../riso/tileArt";
import type { ReactNode } from "react";
import { StatusBadge, type BadgeTone } from "../riso/components";
import { Initials, Photo, PhotoStack } from "../riso/board";
import { bestSellers, isRealPaidOrder, newestSales, orderStatusWords, totals, type Order } from "./overviewInsights";
import { money, orderHref } from "./OverviewParts";
import { SHOP_TZ, addDays, orderDay, shopDayKey } from "../../lib/shopDay";
import { fairWorthShowing, lowText, totalsText } from "../FairToday";
import type { StockroomFair } from "../stockroomBridge";
import { useShopWords } from "../shopWords";
import "./home.css";
import { SHOP_CURRENCY } from "../moneySign";

/** Bars on the takings tile: the last 12 days, today last. */
const BAR_DAYS = 12;

const when = (now: number, opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(undefined, { timeZone: SHOP_TZ, ...opts }).format(now);

/** "Good morning, Julian" by the shop's clock; no name when the sign-in has none. */
export function greeting(name: string, now = Date.now()): string {
  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: SHOP_TZ, hour: "numeric", hourCycle: "h23" }).format(now));
  const part = hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening";
  const first = name.trim().split(/\s+/)[0];
  return `Good ${part}${first && !first.includes("@") ? `, ${first}` : ""}`;
}

/** The fair's takings in the shop's own currency (the till can take others; those stay in its own tile). */
const fairCad = (fair: StockroomFair | null) => (fairWorthShowing(fair) ? fair.totals.filter((t) => t.cur === SHOP_CURRENCY).reduce((s, t) => s + t.amount, 0) : 0);

/** Today's website takings and sales, a bar per day for the last 12 days, and the till's part of today. Pure. */
export function todayFigures(orders: Order[], fair: StockroomFair | null, now = Date.now()) {
  const paid = orders.filter(isRealPaidOrder);
  const today = shopDayKey(now);
  const byDay = (key: string) => totals(paid.filter((o) => orderDay(o.createdAt) === key)).net;
  const site = paid.filter((o) => orderDay(o.createdAt) === today);
  const till = fairWorthShowing(fair) ? fair.sales : 0;
  const bars = Array.from({ length: BAR_DAYS }, (_, i) => addDays(today, i - BAR_DAYS + 1)).map((key) => byDay(key) + (key === today ? fairCad(fair) : 0));
  const days = (from: number, to: number) => { const a = addDays(today, from), z = addDays(today, to); return totals(paid.filter((o) => { const d = orderDay(o.createdAt); return d >= a && d <= z; })).net; };
  return {
    total: totals(site).net + fairCad(fair), siteSales: site.length, tillSales: till, bars,
    /** The same twelve bars a week each, the week ending today last: drawn when the last twelve days were quiet. */
    weeks: Array.from({ length: BAR_DAYS }, (_, i) => (BAR_DAYS - 1 - i) * 7).map((ago) => days(-ago - 6, -ago) + (ago ? 0 : fairCad(fair))),
    // The seven days ending today, and the seven before them.
    week: days(-6, 0) + fairCad(fair), lastWeek: days(-13, -7),
  };
}

/** The best sellers of the shortest stretch that has any, so a quiet week shows the month's instead of an empty tile. Pure. */
export function recentBest(orders: Order[], now = Date.now()) {
  const paid = orders.filter(isRealPaidOrder);
  const today = shopDayKey(now);
  for (const [days, title] of [[7, "Best sellers this week"], [30, "Best sellers, last 30 days"], [90, "Best sellers, last 90 days"]] as const) {
    const rows = bestSellers(paid.filter((o) => orderDay(o.createdAt) >= addDays(today, 1 - days)), 3);
    if (rows.length) return { title, rows };
  }
  return { title: "Best sellers", rows: bestSellers(paid, 3) };
}

/** "This week $612.00, up from $518.00": the week so far against the one before (pure). */
export function weekLine(week: number, lastWeek: number): string {
  if (!week && !lastWeek) return "";
  const move = Math.round(week * 100) === Math.round(lastWeek * 100) ? "the same as the week before" : `${week > lastWeek ? "up" : "down"} from ${money(lastWeek)}`;
  return `Last 7 days ${money(week)}, ${lastWeek ? move : "nothing the week before"}.`;
}

/** The order pill, in the mockup's words: waiting to go out is amber like the To do list, sent is green, a refund amber, a problem red. */
const PILL: Record<string, { tone: BadgeTone; word: string }> = {
  "Paid · to send": { tone: "warning", word: "To ship" },
  Shipped: { tone: "success", word: "Shipped" },
  Completed: { tone: "neutral", word: "Completed" },
  "Pre-order": { tone: "info", word: "Pre-order" },
  Refunded: { tone: "warning", word: "Refunded" },
  "Partly refunded": { tone: "warning", word: "Partly refunded" },
  "Needs attention": { tone: "danger", word: "Needs a look" },
};

/** "Oak stool and 2 more": what an order holds, in one line (pure). */
export function itemsLine(items: Array<{ title?: string; name?: string }>): string {
  const first = items[0]?.title || items[0]?.name || "";
  return !first ? "" : items.length > 1 ? `${first} and ${items.length - 1} more` : first;
}

export function HomeToday({ orders, ordersFailed, fair, combined, photos, todo, extra, slim, onOpen, onOpenTill, onRetry }: {
  /** The shop's orders (the owner's own test orders left out); null while loading. */
  orders: Order[] | null;
  ordersFailed: boolean;
  fair: StockroomFair | null;
  /** Shop + stockroom: the till's line shows. */
  combined: boolean;
  /** Product photos by id, for Latest orders and Best sellers. */
  photos: Record<string, string>;
  /** The To do list (HomePage's TodoList). */
  todo: ReactNode;
  /** Cards after the figures, such as a running fundraiser (HomeFundraiser). */
  extra?: ReactNode;
  /** More slim lines at the foot of the page (Connect Google). */
  slim?: ReactNode;
  onOpen: (tab: string) => void;
  onOpenTill: () => void;
  onRetry: () => void;
}) {
  const w = useShopWords();
  const now = Date.now();
  const figures = orders ? todayFigures(orders, fair, now) : null;
  // Twelve quiet days would draw nothing, so the bars become the last twelve weeks; a shop with no takings at all shows them at rest.
  const byWeek = !!figures && Math.max(...figures.bars, 0) <= 0 && Math.max(...figures.weeks, 0) > 0;
  const bars = figures ? (byWeek ? figures.weeks : figures.bars) : [];
  const max = Math.max(...bars, 0);
  const latest = orders ? newestSales(orders, 4) : [];
  const best = recentBest(orders ?? [], now);
  const fairOn = fairWorthShowing(fair);
  const wait = ordersFailed ? "—" : "…";
  const sales = figures ? figures.siteSales + figures.tillSales : 0;
  // Before the first sale, Best sellers would only be an empty card: Latest orders says it all.
  const everSold = !orders || orders.some(isRealPaidOrder);

  return (
    <>
      <div className="rp-home-grid">
        {todo}
        <section className="rp-home-tile" data-tone="mint" aria-labelledby="home-today">
          <div className="rp-home-card-head">
            <h2 className="rp-home-h2" id="home-today">Today</h2>
            <button type="button" className="rp-home-link" onClick={() => onOpen("analytics")}>Analytics</button>
          </div>
          <strong className="rp-home-big">{figures ? money(figures.total) : wait}</strong>
          <span className="rp-home-line">
            {figures ? `${sales === 0 ? "No sales yet" : sales === 1 ? "1 sale" : `${sales} sales`}${figures.tillSales ? ` (${figures.siteSales} website, ${figures.tillSales} ${fair?.fair ? `at ${fair.fair}` : "at the till"})` : ""}. ${weekLine(figures.week, figures.lastWeek)}`
              : ordersFailed ? <>Orders couldn't be loaded. <button type="button" className="rp-home-link" onClick={onRetry}>Try again</button></> : "Counting…"}
          </span>
          {figures && (
            <>
              <div className="rp-home-bars" role="img" aria-label={max > 0 ? `Takings for the last ${BAR_DAYS} ${byWeek ? "weeks, this week" : "days, today"} last` : `No takings in the last ${BAR_DAYS} weeks`}>
                {bars.map((v, i) => (
                  <span key={i} style={{ height: `${max > 0 ? Math.max(6, (v / max) * 100) : 6}%` }} data-today={i === bars.length - 1 || undefined} />
                ))}
              </div>
              <div className="rp-home-bars-key" aria-hidden="true">
                <span>{when(now - (byWeek ? BAR_DAYS * 7 - 1 : BAR_DAYS - 1) * 864e5, { month: "short", day: "numeric" })}</span>
                <span>{byWeek ? "This week" : "Today"}</span>
              </div>
            </>
          )}
        </section>

        <section className="rp-home-card" aria-labelledby="home-latest" data-wide={everSold ? undefined : ""}>
          <div className="rp-home-card-head">
            <h2 className="rp-home-h2" id="home-latest">Latest orders</h2>
            {latest.length > 0 && <button type="button" className="rp-home-link" onClick={() => onOpen("orders")}>All orders</button>}
          </div>
          {!orders ? <p className="rp-home-empty">{ordersFailed ? "Couldn't load orders." : "Loading…"}</p>
            : !latest.length ? <p className="rp-home-empty">{orders.some((o) => o?.isTest === true) ? "No real orders yet. Test orders are left out here; you can see them on the Orders page." : "No orders yet. Each new one shows up here as soon as someone checks out."}</p>
            : (
              <ul className="rp-home-rows">
                {latest.map((o) => {
                  const pill = PILL[orderStatusWords(o)] || { tone: "neutral" as BadgeTone, word: orderStatusWords(o) };
                  const who = o.customer?.name || o.customer?.email || "Customer";
                  return (
                    <li key={o.id} className="rp-home-order">
                      <span className="rp-home-bought">{o.items?.length ? <PhotoStack size={44} items={o.items.slice(0, 2).map((l: any) => ({ src: photos[l.id], name: l.title || l.name }))} /> : <Initials name={who} size={44} />}</span>
                      <span className="rp-home-who">
                        <a href={orderHref(o.id)}><strong>{who}</strong></a>
                        <span>{[o.orderId ? `#${String(o.orderId).replace(/^#/, "")}` : "Order", o.items?.length ? itemsLine(o.items) : ""].filter(Boolean).join(" · ")}</span>
                      </span>
                      <span className="rp-home-money">{money(o.total ?? 0)}</span>
                      <StatusBadge tone={pill.tone} glyph={false}>{pill.word}</StatusBadge>
                    </li>
                  );
                })}
              </ul>
            )}
        </section>

        {everSold && (
          <section className="rp-home-tile" data-tone="sky" aria-labelledby="home-best">
            <h2 className="rp-home-h2" id="home-best">{orders ? best.title : "Best sellers"}</h2>
            {!orders ? <p className="rp-home-empty">{ordersFailed ? "Couldn't load orders." : "Loading…"}</p>
              : !best.rows.length ? <p className="rp-home-empty">Nothing sold on the website yet. Your best sellers show up here.</p>
              : (
                <ol className="rp-home-podium" data-count={best.rows.length}>
                  {best.rows.map((b) => (
                    <li key={b.id}>
                      <Photo src={photos[b.id]} name={b.title} />
                      <span><strong>{b.title}</strong><em>{b.units} sold · {money(b.revenue)}</em></span>
                    </li>
                  ))}
                </ol>
              )}
          </section>
        )}
      </div>
      <div className="rp-home-slims">
        {extra}
        {combined && (
          <section className="rp-home-card rp-home-slim" aria-labelledby="home-till">
            <div>
              <h2 className="rp-home-h2" id="home-till">Till{fairOn && fair.fair ? ` at ${fair.fair}` : ""}</h2>
              <span className="rp-home-line rp-home-muted">
                {fairOn ? [`${totalsText(fair.totals)} from ${fair.sales} ${fair.sales === 1 ? "sale" : "sales"}, ${fair.units} ${w(fair.units === 1 ? "book" : "books")}`, fair.upload.text, lowText(fair.low) && `Running low: ${lowText(fair.low)}`].filter(Boolean).join(" · ")
                  : "Nothing rung up today"}
              </span>
            </div>
            <button type="button" className="rp-home-go" onClick={onOpenTill}>Open till</button>
            {!fairOn && <TileArt name="card" corner />}
          </section>
        )}
        {slim}
      </div>
    </>
  );
}
