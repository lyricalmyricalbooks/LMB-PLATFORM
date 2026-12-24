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
import { SELLS_CHANGED_EVENT, useShopWords } from "../shopWords";
import { startersForKind } from "../websiteChoice";
import { AddressStage } from "./AddressStage";
import { firstOrderToCelebrate } from "./firstOrder";
import { FirstOrderCard } from "./FirstOrderCard";
import { OPEN_ASKED_EVENT, setRunLeft, setSetupBusy, setSetupShowing, SHOP_OPENED_EVENT, suppressTourForVisit, takeOpenAsked, takeShopOpened } from "./firstStep";
import { HomeRow, Ring } from "./HomeTiles";
import { HoursStage } from "./HoursStage";
import { KeptFileCard } from "./KeptFileCard";
import { MoveNow } from "./MoveNow";
import { MoveProgressCard } from "./MoveProgressCard";
import { OfferStage } from "./OfferStage";
import { OpenerShopContext, type OpenerShop } from "./openerShop";
import { PaymentsStage } from "./PaymentsStage";
import { PracticeBooking } from "./PracticeBooking";
import { publicAddress } from "./publicAddress";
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

// These pull in Studio's websites and saving code, or the code that reads an old shop, so they load only when they are opened.
const BringShopStage = lazy(() => import("./BringShopStage").then((m) => ({ default: m.BringShopStage })));
const LookStage = lazy(() => import("./LookStage").then((m) => ({ default: m.LookStage })));
const MakeItYours = lazy(() => import("./MakeItYours"));
const OpenShopDialog = lazy(() => import("./OpenShopDialog").then((m) => ({ default: m.OpenShopDialog })));

/** The pages a card opens, inside the admin. */
type Page = "offer" | "bring" | "service" | "look" | "payments" | "shipping" | "address" | "hours" | "yours";
const PAGES: Page[] = ["offer", "bring", "service", "look", "payments", "shipping", "address", "hours", "yours"];
const pageInHistory = (): Page | null => { const p = typeof window === "undefined" ? null : window.history.state?.setupPage; return PAGES.includes(p) ? p : null; };

/** What Home draws around this: only a setup page, the setup cards, or its own everyday page. */
export type SetupView = "page" | "board" | null;

/**
 * The top of a new shop's Home (new path to creating a shop, 23 December 2026): the setup cards, in any order, and the page
 * each one opens, until the shop opens; then Grow your shop. Everything is read from the admin-only `firstWeek/start` the
 * platform writes when a shop is made; a shop without it shows none of this. `settings` is settings/website as Home read
 * it: undefined while loading, null when it couldn't be read.
 */
