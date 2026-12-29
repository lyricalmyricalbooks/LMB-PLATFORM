// Marketing › Search › Page by page › Write it: one page's Google title and description, with the result as people see it
// on Google beside them. Saving goes straight to the next page that needs words, so a whole shop is a few minutes' work.
import { useState } from "react";
import { TITLE_MAX, DESCRIPTION_MAX, DESCRIPTION_SHORT, type CheckItem } from "../../shared/searchCheck";
import { Photo } from "./riso/board";
import { Check } from "lucide-react";
import { saysWords } from "./searchOrder";
import { Dialog, GhostButton, PrimaryButton, SecondaryButton, TextArea, TextField } from "./riso/components";

export type GoogleWords = { title: string; description: string };
export type WordsPage = {
  item: CheckItem; photo?: string;
  /** What is saved now ("" = nothing written), what Google falls back to, and words we can put together from the page. */
  saved: GoogleWords; shown: GoogleWords; ready: GoogleWords;
  /** The page's own words, to write from. */ about: string; url: string;
};

const cut = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text);

function Room({ n, max, short, what }: { n: number; max: number; short?: number; what: string }) {
  const over = n > max, thin = !!short && n > 0 && n < short;
  return <p className="sw-room" data-over={over || undefined} aria-live="polite">{over ? `Google may cut the ${what} short: ` : thin ? "A little more says more: " : ""}{n} of {max}</p>;
}

export function SearchWords({ pages, start, site, sameTitle, asked, onSave, onOpen, onClose }: {
  pages: WordsPage[]; start: number; site: string;
  /** Another page already using this title, by name. */ sameTitle: (page: WordsPage, title: string) => string;
  /** For each page, what people typed when Google showed it. */ asked?: { words: string; impressions: number; clicks: number }[][];
  onSave: (page: WordsPage, words: GoogleWords) => Promise<string>; onOpen: (page: WordsPage) => void; onClose: () => void;
}) {
  const [at, setAt] = useState(start);
  const [done, setDone] = useState<Set<number>>(new Set());
  const page = pages[at];
  const [words, setWords] = useState<GoogleWords>(page.saved);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const next = [...pages.keys()].map((i) => (at + 1 + i) % pages.length).find((i) => i !== at && !done.has(i)) ?? -1;
  const go = (i: number) => { setAt(i); setWords(pages[i].saved); setProblem(""); };
  const title = words.title.trim(), description = words.description.trim();
  const changed = title !== page.saved.title || description !== page.saved.description;
  const twin = title ? sameTitle(page, title) : "";
  const canFill = page.ready.description && page.ready.description !== description ? page.ready : null;

  const save = async () => {
    setBusy(true); setProblem("");
    const wrong = await onSave(page, { title, description });
    setBusy(false);
    if (wrong) { setProblem(wrong); return; }
    if (next < 0) { onClose(); return; }
    setDone((d) => new Set(d).add(at));
    go(next);
  };

  return (
    <Dialog open onClose={onClose} title={page.item.title} mark={null} size="lg" unsaved={changed}
      description={pages.length > 1 ? `Page ${at + 1} of ${pages.length} that could use better words` : "What Google shows for this page"}
      footerStart={<GhostButton onClick={() => onOpen(page)}>Open the page</GhostButton>}
      footer={<>
        {changed ? <SecondaryButton onClick={() => setWords(page.saved)} disabled={busy}>Put back</SecondaryButton>
          : next >= 0 && <SecondaryButton onClick={() => { setDone((d) => new Set(d).add(at)); go(next); }} disabled={busy}>Skip</SecondaryButton>}
        <PrimaryButton onClick={() => void save()} disabled={!changed} busy={busy}>{next >= 0 ? "Save and go to the next" : "Save"}</PrimaryButton>
      </>}>
      <div className="sw" key={at}>
        <div className="sw-write">
          <div>
            <TextField label="Google title" value={words.title} maxLength={120} placeholder={page.shown.title} onChange={(e) => setWords((v) => ({ ...v, title: e.target.value }))}
              error={twin ? `${twin} already uses this title. Google shows both more often when they differ.` : undefined} />
            <Room n={(title || page.shown.title).length} max={TITLE_MAX} what="title" />
          </div>
          <div>
            <TextArea label="Google description" rows={4} value={words.description} maxLength={320} placeholder={page.shown.description || "What it is, who it's for and what makes it yours, in a sentence or two."}
              onChange={(e) => setWords((v) => ({ ...v, description: e.target.value }))} />
            <Room n={description.length} max={DESCRIPTION_MAX} short={DESCRIPTION_SHORT} what="description" />
          </div>
          {canFill && <SecondaryButton size="sm" onClick={() => setWords((v) => ({ title: v.title || canFill.title, description: canFill.description }))}>Start from my own words</SecondaryButton>}
          {problem && <p className="rp-hint" role="alert">{problem}</p>}
        </div>
        <div className="sw-see">
          <figure className="sw-google" aria-label="How it looks on Google">
            <div className="sw-site"><i aria-hidden="true">{site.slice(0, 1).toUpperCase()}</i><span><b>{site}</b><small>{page.url}</small></span></div>
            <p className="sw-title">{cut(title || page.shown.title, TITLE_MAX)}</p>
            <div className="sw-row"><p className="sw-desc" data-empty={description || page.shown.description ? undefined : ""}>{cut(description || page.shown.description, DESCRIPTION_MAX) || "Google picks a line from the page by itself."}</p>
              {page.photo && <Photo src={page.photo} name="" size={72} />}</div>
          </figure>
          {!!asked?.[at]?.length && <div className="sf-asked"><h3>What people typed to see it</h3>
            <ul>{asked[at].map((a) => { const said = saysWords(a.words, `${title || page.shown.title} ${description || page.shown.description}`); return <li key={a.words} data-in={said || undefined}>{said && <Check size={13} strokeWidth={3} aria-hidden="true" />}{a.words}{said && <span className="rp-sr-only"> (in your words)</span>}</li>; })}</ul>
            <p>A tick means your title or description says it. Use the ones that are true.</p></div>}
          {page.about && <div className="sw-about"><h3>What the page says</h3><p>{cut(page.about, 420)}</p></div>}
        </div>
      </div>
    </Dialog>
  );
}
