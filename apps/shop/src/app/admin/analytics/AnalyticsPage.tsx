// Analytics (11 November 2026, Julian): store traffic for a period you pick. Visitors, visits, page views, where people
// came from, what they looked at, their devices and countries, the path to a purchase and what they searched for.
// Google Analytics when it is connected and recorded visitors, otherwise the shop's own counter (analyticsModel.ts).
// Built from the boards every page opens on (riso/board.tsx); colours from tokens only (analytics.css).
// v4 (12 November 2026): four pages as pills, Overview · Traffic · Products · Checkout (`#analytics/<slug>`, SUB_TABS).
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { BadgePercent, BookOpen, CreditCard, Download, ImagePlus, Link2, Mail, MessageCircleQuestion, PenLine, Send, Truck, UserRoundCheck, Wallet, ChevronRight } from "lucide-react";
import { adminApi } from "../api";
import { getOrdersCached } from "../ordersCache";
import { forgetReports, googleAnalyticsApi, type Ga4Answer } from "../googleAnalytics";
import { resolveRange, trafficShift, trafficWindow, type Preset } from "../overview/overviewRange";
import { ActionMenu, EmptyState, ErrorState, LoadingState, PageActions, PageTabs, SecondaryButton } from "../riso/components";
import { MoreMenu, NotesLine } from "../riso/calm";
import { Bars, Board, BoardTile, Donut, ListCard, PartBar, Photo, RankBars, RowBar, RowPic, TileList, TileRow, type BoardTone } from "../riso/board";
import { TileArt } from "../riso/tileArt";
import { usePhotoFinder } from "../productPhotos";
import { analyticsModel, change, type AnalyticsModel, type Bar, type Pair, type Row } from "./analyticsModel";
import { buildRetentionCohorts, cohortsToCsv, computeLtvMetrics, computeMarginAnalytics, marginsToCsv, type MarginSummary } from "./analyticsCohorts";
import { againstOthers, orderFigures, productTips } from "./storyFigures";
import { FigureStory, orderFacts, OrderParts } from "./FigureStory";
import { campaignOfOrder, sourceOf } from "../overview/overviewTraffic";
import { StoryPart } from "../riso/story";
import { useShopWords } from "../shopWords";
import { SHOP_CURRENCY } from "../moneySign";
import { shopMoney } from "../../../shared/shopCurrency";
import { liveNow, liveSlot } from "../../lib/liveVisitors";
import { useSubTab } from "../settingsLayout";
import { ReportsTab } from "../reports/ReportsTab";
import { NotesTab } from "../reports/NotesTab";
import "../lists.css";
import "./analytics.css";

const PERIODS: Array<{ id: Preset; label: string }> = [
  { id: "today", label: "Today" }, { id: "7d", label: "7 days" }, { id: "30d", label: "30 days" },
  { id: "90d", label: "90 days" }, { id: "ytd", label: "This year" }, { id: "365d", label: "12 months" },
];
const PERIOD_KEY = "lm:analytics-period";
const readPeriod = (): Preset => {
  try { const v = window.localStorage.getItem(PERIOD_KEY) as Preset | null; return v && PERIODS.some(p => p.id === v) ? v : "30d"; } catch { return "30d"; }
};

const fmt = (n: number) => n.toLocaleString("en-CA");
const pct = (n: number | null) => (n === null ? "—" : `${n < 10 ? n.toFixed(1) : Math.round(n)}%`);

type Ga = { status: "loading" | "connected" | "off" | "error"; answer?: Ga4Answer };

/** The line that is open beside the page. */
type Seen = { kind: "source" | "campaign" | "product" | "nothing"; row: Row } | { kind: "finish" } | { kind: "profit" };

type AnPage = "an-overview" | "an-traffic" | "an-products" | "an-checkout" | "an-reports" | "an-notes";
const AN_PAGES: Array<{ id: AnPage; label: string }> = [
  { id: "an-overview", label: "Overview" }, { id: "an-traffic", label: "Traffic" }, { id: "an-products", label: "Products" }, { id: "an-checkout", label: "Checkout" },
];
// Extra features › Reports and notes: two pages that read orders only, so they need no visitor figures and no period.
const OWN_PAGES: typeof AN_PAGES = [{ id: "an-reports", label: "Your reports" }, { id: "an-notes", label: "Notes" }];

