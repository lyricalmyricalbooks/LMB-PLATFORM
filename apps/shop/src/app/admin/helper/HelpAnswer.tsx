// A how-to answer in the chat: the help article, a button to the page, the job when the helper can do it, and a way to
// a person. "Not what I meant" sends the same words to the helper itself.
import { askWith, wherePage, type HelpEntry } from "../helpAnswers";
import { useShopWords } from "../shopWords";
import { guideForAnswer, type Guide } from "../guides/guides";
import { Lead } from "./tiles";

export type HelperHelp = {
  combined: boolean; sells: string | null; kind: "products" | "services" | "both" | null;
  /** The platform's Ask a person page (null off the platform). */ askUrl: string | null;
  onOpen: (page: string) => void;
  /** Starts a "Show me" guide on the real page. */ onGuide?: (guide: Guide) => void;
};

/** Answers whose job the chat can start (the starting point's name in HelperChat's SKILLS). */
const JOBS: Record<string, string> = { discounts: "Make a discount code", "add-a-book": "Add a product from photos" };

export function HelpAnswer({ entry, help, busy, onStart, onElse }: { entry: HelpEntry; help: HelperHelp; busy: boolean; onStart: (skill: string) => void; onElse: () => void }) {
  const w = useShopWords();
  const page = (entry.where || []).map((path) => ({ path, page: wherePage(path, { combined: help.combined }) })).find((p) => p.page);
  const job = JOBS[entry.id];
  const guide = help.onGuide ? guideForAnswer(entry.id) : undefined;
  return (
    <div className="hp-card hp-help">
      <Lead tone="sky" title={entry.question} />
      <div className="hb-tile hp-help-words">
        {entry.answer.map((line) => <p key={line}>{line}</p>)}
        {entry.steps?.length ? <ol>{entry.steps.map((s) => <li key={s}>{s}</li>)}</ol> : null}
      </div>
      <div className="hp-acts">
        {page?.page && <button type="button" className="rp-btn rp-btn-primary rp-btn-sm" onClick={() => help.onOpen(page.page!)}>Go to {page.path}</button>}
        {guide && <button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" onClick={() => help.onGuide!(guide)}>Show me</button>}
        {job && <button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" disabled={busy} onClick={() => onStart(job)}>{w(job)}</button>}
      </div>
      <p className="hp-help-more">
        <button type="button" disabled={busy} onClick={onElse}>Not what I meant</button>
        {help.askUrl && <a href={askWith(help.askUrl, entry.question)}>Ask a person</a>}
      </p>
    </div>
  );
}
