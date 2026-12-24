// Look (designer step 3, 23 December 2026): the whole website's colours, letters and buttons as pictures of the page being
// designed. Each click is one
// undoable change to the draft, so the page beside the panel shows it at once; nothing reaches shoppers until Publish.
// The looks are in looks.ts. It replaced Site styles (round three, phase 5), whose palettes and pairings are under
// "Colours one by one" and "Fonts one by one".
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ChevronRight } from "lucide-react";
import { googleFontHref } from "../../features/site/fonts";
import { logoColours } from "./logoColours";
import { applyButton, BUTTON_CORNERS, BUTTON_STYLES, logoLooks, looksFor, type Look } from "./looks";
import type { Snap } from "./pageCamera";
import { PagePicture } from "./PagePicture";
import { StudioOwnFonts } from "./StudioOwnFonts";
import { applyPairing, applyPalette, currentPairing, currentPalette, hasOwnSchemes, SITE_FONTS, SITE_PALETTES } from "./siteStyles";
import type { StarterStyle } from "./starterStyles";
import { applyPhotoShape, inWords, matchTheRest, partsOnTheirOwn } from "./siteStyle";
import { partName, partSays } from "./partNames";
import { applySpace, currentSpace, SPACES } from "./pageSpace";
import { writeDesignValue } from "../../features/site/designModel";
import { SITE_CORNERS } from "../../features/site/designTokens";
import { aspectRatioValue } from "../../features/site/imageAspect";
import { PHOTO_RATIO_OPTIONS } from "../../features/site/photoShapes";

type Change = (fn: (d: any) => any, meta: { label: string }) => void;
type View = "looks" | "logo" | "colours" | "fonts" | "buttons" | "shapes" | "space" | "own";
const TITLES: Record<View, string> = { looks: "Look", logo: "Colours from your logo", colours: "Colours one by one", fonts: "Fonts one by one", buttons: "Buttons", shapes: "Corners and photos", space: "Space", own: "Parts with their own look" };
const SHAPES = [["Square", "1:1"], ["Book", "4:5"], ["Portrait", "3:4"], ["Tall", "2:3"], ["Landscape", "4:3"], ["Wide", "3:2"]] as const;
type Picture = (design: any, wanted: () => boolean) => Promise<Snap | null>;

/** Whole looks, each on the owner's own page. A picture is taken once per look; until it arrives the card shows the look's own colours and letters. */
function LookCards({ looks, current, label, design, change, picture }: { looks: Look[]; current: string; label: string; design: any; change: Change; picture?: Picture }) {
  const [pictures, setPictures] = useState<Record<string, Snap>>({});
  const now = useRef(design); now.current = design;
  const keyed = looks.map(l => ({ ...l, key: JSON.stringify([l.id, l.colors, l.font, l.button]) })), keys = keyed.map(l => l.key).join("|");
  useEffect(() => {
    if (!picture) return;
    let open = true;
    for (const l of keyed) if (!pictures[l.key]) void picture(l.apply ? l.apply(now.current) : now.current, () => open).then(snap => { if (open && snap) setPictures(was => ({ ...was, [l.key]: snap })); });
    return () => { open = false; };
  }, [keys, picture]); // eslint-disable-line react-hooks/exhaustive-deps
  return <div className="studio-look-cards" role="radiogroup" aria-label={label}>
    {keyed.map(l => <button key={l.id} type="button" role="radio" aria-checked={l.id === current} className="studio-look-card" data-look={l.id} disabled={!l.apply}
      onClick={() => l.apply && change(l.apply, { label: `Use the ${l.name} look` })}>
      <span className="studio-look-shot" style={{ background: l.colors.paper, color: l.colors.ink }}>
        {pictures[l.key] ? <PagePicture snap={pictures[l.key]} /> : <b aria-hidden style={{ fontFamily: l.font ? `"${l.font}", serif` : undefined, fontWeight: l.weight || undefined }}>{l.name}</b>}
      </span>
      <span className="studio-look-name"><strong>{l.name}</strong>{l.id === current && <small>In use</small>}
        <span aria-hidden>{[l.colors.paper, l.colors.second, l.colors.ink, l.colors.accent].map((c, i) => <i key={i} style={{ background: c }} />)}</span></span>
    </button>)}
  </div>;
}

