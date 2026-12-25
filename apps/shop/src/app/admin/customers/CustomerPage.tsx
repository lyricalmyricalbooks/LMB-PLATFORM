// One customer, on a page of their own (24 December 2026; it was a window): what they spend and how often they come
// back, the one thing worth doing for them, everything that happened in one list, and the note beside it. What the page
// says is worked out in customerStory.ts; the list page (Customers.tsx) reads the records and hands them over.
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { CalendarDays, MessageSquare, Reply } from "lucide-react";
import toast from "react-hot-toast";
import { adminApi } from "../api";
import { paymentText, timeText } from "../bookingsView";
import type { Booking, PackRow } from "../bookingsApi";
import type { BookAgain } from "../BookingWindows";
import { ClientFiles } from "../ClientFiles.tsx";
import { ClientPoints } from "../ClientPoints.tsx";
import { ClientVisits } from "../ClientVisits.tsx";
import { copyText } from "../clipboard";
import { firstName } from "../customerBoard";
import { agoWords, clientCard, CONSENT_LABELS, type Consent, type CustomerRow } from "../customerInsights";
import { IssueDialog } from "../GiftCardIssue";
import { messagesData } from "../messagesApi";
import { hasReplied, isUnread, type ContactMessage } from "../messageState";
import { ReplyBox } from "../messages/ReplyBox";
import { MONEY_SIGN } from "../moneySign";
import { telHref } from "../orderLines";
import { loadOrderBooks } from "../ordersStore";
import { lastPlace } from "../peopleStore";
import { PaymentLinkDialog } from "../PaymentLinkDialog";
import type { PhotoFinder } from "../productPhotos";
import { Bars, Board, BoardTile, FilterTabs, ListCard, Photo, PhotoStack, RowPic, TileList, TileRow } from "../riso/board";
import { MoreMenu } from "../riso/calm";
import { EmptyState, InkButton, PageActions, PageHead, SecondaryButton, StatusBadge } from "../riso/components";
import { copyWord, useShopWords } from "../shopWords";
import { shopTimeZone } from "../../../shared/shopTimeZone";
import { ClientCardView, bookingDay } from "./ClientCardView";
import { CustomerNotes, type CustomerNote } from "./CustomerNotes";
import { gapWords, happened, lastAddress, letterTo, phoneOf, spentByMonth, usualGap, whatTheyBuy, worthDoing, type Happened } from "./customerStory";
import "./customerPage.css";

