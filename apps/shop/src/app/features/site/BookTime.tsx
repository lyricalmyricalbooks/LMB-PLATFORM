import { HeldRefresh } from "./HeldRefresh";
// Book a time page (/book, Bookings beta): choose a service, a day and a time, then your details; free services are booked
// at once, paid ones go to the shop's card page and come back here. The emailed link (/book?booking=<id>&key=<key>) opens
// the booking itself, with Add to calendar, Change time and Cancel. Every word is Text & labels › Book a time page; the
// look is the order slip's (trackingStyle.ts) plus bookTimeStyle.ts. The server decides every time and every price
// (functions/bookings.js); this page only shows what it answers.
import { createContext, useContext, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { ArrowLeft, CalendarPlus, ChevronLeft, ChevronRight, Clock, Loader2, MapPin, Star, Users } from "lucide-react";
import { useSEO } from "../../lib/seo";
import { StoreChrome, useInStoreChrome } from "./StoreChrome";
import { bookingsMenu, bookingsTiles } from "./bookingsMenu";
import { bookEmbedded, bookingFrom, closeEmbed, goToPayment } from "./bookEmbed";
import { StorefrontThemeStyle } from "./StorefrontThemeStyle";
import { useSiteData } from "./useSiteData";
import { getCopy } from "./storeCopy";
import { TRACKING_CSS } from "./trackingStyle";
import { regionProps } from "./storefrontRegions";
import { askBooking } from "./bookTimeAsk";
import { GlobalSections, TemplateSections } from "../../components/sectionRender";
import { BOOK_TIME_CSS } from "./bookTimeStyle";
import { servicesFor } from "./serviceSections";
import { addDays, bookingIcs, bookingReserveJsonLd, googleCalendarLink, inArea, serviceAtLocation, zonesDiffer } from "../../../shared/bookingTimes";
import { DEMO_CONTACT, isBookingPreview, isShopDemo } from "./bookTimePreview";
import { latestPreview, subscribePreview } from "./previewTab";
import { hitBookingChannelOnce } from "./LinksHub";
import { shopTimeZone } from "../../../shared/shopTimeZone";
import { type BookingPerson,
  withCode, withTax, packFromSearch, packSaving, longDayText, type BookingCode, type BookingGift, type BookingPackUse, type BookingPackView,
  dayParts, firstOpenDay, groupTimes, lengthText, manageFromSearch, earlierFromSearch, type EarlierOfferView, wantedFromSearch, moneyText, monthLabel, pageDays, pageStep, paysUpFront, takesDeposit, timeText, upFrontMinor, bookingRange, movePreview, cancellationDeadline, answerByText, courseDateLines, tipMinorOf, tipOk, type TipPick,
  type BookingInfo, type BookingServiceView, type BookingView, browserZone, slotText,
  peopleFor, sharedLocation, withPicked, pricedPicks, asPerson, withLengthPick, cardPrice, shownLength, pageSearch, groupServices, lengthLabel, type BookingLengthView, canJoinVisit, visitChoices, withVisit, type VisitPick, showNoteBox, ratesDiffer, type BookingExtraView, RUN_WEEK_CHOICES, runVisitChoices, fitRun, type BookingRun, type RunVisit,
} from "./bookTimeRules";

type Copy = (key: string, vars?: Record<string, string | number>) => string;
const ask = askBooking;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** The page's language ("fr-CA", "en"), so the booking's emails and texts are in it (plan 4, 3.5). */
const bookingLocale = (): { locale?: string } => {
  try {
    const lang = document.documentElement.lang || "";
    return /^[a-z]{2}(-[A-Za-z]{2})?$/.test(lang) ? { locale: lang } : {};
  } catch { return {}; }
};

/** The month names in the page's language, January first (the birthday picker, plan 4, 5.4). */
const monthNames = (): string[] => {
  const fmt = new Intl.DateTimeFormat(bookingLocale().locale || undefined, { month: "long", timeZone: "UTC" });
  return Array.from({ length: 12 }, (_, i) => fmt.format(Date.UTC(2024, i, 1)));
};
/** Days to offer for a birthday month ("02" has 29: no year is asked); 31 before a month is picked. */
const daysInMonth = (month: string): number => [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][Number(month) - 1] || 31;

/** True while the page is framed on another website by the Book button (bookEmbed.ts). */
const Embedded = createContext(false);
/** True when Studio's Book a time page › Service list is the menu (the default; bookingsMenu.ts). */
const MenuLayout = createContext(true);
/** True when the menu shows each service as a photo card, side by side (Service list › Photo cards; bookingsMenu.ts). */
const TilesLayout = createContext(false);

export default function BookTime() {
  const location = useLocation();
  const embedded = useMemo(() => bookEmbedded(location.search), [location.search]);
  // Keep a ready link's `from` for the visit (plan 4, 2.7): the page's own links drop it.
  useEffect(() => { bookingFrom(location.search, embedded); }, [location.search, embedded]);
  // Framed on another site: no shop header or footer, and Escape asks that site to close the frame.
  useEffect(() => {
    if (!embedded) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") closeEmbed(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [embedded]);
  if (embedded) return <Embedded.Provider value><BookTimeContent /></Embedded.Provider>;
  return <StoreChrome surface="bookingsPage"><BookTimeContent /></StoreChrome>;
}

function BookTimeContent() {
  const embedded = useContext(Embedded);
  const { settings, books } = useSiteData();
  const design = settings?.design;
  const c: Copy = (key, vars) => getCopy(design, key, vars);
  const location = useLocation();
  const manage = useMemo(() => manageFromSearch(location.search), [location.search]);
  // An earlier time held for a booking: the link in its email.
  const earlier = useMemo(() => earlierFromSearch(location.search), [location.search]);
  // A pack's own page: the link in its email, and where the card page sends the customer back after buying one.
  const packCode = useMemo(() => packFromSearch(location.search), [location.search]);
  useSEO({ title: c("bookTimeTitle"), description: c("bookTimeSubtitle"), noindex: !!manage || !!packCode || !!earlier });
  const menu = bookingsMenu(design);
  // With the menu and the shop's own header above, the page's "Back to store" bar is a second header: the logo goes home.
  const inChrome = useInStoreChrome();
  const ownBar = embedded || !menu || !inChrome;

  return (
    <div data-fm-store data-studio-target="copy:Bookings page|style:bookingsPage|style:colors" data-studio-label="Book a time page" className="fm-track min-h-screen fm-page text-white font-sans relative pb-24">
      <StorefrontThemeStyle design={design} />
      <style>{TRACKING_CSS}</style>
      <style>{BOOK_TIME_CSS}</style>
      <div {...regionProps("bookingsGlow")} aria-hidden="true" className="fm-track-strip" />
      {ownBar && <nav {...regionProps("bookingsHeader")} className="relative z-10 border-b-2 fm-track-rule">
        <div className="max-w-5xl mx-auto px-5 sm:px-8 py-5 flex items-center justify-between gap-4">
          {embedded
            ? <button type="button" onClick={closeEmbed} className="fm-track-link fm-track-mono"><ArrowLeft size={14} aria-hidden="true" /> {c("bookTimeEmbedClose")}</button>
            : <Link to="/" className="fm-track-link fm-track-mono"><ArrowLeft size={14} aria-hidden="true" /> {c("bookTimeBack")}</Link>}
          <span className="fm-track-mono">{c("bookTimeEyebrow")}</span>
        </div>
      </nav>}
      <main className={`max-w-3xl mx-auto px-5 sm:px-8 relative z-10 ${ownBar ? "pt-12 sm:pt-16" : "pt-6 sm:pt-12"}`}>
        {isShopDemo() && <aside className="fm-track-notice mb-5" role="note">
          {c("bookTimeDemoNotice")}
        </aside>}
        {earlier ? <EarlierOffer id={earlier.id} ekey={earlier.ekey} c={c} /> : manage ? <ManageBooking key={JSON.stringify([manage.id, manage.key])} id={manage.id} manageKey={manage.key} confirmAsked={new URLSearchParams(location.search).get("confirm") === "1"} c={c} /> : packCode ? <PackPage key={packCode} code={packCode} c={c} /> : <MenuLayout.Provider value={menu}><TilesLayout.Provider value={menu && bookingsTiles(design)}><NewBooking c={c} /></TilesLayout.Provider></MenuLayout.Provider>}
      </main>
      <TemplateSections design={design} templateId="bookingsPage" books={books} />
      <GlobalSections design={design} books={books} />
    </div>
  );
}

// ── Making a booking ───────────────────────────────────────────────────────────────────────────────────────────────

/** "about": a service's own details page, between the menu and its times (Booking menu plan, part 3; menu only). */
type Step = "service" | "about" | "time" | "details";

function NewBooking({ c }: { c: Copy }) {
  const embedded = useContext(Embedded);
  const menu = useContext(MenuLayout);
  const tiles = useContext(TilesLayout);
  const navigate = useNavigate();
  // The waiting list's email links here with the service and day already chosen.
  const { search } = useLocation();
  const wanted = useMemo(() => wantedFromSearch(search), [search]);
  useEffect(() => {
    hitBookingChannelOnce(bookingFrom(search, embedded), "book");
  }, [search, embedded]);
  const [info, setInfo] = useState<BookingInfo | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [listed, setListed] = useState<BookingServiceView | null>(null);
  // Add-ons and options ticked for a one-to-one service: they lengthen the visit and add to its price.
  const [picked, setPicked] = useState<string[]>([]);
  const [step, setStep] = useState<Step>("service");
  const [start, setStart] = useState("");
  // Who takes it when the shop lists people: one of them, or "" for anyone free. Someone may have their own price
  // and length for it, and the ticked extras go on top.
  const [staffId, setStaffId] = useState("");
  // Several services in one visit (plan 4, 2.1): the services added after the first, each with who takes it.
  const [also, setAlso] = useState<VisitPick[]>([]);
  // Service options (plan 4, 2.2): the length chosen of a service offered in several ("" = its first).
  const [lengthId, setLengthId] = useState("");
  // Group / party size (plan 5, phase 4): 1..maxGroup on services with allowGroup.
  const [guests, setGuests] = useState(1);
  // Step 1 mode: browse by service or pick a team member first.
  const [pickMode, setPickMode] = useState<"service" | "staff">("service");
  const [pickedPerson, setPickedPerson] = useState<string | null>(null);
  // Multiple locations (plan 5, phase 6): selected locationId when 2+ active locations exist.
  const [locationId, setLocationId] = useState(() => new URLSearchParams(search).get("location") || "");
  const alsoKey = also.map((a) => `${a.serviceId}:${a.staffId}`).join(",");
  const service = useMemo(() => {
    if (!listed) return null;
    const person = peopleFor(info, listed.id).find((p) => p.id === staffId);
    const first = withPicked(asPerson(withLengthPick(listed, lengthId), person), picked);
    const more = also.flatMap((a) => {
      const sv = info?.services?.find((x) => x.id === a.serviceId);
      return sv ? [asPerson(sv, peopleFor(info, sv.id).find((p) => p.id === a.staffId))] : [];
    });
    return withVisit(first, more);
  }, [listed, info, staffId, picked.join(","), alsoKey, lengthId]);
  const [form, setForm] = useState({ name: "", email: "", phone: "", ...(isShopDemo() ? DEMO_CONTACT : {}), note: "", textOk: false, promoOk: false, month: "", day: "" });
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [problems, setProblems] = useState<{ name?: string; email?: string; address?: string; answers?: Record<string, string> }>({});
  // A visit at the client's place (plan 4, 2.8): where to go.
  const [place, setPlace] = useState({ street: "", city: "", postcode: "" });
  // An online visit from another time zone (plan 4, 2.9): times on the client's own clock unless they switch back.
  const [ownClock, setOwnClock] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // A discount code the server accepted for the chosen service (cleared when the service changes).
  const [applied, setApplied] = useState<BookingCode | null>(null);
  // A gift card the server accepted for what is paid now (cleared when the service or the code changes, which changes that).
  const [gift, setGift] = useState<BookingGift | null>(null);
  // A pack of visits the server accepted for the chosen service: it pays for the visit, so no code or gift card with it.
  const [pack, setPack] = useState<BookingPackUse | null>(null);
  // A standing appointment (a service the shop lets clients repeat): how often and how many visits, and whether every
  // date of it is free at the picked time (null while it is being checked).
  const [run, setRun] = useState<BookingRun | null>(null);
  const [runFree, setRunFree] = useState<boolean | null>(null);
  // Active membership perk for signed-in client (plan 5, phase 5).
  const [memberBenefit, setMemberBenefit] = useState<{ planName: string; includedLeft: number; discountPercent: number } | null>(null);
  const [redeemIncluded, setRedeemIncluded] = useState(true);
  const [memberToken, setMemberToken] = useState("");
  // "Book a visit" on a pack's own page links here with the pack, so it is applied once the service is chosen.
  const usePack = useMemo(() => packFromSearch(search, "usepack"), [search]);
  const headingRef = useRef<HTMLHeadingElement>(null);
  // Opened from the team section (`?with=`): that person stays picked for any service they do.
  useEffect(() => {
    setApplied(null);
    setRun(null);
    setPicked([]);
    setAlso([]);
    setLengthId("");
    setGuests(1);
    const keepPerson = pickedPerson || wanted.person;
    setStaffId(service && keepPerson && peopleFor(info, service.id).some((p) => p.id === keepPerson) ? keepPerson : "");
  }, [service?.id]);
  useEffect(() => {
    setPack(null);
    if (!service || !usePack) return;
    let gone = false;
    ask("bookingPack", { serviceId: service.id, pack: usePack }).then((a) => { if (!gone) setPack({ ...(a as Omit<BookingPackUse, "code">), code: usePack }); }).catch(() => {});
    return () => { gone = true; };
  }, [service?.id, usePack]);
  useEffect(() => {
    setMemberBenefit(null);
    if (!service || isBookingPreview()) return;
    let gone = false;
    import("../../../lib/firebase")
      .then(async ({ auth }) => {
        const user = auth.currentUser;
        if (!user) return;
        const tok = await user.getIdToken();
        if (gone) return;
        setMemberToken(tok);
        const res = await ask("bookingMemberBenefit", { serviceId: service.id }, tok);
        if (!gone && res.member) setMemberBenefit(res.member);
      })
      .catch(() => {});
    return () => { gone = true; };
  }, [service?.id]);
  useEffect(() => setGift(null), [service?.id, applied?.code, picked.join(","), staffId]);
  // A code or gift card is priced for the email typed when it was applied (someone new pays the first-visit price):
  // a different email takes them off, so the amount shown is always what booking will charge.
  const quotedFor = useRef("");
  const who = form.email.trim().toLowerCase();
  useEffect(() => { if ((applied || gift) && who !== quotedFor.current) { setApplied(null); setGift(null); } }, [who]);
  useEffect(() => { setApplied(null); setStart(""); if (pricedPicks(listed, picked)) setPack(null); }, [picked.join(",")]);
  // Another person may cost something else: a code is tried again for their price.
  useEffect(() => setApplied(null), [staffId]);
  // Another service in the visit changes its length and price: pick the time again, try the code again.
  useEffect(() => { setApplied(null); setStart(""); if (also.length) { setRun(null); setPack(null); } }, [alsoKey]);
  // Another length: pick the time again and try the code again (the price changed).
  useEffect(() => { setApplied(null); setStart(""); }, [lengthId]);
  const alsoBody = { ...(also.length ? { also } : {}), ...(lengthId ? { length: lengthId } : {}) };
  // A course is signed up for as a whole: its first date is the start, with nothing to pick.
  const course = service?.courseStarts?.length ? service.courseStarts : null;
  useEffect(() => { if (course && step === "time") setStart(course[0]); }, [service?.id, step, course?.[0]]);

  const load = () => {
    setLoadFailed(false);
    setInfo(null);
    ask("bookingInfo").then((answer) => {
      const next = answer as BookingInfo;
      setInfo(next);
      // One service: straight to its times.
      const asked = next.on ? next.services?.find((sv) => sv.id === wanted.service) : undefined;
      const offered = wanted.person ? servicesFor(next, wanted.person) : next.services || [];
      const about = next.on && menu ? next.services?.find((sv) => sv.id === wanted.about) : undefined;
      if (asked) { setListed(asked); setStep("time"); }
      else if (about) { setListed(about); setStep("about"); }
      else if (next.on && offered.length === 1) { setListed(offered[0]); setStep("time"); }
    }).catch(() => setLoadFailed(true));
  };
  useEffect(load, []);
  // In a preview, services that change while the page is open (the setup guide shows the one being typed) are read again.
  const previewServices = useRef("");
  useEffect(() => {
    if (!isBookingPreview()) return;
    previewServices.current = JSON.stringify(latestPreview()?.starterServices ?? null);
    return subscribePreview((message) => {
      if (message.type !== "STUDIO_PREVIEW_STATE") return;
      const next = JSON.stringify(message.starterServices ?? null);
      if (next === previewServices.current) return;
      previewServices.current = next;
      setListed(null); setStep("service"); load();
    });
  }, []);
  // The details page has its own address, so Back in the browser goes from it to the menu and from the times to it.
  useEffect(() => {
    if (!info?.on || !menu) return;
    const about = wanted.about ? info.services?.find((sv) => sv.id === wanted.about) : undefined;
    if (about) { setListed(about); setStep("about"); }
    else if (step === "about") setStep("service");
  }, [wanted.about]);
  // Each step starts at the top of the page, with the heading read out.
  useEffect(() => {
    // A preview nobody is in (the setup guide's picture of the shop) never takes the focus ring.
    if (!isBookingPreview() || document.hasFocus()) headingRef.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, [step]);

  if (loadFailed) {
    return (
      <Intro c={c}>
        <div className="fm-track-notice" data-tone="danger" role="alert">
          <p>{c("bookTimeLoadError")}</p>
          <button type="button" className="fm-track-btn fm-track-btn-ghost" onClick={load}>{c("bookTimeRetry")}</button>
        </div>
      </Intro>
    );
  }
  if (!info) return <Intro c={c}><Loading c={c} /></Intro>;
  if (!info.on || !info.services?.length) return <Intro c={c}><div {...regionProps("bookingsNotice")} className="fm-track-notice" role="status"><p>{c("bookTimeClosed")}</p></div></Intro>;

  const zone = info.zone || shopTimeZone();
  const mine = browserZone();
  const switchable = !!service?.online && zonesDiffer(mine, zone, Date.now());
  // The clock the page shows times on: the shop's, or the client's own for an online visit.
  const view = switchable && ownClock ? mine : zone;
  const clock = switchable ? { view, mine, onSwitch: () => setOwnClock((v) => !v) } : undefined;
  const currency = info.currency || "CAD";
  const today = info.today || "";
  const lastDay = addDays(today, Math.max(0, (info.maxDaysAhead || 60) - 1));
  // With someone picked (`?with=`), only what they do.
  const offered = wanted.person ? servicesFor(info, wanted.person) : info.services;
  const steps: Step[] = offered.length > 1 ? ["service", "time", "details"] : ["time", "details"];
  const cutoff = cancellationDeadline(start, info.cancelHours, view);
  const end = start && service ? new Date(Date.parse(start) + service.minutes * 60_000).toISOString() : "";
  // The people who do this service (none when the shop lists nobody), and the one picked.
  const people = service ? peopleFor(info, service.id) : [];
  const chosen = people.find((p) => p.id === staffId);
  const questions = service?.questions || [];

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || !service || !start) return;
    // The shop's own questions for this service: a required one needs an answer.
    const unanswered = Object.fromEntries(questions.filter((q) => q.required && !(answers[q.id] || "").trim()).map((q) => [q.id, c("bookTimeNeedAnswer")]));
    const found = {
      ...(form.name.trim() ? {} : { name: c("bookTimeNeedName") }),
      ...(EMAIL.test(form.email.trim()) ? {} : { email: c("bookTimeNeedEmail") }),
      ...(!service.atClient ? {} : !(place.street.trim() && place.city.trim() && place.postcode.trim()) ? { address: c("bookTimeNeedAddress") }
        : !inArea(place.postcode, service.areas) ? { address: c("bookTimeOutsideArea") } : {}),
      ...(Object.keys(unanswered).length ? { answers: unanswered } : {}),
    };
    setProblems(found);
    const first = found.name ? "bt-name" : found.email ? "bt-email" : found.address ? (place.street.trim() ? (place.city.trim() ? "bt-postcode" : "bt-city") : "bt-street") : found.answers ? `bt-q-${Object.keys(unanswered)[0]}` : "";
    if (first) { document.getElementById(first)?.focus(); return; }
    setBusy(true);
    setError("");
    try {
      const from = bookingFrom(window.location.search, embedded);
      const held = service.id === wanted.service && wanted.offer ? { offer: wanted.offer, offerKey: wanted.offerKey } : {};
      const usePerk = !!memberBenefit && !pack && !also.length && !run && service.payment !== "free" && (memberBenefit.includedLeft > 0 || memberBenefit.discountPercent > 0);
      const answer = await ask("bookingStart", { serviceId: service.id, start, ...alsoBody, ...(picked.length ? { extras: picked } : {}), ...(staffId ? { staffId } : {}), ...(guests > 1 ? { guests } : {}), ...(locationId ? { locationId } : {}), ...(usePerk ? { useMemberPerk: true, redeemIncluded: redeemIncluded && memberBenefit.includedLeft > 0 } : {}), ...form, textOk: form.textOk && !!form.phone.trim(), promoOk: form.promoOk && !!form.phone.trim(), ...(info.birthday && form.month && form.day ? { birthday: `${form.month}-${form.day}` } : {}), answers, ...(service.atClient ? { address: place } : {}), ...(view !== zone ? { zone: view } : {}), ...bookingLocale(), ...held, ...(from ? { from } : {}), ...(run ? { run } : {}), ...(pack ? { pack: pack.code } : { ...(applied ? { code: applied.code } : {}), ...(gift ? { giftCard: gift.code } : {}) }) }, usePerk ? memberToken : "");
      if (answer.url) { goToPayment(answer.url, embedded); return; }
      navigate(`/book?booking=${encodeURIComponent(answer.id)}&key=${answer.key}`, { replace: true });
    } catch (err: any) {
      setBusy(false);
      // The person picked stopped doing this service meanwhile: back to anyone free and the times.
      // Someone took one of the run's dates meanwhile: back to the time, where the dates are checked again.
      // A service added to the visit can't be booked with it any more: take the added ones off and pick again.
      if (err?.code === "length") { setLengthId(""); setStart(""); setStep("time"); setError(c("bookTimeLengthProblem")); return; }
      if (err?.code === "also") { setAlso([]); setStart(""); setStep("time"); setError(c("bookTimeAlsoProblem")); return; }
      if (err?.code === "run_taken") { setStep("time"); setError(c("bookTimeRunGone")); return; }
      if (err?.code === "staff") { setStaffId(""); setStart(""); setStep("time"); setError(c("bookTimeStaffProblem")); return; }
      if (err?.code === "taken" || err?.code === "started") {
        // A course past its first date (or full) may now start later: show the fresh dates, not the old first one.
        if (course) ask("bookingInfo").then((a) => { const fresh = (a as BookingInfo).services?.find((sv) => sv.id === service?.id); if (fresh) { setInfo(a as BookingInfo); setListed(fresh); } }).catch(() => {});
        setStart(""); setStep("time"); setError(c(course ? (err.code === "started" ? "bookTimeCourseStarted" : "bookTimeCourseFull") : "bookTimeTaken")); return; }
      // The code stopped working meanwhile (used up, ended): take it off so the right price shows, and say so.
      if (err?.code === "code") { setApplied(null); setError(c("bookTimeCodeProblem")); return; }
      // The gift card's balance changed meanwhile: take it off so the right amount shows, and say so.
      if (err?.code === "gift") { setGift(null); setError(c("bookTimeGiftProblem")); return; }
      // The pack ran out or closed meanwhile: take it off so the price shows, and say so.
      if (err?.code === "pack") { setPack(null); setError(c("bookTimePackProblem")); return; }
      // The address is missing or outside the area the shop travels to: say so beside it.
      if (err?.code === "address" || err?.code === "area") { setProblems({ address: c(err.code === "area" ? "bookTimeOutsideArea" : "bookTimeNeedAddress") }); document.getElementById("bt-postcode")?.focus(); return; }
      setError(c("bookTimeError"));
    }
  };

  // The menu opens on the services themselves (Booking menu plan, part 1): a modest title, the one place they're all at,
  // and no steps until one is picked.
  const menuList = menu && (step === "service" || step === "about");
  const here = menuList ? sharedLocation(offered) : "";
  return (
    <div>
      {!menuList && <ol {...regionProps("bookingsSteps")} className="fm-book-steps" aria-label={c("bookTimeTitle")}>
        {steps.map((s, i) => {
          const at = steps.indexOf(step);
          const state = i < at ? "done" : i === at ? "current" : "next";
          return (
            <li key={s} className="fm-book-step" data-state={state} aria-current={state === "current" ? "step" : undefined}>
              <b aria-hidden="true">{i + 1}</b>{c(s === "service" ? "bookTimeStepService" : s === "time" ? "bookTimeStepTime" : "bookTimeStepDetails")}
            </li>
          );
        })}
      </ol>}
      {menuList ? (
        <div {...regionProps("bookingsIntro")} className="fm-book-menu-intro">
          {step === "about" ? (
            <button type="button" className="fm-book-about-back fm-track-mono" onClick={() => navigate({ search: pageSearch(search, {}) })}>
              <ArrowLeft size={14} aria-hidden="true" /> {c("bookTimeAllServices")}
            </button>
          ) : <>
            <h1 ref={headingRef} tabIndex={-1} className="fm-book-menu-title outline-none">{c("bookTimeTitle")}</h1>
            {here && <p className="fm-book-menu-place"><MapPin size={14} aria-hidden="true" /> {here}</p>}
          </>}
        </div>
      ) : <div {...regionProps("bookingsIntro")} className="mb-8">
        <p className="fm-track-mono mb-3">{c("bookTimeEyebrow")}</p>
        <h1 ref={headingRef} tabIndex={-1} className="fm-track-display text-5xl sm:text-6xl outline-none">
          {step === "service" || !service ? c("bookTimeTitle") : service.name}
        </h1>
        {step === "service" && <p className="mt-4 text-base leading-7 fm-muted">{c("bookTimeSubtitle")}</p>}
        {step !== "service" && service && <ServiceMeta service={withCode(service, step === "details" ? applied : null)} currency={currency} c={c} paidWith={step === "details" && pack ? c("bookTimePackPaid") : ""} />}
      </div>}

      {error && <div className="fm-track-notice mb-6" data-tone="danger" role="alert"><p>{error}</p></div>}

      {!isBookingPreview() && offered.length > 0 && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{
          __html: JSON.stringify(bookingReserveJsonLd({
            shopName: document.title || "Shop",
            url: typeof window !== "undefined" ? window.location.href.split("?")[0] : "",
            services: offered,
            currency,
          })),
        }} />
      )}
      {step === "service" && (() => {
        const locs = info.locations || [];
        const pickedLoc = locs.find((l) => l.id === locationId) || null;
        if (locs.length >= 2 && !pickedLoc) {
          return (
            <div className="fm-book-list" data-layout="cards">
              <p className="fm-track-mono mb-3">{c("bookTimeChooseLocation")}</p>
              {locs.map((loc) => (
                <button key={loc.id} type="button" className="fm-book-service" onClick={() => setLocationId(loc.id)}>
                  <h3>{loc.name}</h3>
                  {loc.address && <p>{loc.address}</p>}
                  {loc.phone && <span className="fm-book-meta fm-track-mono">{loc.phone}</span>}
                </button>
              ))}
            </div>
          );
        }
        const allPeople = info.staffPick === false ? [] : (info.staff || []);
        const locServices = pickedLoc ? offered.filter((s) => serviceAtLocation(s, pickedLoc.id)) : offered;
        const visibleServices = pickedPerson
          ? locServices.filter((s) => !allPeople.find((p) => p.id === pickedPerson)?.serviceIds?.length || allPeople.find((p) => p.id === pickedPerson)?.serviceIds.includes(s.id))
          : locServices;
        return (<>
        {pickedLoc && locs.length >= 2 && (
          <p className="mb-3 text-sm fm-muted">
            {c("bookTimeLocationLabel", { name: pickedLoc.name })} ·{" "}
            <button type="button" className="fm-track-link bg-transparent border-0 p-0 cursor-pointer underline" onClick={() => { setLocationId(""); setListed(null); setStart(""); }}>{c("bookTimeChange")}</button>
          </p>
        )}
        {allPeople.length >= 2 && (
          <div className="flex flex-wrap gap-2 mb-4" role="group" aria-label={c("bookTimeBrowseBy")}>
            <button type="button" className="fm-track-btn fm-track-btn-ghost" aria-pressed={pickMode === "service"} onClick={() => { setPickMode("service"); setPickedPerson(null); }}>
              {c("bookTimeByService")}
            </button>
            <button type="button" className="fm-track-btn fm-track-btn-ghost" aria-pressed={pickMode === "staff"} onClick={() => setPickMode("staff")}>
              {c("bookTimeByStaff")}
            </button>
          </div>
        )}
        {pickMode === "staff" && pickedPerson === null && allPeople.length >= 2 ? (
          <div className="fm-book-people" role="group" aria-label={c("bookTimeWith")}>
            <button type="button" className="fm-book-person" onClick={() => { setPickedPerson(""); setPickMode("service"); }}>
              <span className="fm-book-person-text"><strong>{c("bookTimeAnyone")}</strong><span className="fm-book-person-rate">{c("bookTimeFirstAvailable")}</span></span>
            </button>
            {allPeople.map((p) => {
              const count = offered.filter((s) => !p.serviceIds.length || p.serviceIds.includes(s.id)).length;
              return (
                <button key={p.id} type="button" className="fm-book-person" data-photo={p.photo ? "" : undefined} onClick={() => setPickedPerson(p.id)}>
                  {p.photo && <img className="fm-book-person-photo" src={p.photo} alt="" loading="lazy" decoding="async" />}
                  <span className="fm-book-person-text">
                    <strong>{p.name}</strong>
                    <span className="fm-book-person-rate">{count} {count === 1 ? "service" : "services"}</span>
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
        <div {...regionProps("bookingsServices")} className="fm-book-list" data-layout={tiles ? "tiles" : menu ? "menu" : "cards"}>
          {pickedPerson && (
            <p className="mb-3 text-sm fm-muted">
              {c("bookTimeShowingStaff", { name: allPeople.find((p) => p.id === pickedPerson)?.name || "" })} ·{" "}
              <button type="button" className="fm-track-link bg-transparent border-0 p-0 cursor-pointer underline" onClick={() => setPickedPerson(null)}>{c("bookTimeShowAll")}</button>
            </p>
          )}
          {groupServices(visibleServices).map(({ group, services: inGroup }, gi, all) => (
          <section key={group || "-"} className="fm-book-group" aria-labelledby={all.length > 1 || group ? `fm-book-group-${gi}` : undefined}>
          {(all.length > 1 || group) && <h2 {...regionProps("bookingsGroup")} id={`fm-book-group-${gi}`} className="fm-book-group-name fm-track-mono">{group || c("bookTimeGroupOther")}</h2>}
          {inGroup.map((s) => { const shown = cardPrice(s, wanted.person ? [] : peopleFor(info, s.id)); const pick = () => { setListed(s); setStart(""); setAnswers({}); setProblems({}); setError(""); if (menu) navigate({ search: pageSearch(search, { about: s.id }) }); else setStep("time"); };
            const price = shown.varies ? c("bookTimePriceVaries") : shown.from && shown.minor > 0 ? c("bookTimeFromPrice", { price: moneyText(shown.minor, currency) }) : shown.minor > 0 ? moneyText(shown.minor, currency) : c("bookTimeFree");
            const taxed = !!s.taxMinor && shown.minor > 0 && !shown.varies;
            const notes = serviceNotes(s, currency, c);
            if (menu) return (
            <button key={s.id} {...regionProps("bookingsService")} type="button" className="fm-book-row" data-photo={s.photo ? "true" : undefined} onClick={pick}>
              <span className="fm-book-row-text">
                <h3>{s.name}</h3>
                {s.description && <p>{s.description}</p>}
                <span className="fm-book-row-meta" translate="no">
                  {[`${price}${taxed ? ` ${c("bookTimePlusTax")}` : ""}`, lengthsText(s), (s.places || 1) > 1 ? c("bookTimeClassSize", { count: s.places! }) : "", here ? "" : s.atClient ? c("bookTimeAtYourPlace") : s.location || ""].filter(Boolean).join(" · ")}
                </span>
                {notes.length > 0 && <span className="fm-book-row-note" translate="no">{notes.join(" · ")}</span>}
              </span>
              {s.photo && <img className="fm-book-row-photo" src={s.photo} alt="" loading="lazy" decoding="async" />}
              {tiles && <span className="fm-book-row-cta" aria-hidden="true">{c("bookTimeTileButton")}</span>}
            </button>
            );
            return (
            <button key={s.id} {...regionProps("bookingsService")} type="button" className="fm-book-service" data-photo={s.photo ? "true" : undefined} onClick={pick}>
              {s.photo && <img className="fm-book-service-photo" src={s.photo} alt="" loading="lazy" decoding="async" />}
              <h3>{s.name}</h3>
              <span className="fm-book-price" translate="no">{price}{taxed && <small> {c("bookTimePlusTax")}</small>}</span>
              {s.description && <p>{s.description}</p>}
              <span className="fm-book-meta fm-track-mono">
                <span><Clock size={12} aria-hidden="true" /> {lengthsText(s)}</span>
                {(s.atClient || s.location) && <span><MapPin size={12} aria-hidden="true" /> {s.atClient ? c("bookTimeAtYourPlace") : s.location}</span>}
                {(s.places || 1) > 1 && <span><Users size={12} aria-hidden="true" /> {c("bookTimeClassSize", { count: s.places! })}</span>}
                {notes.map((n) => <span key={n} translate="no">{n}</span>)}
              </span>
            </button>
          ); })}
          </section>
          ))}
        </div>
        )}
        </>);
      })()}

      {step === "about" && listed && (
        <ServiceAbout service={listed} people={wanted.person ? [] : peopleFor(info, listed.id)} cancelHours={info.cancelHours} currency={currency} c={c} headingRef={headingRef}
          onChoose={() => { setStep("time"); navigate({ search: pageSearch(search, { service: listed.id }) }); }} />
      )}

      {step === "time" && service && (
        <div {...regionProps("bookingsTimes")} className="fm-track-card p-5 sm:p-8">
          {course && (
            <div className="fm-book-course">
              <h2 className="fm-track-mono">{service.joining ? c("bookTimeCourseLate", { count: course.length, of: service.joining.of }) : c("bookTimeCourseDates", { count: course.length })}</h2>
              <ol>{courseDateLines(course, zone).map((line) => <li key={line}>{line}</li>)}</ol>
              <p className="text-sm leading-6 fm-muted">{c("bookTimeCourseNote")}</p>
            </div>
          )}
          {!course && listed && (listed.lengths?.length || 0) >= 2 && (
            <LengthPicker lengths={listed.lengths!} picked={lengthId || listed.lengths![0].id} onPick={setLengthId} currency={currency} free={listed.priceMinor <= 0} c={c} />
          )}
          {!course && !!listed?.extras?.length && (
            <ExtrasPicker extras={listed.extras} picked={picked} onPick={setPicked} currency={currency} free={listed.priceMinor <= 0} total={service} c={c} />
          )}
          {!course && people.length > 0 && (
            <div className="fm-book-people" role="group" aria-label={c("bookTimeWith")}>
              <p className="fm-track-mono w-full" aria-hidden="true">{c("bookTimeWith")}</p>
              {[{ id: "", name: c("bookTimeAnyone"), serviceIds: [] }, ...people].map((p) => {
                // Each person's own price and length, when anyone here has one (anyone free: the service's own).
                const own = listed && ratesDiffer(listed, people) ? asPerson(listed, p.id ? p : null) : null;
                return (
                  <button key={p.id || "anyone"} type="button" className="fm-book-person" data-photo={"photo" in p && p.photo ? "" : undefined} aria-pressed={staffId === p.id} onClick={() => { setStaffId(p.id); setStart(""); }}>
                    {"photo" in p && p.photo && <img className="fm-book-person-photo" src={p.photo} alt="" loading="lazy" decoding="async" />}
                    <span className="fm-book-person-text">
                      {p.name}
                      {own && <span className="fm-book-person-rate" translate="no">{[lengthText(own.minutes), own.priceMinor > 0 ? moneyText(own.priceMinor, currency) : ""].filter(Boolean).join(" · ")}</span>}
                    </span>
                  </button>
                );
              })}
              {(() => { const bio = people.find((p) => p.id === staffId)?.bio; return bio ? <p className="fm-book-person-bio w-full" aria-live="polite">{bio}</p> : null; })()}
            </div>
          )}
          {!course && !pack && !usePack && listed && canJoinVisit(listed) && (
            <VisitAdder offered={offered} first={listed} also={also} onChange={setAlso} info={info} currency={currency} c={c} />
          )}
          {!course && !pack && !usePack && !also.length && listed?.allowGroup && (
            <div className="fm-book-people" role="group" aria-label={c("bookTimePartySize")}>
              <p className="fm-track-mono w-full" aria-hidden="true">{c("bookTimePartyQuestion")}</p>
              <div className="flex items-center gap-3">
                <button type="button" className="fm-book-arrow" disabled={guests <= 1} aria-label={c("bookTimeFewerPeople")} onClick={() => { setGuests((g) => Math.max(1, g - 1)); setStart(""); }}>−</button>
                <strong className="fm-track-mono">{c(guests === 1 ? "bookTimePartySingle" : "bookTimePartyMany", { count: guests })}</strong>
                <button type="button" className="fm-book-arrow" disabled={guests >= (listed.maxGroup || 4)} aria-label={c("bookTimeMorePeople")} onClick={() => { setGuests((g) => Math.min(listed.maxGroup || 4, g + 1)); setStart(""); }}>+</button>
                {guests > 1 && service.priceMinor > 0 && <span className="text-sm fm-muted">{c("bookTimePartyTotal", { price: moneyText(service.priceMinor * guests, currency) })}</span>}
              </div>
            </div>
          )}
          {!course && <TimePicker serviceId={service.id} extras={picked} also={also} length={lengthId} staffId={staffId} guests={guests} locationId={locationId} zone={zone} clock={clock} today={today} lastDay={lastDay} picked={start} onPick={setStart} c={c}
            offer={service.id === wanted.service && wanted.offer ? { offer: wanted.offer, offerKey: wanted.offerKey } : undefined}
            waitlist startDay={service.id === wanted.service && wanted.day >= today && wanted.day <= lastDay ? wanted.day : ""} />}
          {!course && service.repeats && !pack && !also.length && <RunPicker serviceId={service.id} extras={picked} length={lengthId} staffId={staffId} start={start} run={run} onRun={setRun} onFree={setRunFree} zone={zone} c={c} />}
          <div className="fm-book-actions mt-2">
            <button type="button" className="fm-track-btn" disabled={!start || (!!run && runFree !== true)} onClick={() => { setError(""); setStep("details"); }}>
              {start && !course ? `${c("bookTimeContinue")} · ${slotText(start, view, zone)}` : c("bookTimeContinue")}
            </button>
            {steps[0] === "service" && (
              <button type="button" className="fm-track-link fm-track-mono bg-transparent border-0 p-0 cursor-pointer" onClick={() => setStep("service")}>
                <ArrowLeft size={14} aria-hidden="true" /> {c("bookTimeChange")}
              </button>
            )}
          </div>
        </div>
      )}
      {step === "time" && listed && !!listed.packVisits && !usePack && !also.length && <PackOffer service={listed} currency={currency} c={c} />}

      {step === "details" && service && start && (() => {
        const total = isShopDemo() && service.allowGroup ? { ...service, priceMinor: service.priceMinor * guests } : service;
        const priced = withCode(withTax(total), applied);
        const taxMinor = applied ? applied.taxMinor || 0 : service.taxMinor || 0;
        // What the card page asks for now: what is paid when booked, less any gift card; nothing with a pack.
        const payNow = pack ? 0 : gift ? gift.payNowMinor : upFrontMinor(priced);
        // Ask me first (plan 4, 2.5): the shop answers before it is booked. The server decides the same way.
        const asksFirst = !!service.approval && !pack && !also.length && !run;
        // A first-visit price is decided by the server from the email (an applied code's quote already has it), so the
        // page says it may apply instead of naming a total the card page might not ask for.
        // Like the server: the first-visit price replaces the visit's own price (the chosen person's, if they have one)
        // and the ticked extras still cost what they cost on top.
        const ownPrice = listed ? asPerson(listed, peopleFor(info, listed.id).find((p) => p.id === staffId)).priceMinor : service.priceMinor;
        const extrasMoney = Math.max(0, service.priceMinor - ownPrice);
        const maybeIntro = !!service.introPriceMinor && service.introPriceMinor < ownPrice && !pack && !applied;
        return (
        <div className="grid gap-8 lg:grid-cols-[1fr_280px] items-start">
          <form {...regionProps("bookingsForm")} onSubmit={submit} noValidate className="fm-track-card p-6 sm:p-8 space-y-5">
            {memberBenefit && !pack && !also.length && !run && service.payment !== "free" && (memberBenefit.includedLeft > 0 || memberBenefit.discountPercent > 0) && (
              <div className="fm-track-notice" role="status">
                {memberBenefit.includedLeft > 0 ? (
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={redeemIncluded} onChange={(e) => setRedeemIncluded(e.target.checked)} />
                    <span>
                      {c("bookTimeMemberIncluded", { plan: memberBenefit.planName, left: String(memberBenefit.includedLeft), zero: moneyText(0, currency) })}
                    </span>
                  </label>
                ) : (
                  <p>{c("bookTimeMemberDiscount", { percent: String(memberBenefit.discountPercent), plan: memberBenefit.planName })}</p>
                )}
              </div>
            )}
            <Field id="bt-name" label={c("bookTimeName")} problem={problems.name}>
              <input id="bt-name" className="fm-track-input" autoComplete="name" value={form.name} maxLength={100}
                aria-invalid={!!problems.name} aria-describedby={problems.name ? "bt-name-err" : undefined}
                onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </Field>
            <Field id="bt-email" label={c("bookTimeEmail")} problem={problems.email}>
              <input id="bt-email" type="email" className="fm-track-input" autoComplete="email" value={form.email} maxLength={320}
                aria-invalid={!!problems.email} aria-describedby={problems.email ? "bt-email-err" : undefined}
                onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </Field>
            <Field id="bt-phone" label={c("bookTimePhone")}>
              <input id="bt-phone" type="tel" className="fm-track-input" autoComplete="tel" value={form.phone} maxLength={40}
                onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </Field>
            {service.atClient && (
              <fieldset {...regionProps("bookingsAddress")} className="fm-book-address min-w-0 border-0 p-0 m-0 space-y-3" aria-describedby={problems.address ? "bt-address-err" : "bt-address-hint"}>
                <legend className="fm-track-mono">{c("bookTimeAddress")}</legend>
                <p id="bt-address-hint" className="fm-muted text-xs">{c("bookTimeAddressHint")}</p>
                <Field id="bt-street" label={c("bookTimeStreet")}>
                  <input id="bt-street" className="fm-track-input" autoComplete="street-address" value={place.street} maxLength={120}
                    aria-invalid={!!problems.address && !place.street.trim()} onChange={(e) => setPlace({ ...place, street: e.target.value })} />
                </Field>
                <div className="fm-book-address-row grid gap-3 sm:grid-cols-[2fr_1fr]">
                  <Field id="bt-city" label={c("bookTimeCity")}>
                    <input id="bt-city" className="fm-track-input" autoComplete="address-level2" value={place.city} maxLength={60}
                      aria-invalid={!!problems.address && !place.city.trim()} onChange={(e) => setPlace({ ...place, city: e.target.value })} />
                  </Field>
                  <Field id="bt-postcode" label={c("bookTimePostcode")}>
                    <input id="bt-postcode" className="fm-track-input" autoComplete="postal-code" value={place.postcode} maxLength={12}
                      aria-invalid={!!problems.address} onChange={(e) => setPlace({ ...place, postcode: e.target.value })} />
                  </Field>
                </div>
                {problems.address && <p id="bt-address-err" className="fm-book-error">{problems.address}</p>}
              </fieldset>
            )}
            {(info.texts || info.promoTexts) && (
              <div {...regionProps("bookingsTexts")} className="text-sm leading-6 space-y-3">
                {info.texts && <div>
                <label htmlFor="bt-text-ok" className="flex items-start gap-2.5">
                  <input id="bt-text-ok" type="checkbox" checked={form.textOk} disabled={!form.phone.trim()}
                    onChange={(e) => setForm({ ...form, textOk: e.target.checked })}
                    aria-describedby="bt-text-ok-hint" className="mt-1 h-4 w-4 shrink-0 accent-[color:var(--accent)]" />
                  <span>{c("bookTimeTextOk")}</span>
                </label>
                <p id="bt-text-ok-hint" className="fm-muted text-xs mt-1">{c(form.phone.trim() ? "bookTimeTextOkHint" : "bookTimeTextOkNeedsPhone")}</p>
                </div>}
                {info.promoTexts && <div>
                  <label htmlFor="bt-promo-ok" className="flex items-start gap-2.5">
                    <input id="bt-promo-ok" type="checkbox" checked={form.promoOk} disabled={!form.phone.trim()}
                      onChange={(e) => setForm({ ...form, promoOk: e.target.checked })}
                      aria-describedby="bt-promo-ok-hint" className="mt-1 h-4 w-4 shrink-0 accent-[color:var(--accent)]" />
                    <span>{c("bookTimePromoOk")}</span>
                  </label>
                  <p id="bt-promo-ok-hint" className="fm-muted text-xs mt-1">{c(form.phone.trim() ? "bookTimePromoOkHint" : "bookTimePromoOkNeedsPhone")}</p>
                </div>}
              </div>
            )}
            {info.birthday && (
              <fieldset {...regionProps("bookingsBirthday")} className="min-w-0 border-0 p-0 mx-0 space-y-2" aria-describedby="bt-birthday-hint">
                <legend className="fm-track-mono">{c("bookTimeBirthday")}</legend>
                <div className="fm-book-birthday grid grid-cols-[2fr_1fr] gap-3">
                  <select id="bt-birthday-month" aria-label={c("bookTimeBirthdayMonth")} className="fm-track-input" autoComplete="bday-month" value={form.month}
                    onChange={(e) => setForm({ ...form, month: e.target.value })}>
                    <option value="">{c("bookTimeBirthdayMonth")}</option>
                    {monthNames().map((name, i) => <option key={name} value={String(i + 1).padStart(2, "0")}>{name}</option>)}
                  </select>
                  <select id="bt-birthday-day" aria-label={c("bookTimeBirthdayDay")} className="fm-track-input" autoComplete="bday-day" value={form.day}
                    onChange={(e) => setForm({ ...form, day: e.target.value })}>
                    <option value="">{c("bookTimeBirthdayDay")}</option>
                    {Array.from({ length: daysInMonth(form.month) }, (_, i) => <option key={i} value={String(i + 1).padStart(2, "0")}>{i + 1}</option>)}
                  </select>
                </div>
                <p id="bt-birthday-hint" className="fm-muted text-xs">{c("bookTimeBirthdayHint")}</p>
              </fieldset>
            )}
            {questions.map((q) => {
              const id = `bt-q-${q.id}`;
              const problem = problems.answers?.[q.id];
              const props = {
                id, className: "fm-track-input", value: answers[q.id] || "", "aria-invalid": !!problem, "aria-required": q.required,
                "aria-describedby": problem ? `${id}-err` : undefined,
              };
              return (
                <Field key={q.id} id={id} label={q.required ? q.label : `${q.label} ${c("bookTimeOptional")}`} problem={problem}>
                  {q.long
                    ? <textarea {...props} maxLength={1000} onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })} />
                    : <input {...props} maxLength={200} onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })} />}
                </Field>
              );
            })}
            {showNoteBox(questions, c("bookTimeNote")) && (
              <Field id="bt-note" label={c("bookTimeNote")}>
                <textarea id="bt-note" className="fm-track-input" value={form.note} maxLength={1000}
                  onChange={(e) => setForm({ ...form, note: e.target.value })} />
              </Field>
            )}
            {(!!service.packVisits || pack) && !applied && !gift && !run && !also.length && !pricedPicks(listed, picked) && (
              <ApplyBox region={regionProps("bookingsPackCode")} field="bt-pack" c={c} words={{ open: "bookTimePackOpen", label: "bookTimePackLabel", problem: "bookTimePackProblem" }}
                applied={pack ? c("bookTimePackApplied", { last4: pack.last4, left: pack.left }) : ""}
                onRemove={() => setPack(null)} maxLength={20}
                onTry={async (typed) => setPack({ ...(await ask("bookingPack", { serviceId: service.id, pack: typed, start }) as Omit<BookingPackUse, "code">), code: typed })} />
            )}
            {info.codes && service.priceMinor > 0 && !pack && (
              <ApplyBox region={regionProps("bookingsCode")} field="bt-code" c={c} words={{ open: "bookTimeCodeOpen", label: "bookTimeCodeLabel", problem: "bookTimeCodeProblem" }}
                applied={applied ? `${c("bookTimeCodeApplied", { code: applied.code })} · −${moneyText(applied.discountMinor, currency)}` : ""}
                onRemove={() => setApplied(null)} maxLength={40}
                onTry={async (typed) => { quotedFor.current = form.email.trim().toLowerCase(); setApplied(await ask("bookingCode", { serviceId: service.id, ...alsoBody, extras: picked, ...(staffId ? { staffId } : {}), code: typed, email: form.email.trim() }) as BookingCode); }} />
            )}
            {info.giftCards && paysUpFront(priced) && !pack && (
              <ApplyBox region={regionProps("bookingsGiftCard")} field="bt-gift" c={c} words={{ open: "bookTimeGiftOpen", label: "bookTimeGiftLabel", problem: "bookTimeGiftProblem" }}
                applied={gift ? `${c("bookTimeGiftApplied", { last4: gift.last4 })} · −${moneyText(gift.giftMinor, currency)}` : ""}
                onRemove={() => setGift(null)} maxLength={40}
                onTry={async (typed) => { quotedFor.current = form.email.trim().toLowerCase(); setGift({ ...(await ask("bookingGiftCard", { serviceId: service.id, ...alsoBody, extras: picked, ...(staffId ? { staffId } : {}), giftCard: typed, email: form.email.trim(), ...(applied ? { code: applied.code } : {}) }) as Omit<BookingGift, "code">), code: typed }); }} />
            )}
            {!isShopDemo() && payNow > 0 && <p className="text-sm leading-6 fm-muted">{c("bookTimePayNote", { minutes: 10 })}</p>}
            {service.holdCard && <p className="text-sm leading-6 fm-muted" translate="no">{c("bookTimeCardAgree", { fee: moneyText(service.lateFeeMinor || 0, currency), hours: info.cancelHours ?? 24 })}</p>}
            {asksFirst && <p className="text-sm leading-6 fm-muted">{c("bookTimeRequestNote")}</p>}
            <button type="submit" className="fm-track-btn w-full" disabled={busy}>
              {busy ? <><Loader2 size={16} className="animate-spin" aria-hidden="true" /> {c("bookTimeBooking")}</>
                : isShopDemo() ? c("bookTimeDemoSubmit")
                : asksFirst ? c("bookTimeRequestSend")
                : pack ? (service.holdCard ? c("bookTimeSaveCard") : c("bookTimePackBook"))
                : paysUpFront(priced) && !payNow ? c("bookTimeGiftBook")
                : takesDeposit(priced) ? c("bookTimePayDeposit", { amount: moneyText(payNow, currency) })
                : paysUpFront(priced) && maybeIntro ? c("bookTimePayIntro")
                : paysUpFront(priced) ? c("bookTimePay", { amount: moneyText(payNow, currency) })
                : service.holdCard ? c("bookTimeSaveCard") : c("bookTimeBook")}
            </button>
          </form>
          <aside {...regionProps("bookingsSummary")} className="fm-track-card p-6 fm-track-ledger">
            <Row label={c("bookTimeWhen")} value={bookingRange(start, end, view)} />
            {course && <Row label={c("bookTimeCourseDates", { count: course.length })} value={courseDateLines(course, zone).join(" · ")} />}
            {chosen && <Row label={c("bookTimeWith")} value={chosen.name} />}
            {also.length > 0 && <Row label={c("bookTimeAlsoHeading")} value={also.flatMap((a) => {
              const sv = info?.services?.find((x) => x.id === a.serviceId);
              const person = sv ? peopleFor(info, sv.id).find((p) => p.id === a.staffId) : undefined;
              return sv ? [person ? `${sv.name} (${person.name})` : sv.name] : [];
            }).join(" · ")} />}
            {picked.length > 0 && <Row label={c("bookTimeExtrasRow")} value={(listed?.extras || []).filter((x) => picked.includes(x.id)).map((x) => x.name).join(", ")} />}
            {run && <Row label={c("bookTimeRunRow")} value={`${c("bookTimeRunVisitCount", { count: run.visits })} · ${runGap(run.everyWeeks, c)}`} />}
            {service.location && <Row label={c("bookTimeWhere")} value={service.location} />}
            {applied && <Row label={c("bookTimeDiscount")} value={`${applied.code} −${moneyText(applied.discountMinor, currency)}`} />}
            {!pack && taxMinor > 0 && service.priceShown !== "varies" && <Row label={c("bookTimeTax")} value={moneyText(taxMinor, currency)} />}
            {gift && <Row label={c("bookTimeGiftCard")} value={`••••${gift.last4} −${moneyText(gift.giftMinor, currency)}`} />}
            {pack && <Row label={c("bookTimePackLabelRow")} value={c("bookTimePackApplied", { last4: pack.last4, left: pack.left })} />}
            <div className="fm-track-total">
              <span className="fm-track-mono">{c("bookTimePaid")}</span>
              <strong translate="no">{pack ? c("bookTimePackPaid") : priced.priceMinor > 0 && service.priceShown === "varies" ? c("bookTimePriceVaries") : priced.priceMinor > 0 ? moneyText(priced.priceMinor, currency) : c("bookTimeFree")}</strong>
            </div>
            {maybeIntro && <p className="mt-2 text-sm leading-6 fm-muted" translate="no">{c("bookTimeIntroNote", { price: moneyText((service.introPriceMinor || 0) + extrasMoney, currency) })}</p>}
            {!pack && takesDeposit(priced) && <p className="mt-2 text-sm leading-6 fm-muted" translate="no">{depositNote(priced, currency, c, false)}</p>}
            {!pack && priced.priceMinor > 0 && !paysUpFront(priced) && <p className="mt-2 text-sm leading-6 fm-muted">{c("bookTimePayAtShop")}</p>}
            {run && <p className="mt-2 text-sm leading-6 fm-muted">{c("bookTimeRunNote")}</p>}
            <button type="button" className="fm-track-link fm-track-mono bg-transparent border-0 p-0 mt-5 cursor-pointer" onClick={() => setStep("time")}>
              <ArrowLeft size={14} aria-hidden="true" /> {c("bookTimeChange")}
            </button>
            {cutoff ? <p className="mt-4 text-sm leading-6 fm-muted">{c("bookTimeCancelDeadline", { date: cutoff })}</p>
              : typeof info.cancelHours === "number" && <p className="mt-4 text-sm leading-6 fm-muted">{c("bookTimeCancelRule", { hours: info.cancelHours })}</p>}
          </aside>
        </div>
      ); })()}
    </div>
  );
}

