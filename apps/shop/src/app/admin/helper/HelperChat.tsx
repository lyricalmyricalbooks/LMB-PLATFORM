import { useEffect, useMemo, useRef, useState, type DragEvent, type FormEvent, type ReactNode } from "react";
import { studioHash } from "../../lib/studioLocation";
import { ArrowRight, ArrowUp, CalendarClock, CalendarDays, Check, Compass, Copy, FileSpreadsheet, FileText, ImagePlus, MessageSquareReply, PackageCheck, Paperclip, PencilLine, Target, ShoppingBasket, Search, Tag, Ticket } from "lucide-react";
import { money } from "../overview/OverviewParts";
import { useShopWords } from "../shopWords";
import { TileArt, type TileArtName } from "../riso/tileArt";
import { HelperLogo, type Mood } from "./HelperLogo";
import { addPhotos, takeFiles, takeStep, draftReply, prepareNotice, readNotices, skipNotice, readSlip, say, sendReply, settle, settleJob, settleRemember, settleStock, settleWrite, pickLine, replyTo, editReply, writeInChat, useChat, ask, askAgain, takePending, showReport, start as startJob, planSale, improveSeo, readProductFile, openMiss, sendMiss, type ReportKind, type FindHelp, type HelperMessage, type ProductCard } from "./chat";
import { dayText, Skipped, valueText } from "./changes";
import { shopDate } from "../../../shared/preorder";
import type { HelperStep } from "../shopHelper";
import { OpenCard } from "./FinishCard";
import { useSuggestions } from "./Composer";
import type { Around } from "./goTo";
import { HelpAnswer, type HelperHelp } from "./HelpAnswer";
import { articlesFor } from "@help/articles.js";
import { useWrittenHelp, withWritten } from "../writtenHelp";
import { howTo } from "./howTo";
import type { HelpEntry } from "../helpAnswers";
import { ReportCard } from "./ReportCard";
import { FileCardView, ListWindow } from "./FileIn";
import { useBookingsOn } from "../bookingsApi";
import { SPREADSHEET_ACCEPT } from "../spreadsheetFile";
import { SearchReview } from "./searchReview";
import { Answer, Lead, Oops, PlanRows, PlanTiles, Tiles, Waiting } from "./tiles";
import "./helperChat.css";

/** Starting points. Some open the camera or draft a reply; the others fill in the box for the owner to finish. */
export type Skill = { icon: typeof Tag; label: string; start?: string; asks?: string; /** Its colour, and whether it opens the empty chat as a big card. */ tone?: "apricot" | "sky" | "lilac"; lead?: boolean; does?: "photos" | "slip" | "reply" | "file" | "sale" | "seo" | ReportKind };

const SKILLS: Skill[] = [
  { icon: CalendarDays, label: "How was my week?", does: "week", lead: true },
  { icon: PackageCheck, label: "Orders that need me", does: "orders", tone: "apricot", lead: true },
  { icon: ShoppingBasket, label: "Restock list", does: "restock", tone: "sky" },
  { icon: Tag, label: "Plan a sale", does: "sale", tone: "lilac", lead: true },
  { icon: Target, label: "Set a goal", start: "Clear out ", tone: "lilac" },
  { icon: Search, label: "Get found on Google", does: "seo" },
  { icon: ImagePlus, label: "Add a product from photos", does: "photos", tone: "sky", lead: true },
  { icon: FileSpreadsheet, label: "Add products from a price list", does: "file", tone: "sky" },
  { icon: FileText, label: "Read a packing slip", does: "slip", tone: "sky" },
  { icon: MessageSquareReply, label: "Reply to a customer", does: "reply", tone: "lilac" },
  { icon: PencilLine, label: "Change a price", start: "Change the price of " },
  { icon: Compass, label: "Take me to a page", start: "Take me to ", tone: "lilac" },
  { icon: Ticket, label: "Make a discount code", start: "Make a code for 10% off until Friday", tone: "lilac" },
];
const BOOKED: Skill = { icon: CalendarClock, label: "What’s booked this week?", asks: "What’s booked this week?" };

/** One line under each big card, so the owner knows what a tap gets. */
const LEAD_LINES: Record<string, string> = {
  "How was my week?": "Sales, orders and what sold best",
  "Orders that need me": "What to pack and who is waiting",
  "Plan a sale": "Ideas from what isn’t moving",
  "Add a product from photos": "Take a picture, I’ll write the rest",
};
const LEAD_ART: Record<string, TileArtName> = { "How was my week?": "coins", "Orders that need me": "parcel", "Plan a sale": "tag", "Add a product from photos": "shelf" };
/** True while nothing has been said: the tab shows its big cards. */
export const useFreshChat = () => { const { messages } = useChat(); return messages.length === 0; };

