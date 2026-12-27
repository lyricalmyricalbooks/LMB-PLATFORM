// Analytics (11 November 2026, Julian): store traffic for a period you pick. Visitors, visits, page views, where people
// came from, what they looked at, their devices and countries, the path to a purchase and what they searched for.
// Google Analytics when it is connected and recorded visitors, otherwise the shop's own counter (analyticsModel.ts).
// Built from the boards every page opens on (riso/board.tsx); colours from tokens only (analytics.css).
// v4 (12 November 2026): four pages as pills, Overview · Traffic · Products · Checkout (`#analytics/<slug>`, SUB_TABS).
import { saveCsv } from "../xlsxWriter";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { BadgePercent, BookOpen, CreditCard, Download, ImagePlus, Link2, Mail, MessageCircleQuestion, PenLine, Send, Truck, UserRoundCheck, Wallet, ChevronRight } from "lucide-react";
import { adminApi } from "../api";
import { getOrdersCached } from "../ordersCache";
import { forgetReports, googleAnalyticsApi, type Ga4Answer } from "../googleAnalytics";
import { isDayKey, resolveRange, trafficShift, trafficWindow, type CompareMode, type Preset } from "../overview/overviewRange";
import { ActionMenu, Dialog, ErrorState, LoadingState, PageActions, PageTabs, PrimaryButton, SecondaryButton, TextField } from "../riso/components";
import { MoreMenu, NotesLine } from "../riso/calm";
import { Board, BoardTile, Donut, PartBar, Photo, RankBars, RowBar, RowPic, type BoardTone } from "../riso/board";
import { TileArt } from "../riso/tileArt";
import { usePhotoFinder } from "../productPhotos";
import { analyticsModel, sourceWord, type AnalyticsModel, type Row } from "./analyticsModel";
import { buildRetentionCohorts, cohortsToCsv, computeLtvMetrics, computeMarginAnalytics, marginsToCsv, type MarginSummary } from "./analyticsCohorts";
import { againstOthers, orderFigures, productTips } from "./storyFigures";
import { FigureStory, orderFacts, OrderParts } from "./FigureStory";
import { campaignOfOrder, sourceOf } from "../overview/overviewTraffic";
import { StoryPart } from "../riso/story";
import { useShopWords } from "../shopWords";
import { SHOP_CURRENCY } from "../moneySign";
import { shopMoney } from "../../../shared/shopCurrency";
import { orderDay } from "../../lib/shopDay";
import { liveNow, liveSlot } from "../../lib/liveVisitors";
import { useSubTab } from "../settingsLayout";
import { ReportsTab } from "../reports/ReportsTab";
import { NotesTab } from "../reports/NotesTab";
import { SalesChart, ShortAnswers, useDayNotes, WhyTile, WorthTile } from "./OverviewTab";
import { SalesTab } from "./SalesTab";
import { CustomersTab, backWords } from "./CustomersTab";
import { ProductsTab } from "./ProductsTab";
import { CheckoutTab } from "./CheckoutTab";
import { pageSpeed } from "./salesModel";
import { fmt, Tiles } from "./parts";
import "../lists.css";
import "./analytics.css";

const PERIODS: Array<{ id: Preset; label: string }> = [
  { id: "today", label: "Today" }, { id: "7d", label: "7 days" }, { id: "30d", label: "30 days" }, { id: "90d", label: "90 days" },
  { id: "mtd", label: "This month" }, { id: "lastMonth", label: "Last month" }, { id: "ytd", label: "This year" }, { id: "365d", label: "12 months" },
];
/** The days looked at and what they are set beside, kept in this browser. */
type Period = { preset: Preset; from?: string; to?: string; compare: CompareMode };
const PERIOD_KEY = "lm:analytics-period";
const COMPARE_KEY = "lm:analytics-compare";
const readPeriod = (): Period => {
  try {
    const v = window.localStorage.getItem(PERIOD_KEY) || "", compare: CompareMode = window.localStorage.getItem(COMPARE_KEY) === "lastYear" ? "lastYear" : "previous";
    const [from, to] = v.split("..");
    if (isDayKey(from) && isDayKey(to) && from <= to) return { preset: "custom", from, to, compare };
    return { preset: PERIODS.find(p => p.id === v)?.id ?? "30d", compare };
  } catch { return { preset: "30d", compare: "previous" }; }
};

