// Home (the menu's first item; "The workbench", Julian picked it 24 December 2026): the greeting, then one big tile with the
// day's main job beside the week's money, then small tiles that exist only while they hold something, best sellers, and
// "When you have a minute" for everything that can wait. A new shop that isn't open yet sees its setup cards alone.
// This file reads and decides; HomeTiles.tsx draws, homeJobs.ts holds the rules. It reads only what those need: the figures
// board, Google Analytics and the traffic counters belong to Analytics, so Home opens without their code or their reads.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { adminApi } from "../api";
import { getOrdersCached, peekOrders } from "../ordersCache";
import { readBookingsFacts, readSignIn, readTerms } from "../launchCheck";
import { TERMS_AGREED_EVENT } from "../termsAgreement";
import { launchReadiness } from "../launchReadiness";
import { platformCardsProvider } from "../../../lib/shopProfile";
import { Dialog } from "../riso/components";
import { mergeNewestPage } from "../ordersDesk";
import { isOwnOrder } from "../../lib/ownerDevice";
import { combinedAdmin } from "../combined";
import { useShopWords } from "../shopWords";
import { useFairToday } from "../FairToday";
import { stockroomBridge } from "../stockroomBridge";
import { SetupStart, type SetupView } from "./SetupStart";
import { useSetupShowing } from "./firstStep";
import { ClosingTile } from "./ClosingTile";
import { NewsTile } from "./NewsTile";
import { HomeHead } from "./HomeHead";
import { recentBest, todayFigures } from "./homeFigures";
import { feeWords, useHomeBookings, useWaiting } from "./homeBookings";
import { fundraiserTile, useHomeFundraiser } from "./HomeFundraiser";
import { homeAlerts, openJobs, packHome, useHomeDone, type HomeJob } from "./homeJobs";
import { MinuteTile, useMinuteRows } from "./HomeMinute";
import {
  AppointmentsLead, BestTile, JobLead, LeadWaiting, MoneyTile, ParcelsLead, QuietLead, Rows, Tile, jobRow, jobsTile, latestTile, messageTile, ordersAbout, owedTile,
  parcelsTile, runningOutTile, tillTile, unpaidTile, waitingTile, websiteTile, weekAheadTile, type AboutCard, type SmallTile, type StockRow, type WeekMoney,
} from "./HomeTiles";
import { HomeQuickActions } from "./HomeQuickActions";
import { StoreHealthDialog } from "./StoreHealthCard";
import { buildStoreHealth } from "./storeHealth";
import { servicesDay, servicesWeek } from "./servicesHome";
import { shopTimeZone } from "../../../shared/shopTimeZone";
import { shopDayKey } from "../../lib/shopDay";
import { fairWorthShowing, lowText, totalsText } from "../FairToday";
import { canHide, hideWords } from "../alertHides";
import type { AdminAlert } from "../adminAlerts";
import { ACTION_LABEL, runAlert, type AlertWays } from "../alertWays";
import { REORDER_TAB } from "../combined";
import { currentRows, needsAttention } from "../emailLogDisplay";
import { lowStockThreshold, runningLow } from "../inventoryInsights";
import type { ContactMessage } from "../Messages";
import { messagesData } from "../messagesApi";
import type { PlatformPlan } from "../platformPlan";
import { Initials } from "../riso/board";
import { usePhone } from "../usePhone";
import "./home.css";
import { stockroomJobs, useStockroomTodos } from "./StockroomTodos";
import { isRealPaidOrder, newestSales, orderTodos, reprintWatch, soldOutTitles, titleStock, toFulfil } from "./overviewInsights";

/** A press with both apps: Home also lists the stockroom's to-dos and the till buttons. */
const COMBINED = combinedAdmin();
/** How often Home quietly re-reads the newest orders and the to-do counts while it is on screen. */
export const HOME_REFRESH_MS = 5 * 60_000;

type Counts = { pendingReviews?: number | null; unreadMessages: number | null; openPrivacyRequests: number | null };

