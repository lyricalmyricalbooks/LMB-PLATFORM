// Home's tiles (Home redesign "The workbench", Julian picked it 24 December 2026): one big tile with the day's main job and
// the photos of what it is about, money beside it, then small tiles that exist only while they hold something. Nothing here
// reads Firestore: HomePage gathers it all and packs the rows (homeJobs.ts).
import { Suspense, lazy, useId, type ReactNode } from "react";
import { Banknote, Bell, BookOpen, CalendarDays, ChevronRight, DatabaseBackup, Gift, Inbox, Mail, Package, PackageOpen, ShieldCheck, ShoppingBag, Sparkles, Star, Users, Wrench, type LucideIcon } from "lucide-react";
import { ActionMenu, PrimaryButton, SecondaryButton, type MenuAction } from "../riso/components";
import { Bars, Initials, Photo, PhotoStack, RowPic, longWord, type Bar, type BoardTone } from "../riso/board";
import { TileArt } from "../riso/tileArt";
import { useShopWords } from "../shopWords";
import { addDays, shopDayKey } from "../../lib/shopDay";
import { shopTimeZone } from "../../../shared/shopTimeZone";
import { dateFormat } from "../../../shared/dateFormats";
import { addDays as bookingDays, balanceDue, dayOf } from "../../../shared/bookingTimes";
import type { Booking, Waiting } from "../bookingsApi";
import { dayText, moneyText, timeText } from "../bookingsView";
import type { ContactMessage } from "../Messages";
import type { MoneyDueRow } from "../stockroom/moneyDue";
import { money, moneyFigure, orderHref } from "./OverviewParts";
import { orderStatusWords, type Order } from "./overviewInsights";
import { agoText, dueText, itemsLine, quote, recentBest, weekNote } from "./homeFigures";
import type { HomeJob } from "./homeJobs";
import { startsIn, type ServicesDay } from "./servicesHome";

export type Photos = Record<string, string>;
/** A small tile, and the same thing as lines for a phone, where the small tiles become one short list. */
export type SmallTile = { id: string; node: ReactNode; lines: ReactNode[] };

const ZONE = shopTimeZone();
const firstName = (name: string) => name.trim().split(/\s+/)[0] || "";

// ── Pieces ────────────────────────────────────────────────────────────────────────────────────────────────────────────

export function Tile({ title, aside, tone, lead, foot, className, children }: {
  title: ReactNode; aside?: ReactNode; tone?: BoardTone; lead?: boolean; foot?: ReactNode; className?: string; children?: ReactNode;
}) {
  const id = useId();
  return (
    <section className={`rp-ht${className ? ` ${className}` : ""}`} data-tone={tone} data-lead={lead || undefined} aria-labelledby={id}>
      <div className="rp-ht-top"><h2 id={id}>{title}</h2>{aside}</div>
      {children}
      {foot && <div className="rp-ht-foot">{foot}</div>}
    </section>
  );
}

/** A quiet underlined link in a tile's corner or foot. */
export const TileLink = ({ onClick, children }: { onClick: () => void; children: ReactNode }) => <button type="button" className="rp-home-link" onClick={onClick}>{children}</button>;

/** One row of a tile: its picture, a name, a line under it, then an amount, or an arrow when it opens something. */
export function HomeRow({ pic, title, note, end, href, onOpen, menu, ...data }: {
  pic: ReactNode; title: ReactNode; note?: ReactNode; end?: ReactNode; href?: string; onOpen?: () => void; menu?: { label: string; actions: MenuAction[] }; [data: `data-${string}`]: string | undefined;
}) {
  const inside = (
    <>
      {pic}
      <span className="rp-hr-words"><strong>{title}</strong>{note ? <span>{note}</span> : null}</span>
      {end !== undefined ? <span className="rp-hr-end">{end}</span> : !menu && (href || onOpen) ? <ChevronRight className="rp-hr-go" size={18} aria-hidden /> : null}
    </>
  );
  return (
    <li className="rp-hr" {...data}>
      {href ? <a className="rp-hr-main" href={href}>{inside}</a> : onOpen ? <button type="button" className="rp-hr-main" onClick={onOpen}>{inside}</button> : <span className="rp-hr-main">{inside}</span>}
      {menu && <ActionMenu label={menu.label} actions={menu.actions} />}
    </li>
  );
}
export const Rows = ({ label, children }: { label: string; children: ReactNode }) => <ul className="rp-hrows" aria-label={label}>{children}</ul>;