type Ga = { status: "loading" | "connected" | "off" | "error"; answer?: Ga4Answer };

/** The line that is open beside the page. */
type Seen = { kind: "source" | "campaign" | "product" | "nothing"; row: Row } | { kind: "finish" } | { kind: "profit" };

type AnPage = "an-overview" | "an-sales" | "an-traffic" | "an-products" | "an-customers" | "an-checkout" | "an-reports" | "an-notes";
const AN_PAGES: Array<{ id: AnPage; label: string }> = [
  { id: "an-overview", label: "Overview" }, { id: "an-sales", label: "Sales" }, { id: "an-traffic", label: "Traffic" }, { id: "an-products", label: "Products" }, { id: "an-customers", label: "Customers" }, { id: "an-checkout", label: "Checkout" },
];
/** The pages that go while the control room has the fuller analytics off. */
const FULLER: AnPage[] = ["an-sales", "an-customers"];
// Extra features › Reports and notes: two pages that read orders only, so they need no visitor figures and no period.
const OWN_PAGES: typeof AN_PAGES = [{ id: "an-reports", label: "Your reports" }, { id: "an-notes", label: "Notes" }];

export function AnalyticsPage({ setActiveTab, subTab, onSubTabChange, reportsOff, simple }: { /** The control room has the fuller analytics off: no Sales or Customers page, no reasons and no busy times. */ simple?: boolean; /** Shown in place of the reports and notes while their switch is off. */ reportsOff?: ReactNode; setActiveTab?: (tab: string) => void; subTab?: string; onSubTabChange?: (id: string | undefined) => void }) {
  const w = useShopWords();
  const [picked, setPage] = useSubTab<AnPage>("an-overview", subTab, onSubTabChange);
  const page: AnPage = simple && FULLER.includes(picked) ? "an-overview" : picked;
  const on = (p: AnPage) => page === p;
  const own = on("an-reports") || on("an-notes");
  const [period, setPeriod] = useState<Period>(readPeriod);
  const [picking, setPicking] = useState(false);
  const [reload, setReload] = useState(0);
  const [seen, setSeen] = useState<Seen | null>(null);
  const range = useMemo(() => resolveRange(period.preset, { compare: period.compare, custom: { from: period.from, to: period.to } }), [period, reload]);
  const shift = trafficShift(range);
  const { fromKey, toKey } = trafficWindow(range);

  const [daily, setDaily] = useState<{ rows: any[] | null; error: boolean }>({ rows: null, error: false });
  const [ga, setGa] = useState<Ga>({ status: "loading" });
  const [orders, setOrders] = useState<any[] | null>(null);
  const [books, setBooks] = useState<any[]>([]);
  const [recordsFailed, setRecordsFailed] = useState(false);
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

  useEffect(() => { try { window.localStorage.setItem(PERIOD_KEY, period.preset === "custom" ? `${period.from}..${period.to}` : period.preset); window.localStorage.setItem(COMPARE_KEY, period.compare); } catch { /* this browser only */ } }, [period]);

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
    let live = true;
    setRecordsFailed(false);
    // Orders or products that can't be read say so: shown as none, the page would read as no sales at all.
    Promise.all([getOrdersCached({ force: reload > 0 }), adminApi.getAllBooks()])
      .then(([o, b]) => { if (live) { setOrders(o); setBooks(b); } })
      .catch((err) => { console.error("Analytics could not read the orders or products:", err); if (live) { setOrders(null); setRecordsFailed(true); } });
    adminApi.getSettings().then((s: any) => setShopTag(s?.analytics?.ga4MeasurementId)).catch(() => undefined);
    return () => { live = false; };
  }, [reload]);

  const refresh = useCallback(() => { forgetReports(); setReload(r => r + 1); }, []);

  // Wait for Google's answer before choosing a source, so the page doesn't flip from the counter to Google.
  const report = ga.status === "connected" ? ga.answer?.report : undefined;
  const ready = orders !== null && ga.status !== "loading" && (daily.rows !== null || daily.error);
  const model = useMemo(() => (ready ? analyticsModel({ range, shift, daily: daily.rows, report, streamIds: ga.answer?.streamIds, shopTag, orders, books }) : null),
    [ready, range, shift, daily.rows, report, ga.answer?.streamIds, shopTag, orders, books]);
  const google = model?.source === "google";
  const before = range.before;
  const notes = useDayNotes(!reportsOff);
  const openRow = (kind: "nothing" | "product", row: Row) => setSeen({ kind, row });
  const productRow = (id: string, title: string): Row => model?.products?.find(p => p.key === id) ?? { key: id, label: title, value: 0, sold: (model?.paid || []).reduce((n, o) => n + (o.items || []).reduce((m: number, i: any) => m + (i?.id === id ? Number(i.quantity) || 0 : 0), 0), 0) };
  const sourceRow = (key: string): Row => model?.sources?.find(s => s.key === key) ?? { key, label: sourceWord(key), value: 0 };
  const openGoogle = () => setActiveTab?.("google");
  // Every order the shop has taken, whatever the period: who comes back and what is left after costs.
  const ever = useMemo(() => (Array.isArray(orders)
    ? { cohorts: buildRetentionCohorts(orders), ltv: computeLtvMetrics(orders), margins: computeMarginAnalytics(orders, Object.fromEntries((books || []).map((b: any) => [b.id, b]))) }
    : null), [orders, books]);
  const recordsError = <ErrorState title="Your sales couldn't be read" description="Nothing is lost. Check your connection and try again." onRetry={refresh} />;

  return (
    <div className="rp-stack rp-an" data-testid="analytics-page">
      <PageActions><MoreMenu actions={[
        { label: "Refresh the figures", onSelect: refresh },
        ...(ever ? [
          { label: "Download who came back", onSelect: () => saveCsv("cohorts.csv", cohortsToCsv(ever.cohorts)) },
          { label: "Download profit by product", onSelect: () => saveCsv("margins.csv", marginsToCsv(ever.margins)) },
        ] : []),
      ]} /></PageActions>
      <PageTabs label="Analytics pages" current={page} onPick={(id) => setPage(id as AnPage)}
        groups={[{ pages: [...AN_PAGES.filter((p) => !simple || !FULLER.includes(p.id)), ...(reportsOff ? [] : OWN_PAGES)].map((p) => ({ id: p.id, label: p.id === "an-products" ? w("Books") : p.label })) }]} />
      {/* Calmer admin plan, part 2: the period is one menu, and every note about where the figures come from is one line. */}
      {own && (reportsOff || (recordsFailed ? recordsError : on("an-reports") ? <ReportsTab orders={orders} books={books} onDownload={saveCsv} /> : <NotesTab orders={orders} />))}
      {!own && <div className="rp-an-bar">
        <ActionMenu label="Period" text={period.preset === "custom" ? range.phrase : PERIODS.find((p) => p.id === period.preset)?.label}
          actions={[...PERIODS.map((p) => ({ label: p.label, checked: p.id === period.preset, onSelect: () => setPeriod((was) => ({ preset: p.id, compare: was.compare })) })),
            { label: "Pick dates", checked: period.preset === "custom", onSelect: () => setPicking(true) }]} />
        <ActionMenu label="Compare with" text={period.compare === "lastYear" ? "vs last year" : "vs before"}
          actions={[{ label: "The days just before", checked: period.compare === "previous", onSelect: () => setPeriod((was) => ({ ...was, compare: "previous" })) },
            { label: "The same days last year", checked: period.compare === "lastYear", onSelect: () => setPeriod((was) => ({ ...was, compare: "lastYear" })) }]} />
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

      {picking && <PickDates from={range.startKey} to={range.endKey} onClose={() => setPicking(false)} onPick={(from, to) => { setPicking(false); setPeriod((was) => ({ preset: "custom", from, to, compare: was.compare })); }} />}

      {!own && !model && (recordsFailed ? recordsError : daily.error && ga.status === "error" ? <ErrorState title="Your visitor figures couldn't be read" description="Check your connection and try again." onRetry={refresh} /> : <LoadingState label="Reading your visitor figures…" />)}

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
            <SalesChart model={model} range={range} notes={notes} onNote={() => setPage("an-notes")} extra={[
              model.sessions && `${fmt(model.sessions.cur)} visits`,
              model.views && `${fmt(model.views.cur)} ${model.views.what === "products" ? `${w("book")} pages opened` : "page views"}`,
            ].filter(Boolean).join(", ")} />
            {!simple && (model.orders.cur > 0 || model.orders.prev > 0 || (model.visitors?.cur ?? 0) > 0) && <Tiles cut="7-5" label="Why, and what next">
              <WhyTile model={model} before={before} />
              <WorthTile model={model} books={books} onRow={openRow} />
            </Tiles>}
            <ShortAnswers model={model} before={before} busy={!simple} onProduct={(id, title) => openRow("product", productRow(id, title))} onSource={(key) => setSeen({ kind: "source", row: sourceRow(key) })} />
            {simple && ever && ever.ltv.uniqueCustomers > 0 && (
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

          {on("an-sales") && <SalesTab model={model} range={range} books={books} onProfit={() => setSeen({ kind: "profit" })} />}
          {on("an-customers") && ever && <CustomersTab model={model} range={range} ltv={ever.ltv} cohorts={ever.cohorts} onCustomers={() => setActiveTab?.("customers")} />}

          {on("an-traffic") && <Traffic model={model} visits={google ? "visits" : "visitors"} />}
          {on("an-traffic") && <div className="rp-an-grid">
            <TableCard title="Where visitors came from" head={google ? ["Channel", "Visits", "Share"] : ["Source", "Visitors", "Bought"]} rows={model.sources} onOpen={google ? undefined : (row) => setSeen({ kind: "source", row })}
              empty={google ? "No visits yet" : "Not recorded yet"}
              note={model.ai ? `From AI tools: ${fmt(model.ai.visits)} ${model.ai.visits === 1 ? "visit" : "visits"} · ${fmt(model.ai.orders)} ${model.ai.orders === 1 ? "order" : "orders"}` : undefined} />
            {!!model.campaigns?.length && <TableCard tone="mint" title="Sales from ads and campaigns" head={["Where", "Orders", "Sales"]} rows={model.campaigns} onOpen={(row) => setSeen({ kind: "campaign", row })} empty="" />}
            <SpeedCard model={model} />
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

          {on("an-products") && <ProductsTab model={model} books={books} full={!simple} onOpen={(row) => openRow("product", row)} />}

          {on("an-checkout") && <CheckoutTab model={model} w={w} onHelp={() => setSeen({ kind: "finish" })} />}
          {seen && <SeenStory seen={seen} model={model} when={whenWords(range.phrase)} orders={orders || []} books={books} margins={ever?.margins ?? null}
            onClose={() => setSeen(null)} onGo={(tab) => { setSeen(null); setActiveTab?.(tab); }} />}
        </>
      )}
    </div>
  );
}

const goTo = (hash: string) => { window.location.hash = hash; };
/** "the last 30 days" → "Last 30 days", at the start of a line. */
const whenWords = (phrase: string) => { const p = phrase.replace(/^the /, ""); return p[0].toUpperCase() + p.slice(1); };

/** Two dates of the owner's own. */
function PickDates({ from, to, onClose, onPick }: { from: string; to: string; onClose: () => void; onPick: (from: string, to: string) => void }) {
  const [a, setA] = useState(from), [b, setB] = useState(to);
  const today = orderDay(new Date().toISOString());
  const wrong = !isDayKey(a) || !isDayKey(b) ? "Pick both dates." : a > b ? "The last day is before the first." : b > today ? "The last day can't be after today." : "";
  return (
    <Dialog open onClose={onClose} size="sm" title="Pick dates" description="Up to two years at a time." footer={<><SecondaryButton onClick={onClose}>Cancel</SecondaryButton><PrimaryButton disabled={!!wrong} onClick={() => onPick(a, b)}>Show these days</PrimaryButton></>}>
      <div className="an-dates">
        <TextField label="First day" type="date" value={a} max={today} onChange={(e) => setA(e.target.value)} />
        <TextField label="Last day" type="date" value={b} max={today} onChange={(e) => setB(e.target.value)} error={wrong || undefined} />
      </div>
    </Dialog>
  );
}

/** How fast the shop opened for real visitors, on phones and on computers. */
function SpeedCard({ model }: { model: AnalyticsModel }) {
  const speed = pageSpeed(model.rows);
  if (!speed) return null;
  const [first] = speed;
  return (
    <section className="rp-an-card" aria-label="How fast your shop opens">
      <h2 className="rp-an-h2">How fast your shop opens</h2>
      <p className="an-speed-say">{first.quick >= 75 ? `Quickly for most people on a ${first.device}` : first.quick >= 50 ? `Quickly for about half on a ${first.device}` : `Slowly for most people on a ${first.device}`}</p>
      <RankBars label="Visits where the page came up within 2.5 seconds" rows={speed.map((s) => ({ key: s.device, name: s.device === "phone" ? "On phones" : "On computers", value: s.quick, text: `${Math.round(s.quick)}% within 2.5 seconds`, tone: "sky" }))} />
      <p className="rp-hint rp-an-note">Measured on {fmt(speed.reduce((n, s) => n + s.visits, 0))} real visits.{first.quick < 75 ? " Smaller photos help the most." : ""}</p>
    </section>
  );
}

/** The line that was pressed, with the orders behind it and what to do next. */
function SeenStory({ seen, model, when, orders, books, margins, onClose, onGo }: {
  seen: Seen; model: AnalyticsModel; when: string; orders: any[]; books: any[]; margins: MarginSummary | null; onClose: () => void; onGo: (tab: string) => void;
}) {
  const w = useShopWords();
  const photoOf = usePhotoFinder();
  const within = /^(Last|This|Today)/.test(when) ? when.toLowerCase() : when;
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
        steps={margins ? [{ key: "csv", icon: icon(Download), title: "Download it", note: "As a spreadsheet", onClick: () => saveCsv("margins.csv", marginsToCsv(margins)) }] : []}>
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
      facts={[{ label: "Searched", value: fmt(row.value), note: `${row.value === 1 ? "time" : "times"}, ${within}` }]}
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
    <FigureStory title={row.label} description={source ? `People who came from here, ${within}` : `${row.sub || "Campaign"}, ${within}`} onClose={onClose}
      facts={[...(source && row.value > 0 ? [{ label: "Visitors", value: fmt(row.value), note: row.extra ? `${row.extra} bought` : undefined }] : []), ...orderFacts(figures)]}
      steps={[
        { key: "link", icon: icon(Link2), title: "Make a link to share", note: "It counts its own visits and sales", onClick: () => onGo("campaignLinks") },
        ...(figures.orders.length ? [{ key: "people", icon: icon(Wallet), title: "See your customers", note: "What each has spent", onClick: () => onGo("customers") }] : []),
      ]}>
      <OrderParts figures={figures} none="Nobody who came from here has bought in these days. A link to one product often does better than a link to your front page." />
    </FigureStory>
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
      <BoardTile title="What they use" chart="sky" art={devices.length ? undefined : "card"} phone>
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
