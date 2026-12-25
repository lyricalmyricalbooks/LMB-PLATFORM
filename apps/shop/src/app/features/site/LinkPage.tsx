// The link page (/links): the shop's page for its Instagram or TikTok bio. The owner builds it at Marketing › Links
// (admin/LinkPageEditor.tsx); the rules and the older bookings-only page it replaces are in shared/linkPage.ts, and what
// each card shows right now in linkPageCards.ts. No website menu or footer: only the shop's name (which opens the shop)
// and the cards. While it is off, a visitor lands on the shop's front page, never on an error.
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, Navigate, useLocation } from "react-router";
import { ArrowUpRight, ChevronRight } from "lucide-react";
import { useSEO } from "../../lib/seo";
import { useCurrency } from "../../CurrencyContext";
import { linkPageShown, type LinkCard, type LinkPage as Page } from "../../../shared/linkPage";
import { bookingFrom } from "./bookEmbed";
import { askBooking } from "./bookTimeAsk";
import { isBookingPreview } from "./bookTimePreview";
import { bookingLocale, cardPrice, moneyText, peopleFor, shownLength, slotText, type BookingInfo, type BookingServiceView } from "./bookTimeRules";
import { hitBookingChannelOnce } from "./bookingVisit";
import { cardProducts, cardServices, giftCardProduct, linkedProduct, photoUrl, productNow, type ProductNow } from "./linkPageCards";
import { LINK_PAGE_CSS } from "./linkPageStyle";
import { photoSrcSet } from "./photoSources";
import { directionsUrl, hoursRows } from "./serviceSections";
import { shopSocialLinks } from "./socialAccounts";
import { StorefrontThemeStyle } from "./StorefrontThemeStyle";
import { designNumber } from "./designNumber";
import { getCopy } from "./storeCopy";
import { useSiteData } from "./useSiteData";
import { shopTimeZone } from "../../../shared/shopTimeZone";