/** How long the small tiles wait for a slow source before showing without it. */
const SETTLE_MS = 5_000;
const NONE: AdminAlert[] = [];

/** The figures behind Home's jobs (pure). Reprint pace leaves out the owner's own orders, like every figure. */
export function homeTodoCounts(orders: any[] | null, books: any[] | null, now = Date.now()) {
  if (!orders) return null;
  const todos = orderTodos(orders, now);
  const stock = books ? titleStock(orders.filter(o => isRealPaidOrder(o) && !isOwnOrder(o)), books, now) : null;
  return {
    fulfil: toFulfil(orders, now),
    requests: todos.requests.length,
    giftCardsMissing: todos.giftCardsMissing.length,
    awaitingRelease: todos.awaitingRelease.length,
    // Running low leaves out what has already sold out, so one product is never counted on both lines.
    reprint: stock ? reprintWatch(stock).filter((r) => r.stock > 0).length : null,
    soldOut: books ? soldOutTitles(books) : null,
  };
}

/**
 * What is running out, each product once (pure): sold out or low by its own line, and what sells fast enough to go within a
 * month. What still sells comes first, so an old sold-out title never sits above one people are buying.
 */
export function runningOutRows(orders: any[], books: any[], threshold: number | undefined, now = Date.now()): StockRow[] {
  const stock = titleStock(orders.filter((o) => isRealPaidOrder(o) && !isOwnOrder(o)), books, now);
  const sold = new Map(stock.map((r) => [r.id, r]));
  const low = new Map<string, ReturnType<typeof runningLow>>();
  for (const r of runningLow(books, threshold)) low.set(r.bookId, [...(low.get(r.bookId) || []), r]);
  // Sizes and colours of one product share its row.
  const rows: Array<StockRow & { rank: number }> = [...low.values()].map((all) => {
    const [r] = all, out = all.filter((x) => x.state === "out").length;
    return {
      key: all.length > 1 ? r.bookId : r.key, bookId: r.bookId, title: r.edition && all.length === 1 ? `${r.title}, ${r.edition}` : r.title, out: out > 0,
      note: all.length > 1 ? (out ? `${out} of its choices sold out` : `${all.length} of its choices nearly gone`) : r.state === "out" ? "Sold out" : `${r.stock} left`,
      rank: (sold.get(r.bookId)?.lastSaleDays ?? 999) <= 90 ? 0 : 1,
    };
  });
  const said = new Set(rows.map((r) => r.bookId));
  for (const r of reprintWatch(stock)) {
    if (said.has(r.id) || r.stock <= 0) continue;
    const days = r.coverDays as number;
    rows.push({ key: r.id, bookId: r.id, title: r.title, out: false, rank: 0, note: `${r.stock} left, about ${days < 14 ? `${Math.max(1, days)} day${days > 1 ? "s" : ""}` : `${Math.round(days / 7)} weeks`}` });
  }
  return rows.map((r, i) => ({ r, i })).sort((a, b) => a.r.rank - b.r.rank || Number(b.r.out) - Number(a.r.out) || a.i - b.i).map(({ r }) => r);
}