/**
 * Service options (plan 4, 2.2): the lengths a service comes in, one to choose, each with its own price. The first is
 * chosen to start with, so the times below always fit a real length.
 */
function LengthPicker({ lengths, picked, onPick, currency, free, c }: {
  lengths: BookingLengthView[]; picked: string; onPick: (id: string) => void; currency: string; free: boolean; c: Copy;
}) {
  return (
    <div {...regionProps("bookingsLengths")} className="fm-book-lengths" role="radiogroup" aria-label={c("bookTimeLengthHeading")}>
      <p className="fm-track-mono w-full" aria-hidden="true">{c("bookTimeLengthHeading")}</p>
      {lengths.map((l) => (
        <button key={l.id} type="button" role="radio" aria-checked={l.id === picked} className="fm-book-length" onClick={() => onPick(l.id)}>
          <strong>{l.name || lengthLabel(l)}</strong>
          <span translate="no">{[l.name ? lengthText(l.minutes) : "", free ? "" : moneyText(l.priceMinor, currency)].filter(Boolean).join(" · ")}</span>
        </button>
      ))}
    </div>
  );
}

/**
 * Add-ons and options for a one-to-one service: each a tick box with what it adds, and the visit's new length and price
 * underneath. The server works the same out again from the ids.
 */
function ExtrasPicker({ extras, picked, onPick, currency, free, total, c }: {
  extras: BookingExtraView[]; picked: string[]; onPick: (ids: string[]) => void; currency: string; free: boolean;
  total: BookingServiceView | null; c: Copy;
}) {
  const adds = (x: BookingExtraView) => [x.minutes ? `+${lengthText(x.minutes)}` : "", !free && x.priceMinor ? `+${moneyText(x.priceMinor, currency)}` : ""].filter(Boolean).join(" · ");
  return (
    <fieldset {...regionProps("bookingsExtras")} className="fm-book-extras">
      <legend className="fm-track-mono">{c("bookTimeExtras")}</legend>
      {extras.map((x) => (
        <label key={x.id} className="fm-book-extra">
          <input type="checkbox" checked={picked.includes(x.id)}
            onChange={(e) => onPick(e.target.checked ? [...picked, x.id] : picked.filter((id) => id !== x.id))} />
          <span>{x.name}</span>
          {adds(x) && <span className="fm-muted" translate="no">{adds(x)}</span>}
        </label>
      ))}
      {picked.length > 0 && total && (
        <p className="text-sm leading-6 fm-muted" translate="no">
          {c("bookTimeExtrasHint", { length: lengthText(total.minutes), price: total.priceMinor > 0 ? moneyText(total.priceMinor, currency) : c("bookTimeFree") })}
        </p>
      )}
    </fieldset>
  );
}

