import { pauseWizard, resumeWizard, setRunLeft, setSetupShowing, useWizardPaused } from "./firstStep";
import { firstWeekSteps, growSteps, neededLeft, shopIsOpen, showFirstWeek, showGrow, type FirstWeekFacts } from "../firstWeek";
import { lazy, Suspense, useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ShopPreviewTile } from "./ShopPreviewTile";
import { adminApi } from "../api";
import type { FirstWeekDoc, WelcomeDone } from "../firstWeek";
import type { ReadinessItem } from "../launchReadiness";
import { LoadingState, SecondaryButton, SectionCard } from "../riso/components";
import { platformCardsProvider, providerName, shopProfile } from "../../../lib/shopProfile";
import { auth } from "../../../lib/firebase";
import { SetupGuideCard } from "./SetupGuideCard";
import { PressDetailsStage } from "./PressDetailsStage";
import { policiesToFill } from "../pressDetails";
import { currentSells } from "../sells";
import { sellsGroups, shopGroups } from "../../../shared/productTypes";
import { QuickFirstService } from "./QuickFirstService";
import { BringShopStage } from "./BringShopStage";
import type { BringMarker } from "../bringShop";
import { usePlatformStarters } from "../platformStarters";
import { ShippingStage } from "./ShippingStage";
import type { ShippingMarker } from "../shippingStage";
import type { FinalCheckMarker } from "../finalCheckStage";
import type { PaymentsMarker } from "../paymentsStage";
import { PaymentsStage } from "./PaymentsStage";
import { nextRunStep, runSteps, type RunStep } from "../startRun";
import { wizardStepStates } from "../openList";
import { FinalCheckStage } from "./FinalCheckStage";
import { publicAddress } from "./publicAddress";
import { SHOP_OPENED_EVENT, takeShopOpened } from "./firstStep";
import { FirstOrderCard } from "./FirstOrderCard";
import { firstOrderToCelebrate } from "./firstOrder";
import { MoveProgressCard } from "./MoveProgressCard";
import { chosenDesign, chosenLook, keptFile, type SetupHandover } from "../setupHandover";
import { SignupDesignStage } from "./SignupDesignStage";
import { KeptFileCard } from "./KeptFileCard";
import { ServicesStage } from "./ServicesStage";
import { LATER_LABEL } from "./WizardActions";
import { bookable, LEAD_SIDE_CHANGED_EVENT, leadSideOf, servicesOnly, shopKindOf, type BookingsFacts } from "../servicesSetup";
import { OfferStage } from "./OfferStage";
import { SELLS_CHANGED_EVENT } from "../shopWords";
import { GROUPS_CHANGED_EVENT } from "../productGroups";
import { returnNotice } from "../platformPayments";
import { OnboardingWizard } from "./OnboardingWizard";
import { WizardCelebration } from "./WizardCelebration";
import { StageFrame } from "./StageFrame";
import { OpenerShopContext, type OpenerShop } from "./openerShop";

// The welcome pulls in Studio's theme library and switcher, so it loads only for a shop that will show it.
const LookStage = lazy(() => import("./LookStage").then(m => ({ default: m.LookStage })));

/**
 * The top of a new shop's Overview: Get started's press details (plan 17.2) and Choose your look the first time (plan 6.3),
 * then Set up your shop (plan 6.9).
 * Both read the admin-only `firstWeek/start` the platform's setup writes; a shop without it shows neither.
 * `settings` is settings/website as the Overview read it: undefined while loading, null when it couldn't be read.
 */
