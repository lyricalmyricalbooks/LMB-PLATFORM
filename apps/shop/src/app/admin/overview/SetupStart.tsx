import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { auth } from "../../../lib/firebase";
import { platformCardsProvider, shopProfile } from "../../../lib/shopProfile";
import { sellsGroups, shopGroups } from "../../../shared/productTypes";
import { adminApi } from "../api";
import type { BringMarker } from "../bringShop";
import { firstWeekSteps, growIntro, growSteps, progressToSave, shopIsOpen, showGrow, type FirstWeekDoc, type FirstWeekFacts, type WelcomeDone } from "../firstWeek";
import type { ReadinessItem } from "../launchReadiness";
import type { PaymentsMarker } from "../paymentsStage";
import { MOVE_HIDDEN, moveSteps, moveUnfinished, movingShop } from "../moveProgress";
import { returnNotice } from "../platformPayments";
import { usePlatformStarters } from "../platformStarters";
import { GROUPS_CHANGED_EVENT } from "../productGroups";
import { Dialog, LoadingState, SecondaryButton, SectionCard } from "../riso/components";
import { currentSells } from "../sells";
import { bookable, LEAD_SIDE_CHANGED_EVENT, leadSideOf, servicesOnly, shopKindOf, type BookingsFacts } from "../servicesSetup";
import { givenShopName } from "../pressDetails";
import { jumpWhenShown } from "../settingsLayout";
import { chosenDesign, chosenLook, keptFile, type SetupHandover } from "../setupHandover";
import type { ShippingMarker } from "../shippingStage";
import { SELLS_CHANGED_EVENT, SELLS_PRODUCTS_CHANGED_EVENT, useShopWords } from "../shopWords";
import { startersForKind } from "../websiteChoice";
import { AddressStage } from "./AddressStage";
import { firstOrderToCelebrate } from "./firstOrder";
import { FirstOrderCard } from "./FirstOrderCard";
import { HOME_ASKED_EVENT, OPEN_ASKED_EVENT, setRunLeft, setSetupBusy, setSetupShowing, SHOP_OPENED_EVENT, suppressTourForVisit, takeOpenAsked, takeShopOpened } from "./firstStep";
import { HomeRow, Ring } from "./HomeTiles";
import { HoursStage } from "./HoursStage";
import { KeptFileCard } from "./KeptFileCard";
import { MoveNow } from "./MoveNow";
import { MoveProgressCard } from "./MoveProgressCard";
import { OfferStage } from "./OfferStage";
import { StartOffer } from "./StartOffer";
import type { StartOfferAnswers } from "./startKinds";
import { OpenerShopContext, type OpenerShop } from "./openerShop";
import { PaymentsStage } from "./PaymentsStage";
import { PracticeBooking } from "./PracticeBooking";
import { ownDomain, publicAddress } from "./publicAddress";
import { QuickFirstService } from "./QuickFirstService";
import { ServicesStage } from "./ServicesStage";
import { SetupGuideCard } from "./SetupGuideCard";
import { otherBlockers, setupBoardShows, setupNeeds, setupTiles, type SetupTileId } from "./setupCards";
import { SetupHome, websiteName } from "./SetupHome";
import { SETUP_LEAVE_EVENT } from "./setupLeave";
import { SetupPage } from "./SetupPage";
import { ShippingStage } from "./ShippingStage";
import { SignupDesignStage } from "./SignupDesignStage";
import { StageFrame } from "./StageFrame";
import { askGuide, START_GUIDES, type StartGuideId } from "../guides/startGuides";
import { markTourSeen, markTourSeenOnAccount } from "../guides/seen";
import { useStartParts } from "../featuresApi";
import type { PlatformPaymentsAnswer } from "../platformPayments";
import { payState, startHome, startLink, type StartPage, type StartRow } from "./startCards";
import { draftsNow } from "./startDrafts";
import { StartHome, type SetFact } from "./StartHome";
import { StartMade, type Made } from "./StartMade";
import { StartOpened } from "./StartOpened";
import { StartRest } from "./StartRest";
import { startWay, StartWayContext, TODAY } from "./startWay";
import { WeekLead, WeekList } from "./StartWeek";
import { weekJobs, weekKey, weekShows, weekSkipKey, type WeekJob } from "./weekJobs";
import { moveSteps as partsOf } from "../moveProgress";
import { taxCollectionOn } from "../../features/site/taxRate";
import { providerName } from "../../../lib/shopProfile";
import { deliveryFact, ownProducts } from "./setupCards";

// These pull in Studio's websites and saving code, or the code that reads an old shop, so they load only when they are opened.
const BringShopStage = lazy(() => import("./BringShopStage").then((m) => ({ default: m.BringShopStage })));
const LookStage = lazy(() => import("./LookStage").then((m) => ({ default: m.LookStage })));
const MakeItYours = lazy(() => import("./MakeItYours"));
const OpenShopDialog = lazy(() => import("./OpenShopDialog").then((m) => ({ default: m.OpenShopDialog })));