const Segments = <T extends string | number>({ label, choices, value, onPick }: { label: string; choices: readonly (readonly [string, T])[]; value: T; onPick: (v: T, name: string) => void }) =>
  <div className="studio-look-choice"><h3>{label}</h3><div className="studio-segments" role="group" aria-label={label}>
    {choices.map(([name, v]) => <button key={name} type="button" aria-pressed={value === v} onClick={() => onPick(v, name)}>{name}</button>)}
  </div></div>;

export function StudioLook({ design, change, onClose, onOwnSchemes, onEverySetting, field, picture, starterStyles = [], surfaceIds, pageName, onPart }: {
  design: any;
  change: Change;
  /** A phone opens this from Basics and goes back there; a computer closes the panel itself. */
  onClose?: () => void;
  /** Opens Every setting › Colour schemes, where the owner's own schemes live. */
  onOwnSchemes: () => void;
  onEverySetting: () => void;
  /** One of the shop-wide settings, by its key. */
  field: (key: string, label: string) => ReactNode;
  /** The page being designed, drawn with another design. */
  picture?: Picture;
  /** The colour versions of the starter the website is built on (none for an older look: the ready looks show). */
  starterStyles?: StarterStyle[];
  /** Every page of the shop, so a look reaches them all as Online store's does. */
  surfaceIds?: string[];
  /** A page's name in the owner's words, by its place in the design. */
  pageName?: (surface: string) => string;
  /** Opens a part on its page. */
  onPart?: (id: string) => void;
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
  const logoUrl = typeof design?.logoUrl === "string" ? design.logoUrl : "";
  const [logo, setLogo] = useState<{ of: string; colours: string[] | null } | null>(null);
  useEffect(() => {
    if (view !== "logo" || !logoUrl) return;
    let open = true;
    void logoColours(logoUrl).then(colours => { if (open) setLogo({ of: logoUrl, colours }); });
    return () => { open = false; };
  }, [view, logoUrl]);
  const read = logo?.of === logoUrl ? logo : null;
  const fromLogo = useMemo(() => logoLooks(design, read?.colours || []), [design, read]);
  const fonts = [...new Set((view === "fonts" ? SITE_FONTS.map(f => f.heading) : looks.map(l => l.font)).filter(Boolean))];
  const title = TITLES[view], radius = Number(design?.buttonRadius ?? 999);
  const own = useMemo(() => partsOnTheirOwn(design), [design]);
  const space = currentSpace(design);
  const corner = design?.siteCorners || "", shape = design?.imageAspectRatio || "";
  const back = view !== "looks" ? () => setView("looks") : onClose;

  return <div ref={root} className="studio-look" role="region" aria-label={title} data-studio-look={view}
    onKeyDown={e => { if (e.key === "Escape" && back) { e.stopPropagation(); back(); } }}>
    {fonts.map(f => <link key={f} rel="stylesheet" href={googleFontHref(f)} />)}
    <header>
      {back && <button type="button" className="studio-look-back" onClick={back}><ArrowLeft size={14} aria-hidden /> {view === "looks" ? "Basics" : "Look"}</button>}
      <h2>{title}</h2>
      <p>{view === "looks" ? "Colours, letters and buttons together, on every page." : view === "own" ? "You changed these by hand, so they don't follow the website's look." : "Changes every page at once."}</p>
    </header>

    {view === "looks" && <>
      <LookCards looks={looks} current={current} label="Looks" design={design} change={change} picture={picture} />
      <nav className="studio-look-rows" aria-label="More of the look">
        <button type="button" data-look-row="logo" onClick={() => setView("logo")}>Colours from your logo <ChevronRight size={16} aria-hidden /></button>
        <button type="button" data-look-row="colours" onClick={() => setView("colours")}>Colours one by one <ChevronRight size={16} aria-hidden /></button>
        <button type="button" data-look-row="fonts" onClick={() => setView("fonts")}>Fonts one by one <ChevronRight size={16} aria-hidden /></button>
        <button type="button" data-look-row="buttons" onClick={() => setView("buttons")}>Buttons <ChevronRight size={16} aria-hidden /></button>
        <button type="button" data-look-row="shapes" onClick={() => setView("shapes")}>Corners and photos <ChevronRight size={16} aria-hidden /></button>
        <button type="button" data-look-row="space" onClick={() => setView("space")}>Space <ChevronRight size={16} aria-hidden /></button>
        {own.length > 0 && <button type="button" data-look-row="own" onClick={() => setView("own")}>{own.length === 1 ? "1 part has its own look" : `${own.length} parts have their own look`} <ChevronRight size={16} aria-hidden /></button>}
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
      <div className="studio-look-fields">{([["backgroundColor", "Page"], ["textColor", "Words"], ["primaryColor", "Accent"], ["surfaceColor", "Panels and cards"], ["buttonColor", "Buttons"], ["buttonTextColor", "Words on buttons"], ["footerBg", "Footer"], ["footerTextColor", "Words in the footer"]] as const)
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
      <StudioOwnFonts design={design} change={change} />
    </>}

    {view === "logo" && <>
      {logoUrl && fromLogo.looks.length > 0 && <div className="studio-look-logo"><img src={logoUrl} alt="Your logo" /></div>}
      {logoUrl && !read && <p className="studio-look-note" role="status">Reading your logo…</p>}
      {read && (fromLogo.looks.length > 0
        ? <LookCards looks={fromLogo.looks} current={fromLogo.current} label="Colours from your logo" design={design} change={change} picture={picture} />
        : <p className="studio-look-note" role="status">{read.colours ? "Your logo is black, white or grey, so there is no colour to take from it." : "The colours in this picture can't be read. Upload the logo again and they can."}{" "}
          <button type="button" className="studio-text-button" onClick={() => setView("colours")}>Pick colours yourself</button></p>)}
      <div className="studio-look-fields">{!logoUrl && <p className="studio-look-note">Add your logo and its colours show here, on your own page.</p>}{field("logoUrl", logoUrl ? "Change your logo" : "Your logo")}</div>
    </>}

    {view === "buttons" && <>
      <div className="studio-look-buttons" aria-hidden style={{ background: design?.backgroundColor, color: design?.textColor }}>
        <b style={{ borderRadius: Math.min(999, radius), textTransform: design?.buttonUppercase ? "uppercase" : undefined, fontFamily: `"${design?.font || design?.bodyFont || "Inter"}", sans-serif`, ...buttonFace(design) }}>Add to bag</b>
      </div>
      <Segments label="Style" choices={BUTTON_STYLES} value={(design?.buttonStyle || "solid") as string} onPick={(style, name) => change(d => applyButton(d, { style: style as any }), { label: `${name} buttons` })} />
      <Segments label="Corners" choices={BUTTON_CORNERS} value={radius >= 24 ? 999 : radius} onPick={(r, name) => change(d => applyButton(d, { radius: r }), { label: `${name} buttons` })} />
      {radius < 24 && !BUTTON_CORNERS.some(([, r]) => r === radius) && <p className="studio-look-note">Yours are in between. The exact size is under Every setting.</p>}
      <Segments label="Letters" choices={[["As typed", "no"], ["CAPITALS", "yes"]] as const} value={design?.buttonUppercase ? "yes" : "no"} onPick={v => change(d => applyButton(d, { capitals: v === "yes" }), { label: v === "yes" ? "Buttons in capitals" : "Buttons as typed" })} />
      <p className="studio-look-note">Their colours are under <button type="button" className="studio-text-button" onClick={() => setView("colours")}>Colours one by one</button></p>
    </>}

    {view === "shapes" && <>
      <Segments label="Corners of photos, cards and boxes" choices={[["Original", ""], ...Object.entries(SITE_CORNERS).map(([id, c]) => [c.label, id] as const)]} value={corner} onPick={(id, name) => change(d => writeDesignValue(d, "siteCorners", id || undefined), { label: `Corners: ${name.toLowerCase()}` })} />
      <div className="studio-look-choice"><h3>Product photos</h3>
        <div className="studio-look-shapes" role="group" aria-label="Product photos">
          {SHAPES.map(([name, ratio]) => <button key={ratio} type="button" aria-pressed={shape === ratio} data-photo-shape={ratio} onClick={() => change(d => applyPhotoShape(d, ratio), { label: `Product photos: ${name.toLowerCase()}` })}>
            <span aria-hidden><i style={{ aspectRatio: aspectRatioValue(ratio, "1 / 1"), borderRadius: Math.min(8, SITE_CORNERS[corner]?.px ?? 3) }} /></span>{name}
          </button>)}
        </div>
        <label className="studio-look-other"><span>Other shape</span>
          <select value={SHAPES.some(([, r]) => r === shape) ? "" : shape} onChange={e => { const ratio = e.target.value; if (ratio) change(d => applyPhotoShape(d, ratio), { label: `Product photos: ${ratio}` }); }}>
            <option value="">Pick one…</option>
            {PHOTO_RATIO_OPTIONS.filter(o => !SHAPES.some(([, r]) => r === o.value)).map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select></label>
      </div>
      <div className="studio-look-fields">{([["photoOutline", "Cut the photos to"], ["cardShadowDepth", "Shadow under cards"]] as const).map(([k, label]) => <div key={k}>{field(k, label)}</div>)}</div>
    </>}

    {view === "space" && <>
      <div className="studio-look-spaces" role="radiogroup" aria-label="Space">
        {[{ id: "", name: "Off", says: "Each part keeps its own.", values: null }, ...SPACES].map(s => <button key={s.id} type="button" role="radio" aria-checked={space === s.id} data-page-space={s.id || "off"}
          onClick={() => change(d => applySpace(d, s.id), { label: s.id ? `Space: ${s.name.toLowerCase()}` : "Space: each part its own" })}>
          <SpacePicture values={s.values} design={design} /><strong>{s.name}</strong><small>{s.says}</small>
        </button>)}
      </div>
      {space && <div className="studio-look-fields" data-space-fields>{([["pageGridSide", "At the sides of the page"], ["pageGridGap", "Between products side by side"], ["pageGridRow", "Between rows of products"], ["pageGridSpace", "Between the parts of a page"]] as const)
        .map(([k, label]) => <div key={k}>{field(k, label)}</div>)}</div>}
      <p className="studio-look-note">{space === "own" ? "These four are your own. Phones get smaller spaces worked out from them." : space ? "Phones get smaller spaces worked out from these. A part with its own space keeps it." : "The other three line up every page on the same edges."}</p>
    </>}

    {view === "own" && <>
      {own.length > 0 ? <ul className="studio-look-own">{own.map(p => <li key={`${p.surface}:${p.id}`} data-own-part={p.id}>
        <button type="button" className="studio-look-own-name" onClick={() => onPart?.(p.id)}><strong>{partSays(p.settings) || partName(p.type)}</strong><small>{pageName?.(p.surface) || p.surface} · own {inWords(p.own)}</small></button>
        <button type="button" className="studio-text-button" aria-label={`Match the rest: ${partSays(p.settings) || partName(p.type)}`} onClick={() => change(d => matchTheRest(d, [p.id]), { label: "Match the rest" })}>Match the rest</button>
      </li>)}</ul> : <p className="studio-look-note" role="status">Every part follows the website's look now.</p>}
      {own.length > 1 && <button type="button" className="studio-own-font-add" data-match-all onClick={() => change(d => matchTheRest(d, own.map(p => p.id)), { label: `Match the rest: ${own.length} parts` })}>Match all {own.length}</button>}
      <p className="studio-look-note">Words, photos and layouts stay as they are.</p>
    </>}
  </div>;
}

/** A page in small: a header line, two rows of products and the start of the next part, with the choice's own spaces. */
function SpacePicture({ values, design }: { values: { side: number; gap: number; row: number; space: number } | null; design: any }) {
  const v = values || { side: 44, gap: 14, row: 30, space: 70 }, k = 120 / 900;
  const side = v.side * k, gap = Math.max(1, v.gap * k), wide = (120 - side * 2 - gap * 2) / 3, tall = wide * 0.86, top = 12;
  const second = top + tall + Math.max(3, v.row * k), next = second + tall + v.space * k * 0.7;
  return <svg viewBox="0 0 120 80" aria-hidden style={{ background: design?.backgroundColor || undefined, color: design?.textColor || undefined }} data-own={values ? undefined : ""}>
    <rect x={side} y="5" width="16" height="2.4" fill="currentColor" /><rect x={120 - side - 9} y="5" width="9" height="2.4" fill="currentColor" fillOpacity=".5" />
    {[top, second].flatMap(y => [0, 1, 2].map(i => <rect key={`${y}-${i}`} x={side + i * (wide + gap)} y={y} width={wide} height={tall} fill="currentColor" fillOpacity=".2" />))}
    <rect x={side} y={next} width="46" height="4" fill="currentColor" fillOpacity=".7" />
  </svg>;
}

function buttonFace(d: any) {
  const c = d?.buttonColor || d?.primaryColor || d?.textColor;
  return (d?.buttonStyle || "solid") === "solid" ? { background: c, color: d?.buttonTextColor || d?.backgroundColor, borderColor: c }
    : { background: d?.buttonStyle === "soft" ? `color-mix(in srgb, ${c} 14%, transparent)` : "transparent", color: c, borderColor: d?.buttonStyle === "soft" ? "transparent" : c };
}
