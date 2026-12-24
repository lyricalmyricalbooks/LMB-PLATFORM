// The choices at the top of a picked part (page fills the screen, 23 December 2026): its layouts and colours as pictures,
// and how much room it has. Everything finer stays under More choices.
import { useRef, useState } from "react";
import { DEFAULT_COLOR_SCHEMES, SOFT_SCHEME_ID, resolveScheme, softScheme } from "../../features/site/colorSchemes";
import { googleFontHref } from "../../features/site/fonts";
import { layoutName } from "./partNames";
import { SectionThumb, type ThumbLook } from "./sectionThumbs";

const FIRST = 6;

/** Every way this kind of part can be laid out, drawn in the shop's own colours. The one in use is always among the first. */
export function LayoutChoice({ designs, current, onPick, look, outcome }: {
  designs: { id: string; label: string; type: string; settings: Record<string, any> }[]; current: string; onPick: (id: string) => void; look?: ThumbLook;
  /** What the part becomes with a layout, so each picture shows its own words and photo the way the page will. */
  outcome?: (id: string) => { type: string; settings: Record<string, any> };
}) {
  const [all, setAll] = useState(false);
  if (designs.length < 2) return null;
  const at = Math.max(0, designs.findIndex(d => d.id === current));
  const first = at < FIRST ? designs.slice(0, FIRST) : [designs[at], ...designs.slice(0, FIRST - 1)];
  const shown = all ? designs : first;
  return <section className="studio-choice" data-studio-design-switch>
    <h3>Layout</h3>
    <div className="studio-choice-grid" data-two role="group" aria-label="Layout">
      {shown.map(d => { const as = outcome?.(d.id) || d; return <button key={d.id} type="button" className="studio-choice-tile" aria-pressed={d.id === designs[at].id} data-design={d.id} title={layoutName(d)}
        onClick={() => { if (d.id !== designs[at].id) onPick(d.id); }}>
        <SectionThumb type={as.type} settings={as.settings} look={look} />
        <span>{layoutName(d)}</span>
      </button>; })}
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

const PLACES = ["top", "center", "bottom"].flatMap(v => ["left", "center", "right"].map(h => ({ id: `${v}-${h}`, name: `${v === "center" ? "Middle" : v === "top" ? "Top" : "Bottom"} ${h === "center" ? "centre" : h}` })));
/** Openings with words over a photo: where the words sit and how tall it is, as the part's own settings name them. */
export function placeOf(type: string, s: Record<string, any> = {}): { place: string; height: string; set: { place: (id: string) => Record<string, any>; height: (id: string) => Record<string, any> } } | null {
  if (type === "ImageBannerSection") return { place: s.contentPosition || "center-center", height: ({ small: "short", full: "full" } as Record<string, string>)[s.height] || "tall",
    set: { place: id => ({ contentPosition: id, textAlign: id.split("-")[1] }), height: id => ({ height: id === "short" ? "small" : id === "full" ? "full" : "large" }) } };
  if ((type === "SlideshowSection" || type === "VideoHeroSection") && s.wordsLook === "photo") s = { ...s, layout: "bottom" };
  else if (type !== "PhotoOpeningSection" || s.layout === "pair" || s.layout === "clear") return null;
  return { place: s.wordsAt || (s.layout === "bottom" || s.layout === "card" ? "bottom-left" : s.layout === "words" ? "center-left" : "top-left"), height: s.height === "short" ? "short" : s.height === "medium" ? "tall" : "full",
    set: { place: id => ({ wordsAt: id }), height: id => ({ height: id === "short" ? "short" : id === "tall" ? "medium" : "" }) } };
}
const HEIGHTS = [{ id: "short", label: "Short" }, { id: "tall", label: "Tall" }, { id: "full", label: "Full screen" }];
export function PlaceChoice({ type, settings, onPatch }: { type: string; settings: any; onPatch: (patch: Record<string, any>, meta?: { label: string }) => void }) {
  const now = placeOf(type, settings);
  if (!now) return null;
  return <>
    <section className="studio-choice" data-studio-place>
      <h3>Where the words sit</h3>
      <div className="studio-place-grid" role="group" aria-label="Where the words sit">
        {PLACES.map(p => <button key={p.id} type="button" aria-label={p.name} title={p.name} aria-pressed={now.place === p.id} data-place={p.id}
          onClick={() => { if (now.place !== p.id) onPatch(now.set.place(p.id), { label: `Words: ${p.name.toLowerCase()}` }); }} />)}
      </div>
    </section>
    {settings?.layout !== "words" && <section className="studio-choice" data-studio-height>
      <h3>Height</h3>
      <div className="studio-segments" role="group" aria-label="Height">
        {HEIGHTS.map(h => <button key={h.id} type="button" aria-pressed={now.height === h.id} onClick={() => { if (now.height !== h.id) onPatch(now.set.height(h.id), { label: `Height: ${h.label}` }); }}>{h.label}</button>)}
      </div>
    </section>}
  </>;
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
