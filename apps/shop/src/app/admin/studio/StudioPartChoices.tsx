// The choices at the top of a picked part (page fills the screen, 23 December 2026): its layouts and colours as pictures,
// and how much room it has. Everything finer stays under More choices.
import { useState } from "react";
import { Check, Plus } from "lucide-react";
import { DEFAULT_COLOR_SCHEMES, OWN_SCHEME_ID, SOFT_SCHEME_ID, contrastRatio, readableOn, resolveScheme, softScheme, type OwnColours } from "../../features/site/colorSchemes";
import { googleFontHref } from "../../features/site/fonts";
import { layoutName } from "./partNames";
import { ColourRow } from "./StudioColour";
import { SectionThumb, type ThumbLook } from "./sectionThumbs";

/** `coalesce`: changes with the same name are one step to undo (a drag). */
type Patch = (patch: Record<string, any>, meta?: { label: string; coalesce?: string }) => void;
const FIRST = 6, FEW = 4;

/** Every way this kind of part can be laid out, drawn in the shop's own colours. The one in use is always among the first. */
export function LayoutChoice({ designs, current, onPick, look, outcome, few }: {
  designs: { id: string; label: string; type: string; settings: Record<string, any> }[]; current: string; onPick: (id: string) => void; look?: ThumbLook;
  /** What the part becomes with a layout, so each picture shows its own words and photo the way the page will. */
  outcome?: (id: string) => { type: string; settings: Record<string, any> };
  /** Fewer to start with, so what is in the part shows without scrolling. */
  few?: boolean;
}) {
  const [all, setAll] = useState(false);
  if (designs.length < 2) return null;
  const at = Math.max(0, designs.findIndex(d => d.id === current));
  const n = few && designs.length > FEW ? FEW : FIRST, first = at < n ? designs.slice(0, n) : [designs[at], ...designs.slice(0, n - 1)];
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
/** Colours a part was given one by one under More choices, which picking a colour here replaces so the pick always shows. */
const OWN_BACKGROUND = ["bgColor", "bgGradientFrom", "bgGradientTo", "sectionBackground"];
const OWN_WORDS = ["headingColor", "bodyColor", "headingGradientFrom", "headingGradientTo"];
const OWN_COLOURS = [...OWN_BACKGROUND, ...OWN_WORDS];
/** The part's own fields for the same thing, on the kinds of part that have them. */
const REPLACED: Record<keyof OwnColours, string[]> = {
  background: [...OWN_BACKGROUND, "backgroundColor"], text: [...OWN_WORDS, "textColor", "slideTextColor"], button: ["accentColor"],
};
const ROWS: { key: keyof OwnColours; label: string }[] = [{ key: "background", label: "Background" }, { key: "text", label: "Words" }, { key: "button", label: "Buttons" }];
const without = (settings: any, keys: string[]) => Object.fromEntries(keys.filter(k => settings?.[k]).map(k => [k, undefined]));

/** The colours a part can take: the page's own, a soft one, then every saved set. */
export function colourTiles(schemes: any[], design: any): any[] {
  return [
    { id: "", name: "Page", background: design?.backgroundColor || DEFAULT_COLOR_SCHEMES[0].background, text: design?.textColor || DEFAULT_COLOR_SCHEMES[0].text },
    ...(schemes.some(s => s?.id === SOFT_SCHEME_ID) ? [] : [{ ...softScheme(design), name: "Soft" }]),
    ...schemes.filter(s => s?.id && s.id !== "scheme-default").map(s => ({ ...resolveScheme(s), name: TILE_NAMES[s.id] || s.name || "Saved" })),
  ];
}
const pickedColour = (settings: any) => settings?.colorSchemeId === "scheme-default" ? "" : settings?.colorSchemeId || "";
const colouredByHand = (settings: any) => !pickedColour(settings) && OWN_COLOURS.some(k => settings?.[k]);
/** The tile a part has now, or "yours" for colours of its own. */
export const colourNow = (settings: any): string => pickedColour(settings) === OWN_SCHEME_ID || colouredByHand(settings) ? "yours" : pickedColour(settings);
export const colourPatch = (settings: any, id: string) => ({ colorSchemeId: id || undefined, ...without(settings, OWN_COLOURS) });

export function ColourChoice({ id, settings, schemes, design, onPatch, onSave }: {
  id?: string; settings: any; schemes: any[]; design: any; onPatch: Patch;
  /** Keeps the part's own colours as a tile every part can use. */
  onSave?: (colours: OwnColours) => void;
}) {
  const tiles = colourTiles(schemes, design), picked = pickedColour(settings);
  const mine = picked === OWN_SCHEME_ID, byHand = colouredByHand(settings);
  // Yours starts from the colours the part has now, and remembers the last ones after another tile was tried.
  const tile: any = tiles.find(t => t.id === picked) || tiles[0];
  const now: OwnColours = {
    background: (!picked && (settings?.bgColor || settings?.sectionBackground)) || tile.background,
    text: (!picked && (settings?.headingColor || settings?.bodyColor)) || tile.text,
    button: tile.buttonBg || design?.buttonColor || design?.primaryColor || tile.accent || tile.text,
  };
  const yours: OwnColours = { ...now, ...settings?.ownColours };
  const [open, setOpen] = useState<{ id?: string; key: keyof OwnColours } | null>(null);
  const openKey = open && open.id === id ? open.key : null;
  const set = (key: keyof OwnColours, colour: string) => onPatch({ colorSchemeId: OWN_SCHEME_ID, ownColours: { ...yours, [key]: colour }, ...without(settings, REPLACED[key]) },
    { label: `Your colours: ${ROWS.find(r => r.key === key)!.label.toLowerCase()}`, coalesce: `own-colour:${id}:${key}` });
  const readable = (contrastRatio(yours.text, yours.background) ?? 21) >= 4.5;
  const lost = mine && everyWordStyle(settings).some(s => String(s?.color).startsWith("#") && (contrastRatio(s.color, yours.background) ?? 21) < 3);
  return <section className="studio-choice" data-studio-colours>
    {/* The website's own heading font, so the pictures read like the page. */}
    {design?.headingFont && <link rel="stylesheet" href={googleFontHref(String(design.headingFont))} />}
    <h3>Colours</h3>
    <div className="studio-choice-grid" data-five={tiles.length === 4 || undefined} data-four={(tiles.length + 1) % 4 === 0 || undefined} role="group" aria-label="Colours">
      {tiles.map(t => <button key={t.id} type="button" className="studio-choice-tile" aria-pressed={!byHand && picked === t.id} data-scheme-tile={t.id || "page"}
        onClick={() => onPatch(colourPatch(settings, t.id), { label: `Colours: ${t.name}` })}>
        <ColourPicture design={design} background={t.background} text={t.text} />
        <span>{t.name}</span>
      </button>)}
      <button type="button" className="studio-choice-tile" aria-pressed={mine || byHand} data-scheme-tile="yours" title="Your own colours for this part"
        onClick={() => { if (!mine) onPatch({ colorSchemeId: OWN_SCHEME_ID, ownColours: byHand ? now : yours, ...without(settings, OWN_COLOURS) }, { label: "Your own colours" }); setOpen({ id, key: "background" }); }}>
        {mine || byHand || settings?.ownColours ? <ColourPicture design={design} background={byHand ? now.background : yours.background} text={byHand ? now.text : yours.text} />
          : <span className="studio-choice-aa" data-any aria-hidden="true"><Plus size={18} /></span>}
        <span>Yours</span>
      </button>
    </div>
    {mine && <div className="studio-colour-rows" data-own-colours>
      {ROWS.map(r => <ColourRow key={r.key} label={r.label} value={yours[r.key]} open={openKey === r.key} onOpen={on => setOpen(on ? { id, key: r.key } : null)} onChange={c => set(r.key, c)} />)}
      <div className="studio-colour-foot">
        {readable && lost ? <p className="studio-colour-low" role="status">Some words have a colour of their own that is hard to read here. <button type="button" className="studio-text-button" onClick={() => onPatch(sameColour(settings), { label: "Words in this part's colour" })}>Use this part's colour</button></p>
          : readable ? <p className="studio-colour-ok"><Check size={14} aria-hidden="true" /> Easy to read</p>
          : <p className="studio-colour-low" role="status">These words are hard to read. <button type="button" className="studio-text-button" onClick={() => set("text", readableOn(yours.background, "#111111"))}>Fix the words</button></p>}
        {onSave && <button type="button" className="studio-text-button" onClick={() => onSave(yours)}>Save for other parts</button>}
      </div>
    </div>}
  </section>;
}

/** Every set of word styles in a part: its own words and the ones in its blocks. */
const everyWordStyle = (settings: any): any[] => [...Object.values(settings?.wordStyles || {}),
  ...Object.values(settings || {}).flatMap(v => Array.isArray(v) ? v.flatMap(b => b && typeof b === "object" ? everyWordStyle(b) : []) : [])];
/** The same part with its words back in the part's own colour (a button's own colour stays). */
const sameColour = (settings: any): Record<string, any> => Object.fromEntries(Object.entries(settings || {}).flatMap(([k, v]: [string, any]) => {
  if (k === "wordStyles" && v) return [[k, Object.fromEntries(Object.entries(v).map(([key, s]: [string, any]) => { const { color, ...rest } = s || {}; return [key, String(color).startsWith("#") ? rest : s]; }))]];
  if (Array.isArray(v) && v.some(b => b && typeof b === "object" && everyWordStyle(b).length)) return [[k, v.map(b => b && typeof b === "object" ? { ...b, ...sameColour(b) } : b)]];
  return [];
}));

export const ColourPicture = ({ design, background, text }: { design: any; background: string; text: string }) =>
  <span className="studio-choice-aa" aria-hidden="true" style={{ background, color: text, fontFamily: design?.headingFont ? `"${design.headingFont}", serif` : undefined }}>Aa</span>;

const PLACES = ["top", "center", "bottom"].flatMap(v => ["left", "center", "right"].map(h => ({ id: `${v}-${h}`, name: `${v === "center" ? "Middle" : v === "top" ? "Top" : "Bottom"} ${h === "center" ? "centre" : h}` })));
/** Openings with words over a photo: where the words sit and how tall it is, as the part's own settings name them. */
export function placeOf(type: string, s: Record<string, any> = {}): { place: string; height: string; set: { place: (id: string) => Record<string, any>; height: (id: string) => Record<string, any> } } | null {
  if (type === "ImageBannerSection") return { place: s.contentPosition || "center-center", height: ({ small: "short", full: "full" } as Record<string, string>)[s.height] || "tall",
    set: { place: id => ({ contentPosition: id, textAlign: id.split("-")[1] }), height: id => ({ height: id === "short" ? "small" : id === "full" ? "full" : "large" }) } };
  if ((type === "SlideshowSection" || type === "VideoHeroSection") && s.wordsLook === "photo") s = { ...s, layout: "bottom" };
  else if (type !== "PhotoOpeningSection" || s.layout === "clear") return null;
  return { place: s.wordsAt || (s.layout === "bottom" || s.layout === "card" ? "bottom-left" : s.layout === "words" ? "center-left" : "top-left"), height: s.height === "short" ? "short" : s.height === "medium" ? "tall" : "full",
    set: { place: id => ({ wordsAt: id }), height: id => ({ height: id === "short" ? "short" : id === "tall" ? "medium" : "" }) } };
}
const HEIGHTS = [{ id: "short", label: "Short" }, { id: "tall", label: "Tall" }, { id: "full", label: "Full screen" }];
export function PlaceChoice({ type, settings, onPatch }: { type: string; settings: any; onPatch: (patch: Record<string, any>, meta?: { label: string }) => void }) {
  const now = placeOf(type, settings);
  if (!now) return null;
  const pair = type === "PhotoOpeningSection" && settings?.layout === "pair", on = settings?.pairWords === "on";
  return <>
    {pair && <section className="studio-choice" data-studio-pair>
      <h3>Where the words sit</h3>
      <div className="studio-segments" role="group" aria-label="Where the words sit">
        {[{ id: "", label: "Under the photos" }, { id: "on", label: "On the photos" }].map(w => <button key={w.id} type="button" aria-pressed={on === !!w.id} onClick={() => { if (on !== !!w.id) onPatch({ pairWords: w.id || undefined }, { label: `Words: ${w.label.toLowerCase()}` }); }}>{w.label}</button>)}
      </div>
    </section>}
    {settings?.layout !== "drawing" && !pair && <section className="studio-choice" data-studio-place>
      <h3>Where the words sit</h3>
      <div className="studio-place-grid" role="group" aria-label="Where the words sit">
        {PLACES.map(p => <button key={p.id} type="button" aria-label={p.name} title={p.name} aria-pressed={now.place === p.id} data-place={p.id}
          onClick={() => { if (now.place !== p.id) onPatch(now.set.place(p.id), { label: `Words: ${p.name.toLowerCase()}` }); }} />)}
      </div>
    </section>}
    {settings?.layout !== "words" && <section className="studio-choice" data-studio-height>
      <h3>Height</h3>
      <div className="studio-segments" role="group" aria-label="Height">
        {HEIGHTS.map(h => <button key={h.id} type="button" aria-pressed={now.height === h.id} onClick={() => { if (now.height !== h.id) onPatch(now.set.height(h.id), { label: `Height: ${h.label}` }); }}>{h.label}</button>)}
      </div>
    </section>}
  </>;
}

/** Parts that lay pictures side by side: how many, and the shape of each. */
const GRIDS: Record<string, (s: Record<string, any>) => { cols: string; across: number; from: number; shape?: string; is?: string } | null> = {
  CollectionListSection: s => s.design === "names" ? null
    : { cols: "columns", across: s.columns ?? (s.design === "wide" ? 2 : 3), from: s.design === "wide" ? 1 : 2, ...(/^(wide|cards)$/.test(s.design || "") && { shape: "photoShape", is: s.photoShape || (s.design === "cards" ? "1:1" : s.columns === 1 ? "16:9" : "4:5") }) },
  ProductShowcaseGridSection: s => ["names", "band", "rows", "line", "halves"].includes(s.gridStyle) ? null : s.gridStyle === "wall" ? { cols: "columnsDesktop", across: Math.max(2, s.columnsDesktop ?? 4), from: 2 } : { cols: "columnsDesktop", across: s.columnsDesktop ?? 3, from: 2, shape: "imageAspectRatio", is: s.imageAspectRatio || "4:5" },
};
const SHAPES = [{ id: "1:1", label: "Square", w: 16, h: 16 }, { id: "4:5", label: "Tall", w: 14, h: 16 }, { id: "3:4", label: "Taller", w: 13, h: 17.5 }, { id: "3:2", label: "Wide", w: 21, h: 14 }];
export function GridChoice({ type, settings, onPatch }: { type: string; settings: any; onPatch: Patch }) {
  const now = GRIDS[type]?.(settings || {});
  if (!now) return null;
  return <>
    <section className="studio-choice" data-studio-across>
      <h3>Side by side</h3>
      <div className="studio-segments" role="group" aria-label="Side by side">
        {[0, 1, 2, 3].map(i => i + now.from).map(n => <button key={n} type="button" aria-pressed={now.across === n} onClick={() => { if (now.across !== n) onPatch({ [now.cols]: n }, { label: `Side by side: ${n}` }); }}>{n}</button>)}
      </div>
    </section>
    {now.shape && <section className="studio-choice" data-studio-shape>
      <h3>Photo shape</h3>
      <div className="studio-segments" role="group" aria-label="Photo shape">
        {SHAPES.map(x => <button key={x.id} type="button" data-shape={x.id} aria-pressed={now.is === x.id} onClick={() => { if (now.is !== x.id) onPatch({ [now.shape!]: x.id }, { label: `Photo shape: ${x.label.toLowerCase()}` }); }}><i aria-hidden="true" style={{ width: x.w, height: x.h }} />{x.label}</button>)}
      </div>
    </section>}
  </>;
}

const SPACE_KEYS = ["paddingTop", "paddingBottom", "mobilePaddingTop", "mobilePaddingBottom"] as const;
export const SPACES = [
  { id: "cosy", label: "Cosy", desktop: 24, phone: 20 },
  { id: "normal", label: "Normal", desktop: null, phone: null },
  { id: "airy", label: "Airy", desktop: 120, phone: 72 },
] as const;

export const spaceNow = (settings: any): string => SPACES.find(s => s.desktop !== null && settings?.paddingTop === s.desktop && settings?.paddingBottom === s.desktop)?.id || "normal";
/** The room each part had before Cosy or Airy was tried, which is what Normal goes back to. */
const cameWith = new Map<string, Record<string, any>>();
export function spacePatch(id: string, settings: any, to: string): Record<string, any> {
  if (spaceNow(settings) === "normal") cameWith.set(id, Object.fromEntries(SPACE_KEYS.map(k => [k, settings?.[k]])));
  const s = SPACES.find(x => x.id === to)!;
  return s.desktop === null ? { ...Object.fromEntries(SPACE_KEYS.map(k => [k, undefined])), ...cameWith.get(id) }
    : { paddingTop: s.desktop, paddingBottom: s.desktop, mobilePaddingTop: s.phone, mobilePaddingBottom: s.phone };
}

/** "Space around it": Normal is however the part came, including room set by hand. */
export function SpaceChoice({ id, settings, onPatch }: { id: string; settings: any; onPatch: (patch: Record<string, any>, meta?: { label: string }) => void }) {
  const now = spaceNow(settings);
  return <section className="studio-choice" data-studio-space>
    <h3>Space around it</h3>
    <div className="studio-segments" role="group" aria-label="Space around it">
      {SPACES.map(s => <button key={s.id} type="button" aria-pressed={now === s.id} onClick={() => {
        if (now !== s.id) onPatch(spacePatch(id, settings, s.id), { label: `Space: ${s.label}` });
      }}>{s.label}</button>)}
    </div>
  </section>;
}