/** The picture beside each kind of job, on the colour that kind has everywhere: stock sky, money mint, people lilac. */
const JOB_LOOK: Record<string, [LucideIcon, BoardTone]> = {
  Orders: [Package, "apricot"], Sales: [ShoppingBag, "mint"], Payments: [Banknote, "mint"], Stock: [PackageOpen, "sky"], Books: [BookOpen, "sky"],
  Emails: [Mail, "lilac"], Backups: [DatabaseBackup, "sky"], "Gift cards": [Gift, "lilac"], "Pre-orders": [CalendarDays, "sky"], Reviews: [Star, "lilac"], Messages: [Inbox, "lilac"], Privacy: [ShieldCheck, "lilac"],
  Fees: [Banknote, "mint"], Setup: [Wrench, "sky"], People: [Users, "lilac"], "Tidy up": [Sparkles, "sky"],
};
function JobPic({ kind }: { kind: string }) {
  const w = useShopWords();
  const [own, tone] = JOB_LOOK[kind] || [Bell, "apricot" as const];
  return <RowPic icon={own === BookOpen && w("Books") !== "Books" ? ShoppingBag : own} tone={tone} />;
}

const orderPhoto = (o: Order, photos: Photos) => { const l: any = o.items?.[0]; return { src: l ? photos[l.id] : undefined, name: l?.title || l?.name || "" }; };
const buyer = (o: Order) => o.customer?.name || o.customer?.email || "Customer";
const town = (o: any) => String((o.shippingAddress || o.customer?.address)?.city || "").trim();

// ── The lead ──────────────────────────────────────────────────────────────────────────────────────────────────────────

function LeadHead({ title, big, line, action }: { title: ReactNode; big: string; line?: ReactNode; action?: ReactNode }) {
  const id = useId();
  return (
    <div className="rp-hl-head">
      <div>
        <h2 id={id}>{title}</h2>
        <strong className="rp-hl-big" data-long={longWord(big)} data-words={big.length > 16 || undefined}>{big}</strong>
        {line && <p>{line}</p>}
      </div>
      {action}
    </div>
  );
}
const Lead = ({ tone, children, label, side }: { tone?: BoardTone; children: ReactNode; label: string; side?: boolean }) =>
  <section className="rp-ht rp-hl" data-lead="" data-tone={tone} data-side={side || undefined} aria-label={label}>{children}</section>;

/** "Ada's has waited longest, 2 days." (pure). */
export function waitedLine(orders: Array<Order & { ageDays: number }>): string {
  const [o] = orders;
  if (!o) return "";
  const days = `${o.ageDays} day${o.ageDays === 1 ? "" : "s"}`;
  if (o.ageDays < 1) return orders.length === 1 ? "Ordered today." : "All ordered today.";
  const who = o.customer?.name ? firstName(o.customer.name) : "";
  if (orders.length === 1) return who ? `${who} has waited ${days}.` : `Waiting ${days}.`;
  return who ? `${who} has waited longest, ${days}.` : `The longest has waited ${days}.`;
}

/** The day's main job for a shop that sends things: whose parcels wait, with a photo of what goes in each. */
export function ParcelsLead({ orders, photos, onStart }: { orders: Array<Order & { ageDays: number }>; photos: Photos; onStart: () => void }) {
  const shown = orders.slice(0, 5);
  return (
    <Lead tone="apricot" label="To pack and send">
      <LeadHead title="To pack and send" big={`${orders.length.toLocaleString()} ${orders.length === 1 ? "parcel" : "parcels"}`} line={waitedLine(orders)}
        action={<PrimaryButton onClick={onStart}>Start packing</PrimaryButton>} />
      <ul className="rp-hparcels" data-count={shown.length} aria-label="Waiting longest first">
        {shown.map((o) => (
          <li key={o.id}>
            <a href={orderHref(o.id)}>
              <Photo {...orderPhoto(o, photos)} />
              <span><strong>{buyer(o)}</strong><span>{town(o) || itemsLine(o.items || [])}</span></span>
            </a>
          </li>
        ))}
      </ul>
    </Lead>
  );
}