/** The starting points for this shop: one that takes bookings can also ask what is booked. */
export function useSkills(): Skill[] {
  const bookings = useBookingsOn(true);
  return useMemo(() => (bookings ? [SKILLS[0], BOOKED, ...SKILLS.slice(1)] : SKILLS), [bookings]);
}

/** What one made change came to: the summary only counts it. */
const nowSays = ({ make, changes: [one, ...others] }: NonNullable<HelperMessage["change"]>) => {
  const to = one && !make && !others.length ? one.show?.to ?? valueText(one.field, one.to) : "";
  return to && to.length <= 40 ? `${one.product}: ${one.label.toLowerCase()} is now ${to}` : undefined;
};
function ChangeCard({ message }: { message: HelperMessage }) {
  const change = message.change!;
  const made = change.status === "done" || change.status === "partly";
  const busy = message.busy;
  if (["search.words", "photo.describe"].includes(change.action) && change.status === "proposed") return <SearchReview message={message} />;
  const inStudio = change.action.startsWith("site.");
  return (
    <div className="hp-card" data-status={change.status} data-strip={made && !change.skipped.length && !message.error ? "done" : undefined}>
      <Lead tone={made ? "mint" : change.status === "proposed" ? "apricot" : "plain"} done={made} kicker={change.status === "proposed" ? "Needs your yes" : undefined} note={made ? nowSays(change) : undefined} title={`${change.status === "undone" ? "Put back: " : ""}${made ? change.summary.replace(/^Change /, "Changed ") : change.summary}`}>
        {made && inStudio && <span className="rp-hint">It’s in your draft. Shoppers see it when you publish.</span>}
        {change.status === "dismissed" && <span className="rp-hint">Nothing changed.</span>}
        {change.status === "replaced" && <span className="rp-hint">Replaced by the one below.</span>}
      </Lead>
      {change.status === "proposed" && <PlanTiles change={change} />}
      <Skipped change={change} />
      {message.error && <p className="hp-error" role="alert">{message.error}</p>}
      <div className="hp-acts">
        {change.status === "proposed" && <>
          {change.needsOwner ? <span className="rp-hint">Only the owner can say yes to this. It’s waiting for them under Activity.</span> : <button type="button" className="rp-btn rp-btn-primary rp-btn-sm" disabled={!!busy} onClick={() => void settle(message.id, "apply")}>{busy === "apply" ? "Making the change…" : "Yes, do it"}</button>}
          <button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" disabled={!!busy} onClick={() => void settle(message.id, "dismiss")}>Not now</button>
          {!change.needsOwner && <span className="rp-hint hp-aside">You can undo it after.</span>}
        </>}
        {made && inStudio && <button type="button" className="rp-btn rp-btn-primary rp-btn-sm" onClick={() => { window.location.hash = studioHash({}); }}>Look at it in the designer</button>}
        {made && <button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" disabled={!!busy} onClick={() => void settle(message.id, "undo")}>{busy === "undo" ? "Undoing…" : "Undo"}</button>}
      </div>
    </div>
  );
}

/** A website change made beside the page, as the chat shows it everywhere else. */
function SiteDone({ site }: { site: NonNullable<HelperMessage["site"]> }) {
  if (site.status === "replaced" || !site.edits.length) return null;
  return (
    <div className="hp-card" data-status={site.status === "kept" ? "done" : undefined} data-strip={site.status === "kept" ? "done" : undefined}>
      <Lead tone={site.status === "kept" ? "mint" : site.status === "back" ? "plain" : "apricot"} done={site.status === "kept"} title={`${site.status === "kept" ? "Kept in your draft: " : site.status === "back" ? "Put back: " : "Waiting for you: "}${site.edits.map((e) => e.label).join(", ")}`} />
      {site.status !== "back" && <div className="hp-acts"><button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" onClick={() => { window.location.hash = studioHash({}); }}>Look at it in the designer</button></div>}
    </div>
  );
}

const STEP_WORDS: Record<HelperStep["status"], string> = { waiting: "Waiting", doing: "Being made", done: "Done", "needs-you": "Needs you", skipped: "Skipped", stopped: "Stopped", undone: "Put back" };

function JobCard({ message }: { message: HelperMessage }) {
  const job = message.job!;
  const busy = message.busy;
  const proposed = job.status === "proposed";
  const running = job.status === "running";
  const made = job.steps.some((s) => s.status === "done");
  const today = shopDate(new Date());
  return (
    <div className="hp-card" data-status={job.status}>
      <Lead tone={job.status === "done" ? "mint" : proposed || running ? "lilac" : "plain"} done={job.status === "done"} kicker={proposed ? "Needs your yes" : undefined} title={job.title}>
        {job.status === "dismissed" && <span className="rp-hint">Nothing changed.</span>}
        {job.status === "stopped" && <span className="rp-hint">Nothing more will happen.</span>}
      </Lead>
      {job.goal && <Tiles rows={[["Goal", job.goal.aim], ["By", dayText(job.goal.by)], ...(job.goal.start !== null ? [["In stock now", String(job.goal.start)] as [string, string]] : [])]} />}
      {job.steps.length > 0 && <ol className="hp-steps hb-tile">
        {job.steps.map((step, i) => (
          <li key={i} data-status={proposed ? undefined : step.status}>
            <div className="hp-step-head">
              <b>{step.on === today ? "Today" : dayText(step.on).replace(/,? \d{4}$/, "")}</b>
              <span>{step.summary}</span>
              {!proposed && job.status !== "dismissed" && <em>{STEP_WORDS[step.status]}</em>}
            </div>
            {proposed && <PlanRows change={step} />}
            {step.note && <p className="hp-check">{step.note}</p>}
          </li>
        ))}
      </ol>}
      {message.error && <p className="hp-error" role="alert">{message.error}</p>}
      <div className="hp-acts">
        {proposed && <>
          {job.needsOwner ? <span className="rp-hint">Only the owner can say yes to this. It’s waiting for them under Activity.</span> : <button type="button" className="rp-btn rp-btn-primary rp-btn-sm" disabled={!!busy} onClick={() => void settleJob(message.id, "jobApply")}>{busy === "jobApply" ? "Starting…" : "Yes, do it"}</button>}
          <button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" disabled={!!busy} onClick={() => void settleJob(message.id, "jobDismiss")}>Not now</button>
          {!job.needsOwner && <span className="rp-hint">{job.goal ? "I’ll tell you each week how it’s going." : "Each step is made on its day."}</span>}
        </>}
        {(running || job.goal?.active) && <button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" disabled={!!busy} onClick={() => void settleJob(message.id, "jobStop")}>{busy === "jobStop" ? "Stopping…" : job.goal ? "Stop this goal" : "Stop"}</button>}
        {!proposed && made && <button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" disabled={!!busy} onClick={() => void settleJob(message.id, "jobUndo")}>{busy === "jobUndo" ? "Undoing…" : running ? "Stop and undo" : "Undo"}</button>}
      </div>
    </div>
  );
}

function Remember({ message }: { message: HelperMessage }) {
  const card = message.remember!;
  const busy = message.busy;
  return (
    <div className="hp-card" data-status={card.status} data-strip={card.status === "done" && !message.error ? "done" : undefined}>
      <Lead tone={card.status === "done" ? "mint" : card.status === "proposed" ? "lilac" : "plain"} done={card.status === "done"} title={card.status === "done" ? "I'll remember" : "Should I remember this?"}>
        <ul className="hp-rules">{card.rules.map((r) => <li key={`${r.kind}-${r.productId || r.text}`}>{r.text}</li>)}</ul>
      </Lead>
      {message.error && <p className="hp-error" role="alert">{message.error}</p>}
      <div className="hp-acts">
        {card.status === "proposed" && <>
          <button type="button" className="rp-btn rp-btn-primary rp-btn-sm" disabled={!!busy} onClick={() => void settleRemember(message.id, "apply")}>{busy === "apply" ? "Saving…" : "Yes, remember it"}</button>
          <button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" disabled={!!busy} onClick={() => void settleRemember(message.id, "dismiss")}>Not now</button>
        </>}
        {card.status === "done" && <button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" disabled={!!busy} onClick={() => void settleRemember(message.id, "undo")}>{busy === "undo" ? "Forgetting…" : "Forget it"}</button>}
        {card.status === "undone" && <span className="rp-hint">Forgotten.</span>}
        {card.status === "dismissed" && <span className="rp-hint">Not saved.</span>}
      </div>
    </div>
  );
}

function ProductDraft({ card, onOpen }: { card: ProductCard; onOpen: (card: ProductCard) => void }) {
  const { prefill, review } = card;
  return (
    <div className="hp-card">
      <div className="hp-product hb-tile">
        <img src={prefill.photos?.[0]?.url} alt={prefill.photos?.[0]?.altText || ""} />
        <div><strong>{prefill.title}</strong><span>Price: you tell me</span><p>{prefill.description}</p></div>
      </div>
      {review.check.length > 0 && <p className="hp-check">Check {review.check.map((c) => c.label.toLowerCase()).join(", ")}. I read it from your photo.</p>}
      <div className="hp-acts"><button type="button" className="rp-btn rp-btn-primary rp-btn-sm" onClick={() => onOpen(card)}>Open the draft</button></div>
    </div>
  );
}

function StockDelivery({ message }: { message: HelperMessage }) {
  const card = message.stock!;
  const found = card.lines.filter((l) => l.bookId);
  return (
    <div className="hp-card" data-status={card.status}>
      <Lead tone={card.status === "done" ? "mint" : card.status === "proposed" ? "sky" : "plain"} done={card.status === "done"} kicker={card.status === "proposed" ? "Needs your yes" : undefined} title={`Delivery${card.supplier ? ` from ${card.supplier}` : ""}`} />
      <ul className="hp-lines hb-tile">
        {card.lines.map((l, i) => (
          <li key={i}>
            <span>{l.title ? `${l.title}${l.edition ? `, ${l.edition}` : ""}` : l.name}</span>
            <em>+{l.qty}</em>
            <b>{l.bookId ? card.status === "proposed" ? `${(l.now || 0) + l.qty} in stock` : "" : card.status === "proposed" && card.choices?.length ? "" : "Not found, add by hand"}</b>
            {card.status === "proposed" && (!l.bookId || l.picked) && !!card.choices?.length && (
              <select className="rp-input hp-pick" aria-label={`Which product is ${l.name}?`} disabled={!!message.busy} value={l.bookId ? `${l.bookId}:${l.variantId ?? ""}` : ""} onChange={(e) => pickLine(message.id, i, e.target.value)}>
                <option value="">{l.picked ? "Leave it out" : "Which product is this?"}</option>
                {card.choices.map((c) => <option key={`${c.bookId}:${c.variantId ?? ""}`} value={`${c.bookId}:${c.variantId ?? ""}`}>{c.title}{c.edition ? `, ${c.edition}` : ""}</option>)}
              </select>
            )}
          </li>
        ))}
        {card.total && <li><span>Bill to pay</span><em /><b>{money(Number(card.total))}</b></li>}
      </ul>
      {card.problems.map((p) => <p key={p} className="hp-error">{p}</p>)}
      {message.error && <p className="hp-error" role="alert">{message.error}</p>}
      <div className="hp-acts">
        {card.status === "proposed" && <>
          <button type="button" className="rp-btn rp-btn-primary rp-btn-sm" disabled={!!message.busy || !found.length} onClick={() => void settleStock(message.id, "apply")}>{message.busy ? "Adding…" : "Yes, add the stock"}</button>
          <button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" disabled={!!message.busy} onClick={() => void settleStock(message.id, "dismiss")}>Not now</button>
        </>}
        {card.status === "done" && <><span className="hp-done">Stock added</span><button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" disabled={!!message.busy} onClick={() => void settleStock(message.id, "undo")}>{message.busy ? "Undoing…" : "Undo the stock"}</button></>}
        {card.status === "interrupted" && <span className="hp-error">This was interrupted. Check the stock before adding it again.</span>}
        {card.status === "undone" && <span className="rp-hint">The stock is back as it was.{card.total ? " The bill stays under Bills." : ""}</span>}
        {card.status === "dismissed" && <span className="rp-hint">Nothing changed.</span>}
      </div>
    </div>
  );
}

function Reply({ message }: { message: HelperMessage }) {
  const card = message.reply!;
  const body = card.draft;
  return (
    <div className="hp-card">
      <blockquote className="hb-lead" data-tone="lilac"><div><span>{card.name} wrote</span><p>{card.theirs}</p></div></blockquote>
      <textarea className="rp-input hp-draft" aria-label={`Your reply to ${card.name}`} value={body} readOnly={card.sent} rows={6} onChange={(e) => editReply(message.id, e.target.value)} />
      {message.error && <p className="hp-error" role="alert">{message.error}</p>}
      <div className="hp-acts">
        {card.sent ? <span className="hp-done">Sent</span> : <>
          <button type="button" className="rp-btn rp-btn-primary rp-btn-sm" disabled={!!message.busy || !body.trim()} onClick={() => void sendReply(message.id, body)}>{message.busy ? "Sending…" : "Send"}</button>
          <span className="rp-hint">Nothing is sent until you press Send.</span>
        </>}
      </div>
    </div>
  );
}

/** The quiet line under an answer: where it came from, the way to say it was wrong, and a copy of it. */
function Under({ message: m, busy, onCloser }: { message: HelperMessage; busy: boolean; onCloser: () => void }) {
  const [copied, setCopied] = useState<"" | "Copied" | "Your browser didn’t allow copying">("");
  const from = m.looked?.length ? m.looked.join("; ") : m.report?.from || (m.help ? `Help: ${m.help.entry.question}` : "");
  // Only what is an answer: a card waiting for a yes says nothing worth keeping.
  const copies = !!(m.text || m.report?.groups.length || m.help || /^show/.test(m.open?.finish?.run || ""));
  const copy = (button: HTMLElement) => {
    const said = [...(button.closest(".hp-msg-body")?.querySelectorAll<HTMLElement>(".hp-card > *") || [])].filter((el) => !el.matches(".hp-acts, .hp-help-more")).map((el) => el.innerText.trim()).filter(Boolean).join("\n");
    void Promise.resolve(navigator.clipboard?.writeText(said) ?? Promise.reject()).then(() => setCopied("Copied"), () => setCopied("Your browser didn’t allow copying"));
  };
  if (!from && !copies && !m.asked && !m.quick) return null;
  return (
    <div className="hp-under">
      {from && <p className="hp-looked">From {from}</p>}
      {m.quick ? <button type="button" className="hp-skip hp-miss" disabled={busy} onClick={onCloser}>Not what you meant? Let me look closer</button> : m.asked && <NotRight message={m} />}
      {copies && <button type="button" className="hp-copy" aria-label="Copy this answer" title="Copy this answer" onClick={(e) => copy(e.currentTarget)}>{copied === "Copied" ? <Check size={17} aria-hidden /> : <Copy size={17} aria-hidden />}</button>}
      <span className="hp-copied" role="status">{copied}</span>
    </div>
  );
}

/** Under an answer the AI gave: say it was wrong, so the mistake becomes something the helper is tested on. */
function NotRight({ message }: { message: HelperMessage }) {
  const [want, setWant] = useState("");
  if (message.miss === "sent") return <p className="hp-miss-done" role="status">Thank you. Colophon has it.</p>;
  if (!message.miss) return <button type="button" className="hp-skip hp-miss" onClick={() => openMiss(message.id, true)}>Not right?</button>;
  const sending = message.miss === "sending";
  return (
    <form className="hp-card hb-tile" onSubmit={(e) => { e.preventDefault(); void sendMiss(message.id, want); }}>
      <label className="hp-title" htmlFor={`miss-${message.id}`}>What should it have done?</label>
      <input id={`miss-${message.id}`} className="rp-input" autoFocus value={want} maxLength={400} disabled={sending} onChange={(e) => setWant(e.target.value)} />
      <p className="rp-hint">Colophon gets this, your question and the answer. Customers’ names and contact details are taken out first.</p>
      {message.missError && <p className="hp-error" role="alert">{message.missError}</p>}
      <div className="hp-acts">
        <button type="submit" className="rp-btn rp-btn-primary rp-btn-sm" disabled={sending}>{sending ? "Sending…" : "Send"}</button>
        <button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" disabled={sending} onClick={() => openMiss(message.id, false)}>Cancel</button>
      </div>
    </form>
  );
}

function Written({ message }: { message: HelperMessage }) {
  const card = message.write!;
  return (
    <div className="hp-card" data-status={card.status === "used" ? "done" : card.status}>
      {card.lines.map((l, i) => <div className="hp-written hb-tile" key={i}><span>{l.label}</span><p>{l.text}</p></div>)}
      <div className="hp-acts">
        {card.status === "proposed" && <>
          <button type="button" className="rp-btn rp-btn-primary rp-btn-sm" onClick={() => settleWrite(message.id, "use")}>Use this</button>
          <button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" onClick={() => void writeInChat(card.job)}>Try again</button>
          <button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" onClick={() => settleWrite(message.id, "dismiss")}>Not now</button>
        </>}
        {card.status === "used" && <><span className="hp-done">Added to the page. Check it, then save.</span><button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" onClick={() => settleWrite(message.id, "undo")}>Undo</button></>}
        {card.status === "undone" && <span className="rp-hint">Put back as it was.</span>}
        {card.status === "dismissed" && <span className="rp-hint">Nothing changed.</span>}
        {card.status === "gone" && <span className="rp-hint">You've left that page. Open it and ask again.</span>}
      </div>
    </div>
  );
}

/** How a message went, on the helper's face. */
export const moodOf = (m: HelperMessage): Mood => {
  const finished = m.finish?.length ? m.finish : m.open ? [m.open] : [], states = [m.change?.status, m.job?.status, m.stock?.status, m.remember?.status, m.site?.status, ...finished.map((o) => o.finish?.status)];
  return m.error || states.some((s) => s === "failed" || s === "unsure" || s === "interrupted") ? "oops" : m.reply?.sent || states.some((s) => s === "done" || s === "kept") ? "done" : "hello";
};
/** Who is speaking, on its own line, so what it says has the whole width. */
const Who = ({ mood }: { mood?: Mood }) => <div className="hp-who"><HelperLogo size={34} mood={mood} /><span>Helper</span></div>;

/** How many of the things that need the owner show before "More". */
const FIRST_NOTICES = 3;
function Notices({ onOpenTab }: { onOpenTab: (tab: string) => void }) {
  const { notices } = useChat();
  const [all, setAll] = useState(false);
  if (!notices.length) return null;
  // The most pressing few; one more alone is shown rather than hidden behind a button.
  const most = all || notices.length <= FIRST_NOTICES + 1 ? notices.length : FIRST_NOTICES;
  return (
    <ul className="hp-card hp-jobs hb-tile" aria-label="What needs you">
      {notices.slice(0, most).map((n) => (
        <li key={n.id}>
          <div><strong>{n.title}</strong><span>{n.why}</span></div>
          {n.prepare || n.remember || n.report || n.asks ? <button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" onClick={() => void prepareNotice(n)}>{n.prepareLabel || "Show me"}</button>
            : n.tab ? <button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" onClick={() => onOpenTab(n.tab!)}>Open</button> : null}
          <button type="button" className="hp-skip" onClick={() => skipNotice(n.id)}>{n.done ? "Got it" : "Not now"}</button>
        </li>
      ))}
      {most < notices.length && <li className="hp-jobs-more"><button type="button" onClick={() => setAll(true)}>{notices.length - most} more</button></li>}
    </ul>
  );
}

/** The chat beside the page in Studio: its own opening, starting points, and an answer to what is said there first. */
export type StudioChat = { greeting: string; pills: { label: string; asks?: string; start?: string }[]; placeholder: string; promise: string; say: (words: string, find: FindHelp) => void; card: (message: HelperMessage) => ReactNode };

/** The conversation and the box to type in. `compact` is the pop-up, which shows the starting points as short pills. */
export function HelperChat({ compact, start, help, studio, onOpenDraft, onOpenTab }: { compact?: boolean; studio?: StudioChat; start?: { skill: Skill; at: number }; help?: HelperHelp; onOpenDraft: (card: ProductCard) => void; onOpenTab: (tab: string) => void }) {
  const { messages, thinking, notices, wantsOpen, importing } = useChat();
  const w = useShopWords();
  const skills = useSkills();
  const fresh = messages.length === 0 && !thinking;
  const [words, setWords] = useState("");
  const scroller = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const photoInput = useRef<HTMLInputElement>(null);
  const slipInput = useRef<HTMLInputElement>(null);
  const listInput = useRef<HTMLInputElement>(null);
  const anyInput = useRef<HTMLInputElement>(null);
  // A file held over the chat. Leaving is judged by where the pointer goes, as every child fires its own leave.
  const [over, setOver] = useState(false);
  const carries = (e: DragEvent) => !studio && !importing && e.dataTransfer.types.includes("Files");
  const drop = studio ? {} : {
    onDragOver: (e: DragEvent) => { if (carries(e)) { e.preventDefault(); setOver(true); } },
    onDragLeave: (e: DragEvent) => { if (!(e.relatedTarget instanceof Node && e.currentTarget.contains(e.relatedTarget))) setOver(false); },
    onDrop: (e: DragEvent) => { if (!carries(e)) return; e.preventDefault(); setOver(false); void takeFiles([...e.dataTransfer.files]); },
  };
  useEffect(() => { readNotices(); }, []);
  // Read when the chat opens, not while typing: a question pasted and sent at once must find them too.
  const written = useWrittenHelp(Boolean(help));
  const list = useMemo<HelpEntry[]>(() => (help ? withWritten(articlesFor(help.combined ? "both" : "shop", help.sells, help.kind), written.pages) : []), [help?.combined, help?.sells, help?.kind, written.pages]); // eslint-disable-line react-hooks/exhaustive-deps
  const find: FindHelp = (text, loose) => howTo(list, text, loose);
  // A question carried over from the Help page is asked as soon as the chat is open.
  useEffect(() => { const carried = takePending(); if (carried) tell(carried); }, [wantsOpen]); // eslint-disable-line react-hooks/exhaustive-deps
  const begin = (skill: Skill) => {
    if (skill.does === "photos") photoInput.current?.click();
    else if (skill.does === "slip") slipInput.current?.click();
    else if (skill.does === "file") listInput.current?.click();
    else if (skill.does === "reply") void draftReply();
    else if (skill.does === "sale") void planSale();
    else if (skill.does === "seo") void improveSeo();
    else if (skill.asks) void say(skill.asks);
    else if (skill.does) void showReport(skill.does);
    else { setWords(w(skill.start || "")); input.current?.focus(); if (skill.icon === Compass) typing.show(); }
  };
  // A starting point picked beside the chat (the tab's list).
  useEffect(() => { if (start) begin(start.skill); }, [start?.at]); // eslint-disable-line react-hooks/exhaustive-deps
  const newest = messages.findLast((m) => m.next?.length)?.id;
  // The newest message, or the top of the last question when its answer is taller than the chat.
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    if (fresh) { el.scrollTop = 0; return; }
    const asked = [...el.querySelectorAll<HTMLElement>('.hp-msg[data-from="you"]')].at(-1);
    const top = asked ? asked.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop - 12 : Infinity;
    el.scrollTop = Math.min(el.scrollHeight, top);
  }, [messages.length, thinking, notices.length, newest]);
  const send = (e: FormEvent) => { e.preventDefault(); if (thinking) return; setWords(""); tell(words); };
  const around: Around | undefined = help?.pages && { pages: help.pages, off: help.off, open: onOpenTab };
  const tell = (text: string) => { if (studio) studio.say(text, find); else void say(text, find, around); };
  const typing = useSuggestions({ words, on: !studio && !thinking, bookings: skills.includes(BOOKED), box: input, setWords, send: tell, pages: help?.pages });
  return (
    <div className="hp-chat" data-compact={compact || undefined} {...drop}>
      {over && <div className="hp-drop"><FileText size={28} aria-hidden /><strong>{thinking ? "One moment, I’m still on the last one" : "Drop it here"}</strong><span>Receipts, bills, packing slips, photos and spreadsheets</span></div>}
      <div className="hp-scroll" ref={scroller} aria-live="polite">
        {fresh && !compact && !studio ? (
          <div className="hp-welcome">
            <div className="hp-hero"><h2>Hi. What can I do for you?</h2><HelperLogo size={92} /></div>
            <div className="hp-welcome-notices"><Notices onOpenTab={onOpenTab} /></div>
            <ul>{skills.filter((s) => s.lead).map((s) => (
              <li key={s.label}><button type="button" data-tone={s.tone || "mint"} onClick={() => begin(s)}>
                <strong>{w(s.label)}</strong><span>{w(LEAD_LINES[s.label] || "")}</span><TileArt name={LEAD_ART[s.label] || "chat"} />
              </button></li>))}
            </ul>
          </div>
        ) : (
          <div className="hp-msg" data-from="helper">
            <Who />
            <div className="hp-msg-body"><p className="hp-bubble">{studio?.greeting || "Hi. What can I do for you?"}</p>{!studio && <Notices onOpenTab={onOpenTab} />}</div>
          </div>
        )}
        {messages.map((m) => (
          <div key={m.id} className="hp-msg" data-from={m.from}>
            {m.from === "helper" && <Who mood={moodOf(m)} />}
            <div className="hp-msg-body">
              {m.photos && <div className="hp-photos">{m.photos.map((url) => <img key={url} src={url} alt="Your photo" />)}</div>}
              {m.text && (m.from === "helper" ? <Answer text={m.text} /> : <p className="hp-bubble">{m.text}</p>)}
              {m.open && <OpenCard id={m.id} at={-1} open={m.open} onOpenTab={onOpenTab} />}
              {m.change && <ChangeCard message={m} />}
              {m.stock && <StockDelivery message={m} />}
              {m.product && <ProductDraft card={m.product} onOpen={onOpenDraft} />}
              {m.file && <FileCardView message={m} busy={thinking} onOpenTab={onOpenTab} />}
              {m.job && <JobCard message={m} />}
              {(m.site || m.publish) && (studio ? studio.card(m) : m.site && <SiteDone site={m.site} />)}
              {!!m.finish?.length && <><p className="hp-then">{m.finish.length === 1 ? "Then you finish this one:" : "Then you finish these:"}</p>{m.finish.map((open, i) => <OpenCard key={i} id={m.id} at={i} open={open} onOpenTab={onOpenTab} />)}</>}
              {m.remember && <Remember message={m} />}
              {m.reply && <Reply message={m} />}
              {m.write && <Written message={m} />}
              {m.report && <ReportCard report={m.report} busy={thinking} onOpen={onOpenTab} onDo={(does) => void startJob(does)} onAsk={(words) => void say(words, find, around)} />}
              {!!m.next?.length && m.id === newest && <div className="hp-next" role="group" aria-label="What usually comes next"><span aria-hidden>Next, maybe</span>{m.next.map((step) => <button key={step.label} type="button" disabled={thinking} onClick={() => void takeStep(m.id, step)}>{step.label}<ArrowRight size={14} aria-hidden /></button>)}</div>}
              {m.help && help && <HelpAnswer entry={m.help.entry} help={help} busy={thinking} onStart={(label) => { const skill = SKILLS.find((s) => s.label === label); if (skill) begin(skill); }} onElse={() => void ask(m.help!.words, find)} />}
              {m.waiting && (
                <ul className="hp-card hp-jobs hb-tile" aria-label="Messages waiting">
                  {m.waiting.map((v) => (
                    <li key={v.id}>
                      <i className="hp-face" aria-hidden>{v.name.trim().charAt(0).toUpperCase() || "?"}</i>
                      <div><strong>{v.name}</strong><span className="hp-clip">{v.subject || v.message}</span></div>
                      <button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" disabled={thinking} onClick={() => void replyTo(v)}>Draft a reply</button>
                    </li>
                  ))}
                </ul>
              )}
              {!m.change && !m.job && !m.remember && !m.stock && !m.reply && !m.file && m.error && <Oops again={m.retry && !thinking ? () => void askAgain(m.id, find) : undefined}>{m.error}</Oops>}
              {m.from === "helper" && <Under message={m} busy={thinking} onCloser={() => void ask(m.quick!, find)} />}
            </div>
          </div>
        ))}
        {thinking && <div className="hp-msg" data-from="helper"><Who mood="thinking" /><div className="hp-msg-body"><Waiting /></div></div>}
      </div>
      <div className="hp-foot">
        {typing.list}
        <ul className="hp-pills" hidden={typing.open || (!!newest && newest === messages.at(-1)?.id)} data-phone-only={!compact || undefined}>{studio
          ? studio.pills.map((s) => <li key={s.label}><button type="button" disabled={thinking} onClick={() => { if (s.start) { setWords(s.start); input.current?.focus(); } else tell(s.asks || s.label); }}>{s.label}</button></li>)
          : skills.filter((s) => compact || !fresh || !s.lead).map((s) => <li key={s.label}><button type="button" onClick={() => begin(s)}>{w(s.label)}</button></li>)}</ul>
        <input ref={photoInput} type="file" accept="image/*" multiple hidden onChange={(e) => { void addPhotos([...(e.target.files || [])]); e.target.value = ""; }} />
        <input ref={slipInput} type="file" accept="image/*,application/pdf" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void readSlip(f); e.target.value = ""; }} />
        <input ref={listInput} type="file" accept={`${SPREADSHEET_ACCEPT},image/*,application/pdf`} hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void readProductFile(f); e.target.value = ""; }} />
        <input ref={anyInput} type="file" accept={`${SPREADSHEET_ACCEPT},.json,.xml,.rss,.atom,image/*,application/pdf`} multiple hidden onChange={(e) => { void takeFiles([...(e.target.files || [])]); e.target.value = ""; }} />
        <form className="hp-composer" onSubmit={send}>
          {!studio && <button type="button" className="hp-round" aria-label="Add a photo or file" title="Add a photo or file" disabled={thinking} onClick={() => anyInput.current?.click()}><Paperclip size={19} aria-hidden /></button>}
          <input ref={input} {...typing.props} className="hp-input" value={words} maxLength={600} onChange={(e) => setWords(e.target.value)} placeholder={studio?.placeholder || "Ask, or add a photo or file"} onPaste={(e) => { const files = [...e.clipboardData.files]; if (files.length && !studio) { e.preventDefault(); void takeFiles(files); } }} data-alone={studio ? true : undefined} aria-label="Message the helper" />
          <button type="submit" className="hp-round hp-send" aria-label="Send" disabled={!words.trim() || thinking}><ArrowUp size={19} aria-hidden /></button>
        </form>
        <p className="hp-promise">{studio?.promise || "You see every change before it happens."}</p>
      </div>
      {importing && <ListWindow importing={importing} />}
    </div>
  );
}