export function SetupStart({ books, orders, readiness, settings, bookings, onOpen, onSetWall, onRetrySettings, onSettingsChanged, onBookCreated, growSlot }: {
  /** Where Grow your shop is drawn once the shop is open (under Home's figures); null while Home hasn't drawn it, absent to draw it here. */
  growSlot?: HTMLElement | null;
  /** A services shop's services and hours (undefined while loading and for every other shop; null when unreadable). */
  bookings?: BookingsFacts | null;
  books: any[] | null;
  orders: any[] | null;
  readiness: ReadinessItem[] | null;
  settings: any;
  onOpen?: (tab: string) => void;
  /** Reads the shop again after a step saved. The next step waits for it, so it never shows what the shop said before. */
  onSettingsChanged?: () => void | Promise<void>;
  onSetWall?: (on: boolean) => Promise<boolean>;
  onRetrySettings?: () => void;
  onStartTour?: () => void;
  onBookCreated?: (book: any) => void;
}) {
  const [doc, setDoc] = useState<FirstWeekDoc | null>(null);
  // Which whole-website starters the control room offers (control-room/starterSites.js).
  const starters = usePlatformStarters();
  // What the press set up before its shop existed (code plan 18.9); null for a shop made without setup.
  const [handover, setHandover] = useState<SetupHandover | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  // Set once Open your shop took the wall down here, so the step ticks before the Overview reads the settings again.
  const [opened, setOpened] = useState(false);
  const [pickLook, setPickLook] = useState(false);
  // "Your shop is open", shown inside the wizard sheet until the press closes it into Home.
  const [celebrate, setCelebrate] = useState(false);
  // Set when the press chooses Finish later on the final check (plan 17.13): the setup guide shows until the next visit.
  const [finalLater, setFinalLater] = useState(false);
  // User-selected step inside the wizard rail (null follows nextRunStep automatically).
  const [selectedStep, setSelectedStep] = useState<RunStep | null>(null);
  // A Products and services shop has been past its first service in this visit.
  const [serviceSeen, setServiceSeen] = useState(false);
  const paused = useWizardPaused();
  const load = useCallback(() => {
    let live = true;
    setState("loading");
    // The hand-over only adds to the steps: when it can't be read, they work as they do for any shop.
    Promise.resolve().then(() => Promise.all([adminApi.getFirstWeek(), Promise.resolve().then(() => adminApi.getSetupHandover()).catch(() => null)]))
      .then(([d, h]) => { if (live) { setDoc(d); setHandover(h); setState("ready"); } })
      .catch(() => { if (live) setState("error"); });
    return () => { live = false; };
  }, []);
  useEffect(load, [load]);

  const platform = platformCardsProvider();
  // Returning from Stripe/Square onboarding reloads the page; auto-resume on the payments step.
  useEffect(() => {
    if (typeof window !== "undefined" && platform && returnNotice(window.location.search)) {
      resumeWizard();
      setSelectedStep("payments");
    }
  }, [platform]);
  const facts = useMemo(() => ({
    books, orders, readiness, platform, bookings,
    settings: opened && settings ? { ...settings, design: { ...settings.design, showUnderConstruction: false } } : settings,
  }), [books, orders, readiness, settings, opened, platform, bookings]);

  // Change 3: tell Home whether a setup step is on screen, so the tour offer and Connect Google wait their turn.
  const guideSteps = useMemo(() => (doc ? firstWeekSteps(doc, facts as FirstWeekFacts) : []), [doc, facts]);
  const guideShowing = !!doc && (shopIsOpen(facts.settings)
    ? showGrow(doc, growSteps(doc, facts as FirstWeekFacts), facts as FirstWeekFacts)
    : showFirstWeek(doc, guideSteps));
  // Any Open button (the top bar, the shop menu, Settings) opens the shop the same way: Home celebrates it.
  useEffect(() => {
    const on = () => { if (takeShopOpened()) { setOpened(true); setCelebrate(true); } };
    on();
    window.addEventListener(SHOP_OPENED_EVENT, on);
    return () => window.removeEventListener(SHOP_OPENED_EVENT, on);
  }, []);
  // A shop that is already open (opened from Settings, or a test shop) has nothing left "to open": it gets the setup
  // guide, not the list. Opening it here in this visit keeps the list until the final check is recorded.
  const alreadyOpen = settings?.design?.showUnderConstruction === false && !opened;
  const runStep = doc && !alreadyOpen ? nextRunStep(doc, settings, platform) : null;
  const steps = useMemo(() => (doc ? runSteps(platform, servicesOnly(doc)) : []), [doc, platform]);
  const wizardStates = useMemo(() => wizardStepStates(steps, doc ?? null, settings), [steps, doc, settings]);
  // The first real order's own card (move 5), until the press puts it away.
  const firstOrder = doc && !runStep ? firstOrderToCelebrate(orders, doc.done?.firstOrder) : null;
  const showing = state === "loading" ? null : state === "error" || (!!doc && (!!runStep || guideShowing || celebrate || !!firstOrder));
  useEffect(() => { setSetupShowing(showing); }, [showing]);
  const inRun = !!runStep && !(runStep === "final" && finalLater);
  // The top bar's "Open · N to go" is the setup guide's own count of needed tasks left, so the two never disagree. Null once
  // the shop is open, and at nothing left outside the run (the top bar then opens the shop itself).
  const needed = doc && !alreadyOpen && !shopIsOpen(facts.settings) ? neededLeft(guideSteps) : null;
  const left = needed !== null && (needed > 0 || inRun) ? needed : null;
  useEffect(() => { if (state !== "loading") setRunLeft(left); }, [left, state]);
  useEffect(() => () => setSetupShowing(false), []);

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

  // The file kept in setup, for a press that got past the bring step before it reached the shop (code plan 18.9).
  const lateFile = keptFile(handover);
  const showLateFile = !!lateFile && !!doc.bring && !doc.done?.setupFile && !!books;
  const lateFileDone = async () => {
    const at = new Date().toISOString();
    await adminApi.updateFirstWeek({ done: { setupFile: at } });
    setDoc({ ...doc, done: { ...doc.done, setupFile: at } });
  };
  // Get started's steps in order (startRun.ts): the look, your products, Get paid, contact and shipping, open your shop.
  const step: RunStep | null = inRun ? (selectedStep && steps.includes(selectedStep) ? selectedStep : runStep) : null;
  const stepIndex = step ? steps.indexOf(step) : -1;
  // The step is already recorded: a reread that fails only means the next step shows a moment-old copy.
  const reread = () => Promise.resolve().then(() => onSettingsChanged?.()).catch(() => {});
  const advanceAfter = (completedStep: RunStep) => {
    // If they were editing an earlier step, step forward along the rail; otherwise let nextRunStep pick the next undone step.
    if (selectedStep && completedStep === selectedStep) {
      const idx = steps.indexOf(completedStep);
      const next = idx >= 0 && idx + 1 < steps.length ? steps[idx + 1] : null;
      setSelectedStep(next && next !== runStep ? next : null);
    } else {
      setSelectedStep(null);
    }
  };
  const shopName = settings?.info?.name || shopProfile.name;
  const stage = () => {
    if (step === "offer") {
      // Step 1 (shop types plan): what the shop sells or what people book. The menu and words follow at once.
      const offerDone = async (change: Parameters<typeof adminApi.updateFirstWeek>[0]) => {
        await adminApi.updateFirstWeek(change);
        setDoc({ ...doc, ...change } as FirstWeekDoc);
        if (change.sells) window.dispatchEvent(new CustomEvent(SELLS_CHANGED_EVENT, { detail: change.sells }));
        if (change.productGroups) window.dispatchEvent(new CustomEvent(GROUPS_CHANGED_EVENT, { detail: change.productGroups }));
        if (change.leadSide) window.dispatchEvent(new CustomEvent(LEAD_SIDE_CHANGED_EVENT, { detail: change.leadSide }));
        advanceAfter("offer");
      };
      return <OfferStage doc={doc} onDone={offerDone} />;
    }
    if (step === "details") {
      const detailsDone = async (at: string) => {
        await adminApi.updateFirstWeek({ details: { at } });
        await reread();
        setDoc({ ...doc, details: { at } });
        advanceAfter("details");
      };
      // The brand name and country sign-up asked are not asked again (sign-up plan, move 2).
      const known = { name: shopProfile.name, country: doc.country, email: auth?.currentUser?.email };
      // The store policies opening needs come filled in with these details (move 4: check, don't write).
      const fill = { keys: policiesToFill(servicesOnly(doc)), sells: currentSells(doc), cards: providerName() };
      return <PressDetailsStage settings={settings} known={known} fill={fill} onDone={detailsDone} onRetrySettings={onRetrySettings} />;
    }
    if (step === "bring") {
      // Step 2 (plan 17.3): quick-publish first product, bring from file, or skip.
      const bringDone = async (bring: BringMarker) => {
        const offered = lateFile ? { done: { setupFile: bring.at } } : {};
        await adminApi.updateFirstWeek({ bring, ...offered });
        await reread();
        setDoc({ ...doc, bring, ...(lateFile ? { done: { ...doc.done, setupFile: bring.at } } : {}) });
        advanceAfter("bring");
      };
      // Both halves, one question at a time: what people can book first, then what they can buy.
      if (shopKindOf(doc) === "both" && !serviceSeen && !bookable(bookings).length) {
        return <QuickFirstService onCalendar={() => onOpen?.("bookings")} onSaved={() => setServiceSeen(true)} later={{ label: LATER_LABEL, onClick: () => setServiceSeen(true) }} />;
      }
      return <BringShopStage books={books} onDone={bringDone} kept={keptFile(handover)} sells={currentSells(doc)} onBookCreated={onBookCreated} />;
    }
    if (step === "services") {
      // A services shop's step 2: what clients can book. Recorded where the products step is, so it never shows twice.
      const servicesDone = async (bring: BringMarker) => {
        await adminApi.updateFirstWeek({ bring });
        await reread();
        setDoc({ ...doc, bring });
        advanceAfter("services");
      };
      return <ServicesStage bookings={bookings} onDone={servicesDone} onOpen={onOpen} />;
    }
    if (step === "look") {
      // `firstRun` tells this run from an older shop's welcome (startRun.ts): the look now comes first.
      const done = async (picked: WelcomeDone) => {
        const welcome = { ...picked, firstRun: true };
        await adminApi.updateFirstWeek({ welcome });
        await reread();
        setDoc({ ...doc, welcome });
        advanceAfter("look");
      };
      // Designed before the store was made: that design goes on, unless the press chose the gallery instead.
      const designed = chosenDesign(handover);
      if (designed && !pickLook) {
        if (settings === undefined) return <StageFrame title="Putting on your design"><LoadingState label="Opening your shop…" /></StageFrame>;
        return <SignupDesignStage design={designed} settings={settings} onDone={done} onPickLook={() => setPickLook(true)} />;
      }
      return (
        <Suspense fallback={<StageFrame title="Choose your website"><LoadingState label="Opening the websites…" /></StageFrame>}>
          <LookStage publishes={doc.publishes} settings={settings} onDone={done} onRetrySettings={onRetrySettings} chosen={chosenLook(handover)} starters={starters}
            current={doc.welcome ?? null} kind={shopKindOf(doc as any)} lead={leadSideOf(doc as any)} />
        </Suspense>
      );
    }
    // The steps after this read the shop's settings, so they wait for them rather than show an empty address or a wrong open state.
    if (step && settings === undefined) return <StageFrame title="One moment"><LoadingState label="Opening your shop…" /></StageFrame>;
    if (step === "payments" && platform) {
      // Plan 17.10: Get paid, through the press's own card account the platform connects.
      const paymentsDone = async (payments: PaymentsMarker) => {
        await adminApi.updateFirstWeek({ payments });
        await reread();
        setDoc({ ...doc, payments });
        advanceAfter("payments");
      };
      return <PaymentsStage provider={platform} onDone={paymentsDone} onOpen={(tab) => { pauseWizard(); onOpen?.(tab); }} />;
    }
    if (step === "shipping") {
      // Plan 17.11: shipping. A shop that already has shipping and a full address passes it by itself.
      const shippingDone = async (shipping: ShippingMarker) => {
        await adminApi.updateFirstWeek({ shipping });
        await reread();
        setDoc({ ...doc, shipping });
        advanceAfter("shipping");
      };
      return <ShippingStage settings={settings} onDone={shippingDone} onOpen={onOpen} onEditAddress={() => setSelectedStep("details")} />;
    }
    // Plan 17.13: the final check and open. "Finish later" pauses the wizard and shows the setup guide.
    if (step === "final" && !finalLater) {
      const finalDone = async (finalCheck: FinalCheckMarker) => {
        await adminApi.updateFirstWeek({ finalCheck });
        setDoc({ ...doc, finalCheck });
        setSelectedStep(null);
      };
      const openNow = async () => {
        if (!onSetWall) return false;
        const ok = await onSetWall(false);
        if (ok) { setOpened(true); setCelebrate(true); }
        return ok;
      };
      return (
        <FinalCheckStage
          readiness={readiness}
          address={publicAddress(settings)}
          services={servicesOnly(doc)}
          mixed={shopKindOf(doc) === "both"}
          platform={platform}
          onJumpStep={(target) => setSelectedStep(target)}
          // Agreeing to the terms is a dialog over the opener (it sits above it), so the opener stays where it is.
          onOpen={(tab) => { if (tab !== "agree-terms") pauseWizard(); onOpen?.(tab); }}
          onOpenShop={openNow}
          onDone={finalDone}
          onFinishLater={() => setFinalLater(true)}
        />
      );
    }

    const setWall = onSetWall && (async (on: boolean) => {
      const ok = await onSetWall(on);
      if (ok && !on) { setOpened(true); setCelebrate(true); }
      return ok;
    });
    const firstOrderDone = async () => {
      const at = new Date().toISOString();
      await adminApi.updateFirstWeek({ done: { firstOrder: at } });
      setDoc({ ...doc, done: { ...doc.done, firstOrder: at } });
    };
    const guide = <SetupGuideCard doc={doc} setDoc={setDoc} facts={facts} onOpen={onOpen} onSetWall={setWall} />;
    const open = shopIsOpen(facts.settings);
    return (
      <>
        {firstOrder && <FirstOrderCard order={firstOrder} onDone={firstOrderDone} onOpen={onOpen} />}
        {!open ? besideShop(guide) : growSlot === undefined ? guide : growSlot && createPortal(guide, growSlot)}
        <MoveProgressCard doc={doc} setDoc={setDoc} onOpen={onOpen} />
      </>
    );
  };
  // Until the shop opens, the guide sits beside the shop it is building (Home redesign, 22 December 2026).
  const besideShop = (guide: ReactNode) => (guideShowing
    ? <div className="rp-home-grid">{guide}<ShopPreviewTile name={shopName} address={publicAddress(settings)} look={doc.welcome} onOpen={onOpen} /></div>
    : guide);

  const shopAddress = publicAddress(settings);
  // What every page's live preview draws (openerShop.ts).
  const openerShop: OpenerShop = {
    name: shopName, address: shopAddress.replace(/^https?:\/\//, "").replace(/\/$/, ""),
    look: doc.welcome?.theme ? { theme: doc.welcome.theme, style: (doc.welcome as WelcomeDone & { style?: string }).style } : null,
    sells: currentSells(doc) || null, groups: doc.productGroups?.length ? shopGroups(doc.productGroups) : sellsGroups(currentSells(doc)), kind: shopKindOf(doc), lead: leadSideOf(doc as any), settings, books: books ?? [], starters,
  };

  return (
    <OpenerShopContext.Provider value={openerShop}>
      {showLateFile && <KeptFileCard books={books!} kept={lateFile!} onDone={lateFileDone} />}
      {celebrate ? (
        <OnboardingWizard
          shopName={shopName}
          steps={wizardStates}
          activeStep={null}
          celebrating={true}
          onSelectStep={() => {}}
          onPause={() => setCelebrate(false)}
        >
          <WizardCelebration
            address={shopAddress}
            mixed={shopKindOf(doc) === "both"}
            onOpen={onOpen}
            shopName={shopName}
            services={servicesOnly(doc)}
            onDone={() => setCelebrate(false)}
          />
        </OnboardingWizard>
      ) : inRun ? (
        paused ? (
          besideShop(<SetupGuideCard doc={doc} setDoc={setDoc} facts={facts} onOpen={onOpen} onResume={resumeWizard}
            onSetWall={onSetWall && (async (on: boolean) => { const ok = await onSetWall(on); if (ok && !on) { setOpened(true); setCelebrate(true); } return ok; })} />)
        ) : (
          <OnboardingWizard
            shopName={shopName}
            steps={wizardStates}
            activeStep={step}
            onSelectStep={(s) => setSelectedStep(s)}
            onBack={stepIndex > 0 ? () => setSelectedStep(steps[stepIndex - 1]) : undefined}
            onPause={pauseWizard}
          >
            {stage()}
          </OnboardingWizard>
        )
      ) : (
        stage()
      )}
    </OpenerShopContext.Provider>
  );
}
