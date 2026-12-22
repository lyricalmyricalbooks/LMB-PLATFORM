// Analytics (11 November 2026, Julian): store traffic for a period you pick. Visitors, visits, page views, where people
// came from, what they looked at, their devices and countries, the path to a purchase and what they searched for.
// Google Analytics when it is connected and recorded visitors, otherwise the shop's own counter (analyticsModel.ts).
// Built from the shared .rp-tiles / .rp-tile / .rp-tablecard classes; colours from tokens only (analytics.css).
// v4 (12 November 2026): four pages as pills, Overview · Traffic · Products · Checkout (`#analytics/<slug>`, SUB_TABS).
import { useCallback, useEffect, useMemo, useState } from "react";
import { adminApi } from "../api";
import { getOrdersCached } from "../ordersCache";
import { forgetReports, googleAnalyticsApi, type Ga4Answer } from "../googleAnalytics";
import { resolveRange, trafficShift, trafficWindow, type Preset } from "../overview/overviewRange";
import { ActionMenu, ErrorState, LoadingState, PageActions, PageTabs, SecondaryButton } from "../riso/components";
import { MoreMenu, NotesLine } from "../riso/calm";
import { analyticsModel, change, type Bar, type Pair, type Row } from "./analyticsModel";
import { buildRetentionCohorts, cohortsToCsv, computeLtvMetrics, computeMarginAnalytics, marginsToCsv } from "./analyticsCohorts";
import { useShopWords } from "../shopWords";
import { SHOP_CURRENCY } from "../moneySign";
import { shopMoney } from "../../../shared/shopCurrency";
import { liveNow, liveSlot } from "../../lib/liveVisitors";
import { useSubTab } from "../settingsLayout";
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

type AnPage = "an-overview" | "an-traffic" | "an-products" | "an-checkout";
const AN_PAGES: Array<{ id: AnPage; label: string }> = [
  { id: "an-overview", label: "Overview" }, { id: "an-traffic", label: "Traffic" }, { id: "an-products", label: "Products" }, { id: "an-checkout", label: "Checkout" },
];

