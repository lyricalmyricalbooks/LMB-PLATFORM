import type { ReactNode } from "react";
// Home (the menu's first item; redesign of 22 December 2026, "One list"): the greeting with one line that sums the day up,
// the setup cards alone while a new shop isn't open yet, then the To do list beside today's figures (HomeToday, or HomeServices for a services shop). It reads only what those need: settings for the launch checks, every order, every book and the
// server's to-do counts. The figures board, Google Analytics and the traffic counters belong to Analytics and are not
// loaded here, so Home opens without their code or their reads (they used to come with AnalyticsDashboard).
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { adminApi } from "../api";
import { getOrdersCached, peekOrders } from "../ordersCache";
import { readBookingsFacts, readSignIn, readTerms } from "../launchCheck";
import { TERMS_AGREED_EVENT } from "../termsAgreement";
import { launchReadiness } from "../launchReadiness";
import { platformCardsProvider } from "../../../lib/shopProfile";
import { LoadingState } from "../riso/components";
import { mergeNewestPage } from "../ordersDesk";
import { isOwnOrder } from "../../lib/ownerDevice";
import { combinedAdmin } from "../combined";
import { useShopWords } from "../shopWords";
import { useFairToday } from "../FairToday";
import { stockroomBridge } from "../stockroomBridge";
import { ConnectGoogleCard } from "../ConnectGoogleCard";
import { SetupStart, type SetupView } from "./SetupStart";
import { firstStepNow, useSetupShowing } from "./firstStep";
import { ClosingTile } from "./ClosingTile";
import { HomeHead } from "./HomeHead";
import { HomeToday, todayFigures } from "./HomeToday";
import { HomeServices, feeWords, useHomeBookings, useWaiting } from "./HomeServices";
import { HomeFundraiser } from "./HomeFundraiser";
import { HomeQuickActions } from "./HomeQuickActions";
import { StoreHealthDialog } from "./StoreHealthCard";
import { buildStoreHealth } from "./storeHealth";
import { servicesDay } from "./servicesHome";
import { shopTimeZone } from "../../../shared/shopTimeZone";
import "./home.css";
import { RunRow, TodoCap, TodoList } from "./OverviewParts";
import { stockroomRunRows, useStockroomTodos } from "./StockroomTodos";
import { REORDER_COVER_DAYS, isRealPaidOrder, orderTodos, reprintWatch, soldOutTitles, titleStock, toFulfil } from "./overviewInsights";

/** A press with both apps: Home also lists the stockroom's to-dos and the till buttons. */
const COMBINED = combinedAdmin();
/** How often Home quietly re-reads the newest orders and the to-do counts while it is on screen. */
export const HOME_REFRESH_MS = 5 * 60_000;

type Counts = { pendingReviews?: number | null; unreadMessages: number | null; openPrivacyRequests: number | null };

/** The figures behind Home's To do list (pure). Reprint pace leaves out the owner's own orders, like every figure. */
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