/** Someone or something a leading job is about, on a white card. */
export type AboutCard = { key: string; pic: ReactNode; title: string; note?: string; href?: string };
export const ordersAbout = (orders: Order[], photos: Photos): AboutCard[] => orders.slice(0, 4).map((o) => ({
  key: o.id, href: orderHref(o.id), title: buyer(o), pic: <Photo {...orderPhoto(o, photos)} size={44} />, note: [money(o.total ?? 0), itemsLine(o.items || [])].filter(Boolean).join(", "),
}));
function About({ cards, label }: { cards: AboutCard[]; label: string }) {
  return <ul className="rp-habout" aria-label={label}>{cards.map((c) => <HomeRow key={c.key} pic={c.pic} title={c.title} note={c.note} href={c.href} end={null} />)}</ul>;
}

/** With no parcels to send, the most pressing job leads, beside whoever it is about. */
export function JobLead({ job, about }: { job: HomeJob; about: AboutCard[] }) {
  return (
    <Lead tone="apricot" side={about.length > 0} label="Needs a look first">
      <div className="rp-hl-words" role={job.danger ? "alert" : undefined}>
        <h2>Needs a look first</h2>
        <strong className="rp-hl-big" data-words="" data-long={longWord(job.title)}>{job.title}</strong>
        {job.detail && <p>{job.detail}</p>}
        <div className="rp-ht-foot">
          <PrimaryButton onClick={job.onOpen}>{job.action}</PrimaryButton>
          {job.onHide && <TileLink onClick={job.onHide}>{job.hideWords || "Hide for now"}</TileLink>}
        </div>
      </div>
      {about.length > 0 ? <About cards={about} label="Who it is about" /> : <TileArt name="parcel" />}
    </Lead>
  );
}

/** Nothing to pack: said plainly, beside the last orders that came in. */
export function QuietLead({ title, big, line, latest, action }: { title: string; big: string; line: string; latest: AboutCard[]; action?: ReactNode }) {
  return (
    <Lead side label={title}>
      <div className="rp-hl-words">
        <h2>{title}</h2>
        <strong className="rp-hl-big" data-words="">{big}</strong>
        <p>{line}</p>
        {action && <div className="rp-ht-foot">{action}</div>}
      </div>
      {latest.length > 0 ? <About cards={latest} label="Latest orders" /> : <TileArt name="parcel" />}
    </Lead>
  );
}

export const LeadWaiting = ({ words }: { words: string }) => <Lead label="Home"><p className="rp-hwait" role="status">{words}</p></Lead>;