type Slot = { day: string; start: string };
/** Another website, an email or a phone number the owner gave no words for: "example.com". */
const ownName = (to: string) => (to.startsWith("/") ? "" : to.replace(/^(https:\/\/(www\.)?|mailto:|tel:)/, "").replace(/[/?#].*$/, ""));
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
  const cameFrom = bookingFrom(search, false);
  const preview = isBookingPreview();
  // undefined while it loads, null when it can't be read.
  const [info, setInfo] = useState<BookingInfo | null | undefined>(undefined);
  const [next, setNext] = useState<Record<string, Slot>>({});
  const takesBookings = (settings as any)?.bookingsLive === true || preview;
  const page = useMemo(() => linkPageShown(settings, info === undefined ? undefined : info?.links || null), [settings, info]);
  const shown = page && page !== "loading" ? page : null;

  const asks = takesBookings && (page === "loading" || !!shown?.cards.some((c) => !c.off && (c.kind === "services" || c.kind === "hours")));
  useEffect(() => {
    if (!asks) return;
    let live = true;
    askBooking("bookingInfo").then((r) => { if (live) setInfo(r as BookingInfo); }, () => { if (live) setInfo(null); });
    return () => { live = false; };
  }, [asks]);

  const services = useMemo(() => (info?.on && shown ? shown.cards.filter((c) => c.kind === "services" && !c.off).flatMap((c) => cardServices(c, info.services || [])) : []), [info, shown]);
  const ids = [...new Set(services.map((s) => s.id))].slice(0, 12).join(" ");
  useEffect(() => {
    if (!ids) return;
    let live = true;
    // A time that can't be read is left out: the service still opens its own page.
    askBooking("bookingNextAvailableBatch", { serviceIds: ids.split(" "), days: 7 }).then((r) => { if (live) setNext((r.nextByService as Record<string, Slot>) || {}); }, () => {});
    return () => { live = false; };
  }, [ids]);
  const on = !!shown;
  useEffect(() => { if (on && takesBookings) hitBookingChannelOnce(cameFrom, "links"); }, [on, takesBookings, cameFrom]);

  // Nothing is known about the shop yet: wait, rather than send somebody away from a page that is on.
  if (loading || page === "loading") return <div data-fm-store className="fm-lp fm-page" aria-busy="true"><StorefrontThemeStyle design={settings?.design} /><style>{LINK_PAGE_CSS}</style></div>;
  if (!shown) return <Navigate to="/" replace />;
  return <Drawn page={shown} settings={settings} books={books || []} info={info || null} next={next} cameFrom={cameFrom} preview={preview} />;
}

function Drawn({ page, settings, books, info, next, cameFrom, preview }: { page: Page; settings: any; books: any[]; info: BookingInfo | null; next: Record<string, Slot>; cameFrom: string; preview: boolean }) {
  const design = settings.design;
  const c: Copy = (key, vars) => getCopy(design, key, vars);
  const { formatPrice } = useCurrency();
  const name = c("siteName");
  const lowAt = designNumber(design, "lowStockCardThreshold", 5);
  const cards = page.cards.filter((card) => !card.off);
  const from = cameFrom ? `from=${encodeURIComponent(cameFrom)}` : "";
  const book = (extra = "") => { const q = [extra, from].filter(Boolean).join("&"); return `/book${q ? `?${q}` : ""}`; };
  const price = (p: ProductNow) => (p.from ? c("bookTimeFromPrice", { price: formatPrice(p.price) }) : formatPrice(p.price));
  const productLine = (p: ProductNow) => (p.soldOut ? c("searchStockOut") : p.soon ? "" : [price(p), p.left ? c("onlyLeft", { count: p.left }) : ""].filter(Boolean).join(", "));

  const top = cards.find((card) => card.kind === "top" && card.to), above = top && linkedProduct(top.to, books)?.id;
  const productsOf = (card: LinkCard) => cardProducts(card, books, lowAt, above);
  // The Big photo layout without a photo of its own borrows one the big card isn't already showing.
  const cover = page.photo || (page.layout !== "photo" ? "" : photoUrl(cards.flatMap((card) => (card.kind === "products" ? productsOf(card).map((p) => p.photo).reverse() : card === top ? [] : [card.photo])).concat(top?.photo).find(Boolean), 960));
  useSEO({ title: name, exactTitle: true, description: page.intro || undefined, noindex: true, ...(cover ? { image: cover } : {}) });

  /** A link card's words, photo and place, or null when what it opens is gone. */
  const linkOf = (card: LinkCard) => {
    const product = linkedProduct(card.to, books);
    // The designer's own view keeps a card that isn't finished yet, so it doesn't vanish while it is being filled in.
    if (product === null || (!preview && !card.to)) return null;
    const p = product ? productNow(product, lowAt) : null;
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
      const all = info?.on ? info.services || [] : [], list = cardServices(card, all);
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
      const rows = !card.note && info?.on ? hoursRows(info.hours, info.today, bookingLocale()) : [];
      const open = rows.some((r) => r.windows.length) ? rows : [];
      const places = card.address ? [{ id: "own", name: "", address: card.address }] : info?.on ? (info.locations || []).filter((l) => l.address) : [];
      return !!(card.note || open.length || places.length) && (
        <section key={card.id} className="fm-lp-card fm-lp-text">
          <h2>{card.title || c("bookTimeLinksHoursHeading")}</h2>
          {card.note && <p>{card.note}</p>}
          {!!open.length && <dl className="fm-lp-hours">{open.map((r) => [<dt key={`${r.weekday}d`} data-today={r.today || undefined}>{r.day}</dt>, <dd key={`${r.weekday}h`} data-today={r.today || undefined}>{r.windows.join(", ") || c("bookTimeHoursClosed")}</dd>])}</dl>}
          {places.map((l) => <div key={l.id}>{l.name && places.length > 1 && <b>{l.name}</b>}<p>{l.address}</p><a href={directionsUrl(l.address || "")} target="_blank" rel="noopener noreferrer">{c("linkPageDirections")}</a></div>)}
        </section>
      );
    }
    return !!(card.title || card.note || card.photo) && <section key={card.id} className="fm-lp-card fm-lp-text">{card.photo && <img src={card.photo} alt="" loading="lazy" />}{card.title && <h2>{card.title}</h2>}{card.note && <p>{card.note}</p>}</section>;
  };

  // In the Tiles layout, links that follow each other sit two by two.
  const drawn = cards.map((card) => ({ card, node: draw(card), square: page.layout === "tiles" && (card.kind === "link" || card.kind === "gifts") }))
    .filter(({ node }) => (Array.isArray(node) ? node.some(Boolean) : !!node));
  const blocks: ReactNode[] = [];
  for (let i = 0; i < drawn.length; i++) {
    if (!drawn[i].square) { blocks.push(drawn[i].node); continue; }
    const run: ReactNode[] = [], key = drawn[i].card.id;
    while (i < drawn.length && drawn[i].square) run.push(drawn[i++].node);
    i -= 1;
    blocks.push(<div key={key} className="fm-lp-tiles">{run}</div>);
  }
  const waiting = info === null && cards.some((card) => card.kind === "services") && settings.bookingsLive === true;
  const logo = !page.photo && design?.logoUrl;
  return (
    <div data-fm-store data-studio-target="copy:Link page|style:colors" data-studio-label="Link page" className="fm-lp fm-page font-sans" data-layout={page.layout}
      // The picture of the page in the admin scrolls, but nothing in it leads anywhere.
      onClickCapture={preview ? (e) => { if ((e.target as Element).closest?.("a")) { e.preventDefault(); e.stopPropagation(); } } : undefined}>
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