export function AnalyticsPage({ setActiveTab, subTab, onSubTabChange, reportsOff }: { /** Shown in place of the reports and notes while their switch is off. */ reportsOff?: ReactNode; setActiveTab?: (tab: string) => void; subTab?: string; onSubTabChange?: (id: string | undefined) => void }) {
  const w = useShopWords();
  const [page, setPage] = useSubTab<AnPage>("an-overview", subTab, onSubTabChange);
  const on = (p: AnPage) => page === p;
  const own = on("an-reports") || on("an-notes");
  const [preset, setPreset] = useState<Preset>(readPeriod);
  const [reload, setReload] = useState(0);
  const [seen, setSeen] = useState<Seen | null>(null);
  const range = useMemo(() => resolveRange(preset), [preset, reload]);
  const shift = trafficShift(range);
  const { fromKey, toKey } = trafficWindow(range);

  const [daily, setDaily] = useState<{ rows: any[] | null; error: boolean }>({ rows: null, error: false });
  const [ga, setGa] = useState<Ga>({ status: "loading" });
  const [orders, setOrders] = useState<any[] | null>(null);
  const [books, setBooks] = useState<any[]>([]);
  const [shopTag, setShopTag] = useState<string | undefined>();

  // The shop's own live count (lib/liveVisitors.ts), for when Google's "on the shop now" isn't there.
  const [liveCounts, setLiveCounts] = useState<Record<string, unknown> | null>(null);
  const [clock, setClock] = useState(() => new Date());
  useEffect(() => { const t = window.setInterval(() => setClock(new Date()), 30_000); return () => window.clearInterval(t); }, []);
  const liveDay = liveSlot(clock).day;
  // Only a real unsubscribe is handed back: the admin fixture's stand-in answers with a promise, and React treats any
  // other return as a broken clean-up and takes the whole admin down when the page is left.
  useEffect(() => {
    const stop: unknown = adminApi.watchLiveVisitors?.(liveDay, setLiveCounts);
    return typeof stop === "function" ? (stop as () => void) : undefined;
  }, [liveDay]);
  const ownLive = liveCounts ? liveNow(liveCounts, clock) : null;

  useEffect(() => { try { window.localStorage.setItem(PERIOD_KEY, preset); } catch { /* this browser only */ } }, [preset]);

  useEffect(() => {
    let live = true;
    setDaily(d => ({ rows: d.rows, error: false }));
    adminApi.getDailyAnalyticsBetween(fromKey, toKey)
      .then((rows: any[]) => { if (live) setDaily({ rows, error: false }); })
      .catch(() => { if (live) setDaily({ rows: null, error: true }); });
    return () => { live = false; };
  }, [fromKey, toKey, reload]);

  useEffect(() => {
    let live = true;
    setGa(g => ({ status: "loading", answer: g.answer }));
    googleAnalyticsApi.report({ startDate: range.startKey, endDate: range.endKey, prevStartDate: range.prevStartKey, prevEndDate: range.prevEndKey })
      .then(answer => { if (live) setGa({ status: answer.connected ? "connected" : answer.code === "no_property" ? "off" : "error", answer }); })
      .catch(() => { if (live) setGa({ status: "error" }); });
    return () => { live = false; };
  }, [range.startKey, range.endKey, range.prevStartKey, range.prevEndKey, reload]);

  useEffect(() => {
    getOrdersCached({ force: reload > 0 }).then(setOrders).catch(() => setOrders([]));
    adminApi.getAllBooks().then(setBooks).catch(() => setBooks([]));
    adminApi.getSettings().then((s: any) => setShopTag(s?.analytics?.ga4MeasurementId)).catch(() => undefined);
  }, [reload]);

  const refresh = useCallback(() => { forgetReports(); setReload(r => r + 1); }, []);

  // Wait for Google's answer before choosing a source, so the page doesn't flip from the counter to Google.
  const report = ga.status === "connected" ? ga.answer?.report : undefined;
  const ready = ga.status !== "loading" && (daily.rows !== null || daily.error);
  const model = useMemo(() => (ready ? analyticsModel({ range, shift, daily: daily.rows, report, streamIds: ga.answer?.streamIds, shopTag, orders, books }) : null),
    [ready, range, shift, daily.rows, report, ga.answer?.streamIds, shopTag, orders, books]);
  const google = model?.source === "google";
  const before = range.before;
  const openGoogle = () => setActiveTab?.("google");
  // Every order the shop has taken, whatever the period: who comes back and what is left after costs.
  const ever = useMemo(() => (Array.isArray(orders)
    ? { cohorts: buildRetentionCohorts(orders), ltv: computeLtvMetrics(orders), margins: computeMarginAnalytics(orders, Object.fromEntries((books || []).map((b: any) => [b.id, b]))) }
    : null), [orders, books]);

  return (
    <div className="rp-stack rp-an" data-testid="analytics-page">
      <PageActions><MoreMenu actions={[
        { label: "Refresh the figures", onSelect: refresh },
        ...(ever ? [
          { label: "Download who came back", onSelect: () => downloadCsv("cohorts.csv", cohortsToCsv(ever.cohorts)) },
          { label: "Download profit by product", onSelect: () => downloadCsv("margins.csv", marginsToCsv(ever.margins)) },
        ] : []),
      ]} /></PageActions>
      <PageTabs label="Analytics pages" current={page} onPick={(id) => setPage(id as AnPage)}
        groups={[{ pages: [...AN_PAGES, ...(reportsOff ? [] : OWN_PAGES)].map((p) => ({ id: p.id, label: p.id === "an-products" ? w("Books") : p.label })) }]} />
      {/* Calmer admin plan, part 2: the period is one menu, and every note about where the figures come from is one line. */}
      {own && (reportsOff || (on("an-reports") ? <ReportsTab orders={orders} books={books} onDownload={downloadCsv} /> : <NotesTab orders={orders} />))}
      {!own && <div className="rp-an-bar">
        <ActionMenu label="Period" text={PERIODS.find((p) => p.id === preset)?.label}
          actions={PERIODS.map((p) => ({ label: p.label, checked: p.id === preset, onSelect: () => setPreset(p.id) }))} />
        {model && <NotesLine notes={[
          google ? "From Google Analytics" : model.source === "shop" ? "Your shop's own counts" : null,
          google && typeof report?.activeNow === "number"
            ? <span key="live"><strong>{fmt(report.activeNow)}</strong> on the shop now</span>
            : ownLive !== null && <span key="live"><strong data-testid="analytics-live">{fmt(ownLive)}</strong> on the shop now</span>,
          model.gap?.kind === "fallback" && "Google recorded nobody on these days",
          ga.status === "error" && <span key="ga">Google Analytics couldn't be read just now <button type="button" className="rp-an-link" onClick={refresh}>Try again</button></span>,
          ga.status === "off" && <button key="connect" type="button" className="rp-an-link" onClick={openGoogle}>Connect Google for every page, country and session</button>,
        ]} />}
      </div>}

      {!own && !model && (daily.error && ga.status === "error" ? <ErrorState title="Your visitor figures couldn't be read" description="Check your connection and try again." onRetry={refresh} /> : <LoadingState label="Reading your visitor figures…" />)}

      {!own && model && (
        <>
          {model.gap?.mismatch && (
            <div className="rp-alert" data-tone="warning" role="status">
              <span className="rp-alert-glyph" aria-hidden="true">!</span>
              <div className="rp-alert-text"><span className="rp-alert-detail">Google Analytics is listening for a different tag than your shop sends ({model.gap.mismatch.tag}), so some visits may be missing.</span></div>
              <div className="rp-alert-actions"><SecondaryButton size="sm" onClick={openGoogle}>Check Google</SecondaryButton></div>
            </div>
          )}

          {on("an-overview") && <>
            <Overview model={model} before={before} productPages={`${w("book")} pages opened`} />
            {ever && ever.ltv.uniqueCustomers > 0 && (
              <section className="rp-an-ever" data-testid="analytics-cohorts-panel" aria-labelledby="an-ever">
                <h2 className="rp-an-h2" id="an-ever">Since you opened</h2>
                <Board label="Customers and profit since you opened">
                  <BoardTile title="Customers who came back" chart="lilac" className="rp-an-back"
                    media={<Donut share={ever.ltv.repeatRatePct / 100} part={`${fmt(ever.ltv.repeatCustomers)} came back`} rest={`${fmt(ever.ltv.uniqueCustomers - ever.ltv.repeatCustomers)} bought once`} />}>
                    <p className="rp-btile-big" data-size="words">{backWords(ever.ltv.repeatRatePct)}</p>
                    <p className="rp-btile-note">A thank-you note or a small code after a first order brings more people back.</p>
                    <div className="rp-btile-foot"><SecondaryButton size="sm" onClick={() => setActiveTab?.("customers")}>See your customers</SecondaryButton></div>
                  </BoardTile>
                  <BoardTile title="Each customer spends" art={ever.ltv.avgRepeat && ever.ltv.avgOnce ? undefined : "coins"}>
                    <p className="rp-btile-big" data-size="money">{shopMoney(ever.ltv.avgLtv, SHOP_CURRENCY)}</p>
                    <p className="rp-btile-note">on average, over all their orders</p>
                    {ever.ltv.avgRepeat > 0 && ever.ltv.avgOnce > 0 && <RankBars label="What each kind of customer spends" rows={[
                      { key: "back", name: "Came back", value: ever.ltv.avgRepeat, text: shopMoney(ever.ltv.avgRepeat, SHOP_CURRENCY), tone: "lilac" },
                      { key: "once", name: "Bought once", value: ever.ltv.avgOnce, text: shopMoney(ever.ltv.avgOnce, SHOP_CURRENCY), tone: "mint" },
                    ]} />}
                  </BoardTile>
                  {/* No product has a cost: "100% profit" would be untrue, so what was sold shows instead. */}
                  {ever.margins.totalCogs > 0 ? (
                    <BoardTile title="Profit" phone>
                      <p className="rp-btile-big" data-size="money">{shopMoney(ever.margins.grossProfit, SHOP_CURRENCY)}</p>
                      <p className="rp-btile-note">{Math.round(ever.margins.grossMarginPct)}% of what you sold, after what the {w("books")} cost you</p>
                      <div className="rp-btile-foot rp-an-profit"><PartBar tall parts={[
                        { key: "kept", value: Math.max(0, ever.margins.grossMarginPct), name: "Profit", look: "ink" },
                        { key: "cost", value: Math.min(100, 100 - ever.margins.grossMarginPct), name: "Costs", look: "soft" }]} />
                        <SecondaryButton size="sm" onClick={() => setSeen({ kind: "profit" })}>{w("See each book")}</SecondaryButton></div>
                    </BoardTile>
                  ) : (
                    <BoardTile title="Sold" chart="sky" art="bag" phone>
                      <p className="rp-btile-big" data-size="money">{shopMoney(ever.margins.grossRevenue, SHOP_CURRENCY)}</p>
                      <p className="rp-btile-note">{w("Your books have no cost saved, so profit can't be worked out here.")}</p>
                    </BoardTile>
                  )}
                </Board>
              </section>
            )}
          </>}

          {on("an-traffic") && <Traffic model={model} visits={google ? "visits" : "visitors"} />}
          {on("an-traffic") && <div className="rp-an-grid">
            <TableCard title="Where visitors came from" head={google ? ["Channel", "Visits", "Share"] : ["Source", "Visitors", "Bought"]} rows={model.sources} onOpen={google ? undefined : (row) => setSeen({ kind: "source", row })}
              empty={google ? "No visits yet" : "Not recorded yet"}
              note={model.ai ? `From AI tools: ${fmt(model.ai.visits)} ${model.ai.visits === 1 ? "visit" : "visits"} · ${fmt(model.ai.orders)} ${model.ai.orders === 1 ? "order" : "orders"}` : undefined} />
            {!!model.campaigns?.length && <TableCard tone="mint" title="Sales from ads and campaigns" head={["Where", "Orders", "Sales"]} rows={model.campaigns} onOpen={(row) => setSeen({ kind: "campaign", row })} empty="" />}
            {google && <TableCard title="Top pages" head={["Page", "Views"]} rows={model.pages} mono empty="No page views yet" />}
            {model.missing.length > 0 && <TableCard title="Pages people couldn't find" head={["Address", "Times"]} rows={model.missing} mono empty="" />}
            {google && <TableCard title="Countries" head={["Country", "Visitors"]} rows={model.countries} empty="No visits yet" />}
            {(model.searches?.length || 0) > 4 && <TableCard title="What people searched for" head={["Search", "Times"]} rows={model.searches} empty="Not recorded yet" />}
            {!!model.noResults?.length && <TableCard tone="apricot" title="Searches that found nothing" head={["Search", "Times"]} rows={model.noResults} onOpen={(row) => setSeen({ kind: "nothing", row })} empty="Not recorded yet" />}
            {!google && (
              <BoardTile title="Top pages and countries" tone="sky" className="rp-an-more" media={<TileArt name="globe" />}>
                <p className="rp-btile-big" data-size="words">See every page and country</p>
                <p className="rp-btile-note">They come with Google Analytics.</p>
                <div className="rp-btile-foot"><SecondaryButton size="sm" onClick={openGoogle}>Connect Google</SecondaryButton></div>
              </BoardTile>
            )}
          </div>}

          {on("an-products") && <Products rows={model.products} onOpen={(row) => setSeen({ kind: "product", row })} />}

          {on("an-checkout") && <Checkout steps={model.funnel?.map(s => ({ ...s, label: w(s.label) })) ?? null} onHelp={() => setSeen({ kind: "finish" })} />}
          {seen && <SeenStory seen={seen} model={model} period={PERIODS.find((p) => p.id === preset)?.label ?? ""} orders={orders || []} books={books} margins={ever?.margins ?? null}
            onClose={() => setSeen(null)} onGo={(tab) => { setSeen(null); setActiveTab?.(tab); }} />}
        </>
      )}
    </div>
  );
}

