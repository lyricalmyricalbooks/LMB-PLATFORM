// Look (designer step 3, 23 December 2026): the whole website's colours and lettering as pictures. Each click is one
// undoable change to the draft, so the page beside the panel shows it at once; nothing reaches shoppers until Publish.
// The looks are in looks.ts. It replaced Site styles (round three, phase 5), whose palettes and pairings are under
// "Colours one by one" and "Fonts one by one".
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ChevronRight } from "lucide-react";
import { googleFontHref } from "../../features/site/fonts";
import { looksFor } from "./looks";
import { applyPairing, applyPalette, currentPairing, currentPalette, hasOwnSchemes, SITE_FONTS, SITE_PALETTES } from "./siteStyles";
import type { StarterStyle } from "./starterStyles";

type Change = (fn: (d: any) => any, meta: { label: string }) => void;
type View = "looks" | "colours" | "fonts";

export function StudioLook({ design, change, onClose, onOwnSchemes, onEverySetting, field, starterStyles = [], surfaceIds }: {
  design: any;
  change: Change;
  /** A phone opens this from Basics and goes back there; a computer closes the panel itself. */
  onClose?: () => void;
  /** Opens Every setting › Colour schemes, where the owner's own schemes live. */
  onOwnSchemes: () => void;
  onEverySetting: () => void;
  /** One of the shop-wide settings, by its key. */
  field: (key: string, label: string) => ReactNode;
  /** The colour versions of the starter the website is built on (none for an older look: the ready looks show). */
  starterStyles?: StarterStyle[];
  /** Every page of the shop, so a look reaches them all as Online store's does. */
  surfaceIds?: string[];
}) {
  const [view, setView] = useState<View>("looks");
  const root = useRef<HTMLDivElement>(null), was = useRef(view);
  useLayoutEffect(() => {
    if (was.current === view) return;
    // Coming back lands on the row it was opened from; going in starts at the top.
    const row = view === "looks" ? root.current?.querySelector<HTMLElement>(`[data-look-row="${was.current}"]`) : root.current?.querySelector<HTMLElement>(".studio-look-back");
    if (view !== "looks") root.current?.scrollIntoView?.({ block: "start" });
    was.current = view;
    row?.focus();
  }, [view]);
  const { looks, current } = looksFor(design, starterStyles, surfaceIds);
  const paletteNow = currentPalette(design), fontsNow = currentPairing(design);
  const fonts = [...new Set((view === "fonts" ? SITE_FONTS.map(f => f.heading) : looks.map(l => l.font)).filter(Boolean))];
  const title = view === "looks" ? "Look" : view === "colours" ? "Colours one by one" : "Fonts one by one";
  const back = view !== "looks" ? () => setView("looks") : onClose;

  return <div ref={root} className="studio-look" role="region" aria-label={title} data-studio-look={view}
    onKeyDown={e => { if (e.key === "Escape" && back) { e.stopPropagation(); back(); } }}>
    {fonts.map(f => <link key={f} rel="stylesheet" href={googleFontHref(f)} />)}
    <header>
      {back && <button type="button" className="studio-look-back" onClick={back}><ArrowLeft size={14} aria-hidden /> {view === "looks" ? "Basics" : "Look"}</button>}
      <h2>{title}</h2>
      <p>Changes every page at once.</p>
    </header>

    {view === "looks" && <>
      <div className="studio-look-cards" role="radiogroup" aria-label="Looks">
        {looks.map(l => <button key={l.id} type="button" role="radio" aria-checked={l.id === current} className="studio-look-card" data-look={l.id} disabled={!l.apply}
          style={{ background: l.colors.paper, color: l.colors.ink }} onClick={() => l.apply && change(l.apply, { label: `Use the ${l.name} look` })}>
          <strong style={{ fontFamily: l.font ? `"${l.font}", serif` : undefined, fontWeight: l.weight || undefined }}>{l.name}</strong>
          <span aria-hidden>{[l.colors.paper, l.colors.second, l.colors.ink, l.colors.accent].map((c, i) => <i key={i} style={{ background: c }} />)}</span>
          {l.id === current && <small>In use</small>}
        </button>)}
      </div>
      <nav className="studio-look-rows" aria-label="More of the look">
        <button type="button" data-look-row="colours" onClick={() => setView("colours")}>Colours one by one <ChevronRight size={16} aria-hidden /></button>
        <button type="button" data-look-row="fonts" onClick={() => setView("fonts")}>Fonts one by one <ChevronRight size={16} aria-hidden /></button>
        <button type="button" data-look-row="every" onClick={onEverySetting}>Every setting <ChevronRight size={16} aria-hidden /></button>
      </nav>
    </>}

    {view === "colours" && <>
      {/* A starter's colours come as its own looks; its sections were drawn for those. */}
      {starterStyles.length < 2 && <div className="studio-look-palettes" role="radiogroup" aria-label="Ready colours">
        {SITE_PALETTES.map(p => <button key={p.id} type="button" role="radio" aria-checked={paletteNow === p.id} data-site-palette={p.id}
          onClick={() => change(d => applyPalette(d, p), { label: `Use the ${p.label} colours` })}>
          <span aria-hidden style={{ background: p.bg }}><i style={{ background: p.text }} /><i style={{ background: p.accent }} /><i style={{ background: p.band }} /></span>{p.label}
        </button>)}
      </div>}
      <div className="studio-look-fields">{([["backgroundColor", "Page"], ["textColor", "Words"], ["primaryColor", "Accent"], ["surfaceColor", "Panels and cards"], ["buttonColor", "Buttons"], ["buttonTextColor", "Words on buttons"]] as const)
        .map(([k, label]) => <div key={k}>{field(k, label)}</div>)}</div>
      <p className="studio-look-note">{hasOwnSchemes(design) ? "Your own colour schemes stay as they are." : "Bands and cards take their colours from colour schemes."}{" "}
        <button type="button" className="studio-text-button" onClick={onOwnSchemes}>See your schemes</button></p>
    </>}

    {view === "fonts" && <>
      <div className="studio-look-pairs" role="radiogroup" aria-label="Fonts that go together">
        {SITE_FONTS.map(f => <button key={f.id} type="button" role="radio" aria-checked={fontsNow === f.id} data-site-fonts={f.id}
          onClick={() => change(d => applyPairing(d, f), { label: `Use ${f.heading} and ${f.body}` })}>
          <strong style={{ fontFamily: `"${f.heading}", serif`, fontWeight: f.headingWeight }}>{f.label}</strong><small>{f.heading} with {f.body}</small>
        </button>)}
      </div>
      <div className="studio-look-fields">{([["headingFont", "Headings"], ["bodyFont", "Everything else"]] as const).map(([k, label]) => <div key={k}>{field(k, label)}</div>)}</div>
    </>}
  </div>;
}
