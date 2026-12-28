// A how-to answer in the chat: the help article, a button to the page, the job when the helper can do it, and a way to
// a person. "Not what I meant" sends the same words to the helper itself.
import { askWith, wherePage, type HelpEntry } from "../helpAnswers";
import { useShopWords } from "../shopWords";
import { guideForAnswer, type Guide } from "../guides/guides";
import type { Page } from "./goTo";
import { saidParts } from "./tileRules";
import { Lead, Steps } from "./tiles";
import { goesTo } from "../writtenHelp";

export type HelperHelp = {
  combined: boolean; sells: string | null; kind: "products" | "services" | "both" | null;
  /** The platform's Ask a person page (null off the platform). */ askUrl: string | null;
  onOpen: (page: string) => void;
  /** This shop's menu, and what it could still switch on (goTo.ts). */ pages?: Page[]; off?: string[];
  /** Starts a "Show me" guide on the real page. */ onGuide?: (guide: Guide) => void;
};

/** Answers whose job the chat can start (the starting point's name in HelperChat's SKILLS). */
const JOBS: Record<string, string> = { discounts: "Make a discount code", "add-a-book": "Add a product from photos" };

export function HelpAnswer({ entry, help, busy, onStart, onElse }: { entry: HelpEntry; help: HelperHelp; busy: boolean; onStart: (skill: string) => void; onElse: () => void }) {
  const w = useShopWords();
  const page = (entry.where || []).map((path) => ({ path, page: wherePage(path, { combined: help.combined }) })).find((p) => p.page);
  // A page written in the control room says where it takes its reader.
  const written = entry.open ? goesTo(entry, { combined: help.combined }) : null;
  const job = JOBS[entry.id];
  const guide = help.onGuide ? guideForAnswer(entry.id) : undefined;
  // The answer comes first; what was asked is on the quiet line under the card.
  const said = saidParts(entry.answer[0] || ""), rest = [said.rest, ...entry.answer.slice(1)].filter(Boolean);
  return (
    <div className="hp-card hp-help">
      <Lead tone="white" title={said.title || entry.question} />
      {rest.map((line) => <p key={line} className="hb-words">{line}</p>)}
      {!!entry.steps?.length && <Steps steps={entry.steps} />}
      {entry.more?.answer.map((line) => <p key={line} className="hb-words">{line}</p>)}
      {!!entry.more?.steps?.length && <Steps steps={entry.more.steps} />}
      <div className="hp-acts">
        {written && (written.url
          ? <a className="rp-btn rp-btn-primary rp-btn-sm" href={written.url} target="_blank" rel="noopener noreferrer">Go to {written.label}</a>
          : <button type="button" className="rp-btn rp-btn-primary rp-btn-sm" onClick={() => help.onOpen(written.page!)}>Go to {written.label}</button>)}
        {!written && page?.page && <button type="button" className="rp-btn rp-btn-primary rp-btn-sm" onClick={() => help.onOpen(page.page!)}>Go to {page.path}</button>}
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