/**
 * Several services in one visit (plan 4, 2.1): the services added after the first, each with its length, price and who
 * takes it, and "Add another service" opening the ones that can still join (one-to-one services, up to three in all).
 */
function VisitAdder({ offered, first, also, onChange, info, currency, c }: {
  offered: BookingServiceView[]; first: BookingServiceView; also: VisitPick[]; onChange: (also: VisitPick[]) => void;
  info: BookingInfo; currency: string; c: Copy;
}) {
  const [open, setOpen] = useState(false);
  const choices = visitChoices(offered, first, also);
  if (!also.length && !choices.length) return null;
  const set = (i: number, next: VisitPick | null) => onChange(next ? also.map((a, n) => (n === i ? next : a)) : also.filter((_, n) => n !== i));
  return (
    <div {...regionProps("bookingsVisit")} className="fm-book-visit">
      {also.length > 0 && <p className="fm-track-mono">{c("bookTimeAlsoHeading")}</p>}
      {also.map((a, i) => {
        const sv = offered.find((x) => x.id === a.serviceId);
        if (!sv) return null;
        const people = peopleFor(info, sv.id);
        const own = asPerson(sv, people.find((p) => p.id === a.staffId));
        return (
          <div key={a.serviceId} className="fm-book-visit-row">
            <div className="fm-book-visit-head">
              <strong>{sv.name}</strong>
              <span className="fm-muted" translate="no">{[lengthText(own.minutes), own.priceMinor > 0 ? moneyText(own.priceMinor, currency) : c("bookTimeFree")].join(" · ")}</span>
              <button type="button" className="fm-track-link fm-track-mono bg-transparent border-0 p-0 cursor-pointer" onClick={() => set(i, null)}
                aria-label={`${c("bookTimeAlsoRemove")}: ${sv.name}`}>{c("bookTimeAlsoRemove")}</button>
            </div>
            {people.length > 0 && (
              <div className="fm-book-people" role="group" aria-label={`${c("bookTimeWith")}: ${sv.name}`}>
                {[{ id: "", name: c("bookTimeAnyone") }, ...people].map((p) => (
                  <button key={p.id || "anyone"} type="button" className="fm-book-person" aria-pressed={a.staffId === p.id} onClick={() => set(i, { ...a, staffId: p.id })}>{p.name}</button>
                ))}
              </div>
            )}
          </div>
        );
      })}
      {choices.length > 0 && (open ? (
        <div className="fm-book-visit-pick" role="group" aria-label={c("bookTimeAlsoAdd")}>
          {choices.map((sv) => (
            <button key={sv.id} type="button" className="fm-book-visit-choice" onClick={() => { onChange([...also, { serviceId: sv.id, staffId: "" }]); setOpen(false); }}>
              <span>{sv.name}</span>
              <span className="fm-muted" translate="no">{[lengthText(sv.minutes), sv.priceMinor > 0 ? moneyText(sv.priceMinor, currency) : c("bookTimeFree")].join(" · ")}</span>
            </button>
          ))}
          <button type="button" className="fm-track-link fm-track-mono bg-transparent border-0 p-0 cursor-pointer justify-self-start" onClick={() => setOpen(false)}>{c("bookTimeAlsoCancel")}</button>
        </div>
      ) : (
        <button type="button" className="fm-book-visit-add" onClick={() => setOpen(true)}>+ {c("bookTimeAlsoAdd")}</button>
      ))}
      {also.length > 0 && <p className="text-sm leading-6 fm-muted">{c("bookTimeAlsoNote")}</p>}
    </div>
  );
}