const goTo = (hash: string) => { window.location.hash = hash; };
const inPeriod = (label: string) => (label === "Today" ? "Today" : label === "This year" ? "This year" : `Last ${label}`);

/** The line that was pressed, with the orders behind it and what to do next. */
function SeenStory({ seen, model, period, orders, books, margins, onClose, onGo }: {
  seen: Seen; model: AnalyticsModel; period: string; orders: any[]; books: any[]; margins: MarginSummary | null; onClose: () => void; onGo: (tab: string) => void;
}) {
  const w = useShopWords();
  const photoOf = usePhotoFinder();
  const when = inPeriod(period);
  const icon = (Icon: typeof Mail) => <Icon size={20} aria-hidden />;

  if (seen.kind === "profit") {
    const rows = [...(margins?.byProduct || [])].sort((a, b) => b.profit - a.profit);
    const uncosted = rows.filter((r) => r.cogs <= 0).length;
    return (
      <FigureStory title={w("Profit by book")} description="Every paid order since you opened" onClose={onClose}
        facts={margins ? [
          { label: "Profit", value: shopMoney(margins.grossProfit, SHOP_CURRENCY), note: `${Math.round(margins.grossMarginPct)}% of what you sold` },
          { label: "What they cost you", value: shopMoney(margins.totalCogs, SHOP_CURRENCY) },
        ] : []}
        steps={margins ? [{ key: "csv", icon: icon(Download), title: "Download it", note: "As a spreadsheet", onClick: () => downloadCsv("margins.csv", marginsToCsv(margins)) }] : []}>
        {uncosted > 0 && <p className="rp-storynone">{w(uncosted === 1 ? "One book has no cost saved, so all it sold counts as profit. Open it to add the cost." : `${uncosted} books have no cost saved, so all they sold counts as profit. Open one to add its cost.`)}</p>}
        <StoryPart title={w("Each book")}>
          <ul className="rp-storylines">{rows.map((r) => (
            <li key={r.id}><a className="rp-storygo" href={`#catalog/book/${encodeURIComponent(r.id)}`}><Photo src={photoOf({ id: r.id, title: r.title })} name={r.title} size={42} />
              <span className="rp-storyline-main"><strong>{r.title}</strong><small>{fmt(r.units)} sold, {r.cogs > 0 ? `${Math.round(r.marginPct)}% kept` : "no cost saved"}</small></span><b>{shopMoney(r.profit, SHOP_CURRENCY)}</b><ChevronRight size={18} aria-hidden /></a></li>
          ))}</ul>
        </StoryPart>
      </FigureStory>
    );
  }

  if (seen.kind === "finish") {
    const step = (key: string) => model.funnel?.find((s) => s.key === key)?.count ?? 0;
    const bags = step("add_to_cart"), started = step("checkout_start"), paid = step("purchase");
    const line = (Icon: typeof Mail, hash: string, title: string, note: string) => (
      <li key={hash}><a className="rp-storygo" href={hash}><RowPic tone="sky" icon={Icon} /><span className="rp-storyline-main"><strong>{title}</strong><small>{note}</small></span><ChevronRight size={18} aria-hidden /></a></li>
    );
    return (
      <FigureStory title="Help more people finish" description={when} onClose={onClose} facts={[
        { label: "Put something in the bag", value: fmt(bags), note: `${fmt(paid)} of them bought` },
        { label: "Left while paying", value: fmt(Math.max(0, started - paid)), note: `of ${fmt(started)} who started` },
      ]}>
        <StoryPart title="Worth a look">
          <ul className="rp-storylines">
            {line(Truck, "#settings/shipping", "What they pay in the end", "Shipping that surprises people is a common reason to leave")}
            {line(CreditCard, "#settings/payments", "The ways they can pay", "A wallet button saves typing a card on a phone")}
            {line(MessageCircleQuestion, "#settings/questions", "What you ask them", "Every question they must answer is one more thing to do")}
            {line(BadgePercent, "#discounts", "A small offer", "Free shipping over an amount, or money off a first order")}
            {line(UserRoundCheck, "#bring-people-back", "The bags they left", "See what's waiting, and the reminders that go out")}
          </ul>
        </StoryPart>
      </FigureStory>
    );
  }

  const { row } = seen;
  if (seen.kind === "nothing") return (
    <FigureStory title={`“${row.label}”`} description="People searched for this and found nothing" onClose={onClose}
      facts={[{ label: "Searched", value: fmt(row.value), note: `${row.value === 1 ? "time" : "times"}, ${when.toLowerCase()}` }]}
      steps={[{ key: "add", icon: icon(BookOpen), title: w("Open your books"), note: "Add it, or change one", onClick: () => onGo("catalog") }]}>
      <StoryPart title="What helps"><ul className="rp-storylines">
        <li><span className="rp-storyline-main"><strong>You sell it under another name</strong><small>{w("Add this word to that book's tags, so the next search finds it.")}</small></span></li>
        <li><span className="rp-storyline-main"><strong>You don't sell it yet</strong><small>People came looking for it, so it may be worth adding.</small></span></li>
      </ul></StoryPart>
    </FigureStory>
  );

  if (seen.kind === "product") {
    const book = books.find((b) => b.id === row.key);
    const figures = orderFigures(model.paid.filter((o) => (o.items || []).some((i: any) => i?.id === row.key)), orders);
    const than = againstOthers(row, model.products || []);
    const tips = productTips(book);
    return (
      <FigureStory title={w(row.label)} description={when} onClose={onClose}
        facts={[
          { label: "Views", value: fmt(row.value) },
          { label: "Bought", value: fmt(row.sold || 0), note: figures.orders.length ? `in ${figures.orders.length} ${figures.orders.length === 1 ? "order" : "orders"}` : "none in these days" },
          ...(row.sold ? [{ label: "Views that ended in a sale", value: row.extra ?? "—", note: than ?? undefined }] : []),
        ]}
        chart={{ title: `Views each ${model.grain}`, bars: model.viewsOf(row.key).map((b, i, all) => ({ key: b.key, value: b.value, tip: `${b.label}: ${fmt(b.value)} ${b.value === 1 ? "view" : "views"}`, axis: i === 0 || i === all.length - 1 ? b.label : undefined })) }}
        steps={book ? [
          { key: "open", icon: icon(PenLine), title: "Open it", note: "Photos, words and price", onClick: () => goTo(`#catalog/book/${encodeURIComponent(row.key)}`) },
          { key: "post", icon: icon(Send), title: "Post about it", note: "On your social pages", onClick: () => goTo(`#social-posts/book/${encodeURIComponent(row.key)}`) },
        ] : []}>
        {tips.length > 0 && <StoryPart title="What may hold it back"><ul className="rp-storylines">{tips.map((t) => (
          <li key={t.key}><a className="rp-storygo" href={`#catalog/book/${encodeURIComponent(row.key)}`}><RowPic tone="apricot" icon={t.key === "words" ? PenLine : t.key === "soldout" ? BookOpen : ImagePlus} /><span className="rp-storyline-main"><strong>{t.title}</strong><small>{t.note}</small></span><ChevronRight size={18} aria-hidden /></a></li>
        ))}</ul></StoryPart>}
        <OrderParts figures={figures} bought={false} />
      </FigureStory>
    );
  }

  const source = seen.kind === "source";
  const figures = orderFigures(model.paid.filter((o) => (source ? sourceOf(o) === row.key : campaignOfOrder(o)?.key === row.key)), orders);
  return (
    <FigureStory title={row.label} description={source ? `People who came from here, ${when.toLowerCase()}` : `${row.sub || "Campaign"}, ${when.toLowerCase()}`} onClose={onClose}
      facts={[...(source ? [{ label: "Visitors", value: fmt(row.value), note: row.extra ? `${row.extra} bought` : undefined }] : []), ...orderFacts(figures)]}
      steps={[
        { key: "link", icon: icon(Link2), title: "Make a link to share", note: "It counts its own visits and sales", onClick: () => onGo("campaignLinks") },
        ...(figures.orders.length ? [{ key: "people", icon: icon(Wallet), title: "See your customers", note: "What each has spent", onClick: () => onGo("customers") }] : []),
      ]}>
      <OrderParts figures={figures} none="Nobody who came from here has bought in these days. A link to one product often does better than a link to your front page." />
    </FigureStory>
  );
}