export function SetupStart({ books, orders, readiness, settings, bookings, shippingProfiles, failed = false, onView, onOpen, onSetWall, onRetrySettings, onSettingsChanged, onBookCreated, onStockChanged, minuteSlot, onMinute }: {
  /** Once the shop is open, moving in and Grow your shop are rows of Home's "When you have a minute" (HomeMinute.tsx), drawn here; null until that tile is there. */
  minuteSlot?: HTMLElement | null;
  /** How many rows there are for it. */
  onMinute?: (rows: number) => void;
  /** A services shop's services and hours (undefined while loading and for every other shop; null when unreadable). */
  bookings?: BookingsFacts | null;
  shippingProfiles?: any[] | null;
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
    setPage(null); setChoosing(false);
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
    adminApi.updateFirstWeek({ finalCheck: { at: new Date().toISOString(), opened: true } }).catch(() => { told.current = false; });
  }, [opened, doc]);

  const board = !!doc && doc.plan !== "stockroom" && (opened ? settings !== null : setupBoardShows(doc, settings, orders));
  const growing = !!doc && !board && shopIsOpen(facts.settings) && showGrow(doc, growSteps(doc, facts as FirstWeekFacts), facts as FirstWeekFacts);
  const moving = !!doc && !board && movingShop(doc) && !doc.done?.[MOVE_HIDDEN];
  const [listOpen, setListOpen] = useState<"move" | "grow" | null>(null);
  const minuteRows = (moving ? 1 : 0) + (growing ? 1 : 0);
  useEffect(() => { onMinute?.(minuteRows); }, [minuteRows, onMinute]);
  const firstOrder = doc && !board ? firstOrderToCelebrate(orders, doc.done?.firstOrder) : null;
  const look = doc?.welcome?.theme && !doc.welcome.skipped ? { theme: doc.welcome.theme, style: (doc.welcome as WelcomeDone & { style?: string }).style } : null;
  const tiles = useMemo(() => (doc && board ? setupTiles(doc, facts as any, websiteName(look, starters)) : []), [doc, board, facts, starters]); // eslint-disable-line react-hooks/exhaustive-deps
  const needs = useMemo(() => setupNeeds(tiles, readiness), [tiles, readiness]);
  const others = useMemo(() => otherBlockers(readiness), [readiness]);
  // A card must never say "to do" for something Home is still reading.
  const reading = board && !failed && (!books || !readiness || (kind !== "products" && facts.bookings === undefined));

  // The first visit: what the shop sells when sign-up didn't ask, or the website designed before the shop was made.
  const started = useRef(false);
  useEffect(() => {
    if (!board || !doc || started.current) return;
    started.current = true;
    if (page) return;
    if (platform && returnNotice(window.location.search)) openPage("payments");
    else if (!doc.welcome && !doc.offer) openPage("offer");
    else if (!doc.welcome && chosenDesign(handover)) openPage("look");
  }, [board, doc, page, platform, handover, openPage]);

  // The top bar's Open button (firstStep.ts).
  useEffect(() => {
    if (!board || reading) return;
    const on = () => {
      if (!takeOpenAsked()) return;
      setPage(null);
      if (needs.length) requestAnimationFrame(() => { bar.current?.scrollIntoView({ block: "center", behavior: "smooth" }); bar.current?.focus({ preventScroll: true }); });
      else setAskOpen(true);
    };
    on();
    window.addEventListener(OPEN_ASKED_EVENT, on);
    return () => window.removeEventListener(OPEN_ASKED_EVENT, on);
  }, [board, reading, needs]);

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
  const onPage = board && !!page && page !== "yours";
  const view: SetupView = onPage ? "page" : board ? "board" : null;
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

  const loadingPage = (title: string, words: string) => <StageFrame title={title}><LoadingState label={words} /></StageFrame>;
  const stage = () => {
    if (page === "offer") {
      return <OfferStage doc={doc} onDone={async (change) => {
        await record(change, null);
        if (change.sells) window.dispatchEvent(new CustomEvent(SELLS_CHANGED_EVENT, { detail: change.sells }));
        if (change.productGroups) window.dispatchEvent(new CustomEvent(GROUPS_CHANGED_EVENT, { detail: change.productGroups }));
        if (change.leadSide) window.dispatchEvent(new CustomEvent(LEAD_SIDE_CHANGED_EVENT, { detail: change.leadSide }));
      }} />;
    }
    if (page === "look") {
      const done = async (picked: WelcomeDone) => {
        // The shop is private, so the website goes on at once: opening the shop never shows the plain starting design.
        await (await import("./publishWebsite")).publishWebsite(settings);
        await record({ welcome: { ...picked, firstRun: true } as WelcomeDone }, "website", () => {
          setChoosing(true); setPage("yours");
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
      const done = (bring: BringMarker) => record({ bring, ...(lateFile ? { done: { setupFile: bring.at } } : {}) } as any, kind === "services" ? "service" : "product");
      return <Suspense fallback={loadingPage("Bring your shop with you", "Opening your shop…")}><BringShopStage books={books} onDone={done} kept={doc.bring ? null : lateFile} sells={currentSells(doc)} settings={settings} kind={kind} onBookCreated={onBookCreated} onChanged={onStockChanged} /></Suspense>;
    }
    if (page === "service") {
      const added = async () => { await readCalendar(); await reread(); setJust("service"); closePage(); };
      if (kind === "both" && !bookable(facts.bookings).length) return <QuickFirstService onCalendar={() => leaveTo("bookings")} onSaved={added} onBringAll={() => openPage("bring")} />;
      return <ServicesStage onBringAll={() => openPage("bring")} bookings={facts.bookings} onOpen={(tab) => leaveTo(tab)} onDone={async (bring) => { await readCalendar(); if (kind === "both") await added(); else await record({ bring }, "service"); }} />;
    }
    if (page === "payments" && platform) return <PaymentsStage provider={platform} onDone={(payments: PaymentsMarker) => record({ payments }, "pay")} />;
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
    kind === "services"
      ? { label: "Try a practice booking", onClick: () => setPractice(true) }
      : { label: "Try a practice order", onClick: () => { leaveTo("payments"); window.location.hash = "#settings/payments/status"; jumpWhenShown("pay-test"); } },
    { label: "Tell people you're opening", onClick: () => leaveTo("channels") },
  ];

  return (
    <OpenerShopContext.Provider value={openerShop}>
      {showLateFile && <KeptFileCard books={books!} kept={lateFile!} onDone={() => record({ done: { setupFile: new Date().toISOString() } }, null, () => {})} />}
      {!board ? <>
        {firstOrder && <FirstOrderCard order={firstOrder} onDone={() => record({ done: { firstOrder: new Date().toISOString() } }, null, () => {})} onOpen={onOpen} />}
        {minuteSlot && createPortal(<>{moving && moveRow()}{growing && growRow()}</>, minuteSlot)}
      </> : onPage ? <SetupPage key={page} onClose={closePage}>{stage()}</SetupPage>
        : reading ? <SectionCard collapsible={false}><LoadingState label="Opening Home…" /></SectionCard>
        : <SetupHome tiles={tiles} needs={needs} name={shopName} just={just} look={look} websites={startersForKind(kind, starters)}
            design={settings?.design} address={shopAddress} live={opened} services={servicesOnly(doc)} barRef={bar} extra={extra}
            note={failed ? <>Some of your shop couldn't be read. <button type="button" className="rp-link-btn" onClick={onRetrySettings}>Try again</button></> : null}
            onTile={openTile} onChangeWebsite={() => openPage("look")} onEditWebsite={() => (look && settings?.design?.themeBase?.id ? openPage("yours") : toStudio())}
            onOpenShop={() => setAskOpen(true)} />}
      {board && page === "yours" && settings && (
        <Suspense fallback={null}>
          <MakeItYours settings={settings} first={choosing} onLeave={closePage} onStudio={toStudio}
            onSaved={async (style) => { await record(doc.welcome && style ? { welcome: { ...doc.welcome, style } as any } : {}, "website"); }} />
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
  );
}