/** The pages a card opens, inside the admin. */
type Page = "offer" | "bring" | "service" | "look" | "payments" | "shipping" | "address" | "hours" | "yours" | "rest" | "made";
/** "It's in your shop" (`made`) is only ever arrived at, so a reload there is Home. */
const PAGES: Page[] = ["offer", "bring", "service", "look", "payments", "shipping", "address", "hours", "yours", "rest"];
/** "Show me how" on the new way's pages. */
const HOW: Partial<Record<Page, StartGuideId>> = { bring: "product", service: "service", hours: "hours", payments: "pay" };
const pageInHistory = (): Page | null => { const p = typeof window === "undefined" ? null : window.history.state?.setupPage; return PAGES.includes(p) ? p : null; };

/** What Home draws around this: only a setup page, the setup cards, or its own everyday page. */
export type SetupView = "page" | "board" | null;

/**
 * The top of a new shop's Home (new path to creating a shop, 23 December 2026): the setup cards, in any order, and the page
 * each one opens, until the shop opens; then Grow your shop. Everything is read from the admin-only `firstWeek/start` the
 * platform writes when a shop is made; a shop without it shows none of this. `settings` is settings/website as Home read
 * it: undefined while loading, null when it couldn't be read.
 */
export function SetupStart({ books, orders, readiness, settings, bookings, shippingProfiles, account, failed = false, weekLead, weekList, onWeek, onView, onOpen, onSetWall, onRetrySettings, onSettingsChanged, onBookCreated, onStockChanged, minuteSlot, onMinute }: {
  /** Once the shop is open, moving in and Grow your shop are rows of Home's "When you have a minute" (HomeMinute.tsx), drawn here; null until that tile is there. */
  minuteSlot?: HTMLElement | null;
  /** How many rows there are for it. */
  onMinute?: (rows: number) => void;
  /** A services shop's services and hours (undefined while loading and for every other shop; null when unreadable). */
  bookings?: BookingsFacts | null;
  shippingProfiles?: any[] | null;
  /** The shop's own card account, where the platform takes its cards; null when it couldn't be read. */
  account?: PlatformPaymentsAnswer | null;
  /** The first week (weekJobs.ts) is Home's big tile and a list under it, drawn here; `onWeek` says whether there is one. */
  weekLead?: HTMLElement | null;
  weekList?: HTMLElement | null;
  onWeek?: (on: boolean) => void;
  /** Part of the shop couldn't be read, so the launch checks never came: the cards still show. */
  failed?: boolean;
  onView?: (view: SetupView) => void;
  books: any[] | null;
  orders: any[] | null;
  readiness: ReadinessItem[] | null;
  settings: any;
  onOpen?: (tab: string) => void;
  /** Reads the shop again after a page saved. The cards wait for it, so they never show what the shop said before. */
  onSettingsChanged?: () => void | Promise<void>;
  onSetWall?: (on: boolean) => Promise<boolean>;
  onRetrySettings?: () => void;
  onBookCreated?: (book: any) => void;
  /** The whole old shop came over, or was taken back: read the shop's products again. */
  onStockChanged?: () => void;
}) {
  const w = useShopWords();
  const [doc, setDoc] = useState<FirstWeekDoc | null>(null);
  // Which whole-website starters the control room offers (control-room/starterSites.js).
  const starters = usePlatformStarters();
  // What the owner set up before the shop existed (code plan 18.9); null for a shop made without setup.
  const [handover, setHandover] = useState<SetupHandover | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [page, setPage] = useState<Page | null>(pageInHistory);
  const [just, setJust] = useState<SetupTileId | null>(null);
  const [pickLook, setPickLook] = useState(false);
  // The website was chosen a moment ago, so Make it yours carries on from it.
  const [choosing, setChoosing] = useState(false);
  // Set once the shop opened in this visit: the wall is down before Home reads the settings again, and Home celebrates.
  const [opened, setOpened] = useState(false);
  const [askOpen, setAskOpen] = useState(false);
  const [practice, setPractice] = useState(false);
  // A shop doing both reads its calendar here: Home's own launch checks leave it out.
  const [calendar, setCalendar] = useState<BookingsFacts | null | undefined>(undefined);
  const bar = useRef<HTMLElement>(null);
  // The new way to start (startWay.ts): null until the control room's switches have been read.
  const known = startWay(useStartParts()), way = known ?? TODAY;
  const cards = useRef<HTMLDivElement>(null);
  const [made, setMade] = useState<Made | null>(null);
  // What was picked under "What do you sell?", while the owner brings their old shop's products over from there.
  const picks = useRef<StartOfferAnswers | null>(null);
  const [bringAt, setBringAt] = useState<"first" | "start" | undefined>();
  // An opened shop stays on its own page until the owner goes to Home.
  const [wentHome, setWentHome] = useState(false);

  const load = useCallback(() => {
    let live = true;
    setState("loading");
    // The hand-over only adds to the pages: when it can't be read, they work as they do for any shop.
    Promise.resolve().then(() => Promise.all([adminApi.getFirstWeek(), Promise.resolve().then(() => adminApi.getSetupHandover()).catch(() => null)]))
      .then(([d, h]) => { if (live) { setDoc(d); setHandover(h); setState("ready"); } })
      .catch(() => { if (live) setState("error"); });
    return () => { live = false; };
  }, []);
  useEffect(load, [load]);

  const kind = doc ? shopKindOf(doc) : "products";
  const readCalendar = useCallback(async () => {
    try { const f = await (await import("../bookingsApi")).readBookingSetup(); setCalendar({ services: f.services, settings: f.settings }); }
    catch { setCalendar((was) => was ?? null); }
  }, []);
  useEffect(() => { if (doc && kind !== "products") void readCalendar(); }, [!!doc, kind, readCalendar]); // eslint-disable-line react-hooks/exhaustive-deps

  // A setup page is a step in the browser's history: Back returns to Home, and a reload stays on the page.
  const openPage = useCallback((next: Page) => {
    setPage(next);
    window.history.pushState({ ...window.history.state, setupPage: next }, "");
  }, []);
  const closePage = useCallback(() => {
    setPage(null); setChoosing(false); setBringAt(undefined);
    if (window.history.state?.setupPage) window.history.back();
  }, []);
  useEffect(() => {
    const on = () => setPage(pageInHistory());
    window.addEventListener("popstate", on);
    return () => window.removeEventListener("popstate", on);
  }, []);

  const platform = platformCardsProvider();
  const facts = useMemo(() => ({
    books, orders, readiness, platform, shippingProfiles,
    bookings: calendar === undefined ? bookings : calendar,
    settings: opened && settings ? { ...settings, design: { ...settings.design, showUnderConstruction: false } } : settings,
  }), [books, orders, readiness, settings, opened, platform, bookings, calendar, shippingProfiles]);

  // Any Open button (the top bar, the shop menu, Settings) opens the shop the same way: Home celebrates it.
  useEffect(() => {
    const on = () => { if (takeShopOpened()) { suppressTourForVisit(); setOpened(true); setAskOpen(false); } };
    on();
    window.addEventListener(SHOP_OPENED_EVENT, on);
    return () => window.removeEventListener(SHOP_OPENED_EVENT, on);
  }, []);

  // Recorded once, however it was opened: the platform's setup emails stop on it (services/trial-tips).
  const told = useRef(false);
  useEffect(() => {
    if (!opened || !doc || told.current || doc.finalCheck?.opened) return;
    told.current = true;
    const finalCheck = { at: new Date().toISOString(), opened: true };
    adminApi.updateFirstWeek({ finalCheck }).then(() => setDoc((was) => (was ? { ...was, finalCheck } : was)), () => { told.current = false; });
  }, [opened, doc]);

  const board = !!doc && doc.plan !== "stockroom" && (opened ? settings !== null && !(way.on && wentHome) : setupBoardShows(doc, settings, orders));
  const growing = !!doc && !board && shopIsOpen(facts.settings) && showGrow(doc, growSteps(doc, facts as FirstWeekFacts), facts as FirstWeekFacts);
  // The new way says "came over" only of a shop that brought its old one: a first product added by hand isn't a move.
  const cameOver = movingShop(doc) && (!way.on || !!doc?.bring?.from);
  const moving = !!doc && !board && cameOver && !doc.done?.[MOVE_HIDDEN];
  // The first week after opening leads Home; Grow your shop waits until it is over.
  const week = useMemo(() => (doc && !board && way.week ? weekJobs(doc, facts, `${publicAddress(facts.settings).replace(/^https?:\/\//, "").replace(/\/$/, "")}/links`) : []), [doc, board, way.week, facts]);
  const weekOn = !!doc && !board && way.week && weekShows(doc, facts.settings, week);
  useEffect(() => { onWeek?.(weekOn); }, [weekOn, onWeek]);
  const [listOpen, setListOpen] = useState<"move" | "grow" | null>(null);
  const minuteRows = (moving ? 1 : 0) + (growing && !weekOn ? 1 : 0);
  useEffect(() => { onMinute?.(minuteRows); }, [minuteRows, onMinute]);
  const firstOrder = doc && !board ? firstOrderToCelebrate(orders, doc.done?.firstOrder) : null;
  const look = doc?.welcome?.theme && !doc.welcome.skipped ? { theme: doc.welcome.theme, style: (doc.welcome as WelcomeDone & { style?: string }).style } : null;
  const tiles = useMemo(() => (doc && board ? setupTiles(doc, facts as any, websiteName(look, starters)) : []), [doc, board, facts, starters]); // eslint-disable-line react-hooks/exhaustive-deps
  const needs = useMemo(() => setupNeeds(tiles, readiness), [tiles, readiness]);
  const others = useMemo(() => otherBlockers(readiness), [readiness]);
  // A card must never say "to do" for something Home is still reading.
  const readingFacts = board && !failed && (!books || !readiness || (kind !== "products" && facts.bookings === undefined));

  // The new way: a website that fits, and the prices and policies every shop starts with, go on by themselves the first
  // time Home opens (startSetup.ts). Whatever doesn't work is tried again on the next visit; Home never waits for it twice.
  const [filling, setFilling] = useState<"todo" | "now" | "over">("todo");
  const fills = board && way.on && !opened && !doc?.finalCheck?.opened && !!doc?.offer && !doc.done?.startSet && !!settings && shippingProfiles !== undefined && filling !== "over";
  useEffect(() => {
    if (!fills || filling !== "todo" || !doc) return;
    setFilling("now");
    // A connection that drops halfway leaves a save waiting for good: Home opens anyway, and the rest carries on behind it.
    const late = window.setTimeout(() => setFilling("over"), 15000);
    void (async () => {
      const change: { welcome?: WelcomeDone; done?: Record<string, string> } = {};
      try {
        const start = await import("./startSetup");
        const want = way.site && !doc.welcome && !settings?.design?.themeBase?.id && !start.designWaits(handover) ? start.fittingWebsite(doc, handover, starters) : null;
        // A draft the owner has been working on stays theirs: Home asks them to choose instead.
        const design = want && await start.designState(settings, want.theme);
        if (want && design) change.welcome = await start.putWebsiteOn(want, doc, settings, design === "publish");
        await start.fillInTheRest(doc, settings, shippingProfiles, auth?.currentUser?.email);
        change.done = { startSet: new Date().toISOString() };
      } catch { /* the cards say what is still missing, and "Open your shop?" fills in the rest as it does today */ }
      try {
        if (change.welcome || change.done) {
          await adminApi.updateFirstWeek(change as any);
          await onSettingsChanged?.();
          setDoc((was) => (was ? { ...was, ...change, done: { ...was.done, ...change.done } } : was));
        }
      } catch { /* tried again next time */ }
      window.clearTimeout(late);
      setFilling("over");
    })();
  }, [fills, filling]); // eslint-disable-line react-hooks/exhaustive-deps
  const reading = readingFacts || (board && !failed && known === null) || (fills && !failed);

  // The first visit: what the shop sells when sign-up didn't ask, or the website designed before the shop was made.
  const started = useRef(false);
  // A setup email's button names the page it is for: #overview/start/product.
  const [link] = useState(() => (typeof window === "undefined" ? null : startLink(window.location.hash)));
  useEffect(() => {
    if (!board || !doc || started.current || known === null || (way.on && reading)) return;
    started.current = true;
    if (link) window.history.replaceState(window.history.state, "", `${window.location.pathname}${window.location.search}#overview`);
    if (page) return;
    if (way.on && link && doc.offer) return openPage(({ look: doc.welcome ? "yours" : "look", product: "bring", service: "service", pay: "payments", hours: "hours" } as const)[link]);
    if (platform && returnNotice(window.location.search)) openPage("payments");
    else if (!doc.welcome && !doc.offer) openPage("offer");
    else if (!doc.welcome && chosenDesign(handover)) openPage("look");
  }, [board, doc, page, platform, handover, openPage, known, way.on, reading, link]);

  // The top bar's Open button (firstStep.ts).
  useEffect(() => {
    if (!board || reading) return;
    const on = () => {
      if (!takeOpenAsked()) return;
      setPage(null);
      const at = way.on ? cards : bar;
      if (needs.length) requestAnimationFrame(() => { at.current?.scrollIntoView({ block: "center", behavior: "smooth" }); at.current?.focus({ preventScroll: true }); });
      else setAskOpen(true);
    };
    on();
    window.addEventListener(OPEN_ASKED_EVENT, on);
    return () => window.removeEventListener(OPEN_ASKED_EVENT, on);
  }, [board, reading, needs, way.on]);

  // Home in the menu goes back to Home from a short page, as the page's own Home does. What was typed is kept.
  useEffect(() => {
    if (!way.on || !page) return;
    window.addEventListener(HOME_ASKED_EVENT, closePage);
    return () => window.removeEventListener(HOME_ASKED_EVENT, closePage);
  }, [way.on, page, closePage]);

  // The new Home offers the tour itself, on a strip, so the welcome window never opens over it.
  useEffect(() => {
    if (!board || !way.on) return;
    suppressTourForVisit(); markTourSeen(); void markTourSeenOnAccount();
  }, [board, way.on]);

  // The platform reads this for the trial emails (plan 6.10): saved once the facts are in, and again only when it changes.
  const savedProgress = useRef("");
  useEffect(() => {
    if (!doc || !board || reading || failed) return;
    const progress = progressToSave(doc, firstWeekSteps(doc, facts as FirstWeekFacts), new Date().toISOString());
    if (!progress) return;
    const key = `${progress.steps.join()}|${progress.done.join()}`;
    if (savedProgress.current === key) return;
    savedProgress.current = key;
    adminApi.updateFirstWeek({ progress }).catch(() => { savedProgress.current = ""; });
  }, [doc, board, reading, failed, facts]);

  // Home's own parts, the tour offer and Connect Google wait while setup shows; the top bar counts the cards left.
  const showing = state === "loading" ? null : state === "error" || (!!doc && (board || growing || !!firstOrder));
  useEffect(() => { setSetupShowing(showing); }, [showing]);
  useEffect(() => { setSetupBusy(board && (!!page || askOpen || reading)); }, [board, page, askOpen, reading]);
  useEffect(() => { if (state !== "loading") setRunLeft(board && !opened && !reading ? needs.length : null); }, [state, board, opened, reading, needs]);
  const onPage = board && !!page && page !== "yours" && !(page === "made" && !made);
  const view: SetupView = onPage || (way.on && board && opened) ? "page" : board ? "board" : null;
  useEffect(() => { onView?.(view); }, [view, onView]);
  useEffect(() => () => { setSetupShowing(false); setSetupBusy(false); setRunLeft(null); }, []);

  // A shop setup never wrote a document for (most shops made before the platform) sees nothing while it loads.
  if (state === "loading") return null;
  if (state === "error") {
    return (
      <SectionCard title="Set up your shop" collapsible={false}>
        <p role="alert" className="rp-hint" style={{ margin: 0, color: "var(--rp-danger)" }}>Your setup steps couldn't be read. Check your connection.</p>
        <SecondaryButton size="sm" style={{ marginTop: 12 }} onClick={load}>Try again</SecondaryButton>
      </SectionCard>
    );
  }
  if (!doc) return null;

  const shopName = givenShopName(settings?.info?.name) || givenShopName(shopProfile.name);
  const shopAddress = publicAddress(settings), bare = shopAddress.replace(/^https?:\/\//, "").replace(/\/$/, "");
  // What every page's live preview draws (openerShop.ts).
  const openerShop: OpenerShop = {
    name: shopName || "Your shop", address: bare, look, sells: currentSells(doc) || null, groups: doc.productGroups?.length ? shopGroups(doc.productGroups) : sellsGroups(currentSells(doc)),
    kind, lead: leadSideOf(doc as any), settings, books: books ?? [], starters,
  };

  // Already recorded: a reread that fails only means the cards show a moment-old copy.
  const reread = () => Promise.resolve().then(() => onSettingsChanged?.()).catch(() => {});
  /** Records what a page did, reads the shop again, and goes back to Home with that card done. */
  const record = async (change: Parameters<typeof adminApi.updateFirstWeek>[0], tile: SetupTileId | null, then: () => void = closePage) => {
    await adminApi.updateFirstWeek(change);
    await reread();
    setDoc((was) => (was ? { ...was, ...change, done: { ...was.done, ...(change as any).done } } as FirstWeekDoc : was));
    setJust(tile);
    then();
  };
  /** A page of the admin outside setup, which shows a way back here. */
  const leaveTo = (tab: string, anchor?: string) => {
    if (window.history.state?.setupPage) window.history.replaceState({ ...window.history.state, setupPage: undefined }, "");
    setPage(null);
    window.dispatchEvent(new Event(SETUP_LEAVE_EVENT));
    onOpen?.(tab);
    if (anchor) jumpWhenShown(anchor);
  };
  const toDetails = (anchor: string) => { leaveTo("general"); window.location.hash = "#settings/general/details"; jumpWhenShown(anchor); };
  const toStudio = () => { window.dispatchEvent(new Event(SETUP_LEAVE_EVENT)); setPage(null); window.location.hash = "#designer?yours=1"; };

  /** The new way: what was just added has a page of its own, in place of going straight back to Home. */
  const showMade = (what: Made) => () => {
    setMade(what); setPage("made"); setBringAt(undefined);
    window.history.replaceState({ ...window.history.state, setupPage: "made" }, "");
  };
  const madeService = (s: { id: string; name: string; priceMinor: number; minutes: number; photo?: string; payment?: string }): Made =>
    ({ kind: "service", id: s.id, name: s.name, price: s.payment === "free" ? 0 : s.priceMinor / 100, minutes: s.minutes, ...(s.photo ? { photo: s.photo } : {}) });

  // The file kept in setup, for an owner that got past adding products before the shop existed (code plan 18.9).
  const lateFile = keptFile(handover);
  const showLateFile = !!lateFile && !!doc.bring && !doc.done?.setupFile && !!books && !onPage;

  const openTile = (id: SetupTileId) => {
    const done = tiles.find((t) => t.id === id)?.done;
    if (id === "website") return openPage("look");
    if (id === "product") return openPage("bring");
    if (id === "service") return done && kind === "both" ? leaveTo("bookings") : openPage("service");
    // A shop with its own card keys sets them in Payments.
    if (id === "pay") return platform ? openPage("payments") : leaveTo("payments");
    if (id === "delivery") return done ? leaveTo("shipping") : openPage("shipping");
    if (id === "hours") return openPage("hours");
    return done ? toDetails("gs-domain") : openPage("address");
  };

  /** "Show me how" points at the fields of a first product or service, not at a list being brought over. */
  const howFor = (p: Page | null): StartGuideId | null => (!p ? null : p === "bring" && (kind === "services" || bringAt === "start" || (bringAt !== "first" && (!!ownProducts(books).length || (!!lateFile && !doc.bring)))) ? null
    : p === "service" && bringAt !== "first" && bookable(facts.bookings).length ? null : p === "payments" && payState(account, false) === "yes" ? null : HOW[p] ?? null);

  const loadingPage = (title: string, words: string) => <StageFrame title={title}><LoadingState label={words} /></StageFrame>;
  const stage = () => {
    if (page === "offer") {
      const done = async (change: Parameters<Parameters<typeof OfferStage>[0]["onDone"]>[0] | Parameters<Parameters<typeof StartOffer>[0]["onDone"]>[0]) => {
        await record(change, null);
        if ("sellsProducts" in change) window.dispatchEvent(new CustomEvent(SELLS_PRODUCTS_CHANGED_EVENT, { detail: change.sellsProducts }));
        if (change.sells) window.dispatchEvent(new CustomEvent(SELLS_CHANGED_EVENT, { detail: change.sells }));
        if ("productGroups" in change && change.productGroups) window.dispatchEvent(new CustomEvent(GROUPS_CHANGED_EVENT, { detail: change.productGroups }));
        if ("leadSide" in change && change.leadSide) window.dispatchEvent(new CustomEvent(LEAD_SIDE_CHANGED_EVENT, { detail: change.leadSide }));
      };
      // A reload lands here before the switches are read: neither page shows until it is known which.
      if (known === null) return loadingPage("What do you sell?", "Opening your shop…");
      if (!way.on) return <OfferStage doc={doc} onDone={done} />;
      return <StartOffer doc={doc} name={shopName} brought={ownProducts(books).length} kept={picks.current} onKeep={(a) => { picks.current = a; }}
        onBring={() => { setBringAt("start"); openPage("bring"); }} onDone={done} />;
    }
    if (page === "look") {
      const done = async (picked: WelcomeDone) => {
        const had = !!doc.welcome;
        // The shop is private, so the website goes on at once: opening the shop never shows the plain starting design.
        await (await import("./publishWebsite")).publishWebsite(settings);
        await record({ welcome: { ...picked, firstRun: true } as WelcomeDone }, "website", () => {
          setChoosing(!way.on || !had); setPage("yours");
          window.history.replaceState({ ...window.history.state, setupPage: "yours" }, "");
        });
      };
      // Designed before the shop was made: that design goes on, unless the owner chose another website instead.
      const designed = doc.welcome ? null : chosenDesign(handover);
      if (designed && !pickLook) {
        if (settings === undefined) return loadingPage("Putting on your design", "Opening your shop…");
        return <SignupDesignStage design={designed} settings={settings} onDone={done} onPickLook={() => setPickLook(true)} />;
      }
      return (
        <Suspense fallback={loadingPage("Choose your website", "Opening the websites…")}>
          <LookStage publishes={doc.publishes} settings={settings} onDone={done} onRetrySettings={onRetrySettings} chosen={chosenLook(handover)} starters={starters}
            current={doc.welcome ?? null} kind={kind} lead={leadSideOf(doc as any)} />
        </Suspense>
      );
    }
    if (page === "bring") {
      const done = (bring: BringMarker, added?: { book: any; drawing: boolean }) => record({ bring, ...(lateFile ? { done: { setupFile: bring.at } } : {}) } as any, kind === "services" ? "service" : "product",
        way.on && added ? showMade({ kind: "product", id: added.book.id, name: added.book.title, price: Number(added.book.retailPrice) || 0, photo: added.book.coverImage, drawing: added.drawing }) : closePage);
      return <Suspense fallback={loadingPage("Bring your shop with you", "Opening your shop…")}><BringShopStage books={books} onDone={done} kept={doc.bring ? null : lateFile} sells={currentSells(doc)} settings={settings} kind={kind} onBookCreated={onBookCreated} onChanged={onStockChanged} startAt={bringAt} /></Suspense>;
    }
    if (page === "service") {
      const added = async (s?: any) => { await readCalendar(); await reread(); setJust("service"); if (way.on && s?.id) showMade(madeService(s))(); else closePage(); };
      if (kind === "both" && (!bookable(facts.bookings).length || bringAt === "first")) return <QuickFirstService onCalendar={() => leaveTo("bookings")} onSaved={added} onBringAll={() => openPage("bring")} />;
      return <ServicesStage adding={bringAt === "first"} onBringAll={() => openPage("bring")} bookings={facts.bookings} onOpen={(tab) => leaveTo(tab)} onDone={async (bring, s) => { await readCalendar(); if (kind === "both") await added(s); else await record({ bring }, "service", way.on && s ? showMade(madeService(s)) : closePage); }} />;
    }
    if (page === "payments" && platform) return <PaymentsStage provider={platform} onDone={(payments: PaymentsMarker) => record({ payments }, "pay")}
      started={!!doc.done?.payStarted} onLeave={way.on ? () => adminApi.updateFirstWeek({ done: { payStarted: new Date().toISOString() } }) : undefined} />;
    if (page === "rest") return <StartRest doc={doc} setDoc={setDoc} products={ownProducts(books).length} onBring={(s) => (s.hash ? (leaveTo(s.tab), window.location.hash = s.hash, s.anchor && jumpWhenShown(s.anchor)) : leaveTo(s.tab))} />;
    if (page === "made" && made) return <StartMade made={made} onHome={closePage}
      onAnother={() => { setBringAt("first"); openPage(made.kind === "service" ? "service" : "bring"); }}
      onChange={() => { if (made.kind === "service") leaveTo("bookings"); else { leaveTo("catalog"); window.location.hash = `#catalog/book/${encodeURIComponent(made.id)}`; } }}
      onList={() => { setBringAt("start"); openPage("bring"); }} />;
    if (page === "shipping") return <ShippingStage settings={settings} onDone={(shipping: ShippingMarker) => record({ shipping }, "delivery")} onOpen={(tab) => leaveTo(tab)} />;
    if (page === "hours") {
      const { street, city } = settings?.location || {};
      return <HoursStage address={[street, city].filter(Boolean).join(", ")} onCalendar={() => leaveTo("bookings")}
        onDone={async () => { await readCalendar(); await reread(); setJust("hours"); closePage(); }} />;
    }
    if (page === "address") {
      return <AddressStage free={bare} settings={settings} onSettings={() => toDetails("gs-domain")} onConnected={() => { void reread(); closePage(); }}
        onKeep={() => record({ done: { address: new Date().toISOString() } }, "address")} />;
    }
    return null;
  };

  // Home's "When you have a minute": each list is one row with a ring of how far along it is, and opens in a window.
  const moveRow = () => {
    const steps = moveSteps(doc), done = steps.filter((x) => x.done).length, next = steps.find((x) => !x.done);
    return <HomeRow key="move" pic={<Ring done={done} of={steps.length} />} title={next ? "Finish moving in" : "You're all moved in"}
      note={next ? `${done} of ${steps.length} done, ${w(next.title).toLowerCase()} next` : "See what came over"} onOpen={() => setListOpen("move")} />;
  };
  const growRow = () => {
    const steps = growSteps(doc, facts as FirstWeekFacts).filter((x) => x.group === "grow"), done = steps.filter((x) => x.done).length;
    return <HomeRow key="grow" pic={<Ring done={done} of={steps.length} />} title="Grow your shop" note={`${done} of ${steps.length} done`} onOpen={() => setListOpen("grow")} />;
  };

  const extra = [
    { label: "Sales tax", onClick: () => leaveTo("taxes") },
    { label: "Policies", onClick: () => toDetails("gs-policies") },
    { label: kind === "services" ? "Try a practice booking" : "Try a practice order", onClick: () => practise() },
    { label: "Tell people you're opening", onClick: () => leaveTo("channels") },
  ];

  const practise = () => {
    if (kind === "services") return setPractice(true);
    leaveTo("payments"); window.location.hash = "#settings/payments/status"; jumpWhenShown("pay-test");
  };

  // ── The new way's Home (StartHome.tsx) ──
  const newHome = () => {
    const pay = platform ? payState(account, !!doc.done?.payStarted) : tiles.find((t) => t.id === "pay")?.done ? "yes" : "no";
    const own = ownProducts(books), moved = cameOver ? own.length : 0;
    const words = startHome({ tiles, needs, pay, drafts: draftsNow(), moved, movedDone: moved ? partsOf(doc).filter((x) => x.done).length : 0, waiting: lateFile && !doc.bring && !own.length ? lateFile.rows : null,
      styled: !!doc.done?.styled || !!settings?.design?.logoUrl, name: shopName, provider: platform ? providerName(platform) : "Cards", mail: way.mail });
    const delivery = tiles.find((t) => t.id === "delivery"), policies = Object.values(settings?.policies || {}).some((x) => String(x || "").trim());
    const taxes = taxCollectionOn(settings) && (settings?.taxes?.rates || []).some((r: any) => Number(r?.rate) > 0);
    const set: SetFact[] = [
      ...(delivery?.done ? [{ id: "delivery", art: "truck" as const, title: "Delivery", note: deliveryFact(shippingProfiles), onOpen: () => openPage("shipping") }] : []),
      ...(bare ? [{ id: "address", art: "globe" as const, title: "Web address", note: ownDomain(settings) ? bare : `${bare}, free`, onOpen: () => openTile("address") }] : []),
      ...(policies ? [{ id: "policies", art: "shield" as const, title: "Policies", note: kind === "services" ? "Privacy and terms, written for you" : "Returns, privacy and terms, written for you", onOpen: () => toDetails("gs-policies") }] : []),
      { id: "tax", art: "receipt" as const, title: "Sales tax", note: taxes ? "Your rates are set" : "None added until you say so", onOpen: () => leaveTo("taxes") },
    ];
    const PAGE: Record<StartPage, () => void> = {
      yours: () => (settings?.design?.themeBase?.id ? openPage("yours") : toStudio()), look: () => openPage("look"),
      product: () => { setBringAt(tiles.find((t) => t.id === "product")?.done || own.length || (lateFile && !doc.bring) ? undefined : "first"); openPage("bring"); },
      service: () => openTile("service"), hours: () => openTile("hours"), pay: () => openTile("pay"),
    };
    const seenTour = () => record({ done: { startTour: new Date().toISOString() } }, null, () => {}).catch(() => {});
    return <StartHome words={words} name={shopName} services={servicesOnly(doc)} look={look} design={settings?.design} address={bare} samples={!own.length && !bookable(facts.bookings).length}
      set={set} strip={!doc.done?.startTour} leadRef={cards}
      note={failed ? <>Some of your shop couldn't be read. <button type="button" className="rp-link-btn" onClick={onRetrySettings}>Try again</button></> : null}
      onCard={(id) => PAGE[id]()} onRow={(id: StartRow["id"]) => (id === "rest" ? openPage("rest") : PAGE[id]())}
      onEditWebsite={PAGE.yours} onOpenShop={() => setAskOpen(true)} onPractice={practise}
      onTour={() => { void seenTour(); askGuide(START_GUIDES.tour); }} onNoTour={() => void seenTour()} />;
  };
  const tick = (key: string) => record({ done: { [key]: new Date().toISOString() } }, null, () => {});
  const weekGo = (job: WeekJob) => { if (job.id === "google") window.location.hash = "#settings/google"; else onOpen?.(kind === "services" ? "bookings" : "catalog"); };

  return (
    <StartWayContext.Provider value={way}>
    <OpenerShopContext.Provider value={openerShop}>
      {showLateFile && <KeptFileCard books={books!} kept={lateFile!} onDone={() => record({ done: { setupFile: new Date().toISOString() } }, null, () => {})} />}
      {!board ? <>
        {firstOrder && <FirstOrderCard order={firstOrder} onDone={() => record({ done: { firstOrder: new Date().toISOString() } }, null, () => {})} onOpen={onOpen} />}
        {weekOn && weekLead && createPortal(<WeekLead jobs={week} name={shopName} address={shopAddress} onDone={(j) => tick(weekKey(j.id))} onSkip={(j) => tick(weekSkipKey(j.id))} onGo={weekGo} />, weekLead)}
        {weekOn && weekList && createPortal(<WeekList jobs={week} />, weekList)}
        {minuteSlot && createPortal(<>{moving && moveRow()}{growing && !weekOn && growRow()}</>, minuteSlot)}
      </> : onPage ? <SetupPage key={`${page}-${bringAt ?? ""}`} onClose={closePage} how={way.on ? howFor(page) : null} kept={way.on && (page === "bring" || page === "service")}>{stage()}</SetupPage>
        : reading ? <SectionCard collapsible={false}><LoadingState label={fills ? "Getting your shop ready…" : "Opening Home…"} /></SectionCard>
        : way.on && opened ? <StartOpened name={shopName} address={shopAddress} services={servicesOnly(doc)} onHome={() => { setWentHome(true); onSettingsChanged?.(); }} />
        : way.on ? newHome()
        : <SetupHome tiles={tiles} needs={needs} name={shopName} just={just} look={look} websites={startersForKind(kind, starters)}
            design={settings?.design} address={shopAddress} live={opened} services={servicesOnly(doc)} barRef={bar} extra={extra}
            note={failed ? <>Some of your shop couldn't be read. <button type="button" className="rp-link-btn" onClick={onRetrySettings}>Try again</button></> : null}
            onTile={openTile} onChangeWebsite={() => openPage("look")} onEditWebsite={() => (look && settings?.design?.themeBase?.id ? openPage("yours") : toStudio())}
            onOpenShop={() => setAskOpen(true)} />}
      {board && page === "yours" && settings && (
        <Suspense fallback={null}>
          <MakeItYours settings={settings} first={choosing} website={way.on ? websiteName(look, starters) : undefined} onAnother={() => openPage("look")} onLeave={closePage} onStudio={toStudio}
            onSaved={async (style) => { await record({ ...(doc.welcome && style ? { welcome: { ...doc.welcome, style } as any } : {}), ...(way.on ? { done: { styled: new Date().toISOString() } } : {}) }, "website"); }} />
        </Suspense>
      )}
      {board && !opened && askOpen && !page && (
        <Suspense fallback={null}>
          <OpenShopDialog doc={doc} settings={settings} shippingProfiles={shippingProfiles} others={others}
            known={{ name: shopProfile.name, country: doc.country, email: auth?.currentUser?.email }}
            onClose={() => setAskOpen(false)} onSaved={reread} onGo={(tab) => (tab === "agree-terms" ? onOpen?.(tab) : leaveTo(tab))}
            onDelivery={() => { setAskOpen(false); openPage("shipping"); }}
            onOpenShop={async () => {
              if (!onSetWall || !(await onSetWall(false))) return false;
              suppressTourForVisit(); setOpened(true); setAskOpen(false);
              return true;
            }} />
        </Suspense>
      )}
      <Dialog open={practice} onClose={() => setPractice(false)} title="A practice booking" mark={null}>
        {practice && <PracticeBooking locale="en-CA" t={(en) => en} onEdit={() => { setPractice(false); leaveTo("bookings"); }} />}
      </Dialog>
      {!onPage && <MoveNow onOpen={() => { if (board) openPage("bring"); else window.location.hash = "#settings/move"; }} />}
      {board && !onPage && <MoveProgressCard doc={doc} setDoc={setDoc} onOpen={onOpen} />}
      <Dialog open={listOpen === "move" && moving} onClose={() => setListOpen(null)} title={moveUnfinished(doc) ? "Your move so far" : "You're all moved in"} mark={null}
        description={moveUnfinished(doc) ? "Each part is optional and safe to repeat." : "Everything from your old shop has come over."}>
        <MoveProgressCard inWindow doc={doc} setDoc={setDoc} onOpen={onOpen} />
      </Dialog>
      <Dialog open={listOpen === "grow" && growing} onClose={() => setListOpen(null)} title="Grow your shop" description={growIntro(doc)} mark={null}>
        <SetupGuideCard inWindow doc={doc} setDoc={setDoc} facts={facts} onOpen={(tab) => { setListOpen(null); onOpen?.(tab); }} />
      </Dialog>
    </OpenerShopContext.Provider>
    </StartWayContext.Provider>
  );
}