export function AnalyticsPage({ setActiveTab, subTab, onSubTabChange }: { setActiveTab?: (tab: string) => void; subTab?: string; onSubTabChange?: (id: string | undefined) => void }) {
  const w = useShopWords();
  const [page, setPage] = useSubTab<AnPage>("an-overview", subTab, onSubTabChange);
  const on = (p: AnPage) => page === p;
  const [preset, setPreset] = useState<Preset>(readPeriod);
  const [reload, setReload] = useState(0);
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

  return (
    <div className="rp-stack rp-an" data-testid="analytics-page">
      <PageActions><MoreMenu actions={[{ label: "Refresh the figures", onSelect: refresh }]} /></PageActions>
      <PageTabs label="Analytics pages" current={page} onPick={(id) => setPage(id as AnPage)}
        groups={[{ pages: AN_PAGES.map((p) => ({ id: p.id, label: p.id === "an-products" ? w("Books") : p.label })) }]} />
      {/* Calmer admin plan, part 2: the period is one menu, and every note about where the figures come from is one line. */}
      <div className="rp-an-bar">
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
      </div>

      {!model && (daily.error && ga.status === "error" ? <ErrorState title="Your visitor figures couldn't be read" description="Check your connection and try again." onRetry={refresh} /> : <LoadingState label="Reading your visitor figures…" />)}

      {model && (
        <>
          {model.gap?.mismatch && (
            <div className="rp-alert" data-tone="warning" role="status">
              <span className="rp-alert-glyph" aria-hidden="true">!</span>
              <div className="rp-alert-text"><span className="rp-alert-detail">Google Analytics is listening for a different tag than your shop sends ({model.gap.mismatch.tag}), so some visits may be missing.</span></div>
              <div className="rp-alert-actions"><SecondaryButton size="sm" onClick={openGoogle}>Check Google</SecondaryButton></div>
            </div>
          )}

          {on("an-overview") && <>
          <div className="rp-tiles">
            <Tile tone="mint" label="Visitors" pair={model.visitors} before={before} />
            {model.sessions
              ? <Tile tone="sky" label="Visits" pair={model.sessions} before={before} />
              : <Tile tone="sky" label={model.views?.what === "products" ? `${w("Book")} pages opened` : "Page views"} pair={model.views} before={before} />}
            <Tile tone="lilac" label="Bought something" value={pct(model.conversion.cur)} sub={model.conversion.cur === null ? "No visitors yet" : `${fmt(model.orders.cur)} ${model.orders.cur === 1 ? "order" : "orders"} from ${fmt(model.visitors?.cur ?? 0)} visitors`} />
            {model.sessions && model.views
              ? <Tile tone="apricot" label="Page views" pair={model.views} before={before} />
              : <Tile tone="apricot" label="Orders" pair={model.orders} before={before} />}
          </div>

          <VisitorBars bars={model.bars} grain={model.grain} recorded={!!model.visitors && model.visitors.cur > 0} />

          {Array.isArray(orders) && (() => {
            const cohorts = buildRetentionCohorts(orders);
            const ltv = computeLtvMetrics(orders);
            const booksById = Object.fromEntries((books || []).map((b: any) => [b.id, b]));
            const margins = computeMarginAnalytics(orders, booksById);
            const downloadCsv = (filename: string, content: string) => {
              const blob = new Blob([content], { type: "text/csv;charset=utf-8" });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = filename;
              a.click();
              URL.revokeObjectURL(url);
            };
            return (
              <div className="rp-tablecard rp-an-customers" data-testid="analytics-cohorts-panel">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <h3 className="rp-tablecard-title">Customers and profit</h3>
                  <div className="flex gap-2">
                    <SecondaryButton size="sm" onClick={() => downloadCsv("cohorts.csv", cohortsToCsv(cohorts))}>Download who came back</SecondaryButton>
                    <SecondaryButton size="sm" onClick={() => downloadCsv("margins.csv", marginsToCsv(margins))}>Download profit by product</SecondaryButton>
                  </div>
                </div>
                <div className="rp-tiles">
                  <Tile tone="mint" label="Average spend per customer" value={shopMoney(ltv.avgLtv, SHOP_CURRENCY)} sub={`${fmt(ltv.uniqueCustomers)} ${ltv.uniqueCustomers === 1 ? "customer" : "customers"}`} />
                  <Tile tone="sky" label="Came back" value={`${ltv.repeatRatePct}%`} sub={`${ltv.repeatCustomers} bought again`} />
                  <Tile tone="lilac" label="Profit margin" value={`${margins.grossMarginPct}%`} sub={`Profit ${shopMoney(margins.grossProfit, SHOP_CURRENCY)}`} />
                </div>
              </div>
            );
          })()}
          </>}

          {on("an-traffic") && <div className="rp-an-grid">
            <TableCard title="Where visitors came from" head={google ? ["Channel", "Visits", "Share"] : ["Source", "Visitors", "Bought"]} rows={model.sources}
              empty={google ? "No visits yet" : "Not recorded yet"}
              note={model.ai ? `From AI tools: ${fmt(model.ai.visits)} ${model.ai.visits === 1 ? "visit" : "visits"} · ${fmt(model.ai.orders)} ${model.ai.orders === 1 ? "order" : "orders"}` : undefined} />
            <TableCard title="Sales from ads and campaigns" head={["Where", "Orders", "Sales"]} rows={model.campaigns} empty="" />
            {google && <TableCard title="Top pages" head={["Page", "Views"]} rows={model.pages} mono empty="No page views yet" />}
            {model.missing.length > 0 && <TableCard title="Pages people couldn't find" head={["Address", "Times"]} rows={model.missing} mono empty="" />}
            <TableCard title="Devices" head={["Device", "Visitors", "Share"]} rows={model.devices} empty="Not recorded yet" />
            {google && <TableCard title="Countries" head={["Country", "Visitors"]} rows={model.countries} empty="No visits yet" />}
            <TableCard title="What people searched for" head={["Search", "Times"]} rows={model.searches} empty="Not recorded yet" />
            <TableCard title="Searches that found nothing" head={["Search", "Times"]} rows={model.noResults} empty="Not recorded yet" />
            {!google && <TableCard title="Top pages and countries" head={[]} rows={null} empty="These come with Google Analytics." action={{ label: "Connect Google", run: openGoogle }} />}
          </div>}

          {on("an-products") && <TableCard title={`Most viewed ${w("books")}`} head={[w("Book"), "Views", "Bought"]} rows={model.products} empty="Not recorded yet" />}

          {on("an-checkout") && <FunnelCard steps={model.funnel?.map(s => ({ ...s, label: w(s.label) })) ?? null} />}
        </>
      )}
    </div>
  );
}

