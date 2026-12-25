import { useEffect, useRef } from "react";
import { DESCRIPTION_MAX, TITLE_MAX } from "../../../shared/searchCheck";
import type { HelperChange, HelperLine } from "../shopHelper";
import { reviewWords, settle, type HelperMessage } from "./chat";
import { Lead } from "./tiles";
import "./searchReview.css";

// New Google words, page by page (platform search plan, stage 1): what Google shows now beside what it would show, a
// tick for each page and every new line open to the owner's own words. Descriptions of photos use it too, a photo to a tile. One yes for all that is ticked. What was ticked
// and typed is kept with the message (chat.ts), so closing the chat loses nothing.

const KIND: Record<string, string> = { home: "The first thing most people see", product: "Product", collection: "Collection", service: "Service", page: "Page", post: "Blog post" };
/** A screen reader reads a description in one go, so it is kept to about a sentence. */
const MOST = { title: TITLE_MAX, description: DESCRIPTION_MAX, photo: 125 } as const;
type Part = keyof typeof MOST;
const NONE = { title: "No title of its own", description: "Nothing written" };
const isPhoto = (line: HelperLine) => line.key!.startsWith("photo:");
const partOf = (line: HelperLine) => isPhoto(line) ? "photo" : line.key!.slice(line.key!.lastIndexOf(":") + 1) as Part;
const pageOf = (line: HelperLine) => isPhoto(line) ? line.key! : line.key!.slice(0, line.key!.lastIndexOf(":"));

/** Each page with its lines, in the order the change has them. */
export function reviewPages(change: Pick<HelperChange, "changes">) {
  const pages = new Map<string, { key: string; name: string; kind: string; photo?: string; lines: HelperLine[] }>();
  for (const line of change.changes) {
    if (!line.key || line.twin) continue;
    const key = pageOf(line);
    const page = pages.get(key) || { key, name: line.product, kind: isPhoto(line) ? line.label : KIND[line.kind || ""] || "", photo: line.photo, lines: [] };
    page.lines.push(line);
    pages.set(key, page);
  }
  return [...pages.values()];
}

/** What to send with the yes: every line of the ticked pages, with the owner's words where they typed their own. */
export function reviewPicks(change: Pick<HelperChange, "changes">, { off, own }: { off: string[]; own: Record<string, string> }) {
  return reviewPages(change).filter((p) => !off.includes(p.key)).flatMap((p) => p.lines)
    .map((line) => (own[line.key!] === undefined || own[line.key!] === line.to ? { key: line.key! } : { key: line.key!, to: own[line.key!] }));
}

function Words({ id, line, value, off, busy }: { id: number; line: HelperLine; value: string; off: boolean; busy: boolean }) {
  const part = partOf(line), box = useRef<HTMLTextAreaElement>(null);
  // As tall as its words: a page of these reads as text, not as a form.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => { el.style.height = "auto"; el.style.height = `${el.scrollHeight}px`; };
    fit();
    const seen = new ResizeObserver(fit);
    seen.observe(el.parentElement!);
    return () => seen.disconnect();
  }, [value]);
  const over = value.trim().length > MOST[part];
  return (
    <div className="sr-line" data-part={part}>
      {part !== "photo" && <p className="sr-was"><span className="rp-sr-only">{line.label} now: </span>{String(line.show?.from ?? line.from ?? "").trim() || NONE[part as keyof typeof NONE]}</p>}
      <label className="sr-new">
        <span className="rp-sr-only">New {line.label.toLowerCase()} for {line.product}</span>
        <textarea ref={box} rows={1} value={value} disabled={off || busy} maxLength={line.max || 320} onChange={(e) => reviewWords(id, { own: { [line.key!]: e.target.value.replace(/\n/g, " ") } })} />
        <small data-over={over || undefined}>{over ? `${value.trim().length} characters. ${part === "photo" ? "Best under" : "Google shows about"} ${MOST[part]}` : `${value.trim().length} of ${MOST[part]}`}</small>
      </label>
    </div>
  );
}

export function SearchReview({ message }: { message: HelperMessage }) {
  const change = message.change!, busy = !!message.busy;
  const review = { off: message.review?.off || [], own: message.review?.own || {} };
  const pages = reviewPages(change), on = pages.filter((p) => !review.off.includes(p.key));
  const picks = reviewPicks(change, review);
  const blank = picks.some((p) => p.to !== undefined && !p.to.trim());
  const photos = pages.some((p) => p.photo !== undefined);
  return (
    <div className="hp-card sr" data-status={change.status}>
      {photos ? <Lead tone="apricot" kicker="Needs your yes" title={pages.length === 1 ? "A description for one photo" : `Descriptions for ${pages.length} photos`} note="Google and screen readers read these. Untick a photo to leave it as it is." />
        : <Lead tone="apricot" kicker="Needs your yes" title={`New words on Google for ${pages.length === 1 ? pages[0].name : `${pages.length} pages`}`} note="Untick a page to leave it as it is. Tap any words to change them." />}
      <ul className="sr-pages">
        {pages.map((page) => {
          const off = review.off.includes(page.key);
          return (
            <li key={page.key} data-off={off || undefined}>
              <label className="sr-page">
                <input type="checkbox" checked={!off} disabled={busy} onChange={() => reviewWords(message.id, { off: off ? review.off.filter((k) => k !== page.key) : [...review.off, page.key] })} />
                {page.photo && <img src={page.photo} alt="" loading="lazy" />}
                <span><strong>{page.name}</strong><small>{page.kind}</small></span>
              </label>
              {page.lines.map((line) => <Words key={line.key} id={message.id} line={line} value={review.own[line.key!] ?? String(line.to ?? "")} off={off} busy={busy} />)}
            </li>
          );
        })}
      </ul>
      {message.error && <p className="hp-error" role="alert">{message.error}</p>}
      <div className="hp-acts sr-acts">
        {change.needsOwner ? <span className="rp-hint">Only the owner can say yes to this. It’s waiting for them under Activity.</span>
          : <button type="button" className="rp-btn rp-btn-primary rp-btn-sm" disabled={busy || !on.length || blank} onClick={() => void settle(message.id, "apply", picks)}>
            {message.busy === "apply" ? "Making the change…" : on.length === pages.length ? (pages.length === 1 ? "Use these words" : `Use all ${pages.length}`) : `Use ${on.length} of ${pages.length}`}</button>}
        <button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" disabled={busy} onClick={() => void settle(message.id, "dismiss")}>Not now</button>
        <span className="rp-hint">{blank ? `Write something in the empty line, or untick its ${photos ? "photo" : "page"}.` : "You can undo it."}</span>
      </div>
    </div>
  );
}