/** The day's appointments, the next one named large. */
export function AppointmentsLead({ day, now, onCalendar }: { day: ServicesDay; now: number; onCalendar: () => void }) {
  const { next, today } = day;
  const after = day.upcoming[0];
  const at = Math.max(0, next ? today.indexOf(next) : today.length - 5);
  // Five at a time, the next one among them; what is finished stays while there is room.
  const from = Math.max(0, Math.min(at, today.length - 5));
  const shown = today.slice(from, from + 5);
  const soon = next ? startsIn(next.start, now) : "";
  const later = after ? `${firstName(after.customer.name)} is next, ${whenDay(after, now)} at ${timeText(after.start, ZONE)}.` : "Nothing booked for the next week yet.";
  return (
    <Lead tone="lilac" label="Appointments">
      <LeadHead title={!next ? "Today" : soon === "now" ? "Here now" : `Next, ${soon}`}
        big={next ? `${firstName(next.customer.name)} at ${timeText(next.start, ZONE)}` : today.length ? "All done for today" : "Nothing booked today"}
        line={next ? `${next.serviceName}${next.staffName ? ` with ${next.staffName}` : ""}. ${today.length} ${today.length === 1 ? "appointment" : "appointments"} today.` : later}
        action={next ? <a className="rp-btn rp-btn-primary" href={clientHref(next)}>Open {firstName(next.customer.name)}'s card</a> : <PrimaryButton onClick={onCalendar}>Open calendar</PrimaryButton>} />
      {shown.length > 0 && (
        <ul className="rp-hvisits" aria-label="Today's appointments">
          {shown.map((b) => (
            <li key={b.id} data-now={b === next || undefined} data-past={Date.parse(b.end) <= now || undefined}>
              <a href={clientHref(b)}><strong>{b.customer.name}</strong><span>{b.serviceName}</span><span className="rp-hvisit-at">{timeText(b.start, ZONE)}{b.noShow ? ", didn't come" : ""}</span></a>
            </li>
          ))}
        </ul>
      )}
    </Lead>
  );
}
/** Clients, searched to this one (Customers reads `#customers?q=`). */
const clientHref = (b: Booking) => `#customers?q=${encodeURIComponent(b.customer.email)}`;
function whenDay(b: Booking, now: number): string {
  const day = dayOf(Date.parse(b.start), ZONE), today = dayOf(now, ZONE);
  return day === bookingDays(today, 1) ? "tomorrow" : day === bookingDays(today, -1) ? "yesterday" : day === today ? "today" : dayText(day);
}

// ── Money ─────────────────────────────────────────────────────────────────────────────────────────────────────────────

export type WeekMoney = { today: number; week: number; lastWeek: number; /** Seven days, today last. */ bars: number[]; /** Twelve weeks, this one last: drawn when the week took nothing. */ weeks?: number[] };

/** The week's takings, a bar a day. A quiet week shows the last twelve weeks instead of an empty chart. */
export function MoneyTile({ figures, failed, note, now, onAnalytics, onRetry }: {
  figures: WeekMoney | null; failed: boolean; /** Said after the figures ("From appointments."). */ note?: string; now: number; onAnalytics: () => void; onRetry: () => void;
}) {
  const byWeek = !!figures && figures.week <= 0 && Math.max(...(figures.weeks || []), 0) > 0;
  const today = shopDayKey(now);
  const day = (key: string, options: Intl.DateTimeFormatOptions) => dateFormat(undefined, { timeZone: "UTC", ...options }).format(new Date(`${key}T12:00:00Z`));
  const total = figures ? (byWeek ? figures.weeks!.reduce((n, v) => n + v, 0) : figures.week) : 0;
  const bars: Bar[] = !figures ? [] : byWeek
    ? figures.weeks!.map((value, i, all) => { const start = addDays(today, -(all.length - 1 - i) * 7 - 6); return { key: start, value, strong: i === all.length - 1, axis: i === 0 ? day(start, { month: "short", day: "numeric" }) : i === all.length - 1 ? "This week" : undefined, tip: `Week of ${day(start, { month: "short", day: "numeric" })}: ${money(value)}` }; })
    : figures.bars.map((value, i, all) => { const key = addDays(today, i - all.length + 1), last = i === all.length - 1; return { key, value, strong: last, axis: day(key, { weekday: "narrow" }), tip: `${last ? "Today" : day(key, { weekday: "long" })}: ${money(value)}` }; });
  return (
    <Tile tone="mint" className="rp-hmoney" title={byWeek ? "Last 12 weeks" : "Last 7 days"} aside={<TileLink onClick={onAnalytics}>Analytics</TileLink>}>
      <div className="rp-hmoney-body">
        <div>
          <strong className="rp-hl-big" data-money="">{figures ? moneyFigure(total) : failed ? "—" : "…"}</strong>
          <p>{figures ? [byWeek ? "Nothing in the last 7 days." : weekNote(figures.today, figures.lastWeek), note].filter(Boolean).join(" ") : failed ? <>Couldn't be loaded. <TileLink onClick={onRetry}>Try again</TileLink></> : "Counting…"}</p>
        </div>
        {figures && <Bars bars={bars} ends={byWeek} tone="ink" label={byWeek ? "Takings a week, the last 12 weeks" : "Takings a day, the last 7 days"} />}
      </div>
    </Tile>
  );
}

// ── Small tiles ───────────────────────────────────────────────────────────────────────────────────────────────────────

const more = (n: number) => (n > 0 ? <span className="rp-hmore">and {n} more</span> : null);

/** The parcels, small, when appointments lead the page. */
export function parcelsTile(orders: Array<Order & { ageDays: number }>, photos: Photos, onStart: () => void): SmallTile {
  const rows = orders.slice(0, 3).map((o) => <HomeRow key={o.id} pic={<Photo {...orderPhoto(o, photos)} size={44} />} title={buyer(o)} note={town(o) || itemsLine(o.items || [])} href={orderHref(o.id)} end={null} />);
  const title = `${orders.length} ${orders.length === 1 ? "parcel" : "parcels"} to send`;
  return {
    id: "parcels",
    node: <Tile tone="apricot" title={title} foot={<><SecondaryButton onClick={onStart}>Start packing</SecondaryButton>{more(orders.length - rows.length)}</>}><Rows label="Parcels to send">{rows}</Rows></Tile>,
    lines: [<HomeRow key="parcels" pic={<Photo {...orderPhoto(orders[0], photos)} size={44} />} title={title} note={waitedLine(orders)} onOpen={onStart} />],
  };
}

export type StockRow = { key: string; bookId: string; title: string; note: string; out: boolean };
/** Sold out first, then low, then what will sell out soon: one list, each product once. */
export function runningOutTile(rows: StockRow[], photos: Photos, onReorder: () => void, onHide: () => void, reorder: string): SmallTile {
  const shown = rows.slice(0, 3);
  const pic = (r: StockRow) => <Photo src={photos[r.bookId]} name={r.title} size={44} />;
  const out = rows.filter((r) => r.out).length;
  return {
    id: "stock",
    node: (
      <Tile tone="sky" title="Running out" aside={<ActionMenu label="More for Running out" actions={[{ label: "Hide until it changes", onSelect: onHide }]} />}
        foot={<><SecondaryButton onClick={onReorder}>{reorder}</SecondaryButton>{more(rows.length - shown.length)}</>}>
        <Rows label="Products running out">{shown.map((r) => <HomeRow key={r.key} pic={pic(r)} title={r.title} note={r.note} />)}</Rows>
      </Tile>
    ),
    lines: [<HomeRow key="stock" pic={pic(rows[0])} title={rows.length === 1 ? rows[0].title : `${rows.length} products running out`} note={rows.length === 1 ? rows[0].note : `${rows[0].title}: ${rows[0].note.toLowerCase()}${out > 1 ? `, ${out} sold out in all` : ""}`} onOpen={onReorder} />],
  };
}

export const messageTime = (m: ContactMessage) => { const v: any = m.createdAt; return v?.toDate ? v.toDate().getTime() : new Date(v || 0).getTime(); };
/** The newest message nobody has answered, in the customer's own words. */
export function messageTile(m: ContactMessage, count: number, now: number, onOpen: () => void): SmallTile {
  const words = quote(m.message || m.subject || ""), at = messageTime(m);
  const who = m.name || m.email;
  const note = [at > 0 ? agoText(at, now) : "", count > 1 ? `${count - 1} more waiting` : ""].filter(Boolean).join(", ");
  return {
    id: "message",
    node: (
      <Tile tone="lilac" title="Waiting for an answer">
        <blockquote className="rp-hquote">“{words}”</blockquote>
        <div className="rp-ht-foot rp-hfrom"><Initials name={who} plain size={44} /><span className="rp-hr-words"><strong>{who}</strong><span>{note}</span></span><SecondaryButton onClick={onOpen}>Reply</SecondaryButton></div>
      </Tile>
    ),
    lines: [<HomeRow key="message" pic={<Initials name={who} size={44} />} title={count > 1 ? `${count} messages to answer` : `${firstName(who)} is waiting for an answer`} note={`“${quote(m.message || m.subject || "", 60)}”`} onOpen={onOpen} />],
  };
}

/** Invoices sent and not paid, the latest first. */
export function owedTile(owed: MoneyDueRow[], today: string, onOpen: () => void): SmallTile {
  const shown = owed.slice(0, 3);
  const one = owed.every((r) => r.code === owed[0].code);
  const total = one ? moneyText(Math.round(owed.reduce((n, r) => n + r.amount, 0) * 100), owed[0].code) : "";
  const amount = (r: MoneyDueRow) => moneyText(Math.round(r.amount * 100), r.code);
  const who = (r: MoneyDueRow) => r.who || (r.ref ? `Invoice ${r.ref}` : "No name");
  return {
    id: "owed",
    node: (
      <Tile title="Owed to you" aside={owed.length > 1 && total ? <strong className="rp-hsum">{total}</strong> : undefined} foot={<><TileLink onClick={onOpen}>Open invoices</TileLink>{more(owed.length - shown.length)}</>}>
        <Rows label="Invoices not paid yet">{shown.map((r) => <HomeRow key={r.id} pic={<Initials name={who(r)} size={44} />} title={who(r)} note={dueText(r.dueDate, today)} end={amount(r)} />)}</Rows>
      </Tile>
    ),
    lines: [<HomeRow key="owed" pic={<RowPic icon={Banknote} tone="mint" />} title={owed.length === 1 || !total ? `${who(owed[0])} owes ${amount(owed[0])}` : `${total} owed to you`} note={owed.length === 1 ? dueText(owed[0].dueDate, today) : `${who(owed[0])}: ${dueText(owed[0].dueDate, today).toLowerCase()}`} onOpen={onOpen} />],
  };
}

/** How many of the other jobs a tile lists; the rest open in a window. */
export const JOBS_SHOWN = 4;
export const jobRow = (j: HomeJob, onDone: (j: HomeJob) => void) => (
  <HomeRow key={j.key} pic={<JobPic kind={j.kind} />} title={j.title} note={j.detail} onOpen={j.onOpen} data-danger={j.danger ? "" : undefined}
    menu={{ label: `More for ${j.title}`, actions: [j.onHide ? { label: j.hideWords || "Hide for now", onSelect: j.onHide } : { label: "Mark done", onSelect: () => onDone(j) }] }} />
);
/** Every other job, one line each. */
export function jobsTile(jobs: HomeJob[], title: string, onDone: (j: HomeJob) => void, onAll: () => void): SmallTile {
  // One past the limit is shown rather than hidden behind a link as tall as itself.
  const shown = jobs.length === JOBS_SHOWN + 1 ? jobs : jobs.slice(0, JOBS_SHOWN);
  return {
    id: "jobs",
    node: <Tile title={title} foot={jobs.length > shown.length ? <TileLink onClick={onAll}>See all {jobs.length}</TileLink> : undefined}><Rows label={title}>{shown.map((j) => jobRow(j, onDone))}</Rows></Tile>,
    lines: [...shown.map((j) => jobRow(j, onDone)), ...(jobs.length > shown.length ? [<li key="all" className="rp-hr"><TileLink onClick={onAll}>See all {jobs.length}</TileLink></li>] : [])],
  };
}

export function waitingTile(list: Waiting[], now: number, onOpen: () => void): SmallTile {
  const today = dayOf(now, ZONE);
  const note = (p: Waiting) => `${p.day === today ? "Today" : p.day === bookingDays(today, 1) ? "Tomorrow" : dayText(p.day)}${p.start ? ` at ${timeText(p.start, ZONE)}` : ""}, ${p.serviceName}`;
  const shown = list.slice(0, 3);
  return {
    id: "waiting",
    node: <Tile tone="apricot" title="Waiting for a place" foot={<><SecondaryButton onClick={onOpen}>Find a time</SecondaryButton>{more(list.length - shown.length)}</>}><Rows label="People waiting for a place">{shown.map((p) => <HomeRow key={p.id} pic={<Initials name={p.name} plain size={44} />} title={p.name} note={note(p)} />)}</Rows></Tile>,
    lines: [<HomeRow key="waiting" pic={<Initials name={list[0].name} size={44} />} title={list.length === 1 ? `${firstName(list[0].name)} is waiting for a place` : `${list.length} people waiting for a place`} note={note(list[0])} onOpen={onOpen} />],
  };
}

/** Finished visits to be paid at the desk and never marked paid. */
export function unpaidTile(list: Booking[], now: number, onOpen: () => void): SmallTile {
  const shown = list.slice(-3).reverse();
  const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
  const note = (b: Booking) => `${cap(whenDay(b, now))}, ${b.serviceName}`;
  const due = (b: Booking) => moneyText(balanceDue(b), b.currency);
  return {
    id: "unpaid",
    node: <Tile title="To be paid at the desk" foot={<><TileLink onClick={onOpen}>Mark as paid</TileLink>{more(list.length - shown.length)}</>}><Rows label="Visits to mark paid">{shown.map((b) => <HomeRow key={b.id} pic={<Initials name={b.customer.name} size={44} />} title={b.customer.name} note={note(b)} end={due(b)} />)}</Rows></Tile>,
    lines: [<HomeRow key="unpaid" pic={<Initials name={shown[0].customer.name} size={44} />} title={list.length === 1 ? `${firstName(shown[0].customer.name)} to pay ${due(shown[0])}` : `${list.length} visits to mark paid`} note={note(shown[0])} onOpen={onOpen} />],
  };
}

export function weekAheadTile(day: ServicesDay, now: number, onOpen: () => void): SmallTile {
  const start = dayOf(now, ZONE);
  const weekday = (key: string) => dateFormat(undefined, { timeZone: "UTC", weekday: "short" }).format(new Date(`${key}T12:00:00Z`));
  const bars = day.bars.map((value, i) => { const key = bookingDays(start, i); return { key, value, label: String(value || ""), axis: i ? weekday(key) : "Today", strong: i === 0, tip: `${i ? dayText(key) : "Today"}: ${value} booked` }; });
  return { id: "ahead", node: <Tile title="The week ahead" aside={<TileLink onClick={onOpen}>Calendar</TileLink>}><Bars label="Appointments a day, today and the six days after" bars={bars} /></Tile>, lines: [] };
}

export function tillTile({ title, line, onOpen }: { title: string; line: string; onOpen: () => void }): SmallTile {
  return {
    id: "till",
    node: <Tile tone="mint" title={title} foot={<SecondaryButton onClick={onOpen}>Open till</SecondaryButton>}><p className="rp-hline">{line}</p></Tile>,
    lines: [<HomeRow key="till" pic={<RowPic icon={ShoppingBag} tone="mint" />} title={title} note={line} onOpen={onOpen} />],
  };
}

/** "To ship", "Shipped"…: an order's state after its buyer's name. */
export function latestTile(orders: Order[], photos: Photos, onAll: () => void): SmallTile {
  const rows = orders.slice(0, 3).map((o) => (
    <HomeRow key={o.id} href={orderHref(o.id)} title={buyer(o)} note={orderStatusWords(o)} end={money(o.total ?? 0)}
      pic={o.items?.length ? <PhotoStack size={44} items={o.items.slice(0, 1).map((l: any) => ({ src: photos[l.id], name: l.title || l.name }))} /> : <Initials name={buyer(o)} size={44} />} />
  ));
  return { id: "latest", node: <Tile title="Latest orders" aside={<TileLink onClick={onAll}>All orders</TileLink>}><Rows label="Latest orders">{rows}</Rows></Tile>, lines: [] };
}

const HomeWebsite = lazy(() => import("./HomeWebsite"));
/** The shop's own website as it is now, with its link. */
export const websiteTile = (settings: any, books: any[]): SmallTile => ({ id: "website", node: <Suspense fallback={<Tile title="Your website" />}><HomeWebsite settings={settings} books={books} /></Suspense>, lines: [] });

export function BestTile({ best, photos }: { best: ReturnType<typeof recentBest>; photos: Photos }) {
  return (
    <Tile title={best.title} className="rp-hbest">
      <ol data-count={best.rows.length}>
        {best.rows.map((b) => <li key={b.id}><Photo src={photos[b.id]} name={b.title} /><span><strong>{b.title}</strong><span>{b.units} sold, {money(b.revenue)}</span></span></li>)}
      </ol>
    </Tile>
  );
}

/** A thin ring of how far along something is, the size of a row's picture. */
export function Ring({ done, of }: { done: number; of: number }) {
  const round = 2 * Math.PI * 17;
  return (
    <svg className="rp-hring" viewBox="0 0 44 44" aria-hidden="true">
      <circle cx="22" cy="22" r="17" /><circle cx="22" cy="22" r="17" data-part="" strokeDasharray={`${of ? (done / of) * round : 0} ${round}`} transform="rotate(-90 22 22)" />
    </svg>
  );
}