function Tile({ tone, label, pair, value, sub, before }: { tone: string; label: string; pair?: Pair | null; value?: string; sub?: string; before?: string }) {
  const shown = value ?? (pair ? fmt(pair.cur) : "—");
  const diff = pair ? change(pair) : null;
  const note = sub ?? (pair ? (diff ? `${diff} vs ${before}` : `None ${before} either`) : "Not recorded yet");
  return (
    <div className="rp-tile" data-tone={tone}>
      <span className="rp-tile-label">{label}</span>
      <span className="rp-tile-value">{shown}</span>
      <span className="rp-tile-sub">{note}</span>
    </div>
  );
}

function VisitorBars({ bars, grain, recorded }: { bars: Bar[]; grain: string; recorded: boolean }) {
  const top = Math.max(1, ...bars.map(b => b.visitors));
  const per = grain === "day" ? "day" : grain === "week" ? "week" : "month";
  return (
    <section className="rp-tablecard rp-an-chart" aria-labelledby="an-chart">
      <h2 className="rp-an-h2" id="an-chart">Visitors per {per}</h2>
      {!recorded ? <p className="rp-hint">Not recorded yet</p> : (
        <>
          <ol className="rp-an-bars" data-count={bars.length}>
            {bars.map(b => (
              <li key={b.key} title={`${b.label}: ${fmt(b.visitors)} visitors, ${fmt(b.orders)} ${b.orders === 1 ? "order" : "orders"}`}>
                <span className="rp-an-barfill" style={{ height: `${(b.visitors / top) * 100}%` }} />
                {b.orders > 0 && <span className="rp-an-dot" aria-hidden="true" />}
                <span className="rp-sr-only">{b.label}: {fmt(b.visitors)} visitors, {fmt(b.orders)} orders</span>
              </li>
            ))}
          </ol>
          <div className="rp-an-axis" aria-hidden="true"><span>{bars[0]?.label}</span><span>{bars[bars.length - 1]?.label}</span></div>
          <p className="rp-hint rp-an-legend"><span className="rp-an-dot" aria-hidden="true" /> a {per} with an order</p>
        </>
      )}
    </section>
  );
}

function TableCard({ title, head, rows, empty, mono, action, note }: {
  title: string; head: string[]; rows: Row[] | null; empty: string; mono?: boolean; action?: { label: string; run: () => void }; note?: string;
}) {
  return (
    <section className="rp-tablecard rp-an-card" aria-label={title}>
      <h2 className="rp-an-h2">{title}</h2>
      {!rows || rows.length === 0 ? (
        <p className="rp-hint rp-an-empty">{rows ? "Nobody yet in this period" : empty}{action && <> <button type="button" className="rp-an-link" onClick={action.run}>{action.label}</button></>}</p>
      ) : (
        <table>
          <thead><tr>{head.map((h, i) => <th key={h} scope="col" className={i > 0 ? "rp-tc-end" : undefined}>{h}</th>)}</tr></thead>
          <tbody>
            {rows.map(r => (
              <tr key={r.key}>
                <td><span className={mono ? "rp-mono rp-an-path" : undefined}>{r.label}</span>{r.sub && <span className="rp-tc-sub">{r.sub}</span>}</td>
                <td className="rp-tc-end">{fmt(r.value)}</td>
                {head.length > 2 && <td className="rp-tc-end">{r.extra ?? "—"}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {note && <p className="rp-hint rp-an-note">{note}</p>}
    </section>
  );
}

function FunnelCard({ steps }: { steps: Array<{ key: string; label: string; count: number; ofPrevious: number | null }> | null }) {
  const top = steps ? Math.max(1, steps[0]?.count || 0) : 1;
  return (
    <section className="rp-tablecard rp-an-card" aria-label="Path to a purchase">
      <h2 className="rp-an-h2">Path to a purchase</h2>
      {!steps || steps.every(s => s.count === 0) ? <p className="rp-hint rp-an-empty">{steps ? "Nobody yet in this period" : "Not recorded yet"}</p> : (
        <ol className="rp-an-funnel">
          {steps.map(s => (
            <li key={s.key}>
              <span className="rp-an-step">{s.label}{s.ofPrevious !== null && <span className="rp-tc-sub">{pct(s.ofPrevious)} of the step before</span>}</span>
              <span className="rp-an-track"><span style={{ width: `${(s.count / top) * 100}%` }} /></span>
              <strong>{fmt(s.count)}</strong>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
