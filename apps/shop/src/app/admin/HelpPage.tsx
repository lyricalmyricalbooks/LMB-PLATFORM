// The admin's Help page (`#help`). Third design (Julian, 24 December 2026: "help should be better, tours should be
// better"): ask at the top, then guides that show the job on the real screen, then every answer by topic. An answer opens
// on its own as numbered steps with "Show me" when there is a guide for it. Answers are the platform's (help/articles.js).
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Play, Search } from "lucide-react";
import { articlesFor } from "@help/articles.js";
import { PrimaryButton, SecondaryButton } from "./riso/components";
import { FilterTabs, ListCard } from "./riso/board";
import { TileArt } from "./riso/tileArt";
import { answersForPage, askWith, helpList, queryStems, relatedTo, scoreAnswer, topicsOf, type HelpEntry } from "./helpAnswers";
import { GUIDES, guideForAnswer, guidesForPage, type Guide } from "./guides/guides";
import { goesTo, sayHelped, sayLooked, useWrittenHelp, withWritten } from "./writtenHelp";
import { HelperLogo } from "./helper/HelperLogo";
import { useShopWords } from "./shopWords";
import "./help.css";

const HERE = "From your last page";

export function HelpPage({ combined, sells, kind = null, askUrl, fromPage, fromLabel, startAt = "", onGuide, doneGuides = [], onOpen, onSetupGuide, onAskHelper }: {
  combined: boolean; sells: string | null;
  kind?: "products" | "services" | "both" | null;
  askUrl: string | null; fromPage?: string | null; fromLabel?: string | null;
  /** An answer to open right away (picked in a page's "?" panel). */ startAt?: string;
  onGuide: (guide: Guide) => void; /** Guides finished before, ticked. */ doneGuides?: string[];
  onOpen: (page: string) => void; onSetupGuide?: () => void; onAskHelper?: (words: string) => void;
}) {
  const w = useShopWords();
  const written = useWrittenHelp();
  const list = useMemo<HelpEntry[]>(() => withWritten(articlesFor(combined ? "both" : "shop", sells, kind), written.pages), [combined, sells, kind, written.pages]);
  const [text, setText] = useState("");
  const [picked, setPicked] = useState(startAt);
  const [topic, setTopic] = useState("");
  const [allGuides, setAllGuides] = useState(false);
  const [vote, setVote] = useState<Record<string, "yes" | "no">>({});
  const box = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey || (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)))) return;
      e.preventDefault(); box.current?.focus();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);

  const typed = text.trim();
  // Only answers about as good as the best one: a stray shared word never fills the list.
  const stems = queryStems(typed);
  const hits = typed ? helpList(list, { text, topic: "All" }).items : [];
  const found = hits.filter((a) => scoreAnswer(a, stems) >= scoreAnswer(hits[0], stems) * 0.55);
  // What nobody has answered yet, told to Colophon once: a pause, Enter, or leaving it (writtenHelp.ts).
  const missing = typed && !found.length && written.ready ? typed : "";
  const miss = useRef("");
  useEffect(() => {
    miss.current = missing;
    if (!missing) return;
    const wait = setTimeout(() => sayLooked(missing), 4000);
    return () => clearTimeout(wait);
  }, [missing]);
  useEffect(() => () => { if (miss.current) sayLooked(miss.current); }, []);
  const tellMissing = () => { if (missing) sayLooked(missing); };
  const here = answersForPage(list, fromPage, { combined });
  const best = list.find((a) => a.id === picked);
  const askHref = askUrl ? askWith(askUrl, typed || best?.question || "") : null;
  const guides = GUIDES.filter((g) => !g.side || kind === "both" || !kind || g.side === kind);
  const first = guidesForPage(fromPage);
  // This page's guides first, then the ones not done yet. Six show; the rest wait behind "Show all".
  const rank = (g: Guide) => (first.includes(g) ? 0 : doneGuides.includes(g.id) ? 2 : 1);
  const ordered = [...guides].sort((a, b) => rank(a) - rank(b));
  const tabs = [...(here.length > 1 && fromLabel ? [{ id: HERE, label: fromLabel, count: here.length }] : [{ id: "Popular", label: "Most asked" }]),
    ...topicsOf(["Getting started", "Selling", "Orders", "Stockroom", "Bringing your shop over", "Your account"], list).slice(1).map((t) => ({ id: t, label: t, count: list.filter((a) => a.topic === t).length }))];
  const tab = tabs.some((t) => t.id === topic) ? topic : tabs[0].id;
  const rows = tab === HERE ? here : tab === "Popular" ? helpList(list, { text: "", topic: "All" }).items : list.filter((a) => a.topic === tab);
  const open = (id: string) => { setPicked(id); requestAnimationFrame(() => document.querySelector(".rp-page-header")?.scrollIntoView({ block: "start" })); };

  if (best) {
    const guide = guideForAnswer(best.id);
    const goes = goesTo(best, { combined });
    const go = goes && { children: <>Open {w(goes.label)}</>, onClick: () => (goes.url ? void window.open(goes.url, "_blank", "noopener") : onOpen(goes.page!)) };
    const steps = best.steps?.length ? best.steps : guide?.stops.map((s) => `${s.title}. ${s.text}`);
    return (
      <div className="rp-help-page">
        <div><button type="button" className="rp-back-link" onClick={() => setPicked("")}><ArrowLeft size={15} aria-hidden /> {typed ? "Back to results" : "All help"}</button></div>
        <div className="rp-help-two">
          <article className="rp-help-answer">
            <h2>{best.question}</h2>
            {(guide ? best.answer.slice(-1) : best.answer).map((line) => <p key={line}>{line}</p>)}
            {steps?.length ? <Steps steps={steps} /> : null}
            {best.more && <>{best.more.answer.map((line) => <p key={line}>{line}</p>)}{best.more.steps?.length ? <Steps steps={best.more.steps} /> : null}</>}
            <div className="rp-help-acts">
              {guide && <PrimaryButton onClick={() => onGuide(guide)}><Play size={15} fill="currentColor" aria-hidden /> Show me</PrimaryButton>}
              {go && (guide ? <SecondaryButton {...go} /> : <PrimaryButton {...go} />)}
            </div>
          </article>
          <aside className="rp-help-side">
            <section className="rp-help-tile" data-tone={guide?.tone ?? "sky"}>
              <h3>Did this help?</h3>
              {!vote[best.id] ? <div className="rp-help-acts"><button type="button" className="rp-btn" onClick={() => { setVote({ ...vote, [best.id]: "yes" }); sayHelped(best.id, true); }}>Yes</button><button type="button" className="rp-btn" onClick={() => { setVote({ ...vote, [best.id]: "no" }); sayHelped(best.id, false); }}>No</button></div>
                : <p role="status">{vote[best.id] === "yes" ? "Good to hear." : askHref ? <><a href={askHref}>Ask a person</a> and we'll write back by email.</> : "Try asking it another way."}</p>}
              <TileArt name={guide?.art ?? "chat"} corner />
            </section>
            <nav className="rp-help-tile" aria-label="Related">
              <h3>Related</h3>
              <ul>{relatedTo(list, best).slice(0, 4).map((a) => <li key={a.id}><button type="button" onClick={() => open(a.id)}><span>{a.question}</span><ArrowRight size={16} aria-hidden /></button></li>)}</ul>
            </nav>
          </aside>
        </div>
      </div>
    );
  }

  return (
    <div className="rp-help-page">
      <div className="rp-help-top" data-one={!askHref || undefined}>
        <section className="rp-help-ask" aria-label="Ask a question">
          <h2>What do you need help with?</h2>
          <label className="rp-help-box">
            <Search size={20} aria-hidden /><span className="rp-sr-only">Your question</span>
            <input ref={box} type="text" value={text} placeholder="How do I set shipping prices?" onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Escape" && text) { e.preventDefault(); setText(""); } if (e.key === "Enter") { if (found[0]) open(found[0].id); else tellMissing(); } }} />
            {text && <button type="button" className="rp-help-clear" onClick={() => { tellMissing(); setText(""); box.current?.focus(); }}>Clear</button>}
          </label>
          {onAskHelper && <button type="button" className="rp-help-helper" onClick={() => { tellMissing(); onAskHelper(typed); }}><HelperLogo size={24} />{typed ? "Ask the helper this" : "Ask the helper"}</button>}
        </section>
        {askHref && (
          <section className="rp-help-tile" data-tone="lilac">
            <h3>Ask a person</h3>
            <p>We write back by email.</p>
            <a className="rp-btn" href={askHref} onClick={tellMissing}>Write to us</a>
            <TileArt name="letter" corner />
          </section>
        )}
      </div>

      {typed ? (
        <ListCard label="Answers">
          {found.length ? <AnswerRows items={found.slice(0, 8)} onPick={open} />
            : <div className="rp-help-none"><h3>No answer for that yet</h3><p>{askHref ? "Try other words, or ask a person." : "Try fewer or other words."}</p></div>}
        </ListCard>
      ) : <>
        <section aria-labelledby="rp-help-show">
          <div className="rp-help-head"><h2 id="rp-help-show">Show me how</h2><p>We point, you press.</p>
            {ordered.length > 6 && <button type="button" aria-expanded={allGuides} onClick={() => setAllGuides(!allGuides)}>{allGuides ? "Show fewer" : `Show all ${ordered.length}`}</button>}</div>
          <ul className="rp-help-guides">
            {(allGuides ? ordered : ordered.slice(0, 6)).map((g) => (
              <li key={g.id}><button type="button" data-tone={g.tone} onClick={() => onGuide(g)}>
                <TileArt name={g.art} />
                <span><b>{w(g.name)}</b>{doneGuides.includes(g.id) ? <small><Check size={14} aria-hidden /> Done</small> : <small>{g.stops.length} steps</small>}</span>
              </button></li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="rp-help-answers">
          <div className="rp-help-head"><h2 id="rp-help-answers">Answers</h2>{onSetupGuide && <button type="button" onClick={onSetupGuide}>Open the setup guide</button>}</div>
          <ListCard head={<FilterTabs label="Topics" tabs={tabs} value={tab} onChange={setTopic} />}><AnswerRows items={rows} onPick={open} /></ListCard>
        </section>
      </>}
    </div>
  );
}

function Steps({ steps }: { steps: string[] }) {
  const w = useShopWords();
  return <ol>{steps.map((s, i) => { const [head, ...rest] = s.split(/(?<=\.) /); return <li key={s}><i aria-hidden="true">{i + 1}</i><span><b>{w(head.replace(/\.$/, ""))}</b>{rest.length ? <span>{w(rest.join(" "))}</span> : null}</span></li>; })}</ol>;
}

function AnswerRows({ items, onPick }: { items: HelpEntry[]; onPick: (id: string) => void }) {
  return (
    <ul className="rp-help-rows">
      {items.map((a) => <li key={a.id}><button type="button" onClick={() => onPick(a.id)}><span>{a.question}</span>{guideForAnswer(a.id) && <small>Show me</small>}<ArrowRight size={16} aria-hidden /></button></li>)}
    </ul>
  );
}
