// The link page (/links): the shop's page for its Instagram or TikTok bio. The owner builds it at Marketing › Links
// (admin/LinkPageEditor.tsx); the rules and the older bookings-only page it replaces are in shared/linkPage.ts, and what
// each card shows right now in linkPageCards.ts. No website menu or footer: only the shop's name (which opens the shop)
// and the cards. While it is off, a visitor lands on the shop's front page, never on an error.
import { useEffect, useMemo, useState, type MouseEvent, type ReactNode } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router";
import { ArrowUpRight, ChevronRight } from "lucide-react";
import { useSEO } from "../../lib/seo";
import { useCurrency } from "../../CurrencyContext";
import { arrivedPrerendered, prerenderedHtml } from "../../lib/prerenderedPage";
import { cardDays, linkPageShown, linkPageUntil, linkedEventId, type LinkCard, type LinkPage as Page } from "../../../shared/linkPage";
import { bookingFrom } from "./bookEmbed";
import { askBooking } from "./bookTimeAsk";
import { isBookingPreview } from "./bookTimePreview";
import { bookingLocale, cardPrice, moneyText, peopleFor, shownLength, slotText, timeText, type BookingInfo, type BookingServiceView } from "./bookTimeRules";
import { hitBookingChannelOnce } from "./bookingVisit";
import { countLinkTap, countLinkVisit } from "../../lib/linkPageTap";
import { askTimetable } from "./classesAsk";
import { addDays, dayOf } from "../../../shared/bookingTimes";
import type { TimetableInfo } from "./classesRules";
import { askEvents } from "./eventsAsk";
import { eventDayParts, lowestPrice, type EventView, type EventsInfo } from "./eventsRules";
import { routerPath } from "./languageAddress";
import { LinkSignup } from "./LinkSignup";
import { cardClasses, cardEvents, cardProducts, cardServices, eventIsOn, giftCardProduct, linkedProduct, photoUrl, productNow, ticketsLeft, type ProductNow } from "./linkPageCards";
import { featureOn } from "../../../shared/featureSwitches";
import { LINK_PAGE_CSS } from "./linkPageStyle";
import { photoSrcSet } from "./photoSources";
import { directionsUrl, hoursLines, hoursRows, openNow } from "./serviceSections";
import { shopSocialLinks } from "./socialAccounts";
import { StorefrontThemeStyle } from "./StorefrontThemeStyle";
import { designNumber } from "./designNumber";
import { getCopy } from "./storeCopy";
import { useSiteData } from "./useSiteData";
import { shopTimeZone } from "../../../shared/shopTimeZone";