const ZONE = shopTimeZone();
const money = (n: number) => `${MONEY_SIGN}${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const round = (n: number) => `${MONEY_SIGN}${n.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
const day = (at: number) => new Date(at).toLocaleDateString(undefined, { month: "short", day: "numeric", ...(new Date(at).getFullYear() === new Date().getFullYear() ? {} : { year: "numeric" }) });
const month = (at: number) => new Date(at).toLocaleDateString(undefined, { month: "long", year: "numeric" });
const FIRST = 12;
type Kind = "all" | "order" | "booking" | "message";
const isKind = (h: Happened, k: Kind) => k === "all" || h.kind === k || (k === "message" && h.kind === "reply");

export type CustomerPageProps = {
  customer: CustomerRow; onBack: () => void; onOpenOrder: (id: string) => void; shopName: string;
  /** The group they are in, in this shop's words ("Best customer"). */
  group: string; consent: Consent; hasAccount: boolean;
  note: CustomerNote | null; notesState: "loading" | "ok" | "failed"; onRetryNotes: () => void; onSaveNote: (next: CustomerNote) => Promise<void>; knownTags: string[];
  photoOf: PhotoFinder;
  /** What they bought in person, in a line. */
  inPerson?: string;
  /** The shop has Bookings; a services shop also keeps a client card, visits, files and points. */
  bookingsOn: boolean; services: boolean; packs: PackRow[]; onBook: (again: BookAgain) => void;
};

export function CustomerPage(p: CustomerPageProps) {
  const { customer: c, photoOf, services } = p;
  const w = useShopWords();
  const name = c.name || c.email;
  const first = firstName(c);
  const [messages, setMessages] = useState<ContactMessage[] | null>(null);
  const [messagesFailed, setMessagesFailed] = useState(false);
  const [kind, setKind] = useState<Kind>("all");
  const [shown, setShown] = useState(FIRST);
  const [answering, setAnswering] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [selling, setSelling] = useState(false);
  const [credit, setCredit] = useState(false);
  useEffect(() => {
    let live = true;
    messagesData.from([c.key, c.email]).then((m) => { if (live) setMessages(m); }, () => { if (live) { setMessages([]); setMessagesFailed(true); } });
    return () => { live = false; };
  }, [c.key, c.email]);

  const said = messages || [];
  const booked = useMemo(() => (c.bookings || []) as Booking[], [c.bookings]);
  const card = useMemo(() => clientCard(booked, p.packs, c.key, Date.now()), [booked, p.packs, c.key]);
  const hasCard = booked.length > 0 || (services && p.bookingsOn);
  const phone = phoneOf(c, said, p.note?.phone);
  const months = useMemo(() => spentByMonth(c.orders), [c.orders]);
  const gap = useMemo(() => usualGap(c.orders), [c.orders]);
  const buys = useMemo(() => whatTheyBuy(c.orders), [c.orders]);
  const story = useMemo(() => happened(c, messages || []), [c, messages]);
  const worth = useMemo(() => worthDoing(c, messages || [], { hasNote: !!p.note?.note.trim() || !!p.note?.tags.length }), [c, messages, p.note]);
  const address = lastAddress(c.orders);
  const list = story.filter((h) => isKind(h, kind));
  const count = (k: Kind) => story.filter((h) => (k === "message" ? h.kind === "message" : isKind(h, k))).length;
  const tabs = ([["order", "Orders"], ["booking", "Bookings"], ["message", "Messages"]] as const).filter(([k]) => count(k) > 0);
  const buyer = { name: c.name, email: c.email, phone, address: lastPlace(c.orders) };
  const newest = c.orders.reduce<any>((a, o) => (!a || Date.parse(o.createdAt) > Date.parse(a.createdAt) ? o : a), null);
  const book = p.bookingsOn ? () => p.onBook({ ...(card.again || { serviceId: "", staffId: "" }), name: c.name, email: c.email, phone }) : undefined;

  const answer = (id: string) => {
    setKind("all"); setAnswering(id);
    const at = story.findIndex((h) => h.key === `m-${id}`);
    if (at >= shown) setShown(at + 1);
    const m = said.find((x) => x.id === id);
    if (m && isUnread(m)) void messagesData.setStatus(id, "read").catch(() => {});
    window.setTimeout(() => document.getElementById(`cu-m-${id}`)?.scrollIntoView({ block: "center", behavior: "smooth" }), 60);
  };
  const act = () => {
    if (worth.what === "answer" && worth.id) return answer(worth.id);
    if (worth.what === "order" && worth.id) return p.onOpenOrder(worth.id);
    window.location.href = letterTo(c, worth.what, p.shopName, buys[0]?.title);
  };

  const row = (h: Happened): ReactNode => {
    if (h.kind === "order") {
      const items = (h.order.items || []).filter((i: any) => i && !i.promoGift);
      return (
        <button type="button" className="cu-row" onClick={() => p.onOpenOrder(h.order.id)}>
          <PhotoStack size={46} items={items.map((i: any) => ({ src: photoOf({ id: i.id ?? i.bookId, title: i.title }), name: i.title }))} />
          <span className="cu-words"><strong>{h.title}</strong><span>{day(h.at)}, {h.note.replace(/^[A-Z](?=[a-z])/, (x) => x.toLowerCase())}</span></span>
          <b data-gone={h.refunded || undefined}>{money(h.amount)}</b>
        </button>
      );
    }
    if (h.kind === "booking") {
      const b = h.booking;
      const state = b.status === "cancelled" ? "Cancelled" : b.noShow ? "Didn't come" : h.coming ? "Coming up" : "Came in";
      return (
        <a className="cu-row" href="#bookings"><RowPic icon={CalendarDays} tone="sky" />
          <span className="cu-words"><strong>{h.title}</strong><span>{bookingDay(b.start)}, {timeText(b.start, ZONE)}, {state}</span></span><span className="cu-side">{paymentText(b)}</span></a>
      );
    }
    if (h.kind === "reply") return <div className="cu-row"><RowPic icon={Reply} tone="mint" /><span className="cu-words"><strong>You replied</strong><span>{day(h.at)}</span><p>{h.words}</p></span></div>;
    const m = h.message, open = answering === m.id;
    return (
      <div className="cu-row" id={`cu-m-${m.id}`}>
        <RowPic icon={MessageSquare} tone="lilac" />
        <span className="cu-words">
          <strong>{h.title}{h.waiting && !hasReplied(m) ? <StatusBadge glyph={false} tone="warning">Waiting</StatusBadge> : null}</strong><span>{day(h.at)}</span><p>{h.words}</p>
          {open && <ReplyBox autoFocus message={m} order={newest} draft={drafts[m.id] || ""} onDraft={(t) => setDrafts((d) => ({ ...d, [m.id]: t }))}
            onSent={(r) => { setMessages((all) => (all || []).map((x) => (x.id === m.id ? { ...x, status: "replied", replies: [...(x.replies || []), r] } : x))); setAnswering(null); }} />}
        </span>
        {!open && <SecondaryButton size="sm" onClick={() => answer(m.id)}>Answer</SecondaryButton>}
      </div>
    );
  };

  let heading = "";
  return (
    <div className="cu">
      <PageHead title={name} back={{ label: w("Customers"), onClick: p.onBack }}
        description={[c.name ? c.email : "", p.group, c.firstOrderAt ? `first order ${month(c.firstOrderAt)}` : ""].filter(Boolean).join(", ")} />
      <PageActions>
        <a className="rp-btn rp-btn-primary" href={letterTo(c, "none", p.shopName)}>Write to {first}</a>
        <MoreMenu actions={[
          { label: `New order for ${first}`, onSelect: () => setSelling(true) },
          telHref(phone) ? { label: `Call ${phone}`, onSelect: () => { window.location.href = telHref(phone); } } : null,
          book ? { label: card.again ? "Book them in again" : "Book them in", onSelect: book } : null,
          { label: "Give store credit", onSelect: () => setCredit(true) },
          { label: "Copy email address", onSelect: () => { void copyText(c.email, "Email address"); } },
          address.length ? { label: "Copy postal address", onSelect: () => { void copyText([name, ...address].join("\n"), "Address"); } } : null,
        ]} />
      </PageActions>

      <Board label={`${name} at a glance`}>
        {c.orderCount > 0 || !hasCard ? (
          <BoardTile title={`What ${first} has spent`} aside={c.orderCount > 1 ? `${c.orderCount} orders, ${round(c.avgOrder)} each` : c.orderCount === 1 ? "One order" : undefined} tone="mint">
            <p className="rp-btile-big">{round(c.totalSpent)}</p>
            {c.orderCount > 0 ? <Bars tone="ink" ends label="Spent each month, the last twelve" bars={months.map((x, i) => ({ key: x.key, value: x.spent, strong: i === 11, tip: `${month(x.at)}: ${round(x.spent)}`, axis: i === 0 ? new Date(x.at).toLocaleDateString(undefined, { month: "short", year: "numeric" }) : i === 11 ? "This month" : undefined }))} />
              : <p className="rp-btile-note">{p.inPerson || (c.segment === "moved" ? "Brought over from your old shop. Nothing ordered here yet." : "Nothing ordered here yet.")}</p>}
          </BoardTile>
        ) : (
          <BoardTile title="Next visit" tone="mint">
            <p className="rp-btile-big" data-size="words">{card.next ? `${bookingDay(card.next.start)}, ${timeText(card.next.start, ZONE)}` : "Nothing booked"}</p>
            <p className="rp-btile-note">{card.next ? `${card.next.serviceName}${card.next.staffName ? ` with ${card.next.staffName}` : ""}` : card.lastVisit ? `Last came ${bookingDay(card.lastVisit)}` : "They haven't been in yet."}</p>
            {book && <div className="rp-btile-foot"><InkButton onClick={book}>{card.again ? "Book again" : "Book a visit"}</InkButton></div>}
          </BoardTile>
        )}
        <BoardTile title="How often" chart="lilac" art="calendar">
          <p className="rp-btile-big" data-size="words">{gap ? gapWords(gap) : c.orderCount > 1 ? "Came back" : c.orderCount === 1 ? "Once so far" : card.visits ? `${card.visits} ${card.visits === 1 ? "visit" : "visits"}` : "Not yet"}</p>
          {c.lastOrderAt > 0 && <p className="rp-btile-note">Last order {agoWords(c.daysSinceLast)}</p>}
        </BoardTile>
        <BoardTile title="Worth doing" phone tone={worth.button ? "apricot" : undefined} art={worth.button ? undefined : "chat"} chart="lilac">
          <p className="rp-btile-line"><strong>{messages === null ? "Looking…" : worth.title}</strong></p>
          {messages !== null && <p className="rp-btile-note cu-clip">{worth.note}</p>}
          {messages !== null && worth.button && <div className="rp-btile-foot"><InkButton onClick={act}>{worth.button}</InkButton></div>}
        </BoardTile>
      </Board>

      <div className="cu-cols">
        <div className="cu-main">
          {hasCard && services && <section className="cu-card"><ClientCardView card={card} phone={phone} email={c.email} again={card.again ? book : undefined} bookFirst={card.again ? undefined : book} /></section>}
          <ListCard label={`Everything with ${name}`} head={tabs.length > 1 ? (
            <FilterTabs<Kind> label="What to show" value={kind} onChange={(k) => { setKind(k); setShown(FIRST); }}
              tabs={[{ id: "all", label: "Everything" }, ...tabs.map(([id, label]) => ({ id, label, count: count(id) }))]} />
          ) : undefined}>
            {list.length ? (
              <ul className="cu-list">{list.slice(0, shown).map((h) => {
                const head = h.kind === "booking" && h.coming ? "Coming up" : month(h.at);
                const fresh = head !== heading;
                heading = head;
                return <li key={h.key} data-first={fresh || undefined}>{fresh && <h3>{head}</h3>}{row(h)}</li>;
              })}</ul>
            ) : <EmptyState inline title="Nothing here yet" description={messages === null ? "Looking for their messages…" : `Orders, messages${p.bookingsOn ? ", bookings" : ""} and your replies show here as they happen.`} />}
            {list.length > shown && <div className="cu-older"><SecondaryButton onClick={() => setShown(shown + 24)}>Show older</SecondaryButton></div>}
            {messagesFailed && <p className="cu-foot">Their messages couldn't be read just now.</p>}
          </ListCard>
          {hasCard && services && <section className="cu-card"><ClientVisits email={c.key} /></section>}
          {hasCard && services && <section className="cu-card"><ClientFiles email={c.key} /></section>}
        </div>

        <aside className="cu-side-col" aria-label={`About ${name}`}>
          <section className="cu-card">
            <h2>{services ? "Private notes" : "Your note"}</h2>
            <CustomerNotes stored={p.note} state={p.notesState} onRetry={p.onRetryNotes} onSave={p.onSaveNote} knownTags={p.knownTags} services={services} showPhone={services || p.bookingsOn || !!p.note?.phone} phoneFound={phone} />
          </section>
          {buys.length > 0 && (
            <section className="cu-card">
              <h2>What {first} buys</h2>
              <TileList label={`What ${name} buys`}>{buys.slice(0, 5).map((b) => (
                <TileRow key={b.key} media={<Photo src={photoOf({ id: b.id, title: b.title })} name={b.title} size={46} />} name={b.title} note={`${b.copies} ${copyWord(w, b.copies)}, last ${day(b.lastAt)}`} />
              ))}</TileList>
              {buys.length > 5 && <p className="cu-soft">And {buys.length - 5} more.</p>}
            </section>
          )}
          {hasCard && services && <section className="cu-card"><ClientPoints email={c.key} /></section>}
          <section className="cu-card">
            <h2>About {first}</h2>
            <dl className="cu-facts">
              {phone && <div><dt>Phone</dt><dd>{telHref(phone) ? <a href={telHref(phone)}>{phone}</a> : phone}</dd></div>}
              {address.length > 0 ? <div><dt>Last parcel went to</dt><dd>{address.map((l) => <span key={l}>{l}</span>)}</dd></div>
                : (c.city || c.country) && <div><dt>Where</dt><dd>{[c.city, c.country].filter(Boolean).join(", ")}</dd></div>}
              <div><dt>Newsletter</dt><dd>{CONSENT_LABELS[p.consent]}</dd></div>
              <div><dt>Account on your website</dt><dd>{p.hasAccount ? "Yes" : "No"}</dd></div>
              {p.inPerson && c.orderCount > 0 && <div data-in-person=""><dt>In person</dt><dd>{p.inPerson}</dd></div>}
            </dl>
          </section>
        </aside>
      </div>

      <PaymentLinkDialog open={selling} onClose={() => setSelling(false)} loadBooks={loadOrderBooks} makeLink={adminApi.makePaymentLink}
        customer={buyer} onMade={(id) => { setSelling(false); toast.success("Order made. Copy its payment link or email it from the order."); p.onOpenOrder(id); }} />
      {credit && <IssueDialog credit initial={{ recipientName: c.name.slice(0, 100), recipientEmail: c.email, note: `Store credit for ${name}`.slice(0, 500), message: "Store credit to spend in the shop." }} onClose={() => setCredit(false)} onIssued={() => toast.success("Store credit made. It's listed in Gift cards.")} />}
    </div>
  );
}