function downloadCsv(filename: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

const against = (pair: Pair, before: string) => { const d = change(pair); return d ? `${d} vs ${before}` : `None ${/^the .*days before|^the .*months before/.test(before) ? "in " : ""}${before} either`; };
function backWords(pctBack: number) {
  if (pctBack <= 0) return "Nobody has bought twice yet";
  if (pctBack >= 45 && pctBack <= 55) return "About half your customers buy again";
  const oneIn = Math.round(100 / pctBack);
  return pctBack > 55 ? "Most of your customers buy again" : `About 1 in ${oneIn} customers buys again`;
}

/** Visitors with their bars, the orders they made, and how many of them bought. */
function Overview({ model, before, productPages }: { model: AnalyticsModel; before: string; productPages: string }) {
  const per = model.grain;
  const seen = !!model.visitors && model.visitors.cur > 0;
  const bars = (pick: (b: Bar) => number, what: (n: number) => string) => model.bars.map((b, i, all) => ({
    key: b.key, value: pick(b), tip: `${b.label}: ${what(pick(b))}`, axis: i === 0 || i === all.length - 1 ? b.label : undefined,
  }));
  const extra = [
    model.sessions && `${fmt(model.sessions.cur)} visits`,
    model.views && `${fmt(model.views.cur)} ${model.views.what === "products" ? productPages : "page views"}`,
  ].filter(Boolean).join(", ");
  return (
    <Board label="Your visitors at a glance">
      <BoardTile title="Visitors" tone="lilac" aside={model.visitors ? against(model.visitors, before) : undefined}>
        <p className="rp-btile-big">{model.visitors ? fmt(model.visitors.cur) : "—"}</p>
        {seen && extra && <p className="rp-btile-note">{extra}</p>}
        {seen ? <Bars tone="ink" ends label={`Visitors per ${per}`} bars={bars((b) => b.visitors, (n) => `${fmt(n)} ${n === 1 ? "visitor" : "visitors"}`)} />
          : <p className="rp-btile-empty">{model.visitors ? "Nobody has come by in this period yet." : "Not recorded yet"}</p>}
      </BoardTile>
      <BoardTile title="Orders" tone="mint" phone>
        <p className="rp-btile-big">{fmt(model.orders.cur)}</p>
        <p className="rp-btile-note">{against(model.orders, before)}</p>
        {model.orders.cur > 0 && <Bars tone="ink" ends label={`Orders per ${per}`} bars={bars((b) => b.orders, (n) => `${fmt(n)} ${n === 1 ? "order" : "orders"}`)} />}
      </BoardTile>
      <BoardTile title="Bought something" chart="apricot" art="bag" phone>
        <p className="rp-btile-big">{pct(model.conversion.cur)}</p>
        <p className="rp-btile-note">{model.conversion.cur === null ? "No visitors yet" : model.conversion.cur > 0 ? `About 1 visitor in ${fmt(Math.max(1, Math.round(100 / model.conversion.cur)))}` : "Nobody has bought in this period yet"}</p>
        {model.conversion.prev !== null && <p className="rp-btile-foot rp-btile-note">It was {pct(model.conversion.prev)} {before}</p>}
      </BoardTile>
    </Board>
  );
}

/** Where people come from, what they hold in their hand and what they type into the search box. */
function Traffic({ model, visits }: { model: AnalyticsModel; visits: string }) {
  const sources = model.sources || [];
  const devices = model.devices || [];
  const searches = model.searches || [];
  const all = sources.reduce((n, r) => n + r.value, 0);
  const [top] = sources;
  return (
    <Board label="Your visitors, in short">
      <BoardTile title="Most came from" tone="lilac" className="rp-an-back"
        media={top ? <Donut share={top.value / Math.max(1, all)} part={top.label} rest="Everywhere else" /> : <TileArt name="globe" />}>
        {top ? <>
          <p className="rp-btile-big" data-size="name">{top.label}</p>
          <p className="rp-btile-line">{fmt(top.value)} {visits}</p>
          {top.sub && <p className="rp-btile-note">{top.sub}</p>}
        </> : <p className="rp-btile-big" data-size="words">{model.sources ? "Nobody has come by in this period" : "Fills in with your first visitors"}</p>}
      </BoardTile>
      <BoardTile title="On what" chart="sky" art={devices.length ? undefined : "card"} phone>
        {devices.length ? <RankBars label="Devices" rows={devices.map((d) => ({ key: d.key, name: d.label, value: d.value, text: d.extra ? `${fmt(d.value)}, ${d.extra}` : fmt(d.value), tone: "sky" as const }))} />
          : <p className="rp-btile-empty">Phones and computers show here.</p>}
      </BoardTile>
      <BoardTile title="They searched for" chart="mint" art={searches.length ? undefined : "chat"} phone>
        {searches.length ? <RankBars label="What people searched for" rows={searches.slice(0, 4).map((r) => ({ key: r.key, name: r.label, value: r.value, text: fmt(r.value) }))} />
          : <p className="rp-btile-empty">Words typed into your shop's search show here.</p>}
      </BoardTile>
    </Board>
  );
}

/** What people look at, with its photo, and what they look at without buying. */
function Products({ rows, onOpen }: { rows: Row[] | null; onOpen: (row: Row) => void }) {
  const w = useShopWords();
  const photoOf = usePhotoFinder();
  if (!rows || !rows.length) return <EmptyState sketch="rows" title={rows ? "Nobody has looked yet" : "Not recorded yet"} description={w("Which books people open shows here once your shop has visitors.")} />;
  const photo = (r: Row) => photoOf({ id: r.key, title: r.label });
  const [top] = rows;
  const best = [...rows].filter((r) => r.sold).sort((a, b) => b.sold! / b.value - a.sold! / a.value)[0];
  const unsold = rows.filter((r) => !r.sold).slice(0, 3);
  const max = Math.max(...rows.map((r) => r.value));
  return (
    <>
      <Board label={w("Books people look at")}>
        <BoardTile title="Most looked at" tone="lilac" media={photo(top) ? <Photo src={photo(top)} name={top.label} /> : undefined}>
          <p className="rp-btile-big" data-size="name">{w(top.label)}</p>
          <p className="rp-btile-line">{fmt(top.value)} {top.value === 1 ? "view" : "views"}</p>
          <p className="rp-btile-note">{top.sold ? `${fmt(top.sold)} bought in the same days` : "Nobody has bought it in these days"}</p>
        </BoardTile>
        <BoardTile title="Looked at, then bought" chart="mint">
          {best ? <>
            <Photo src={photo(best)} name={best.label} size={72} className="rp-an-best" />
            <p className="rp-btile-big" data-size="name">{best.extra ?? "—"}</p>
            <p className="rp-btile-note">{w(best.label)}, the best of these</p>
          </> : <p className="rp-btile-empty">Nothing here has sold in this period yet.</p>}
        </BoardTile>
        <BoardTile title="Looked at, not bought" chart="apricot">
          {unsold.length ? <TileList label="Looked at, not bought">{unsold.map((r) => <TileRow key={r.key} media={<Photo src={photo(r)} name={r.label} size={40} />} name={w(r.label)} onOpen={() => onOpen(r)} note={`${fmt(r.value)} ${r.value === 1 ? "view" : "views"}`} />)}</TileList>
            : <p className="rp-btile-empty">Everything people looked at also sold.</p>}
        </BoardTile>
      </Board>
      <ListCard label={`Most viewed ${w("books")}`}>
        <table className="rp-listtable">
          <caption className="rp-sr-only">Most viewed {w("books")}</caption>
          <thead><tr><th scope="col" colSpan={2}>{w("Book")}</th><th scope="col" className="rp-an-barcol rp-wide"><span className="rp-sr-only">Share of the most viewed</span></th><th scope="col" className="rp-num">Views</th><th scope="col" className="rp-num">Bought</th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.key}>
              <td className="ls-pic"><Photo src={photo(r)} name={r.label} /></td>
              <td><button type="button" className="rp-row-name rp-openname" onClick={() => onOpen(r)}>{w(r.label)}</button>{r.extra && <span className="rp-row-sub">{r.extra} of views ended in a sale</span>}</td>
              <td className="rp-wide"><RowBar value={r.value} max={max} /></td>
              <td className="rp-num">{fmt(r.value)}</td>
              <td className="rp-num">{r.sold ? fmt(r.sold) : <span className="ls-quiet">None</span>}</td>
            </tr>
          ))}</tbody>
        </table>
      </ListCard>
    </>
  );
}

