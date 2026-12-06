// Studio 3.0 phase 8 · Add section › "✦ Draft with AI": the owner says what a section (or a whole page) should say, the
// AI writes the words, and the draft shows on the page (preview only) until Add to page makes it one undoable change.
// Plan "Studio to Shopify/Squarespace level", phase 6 (2 December 2026): "Show 3 versions" asks for three takes on one
// section to choose from, and "A whole page" plans 2 to 5 sections at once. Colophon shops write through their own
// project on the server (functions/adminReports.js `platformAi`), so no key is asked for there.
import { useContext, useEffect, useRef, useState } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { AiWriteError, askAi } from "../aiWriter";
import { PrimaryButton, SecondaryButton } from "../riso/components";
import { getBlocksKey, getSectionMeta } from "../ThemeEditorExtensions";
import { DRAFT_TYPES, sectionFromDraft, sectionsFromPageDraft } from "./aiStudio";
import { sanitizeRichText } from "./richText";
import { StudioAiContext } from "./StudioAiRewrite";
import { runsOnColophon } from "../../../lib/shopProfile";
import type { Section } from "./studioModel";

const VERSIONS = 3;
const PAGE_EXAMPLE = "An About page: who we are, how we make things, and the questions people ask us.";

export function StudioAiDraft({ onPreview, onAdd, startOpen = false }: { onPreview: (sections: Section[] | null) => void; onAdd: (sections: Section[]) => void; startOpen?: boolean }) {
  const ai = useContext(StudioAiContext);
  const types = Object.entries(DRAFT_TYPES);
  const [mode, setMode] = useState<"section" | "page">("section");
  const [type, setType] = useState(types[0][0]);
  const [brief, setBrief] = useState("");
  const [busy, setBusy] = useState<"" | "one" | "versions" | "page">("");
  // Every draft on offer (one, three versions, or one page of sections) and which is showing.
  const [options, setOptions] = useState<Section[][]>([]);
  const [picked, setPicked] = useState(0);
  const [error, setError] = useState<{ text: string; needsKey: boolean } | null>(null);
  const run = useRef(0);
  useEffect(() => () => { run.current++; onPreview(null); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const show = (next: Section[][], at = 0) => { setOptions(next); setPicked(at); onPreview(next[at] || null); };
  const clear = () => show([]);
  const ask = async (kind: "one" | "versions" | "page") => {
    if (busy || !brief.trim()) return;
    const mine = ++run.current;
    setBusy(kind); setError(null);
    const opts = { siteName: ai?.siteName };
    const meta = getSectionMeta as any;
    try {
      let next: Section[][];
      if (kind === "page") {
        const sections = sectionsFromPageDraft(await askAi("pageDraft", { brief: brief.trim() }, opts), meta, getBlocksKey, sanitizeRichText);
        next = sections.length ? [sections] : [];
      } else {
        const angles = kind === "versions" ? Array.from({ length: VERSIONS }, (_, i) => i) : [0];
        // One version that fails doesn't sink the others.
        const answers = await Promise.allSettled(angles.map(angle => askAi("sectionDraft", { type, brief: brief.trim(), angle }, opts)));
        if (mine !== run.current) return;
        const firstError = answers.find((a): a is PromiseRejectedResult => a.status === "rejected")?.reason;
        next = answers.flatMap(a => {
          const section = a.status === "fulfilled" ? sectionFromDraft(type, a.value, meta, getBlocksKey, sanitizeRichText) : null;
          return section ? [[section]] : [];
        });
        if (!next.length && firstError) throw firstError;
      }
      if (mine !== run.current) return;
      if (!next.length) throw new AiWriteError("The AI's draft couldn't be used. Try again.");
      show(next);
    } catch (err) {
      if (mine === run.current) setError({ text: err instanceof Error ? err.message : "The AI couldn't draft this. Try again.", needsKey: err instanceof AiWriteError && err.needsKey });
    } finally {
      if (mine === run.current) setBusy("");
    }
  };
  if (!ai) return null;
  const colophon = runsOnColophon();
  const settingsHref = `${window.location.pathname}${window.location.search}#settings/general`;
  const showing = options[picked];
  const titleOf = (s: Section) => String(s.settings?.title || "").trim() || "Untitled";

  return (
    <details className="studio-library-group studio-ai-draft" data-studio-ai-draft open={startOpen || undefined}>
      <summary><Sparkles size={14} aria-hidden /> Draft with AI</summary>
      <p className="studio-hint">Say what you want; the AI writes the words and the draft shows on the page to try. Nothing is added until you choose Add to page. It never adds prices, dates, reviews or quotes you didn't give it.</p>
      <div className="studio-segmented" role="radiogroup" aria-label="What to draft">
        {([["section", "One section"], ["page", "A whole page"]] as const).map(([m, label]) => (
          <button key={m} type="button" role="radio" aria-checked={mode === m} disabled={Boolean(busy)} data-ai-draft-mode={m}
            className={mode === m ? "is-on" : undefined} onClick={() => { setMode(m); clear(); setError(null); }}>{label}</button>
        ))}
      </div>
      {mode === "section" && (
        <label className="studio-field">Kind of section
          <select value={type} disabled={Boolean(busy)} onChange={e => { setType(e.target.value); clear(); }} aria-label="Kind of section to draft">
            {types.map(([t, spec]) => <option key={t} value={t}>{spec.label}</option>)}
          </select>
        </label>
      )}
      <label className="studio-field">{mode === "page" ? "What is the page for?" : "What should it say?"}
        <textarea value={brief} rows={3} maxLength={mode === "page" ? 600 : 500} placeholder={mode === "page" ? PAGE_EXAMPLE : DRAFT_TYPES[type]?.example}
          onChange={e => setBrief(e.target.value)} aria-label={mode === "page" ? "What is the page for" : "What should the section say"} />
      </label>
      <div className="studio-inline-actions">
        {mode === "section" ? <>
          <SecondaryButton size="sm" disabled={Boolean(busy) || !brief.trim()} onClick={() => void ask("one")}>
            {busy === "one" ? <><Loader2 size={13} className="animate-spin" aria-hidden /> Drafting…</> : options.length === 1 ? "Try again" : "Draft it"}
          </SecondaryButton>
          <SecondaryButton size="sm" disabled={Boolean(busy) || !brief.trim()} onClick={() => void ask("versions")}>
            {busy === "versions" ? <><Loader2 size={13} className="animate-spin" aria-hidden /> Writing 3 versions…</> : `Show ${VERSIONS} versions`}
          </SecondaryButton>
        </> : (
          <SecondaryButton size="sm" disabled={Boolean(busy) || !brief.trim()} onClick={() => void ask("page")}>
            {busy === "page" ? <><Loader2 size={13} className="animate-spin" aria-hidden /> Drafting the page…</> : options.length ? "Try again" : "Draft the page"}
          </SecondaryButton>
        )}
      </div>
      {options.length > 1 && !busy && (
        <div className="studio-ai-versions" role="radiogroup" aria-label="Versions">
          {options.map((o, i) => (
            <button key={i} type="button" role="radio" aria-checked={i === picked} data-ai-version={i + 1} className={i === picked ? "is-on" : undefined}
              onClick={() => { setPicked(i); onPreview(o); }}>
              <span>Version {i + 1}</span><strong>{titleOf(o[0])}</strong>
            </button>
          ))}
        </div>
      )}
      {showing && !busy && <>
        {showing.length > 1 && (
          <ol className="studio-ai-page-list" aria-label="Sections in the drafted page">
            {showing.map((s, i) => <li key={i}><span>{DRAFT_TYPES[s.type]?.label || s.type}</span> {titleOf(s)}</li>)}
          </ol>
        )}
        <p className="studio-hint" role="status">{options.length > 1 ? "Showing the version you picked on the page. Try the others, then Add to page." : showing.length > 1 ? `Showing the ${showing.length} drafted sections on the page. Read them through, then Add to page.` : "Showing the draft on the page. Read it through, then Add to page."}</p>
        <div className="studio-inline-actions">
          <PrimaryButton size="sm" onClick={() => { const chosen = showing; clear(); setBrief(""); onAdd(chosen); }}>Add to page</PrimaryButton>
          <button type="button" className="studio-link-button" onClick={clear}>Cancel</button>
        </div>
      </>}
      {error && <p className="studio-hint" role="alert">{error.text}{error.needsKey && !colophon && <> <a href={settingsHref} target="_blank" rel="noopener">Open AI settings</a></>}</p>}
    </details>
  );
}
