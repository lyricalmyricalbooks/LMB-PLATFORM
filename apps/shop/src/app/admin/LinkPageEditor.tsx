// Marketing › Links: the page behind the link in the shop's Instagram or TikTok bio (plan of 25 December 2026). The owner
// picks what is on it and in what order, and sees it in a phone as they go; prices, stock and free times come from the shop.
// Rules: shared/linkPage.ts. The page itself: features/site/LinkPage.tsx. Saved by adminApi.saveLinkPage.
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUp, ChevronDown, Copy, ExternalLink, Plus, Share2, X } from "lucide-react";
import toast from "react-hot-toast";
import { shopProfile } from "../../lib/shopProfile";
import { shopNameFromSettings } from "../../shared/shopIdentity";
import { EASY_LINK_CARDS, LINK_WORDS, MAX_CARD_ITEMS, MAX_LINK_CARDS, cardDays, cleanLinkPage, linkPageFrom, linkedEventId, newLinkCard, readLinkInput, starterLinkPage, type LinkCard, type LinkCardKind, type LinkPage } from "../../shared/linkPage";
import { shopCollections } from "../features/site/categoryMembership.mjs";
import { isLiveBook } from "../features/site/liveBook";
import { isGiftCardProduct } from "../features/site/promotions";
import { shopSocialLinks } from "../features/site/socialAccounts";
import { askTimetable } from "../features/site/classesAsk";
import type { TimetableInfo } from "../features/site/classesRules";
import { askEvents } from "../features/site/eventsAsk";
import type { EventsInfo } from "../features/site/eventsRules";
import { cardClasses, cardEvents, eventIsOn, linkedProduct, photoUrl, productNow } from "../features/site/linkPageCards";
import { addDays, dayOf } from "../../shared/bookingTimes";
import { DEFAULT_COPY, getCopy } from "../features/site/storeCopy";
import { featureOn } from "../../shared/featureSwitches";
import { shopTimeZone } from "../../shared/shopTimeZone";
import { adminApi } from "./api";
import { readBookingSetup, useBookingsOn } from "./bookingsApi";
import { copyText } from "./clipboard";
import { isExampleProduct } from "./exampleProducts";
import { KINDS, KIND_ORDER, LAYOUTS, cardName, cardProblem, cardWhen, movedCard, placeOf } from "./linkPageKinds";
import { linkPageData, linkResults, type LinkCounts } from "./linkPageResults";
import { LinkPageNumbers } from "./LinkPageNumbers";
import { LinkPhone } from "./LinkPhone";
import { getOrdersCached } from "./ordersCache";
import { PhotoField } from "./PhotoField";
import { plainError } from "./plainError";
import { RowPic } from "./riso/board";
import { MoreMenu } from "./riso/calm";
import { Checkbox, Dialog, ErrorState, GhostButton, LoadingState, PageActions, PrimaryButton, SaveBar, SecondaryButton, SectionCard, SelectField, TextArea, TextField } from "./riso/components";
import { useSettingsDirty } from "./settingsDirty";
import { ShareLinkPage } from "./ShareLinkPage";
import { useShopSells, useShopWords } from "./shopWords";
import { useDesignerBookings } from "./studio/designerBookings";
import { linkOptions, type PickOption } from "./studio/pickers";
import { buildPreviewState } from "./studio/studioWorkflow";
import { useWaysOn } from "./waysApi";
import "./linkPage.css";

type Named = { id: string; name: string };
type Shop = { books: any[]; pages: any[]; collections: any[]; services: Named[]; /** As the website sees them; null when the shop has none or they can't be read. */ events: EventsInfo | null; weeks: TimetableInfo[] | null; saved: LinkPage; mine: boolean };
const OTHER_SITE = "another-website";
/** This week's classes and next week's, as the page itself asks for them. */
const twoWeeks = async (): Promise<TimetableInfo[] | null> => {
  const first = await askTimetable();
  if (!first.on || !first.from) return null;
  const after = addDays(first.from, 7);
  const second = first.lastDay && after <= first.lastDay ? await askTimetable(after).catch(() => null) : null;
  return second ? [first, second] : [first];
};
/** The newest product people can buy that has a photo, as the address its card opens; "" when there is none. */
const firstPictured = (books: any[]): string => {
  const at = (b: any) => Number(b.createdAt?.toMillis?.() ?? Date.parse(b.createdAt)) || 0;
  const one = [...books].sort((a, b) => at(b) - at(a)).find((b) => { const now = isLiveBook(b) && !isGiftCardProduct(b) && productNow(b); return now && now.photo && !now.soldOut && !now.soon && now; });
  return one ? productNow(one).href : "";
};
/** The shop's own sentence about itself (Text & labels), never the one every new shop starts with. */
const ownLine = (design: any): string => {
  const said = design?.copy?.siteDefaultDescription;
  return typeof said === "string" && said.trim() && said !== DEFAULT_COPY.siteDefaultDescription ? getCopy(design, "siteDefaultDescription") : "";
};
const linkAddress = () => `${shopProfile.siteUrl}/links`;

