// Marketing › SEO › Edit as a table: the Google title and description of every product, page and post side by side, so a
// whole shop is one sitting. Nothing is saved until Save; what isn't saved yet is green. Products, pages and posts only,
// like the one-page window (googleWords.ts). SearchPage.tsx saves, and puts the last save back.
import { memo, useCallback, useMemo, useState } from "react";
import { DESCRIPTION_MAX, TITLE_MAX } from "../../shared/searchCheck";
import type { GoogleWords, WordsPage } from "./SearchWords";
import { Dialog, EmptyState, GhostButton, PrimaryButton, SearchField, SecondaryButton } from "./riso/components";

export type WordsChange = { page: WordsPage; words: GoogleWords };
const FIRST = 25, MORE = 50;
const idOf = (page: WordsPage) => `${page.item.kind}:${page.item.id}`;
const clean = (words: GoogleWords): GoogleWords => ({ title: words.title.trim(), description: words.description.trim() });
const same = (a: GoogleWords, b: GoogleWords) => a.title === b.title && a.description === b.description;

/** The titles more than one page would show, once everything typed is saved. */
export function sharedTitles(pages: WordsPage[], typed: ReadonlyMap<string, GoogleWords>): Set<string> {
  const seen = new Set<string>(), twice = new Set<string>();
  for (const page of pages) {
    const title = ((typed.get(idOf(page)) || page.saved).title.trim() || page.shown.title).toLocaleLowerCase();
    if (seen.has(title)) twice.add(title); else seen.add(title);
  }
  return twice;
}
/** What would be saved: only pages whose words really differ. */
export const changesIn = (pages: WordsPage[], typed: ReadonlyMap<string, GoogleWords>): WordsChange[] =>
  pages.flatMap((page) => { const words = typed.get(idOf(page)); return words && !same(clean(words), page.saved) ? [{ page, words: clean(words) }] : []; });

const Row = memo(function Row({ page, words, twin, onType }: { page: WordsPage; words: GoogleWords; twin: boolean; onType: (page: WordsPage, words: GoogleWords) => void }) {
  const now = clean(words), n = (now.title || page.shown.title).length, m = now.description.length;
  return (
    <li>
      <b>{page.item.title}</b>
      <div>
        <textarea className="rp-textarea" rows={2} maxLength={120} aria-label={`Google title: ${page.item.title}`} placeholder={page.shown.title} value={words.title} data-new={now.title !== page.saved.title || undefined}
          onChange={(e) => onType(page, { ...words, title: e.target.value.replace(/\n/g, " ") })} />
        <small data-over={n > TITLE_MAX || twin || undefined}>{twin ? "Another page has this title" : `${n} of ${TITLE_MAX}`}</small>
      </div>
      <div>
        <textarea className="rp-textarea" rows={2} maxLength={320} aria-label={`Google description: ${page.item.title}`} placeholder={page.shown.description || "Nothing written yet"} value={words.description} data-new={now.description !== page.saved.description || undefined}
          onChange={(e) => onType(page, { ...words, description: e.target.value.replace(/\n/g, " ") })} />
        <small data-over={m > DESCRIPTION_MAX || undefined}>{!m && page.shown.description ? "From the page itself, until you write one" : `${m} of ${DESCRIPTION_MAX}`}</small>
      </div>
    </li>
  );
});

/** What is still to save once a save is over: pages that failed, and any words typed while it ran. */
export const leftToSave = (now: ReadonlyMap<string, GoogleWords>, sent: ReadonlyMap<string, GoogleWords>, failed: WordsPage[]) => {
  const left = new Set(failed.map(idOf));
  return new Map([...now].filter(([id, words]) => left.has(id) || sent.get(id) !== words));
};

export function SearchTable({ pages, canUndo, onSave, onUndo, onClose }: {
  pages: WordsPage[]; /** There is a save to put back. */ canUndo: boolean;
  /** Saves these; answers with the pages that couldn't be saved, and why. */ onSave: (list: WordsChange[]) => Promise<{ failed: WordsPage[]; problem: string }>;
  /** Puts the last save back; answers with what went wrong, or "". */ onUndo: () => Promise<string>; onClose: () => void;
}) {
  const [typed, setTyped] = useState<ReadonlyMap<string, GoogleWords>>(new Map());
  const [find, setFind] = useState("");
  const [shown, setShown] = useState(FIRST);
  const [busy, setBusy] = useState<"save" | "undo" | null>(null);
  const [said, setSaid] = useState<{ bad?: boolean; text: string } | null>(null);
  const onType = useCallback((page: WordsPage, words: GoogleWords) => { setSaid(null); setTyped((had) => new Map(had).set(idOf(page), words)); }, []);
  const twice = useMemo(() => sharedTitles(pages, typed), [pages, typed]);
  const changes = changesIn(pages, typed), n = changes.length;
  const wanted = find.trim().toLocaleLowerCase();
  const listed = wanted ? pages.filter((p) => `${p.item.title} ${p.saved.title}`.toLocaleLowerCase().includes(wanted)) : pages;

  const save = async () => {
    setBusy("save"); setSaid(null);
    const { failed, problem } = await onSave(changes);
    setBusy(null);
    setTyped((had) => leftToSave(had, typed, failed));
    const done = n - failed.length;
    setSaid(failed.length ? { bad: true, text: `${done ? `${done} of ${n} saved. ` : ""}${problem}` } : { text: `${done === 1 ? "One page" : `${done} pages`} saved. Google shows new words once it reads the page again.` });
  };
  const undo = async () => {
    setBusy("undo"); setSaid(null);
    const wrong = await onUndo();
    setBusy(null);
    setSaid(wrong ? { bad: true, text: wrong } : { text: "Put back as it was before that save." });
  };

  return (
    <Dialog open onClose={onClose} title="Google titles and descriptions" mark={null} size="wide" unsaved={n > 0}
      description={`${pages.length === 1 ? "One page" : `${pages.length} pages`}. ${n ? `${n === 1 ? "One" : n} changed, not saved yet` : "Change any of them, then save once"}`}
      footerStart={canUndo && !n ? <GhostButton onClick={() => void undo()} disabled={!!busy} busy={busy === "undo"}>Undo the last save</GhostButton> : undefined}
      footer={<><SecondaryButton onClick={onClose} disabled={!!busy}>Close</SecondaryButton>
        <PrimaryButton onClick={() => void save()} disabled={!n || !!busy} busy={busy === "save"}>{n > 1 ? `Save ${n} pages` : n ? "Save one page" : "Save"}</PrimaryButton></>}>
      <div className="st">
        {pages.length > FIRST && <SearchField label="Find a page" value={find} onChange={(e) => { setFind(e.target.value); setShown(FIRST); }} />}
        {said && <p className="st-said" role={said.bad ? "alert" : "status"} data-bad={said.bad || undefined}>{said.text}</p>}
        {!listed.length ? <EmptyState inline title="No page by that name" description="Try another word." /> : <>
          <div className="st-head" aria-hidden="true"><span>Page</span><span>Google title</span><span>Google description</span></div>
          <ul>{listed.slice(0, shown).map((page) => {
            const words = typed.get(idOf(page)) || page.saved;
            return <Row key={idOf(page)} page={page} words={words} twin={twice.has((words.title.trim() || page.shown.title).toLocaleLowerCase())} onType={onType} />;
          })}</ul>
          {listed.length > shown && <SecondaryButton size="sm" onClick={() => setShown((x) => x + MORE)}>Show more ({listed.length - shown} left)</SecondaryButton>}
        </>}
      </div>
    </Dialog>
  );
}