/** "Every 5 weeks" / "Every week". */
function runGap(everyWeeks: number, c: Copy): string {
  return everyWeeks === 1 ? c("bookTimeRepeatWeek") : c("bookTimeRepeatWeeks", { weeks: everyWeeks });
}

/**
 * Standing appointment (a service the shop lets clients repeat): how often and how many visits, then every date at the
 * picked time, each checked with the server (`bookingRunCheck`). `onFree` says whether they are all free (null: checking).
 */
function RunPicker({ serviceId, extras, length = "", staffId, start, run, onRun, onFree, zone, c }: {
  serviceId: string; extras: string[]; /** The length chosen of a service with options. */ length?: string; staffId: string; start: string; run: BookingRun | null; onRun: (run: BookingRun | null) => void;
  onFree: (free: boolean | null) => void; zone: string; c: Copy;
}) {
  const [visits, setVisits] = useState<{ start: string; free: boolean }[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setVisits(null); setFailed(false); onFree(null);
    if (!run || !start) return;
    let live = true;
    ask("bookingRunCheck", { serviceId, start, run, ...(extras.length ? { extras } : {}), ...(length ? { length } : {}), ...(staffId ? { staffId } : {}) }).then((answer) => {
      if (!live) return;
      const list = (answer.visits || []) as { start: string; free: boolean }[];
      setVisits(list);
      onFree(list.length > 0 && list.every((v) => v.free));
    }).catch(() => { if (live) { setFailed(true); onFree(false); } });
    return () => { live = false; };
  }, [serviceId, extras.join(","), length, staffId, start, run?.everyWeeks, run?.visits]);
  const taken = visits ? visits.filter((v) => !v.free).length : 0;
  return (
    <div {...regionProps("bookingsRepeat")} className="fm-book-run">
      <div className="fm-book-run-pick">
        <label className="fm-book-run-field">
          <span className="fm-track-mono">{c("bookTimeRepeat")}</span>
          <select className="fm-track-input" value={run?.everyWeeks || 0} onChange={(e) => {
            const weeks = Number(e.target.value);
            onRun(weeks ? fitRun({ everyWeeks: weeks, visits: run?.visits || 6 }) : null);
          }}>
            <option value={0}>{c("bookTimeRepeatOnce")}</option>
            {RUN_WEEK_CHOICES.map((w) => <option key={w} value={w}>{runGap(w, c)}</option>)}
          </select>
        </label>
        {run && (
          <label className="fm-book-run-field">
            <span className="fm-track-mono">{c("bookTimeRunVisits")}</span>
            <select className="fm-track-input" value={run.visits} onChange={(e) => onRun({ ...run, visits: Number(e.target.value) })}>
              {runVisitChoices(run.everyWeeks).map((n) => <option key={n} value={n}>{c("bookTimeRunVisitCount", { count: n })}</option>)}
            </select>
          </label>
        )}
      </div>
      {run && !start && <p className="text-sm leading-6 fm-muted">{c("bookTimeRunPickTime")}</p>}
      {run && start && (failed ? <p className="text-sm leading-6" role="alert">{c("bookTimeError")}</p>
        : !visits ? <p className="text-sm leading-6 fm-muted" role="status">{c("bookTimeRunChecking")}</p>
        : (
          <>
            <p className="text-sm leading-6" role="status">{taken ? c("bookTimeRunSomeTaken") : c("bookTimeRunFree", { count: visits.length })}</p>
            <ol className="fm-book-run-list">
              {visits.map((v, i) => (
                <li key={v.start} data-free={v.free ? "true" : "false"}>
                  <span className="fm-track-mono">{i + 1}</span>
                  <span>{courseDateLines([v.start], zone)[0]}</span>
                  {!v.free && <span className="fm-book-run-taken">{c("bookTimeRunTaken")}</span>}
                </li>
              ))}
            </ol>
          </>
        ))}
    </div>
  );
}

/**
 * "Have a discount code?" / "Have a gift card?": folded until asked for; the server checks what is typed (`onTry`, which
 * throws when it can't be used) and checks it again on booking. Once applied it shows `applied` with a Remove button.
 */
function ApplyBox({ region, field, words, applied, onTry, onRemove, maxLength, c }: {
  region: ReturnType<typeof regionProps>; field: string; words: { open: string; label: string; problem: string }; applied: string;
  onTry: (typed: string) => Promise<void>; onRemove: () => void; maxLength: number; c: Copy;
}) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [problem, setProblem] = useState("");
  const [checking, setChecking] = useState(false);
  if (applied) {
    return (
      <div {...region} className="fm-book-code" role="status">
        <span translate="no">{applied}</span>
        <button type="button" className="fm-track-link bg-transparent border-0 p-0 cursor-pointer" onClick={() => { onRemove(); setTyped(""); }}>{c("bookTimeCodeRemove")}</button>
      </div>
    );
  }
  if (!open) {
    return <button type="button" className="fm-track-link bg-transparent border-0 p-0 cursor-pointer text-sm" onClick={() => setOpen(true)}>{c(words.open)}</button>;
  }
  const apply = async () => {
    if (!typed.trim() || checking) return;
    setChecking(true);
    setProblem("");
    try {
      await onTry(typed.trim());
    } catch {
      setProblem(c(words.problem));
    } finally {
      setChecking(false);
    }
  };
  return (
    <div {...region}>
      <Field id={field} label={c(words.label)} problem={problem}>
        <div className="fm-book-code-row">
          <input id={field} className="fm-track-input" autoComplete="off" autoCapitalize="characters" spellCheck={false} value={typed} maxLength={maxLength}
            aria-invalid={!!problem} aria-describedby={problem ? `${field}-err` : undefined}
            onChange={(e) => setTyped(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); apply(); } }} />
          <button type="button" className="fm-track-btn fm-track-btn-ghost" onClick={apply} disabled={checking || !typed.trim()}>
            {checking ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : c("bookTimeCodeApply")}
          </button>
        </div>
      </Field>
    </div>
  );
}

// ── Packs of visits ────────────────────────────────────────────────────────────────────────────────────────────────