export function HomePage({ setActiveTab, onSetWall, ownerName = "", services = false, bookingsFirst = services, tourWaiting = false, alerts = null }: {
  /** The shop's alerts (AlertsPage `onHome`), lines of the To do list. */
  alerts?: ReactNode;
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
  // Where Grow your shop goes once the shop is open: under the day's figures, not above them.
  const [growSlot, setGrowSlot] = useState<HTMLElement | null>(null);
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
    setReloadKey(k => k + 1);
  };

  // Orders the owner placed themselves stay in the to-dos but are left out of the figures (as on every figure).
  const shopOrders = useMemo(() => (allOrders.orders ? allOrders.orders.filter(o => !isOwnOrder(o)) : null), [allOrders.orders]);
  const todo = useMemo(() => homeTodoCounts(allOrders.orders, stock.books), [allOrders.orders, stock.books]);
  const readiness = useMemo(() => {
    if (!launch.parts || !allOrders.orders || !stock.books) return null;
    return launchReadiness({ ...launch.parts, books: stock.books, orders: allOrders.orders });
  }, [launch.parts, allOrders.orders, stock.books]);

  const ordersLoading = !todo && !allOrders.error;
  const stockLoading = stock.books === null && !stock.error;
  const go = (tab: string) => setActiveTab?.(tab);
  const stockroomRun = COMBINED ? stockroomRunRows(stockroomTodos, w) : null;
  // Store health is the "Tidy up" to-do: the small things worth fixing, listed in a window from its Review button.
  const [tidyOpen, setTidyOpen] = useState(false);
  const tidy = !setupShowing && stock.books !== null ? buildStoreHealth({ books: stock.books, readiness, services, w }) : null;
  const tidyRow = (
    <RunRow kind="Tidy up" label="small things worth fixing" one="small thing worth fixing" count={tidy ? tidy.length : setupShowing ? 0 : null}
      loading={!tidy && !setupShowing && !stock.error} detail={tidy ? tidyDetail(tidy.map((t) => t.label)) : ""}
      onOpen={() => setTidyOpen(true)} openLabel="Review" />
  );
  const failed = [allOrders.error && "orders", counts && counts.pendingReviews === null && "reviews", stock.error && w("books"),
    stockroomTodos.failed && "the stockroom's to-dos"].filter(Boolean);

  const failedNote = failed.length > 0 ? `${failed.join(", ")} could not be loaded, so some counts are missing.` : null;
  // A services shop's own jobs: missed visits to charge, people waiting for a place, and visits never marked paid.
  const day = Array.isArray(homeBookings) ? servicesDay(homeBookings, Date.now(), shopTimeZone()) : null;
  const fees = feeWords(day?.fees ?? []);
  const bookingRows = bookingsFirst ? [
    <RunRow key="fees" kind="Fees" label="missed visits to charge" one="missed visit to charge" count={day ? day.fees.length : null} loading={homeBookings === null}
      title={fees.title} detail={fees.detail} onOpen={() => go("bookings")} openLabel={fees.action} />,
    <RunRow key="waiting" kind="Waitlist" label="people waiting for a place" one="person waiting for a place" count={day ? waiting : null} loading={homeBookings === null}
      detail="On the waitlist for the next week" onOpen={() => go("bookings")} openLabel="See" />,
    <RunRow key="unpaid" kind="Calendar" label="appointments to mark paid" one="appointment to mark paid" count={day ? day.unpaid.length : null} loading={homeBookings === null}
      detail="Finished, to be paid at your desk" onOpen={() => go("bookings")} openLabel="Open Calendar" />,
  ] : null;
  // Before the shop opens and sells, Home is its setup cards: no empty sales figures, and To do only when something waits.
  const facts = launch.parts?.settings;
  const settingUp = setupView !== null;
  // Until Home knows which of the two it is, it waits with one quiet card rather than showing figures and taking them away.
  const deciding = !settingUp && (setupShowing === null || (!facts && !launch.error));
  const todoList = (
    <TodoList alerts={alerts} hideEmpty={settingUp}
      note={services ? (homeBookings === "error" ? "Your calendar could not be loaded, so some counts are missing." : null) : failedNote}>
      {services ? [
        ...(bookingRows ?? []),
        <RunRow key="messages" kind="Messages" label="unread messages" one="unread message" count={counts ? counts.unreadMessages : null} loading={!counts}
          detail="From the contact form on your website" onOpen={() => go("messages")} openLabel="Read messages" />,
        <RunRow key="privacy" kind="Privacy" label="privacy requests" one="privacy request" count={counts ? counts.openPrivacyRequests : null} loading={!counts}
          detail="Clients asked for a copy or deletion of their data" onOpen={() => go("data")} openLabel="Open privacy requests" />,
        // The Money side's own to-dos: payments to chase. Its product, stock and parcel ones aren't a services shop's.
        ...(stockroomRun?.rows.filter((row) => row.key === "stockroom-money") ?? []),
        tidyRow,
      ] : <>
        {bookingRows}
        <RunRow kind="Orders" label="paid orders waiting to ship" one="paid order waiting to ship" count={todo ? todo.fulfil.length : null} loading={ordersLoading}
          detail={todo && todo.fulfil[0] ? (todo.fulfil[0].ageDays < 1 ? "Oldest was ordered today" : `Oldest has waited ${todo.fulfil[0].ageDays} day${todo.fulfil[0].ageDays === 1 ? "" : "s"}`) : ""}
          onOpen={() => go("orders")} openLabel="Ship orders" />
        <RunRow kind="Reviews" label="reviews to check" one="review to check" count={counts ? counts.pendingReviews ?? null : null} loading={!counts}
          detail="Shoppers are waiting to see these" detailOne="A shopper is waiting to see it" onOpen={() => go("reviews")} openLabel="Check them" />
        <RunRow kind="Stock" label={w("book") === "book" ? "print books or editions sold out" : "products sold out"} one={w("book") === "book" ? "print book or edition sold out" : "product sold out"} count={todo ? todo.soldOut?.length ?? null : null} loading={ordersLoading || stockLoading}
          detail={namesLine(todo?.soldOut)} onOpen={() => go("inventory")} openLabel="Restock" />
        <RunRow kind="Stock" label={w("book") === "book" ? "titles to reprint soon" : "products to restock soon"} one={w("book") === "book" ? "title to reprint soon" : "product to restock soon"} count={todo ? todo.reprint : null} loading={ordersLoading || stockLoading}
          detail={`On course to sell out within ${REORDER_COVER_DAYS} days`} onOpen={() => go("inventory")} openLabel="Open inventory" />
        <RunRow kind="Orders" label="cancel or return requests" one="cancel or return request" count={todo ? todo.requests : null} loading={ordersLoading}
          detail="Customers asked from their order page" onOpen={() => go("orders")} openLabel="Answer requests" />
        <RunRow kind="Gift cards" label="gift cards not issued" one="gift card not issued" count={todo ? todo.giftCardsMissing : null} loading={ordersLoading}
          detail="Paid, but the buyer has no code yet" onOpen={() => go("giftCards")} openLabel="Open gift cards" />
        <RunRow kind="Pre-orders" label="pre-orders awaiting release" one="pre-order awaiting release" count={todo ? todo.awaitingRelease : null} loading={ordersLoading}
          detail={`Press Ready to ship now on each order when the ${w("books")} arrive`} onOpen={() => go("orders")} openLabel="Open pre-orders" />
        <RunRow kind="Messages" label="unread messages" one="unread message" count={counts ? counts.unreadMessages : null} loading={!counts}
          detail="From the contact form on your website" onOpen={() => go("messages")} openLabel="Read messages" />
        <RunRow kind="Privacy" label="privacy requests" one="privacy request" count={counts ? counts.openPrivacyRequests : null} loading={!counts}
          detail="Customers asked for a copy or deletion of their data" onOpen={() => go("data")} openLabel="Open privacy requests" />
        {stockroomRun?.rows}
        {tidyRow}
      </>}
    </TodoList>
  );

  // Donations & tips (beta): the fundraiser running now, if any, after To do.
  const fundraiser = <HomeFundraiser onOpen={() => go("giving")} />;
  // Choice G (calmer admin plan): one "+ New" beside the greeting, once setup is out of the way.
  const newMenu = setupShowing || deciding ? null : <HomeQuickActions services={services} combined={COMBINED} onOpen={go} onOpenSale={() => stockroomBridge.openPage("manual")} />;

  const google = firstStepNow(setupShowing, tourWaiting) === "google" ? <ConnectGoogleCard /> : null;
  const figures = shopOrders && !bookingsFirst ? todayFigures(shopOrders, fair) : null;
  const photos = useMemo(() => Object.fromEntries((stock.books || []).map((b) => [b.id, b.photoUrl || b.photos?.[0]?.url || ""])), [stock.books]);

  return (
    <TodoCap>
      <div className="rp-home">
        {!settingUp && <HomeHead ownerName={ownerName} waiting={deciding} taken={figures ? figures.total : null} day={bookingsFirst ? day : null} actions={newMenu} />}
        {/* A cancelled plan: the day the shop closes, with the download and Keep my plan (ClosingTile.tsx). */}
        {setupView !== "page" && <ClosingTile />}
        {/* Plans 6.3 and 6.9: only a shop whose setup wrote the sign-up answers shows its setup cards, then Grow your shop. */}
        <div className="rp-home-setup">
          <SetupStart books={stock.books} orders={allOrders.orders} readiness={readiness} bookings={launch.parts?.bookings}
            shippingProfiles={launch.parts?.shippingProfiles} failed={launch.error || allOrders.error || stock.error} onView={setSetupView}
            settings={launch.parts ? launch.parts.settings : launch.error ? null : undefined} growSlot={growSlot}
            onOpen={go} onSetWall={onSetWall} onRetrySettings={refresh} onSettingsChanged={setupSaved} onStockChanged={() => void setupSaved()}
            onBookCreated={(book) => setStock((s) => ({ books: s.books ? [book, ...s.books] : [book], error: false }))} />
        </div>
        {deciding ? <div className="rp-home-card"><LoadingState label="Opening Home…" /></div>
          : setupView === "page" ? null : settingUp ? todoList
          : bookingsFirst ? <HomeServices bookings={homeBookings} todo={todoList} extra={<>{fundraiser}<div ref={setGrowSlot} className="rp-home-setup" /></>} slim={google} onOpen={go} />
          : <HomeToday orders={shopOrders} ordersFailed={allOrders.error} fair={fair} combined={COMBINED} photos={photos} todo={todoList}
              extra={<>{fundraiser}<div ref={setGrowSlot} className="rp-home-setup" /></>} slim={google}
              onOpen={go} onOpenTill={() => stockroomBridge.openPage("pos")} onRetry={refresh} />}
        {tidy && <StoreHealthDialog open={tidyOpen} items={tidy} onClose={() => setTidyOpen(false)} onOpen={go} />}
      </div>
    </TodoCap>
  );
}

/** The first two names, then how many more: "Enamel Pin, Sticker Pack and 3 more" (pure). */
export const namesLine = (names: string[] | null | undefined) => tidyDetail(names || []);

/** The Tidy up line: the first two things by name, then how many more (pure). */
export function tidyDetail(labels: string[]): string {
  if (!labels.length) return "";
  const shown = labels.slice(0, 2).join(", ");
  return labels.length > 2 ? `${shown} and ${labels.length - 2} more` : shown;
}
