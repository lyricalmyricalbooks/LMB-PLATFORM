// The "?" by a page title: what the page is for, guides for the jobs done there, its parts (each with Show me, which
// rings the real thing) and the help answers about it. Words: pageHelpContent.ts. Finding a part: pageHelp.ts `findPart`.
import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { Drawer, SecondaryButton } from "../riso/components";
import { TileArt } from "../riso/tileArt";
import { useShopWords } from "../shopWords";
import type { HelpEntry } from "../helpAnswers";
import type { Guide } from "../guides/guides";
import { findPart, type HelpPart, type PageHelpEntry } from "./pageHelp";
import "./pageHelp.css";

// The page first, then the top bar (the alerts count lives there).
const pageRoots = () => [...document.querySelectorAll(".rp-page-header, .rp-page-body, .rp-topbar")];

/** The parts of `help` on screen right now, each with where it is. */
function partsOnScreen(help: PageHelpEntry): { part: HelpPart; index: number }[] {
  const roots = pageRoots();
  const max = Math.round(window.innerHeight * 0.6);
  return help.parts.flatMap((part, index) => (findPart(part, roots, max) ? [{ part, index }] : []));
}

export function PageHelpPanel({ open, onClose, title, help, guides, answers, onGuide, onAnswer, onMoreHelp, appearance }: {
  appearance?: "light" | "dark"; open: boolean; onClose: () => void; title: string; help: PageHelpEntry;
  /** Guides for jobs on this page. */ guides: Guide[]; /** Help answers about this page. */ answers: HelpEntry[];
  onGuide: (guide: Guide) => void; onAnswer: (id: string) => void; onMoreHelp: () => void;
}) {
  const w = useShopWords();
  const [found, setFound] = useState<Set<number>>(new Set());
  // Look for the parts as the panel opens (the page is already drawn behind it).
  useEffect(() => { if (open) setFound(new Set(partsOnScreen(help).map((p) => p.index))); }, [open, help.intro]);
  const point = (parts: HelpPart[]): Guide => ({
    id: `page-${title}-${parts[0].title}`, name: title, tone: "sky", art: "globe", page: "", answers: [],
    stops: parts.map((p) => ({ title: p.title, text: p.text, find: () => findPart(p, pageRoots(), Math.round(window.innerHeight * 0.6)) })),
  });

  return (
    <Drawer open={open} onClose={onClose} title={title} appearance={appearance}>
      <div className="rp-ph">
        <p className="rp-ph-intro">{help.intro}</p>
        {guides.length > 0 && (
          <ul className="rp-ph-guides" aria-label="Show me how">
            {guides.map((g) => (
              <li key={g.id}><button type="button" data-tone={g.tone} onClick={() => onGuide(g)}>
                <span><b>{w(g.name)}</b><small>Show me, {g.stops.length} steps</small></span><TileArt name={g.art} />
              </button></li>
            ))}
          </ul>
        )}
        <section aria-labelledby="rp-ph-parts-title">
          <h3 id="rp-ph-parts-title" className="rp-ph-h">On this page</h3>
          <ul className="rp-ph-parts">
            {help.parts.map((p, i) => (
              <li key={p.title}>
                <span className="rp-ph-words"><strong>{p.title}</strong><span>{p.text}</span></span>
                {found.has(i) && <button type="button" onClick={() => onGuide(point([p]))} aria-label={`Show me ${p.title}`}>Show me</button>}
              </li>
            ))}
          </ul>
        </section>
        {answers.length > 0 && (
          <section aria-labelledby="rp-ph-answers-title">
            <h3 id="rp-ph-answers-title" className="rp-ph-h">Answers</h3>
            <ul className="rp-ph-answers">
              {answers.slice(0, 4).map((a) => <li key={a.id}><button type="button" onClick={() => onAnswer(a.id)}><span>{a.question}</span><ArrowRight size={16} aria-hidden /></button></li>)}
            </ul>
          </section>
        )}
        <div className="rp-ph-foot"><SecondaryButton onClick={onMoreHelp}>All help</SecondaryButton></div>
      </div>
    </Drawer>
  );
}