function TableCard({ title, head, rows, empty, mono, action, note, onOpen, tone = "lilac" }: {
  onOpen?: (row: Row) => void;
  title: string; head: string[]; rows: Row[] | null; empty: string; mono?: boolean; action?: { label: string; run: () => void }; note?: string; tone?: BoardTone;
}) {
  const max = Math.max(1, ...(rows || []).map((r) => r.value));
  return (
    <section className="rp-an-card" aria-label={title}>
      <h2 className="rp-an-h2">{title}</h2>
      {!rows || rows.length === 0 ? (
        <p className="rp-an-empty">{rows ? "None in this period" : empty}{action && <> <button type="button" className="rp-an-link" onClick={action.run}>{action.label}</button></>}</p>
      ) : (
        <table>
          <thead><tr>{head.map((h, i) => <th key={h} scope="col" className={i > 0 ? "rp-an-end" : undefined}>{h}</th>)}</tr></thead>
          <tbody>
            {rows.map(r => (
              <tr key={r.key}>
                <td>{onOpen ? <button type="button" className="rp-an-name rp-openname" onClick={() => onOpen(r)}>{r.label}</button> : <span className={mono ? "rp-mono rp-an-path" : "rp-an-name"}>{r.label}</span>}{r.sub && <span className="rp-row-sub">{r.sub}</span>}<RowBar value={r.value} max={max} tone={tone} /></td>
                <td className="rp-an-end">{fmt(r.value)}</td>
                {head.length > 2 && <td className="rp-an-end">{r.extra ?? "—"}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {note && <p className="rp-hint rp-an-note">{note}</p>}
    </section>
  );
}

const STOP_WORDS: Record<string, string> = { add_to_cart: "Before adding to the bag", checkout_start: "Before starting checkout", purchase: "Before paying" };
/** The path to a purchase as four steps getting shorter, and the step that loses the most people. */
function Checkout({ steps, onHelp }: { onHelp: () => void; steps: Array<{ key: string; label: string; count: number; ofPrevious: number | null }> | null }) {
  if (!steps || steps.every(s => s.count === 0)) return <EmptyState sketch="rows" title={steps ? "Nobody yet in this period" : "Not recorded yet"} description="How far people get on the way to paying shows here once your shop has visitors." />;
  const top = Math.max(1, ...steps.map((s) => s.count));
  const drops = steps.map((s, i) => ({ from: steps[i - 1], to: s, lost: i ? steps[i - 1].count - s.count : 0 })).filter((d) => d.from && d.lost > 0).sort((a, b) => b.lost / b.from.count - a.lost / a.from.count);
  const worst = drops[0];
  const last = steps[steps.length - 1];
  return (
    <Board label="Path to a purchase">
      <BoardTile title="Path to a purchase" tone="lilac" className="rp-an-pathtile">
        <ol className="rp-an-funnel">
          {steps.map(s => (
            <li key={s.key}>
              <span className="rp-an-step">{s.label}</span><strong>{fmt(s.count)}</strong>
              <span className="rp-an-track" aria-hidden="true"><i style={{ width: `${Math.max(1, (s.count / top) * 100)}%` }} /></span>
              {s.ofPrevious !== null && <span className="rp-an-of">{pct(s.ofPrevious)} of the step before</span>}
            </li>
          ))}
        </ol>
      </BoardTile>
      <BoardTile title="Where most people stop" chart="apricot" art="list" phone>
        {worst ? <>
          <p className="rp-btile-big" data-size="words">{STOP_WORDS[worst.to.key] || `Before “${worst.to.label.toLowerCase()}”`}</p>
          <p className="rp-btile-note">{fmt(worst.lost)} of {fmt(worst.from.count)} people went no further.</p>
          <div className="rp-btile-foot"><SecondaryButton size="sm" onClick={onHelp}>What to check</SecondaryButton></div>
        </> : <p className="rp-btile-empty">Nobody has dropped out on the way.</p>}
      </BoardTile>
      <BoardTile title="Made it to the end" art="bag" tone="mint" phone>
        <p className="rp-btile-big">{pct((last.count / Math.max(1, steps[0].count)) * 100)}</p>
        <p className="rp-btile-note">of the people who started</p>
      </BoardTile>
    </Board>
  );
}
