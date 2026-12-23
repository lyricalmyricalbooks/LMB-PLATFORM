// The choices at the top of a picked part (page fills the screen, 23 December 2026): its layouts and colours as pictures,
// and how much room it has. Everything finer stays under More choices.
import { useRef, useState } from "react";
import { DEFAULT_COLOR_SCHEMES, SOFT_SCHEME_ID, resolveScheme, softScheme } from "../../features/site/colorSchemes";
import { googleFontHref } from "../../features/site/fonts";
import { layoutName } from "./partNames";
import { SectionThumb, type ThumbLook } from "./sectionThumbs";

const FIRST = 6;

/** Every way this kind of part can be laid out, drawn in the shop's own colours. The one in use is always among the first. */
export function LayoutChoice({ designs, current, onPick, look }: {
  designs: { id: string; label: string; type: string; settings: Record<string, any> }[]; current: string; onPick: (id: string) => void; look?: ThumbLook;
}) {
  const [all, setAll] = useState(false);
  if (designs.length < 2) return null;
  const at = Math.max(0, designs.findIndex(d => d.id === current));
  const first = at < FIRST ? designs.slice(0, FIRST) : [designs[at], ...designs.slice(0, FIRST - 1)];
  const shown = all ? designs : first;
  return <section className="studio-choice" data-studio-design-switch>
    <h3>Layout</h3>
    <div className="studio-choice-grid" role="group" aria-label="Layout">
      {shown.map(d => <button key={d.id} type="button" className="studio-choice-tile" aria-pressed={d.id === designs[at].id} data-design={d.id} title={layoutName(d)}
        onClick={() => { if (d.id !== designs[at].id) onPick(d.id); }}>
        <SectionThumb type={d.type} settings={d.settings} look={look} />
        <span>{layoutName(d)}</span>
      </button>)}
    </div>
    {designs.length > shown.length && <button type="button" className="studio-text-button" onClick={() => setAll(true)}>Show all {designs.length}</button>}
  </section>;
}

const TILE_NAMES: Record<string, string> = { "scheme-inverse": "Bold", "scheme-accent": "Bright" };
/** A part's own colours, which a colour tile replaces so the pick always shows. */
const OWN_COLOURS = ["bgColor", "bgGradientFrom", "bgGradientTo", "sectionBackground", "headingColor", "bodyColor"];

export function ColourChoice({ settings, schemes, design, onPatch }: {
  settings: any; schemes: any[]; design: any; onPatch: (patch: Record<string, any>, meta?: { label: string }) => void;
}) {
  const page = { background: design?.backgroundColor || DEFAULT_COLOR_SCHEMES[0].background, text: design?.textColor || DEFAULT_COLOR_SCHEMES[0].text };
  const tiles = [
    { id: "", name: "Page", ...page },
    ...(schemes.some(s => s?.id === SOFT_SCHEME_ID) ? [] : [{ ...softScheme(design), name: "Soft" }]),
    ...schemes.filter(s => s?.id && s.id !== "scheme-default").map(s => ({ ...resolveScheme(s), name: TILE_NAMES[s.id] || s.name || "Yours" })),
  ];
  const picked = settings?.colorSchemeId === "scheme-default" ? "" : settings?.colorSchemeId || "";
  const own = !picked && OWN_COLOURS.some(k => settings?.[k]);
  return <section className="studio-choice" data-studio-colours>
    {/* The website's own heading font, so the pictures read like the page. */}
    {design?.headingFont && <link rel="stylesheet" href={googleFontHref(String(design.headingFont))} />}
    <h3>Colours</h3>
    <div className="studio-choice-grid" data-four={tiles.length % 4 === 0 || undefined} role="group" aria-label="Colours">
      {tiles.map(t => <button key={t.id} type="button" className="studio-choice-tile" aria-pressed={!own && picked === t.id} data-scheme-tile={t.id || "page"}
        onClick={() => onPatch({ colorSchemeId: t.id || undefined, ...Object.fromEntries(OWN_COLOURS.filter(k => settings?.[k]).map(k => [k, undefined])) }, { label: `Colours: ${t.name}` })}>
        <span className="studio-choice-aa" aria-hidden="true" style={{ background: t.background, color: t.text, fontFamily: design?.headingFont ? `"${design.headingFont}", serif` : undefined }}>Aa</span>
        <span>{t.name}</span>
      </button>)}
    </div>
    {own && <p className="studio-hint">This part has colours of its own, set under More choices.</p>}
  </section>;
}

const SPACE_KEYS = ["paddingTop", "paddingBottom", "mobilePaddingTop", "mobilePaddingBottom"] as const;
const SPACES = [
  { id: "cosy", label: "Cosy", desktop: 24, phone: 20 },
  { id: "normal", label: "Normal", desktop: null, phone: null },
  { id: "airy", label: "Airy", desktop: 120, phone: 72 },
] as const;

/** "Space around it": Normal is however the part came, including room set by hand. */
export function SpaceChoice({ id, settings, onPatch }: { id: string; settings: any; onPatch: (patch: Record<string, any>, meta?: { label: string }) => void }) {
  const now = SPACES.find(s => s.desktop !== null && settings?.paddingTop === s.desktop && settings?.paddingBottom === s.desktop)?.id || "normal";
  // What Normal goes back to: the room this part had before Cosy or Airy was tried.
  const before = useRef<{ id: string; values: Record<string, any> }>({ id: "", values: {} });
  if (before.current.id !== id) before.current = { id, values: {} };
  if (now === "normal") before.current.values = Object.fromEntries(SPACE_KEYS.map(k => [k, settings?.[k]]));
  return <section className="studio-choice" data-studio-space>
    <h3>Space around it</h3>
    <div className="studio-segments" role="group" aria-label="Space around it">
      {SPACES.map(s => <button key={s.id} type="button" aria-pressed={now === s.id} onClick={() => {
        if (now === s.id) return;
        onPatch(s.desktop === null ? { ...Object.fromEntries(SPACE_KEYS.map(k => [k, undefined])), ...before.current.values }
          : { paddingTop: s.desktop, paddingBottom: s.desktop, mobilePaddingTop: s.phone, mobilePaddingBottom: s.phone }, { label: `Space: ${s.label}` });
      }}>{s.label}</button>)}
    </div>
  </section>;
}