export function LinkPageEditor({ settings, onSaved, onOpen }: { settings: any; onSaved: (page: LinkPage) => void; onOpen: (page: "social" | "giftCards") => void }) {
  const w = useShopWords(), sells = useShopSells();
  const bookings = useBookingsOn(true);
  const ways = useWaysOn().join(" ");
  const [shop, setShop] = useState<Shop | null>(null);
  const [failed, setFailed] = useState(false);
  const [draft, setDraft] = useState<LinkPage | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [counts, setCounts] = useState<LinkCounts | "failed" | null>(null);
  const [orders, setOrders] = useState<any[] | null>(null);
  const last = useRef("");
  const { stage: sampled } = useDesignerBookings({ sells, live: settings?.bookingsLive === true, standIn: false, hidden: false });

  const load = async () => {
    setFailed(false);
    try {
      const [books, pages, collections, setup, events, weeks] = await Promise.all([adminApi.getAllBooks(), adminApi.getPages(), adminApi.getCollections(), bookings ? readBookingSetup() : null,
        // Only for choosing and for the picture: the page still opens without them.
        ways.includes("events") ? askEvents("eventsInfo").then((r) => (r.on ? r as EventsInfo : null), () => null) : null, ways.includes("classes") ? twoWeeks().catch(() => null) : null]);
      const own = (books as any[]).filter((b) => !isExampleProduct(b));
      const services = (setup?.services || []).filter((s) => s.active).map((s) => ({ id: s.id, name: s.name }));
      const mine = !!settings?.linkPage && Array.isArray(settings.linkPage.cards);
      // Never saved here: a shop whose older bookings page is showing carries on from it; anyone else gets a page filled in and off.
      const saved = mine ? cleanLinkPage(settings.linkPage) : settings?.bookingsLive === true ? linkPageFrom(setup?.settings.links) : starterLinkPage({ products: own.some((b) => isLiveBook(b)), services: services.length > 0, events: ways.includes("events"), classes: ways.includes("classes"), signup: featureOn(settings, "newsletter"),
          // The newest product with a photo goes on top, and the shop's own line from Text & labels under its name: a page that looks like the shop before anything is typed.
          top: firstPictured(own), intro: ownLine(settings?.design) });
      setShop({ books: own, pages, collections, services, events, weeks, saved, mine });
      const before = last.current;
      last.current = JSON.stringify(saved);
      setDraft((d) => (d && JSON.stringify(d) !== before ? d : saved));
    } catch { setFailed(true); }
  };
  // Whether the shop takes bookings, and what else it sells, arrives a moment after the page opens.
  useEffect(() => { void load(); }, [bookings, ways]); // eslint-disable-line react-hooks/exhaustive-deps

  // The last four weeks, only for a page that is on; the editor never waits for them.
  const isOn = shop?.saved.on === true;
  useEffect(() => {
    if (!isOn) return;
    let here = true;
    void Promise.all([linkPageData.counts().catch(() => "failed" as const), getOrdersCached().catch(() => null)]).then(([c, o]) => { if (here) { setOrders(o); setCounts(c); } });
    return () => { here = false; };
  }, [isOn]);
  const results = useMemo(() => (counts && counts !== "failed" ? linkResults(counts, orders) : null), [counts, orders]);

  const dirty = !!shop && !!draft && JSON.stringify(draft) !== JSON.stringify(shop.saved);
  useSettingsDirty("linkPage", dirty);

  const places = useMemo((): PickOption[] => {
    const all = linkOptions({ books: shop?.books, pages: (shop?.pages || []).filter((p) => p.status === "published"), categories: settings?.design?.categories });
    const on: Record<string, boolean> = { "/book": bookings, "/events": ways.includes("events"), "/classes": ways.includes("classes"), "/support": ways.includes("giving") };
    return [
      ...all.filter((o) => o.id.startsWith("fixed:") && on[o.value] !== false).map((o) => ({ ...o, group: "Your shop", label: o.value === "/" ? "Your home page" : o.label })),
      ...(ways.includes("memberships") ? [{ id: "way:members", value: "/membership", label: "Memberships", group: "Your shop" }] : []),
      ...(ways.includes("rentals") ? [{ id: "way:rentals", value: "/rentals", label: "Rentals", group: "Your shop" }] : []),
      ...(shop?.events?.events || []).filter((e) => eventIsOn(e, Date.now())).map((e) => ({ id: `event:${e.id}`, value: `/events?event=${encodeURIComponent(e.id)}`, label: e.title, group: "Events" })),
      ...all.filter((o) => o.id.startsWith("book:") && o.hint !== "Not on sale yet"),
      ...shopCollections(shop?.collections || []).filter((c) => !c.hidden).map((c) => ({ id: `col:${c.id}`, value: `/collections/${c.slug}`, label: c.name, group: "Collections" })),
      ...all.filter((o) => o.id.startsWith("cat:")), ...all.filter((o) => o.id.startsWith("page:")),
    ];
  }, [shop, settings, bookings, ways]);
  const state = useMemo(() => shop && draft ? buildPreviewState({ ...settings, linkPage: { ...draft, on: true }, ...(sampled ? { previewBookings: sampled } : {}), ...(shop.events ? { previewEvents: shop.events } : {}), ...(shop.weeks ? { previewWeeks: shop.weeks } : {}) }, settings?.design || {}, shop.pages, shop.books) : null, [shop, draft, settings, sampled]);

  if (failed && !shop) return <ErrorState title="Your link page couldn't be loaded" description="It still works for anyone who opens it. Check your connection, then try again." onRetry={() => void load()} />;
  if (!shop || !draft) return <LoadingState label="Loading…" />;

  const { saved } = shop;
  const name = shopNameFromSettings(settings);
  const change = (patch: Partial<LinkPage>) => setDraft({ ...draft, ...patch });
  const setCard = (id: string, patch: Partial<LinkCard>) => change({ cards: draft.cards.map((c) => (c.id === id ? { ...c, ...patch } : c)) });
  const save = async (next: LinkPage, done = "Saved") => {
    setSaving(true);
    try {
      const kept = await adminApi.saveLinkPage(next);
      setShop({ ...shop, saved: kept, mine: true });
      last.current = JSON.stringify(kept);
      setDraft(kept);
      onSaved(kept);
      toast.success(done);
      return true;
    } catch (err) { toast.error(plainError(err, "That didn't save. Your changes are still on screen")); return false; }
    finally { setSaving(false); }
  };
  const add = (kind: LinkCardKind) => {
    const card = newLinkCard(kind, draft.cards.map((c) => c.id));
    change({ cards: kind === "top" ? [card, ...draft.cards] : [...draft.cards, card] });
    setOpen(card.id);
    setAdding(false);
  };
  const opensOf = (card: LinkCard) => placeOf(card.to, places)?.label || (/^https:/.test(card.to) ? card.to.replace(/^https:\/\/(www\.)?/, "").replace(/\/$/, "") : card.to.replace(/^(mailto|tel):/, ""));
  const nowMs = Date.now(), zone = shopTimeZone(), today = dayOf(nowMs, zone);
  const isGone = (card: LinkCard) => (/^\/(products|books)\//.test(card.to) || (!!linkedEventId(card.to) && !!shop.events)) && !placeOf(card.to, places);
  /** Why a card that is ready isn't on the page right now. */
  const hiddenNow = (card: LinkCard) => {
    if (card.kind === "events" && shop.events && !cardEvents(card, shop.events.events || [], nowMs).length) return "Hidden until an event is on sale";
    if (card.kind === "classes" && shop.weeks && !cardClasses(card, shop.weeks, zone, nowMs).length) return "Hidden until a class has places";
    const product = card.kind === "link" || card.kind === "top" ? linkedProduct(card.to, shop.books) : null;
    return product && productNow(product).soldOut ? "Hidden while it's sold out" : "";
  };
  const shown = draft.cards.filter((c) => !c.off).length;
  // For a Story: the page's own photos first, then the newest products'.
  const live = shop.books.filter((b) => isLiveBook(b) && !isGiftCardProduct(b)), top = draft.cards.find((c) => c.kind === "top" && !c.off), first = top && linkedProduct(top.to, live);
  const storyPhotos = !sharing ? [] : [...new Set([top?.photo, draft.photo, ...[...(first ? [first] : []), ...live.slice(0, 8)].map((b) => photoUrl(productNow(b).photo, 1080))])].filter((src): src is string => !!src).slice(0, 5);
  const products = shop.books.filter((b) => isLiveBook(b) && !isGiftCardProduct(b)).map((b) => ({ id: b.id, name: b.title || "No name yet" }));
  const eventNames = (shop.events?.events || []).filter((e) => eventIsOn(e, nowMs)).map((e) => ({ id: e.id, name: `${e.title}, ${new Date(e.start).toLocaleDateString(undefined, { timeZone: zone, day: "numeric", month: "short" })}` }));
  const classNames = [...(shop.weeks?.[0]?.classes || []), ...(shop.weeks?.[0]?.courses || [])].map((k) => ({ id: k.id, name: k.name }));
  const sellsNow: Partial<Record<LinkCardKind, boolean>> = { events: ways.includes("events"), classes: ways.includes("classes"), signup: featureOn(settings, "newsletter") };
  const pickable = KIND_ORDER.filter((k) => sellsNow[k] !== false && (k !== "services" || shop.services.length > 0) && (k !== "products" || products.length > 0) && !(KINDS[k].once && draft.cards.some((c) => c.kind === k)));

  return (
    <div className="lp-page">
      {saved.on && <PageActions><a className="rp-btn rp-btn-secondary" href={linkAddress()} target="_blank" rel="noreferrer"><ExternalLink size={16} aria-hidden /> View page</a></PageActions>}
      <div className="lp-grid">
        <div className="lp-side">
          <section className="lp-status" data-on={saved.on || undefined} aria-labelledby="lp-status">
            <div>
              <h2 id="lp-status">{saved.on ? "Your link" : "Not on yet"}</h2>
              {saved.on ? <p className="lp-address">{linkAddress().replace(/^https?:\/\//, "")}</p> : <p>We filled it in from your shop. Look it over, then turn it on.</p>}
            </div>
            {saved.on ? (
              <span className="lp-status-acts">
                <SecondaryButton onClick={() => { void copyText(linkAddress(), "Link"); }}><Copy size={16} aria-hidden /> Copy link</SecondaryButton>
                <PrimaryButton onClick={() => setSharing(true)}><Share2 size={16} aria-hidden /> Share it</PrimaryButton>
                <MoreMenu label="More for your link page" actions={[{ label: "Turn the page off", onSelect: () => { void save({ ...draft, on: false }, "Your link page is off. The link opens your shop instead."); } }]} />
              </span>
            ) : <PrimaryButton onClick={() => { void save({ ...draft, on: true }, "Your link page is on").then((ok) => { if (ok) setSharing(true); }); }} disabled={saving}>Turn it on</PrimaryButton>}
          </section>
          {saved.on && counts === "failed" && <p className="lp-hint lp-quiet">Your visits and sales couldn't be loaded just now.</p>}
          {saved.on && results && <LinkPageNumbers results={results} page={saved} ordersRead={!!orders} nameOf={(id) => { const card = saved.cards.find((c) => c.id === id); return card ? cardName(card, opensOf(card)) : ""; }} />}

          <SectionCard title="On your page" flush collapsible={false} actions={draft.cards.length < MAX_LINK_CARDS && <SecondaryButton size="sm" onClick={() => setAdding(true)}><Plus size={15} aria-hidden /> Add something</SecondaryButton>}>
            {draft.cards.length ? (
              <ul className="lp-cards">
                {draft.cards.map((card, i) => {
                  const kind = KINDS[card.kind], title = cardName(card, opensOf(card)), problem = cardProblem(card, isGone(card)) || (cardDays(card, today) === "over" ? cardWhen(card, today) : ""), when = hiddenNow(card) || cardWhen(card, today), isOpen = open === card.id;
                  return (
                    <li key={card.id} data-off={card.off || undefined} data-open={isOpen || undefined}>
                      <div className="lp-row">
                        <span className="lp-move">
                          <button type="button" className="lp-icon" disabled={i === 0} aria-label={`Move ${title} up`} onClick={() => change({ cards: movedCard(draft.cards, i, -1) })}><ArrowUp size={16} aria-hidden /></button>
                          <button type="button" className="lp-icon" disabled={i === draft.cards.length - 1} aria-label={`Move ${title} down`} onClick={() => change({ cards: movedCard(draft.cards, i, 1) })}><ArrowDown size={16} aria-hidden /></button>
                        </span>
                        <button type="button" className="lp-open" aria-expanded={isOpen} aria-controls={`lp-${card.id}`} onClick={() => setOpen(isOpen ? null : card.id)}>
                          <RowPic icon={kind.icon} tone={kind.tone} />
                          <span className="lp-name"><strong>{title}</strong>{(problem || when || title !== kind.name) && <em data-problem={problem ? "" : undefined}>{problem || when || kind.name}</em>}</span>
                          <ChevronDown size={18} aria-hidden className="lp-chevron" />
                        </button>
                        <button type="button" role="switch" aria-checked={!card.off} aria-label={`Show ${title}`} className="rp-toggle-track" onClick={() => setCard(card.id, { off: !card.off })} />
                      </div>
                      {isOpen && (
                        <div className="lp-edit" id={`lp-${card.id}`}>
                          <CardForm card={card} places={places} products={products} services={shop.services} events={eventNames} classes={classNames} settings={settings} w={w} set={(patch) => setCard(card.id, patch)} onOpen={onOpen} />
                          <Days card={card} today={today} set={(patch) => setCard(card.id, patch)} />
                          <GhostButton onClick={() => { change({ cards: draft.cards.filter((c) => c.id !== card.id) }); setOpen(null); }}>Take it off the page</GhostButton>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : <p className="lp-none">Nothing on it yet. Add your first thing.</p>}
            {shown > EASY_LINK_CARDS && <p className="lp-none">That's {shown} things. People tap the first few most, so a shorter page often does better.</p>}
          </SectionCard>

          <SectionCard title="Top and layout" collapsible={false}>
            <div className="lp-fields">
              <PhotoField photo={draft.photo} onChange={(photo) => change({ photo })} folder="links" label="Photo" hint={settings?.design?.logoUrl ? "You, your shop or your work. Your logo shows without one." : "You, your shop or your work."} shape="square" />
              <TextField label="A line about your shop (optional)" value={draft.intro} maxLength={LINK_WORDS.intro} placeholder="Handmade in small batches" onChange={(e) => change({ intro: e.target.value })} />
              <fieldset className="lp-layouts">
                <legend>Layout</legend>
                {LAYOUTS.map((l) => (
                  <label key={l.id} data-picked={draft.layout === l.id || undefined}>
                    <input type="radio" name="lp-layout" className="rp-sr-only" checked={draft.layout === l.id} onChange={() => change({ layout: l.id })} />
                    <span className="lp-art" data-art={l.id} aria-hidden="true"><i /><i /><i /><i /></span>{l.name}
                  </label>
                ))}
              </fieldset>
              <p className="lp-hint">Colours and fonts follow your website.</p>
            </div>
          </SectionCard>
        </div>
        <aside className="lp-look" aria-label="How it looks">
          <LinkPhone state={state} name={name} look={open} />
          {draft.cards.some((c) => !c.off && c.kind === "services") && <p className="lp-hint">The free times here are examples. Your page shows real ones.</p>}
        </aside>
      </div>
      <SaveBar dirty={dirty} saving={saving} onSave={() => void save(draft)} onDiscard={() => { setDraft(saved); setOpen(null); }} />
      {sharing && <ShareLinkPage siteUrl={shopProfile.siteUrl} shop={name} design={settings?.design} photos={storyPhotos} onClose={() => setSharing(false)} />}
      <Dialog open={adding} onClose={() => setAdding(false)} title="Add something" size="md" savesItself mark={null}>
        <ul className="lp-kinds">
          {pickable.map((k) => <li key={k}><button type="button" onClick={() => add(k)}><RowPic icon={KINDS[k].icon} tone={KINDS[k].tone} /><span><strong>{KINDS[k].name}</strong><em>{KINDS[k].about}</em></span></button></li>)}
        </ul>
      </Dialog>
    </div>
  );
}

function CardForm({ card, places, products, services, events, classes, settings, w, set, onOpen }: {
  card: LinkCard; places: PickOption[]; products: Named[]; services: Named[]; events: Named[]; classes: Named[]; settings: any; w: (text: string) => string; set: (patch: Partial<LinkCard>) => void; onOpen: (page: "social" | "giftCards") => void;
}) {
  const title = (label: string, usual: string, hint?: string) => <TextField label={label} value={card.title} maxLength={LINK_WORDS.title} placeholder={usual} hint={hint} onChange={(e) => set({ title: e.target.value })} />;
  if (card.kind === "social") {
    const accounts = shopSocialLinks(settings);
    return <p className="lp-hint">{accounts.length ? `Shows ${accounts.map((a) => a.name).join(", ")}. ` : "You haven't added any accounts yet, so nothing shows. "}<button type="button" className="lp-inline" onClick={() => onOpen("social")}>{accounts.length ? "Change them in Settings" : "Add them in Settings"}</button></p>;
  }
  if (card.kind === "gifts") {
    const both = !card.items.length, has = (id: string) => both || card.items.includes(id);
    const flip = (id: "gifts" | "memberships", on: boolean) => {
      const next = (["gifts", "memberships"] as const).filter((k) => (k === id ? on : has(k)));
      // Neither ticked is the same as the card being off.
      set(next.length ? { items: next.length === 2 ? [] : next, off: false } : { off: true });
    };
    return <div className="lp-fields"><Checkbox label="Gift cards" checked={has("gifts")} onChange={(e) => flip("gifts", e.target.checked)} /><Checkbox label="Memberships" checked={has("memberships")} onChange={(e) => flip("memberships", e.target.checked)} /><p className="lp-hint">Each shows only while your shop sells it.</p></div>;
  }
  if (card.kind === "products") return <div className="lp-fields">{title("Heading", "New in")}<Picks list={products} items={card.items} usual="The newest four" own="Ones I pick" add={w("Add a book")} set={(items) => set({ items })} /></div>;
  if (card.kind === "services") return <div className="lp-fields">{title("Heading", "Book a time")}<Picks list={services} items={card.items} usual="The first six" own="Ones I pick" add="Add a service" set={(items) => set({ items })} /></div>;
  if (card.kind === "events") return <div className="lp-fields">{title("Heading", "What's on")}<Picks list={events} items={card.items} usual="The next four" own="Ones I pick" add="Add an event" byDate set={(items) => set({ items })} /></div>;
  if (card.kind === "classes") return <div className="lp-fields">{title("Heading", "Classes")}<Picks list={classes} items={card.items} usual="All of them, next four dates" own="Ones I pick" add="Add a class" byDate set={(items) => set({ items })} /></div>;
  if (card.kind === "signup") return <div className="lp-fields">{title("Heading", getCopy(settings?.design, "newsletterHeading"))}<TextArea label="Words (optional)" value={card.note} rows={2} maxLength={LINK_WORDS.note} hint="Leave both empty to use the words on your website's sign-up box." onChange={(e) => set({ note: e.target.value })} /></div>;
  if (card.kind === "hours") return (
    <div className="lp-fields">
      {title("Heading", "Hours & location")}
      <TextArea label="When you're open" value={card.note} rows={3} maxLength={LINK_WORDS.note} placeholder={"Tuesday to Saturday, 11 to 6"} hint={services.length ? "Leave it empty to show your booking hours." : undefined} onChange={(e) => set({ note: e.target.value })} />
      <TextField label="Address (optional)" value={card.address} maxLength={LINK_WORDS.address} hint="Anyone can see it, with a link to directions." onChange={(e) => set({ address: e.target.value })} />
    </div>
  );
  const photo = <PhotoField photo={card.photo} onChange={(url) => set({ photo: url })} folder="links" label="Photo (optional)" hint={card.kind === "text" ? "Shown across the top of it." : w("A book brings its own photo.")} />;
  if (card.kind === "text") return <div className="lp-fields">{title("Heading (optional)", "")}<TextArea label="Words" value={card.note} rows={3} maxLength={LINK_WORDS.note} onChange={(e) => set({ note: e.target.value })} />{photo}</div>;
  return (
    <div className="lp-fields">
      <Opens to={card.to} places={places} w={w} set={(to) => set({ to })} />
      {title("Words on it", placeOf(card.to, places)?.label || "", "Leave it empty to use the name of what it opens.")}
      <TextField label="A line under it (optional)" value={card.note} maxLength={LINK_WORDS.note} onChange={(e) => set({ note: e.target.value })} />
      {card.kind === "top" && <TextField label="Button" value={card.button} maxLength={LINK_WORDS.button} placeholder="Open" onChange={(e) => set({ button: e.target.value })} />}
      {photo}
    </div>
  );
}

/** Always on the page, or only on some days. */
function Days({ card, today, set }: { card: LinkCard; today: string; set: (patch: Partial<LinkCard>) => void }) {
  const [some, setSome] = useState(!!(card.from || card.until));
  const wrong = !!card.from && !!card.until && card.until < card.from;
  return (
    <div className="lp-fields">
      <SelectField label="When does it show?" value={some ? "some" : "always"} onChange={(e) => { const on = e.target.value === "some"; setSome(on); set(on ? { from: today } : { from: "", until: "" }); }}>
        <option value="always">Always</option><option value="some">Only on some days</option>
      </SelectField>
      {some && (
        <div className="lp-days">
          <TextField label="First day" type="date" value={card.from} onChange={(e) => set({ from: e.target.value })} />
          <TextField label="Last day (optional)" type="date" value={card.until} min={card.from || undefined} error={wrong ? "This is before the first day." : undefined} onChange={(e) => set({ until: e.target.value })} />
        </div>
      )}
    </div>
  );
}

/** What a card opens: a page of the shop from the list, or another website typed in. */
function Opens({ to, places, w, set }: { to: string; places: PickOption[]; w: (text: string) => string; set: (to: string) => void }) {
  const place = placeOf(to, places), listed = !!place;
  const [own, setOwn] = useState(!!to && !listed && !to.startsWith("/"));
  const [typed, setTyped] = useState(own ? to.replace(/^(mailto|tel):/, "") : "");
  const groups = [...new Set(places.map((o) => o.group))];
  const bad = own && !!typed.trim() && !readLinkInput(typed, shopProfile.siteUrl);
  return (
    <>
      <SelectField label="What does it open?" value={own ? OTHER_SITE : place?.value ?? to} onChange={(e) => { const other = e.target.value === OTHER_SITE; setOwn(other); setTyped(""); set(other ? "" : e.target.value); }}>
        {!own && !listed && <option value={to}>{to ? "No longer in your shop" : "Pick one"}</option>}
        {groups.map((g) => <optgroup key={g} label={w(g)}>{places.filter((o) => o.group === g).map((o) => <option key={o.id} value={o.value}>{o.id.startsWith("fixed:") ? w(o.label) : o.label}</option>)}</optgroup>)}
        <optgroup label="Something else"><option value={OTHER_SITE}>Another website, an email or a phone number</option></optgroup>
      </SelectField>
      {own && <TextField label="Its address" value={typed} placeholder="www.example.com" error={bad ? "That doesn't look like an address. Copy it from your browser and paste it here." : undefined} onChange={(e) => { setTyped(e.target.value); set(readLinkInput(e.target.value, shopProfile.siteUrl)); }} />}
    </>
  );
}

/** The newest (or first) ones by themselves, or the ones the owner picks, in their order. */
function Picks({ list, items, usual, own, add, byDate, set }: { list: Named[]; items: string[]; usual: string; own: string; add: string; /** They show by date, so there is no order to choose. */ byDate?: boolean; set: (items: string[]) => void }) {
  const [picking, setPicking] = useState(items.length > 0);
  const left = list.filter((o) => !items.includes(o.id));
  return (
    <>
      <SelectField label="Which ones?" value={picking ? "own" : "usual"} onChange={(e) => { const mine = e.target.value === "own"; setPicking(mine); if (!mine) set([]); }}>
        <option value="usual">{usual}</option><option value="own">{own}</option>
      </SelectField>
      {picking && !!items.length && (
        <ul className="lp-picks">
          {items.map((id, i) => { const name = list.find((o) => o.id === id)?.name || "No longer in your shop"; return (
            <li key={id}><span>{name}</span>
              {!byDate && <button type="button" className="lp-icon" disabled={i === 0} aria-label={`Move ${name} up`} onClick={() => set(movedCard(items, i, -1))}><ArrowUp size={15} aria-hidden /></button>}
              <button type="button" className="lp-icon" aria-label={`Take off ${name}`} onClick={() => set(items.filter((x) => x !== id))}><X size={15} aria-hidden /></button></li>
          ); })}
        </ul>
      )}
      {picking && items.length < MAX_CARD_ITEMS && !!left.length && (
        <SelectField label={add} hideLabel value="" onChange={(e) => { if (e.target.value) set([...items, e.target.value]); }}>
          <option value="">{add}</option>{left.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
        </SelectField>
      )}
    </>
  );
}