export function HomePage({ setActiveTab, onSetWall, ownerName = "", services = false, bookingsFirst = services, tourWaiting = false, alerts = NONE, alertWays, onHideAlert, plan }: {
  /** The shop's alerts, null until the first check has come back. */
  alerts?: AdminAlert[] | null;
  /** Where each alert's button goes (Dashboard). */
  alertWays?: AlertWays;
  /** Hides an alert until it changes. */
  onHideAlert?: (a: AdminAlert) => void;
  /** The shop's plan, for the two-step sign-in reminder and its test shop; null on a support visit. */
  plan?: PlatformPlan | null;
  /** The tour welcome has not been seen yet: Connect Google waits for it (change 3). */
  tourWaiting?: boolean;
  /** A services shop that sells no products (Dashboard's menu kind): Home is its appointments, not parcels and stock. */
  services?: boolean;
  /**
   * Home leads with today's appointments (shop types plan, part 2): a services shop, or one doing both whose customers
   * mostly come to book. A shop doing both keeps the product to-dos (parcels, stock) under them.
   */
  bookingsFirst?: boolean;
  setActiveTab?: (tab: string) => void;
  onSetWall?: (on: boolean) => Promise<boolean>;
  /** The signed-in person's name, for the greeting. */
  ownerName?: string;
}) {
  const w = useShopWords();
  const setupShowing = useSetupShowing();
  // What the setup draws: one page on its own, its cards, or nothing (SetupStart.tsx).
  const [setupView, setSetupView] = useState<SetupView>(null);
  const [reloadKey, setReloadKey] = useState(0);
  // Every source loads on its own so one failure never blanks the page.
  const [allOrders, setAllOrders] = useState<{ orders: any[] | null; error: boolean }>({ orders: null, error: false });
  const [stock, setStock] = useState<{ books: any[] | null; error: boolean }>({ books: null, error: false });
  const [counts, setCounts] = useState<Counts | null>(null);
  const [launch, setLaunch] = useState<{ parts: any | null; error: boolean }>({ parts: null, error: false });
  const stockroomTodos = useStockroomTodos(COMBINED);
  const fair = useFairToday(COMBINED);
  const homeBookings = useHomeBookings(bookingsFirst);
  const waiting = useWaiting(Array.isArray(homeBookings));
  const fundraiser = useHomeFundraiser();
  const phone = usePhone();
  const [done, markDone] = useHomeDone();
  // The messages nobody has answered, newest first: read only when the counts say there are some.
  const [messages, setMessages] = useState<ContactMessage[] | null>(null);
  const unread = counts?.unreadMessages ?? null;
  useEffect(() => {
    if (!unread) { setMessages(unread === null ? null : []); return; }
    let live = true;
    messagesData.page(10, null).then((page) => { if (live) setMessages(page.messages.filter((m) => !m.status || m.status === "new" || m.status === "emailed")); })
      .catch(() => { if (live) setMessages([]); });
    return () => { live = false; };
  }, [unread]);
  // "When you have a minute": where SetupStart draws its rows, and how many it has.
  const [minuteSlot, setMinuteSlot] = useState<HTMLElement | null>(null);
  const [setupRows, setSetupRows] = useState(0);
  // A new shop's first week (startWeek.ts) takes the big tile on a quiet day, with its list under it; SetupStart draws both.
  const [weekOn, setWeekOn] = useState(false);
  const [weekLead, setWeekLead] = useState<HTMLElement | null>(null);
  const [weekList, setWeekList] = useState<HTMLElement | null>(null);
  const [allJobs, setAllJobs] = useState(false);
  // A source that never answers must not keep the tiles away.
  const [waited, setWaited] = useState(false);
  useEffect(() => { const t = window.setTimeout(() => setWaited(true), SETTLE_MS); return () => window.clearTimeout(t); }, [reloadKey]);
  const seenShared = useRef<any[] | null>(null);

  // The launch checks' facts, read again on their own after a setup step finished in the guide's side panel.
  const loadLaunch = useCallback(() => {
    Promise.all([
      adminApi.getSettings(),
      adminApi.getShippingProfiles(),
      adminApi.getRecentEmailLog(5),
      // A shop whose cards go through Colophon: is the press's card account connected? (plan 2.10; null if unknown)
      platformCardsProvider() ? adminApi.platformPayments("status").catch(() => null) : Promise.resolve(undefined),
      // Two-step sign-in and backup codes, recommended before going live (never fails the other checks).
      readSignIn(),
      // A services shop's services and hours stand in for products and shipping (undefined for every other shop).
      readBookingsFacts(),
      readTerms(),
    ]).then(([settings, shippingProfiles, emailLog, platformAccount, signIn, bookings, terms]) => setLaunch({ parts: { settings, shippingProfiles, emailLog, platformAccount, signIn, bookings, terms }, error: false }))
      // What was read before stays on screen: a reread that fails after a setup step must not take the step away.
      .catch(() => setLaunch((was) => (was.parts ? was : { parts: null, error: true })));
  }, []);
  // A setup step saved: the next step reads what it just wrote (the address Shipping needs, for one), so this waits for
  // that. The slower facts and the products follow on their own.
  const setupSaved = useCallback(async () => {
    const [settings, shippingProfiles] = await Promise.all([adminApi.getSettings(), adminApi.getShippingProfiles()]);
    setLaunch((was) => (was.parts ? { ...was, parts: { ...was.parts, settings, shippingProfiles } } : was));
    loadLaunch();
    adminApi.getAllBooks().then((b: any[]) => setStock({ books: b, error: false })).catch(() => {});
  }, [loadLaunch]);
  // Agreeing to Colophon's terms (TermsAgreeDialog, opened over this page) clears its Ready to sell row at once.
  useEffect(() => {
    window.addEventListener(TERMS_AGREED_EVENT, loadLaunch);
    return () => window.removeEventListener(TERMS_AGREED_EVENT, loadLaunch);
  }, [loadLaunch]);
  useEffect(() => {
    loadLaunch();
    getOrdersCached({ force: reloadKey > 0 }).then((o: any[]) => { seenShared.current = o; setAllOrders({ orders: o, error: false }); })
      .catch(() => setAllOrders({ orders: null, error: true }));
    adminApi.getAllBooks().then((b: any[]) => setStock({ books: b, error: false }))
      .catch(() => setStock({ books: null, error: true }));
    adminApi.getAdminBadgeCounts().then(setCounts).catch(() => setCounts({ pendingReviews: null, unreadMessages: null, openPrivacyRequests: null }));
  }, [reloadKey]);

  // Every 5 minutes while Home is on screen (and on coming back to the tab after that long): the newest orders and the
  // to-do counts. The admin shell's own check refreshes the shared orders copy; when it is newer, Home takes it.
  const quiet = useRef({ busy: false, at: Date.now() });
  const quietRefresh = useCallback(() => {
    if (quiet.current.busy) return;
    quiet.current = { busy: true, at: Date.now() };
    const shared = peekOrders();
    const orders = shared && shared !== seenShared.current
      ? Promise.resolve(shared).then((o) => { seenShared.current = o; setAllOrders(a => (a.orders ? { orders: mergeNewestPage(a.orders, o), error: false } : a)); })
      : adminApi.getOrders(50).then((page: any[]) => {
        const clean = page.map(({ _lastDoc, ...o }: any) => o);
        setAllOrders(a => (a.orders ? { orders: mergeNewestPage(a.orders, clean), error: false } : a));
      });
    Promise.allSettled([orders, adminApi.getAdminBadgeCounts().then(setCounts)]).finally(() => { quiet.current.busy = false; });
  }, []);
  useEffect(() => {
    const timer = window.setInterval(() => { if (document.visibilityState === "visible") quietRefresh(); }, HOME_REFRESH_MS);
    const back = () => { if (document.visibilityState === "visible" && Date.now() - quiet.current.at >= HOME_REFRESH_MS) quietRefresh(); };
    document.addEventListener("visibilitychange", back);
    return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange", back); };
  }, [quietRefresh]);

  const refresh = () => {
    setAllOrders({ orders: null, error: false }); setStock({ books: null, error: false });
    setLaunch({ parts: null, error: false }); setCounts(null);
    setWaited(false); setReloadKey(k => k + 1);
  };

  // Orders the owner placed themselves stay in the to-dos but are left out of the figures (as on every figure).
  const shopOrders = useMemo(() => (allOrders.orders ? allOrders.orders.filter(o => !isOwnOrder(o)) : null), [allOrders.orders]);
  const todo = useMemo(() => homeTodoCounts(allOrders.orders, stock.books), [allOrders.orders, stock.books]);
  const readiness = useMemo(() => {
    if (!launch.parts || !allOrders.orders || !stock.books) return null;
    return launchReadiness({ ...launch.parts, books: stock.books, orders: allOrders.orders });
  }, [launch.parts, allOrders.orders, stock.books]);

  const go = (tab: string) => setActiveTab?.(tab);
  const facts = launch.parts?.settings;
  const settingUp = setupView !== null;
  // Until Home knows whether the shop is open, it waits with one quiet card rather than showing figures and taking them away.
  const deciding = !settingUp && (setupShowing === null || (!facts && !launch.error));

  // Store health is "Tidy up": the small things worth fixing, listed in a window. What is sold out is Running out's to say.
  const [tidyOpen, setTidyOpen] = useState(false);
  const tidy = !settingUp && stock.books !== null ? buildStoreHealth({ books: stock.books, readiness, services, w }).filter((t) => t.id !== "out-of-stock") : [];
  const minuteRows = useMinuteRows({ plan, google: !settingUp && !deciding && !tourWaiting, tidy, onTidy: () => setTidyOpen(true) });

  const now = Date.now();
  const zone = shopTimeZone();
  const photos = useMemo(() => Object.fromEntries((stock.books || []).map((b) => [b.id, b.photoUrl || b.photos?.[0]?.url || ""])), [stock.books]);
  const day = Array.isArray(homeBookings) ? servicesDay(homeBookings, now, zone) : null;
  const parcels = services ? [] : todo?.fulfil ?? [];
  const running = useMemo(() => (services || !allOrders.orders || !stock.books ? [] : runningOutRows(allOrders.orders, stock.books, facts ? lowStockThreshold(facts) : undefined)), [services, allOrders.orders, stock.books, facts]);
  const runningKey = running.map((r) => `${r.key}:${r.out ? r.note : 1}`).join("|");
  const openPage = (tab: string) => stockroomBridge.openPage(tab);

  // ── The jobs ──
  const fees = feeWords(day?.fees ?? []);
  const jobs: HomeJob[] = [
    ...homeAlerts(alerts ?? NONE, { parcels: parcels.length > 0, stock: running.length > 0, testShop: !!plan?.sample }).map((a): HomeJob => ({
      key: `alert-${a.id}`, kind: a.action === "notifications" ? "Emails" : a.action === "backups" || a.action === "general" ? "Backups" : a.action === "order" || a.action === "orders" ? "Orders" : "Alert",
      title: w(a.title), detail: w(a.detail), count: 1, urgent: a.tone === "warning", danger: a.tone === "danger", action: w(ACTION_LABEL[a.action] || "Open orders"),
      onOpen: () => { if (alertWays) runAlert(a, alertWays); }, hideWords: hideWords(a), onHide: onHideAlert && canHide(a) ? () => onHideAlert(a) : undefined, orderIds: a.orderIds, emails: a.action === "notifications",
    })),
    ...(day && day.fees.length ? [{ key: "fees", kind: "Fees", count: day.fees.length, urgent: true, title: fees.title || `${day.fees.length} missed visits to charge`, detail: fees.detail, action: fees.action, onOpen: () => go("bookings") }] : []),
    ...(services ? [] : [
      { key: "reviews", kind: "Reviews", count: counts?.pendingReviews ?? null, title: counts?.pendingReviews === 1 ? "1 review to check" : `${counts?.pendingReviews} reviews to check`, detail: "Shown on your shop once you approve", action: "Check them", onOpen: () => go("reviews") },
      { key: "preorders", kind: "Pre-orders", count: todo?.awaitingRelease ?? null, title: todo?.awaitingRelease === 1 ? "1 pre-order waiting for its release" : `${todo?.awaitingRelease} pre-orders waiting for release`, detail: `Send them when the ${w("books")} arrive`, action: "Open pre-orders", onOpen: () => go("orders") },
    ]),
    // The newest message has a tile of its own; only when it couldn't be read is it a line here.
    ...(messages?.length ? [] : [{ key: "messages", kind: "Messages", count: messages ? unread : null, title: unread === 1 ? "1 message to answer" : `${unread} messages to answer`, detail: "From your website", action: "Read messages", onOpen: () => go("messages") }]),
    { key: "privacy", kind: "Privacy", count: counts?.openPrivacyRequests ?? null, title: counts?.openPrivacyRequests === 1 ? "1 privacy request" : `${counts?.openPrivacyRequests} privacy requests`, detail: "Someone asked for a copy or deletion of their data", action: "Open privacy requests", onOpen: () => go("data") },
    // A services shop has the Money side's to-dos only: the product, stock and parcel ones aren't its own.
    ...(COMBINED ? stockroomJobs(stockroomTodos, w, parcels.length > 0).filter((j) => !services || j.key === "stockroom-money") : []),
  ];
  const open = openJobs(jobs, done);
  const finish = (j: HomeJob) => markDone(j.key, j.count ?? 0);

  // ── What leads ──
  const ordersKnown = !!allOrders.orders || allOrders.error;
  const settled = waited || (ordersKnown && (services || !!stock.books || stock.error) && !!counts && messages !== null && !stockroomTodos.loading && alerts !== null && (!bookingsFirst || homeBookings !== null));
  const top = !bookingsFirst && !parcels.length && settled && (open[0]?.danger || open[0]?.urgent) ? open[0] : null;
  const rest = open.filter((j) => j !== top);
  const latest = useMemo(() => (shopOrders && !services ? newestSales(shopOrders, 40) : []), [shopOrders, services]);
  const calm = !bookingsFirst && !parcels.length && !top;
  const about = (j: HomeJob): AboutCard[] => {
    if (j.emails) {
      return currentRows((launch.parts?.emailLog ?? []) as any[]).filter(needsAttention).slice(0, 4)
        .map((e: any, i) => ({ key: String(e.id || i), title: String(e.to || "A customer"), note: String(e.subject || ""), pic: <Initials name={String(e.to || "?")} size={44} /> }));
    }
    const of = new Set(j.orderIds || []);
    return ordersAbout((allOrders.orders || []).filter((o) => of.has(o.id)), photos);
  };

  // ── The small tiles ──
  const today = shopDayKey(now);
  const work: SmallTile[] = !settled ? [] : [
    bookingsFirst && parcels.length ? parcelsTile(parcels, photos, () => go("orders")) : null,
    day && waiting?.length ? waitingTile(waiting, now, () => go("bookings")) : null,
    rest.length ? jobsTile(rest, "Also needs you", finish, () => setAllJobs(true)) : null,
    messages?.length ? messageTile(messages[0], messages.length, now, () => go("messages")) : null,
    running.length && done.running !== runningKey ? runningOutTile(running, photos, () => go(COMBINED ? REORDER_TAB : "inventory"), () => markDone("running", runningKey), COMBINED ? "Reorder" : "Update stock") : null,
    stockroomTodos.owed?.length ? owedTile(stockroomTodos.owed, today, () => openPage("invoices")) : null,
    day?.unpaid.length ? unpaidTile(day.unpaid, now, () => go("bookings")) : null,
    fairWorthShowing(fair) ? tillTile({ title: fair.fair || "Selling today", line: [`${fair.sales} ${fair.sales === 1 ? "sale" : "sales"}, ${totalsText(fair.totals)}.`, fair.low?.length ? `Running low: ${lowText(fair.low)}` : ""].filter(Boolean).join(" "), onOpen: () => openPage("pos") }) : null,
    fundraiser ? fundraiserTile(fundraiser, () => go("giving")) : null,
  ].filter((t): t is SmallTile => !!t);

  // ── Money ──
  const shopWeek = useMemo(() => (shopOrders && !services ? todayFigures(shopOrders, fair) : null), [shopOrders, services, fair]);
  const visits = Array.isArray(homeBookings) ? servicesWeek(homeBookings, now, zone) : null;
  const moneyFailed = bookingsFirst ? homeBookings === "error" : allOrders.error;
  const week: WeekMoney | null = (bookingsFirst && !visits) || (!services && !shopWeek) ? null : {
    today: (visits?.today ?? 0) + (shopWeek?.total ?? 0), week: (visits?.week ?? 0) + (shopWeek?.week ?? 0), lastWeek: (visits?.lastWeek ?? 0) + (shopWeek?.lastWeek ?? 0),
    bars: Array.from({ length: 7 }, (_, i) => (visits?.bars[i] ?? 0) + (shopWeek?.bars.slice(-7)[i] ?? 0)), weeks: bookingsFirst ? undefined : shopWeek?.weeks,
  };
  const best = useMemo(() => (shopOrders && !bookingsFirst ? recentBest(shopOrders) : null), [shopOrders, bookingsFirst]);

  // The parcels are already named in the big tile, so Latest orders lists the others.
  const sent = latest.filter((o) => !parcels.some((p) => p.id === o.id)).slice(0, 3);
  const minute = setupRows + minuteRows.length > 0;
  const fillers: SmallTile[] = [
    ...(bookingsFirst && day && (day.week.count > 0) ? [weekAheadTile(day, now, () => go("bookings"))] : []),
    ...(!calm && sent.length > 1 ? [latestTile(sent, photos, () => go("orders"))] : []),
    ...(facts && stock.books && !weekOn ? [websiteTile(facts, stock.books)] : []),
  ];
  const weekSite = weekOn && facts && stock.books ? websiteTile(facts, stock.books) : null;
  const showBest = settled && (best?.rows.length ?? 0) > 1;
  const nodes: Record<string, ReactNode> = { ...Object.fromEntries([...work, ...fillers].map((t) => [t.id, t.node])),
    minute: <MinuteTile slot={setMinuteSlot} rows={minuteRows} art={!phone && setupRows + minuteRows.length === 1} />, best: best ? <BestTile best={best} photos={photos} /> : null };
  const cells = settled ? packHome(work.map((t) => t.id), { best: showBest, last: minute ? "minute" : null, fillers: fillers.map((t) => t.id) }) : [];

  // Two columns on half a screen: with an odd number of small tiles the last one takes the row.
  const small = cells.filter((c) => c.id !== "best");
  const alone = small.length % 2 ? small[small.length - 1].id : null;

  const failed = [allOrders.error && "orders", counts && counts.pendingReviews === null && "reviews", stock.error && w("books"),
    stockroomTodos.failed && "the stockroom's to-dos", homeBookings === "error" && "your calendar"].filter(Boolean);
  const failedNote = failed.length > 0 ? <p className="rp-hnote" role="status">{`${failed.join(", ").replace(/^./, (c) => c.toUpperCase())} couldn't be loaded, so something may be missing here.`} <button type="button" className="rp-home-link" onClick={refresh}>Try again</button></p> : null;

  // Anything that needs the owner today comes first: parcels, an urgent job, or someone booked in.
  const weekLeads = weekOn && settled && !parcels.length && !top && (!bookingsFirst || (!!day && !day.today.length));
  const lead = weekLeads ? <div ref={setWeekLead} data-week-lead="" style={{ display: "grid" }} /> : bookingsFirst ? (day ? <AppointmentsLead day={day} now={now} onCalendar={() => go("bookings")} />
      : homeBookings === "error" ? <QuietLead title="Appointments" big="Your calendar couldn't be loaded" line="Check your connection and try again." latest={[]} /> : <LeadWaiting words="Opening your calendar…" />)
    : parcels.length ? <ParcelsLead orders={parcels} photos={photos} onStart={() => go("orders")} />
    : !settled ? <LeadWaiting words="Checking what needs you…" />
    : top ? <JobLead job={top} about={about(top)} />
    : allOrders.error ? <QuietLead title="Orders" big="Your orders couldn't be loaded" line="Check your connection and try again." latest={[]} />
    : !allOrders.orders?.length ? <QuietLead title="Orders" big="Your first order will show here" line="Share your shop's link to bring people in." latest={[]} />
    : <QuietLead title="To pack and send" big={work.length ? "No parcels to pack" : "You're all caught up"} line={work.length ? "The next one shows here as soon as it's paid." : "Nothing to pack and nothing waiting for you."} latest={ordersAbout(latest.slice(0, 4), photos)} />;
  const money = <MoneyTile figures={week} failed={moneyFailed} now={now} onAnalytics={() => go("analytics")} onRetry={refresh}
    note={services ? undefined : bookingsFirst ? "From appointments and orders." : undefined} />;
  const lines = work.flatMap((t) => t.lines);

  const board = phone ? (
    <div className="rp-hgrid" data-phone="">
      {lead}
      {weekOn && <div ref={setWeekList} />}
      {lines.length > 0 && <section className="rp-ht rp-hlines" aria-label="Also needs you"><Rows label="Also needs you">{lines}</Rows></section>}
      {money}
      {settled && minute && nodes.minute}
    </div>
  ) : (
    <div className="rp-hgrid">
      <div data-span="4">{lead}</div>
      <div data-span="2">{money}</div>
      {weekOn && settled && <><div data-span="3" ref={setWeekList} />{weekSite && <div data-span="3" data-cell={weekSite.id}>{weekSite.node}</div>}</>}
      {cells.map((c) => <div key={c.id} data-span={c.span} data-cell={c.id} data-alone={c.id === alone ? "" : undefined}>{nodes[c.id]}</div>)}
      {!settled && parcels.length > 0 && [0, 1, 2].map((n) => <div key={n} data-span="2" className="rp-ht rp-hghost" aria-hidden="true" />)}
    </div>
  );

  return (
    <div className="rp-home">
      {!settingUp && <HomeHead ownerName={ownerName} actions={deciding ? null : <HomeQuickActions services={services} combined={COMBINED} onOpen={go} onOpenSale={() => openPage("manual")} />} />}
      {/* A cancelled plan: the day the shop closes, with the download and Keep my plan (ClosingTile.tsx). */}
      {setupView !== "page" && <ClosingTile />}
      {/* News from Colophon, or its congratulations: one at a time, until closed. Not on a support visit. */}
      {!deciding && <NewsTile enabled={!!plan} onOpen={go} />}
      {/* Plans 6.3 and 6.9: a new shop's setup cards until it opens; then its leftovers are rows of "When you have a minute". */}
      <div className="rp-home-setup">
        <SetupStart books={stock.books} orders={allOrders.orders} readiness={readiness} bookings={launch.parts?.bookings}
          shippingProfiles={launch.parts?.shippingProfiles} account={launch.parts?.platformAccount} weekLead={weekLead} weekList={weekList} onWeek={setWeekOn} failed={launch.error || allOrders.error || stock.error} onView={setSetupView}
          settings={launch.parts ? launch.parts.settings : launch.error ? null : undefined} minuteSlot={minuteSlot} onMinute={setSetupRows}
          onOpen={go} onSetWall={onSetWall} onRetrySettings={refresh} onSettingsChanged={setupSaved} onStockChanged={() => void setupSaved()}
          onBookCreated={(book) => setStock((s) => ({ books: s.books ? [book, ...s.books] : [book], error: false }))} />
      </div>
      {deciding ? <LeadWaiting words="Opening Home…" />
        : setupView === "page" ? null
        // Before the shop opens there is no big tile: whatever already waits is one list under the setup cards.
        : settingUp ? settled && lines.length > 0 && <Tile title="Needs you"><Rows label="Needs you">{lines}</Rows></Tile>
        : <>{failedNote}{board}</>}
      <Dialog open={allJobs && rest.length > 0} onClose={() => setAllJobs(false)} title="Everything that needs you" mark={null}>
        <Rows label="Everything that needs you">{rest.map((j) => jobRow(j, finish))}</Rows>
      </Dialog>
      {tidy.length > 0 && <StoreHealthDialog open={tidyOpen} items={tidy} onClose={() => setTidyOpen(false)} onOpen={go} />}
    </div>
  );
}