/** "Coming back?": a service's pack of visits under its times, with a name and email form that opens the card page. */
function PackOffer({ service, currency, c }: { service: BookingServiceView; currency: string; c: Copy }) {
  const embedded = useContext(Embedded);
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [problems, setProblems] = useState<{ name?: string; email?: string }>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // A taxed service's pack is taxed too: the card page adds it, so the price says so.
  const price = `${moneyText(service.packPriceMinor || 0, currency)}${service.taxMinor ? ` ${c("bookTimePlusTax")}` : ""}`;
  const saving = packSaving(service);
  const buy = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const found = { ...(name.trim() ? {} : { name: c("bookTimeNeedName") }), ...(EMAIL.test(email.trim()) ? {} : { email: c("bookTimeNeedEmail") }) };
    setProblems(found);
    if (found.name || found.email) { document.getElementById(found.name ? "bt-pack-name" : "bt-pack-email")?.focus(); return; }
    setBusy(true);
    setError("");
    try {
      const answer = await ask("bookingPackBuy", { serviceId: service.id, name, email });
      if (answer?.url) { goToPayment(answer.url, embedded); return; }
      // Studio's preview has no card page: it opens the sample pack's own page straight away.
      if (answer?.code) { navigate(`/book?pack=${encodeURIComponent(answer.code)}`); return; }
      setBusy(false);
      setError(c("bookTimePackError"));
    } catch {
      setBusy(false);
      setError(c("bookTimePackError"));
    }
  };
  return (
    <section {...regionProps("bookingsPack")} className="fm-track-card fm-book-pack p-5 sm:p-8 mt-6" aria-labelledby="bt-pack-title">
      <p className="fm-track-mono mb-2" translate="no">{c("bookTimePackOffer", { visits: service.packVisits || 0, price })}{service.packAnyClass ? ` · ${c("bookTimePackAnyClass")}` : ""}</p>
      <h2 id="bt-pack-title" className="fm-track-display text-3xl">{c("bookTimePackTitle")}</h2>
      <p className="mt-3 text-base leading-7" translate="no">
        {c("bookTimePackText", { visits: service.packVisits || 0, price })}
        {saving > 0 && <> {c("bookTimePackSave", { amount: moneyText(saving, currency), visits: service.packVisits || 0 })}</>}
        {!!service.packDays && <> {c("bookTimePackDays", { days: service.packDays })}</>}
      </p>
      {!open ? (
        <button type="button" className="fm-track-btn fm-track-btn-ghost mt-5" onClick={() => setOpen(true)} translate="no">{c("bookTimePackBuy", { price })}</button>
      ) : (
        <form className="mt-5 space-y-4" onSubmit={buy} noValidate>
          <div className="fm-book-wait-fields">
            <Field id="bt-pack-name" label={c("bookTimeName")} problem={problems.name}>
              <input id="bt-pack-name" className="fm-track-input" autoComplete="name" value={name} maxLength={100}
                aria-invalid={!!problems.name} aria-describedby={problems.name ? "bt-pack-name-err" : undefined} onChange={(e) => setName(e.target.value)} />
            </Field>
            <Field id="bt-pack-email" label={c("bookTimeEmail")} problem={problems.email}>
              <input id="bt-pack-email" type="email" className="fm-track-input" autoComplete="email" value={email} maxLength={320}
                aria-invalid={!!problems.email} aria-describedby={problems.email ? "bt-pack-email-err" : undefined} onChange={(e) => setEmail(e.target.value)} />
            </Field>
          </div>
          {error && <p className="fm-book-error" role="alert">{error}</p>}
          <button type="submit" className="fm-track-btn w-full" disabled={busy} translate="no">
            {busy && <Loader2 size={16} className="animate-spin" aria-hidden="true" />} {c("bookTimePackBuy", { price })}
          </button>
          <p className="text-sm leading-6 fm-muted">{c("bookTimePackBuyNote")}</p>
        </form>
      )}
    </section>
  );
}

/** A pack's own page (`/book?pack=<code>`): visits left, the last day to book, the visits coming up and Book a visit. */
function PackPage({ code, c }: { code: string; c: Copy }) {
  const [pack, setPack] = useState<BookingPackView | null>(null);
  const [zone, setZone] = useState(shopTimeZone());
  const [state, setState] = useState<"loading" | "ready" | "missing" | "failed">("loading");
  const load = (quiet = false) => {
    if (!quiet) setState("loading");
    return ask("bookingPackView", { pack: code }).then((answer) => {
      setPack(answer.pack || null);
      setState(answer.pack ? "ready" : "missing");
    }).catch((err: any) => {
      if (err?.status === 404 || err?.code === "pack") setState("missing");
      else if (quiet) return false;
      else setState("failed");
    });
  };
  useEffect(() => { void load(); ask("bookingInfo").then((a) => { if (a?.zone) setZone(a.zone); }).catch(() => {}); }, [code]);


  if (state === "loading") return <Loading c={c} />;
  if (state === "failed") {
    return (
      <div className="fm-track-notice" data-tone="danger" role="alert">
        <p>{c("bookTimeLoadError")}</p>
        <button type="button" className="fm-track-btn fm-track-btn-ghost" onClick={() => void load()}>{c("bookTimeRetry")}</button>
      </div>
    );
  }
  if (state === "missing" || !pack) {
    return (
      <div className="space-y-6">
        <div className="fm-track-notice" data-tone="danger" role="alert"><p>{c("bookTimePackMissing")}</p></div>
        <Link to="/book" className="fm-track-link fm-track-mono"><CalendarPlus size={14} aria-hidden="true" /> {c("bookTimeAnother")}</Link>
      </div>
    );
  }
  const usable = pack.status === "active" && pack.left > 0;
  return (
    <div className="space-y-8">
      <div {...regionProps("bookingsIntro")}>
        <p className="fm-track-mono mb-3">{c("bookTimeEyebrow")}</p>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h1 className="fm-track-display text-5xl sm:text-6xl">{c("bookTimePackPageTitle")}</h1>
          <span className="fm-track-stamp" data-state={pack.status === "active" ? "paid" : pack.status === "held" ? "unpaid" : "ended"}>{pack.serviceName}</span>
        </div>
        <p className="mt-4 text-base leading-7 fm-muted" role="status">
          {pack.status === "held" ? c("bookTimePackPending") : pack.status === "closed" ? c("bookTimePackClosed") : pack.left ? c("bookTimePackPageText") : c("bookTimePackUsedUp")}
        </p>
      </div>
      <div {...regionProps("bookingsPass")} className="fm-track-card p-6 sm:p-8 fm-track-ledger">
        <Row label={c("bookTimeWhat")} value={pack.serviceName} />
        <Row label={c("bookTimePackCode")} value={`••••${pack.last4}`} />
        <Row label={c("bookTimePackUntil")} value={pack.expiresOn ? longDayText(pack.expiresOn) : c("bookTimePackNoEnd")} />
        {pack.coming.length > 0 && <Row label={c("bookTimePackComing")} value={pack.coming.map((iso) => answerByText(iso, zone)).join(" · ")} />}
        <div className="fm-track-total">
          <span className="fm-track-mono">{c("bookTimePackLeft")}</span>
          <strong translate="no">{c("bookTimePackLeftValue", { left: pack.left, visits: pack.visits })}</strong>
        </div>
        <div className="fm-book-pack-meter" aria-hidden="true">
          {Array.from({ length: pack.visits }, (_, i) => <span key={i} data-used={i >= pack.left || undefined} />)}
        </div>
      </div>
      {!!pack.activity?.length && (
        <details className="fm-track-card p-6 sm:p-8">
          <summary className="cursor-pointer fm-track-mono min-h-[44px]">{c("bookTimePackActivity")}</summary>
          <ol className="space-y-3">
            {pack.activity.map(({ start, outcome }, i) => (
              <li className="flex flex-wrap justify-between gap-2" key={start + i}>
                <time dateTime={start}>{new Date(start).toLocaleString(bookingLocale().locale, { timeZone: zone, dateStyle: "medium", timeStyle: "short" })} · {zoneName(zone)}</time>
                <strong>{c(outcome === "returned" ? "bookTimePackReturned" : outcome === "retained" ? "bookTimePackRetained" : "bookTimePackCreditUsed")}</strong>
              </li>
            ))}
          </ol>
        </details>
      )}
      {pack.status === "held" && (
        <HeldRefresh load={load} c={c} />
      )}
      {usable && (
        <Link to={`/book?service=${encodeURIComponent(pack.serviceId)}&usepack=${encodeURIComponent(code)}`} className="fm-track-btn">
          <CalendarPlus size={16} aria-hidden="true" /> {c("bookTimePackBookVisit")}
        </Link>
      )}
    </div>
  );
}

function Intro({ c, children }: { c: Copy; children: React.ReactNode }) {
  return (
    <div>
      <div {...regionProps("bookingsIntro")} className="mb-8">
        <p className="fm-track-mono mb-3">{c("bookTimeEyebrow")}</p>
        <h1 className="fm-track-display text-5xl sm:text-6xl">{c("bookTimeTitle")}</h1>
        <p className="mt-4 text-base leading-7 fm-muted">{c("bookTimeSubtitle")}</p>
      </div>
      {children}
    </div>
  );
}

function Loading({ c }: { c: Copy }) {
  return <p role="status" className="fm-book-empty fm-track-mono"><Loader2 size={16} className="animate-spin inline-block" aria-hidden="true" /> {c("bookTimeLoading")}</p>;
}

/** The chosen service's line under its heading: length, price (after a discount code, or "Paid with your pack"), place. */
/** A service's lengths for its listing: "45 min", or "45 min – 1 hr 30 min" when it comes in several. */
function lengthsText(s: BookingServiceView): string {
  const all = (s.lengths?.length || 0) >= 2 ? s.lengths!.map((l) => l.minutes) : [s.minutes];
  const lo = Math.min(...all), hi = Math.max(...all);
  return lo === hi ? shownLength(lo, s.lengthAtLeast) : `${lengthText(lo)} – ${shownLength(hi, s.lengthAtLeast)}`;
}

/** What a client should know before picking a service: first-visit price, class minimum, course, how and when it's paid, packs. */
function serviceNotes(s: BookingServiceView, currency: string, c: Copy): string[] {
  return [
    s.introPriceMinor && s.introPriceMinor < s.priceMinor ? c("bookTimeIntroPrice", { price: moneyText(s.introPriceMinor, currency) }) : "",
    s.minPlaces ? c("bookTimeClassMinimum", { count: s.minPlaces }) : "",
    s.courseStarts?.length ? (s.joining ? c("bookTimeCourseLate", { count: s.courseStarts.length, of: s.joining.of }) : c("bookTimeCourseCount", { count: s.courseStarts.length })) : "",
    s.priceMinor > 0 && !paysUpFront(s) ? c("bookTimePayAtShop") : "",
    takesDeposit(s) ? depositNote(s, currency, c) : "",
    s.holdCard ? c("bookTimeCardNote", { fee: moneyText(s.lateFeeMinor || 0, currency) }) : "",
    s.packVisits ? `${c("bookTimePackOffer", { visits: s.packVisits, price: `${moneyText(s.packPriceMinor || 0, currency)}${s.taxMinor ? ` ${c("bookTimePlusTax")}` : ""}` })}${s.packAnyClass ? ` · ${c("bookTimePackAnyClass")}` : ""}` : "",
  ].filter(Boolean);
}

/**
 * A service's own page (Booking menu plan, part 3): its big photo, the whole description, its lengths and add-ons, how it
 * is paid and the cancel rule, then Choose a time. Display only: the times step and the server decide the rest.
 */
function ServiceAbout({ service: s, people, cancelHours, currency, c, headingRef, onChoose }: { service: BookingServiceView; people: BookingPerson[]; cancelHours?: number; currency: string; c: Copy;
  headingRef: React.RefObject<HTMLHeadingElement | null>; onChoose: () => void }) {
  const shown = cardPrice(s, people);
  const price = shown.varies ? c("bookTimePriceVaries") : shown.from && shown.minor > 0 ? c("bookTimeFromPrice", { price: moneyText(shown.minor, currency) }) : shown.minor > 0 ? moneyText(shown.minor, currency) : c("bookTimeFree");
  const free = s.priceMinor <= 0;
  const lengths = (s.lengths?.length || 0) >= 2 ? s.lengths! : [];
  const terms = [...serviceNotes(s, currency, c), s.approval ? c("bookTimeRequestNote") : "", typeof cancelHours === "number" ? c("bookTimeCancelRule", { hours: cancelHours }) : ""].filter(Boolean);
  return (
    <article {...regionProps("bookingsServices")} className="fm-book-about" data-photo={s.photo ? "true" : undefined}>
      {s.photo && <img className="fm-book-about-photo" src={s.photo} alt="" decoding="async" />}
      <div className="fm-book-about-text">
        <h1 ref={headingRef} tabIndex={-1} className="fm-book-about-title outline-none">{s.name}</h1>
        <p className="fm-book-about-meta" translate="no">
          {[`${price}${s.taxMinor && shown.minor > 0 && !shown.varies ? ` ${c("bookTimePlusTax")}` : ""}`, lengthsText(s), (s.places || 1) > 1 ? c("bookTimeClassSize", { count: s.places! }) : "", s.atClient ? c("bookTimeAtYourPlace") : s.location || ""].filter(Boolean).join(" · ")}
        </p>
        {s.description && <p className="fm-book-about-desc">{s.description}</p>}
        {lengths.length > 0 && (
          <section className="fm-book-about-part">
            <h2 className="fm-track-mono">{c("bookTimeLengthHeading")}</h2>
            <ul>{lengths.map((l) => <li key={l.id}><span>{l.name || lengthText(l.minutes)}</span><span translate="no">{[l.name ? lengthText(l.minutes) : "", free ? "" : moneyText(l.priceMinor, currency)].filter(Boolean).join(" · ")}</span></li>)}</ul>
          </section>
        )}
        {!!s.extras?.length && (
          <section className="fm-book-about-part">
            <h2 className="fm-track-mono">{c("bookTimeExtras")}</h2>
            <ul>{s.extras.map((x) => <li key={x.id}><span>{x.name}</span><span translate="no">{[x.minutes ? `+${lengthText(x.minutes)}` : "", !free && x.priceMinor ? `+${moneyText(x.priceMinor, currency)}` : ""].filter(Boolean).join(" · ")}</span></li>)}</ul>
          </section>
        )}
        {terms.length > 0 && (
          <section className="fm-book-about-part">
            <h2 className="fm-track-mono">{c("bookTimeGoodToKnow")}</h2>
            <ul className="fm-book-about-terms">{terms.map((t) => <li key={t} translate="no">{t}</li>)}</ul>
          </section>
        )}
        <div className="fm-book-about-actions">
          <button type="button" className="fm-track-btn" onClick={onChoose}>{c("bookTimeChooseTime")}</button>
        </div>
      </div>
    </article>
  );
}

/** The deposit line: what is taken now and what is left, or "the rest" when the price is set at the visit. */
function depositNote(s: BookingServiceView, currency: string, c: Copy, addTax = true): string {
  const p = addTax ? withTax(s) : s;
  const deposit = moneyText(upFrontMinor(p), currency);
  return s.priceShown === "varies" ? c("bookTimeDepositVaries", { deposit }) : c("bookTimeDepositNote", { deposit, rest: moneyText(p.priceMinor - upFrontMinor(p), currency) });
}

function ServiceMeta({ service, currency, c, paidWith = "" }: { service: BookingServiceView; currency: string; c: Copy; paidWith?: string }) {
  const varies = service.priceShown === "varies" && service.priceMinor > 0;
  return (
    <p className="mt-4 fm-book-meta fm-track-mono">
      <span><Clock size={12} aria-hidden="true" /> {shownLength(service.minutes, service.lengthAtLeast)}</span>
      <span translate="no">{paidWith || (varies ? c("bookTimePriceVaries") : service.priceMinor > 0 ? (service.priceShown === "from" ? c("bookTimeFromPrice", { price: moneyText(service.priceMinor, currency) }) : moneyText(service.priceMinor, currency)) : c("bookTimeFree"))}{!paidWith && !varies && !!service.taxMinor && service.priceMinor > 0 && <> {c("bookTimePlusTax")}</>}</span>
      {(service.atClient || service.location) && <span><MapPin size={12} aria-hidden="true" /> {service.atClient ? c("bookTimeAtYourPlace") : service.location}</span>}
      {(service.places || 1) > 1 && <span><Users size={12} aria-hidden="true" /> {c("bookTimeClassSize", { count: service.places! })}</span>}
      {service.approval && <span>{c("bookTimeRequestTag")}</span>}
    </p>
  );
}