type Slot = { day: string; start: string };
/** What the shop has on: undefined while it loads, null when it can't be read. */
type Dates = { events: EventsInfo | null | undefined; weeks: TimetableInfo[] | null | undefined };
/** Another website, an email or a phone number the owner gave no words for: "example.com". */
const ownName = (to: string) => (to.startsWith("/") ? "" : to.replace(/^(https:\/\/(www\.)?|mailto:|tel:)/, "").replace(/[/?#].*$/, ""));
/** The page as it arrived drawn is kept up at most this long while the shop answers. */
const HOLD_MS = 5000;
type Copy = (key: string, vars?: Record<string, string | number>) => string;

/** A link that stays in the shop, or one that opens another website (in a new tab) or an app. */
function To({ to, className, children, ...rest }: { to: string; className?: string; children: ReactNode; "data-plain"?: string }) {
  if (to.startsWith("/")) return <Link to={to} className={className} {...rest}>{children}</Link>;
  const web = to.startsWith("https:");
  return <a href={to} className={className} {...(web ? { target: "_blank", rel: "noopener noreferrer" } : {})} {...rest}>{children}</a>;
}

export default function LinkPage() {
  const { settings, books, loading } = useSiteData();
  const { search } = useLocation();
  const navigate = useNavigate();
  const cameFrom = bookingFrom(search, false);
  const preview = isBookingPreview();
  // undefined while it loads, null when it can't be read.
  const [info, setInfo] = useState<BookingInfo | null | undefined>(undefined);
  const [next, setNext] = useState<Record<string, Slot>>({});
  const takesBookings = (settings as any)?.bookingsLive === true || preview;
  const page = useMemo(() => linkPageShown(settings, info === undefined ? undefined : info?.links || null), [settings, info]);
  // Only the cards whose days are now (LinkCard `from` and `until`, on the shop's own calendar).
  const shown = useMemo(() => {
    if (!page || page === "loading") return null;
    const today = dayOf(Date.now(), shopTimeZone());
    return { ...page, cards: page.cards.filter((card) => !card.off && cardDays(card, today) === "now") };
  }, [page]);

  const asks = takesBookings && (page === "loading" || !!shown?.cards.some((c) => (c.kind === "services" || c.kind === "hours")));
  useEffect(() => {
    if (!asks) return;
    let live = true;
    askBooking("bookingInfo").then((r) => { if (live) setInfo(r as BookingInfo); }, () => { if (live) setInfo(null); });
    return () => { live = false; };
  }, [asks]);

  const services = useMemo(() => (info?.on && shown ? shown.cards.filter((c) => c.kind === "services").flatMap((c) => cardServices(c, info.services || [])) : []), [info, shown]);
  const ids = [...new Set(services.map((s) => s.id))].slice(0, 12).join(" ");
  useEffect(() => {
    if (!ids) return;
    let live = true;
    // A time that can't be read is left out: the service still opens its own page.
    askBooking("bookingNextAvailableBatch", { serviceIds: ids.split(" "), days: 7 }).then((r) => { if (live) setNext((r.nextByService as Record<string, Slot>) || {}); }, () => {});
    return () => { live = false; };
  }, [ids]);
  // The designer's phone gets the shop's own events and classes with the page (LinkPageEditor.tsx), or samples.
  const [events, setEvents] = useState<Dates["events"]>(undefined);
  const [weeks, setWeeks] = useState<Dates["weeks"]>(undefined);
  const sent = preview ? (settings as any) : null;
  const asksEvents = ((settings as any)?.eventsLive === true || preview) && !!shown?.cards.some((c) => c.kind === "events" || linkedEventId(c.to));
  useEffect(() => {
    if (!asksEvents) return;
    let live = true;
    askEvents("eventsInfo").then((r) => { if (live) setEvents(r as EventsInfo); }, () => { if (live) setEvents(null); });
    return () => { live = false; };
  }, [asksEvents]);
  const asksClasses = ((settings as any)?.classesLive === true || preview) && !!shown?.cards.some((c) => c.kind === "classes");
  useEffect(() => {
    if (!asksClasses) return;
    let live = true;
    // This week, and the next one too: a class that runs once a week is still worth showing the day after.
    askTimetable().then(async (first) => {
      const after = first.on && first.from ? addDays(first.from, 7) : "";
      const second = after && first.lastDay && after <= first.lastDay ? await askTimetable(after).catch(() => null) : null;
      if (live) setWeeks(second ? [first, second] : [first]);
    }).catch(() => { if (live) setWeeks(null); });
    return () => { live = false; };
  }, [asksClasses]);
  const on = !!shown;
  useEffect(() => { if (on && takesBookings) hitBookingChannelOnce(cameFrom, "links"); }, [on, takesBookings, cameFrom]);

  useEffect(() => { if (on && !preview) countLinkVisit(); }, [on, preview]);

  // Everything the cards asked for is in, so the page won't move any more: a drawn copy is taken now (scripts/prerenderSections.mjs).
  const settled = !loading && page !== "loading" && (!asks || info !== undefined) && (!asksEvents || events !== undefined) && (!asksClasses || weeks !== undefined);
  // Arrived as finished HTML: keep it up until then, so no card leaves and comes back under somebody's finger.
  const [drawn] = useState(() => (arrivedPrerendered() ? prerenderedHtml() : null));
  const [waited, setWaited] = useState(false);
  useEffect(() => { const t = window.setTimeout(() => setWaited(true), HOLD_MS); return () => window.clearTimeout(t); }, []);
  if (drawn && !preview && !settled && !waited) return <div style={{ display: "contents" }} onClickCapture={(e) => { countTap(e); const to = insideTap(e); if (to) { e.preventDefault(); navigate(to); } }} dangerouslySetInnerHTML={{ __html: drawn }} />;
  // Nothing is known about the shop yet: wait, rather than send somebody away from a page that is on.
  if (loading || page === "loading" || (!shown && preview)) return <div data-fm-store className="fm-lp fm-page" aria-busy="true"><StorefrontThemeStyle design={settings?.design} /><style>{LINK_PAGE_CSS}</style></div>;
  if (!shown) return <Navigate to="/" replace />;
  const answered = settled && !(asks && !info) && !(asksEvents && !events) && !(asksClasses && !weeks);
  return <Drawn answered={answered} all={page && page.cards || []} page={shown} settings={settings} books={books || []} info={info || null} dates={{ events: asksEvents ? sent?.previewEvents || events : null, weeks: asksClasses ? sent?.previewWeeks || weeks : null }} next={next} cameFrom={cameFrom} preview={preview} />;
}

/** Which card was tapped, counted for the owner (lib/linkPageTap.ts). */
function countTap(e: { target: EventTarget }) {
  const link = (e.target as Element).closest?.("a"), id = link && link.closest("[data-cards]")?.getAttribute("data-cards");
  if (id) countLinkTap(id);
}

/** A plain tap on one of the drawn copy's links into the shop: opened without a new page load, so the booking that follows still knows its card. */
function insideTap(e: MouseEvent): string {
  const plain = e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
  return plain ? routerPath((e.target as Element).closest?.("a")?.getAttribute("href") || "") : "";
}

function Drawn({ answered, all, page, settings, books, info, dates, next, cameFrom, preview }: { answered: boolean; /** Every card, those whose days are still to come among them. */ all: LinkCard[]; page: Page; settings: any; books: any[]; info: BookingInfo | null; dates: Dates; next: Record<string, Slot>; cameFrom: string; preview: boolean }) {
  const design = settings.design;
  const c: Copy = (key, vars) => getCopy(design, key, vars);
  const { formatPrice } = useCurrency();
  const name = c("siteName");
  const lowAt = designNumber(design, "lowStockCardThreshold", 5);
  const cards = page.cards, nowMs = Date.now();
  const from = cameFrom ? `from=${encodeURIComponent(cameFrom)}` : "";
  const book = (extra = "") => { const q = [extra, from].filter(Boolean).join("&"); return `/book${q ? `?${q}` : ""}`; };
  const price = (p: ProductNow) => {
    const each = `${formatPrice(p.price)}${p.per ? ` / ${p.per}` : ""}`;
    return p.from ? c("bookTimeFromPrice", { price: each }) : each;
  };
  const productLine = (p: ProductNow) => (p.soldOut ? c("searchStockOut") : p.soon ? "" : [price(p), p.left ? c("onlyLeft", { count: p.left }) : ""].filter(Boolean).join(", "));

  const top = cards.find((card) => card.kind === "top" && card.to), above = top && linkedProduct(top.to, books)?.id, aboveEvent = top ? linkedEventId(top.to) : "";
  const productsOf = (card: LinkCard) => cardProducts(card, books, lowAt, above);
  // The Big photo layout without a photo of its own borrows one the big card isn't already showing.
  const cover = page.photo || (page.layout !== "photo" ? "" : photoUrl(cards.flatMap((card) => (card.kind === "products" ? productsOf(card).map((p) => p.photo).reverse() : card === top ? [] : [card.photo])).concat(top?.photo).find(Boolean), 960));
  // Sent in a message, the page shows its own photo, else what its big card shows.
  const shared = cover || photoUrl(top?.photo || (top && linkedProduct(top.to, books) ? productNow(linkedProduct(top.to, books)).photo : null), 960);
  useSEO({ title: name, exactTitle: true, description: page.intro || undefined, noindex: true, ...(shared ? { image: shared } : {}) });

  const dayText = (iso: string, zone?: string) => new Date(iso).toLocaleDateString(bookingLocale(), { timeZone: zone || shopTimeZone(), weekday: "short", day: "numeric", month: "short" });
  /** "7:00 pm, From $15, 4 left": every ticket of an event in one line. */
  const eventLine = (e: EventView, withTime = true) => {
    const low = lowestPrice(e), money = low ? moneyText(low, dates.events?.currency || "CAD") : c("eventsFree"), left = ticketsLeft(e);
    const several = new Set(e.tickets.filter((t) => !t.soldOut).map((t) => t.priceMinor)).size > 1;
    return [withTime ? timeText(e.start, dates.events?.zone || shopTimeZone()) : "", several ? c("eventsFrom", { price: money }) : money, left ? c("eventsLeft", { count: left }) : ""].filter(Boolean).join(", ");
  };
  /** One dated line: the day as a little calendar leaf, then what it is. */
  const dateRow = (key: string, to: string, start: string, zone: string | undefined, title: string, note: string) => {
    const d = eventDayParts(start, zone || shopTimeZone(), bookingLocale());
    return <Link key={key} to={to} className="fm-lp-row"><time dateTime={start} className="fm-lp-day"><small>{d.weekday}</small><b>{d.day}</b><small>{d.month}</small></time><span className="fm-lp-words"><b>{title}</b><small>{note}</small></span><ChevronRight size={18} className="fm-lp-end" aria-hidden="true" /></Link>;
  };

  /** A link card's words, photo and place, or null when what it opens is gone. */
  const linkOf = (card: LinkCard) => {
    const product = linkedProduct(card.to, books);
    // The designer's own view keeps a card that isn't finished yet, so it doesn't vanish while it is being filled in.
    if (product === null || (!preview && !card.to)) return null;
    const p = product ? productNow(product, lowAt) : null;
    if (p?.soldOut) return null;
    const eventId = linkedEventId(card.to);
    if (eventId) {
      // Nothing is promised until the shop has answered; when it can't, the link still works.
      if (dates.events === undefined) return null;
      const e = dates.events?.events?.find((one) => one.id === eventId);
      if (dates.events && (!e || !eventIsOn(e, nowMs))) return null;
      return { to: card.to, title: card.title || e?.title || c("eventsTitle"), note: card.note || (e ? [dayText(e.start, dates.events?.zone), eventLine(e, false)].join(", ") : ""), photo: card.photo || e?.photo || null };
    }
    return {
      to: p?.href || card.to || "/", title: card.title || p?.title || ownName(card.to) || c(card.to === "/" ? "bookTimeLinksQuickShop" : card.to.startsWith("/book") ? "bookTimeLinksBookNow" : "linkPageOpen"),
      note: card.note || (p ? productLine(p) : ""), photo: card.photo || p?.photo || null,
    };
  };
  const linkCard = (key: string, one: { to: string; title: string; note?: string; photo?: any }) => {
    const src = photoUrl(one.photo, 480);
    const End = one.to.startsWith("/") ? ChevronRight : ArrowUpRight;
    return page.layout === "tiles"
      ? <To key={key} to={one.to} className="fm-lp-card fm-lp-tile">{src && <img src={src} alt="" loading="lazy" />}<span><b>{one.title}</b>{one.note && <small>{one.note}</small>}</span></To>
      : <div key={key} className="fm-lp-card"><To to={one.to} className="fm-lp-row" {...(src ? {} : { "data-plain": "" })}>{src && <img src={src} alt="" loading="lazy" />}<span className="fm-lp-words"><b>{one.title}</b>{one.note && <small>{one.note}</small>}</span><End size={18} className="fm-lp-end" aria-hidden="true" /></To></div>;
  };
  const when = (slot: Slot) => {
    const time = slotText(slot.start, info?.zone || shopTimeZone(), info?.zone || shopTimeZone());
    if (slot.day === info?.today) return c("bookTimeLinksTodayAt", { time });
    return `${new Date(`${slot.day}T12:00:00Z`).toLocaleDateString(bookingLocale(), { timeZone: "UTC", weekday: "short" })} ${time}`;
  };
  const serviceLine = (s: BookingServiceView) => {
    const at = cardPrice(s, peopleFor(info, s.id)), money = moneyText(at.minor, info?.currency || "CAD");
    return [shownLength(s.minutes, s.lengthAtLeast), at.varies ? c("bookTimePriceVaries") : at.minor > 0 ? (at.from ? c("bookTimeFromPrice", { price: money }) : money) : c("bookTimeFree")].join(", ");
  };

  const draw = (card: LinkCard): ReactNode => {
    if (card.kind === "signup") return featureOn(settings, "newsletter") && <LinkSignup key={card.id} design={design} title={card.title} note={card.note} onJoin={preview ? undefined : () => countLinkTap(card.id)} />;
    if (card.kind === "events") {
      const list = dates.events?.on ? cardEvents(card, dates.events.events || [], nowMs, aboveEvent) : [];
      const more = (dates.events?.events || []).filter((e) => eventIsOn(e, nowMs)).length > list.length;
      return !!list.length && (
        <section key={card.id} className="fm-lp-card">
          <h2 className="fm-lp-head">{card.title || c("eventsTitle")}</h2>
          {list.map((e) => dateRow(e.id, `/events?event=${encodeURIComponent(e.id)}`, e.start, dates.events?.zone, e.title, eventLine(e)))}
          {more && <Link to="/events" className="fm-lp-all">{c("eventsAllEvents")}</Link>}
        </section>
      );
    }
    if (card.kind === "classes") {
      const week = dates.weeks?.[0], zone = week?.zone || shopTimeZone();
      const list = week?.on ? cardClasses(card, dates.weeks || [], zone, nowMs) : [];
      return !!list.length && (
        <section key={card.id} className="fm-lp-card">
          <h2 className="fm-lp-head">{card.title || c("classesEyebrow")}</h2>
          {list.map((k) => dateRow(k.key, `${k.to}${from ? `&${from}` : ""}`, k.start, zone, k.name, [
            timeText(k.start, zone), k.dates > 1 ? c("classesCourseDates", { count: k.dates }) : "",
            k.priceMinor > 0 ? `${moneyText(k.priceMinor, week?.currency || "CAD")}${k.plusTax ? ` ${c("classesPlusTax")}` : ""}` : c("classesFree"),
            k.left === 1 ? c("classesLastPlace") : k.left ? c("classesPlacesLeft", { count: k.left }) : "",
          ].filter(Boolean).join(", ")))}
          <Link to="/classes" className="fm-lp-all">{c("classesTitle")}</Link>
        </section>
      );
    }
    if (card.kind === "top") {
      const one = linkOf(card), src = one && photoUrl(one.photo, 960);
      return one && <To key={card.id} to={one.to} className="fm-lp-card fm-lp-top">{src && <img src={src} {...(card.photo ? {} : photoSrcSet(one.photo, "(max-width: 520px) 100vw, 480px"))} alt="" />}<span><span><b>{one.title}</b>{one.note && <small>{one.note}</small>}</span><span className="fm-lp-go">{card.button || c("linkPageOpen")}</span></span></To>;
    }
    if (card.kind === "link") { const one = linkOf(card); return one && linkCard(card.id, one); }
    if (card.kind === "gifts") {
      const gift = !card.items.length || card.items.includes("gifts") ? giftCardProduct(books) : null;
      const members = (!card.items.length || card.items.includes("memberships")) && settings.membershipsLive === true;
      return [
        gift && linkCard(`${card.id}-gift`, { to: productNow(gift).href, title: c("bookTimeLinksQuickGifts"), photo: productNow(gift).photo }),
        members && linkCard(`${card.id}-members`, { to: "/membership", title: c("bookTimeLinksQuickMemberships") }),
      ];
    }
    if (card.kind === "products") {
      const list = productsOf(card);
      return !!list.length && (
        <section key={card.id} className="fm-lp-card">
          <h2 className="fm-lp-head">{card.title || c("linkPageProducts")}</h2>
          <div className="fm-lp-grid">{list.map((p) => { const src = photoUrl(p.photo, 480); return (
            <Link key={p.id} to={p.href} className="fm-lp-item">{src ? <img src={src} {...photoSrcSet(p.photo, "(max-width: 520px) 46vw, 216px")} alt="" loading="lazy" /> : <span aria-hidden="true" />}<b>{p.title}</b><small>{productLine(p)}</small></Link>
          ); })}</div>
        </section>
      );
    }
    if (card.kind === "services") {
      // Classes have a card of their own when both are on the page.
      const own = !card.items.length && !!dates.weeks?.[0]?.on;
      const all = (info?.on ? info.services || [] : []).filter((s) => !own || !((s.places || 1) > 1)), list = cardServices(card, all);
      return !!list.length && (
        <section key={card.id} className="fm-lp-card">
          <h2 className="fm-lp-head">{card.title || c("bookTimeLinksBookNow")}</h2>
          {list.map((s) => { const free = next[s.id]; return (
            <Link key={s.id} to={book(`service=${encodeURIComponent(s.id)}${free ? `&day=${encodeURIComponent(free.day)}` : ""}`)} className="fm-lp-row" {...(s.photo ? {} : { "data-plain": "" })}>
              {s.photo && <img src={s.photo} alt="" loading="lazy" />}<span className="fm-lp-words"><b>{s.name}</b><small>{serviceLine(s)}</small></span>
              {free ? <span className="fm-lp-pill">{when(free)}</span> : <ChevronRight size={18} className="fm-lp-end" aria-hidden="true" />}
            </Link>
          ); })}
          {all.length > list.length && <Link to={book()} className="fm-lp-all">{c("bookTimeLinksSeeAllServices")}</Link>}
        </section>
      );
    }
    if (card.kind === "social") {
      const links = shopSocialLinks(settings);
      return !!links.length && <ul key={card.id} className="fm-lp-social" aria-label={c("linkPageSocial")}>{links.map((l) => <li key={l.key}><a href={l.url} target="_blank" rel="noopener noreferrer me" aria-label={l.name}><svg width={24} height={24} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={l.path} /></svg></a></li>)}</ul>;
    }
    if (card.kind === "hours") {
      const now = !card.note && info?.on ? openNow(info.week, info.zone || shopTimeZone(), nowMs, bookingLocale()) : null;
      const rows = !card.note && info?.on ? hoursRows(info.hours, info.today, bookingLocale()) : [];
      const open = rows.some((r) => r.windows.length) ? rows : [];
      const places = card.address ? [{ id: "own", name: "", address: card.address }] : info?.on ? (info.locations || []).filter((l) => l.address) : [];
      return !!(card.note || open.length || places.length) && (
        <section key={card.id} className="fm-lp-card fm-lp-text">
          <h2>{card.title || c("bookTimeLinksHoursHeading")}</h2>
          {card.note && <p>{card.note}</p>}
          {/* True only this minute, so a copy drawn ahead leaves it out (scripts/prerenderHtml.mjs). */}
          {now && !!open.length && <p data-fm-live className="fm-lp-now">{c(now.open ? "linkPageOpenUntil" : "linkPageOpensAt", { time: now.at })}</p>}
          {!!open.length && <dl className="fm-lp-hours">{hoursLines(open, c("bookTimeEveryDay")).map((r) => [<dt key={`${r.days}d`}>{r.days}</dt>, <dd key={`${r.days}h`}>{r.windows.join(", ") || c("bookTimeHoursClosed")}</dd>])}</dl>}
          {places.map((l) => <div key={l.id}>{l.name && places.length > 1 && <b>{l.name}</b>}<p>{l.address}</p><a href={directionsUrl(l.address || "")} target="_blank" rel="noopener noreferrer">{c("linkPageDirections")}</a></div>)}
        </section>
      );
    }
    return !!(card.title || card.note || card.photo) && <section key={card.id} className="fm-lp-card fm-lp-text">{card.photo && <img src={card.photo} alt="" loading="lazy" />}{card.title && <h2>{card.title}</h2>}{card.note && <p>{card.note}</p>}</section>;
  };

  // In the Tiles layout, links that follow each other sit two by two.
  const drawn = cards.map((card) => ({ card, node: draw(card), square: page.layout === "tiles" && (card.kind === "link" || card.kind === "gifts") }))
    .filter(({ node }) => (Array.isArray(node) ? node.some(Boolean) : !!node));
  // Each card carries its name, for counting taps and so the designer's phone can scroll to it (admin/LinkPhone.tsx).
  const named = ({ card, node }: { card: LinkCard; node: ReactNode }) => <div key={card.id} data-cards={card.id} className="fm-lp-one">{node}</div>;
  const blocks: ReactNode[] = [];
  for (let i = 0; i < drawn.length; i++) {
    if (!drawn[i].square) { blocks.push(named(drawn[i])); continue; }
    const run: ReactNode[] = [], key = drawn[i].card.id;
    while (i < drawn.length && drawn[i].square) run.push(named(drawn[i++]));
    i -= 1;
    blocks.push(<div key={key} className="fm-lp-tiles">{run}</div>);
  }
  const waiting = (info === null && cards.some((card) => card.kind === "services") && settings.bookingsLive === true) || dates.events === undefined || dates.weeks === undefined;
  // Dated lines end with their first day, so a copy drawn ahead is never handed out after it (functions/frontDoor.js).
  const ends = [
    ...cards.flatMap((card) => (card.kind === "events" ? cardEvents(card, dates.events?.events || [], nowMs, aboveEvent) : (dates.events?.events || []).filter((e) => e.id === linkedEventId(card.to)))).map((e) => e.start),
    ...cards.flatMap((card) => (card.kind === "classes" ? cardClasses(card, dates.weeks || [], dates.weeks?.[0]?.zone || shopTimeZone(), nowMs) : [])).map((k) => k.start),
  ].map((at) => dayOf(Date.parse(at), shopTimeZone()));
  const until = linkPageUntil(all, dayOf(nowMs, shopTimeZone()), ends);
  const logo = !page.photo && design?.logoUrl;
  return (
    <div data-fm-store data-studio-target="copy:Link page|style:colors" data-studio-label="Link page" className="fm-lp fm-page font-sans" data-layout={page.layout} data-links={answered ? "ready" : undefined} data-links-until={until || undefined}
      // The picture of the page in the admin scrolls, but nothing in it leads anywhere.
      onClickCapture={preview ? (e) => { if ((e.target as Element).closest?.("a")) { e.preventDefault(); e.stopPropagation(); } }
        : countTap}>
      <StorefrontThemeStyle design={design} />
      <style>{LINK_PAGE_CSS}</style>
      {page.layout === "photo" && cover && <img src={cover} alt="" className="fm-lp-cover" />}
      <main>
        <header className="fm-lp-shop">
          {page.layout !== "photo" && page.photo && <img src={page.photo} alt="" className="fm-lp-face" />}
          <h1 className="fm-lp-name"><Link to="/">{logo ? <img src={design.logoUrl} alt={name} className="fm-lp-logo" /> : name}</Link></h1>
          {page.intro && <p className="fm-lp-intro">{page.intro}</p>}
        </header>
        {blocks}
        {/* Everything on it sold out, or nothing on it yet: the shop itself is still one tap away. */}
        {!blocks.length && !waiting && linkCard("shop", { to: "/", title: c("bookTimeLinksQuickShop") })}
      </main>
    </div>
  );
}