function Field({ id, label, problem, children }: { id: string; label: string; problem?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="fm-track-mono block">{label}</label>
      {children}
      {problem && <p id={`${id}-err`} className="fm-book-error">{problem}</p>}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return <div className="fm-track-row"><span className="fm-track-mono">{label}</span><span className="text-right">{value}</span></div>;
}

// ── The day and time picker (new bookings and Change time) ─────────────────────────────────────────────────────────

function TimePicker({ serviceId, extras = [], also = [], length = "", staffId = "", guests = 1, locationId = "", zone, clock, today, lastDay, picked, onPick, c, waitlist = false, startDay = "", offer }: {
  serviceId: string; /** Add-ons ticked: they lengthen the visit, so fewer late times fit. */ extras?: string[];
  /** More services in the same visit, back to back (plan 4, 2.1): only times where they all fit. */ also?: VisitPick[];
  /** The length chosen of a service offered in several (plan 4, 2.2). */ length?: string;
  /** Only this person's free times ("" = anyone free). */ staffId?: string;
  /** Party size (plan 5, phase 4). */ guests?: number;
  /** Selected location ID (plan 5, phase 6). */ locationId?: string; zone: string;
  /** An online visit from another time zone (plan 4, 2.9): the clock shown and the switch between the two. */ clock?: { view: string; mine: string; onSwitch: () => void };
  today: string; lastDay: string; picked: string; onPick: (iso: string) => void; c: Copy;
  /** A place held for this person from the waiting list: the server shows it as free to them only. */
  offer?: { offer: string; offerKey: string };
  /** New bookings only: full class times and booked-up days offer the waiting list. */
  waitlist?: boolean; startDay?: string;
}) {
  const view = clock?.view || zone;
  const [from, setFrom] = useState(startDay || today);
  // The waiting list: a class's full times by day, the booked-up days, and what the form on screen is for.
  const [full, setFull] = useState<Record<string, string[]>>({});
  const [fullDays, setFullDays] = useState<string[]>([]);
  const [waitFor, setWaitFor] = useState<{ day: string; start?: string } | null>(null);
  const [waitNote, setWaitNote] = useState("");
  const [times, setTimes] = useState<Record<string, string[]> | null>(null);
  // A group class: how many places each time still has.
  const [left, setLeft] = useState<Record<string, number>>({});
  const [failed, setFailed] = useState(false);
  const [day, setDay] = useState(startDay);
  const [attempt, setAttempt] = useState(0);
  // The held place's start and how long it is held, once the server confirms it is still theirs.
  const [held, setHeld] = useState<{ start: string; until: string } | null>(null);
  const [nextAvail, setNextAvail] = useState<{ day: string; start: string } | null>(null);
  const days = pageDays(from, lastDay);

  useEffect(() => {
    let cancelled = false;
    setTimes(null);
    setFailed(false);
    setNextAvail(null);
    ask("bookingTimes", { serviceId, from, days: days.length || 1, ...(extras.length ? { extras } : {}), ...(also.length ? { also } : {}), ...(length ? { length } : {}), ...(staffId ? { staffId } : {}), ...(guests > 1 ? { guests } : {}), ...(locationId ? { locationId } : {}), ...(offer || {}) }).then((answer) => {
      if (cancelled) return;
      const got = (answer.days || {}) as Record<string, string[]>;
      const hold = (answer.held || null) as { start: string; until: string } | null;
      setHeld((current) => current || hold);
      // Their held place starts out chosen.
      if (hold && !picked) onPick(hold.start);
      setTimes(got);
      setLeft((answer.left || {}) as Record<string, number>);
      const gone = (waitlist ? answer.full || {} : {}) as Record<string, string[]>;
      const booked = (waitlist ? answer.fullDays || [] : []) as string[];
      setFull(gone);
      setFullDays(booked);
      setDay((current) => (current && days.includes(current) && ((got[current] || []).length || (gone[current] || []).length || booked.includes(current)) ? current : firstOpenDay(days, got)));
    }).catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, [serviceId, extras.join(","), also.map((a) => `${a.serviceId}:${a.staffId}`).join(","), length, staffId, guests, locationId, from, attempt]);

  const back = pageStep(from, today, lastDay, -1);
  const next = pageStep(from, today, lastDay, 1);
  const dayTimes = times?.[day] || [];
  const dayFull = full[day] || [];
  const shown = dayFull.length ? [...dayTimes, ...dayFull].sort() : dayTimes;
  const pageEmpty = !!times && days.every((d) => !(times[d] || []).length && !(full[d] || []).length && !fullDays.includes(d));
  useEffect(() => {
    if (!times || failed || (pageEmpty ? false : shown.length > 0)) { setNextAvail(null); return; }
    let cancelled = false;
    ask("bookingNextAvailable", { serviceId, from: day || from, ...(extras.length ? { extras } : {}), ...(also.length ? { also } : {}), ...(length ? { length } : {}), ...(staffId ? { staffId } : {}), ...(guests > 1 ? { guests } : {}), ...(locationId ? { locationId } : {}) })
      .then((a) => { if (!cancelled && a.found && a.day && a.start) setNextAvail({ day: a.day, start: a.start }); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [times, failed, pageEmpty, shown.length, serviceId, day, from, staffId, guests]);
  const waitForm = waitFor && (
    <WaitForm key={waitFor.start || waitFor.day} serviceId={serviceId} wait={waitFor} zone={zone} c={c} onClose={() => setWaitFor(null)}
      onOpen={() => { setWaitFor(null); setWaitNote(c("bookTimeWaitOpen")); setAttempt((n) => n + 1); }} />
  );

  return (
    <div>
      <div className="fm-book-bar">
        <button type="button" className="fm-book-arrow" disabled={!back} aria-label={c("bookTimeEarlier")} onClick={() => back && setFrom(back)}><ChevronLeft size={18} aria-hidden="true" /></button>
        <p className="fm-track-mono" aria-live="polite">{monthLabel(days)}</p>
        <button type="button" className="fm-book-arrow" disabled={!next} aria-label={c("bookTimeLater")} onClick={() => next && setFrom(next)}><ChevronRight size={18} aria-hidden="true" /></button>
      </div>
      <div className="fm-book-days" role="group" aria-label={c("bookTimeStepTime")}>
        {days.map((d) => {
          const parts = dayParts(d);
          const empty = !!times && !(times[d] || []).length && !(full[d] || []).length && !fullDays.includes(d);
          return (
            <button key={d} type="button" className="fm-book-day" aria-pressed={d === day} data-empty={empty || undefined}
              aria-label={`${parts.weekday} ${parts.date} ${parts.month}`} onClick={() => { setDay(d); setWaitFor(null); setWaitNote(""); }}>
              <span aria-hidden="true">{parts.weekday}</span><strong aria-hidden="true">{parts.date}</strong><span aria-hidden="true">{parts.month}</span>
            </button>
          );
        })}
      </div>
      {held && (
        <div {...regionProps("bookingsNotice")} className="fm-track-notice mb-6" role="status">
          <p>{c("bookTimeHeldNote", { time: slotText(held.start, view, zone), until: slotText(held.until, view, zone) })}</p>
        </div>
      )}
      {failed ? (
        <div className="fm-track-notice mb-6" data-tone="danger" role="alert">
          <p>{c("bookTimeLoadError")}</p>
          <button type="button" className="fm-track-btn fm-track-btn-ghost" onClick={() => setAttempt((n) => n + 1)}>{c("bookTimeRetry")}</button>
        </div>
      ) : !times ? <Loading c={c} /> : pageEmpty ? (
        <div className="fm-book-empty">
          <p className="mb-4">{c("bookTimeNoTimesPage")}</p>
          <div className="flex flex-wrap justify-center gap-2">
            {nextAvail && (
              <button type="button" className="fm-track-btn" onClick={() => { setFrom(nextAvail.day); setDay(nextAvail.day); onPick(nextAvail.start); }}>
                {c("bookTimeNextAvailable", { day: longDayText(nextAvail.day), time: slotText(nextAvail.start, view, zone) })}
              </button>
            )}
            {next && <button type="button" className="fm-track-btn fm-track-btn-ghost" onClick={() => setFrom(next)}>{c("bookTimeShowLater")}</button>}
          </div>
        </div>
      ) : !shown.length && fullDays.includes(day) ? (
        waitForm || (
          <div className="fm-book-empty">
            <p className="mb-4">{c("bookTimeDayFull")}</p>
            <button type="button" className="fm-track-btn fm-track-btn-ghost" onClick={() => setWaitFor({ day })}>{c("bookTimeWaitDay")}</button>
          </div>
        )
      ) : !shown.length ? (
        <div className="fm-book-empty">
          <p className="fm-muted mb-3">{c("bookTimeNoTimesDay")}</p>
          {nextAvail && (
            <button type="button" className="fm-track-btn fm-track-btn-ghost" onClick={() => { setFrom(nextAvail.day); setDay(nextAvail.day); onPick(nextAvail.start); }}>
              {c("bookTimeNextAvailable", { day: longDayText(nextAvail.day), time: slotText(nextAvail.start, view, zone) })}
            </button>
          )}
        </div>
      ) : (
        groupTimes(shown, view).map((g) => (
          <div key={g.group}>
            <p className="fm-track-mono fm-book-group">{c(g.group === "morning" ? "bookTimeMorning" : g.group === "afternoon" ? "bookTimeAfternoon" : "bookTimeEvening")}</p>
            <div className="fm-book-times">
              {g.times.map((t) => dayFull.includes(t) ? (
                <button key={t} type="button" className="fm-book-time" data-full aria-pressed={waitFor?.start === t}
                  aria-label={`${slotText(t, view, zone)}, ${c("bookTimeFull")}. ${c("bookTimeWaitTitle")}`} onClick={() => { setWaitNote(""); setWaitFor({ day, start: t }); }}>
                  <span translate="no">{slotText(t, view, zone)}</span>
                  <small>{c("bookTimeFull")}</small>
                </button>
              ) : (
                <button key={t} type="button" className="fm-book-time" aria-pressed={t === picked} onClick={() => onPick(t)}>
                  <span translate="no">{slotText(t, view, zone)}</span>
                  {left[t] > 0 && <small data-last={left[t] === 1 || undefined}>{left[t] === 1 ? c("bookTimeLastPlace") : c("bookTimePlacesLeft", { count: left[t] })}</small>}
                </button>
              ))}
            </div>
          </div>
        ))
      )}
      {shown.length > 0 && waitForm}
      {waitNote && <div className="fm-track-notice mb-6" role="status"><p>{waitNote}</p></div>}
      <p className="fm-track-mono mb-6">{c("bookTimeZone", { zone: zoneName(view) })}
        {clock && (<>{" "}<button type="button" className="fm-track-link fm-track-mono bg-transparent border-0 p-0 cursor-pointer underline underline-offset-2" onClick={clock.onSwitch}>
          {clock.view === zone ? c("bookTimeZoneMine", { zone: zoneName(clock.mine) }) : c("bookTimeZoneShop", { zone: zoneName(zone) })}
        </button></>)}
      </p>
    </div>
  );
}

/** The waiting list form: a name and an email, for one full class time or one booked-up day. Nothing is held. */
function WaitForm({ serviceId, wait, zone, c, onClose, onOpen }: {
  serviceId: string; wait: { day: string; start?: string }; zone: string; c: Copy; onClose: () => void; onOpen: () => void;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [problems, setProblems] = useState<{ name?: string; email?: string }>({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const longDay = new Date(`${wait.day}T12:00:00Z`).toLocaleDateString(bookingLocale().locale, { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" });
  const when = wait.start ? `${longDay}, ${timeText(wait.start, zone)}` : longDay;

  if (done) return <div className="fm-track-notice mb-6" role="status"><p>{c("bookTimeWaitDone")}</p></div>;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const found = { ...(name.trim() ? {} : { name: c("bookTimeNeedName") }), ...(EMAIL.test(email.trim()) ? {} : { email: c("bookTimeWaitNeedEmail") }) };
    setProblems(found);
    if (found.name || found.email) { document.getElementById(found.name ? "bt-wait-name" : "bt-wait-email")?.focus(); return; }
    setBusy(true);
    setError("");
    try {
      await ask("bookingWait", { serviceId, name, email, ...(wait.start ? { start: wait.start } : { day: wait.day }) });
      setDone(true);
    } catch (err: any) {
      setBusy(false);
      if (err?.code === "open") { onOpen(); return; }
      setError(c(err?.code === "wait_full" ? "bookTimeWaitFull" : "bookTimeWaitError"));
    }
  };

  return (
    <form className="fm-book-wait" onSubmit={submit} noValidate aria-labelledby="bt-wait-title">
      <h2 id="bt-wait-title">{c("bookTimeWaitTitle")}</h2>
      <p className="fm-muted">{c("bookTimeWaitNote", { when })}</p>
      <div className="fm-book-wait-fields">
        <Field id="bt-wait-name" label={c("bookTimeName")} problem={problems.name}>
          <input id="bt-wait-name" className="fm-track-input" autoComplete="name" value={name} maxLength={100}
            aria-invalid={!!problems.name} aria-describedby={problems.name ? "bt-wait-name-err" : undefined} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field id="bt-wait-email" label={c("bookTimeEmail")} problem={problems.email}>
          <input id="bt-wait-email" type="email" className="fm-track-input" autoComplete="email" value={email} maxLength={320}
            aria-invalid={!!problems.email} aria-describedby={problems.email ? "bt-wait-email-err" : undefined} onChange={(e) => setEmail(e.target.value)} />
        </Field>
      </div>
      {error && <p className="fm-book-error" role="alert">{error}</p>}
      <div className="fm-book-actions">
        <button type="submit" className="fm-track-btn" disabled={busy}>{c("bookTimeWaitSend")}</button>
        <button type="button" className="fm-track-link" onClick={onClose}>{c("bookTimeWaitCancel")}</button>
      </div>
    </form>
  );
}

// ── Tips ───────────────────────────────────────────────────────────────────────────────────────────────────────────

/** The tip choices: each share of the price with its amount, no tip (when paying what's left too), or a typed amount. */
function TipPicker({ pick, onPick, percents, priceMinor, currency, limitMinor, optional, tipMinor, c }: {
  pick: TipPick; onPick: (p: TipPick) => void; percents: number[]; priceMinor: number; currency: string; limitMinor: number; optional: boolean; tipMinor: number; c: Copy;
}) {
  const other = pick.kind === "other";
  const bad = other && pick.text.trim() !== "" && !tipOk(tipMinor, limitMinor, true);
  return (
    <fieldset {...regionProps("bookingsTip")} className="space-y-3">
      <legend className="fm-track-mono mb-3">{c("bookTimeTipTitle")}</legend>
      <div className="fm-book-times fm-book-tips" translate="no">
        {percents.map((percent) => (
          <button key={percent} type="button" className="fm-book-time" aria-pressed={pick.kind === "percent" && pick.percent === percent} onClick={() => onPick({ kind: "percent", percent })}>
            {percent}%<small>{moneyText(Math.round((priceMinor * percent) / 100), currency)}</small>
          </button>
        ))}
        {optional && <button type="button" className="fm-book-time" aria-pressed={pick.kind === "none"} onClick={() => onPick({ kind: "none" })}>{c("bookTimeTipNone")}</button>}
        <button type="button" className="fm-book-time" aria-pressed={other} onClick={() => onPick({ kind: "other", text: other ? pick.text : "" })}>{c("bookTimeTipOther")}</button>
      </div>
      {other && (
        <label className="block">
          <span className="fm-track-mono mb-2 block">{c("bookTimeTipAmount")}</span>
          <input className="fm-track-input" inputMode="decimal" autoFocus value={pick.text} aria-invalid={bad || undefined} aria-describedby={bad ? "bt-tip-limit" : undefined}
            onChange={(e) => onPick({ kind: "other", text: e.target.value.replace(/[^\d.]/g, "") })} />
          {bad && <span id="bt-tip-limit" className="mt-2 block text-sm" role="alert">{c("bookTimeTipLimit", { min: moneyText(50, currency), max: moneyText(limitMinor, currency) })}</span>}
        </label>
      )}
    </fieldset>
  );
}

/** "How was your visit?": stars and a few words, once per kept visit; the shop approves it before it shows. */
function ReviewBox({ id, manageKey, booking, onDone, c }: { id: string; manageKey: string; booking: BookingView; onDone: (b: BookingView) => void; c: Copy }) {
  const [rating, setRating] = useState(0);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  // The emailed link ends in #review: bring the box into view once it is drawn.
  useEffect(() => {
    if (typeof window !== "undefined" && window.location.hash === "#review") document.getElementById("review")?.scrollIntoView({ block: "start" });
  }, []);
  if (booking.reviewed) {
    return (
      <div {...regionProps("bookingsReview")} id="review" className="fm-track-card p-6 sm:p-8" role="status">
        <p className="fm-track-mono mb-2">{c("bookTimeReviewTitle")}</p>
        <p className="text-base leading-7">{sent ? c("bookTimeReviewThanks") : c("bookTimeReviewDone")}</p>
      </div>
    );
  }
  const send = async () => {
    if (!rating) { setError(c("bookTimeReviewNeedStars")); return; }
    if (body.trim().length < 3) { setError(c("bookTimeReviewNeedWords")); return; }
    setBusy(true);
    setError("");
    try {
      const answer = await ask("bookingReview", { id, key: manageKey, rating, body });
      setSent(true);
      if (answer?.booking) onDone(answer.booking);
    } catch (err: any) {
      if (err?.code === "reviewed") { setSent(true); onDone({ ...booking, canReview: false, reviewed: true }); }
      else setError(c("bookTimeError"));
    } finally {
      setBusy(false);
    }
  };
  return (
    <form {...regionProps("bookingsReview")} id="review" className="fm-track-card p-6 sm:p-8 space-y-5" onSubmit={(e) => { e.preventDefault(); void send(); }} noValidate>
      <div>
        <h2 className="fm-track-display text-3xl">{c("bookTimeReviewTitle")}</h2>
        <p className="mt-2 text-sm leading-6 fm-muted">{c("bookTimeReviewText")}</p>
      </div>
      <fieldset>
        <legend className="fm-track-mono mb-3">{c("bookTimeReviewStars")}</legend>
        <div className="fm-book-stars" role="radiogroup" aria-label={c("bookTimeReviewStars")}>
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={c("bookTimeReviewStar", { count: n })}
              className="fm-book-star" data-on={n <= rating || undefined} onClick={() => { setRating(n); setError(""); }}>
              <Star size={28} aria-hidden="true" />
            </button>
          ))}
        </div>
      </fieldset>
      <label className="block">
        <span className="fm-track-mono mb-2 block">{c("bookTimeReviewWords")}</span>
        <textarea className="fm-track-input" rows={4} maxLength={2000} value={body} onChange={(e) => { setBody(e.target.value); setError(""); }} />
      </label>
      {error && <p className="text-sm" role="alert">{error}</p>}
      <button type="submit" className="fm-track-btn" disabled={busy}>
        {busy && <Loader2 size={16} className="animate-spin" aria-hidden="true" />} {c("bookTimeReviewSend")}
      </button>
    </form>
  );
}

// ── An existing booking (the emailed link) ─────────────────────────────────────────────────────────────────────────

/** The booking's check-in code, as letters and as a QR code the shop's till scans. */
function CheckInCode({ code, c }: { code: string; c: Copy }) {
  const [picture, setPicture] = useState("");
  useEffect(() => {
    let live = true;
    void import("qrcode-generator").then(({ default: qrcode }) => {
      const qr = qrcode(0, "M");
      qr.addData(code);
      qr.make();
      if (live) setPicture(qr.createDataURL(6, 3));
    }).catch(() => { /* the letters below still work */ });
    return () => { live = false; };
  }, [code]);
  return (
    <div className="fm-book-checkin" data-check-in>
      {picture ? <img className="fm-book-checkin-qr" src={picture} alt={c("bookTimeCheckInQr")} width={150} height={150} /> : <span className="fm-book-checkin-qr" aria-hidden="true" />}
      <div>
        <p className="fm-track-mono">{c("bookTimeCheckInLabel")}</p>
        <p className="fm-book-checkin-code" translate="no">{code}</p>
        <p className="text-sm leading-6 fm-muted">{c("bookTimeCheckInText")}</p>
      </div>
    </div>
  );
}

/** The shop's form before the first visit: its words, its questions, a typed name and a tick. Signed once per client. */
function FirstVisitForm({ form, left = 1, id, manageKey, onSigned, c }: {
  form: NonNullable<BookingView["form"]>; left?: number; id: string; manageKey: string; onSigned: (b: BookingView) => void; c: Copy;
}) {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [name, setName] = useState("");
  const [agree, setAgree] = useState(false);
  const [problems, setProblems] = useState<{ name?: string; agree?: string; answers?: Record<string, string> }>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const sign = async (e: FormEvent) => {
    e.preventDefault();
    const missing = Object.fromEntries(form.questions.filter((q) => q.required && !(answers[q.id] || "").trim()).map((q) => [q.id, c("bookTimeNeedAnswer")]));
    const found = { ...(name.trim() ? {} : { name: c("bookTimeFormNeedName") }), ...(agree ? {} : { agree: c("bookTimeFormNeedAgree") }), ...(Object.keys(missing).length ? { answers: missing } : {}) };
    setProblems(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    setError("");
    try {
      onSigned((await ask("bookingForm", { id, key: manageKey, ...(form.id ? { formId: form.id } : {}), signedName: name.trim(), agree: true, answers })).booking);
    } catch (err: any) {
      setError(err?.message || c("bookTimeError"));
    } finally {
      setBusy(false);
    }
  };
  return (
    <form {...regionProps("bookingsIntake")} className="fm-track-card p-5 sm:p-8 space-y-5" onSubmit={(e) => void sign(e)} noValidate>
      <div className="space-y-2">
        {left > 1 && <p className="fm-track-mono text-xs uppercase tracking-wide">{c("bookTimeFormsLeft", { count: left })}</p>}
        <h2 className="fm-track-display text-3xl">{form.title}</h2>
        <p className="text-sm leading-6 fm-muted">{c(form.renew ? "bookTimeFormRenew" : "bookTimeFormIntro")}</p>
      </div>
      {form.text && <div className="fm-book-form-text">{form.text}</div>}
      {form.questions.map((q) => {
        const qid = `bt-f-${q.id}`;
        const problem = problems.answers?.[q.id];
        const props = { id: qid, className: "fm-track-input", value: answers[q.id] || "", "aria-invalid": !!problem, "aria-required": q.required, "aria-describedby": problem ? `${qid}-err` : undefined };
        return (
          <Field key={q.id} id={qid} label={q.required ? q.label : `${q.label} ${c("bookTimeOptional")}`} problem={problem}>
            {q.long
              ? <textarea {...props} maxLength={1000} onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })} />
              : <input {...props} maxLength={200} onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })} />}
          </Field>
        );
      })}
      <Field id="bt-f-name" label={c("bookTimeFormName")} problem={problems.name}>
        <input id="bt-f-name" className="fm-track-input" autoComplete="name" value={name} maxLength={100} aria-invalid={!!problems.name} aria-describedby={problems.name ? "bt-f-name-err" : undefined} onChange={(e) => { setName(e.target.value); setProblems((p) => ({ ...p, name: undefined })); }} />
      </Field>
      <label className="fm-book-extra">
        <input type="checkbox" checked={agree} aria-invalid={!!problems.agree} onChange={(e) => { setAgree(e.target.checked); setProblems((p) => ({ ...p, agree: undefined })); }} />
        <span>{c("bookTimeFormAgree")}</span>
        {problems.agree && <span className="fm-book-error w-full" role="alert">{problems.agree}</span>}
      </label>
      {error && <div className="fm-track-notice" data-tone="danger" role="alert"><p>{error}</p></div>}
      <button type="submit" className="fm-track-btn" disabled={busy}>{busy && <Loader2 size={16} className="animate-spin" aria-hidden="true" />} {c("bookTimeFormSign")}</button>
    </form>
  );
}

/** An earlier time held for a booking: the time, the booking it would replace, and one button that moves it. */
function EarlierOffer({ id, ekey, c }: { id: string; ekey: string; c: Copy }) {
  const [offer, setOffer] = useState<EarlierOfferView | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "gone" | "failed">("loading");
  const [busy, setBusy] = useState(false);
  const zone = shopTimeZone();
  const load = () => {
    setState("loading");
    ask("bookingEarlierView", { id, ekey }).then((a) => { setOffer(a.offer); setState("ready"); })
      .catch((err: any) => setState(err?.status === 404 ? "gone" : "failed"));
  };
  useEffect(load, [id, ekey]);
  const take = async () => {
    setBusy(true);
    try {
      setOffer((await ask("bookingEarlierTake", { id, ekey })).offer);
    } catch (err: any) {
      setState(err?.status === 404 || err?.code === "taken" ? "gone" : "failed");
    } finally {
      setBusy(false);
    }
  };
  const when = (start: string, minutes: number) => bookingRange(start, new Date(Date.parse(start) + minutes * 60_000).toISOString(), zone);
  if (state === "loading") return <Loading c={c} />;
  if (state === "failed") {
    return (
      <div className="fm-track-notice" data-tone="danger" role="alert">
        <p>{c("bookTimeLoadError")}</p>
        <button type="button" className="fm-track-btn fm-track-btn-ghost" onClick={load}>{c("bookTimeRetry")}</button>
      </div>
    );
  }
  return (
    <div {...regionProps("bookingsEarlierOffer")} className="space-y-6">
      <h1 className="fm-track-display text-4xl sm:text-5xl">{c("bookTimeSoonerTitle")}</h1>
      {state === "gone" || !offer ? (
        <div className="fm-track-notice" data-tone="warning" role="status"><p>{c("bookTimeSoonerGone")}</p></div>
      ) : offer.taken ? (
        <div className="fm-track-notice" data-tone="success" role="status"><p>{c("bookTimeSoonerTaken", { when: when(offer.start, offer.minutes) })}</p></div>
      ) : (
        <div className="fm-track-card p-5 sm:p-8 space-y-4">
          <p className="fm-track-mono">{offer.serviceName}{offer.staffName ? ` · ${offer.staffName}` : ""}</p>
          <p className="text-xl font-bold" translate="no">{c("bookTimeSoonerNew", { when: when(offer.offerStart || offer.start, offer.minutes) })}</p>
          <p className="fm-muted" translate="no">{c("bookTimeSoonerNow", { when: when(offer.start, offer.minutes) })}</p>
          {offer.offerUntil && <p className="text-sm leading-6 fm-muted">{c("bookTimeSoonerHeld", { time: timeText(offer.offerUntil, zone) })}</p>}
          <button type="button" className="fm-track-btn" disabled={busy} onClick={() => void take()}>
            {busy && <Loader2 size={16} className="animate-spin" aria-hidden="true" />} {c("bookTimeSoonerTake")}
          </button>
        </div>
      )}
      <Link to="/book" className="fm-track-link fm-track-mono"><CalendarPlus size={14} aria-hidden="true" /> {c("bookTimeAnother")}</Link>
    </div>
  );
}

function ManageBooking({ id, manageKey, confirmAsked = false, c }: { id: string; manageKey: string; confirmAsked?: boolean; c: Copy }) {
  const embedded = useContext(Embedded);
  const [booking, setBooking] = useState<BookingView | null>(null);
  const [info, setInfo] = useState<BookingInfo | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "missing" | "failed">("loading");
  const [mode, setMode] = useState<"view" | "move" | "cancel">("view");
  const [newStart, setNewStart] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [tipPick, setTipPick] = useState<TipPick>({ kind: "none" });
  // A standing appointment: every visit of it, this one marked (sent with the booking by the server).
  const [runVisits, setRunVisits] = useState<RunVisit[]>([]);
  // Loyalty points (plan 4, 5.5): the client's balance, sent with the booking while the shop gives points.
  const [points, setPoints] = useState<{ points: number; toNext: number; rewardMinor: number } | null>(null);
  // The reminder's "Yes, I'll be there" button: confirmed once, as soon as the booking is shown.
  const confirmTried = useRef(false);

  const load = (quiet = false) => {
    if (!quiet) setState("loading");
    return ask("bookingView", { id, key: manageKey }).then((answer) => {
      setBooking(answer.booking || null);
      setRunVisits(answer.runVisits || []);
      setPoints(answer.points || null);
      setState(answer.booking ? "ready" : "missing");
    }).catch((err: any) => {
      if (err?.status === 404) setState("missing");
      else if (quiet) return false;
      else setState("failed");
    });
  };
  // A tip on its own starts on the middle choice; with what's left to pay it starts on no tip.
  useEffect(() => {
    const percents = booking?.tipPercents || [];
    if (booking?.canTip && percents.length) setTipPick({ kind: "percent", percent: percents[Math.floor((percents.length - 1) / 2)] });
  }, [booking?.canTip, (booking?.tipPercents || []).join(",")]);
  useEffect(() => { void load(); ask("bookingInfo").then((a) => setInfo(a as BookingInfo)).catch(() => setInfo({ on: false })); }, [id, manageKey]);

  // Came from the reminder's "Yes, I'll be there" button: say so once the booking is in.
  useEffect(() => {
    if (!confirmAsked || confirmTried.current || !booking?.askConfirm) return;
    confirmTried.current = true;
    ask("bookingConfirm", { id, key: manageKey }).then((answer) => answer?.booking && setBooking(answer.booking)).catch(() => setError(c("bookTimeConfirmError")));
  }, [confirmAsked, booking?.askConfirm]);

  if (state === "loading") return <Loading c={c} />;
  if (state === "failed") {
    return (
      <div className="fm-track-notice" data-tone="danger" role="alert">
        <p>{c("bookTimeLoadError")}</p>
        <button type="button" className="fm-track-btn fm-track-btn-ghost" onClick={() => void load()}>{c("bookTimeRetry")}</button>
      </div>
    );
  }
  if (state === "missing" || !booking) {
    return (
      <div className="space-y-6">
        <div className="fm-track-notice" data-tone="danger" role="alert"><p>{c("bookTimeMissing")}</p></div>
        <Link to="/book" className="fm-track-link fm-track-mono"><CalendarPlus size={14} aria-hidden="true" /> {c("bookTimeAnother")}</Link>
      </div>
    );
  }

  const zone = info?.zone || shopTimeZone();
  const startMs = Date.parse(booking.start);
  const endMs = Date.parse(booking.end);
  const cutoff = booking.canChange ? cancellationDeadline(booking.start, booking.cancelHours, booking.clientZone || zone) : "";
  const comparison = newStart ? movePreview(booking.start, booking.end, newStart, zone, booking.clientZone) : null;
  const canMove = booking.canChange && booking.canMove !== false && !!info?.on && !!info.today;
  const lastDay = info?.today ? addDays(info.today, Math.max(0, (info.maxDaysAhead || 60) - 1)) : "";
  const requested = booking.status === "requested";
  const title = booking.status === "cancelled" ? c(booking.declined ? "bookTimeDeclinedTitle" : "bookTimeCancelledTitle") : requested ? c("bookTimeRequestTitle") : booking.status === "held" ? c("bookTimeHeldTitle") : c("bookTimeConfirmedTitle");
  const stamp = booking.status === "cancelled" ? "ended" : booking.status === "held" || requested ? "unpaid" : "paid";

  const fullyPaid = booking.paid || (!!booking.restPaidMinor && !booking.dueMinor);
  // Booked visits of the run after this one: cancelling can take them too.
  const later = runVisits.filter(v => !v.current && v.status === "confirmed" && Date.parse(v.start) > startMs);
  const reviewedLater = later.filter(v => v.canCancelWithRun === true).map(({ id, start }) => ({ id, start }));
  const laterLeft = reviewedLater.length;
  const tipPercents = booking.tipPercents || [];
  const asksTip = (booking.canPayRest || booking.canTip) && tipPercents.length > 0 && !booking.tipMinor;
  const tipMinor = asksTip ? tipMinorOf(tipPick, booking.priceMinor) : 0;
  const tipLimit = booking.tipLimitMinor || 10_000;
  const tipFine = tipOk(tipMinor, tipLimit, !booking.canPayRest);
  // Pay what is left (with a tip, if one is picked) or a tip on its own: the shop's own card page, which comes back here.
  const payRest = async (action: "bookingPayRest" | "bookingTip" = "bookingPayRest") => {
    setBusy(true);
    setError("");
    try {
      const answer = await ask(action, { id, key: manageKey, ...(tipMinor ? { tipMinor } : {}) });
      if (answer?.url) goToPayment(answer.url, embedded);
      else { if (answer?.booking) setBooking(answer.booking); setBusy(false); }
    } catch (err: any) {
      setBusy(false);
      if (err?.code === "nothing_due") void load(true);
      else setError(c("bookTimeError"));
    }
  };

  // "Yes, I'll be there" (plan 4, 3.3). Saying it twice changes nothing on the server.
  const confirm = async () => {
    setBusy(true);
    setError("");
    try {
      setBooking((await ask("bookingConfirm", { id, key: manageKey })).booking);
    } catch {
      setError(c("bookTimeConfirmError"));
    } finally {
      setBusy(false);
    }
  };

  // "Tell me if an earlier time opens", on or off.
  const wantEarlier = async (on: boolean) => {
    setBusy(true);
    setError("");
    try {
      setBooking((await ask("bookingEarlier", { id, key: manageKey, on })).booking);
    } catch {
      setError(c("bookTimeError"));
    } finally {
      setBusy(false);
    }
  };
  const act = async (action: "bookingMove" | "bookingCancel", body: Record<string, unknown> = {}) => {
    setBusy(true);
    setError("");
    try {
      const reviewedVisit = { start: booking.start, end: booking.end, status: booking.status };
      const answer = await ask(action, { id, key: manageKey, ...body, reviewedVisit });
      setBooking(answer.booking);
      if (answer.runVisits) setRunVisits(answer.runVisits);
      setMode("view");
      setNewStart("");
      const kept = body.andLater && answer.runVisits?.some((visit: RunVisit) =>
        visit.status === "confirmed" && reviewedLater.some(item => item.id === visit.id));
      setNotice(action === "bookingMove" ? c("bookTimeMoved") : kept ? c("bookTimeCancelChanged") : "");
    } catch (err: any) {
      if (err?.code === "visit_changed") {
        setMode("view");
        setNewStart("");
        setNotice(c("bookTimeMoveChanged"));
        await load();
        return;
      }
      setError(err?.code === "taken" ? c("bookTimeTaken") : err?.code === "too_late" ? c("bookTimeTooLate") : c("bookTimeError"));
      if (err?.code === "taken") setNewStart("");
    } finally {
      setBusy(false);
    }
  };

  const download = () => {
    const ics = bookingIcs({ id: booking.id, title: booking.serviceName, start: startMs, end: endMs, location: booking.location });
    const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "booking.ics";
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="space-y-8">
      <div {...regionProps("bookingsIntro")}>
        <p className="fm-track-mono mb-3">{c("bookTimeEyebrow")}</p>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h1 className="fm-track-display text-5xl sm:text-6xl">{title}</h1>
          <span className="fm-track-stamp" data-state={stamp} data-book-cancelled={booking.status === "cancelled" ? "" : undefined}>{booking.serviceName}</span>
        </div>
        <p className="mt-4 text-base leading-7 fm-muted" role="status">
          {isShopDemo() ? (booking.status === "cancelled"
            ? c("bookTimeDemoCancelled")
            : c("bookTimeDemoManage"))
            : booking.status === "confirmed" ? c("bookTimeConfirmedText", { email: booking.email })
            : requested ? c("bookTimeRequestText", { email: booking.email, when: answerByText(booking.answerBy || booking.start, zone) })
            : booking.status === "held" ? c("bookTimeHeldText")
              : booking.declined ? c("bookTimeDeclinedText")
              : `${c("bookTimeCancelledText")}${booking.refunded ? ` ${c("bookTimeRefunded")}` : ""}`}
        </p>
      </div>

      {notice && <div className="fm-track-notice" role="status"><p>{notice}</p></div>}
      {error && <div className="fm-track-notice" data-tone="danger" role="alert"><p>{error}</p></div>}

      <div {...regionProps("bookingsConfirmation")} className="fm-track-card p-6 sm:p-8 fm-track-ledger">
        <Row label={c("bookTimeWhat")} value={`${booking.serviceName} · ${lengthText(booking.minutes)}`} />
        <Row label={c("bookTimeWhen")} value={bookingRange(booking.start, booking.end, zone)} />
        {booking.clientZone && zonesDiffer(booking.clientZone, zone, startMs) && (
          <Row label={c("bookTimeWhenYours", { zone: zoneName(booking.clientZone) })} value={bookingRange(booking.start, booking.end, booking.clientZone)} />
        )}
        {!!booking.guests && booking.guests > 1 && <Row label={c("bookTimePartySize")} value={String(booking.guests)} />}
        {!!booking.courseStarts?.length && <Row label={c("bookTimeCourseDates", { count: booking.courseStarts.length })} value={courseDateLines(booking.courseStarts, zone).join(" · ")} />}
        {booking.visit && booking.visit.length > 1
          ? booking.visit.map((p, i) => <Row key={i} label={timeText(p.start, zone)} value={p.staffName ? `${p.serviceName} (${p.staffName})` : p.serviceName} />)
          : booking.staffName && <Row label={c("bookTimeWith")} value={booking.staffName} />}
        {!!booking.extras?.length && <Row label={c("bookTimeExtrasRow")} value={booking.extras.map((x) => x.name).join(", ")} />}
        {booking.run && <Row label={c("bookTimeRunRow")} value={`${c("bookTimeRunVisit", { visit: booking.run.visit, visits: booking.run.visits })} · ${runGap(booking.run.everyWeeks, c)}`} />}
        {booking.location && <Row label={c("bookTimeWhere")} value={booking.location} />}
        {booking.meetUrl && booking.status === "confirmed" && (
          <div className="fm-track-row"><span className="fm-track-mono">{c("bookTimeVideo")}</span><a className="text-right underline underline-offset-2" href={booking.meetUrl} target="_blank" rel="noopener noreferrer">{c("bookTimeJoin")}</a></div>
        )}
        {!!booking.discountMinor && <Row label={c("bookTimeDiscount")} value={`${booking.discountCode || ""} −${moneyText(booking.discountMinor, booking.currency)}`.trim()} />}
        {!!booking.taxMinor && <Row label={c("bookTimeTax")} value={moneyText(booking.taxMinor, booking.currency)} />}
        {!!booking.giftMinor && <Row label={c("bookTimeGiftCard")} value={`••••${booking.giftCardLast4 || ""} −${moneyText(booking.giftMinor, booking.currency)}`} />}
        {!!booking.packLast4 && <Row label={c("bookTimePackLabelRow")} value={c("bookTimePackVisit", { last4: booking.packLast4, visit: booking.packVisit || 1, visits: booking.packVisits || 1 })} />}
        <div className="fm-track-total">
          <span className="fm-track-mono">{c("bookTimePaid")}</span>
          <strong translate="no">{isShopDemo() && booking.refunded
            ? c("bookTimeDemoRefund", { amount: moneyText(booking.priceMinor, booking.currency) })
            : booking.payment === "pack" ? c("bookTimePackPaid") : booking.priceMinor > 0 ? (fullyPaid ? c("bookTimePaidAmount", { amount: moneyText(booking.priceMinor, booking.currency) }) : moneyText(booking.priceMinor, booking.currency)) : c("bookTimeFree")}</strong>
        </div>
        {booking.status !== "cancelled" && !fullyPaid && booking.depositPaid && (
          <p className="mt-2 text-sm leading-6 fm-muted" translate="no">{c("bookTimeDepositPaid", { deposit: moneyText(booking.depositMinor || 0, booking.currency), rest: moneyText(booking.dueMinor || 0, booking.currency) })}</p>
        )}
        {booking.status !== "cancelled" && !booking.paid && !!booking.restPaidMinor && !booking.dueMinor && <p className="mt-2 text-sm leading-6 fm-muted">{c("bookTimeRestPaid")}</p>}
        {!!booking.tipMinor && <p className="mt-2 text-sm leading-6 fm-muted" translate="no">{c("bookTimeTipPaid", { amount: moneyText(booking.tipMinor, booking.currency) })}</p>}
        {booking.status === "confirmed" && booking.payment === "atShop" && !fullyPaid && booking.priceMinor > 0 && <p className="mt-2 text-sm leading-6 fm-muted">{c("bookTimePayAtShop")}</p>}
        {booking.status === "confirmed" && booking.cardLast4 && !booking.feeMinor && <p className="mt-2 text-sm leading-6 fm-muted" translate="no">{c("bookTimeCardOnFile", { last4: booking.cardLast4, fee: moneyText(booking.lateFeeMinor || 0, booking.currency) })}</p>}
        {!!booking.feeMinor && <p className="mt-2 text-sm leading-6 fm-muted" translate="no">{c("bookTimeFeeCharged", { fee: moneyText(booking.feeMinor, booking.currency) })}</p>}
        {booking.status === "confirmed" && (booking.checkedIn ? <p className="fm-book-checkin-done" role="status">{c("bookTimeCheckedIn")}</p>
          : booking.checkInCode ? <CheckInCode code={booking.checkInCode} c={c} /> : null)}
        {points && booking.status !== "cancelled" && (
          <p {...regionProps("bookingsPoints")} className="fm-book-points" translate="no">
            {c("bookTimePoints", { points: String(points.points), more: String(points.toNext), amount: moneyText(points.rewardMinor, booking.currency) })}
          </p>
        )}
      </div>

      {runVisits.length > 1 && (
        <section {...regionProps("bookingsRun")} className="fm-track-card p-6 sm:p-8 fm-book-run" aria-labelledby="bt-run-title">
          <h2 id="bt-run-title" className="fm-track-mono">{c("bookTimeRunAll", { count: runVisits.length })}</h2>
          <ol className="fm-book-run-list">
            {runVisits.map((v, i) => (
              <li key={v.id} data-free={v.status === "cancelled" ? "false" : "true"} aria-current={v.current ? "true" : undefined}>
                <span className="fm-track-mono">{i + 1}</span>
                {v.current ? <span>{courseDateLines([v.start], zone)[0]}</span>
                  : <Link to={`/book?booking=${encodeURIComponent(v.id)}&key=${encodeURIComponent(manageKey)}`} className="underline underline-offset-2">{courseDateLines([v.start], zone)[0]}</Link>}
                {v.current ? <span className="fm-book-run-mark">{c("bookTimeRunThis")}</span> : v.status === "cancelled" ? <span className="fm-book-run-taken">{c("bookTimeRunCancelled")}</span> : null}
              </li>
            ))}
          </ol>
          <p className="text-sm leading-6 fm-muted">{c("bookTimeRunNote")}</p>
        </section>
      )}

      {(booking.canReview || booking.reviewed) && <ReviewBox id={id} manageKey={manageKey} booking={booking} onDone={setBooking} c={c} />}

      {booking.status === "held" && (
        <HeldRefresh load={load} c={c} />
      )}

      {booking.status === "confirmed" && mode === "view" && (
        <div {...regionProps("bookingsActions")} className="space-y-5">
          {booking.askConfirm && (
            <div className="fm-book-confirm" data-confirm="ask">
              <p>{c("bookTimeConfirmAsk")}</p>
              <button type="button" className="fm-track-btn" disabled={busy} onClick={() => void confirm()}>
                {busy && <Loader2 size={16} className="animate-spin" aria-hidden="true" />} {c("bookTimeConfirmButton")}
              </button>
            </div>
          )}
          {booking.clientConfirmed && <p className="fm-book-confirm" data-confirm="done" role="status">{c("bookTimeConfirmDone")}</p>}
          {asksTip && (
            <TipPicker pick={tipPick} onPick={setTipPick} percents={tipPercents} priceMinor={booking.priceMinor} currency={booking.currency}
              limitMinor={tipLimit} optional={!!booking.canPayRest} tipMinor={tipMinor} c={c} />
          )}
          {booking.canPayRest && (
            <div className="space-y-2">
              <button type="button" className="fm-track-btn" disabled={busy || !tipFine} onClick={() => void payRest()} translate="no">
                {busy && <Loader2 size={16} className="animate-spin" aria-hidden="true" />} {c("bookTimePayRest", { amount: moneyText((booking.dueMinor || 0) + tipMinor, booking.currency) })}
              </button>
              <p className="text-sm leading-6 fm-muted">{c("bookTimePayRestNote")}</p>
            </div>
          )}
          {!booking.canPayRest && asksTip && booking.canTip && (
            <button type="button" className="fm-track-btn" disabled={busy || !tipFine} onClick={() => void payRest("bookingTip")} translate="no">
              {busy && <Loader2 size={16} className="animate-spin" aria-hidden="true" />} {c("bookTimeTipAdd", { amount: moneyText(tipMinor, booking.currency) })}
            </button>
          )}
          {!isShopDemo() && <div className="fm-book-actions">
            <button type="button" className="fm-track-btn" onClick={download}><CalendarPlus size={16} aria-hidden="true" /> {c("bookTimeAddCalendar")}</button>
            <a className="fm-track-btn fm-track-btn-ghost" href={googleCalendarLink({ title: booking.serviceName, start: startMs, end: endMs, location: booking.location })} target="_blank" rel="noopener noreferrer">{c("bookTimeGoogle")}</a>
          </div>}
          {booking.canChange ? (
            <div className="fm-book-actions">
              {canMove && <button type="button" className="fm-track-link fm-track-mono bg-transparent border-0 p-0 cursor-pointer" onClick={() => { setMode("move"); setError(""); setNotice(""); }}>{c("bookTimeMove")}</button>}
              <button type="button" data-book-cancel className="fm-track-link fm-track-mono bg-transparent border-0 p-0 cursor-pointer" onClick={() => { setMode("cancel"); setError(""); setNotice(""); }}>{c("bookTimeCancel")}</button>
            </div>
          ) : <p className="text-sm leading-6 fm-muted">{c("bookTimeTooLate")}</p>}
          {booking.canChange && <p className="text-sm leading-6 fm-muted">{cutoff ? c(canMove ? "bookTimeCancelMoveDeadline" : "bookTimeCancelDeadline", { date: cutoff }) : c("bookTimeCancelRule", { hours: booking.cancelHours })}</p>}
          {booking.form && <FirstVisitForm key={booking.form.id || "form"} form={booking.form} left={booking.formsLeft} id={id} manageKey={manageKey} onSigned={setBooking} c={c} />}
          {booking.formSigned && <p className="text-sm leading-6 fm-muted">{c("bookTimeFormSigned", { date: new Date(booking.formSigned).toLocaleDateString(bookingLocale().locale, { day: "numeric", month: "long", year: "numeric" }) })}</p>}
          {booking.canEarlier && (
            <label {...regionProps("bookingsEarlier")} className="fm-book-extra fm-book-earlier">
              <input type="checkbox" checked={!!booking.earlier} disabled={busy} onChange={(e) => void wantEarlier(e.target.checked)} />
              <span>{c("bookTimeSooner")}</span>
              <span className="text-sm leading-6 fm-muted w-full">{c("bookTimeSoonerHint")}</span>
            </label>
          )}
        </div>
      )}

      {booking.status === "confirmed" && mode === "move" && info?.today && (
        <div {...regionProps("bookingsTimes")} className="fm-track-card p-5 sm:p-8">
          <h2 className="fm-track-display text-3xl mb-6">{c("bookTimeMoveTitle")}</h2>
          <TimePicker guests={booking.guests} serviceId={booking.serviceId} extras={(booking.extras || []).map((x) => x.id)} length={booking.lengthId || ""} staffId={booking.staffId} zone={zone} today={info.today} lastDay={lastDay} picked={newStart} onPick={setNewStart} c={c} />
          <div role="status" aria-atomic="true">
            {comparison?.map(({ clock, current, proposed }) => (
              <div key={clock} className="fm-track-ledger my-5">
                {clock !== zone && <p className="fm-track-mono">{c("bookTimeMoveLocal")}</p>}
                <Row label={c("bookTimeMoveCurrent")} value={current} />
                <Row label={c("bookTimeMoveProposed")} value={proposed} />
              </div>
            ))}
          </div>
          <div className="fm-book-actions">
            <button type="button" className="fm-track-btn" disabled={!comparison || busy} onClick={() => void act("bookingMove", { start: newStart })}>
              {busy && <Loader2 size={16} className="animate-spin" aria-hidden="true" />} {newStart ? c("bookTimeMoveSave", { time: timeText(newStart, zone) }) : c("bookTimeMoveTitle")}
            </button>
            <button type="button" className="fm-track-btn fm-track-btn-ghost" onClick={() => { setMode("view"); setNewStart(""); }}>{c("bookTimeKeep")}</button>
          </div>
        </div>
      )}

      {requested && mode === "view" && booking.canWithdraw && (
        <div {...regionProps("bookingsActions")} className="fm-book-actions">
          <button type="button" className="fm-track-link fm-track-mono bg-transparent border-0 p-0 cursor-pointer" onClick={() => { setMode("cancel"); setError(""); setNotice(""); }}>{c("bookTimeRequestWithdraw")}</button>
        </div>
      )}

      {requested && mode === "cancel" && (
        <div className="fm-track-notice" data-tone="warning" role="alertdialog" aria-labelledby="bt-withdraw-q">
          <div><p id="bt-withdraw-q"><strong>{c("bookTimeRequestWithdrawSure")}</strong></p></div>
          <div className="fm-book-actions">
            <button type="button" className="fm-track-btn" disabled={busy} onClick={() => void act("bookingCancel")}>
              {busy && <Loader2 size={16} className="animate-spin" aria-hidden="true" />} {c("bookTimeRequestWithdrawYes")}
            </button>
            <button type="button" className="fm-track-btn fm-track-btn-ghost" onClick={() => setMode("view")}>{c("bookTimeCancelNo")}</button>
          </div>
        </div>
      )}

      {booking.status === "confirmed" && mode === "cancel" && (
        <div className="fm-track-notice" data-tone="warning" role="alertdialog" aria-labelledby="bt-cancel-q">
          <div>
            <p id="bt-cancel-q"><strong>{c("bookTimeCancelSure")}</strong></p>
            <p>{booking.serviceName} · {bookingRange(booking.start, booking.end, zone)}</p>
            {later.length > 0 && <div className="my-3 space-y-2">
              <p>{c("bookTimeCancelScope")}</p>
              <ul className="list-disc pl-5">
                {later.map(visit => <li key={visit.id}>
                  {new Date(visit.start).toLocaleString(bookingLocale().locale, { timeZone: zone, dateStyle: "full", timeStyle: "short" })} · {c(visit.canCancelWithRun ? "bookTimeCancelIncluded" : "bookTimeCancelKept")}
                </li>)}
              </ul>
            </div>}
            {!isShopDemo() && booking.payment === "card" && booking.paid && <p>{c("bookTimeCancelRefund")}</p>}
            {booking.payment === "deposit" && booking.depositPaid && <p>{c("bookTimeCancelDepositRefund")}</p>}
            {booking.payment === "pack" && <p>{c("bookTimePackCancelBack")}</p>}
          </div>
          <div className="fm-book-actions">
            <button type="button" data-book-cancel-yes className="fm-track-btn" disabled={busy} onClick={() => void act("bookingCancel")}>
              {busy && <Loader2 size={16} className="animate-spin" aria-hidden="true" />} {c(laterLeft ? "bookTimeCancelJustThis" : "bookTimeCancelYes")}
            </button>
            {laterLeft > 0 && (
              <button type="button" className="fm-track-btn" disabled={busy} onClick={() => void act("bookingCancel", { andLater: true, reviewedLater })}>
                {c("bookTimeCancelLater", { count: laterLeft })}
              </button>
            )}
            <button type="button" className="fm-track-btn fm-track-btn-ghost" onClick={() => setMode("view")}>{c("bookTimeCancelNo")}</button>
          </div>
        </div>
      )}

      <Link to="/book" className="fm-track-link fm-track-mono"><CalendarPlus size={14} aria-hidden="true" /> {c("bookTimeAnother")}</Link>
    </div>
  );
}

/** "America/Toronto" → "Eastern Time" in the shopper's language; the place name if the browser can't name it. */
function zoneName(zone: string): string {
  try {
    const name = new Intl.DateTimeFormat(bookingLocale().locale, { timeZone: zone, timeZoneName: "longGeneric" }).formatToParts(new Date())
      .find((p) => p.type === "timeZoneName")?.value;
    if (name && !/^GMT/.test(name)) return name;
  } catch { /* fall through */ }
  return zone.split("/").pop()!.replace(/_/g, " ");
}
