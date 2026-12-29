// Add section pictures (Studio 2.6; drawn in the shop's own look since the starters and Studio rethink, step 6): one
// arrangement per kind of section, placed as the design places it, in the shop's colours, heading font and sample
// photos, drawn in code so every design has one and nothing needs regenerating. Pointing at a card tries the real
// section on the page.
const KIND: Record<string, string> = {
  HeroSection: "opening", ImageBannerSection: "opening", VideoHeroSection: "opening", SlideshowSection: "opening",
  ProductGridHeaderSection: "books", ProductShowcaseGridSection: "books", FeaturedCollectionSection: "books", CollectionListSection: "books",
  ProductCoverCarouselSection: "carousel",
  FeaturedProductSection: "spotlight", BookSpotlightSection: "spotlight", ImageWithTextSection: "beside", SplitOpeningSection: "split", PhotoOpeningSection: "opening", BigIntroSection: "intro", FeatureDuoSection: "spotlight", StoryOrbitSection: "spotlight",
  FeatureGridSection: "columns", MulticolumnSection: "columns", StatsCounterSection: "columns", PricingTableSection: "columns", LogoListSection: "logos", FollowUsSection: "logos", BlogPostsSection: "columns",
  AppBlockSection: "code", TestimonialsSection: "quotes", PraiseQuotesSection: "quotes", TeamSection: "columns", StockistsSection: "list", TableSection: "list",
  TextContentSection: "text", RichTextSection: "text", PageContentSection: "text", CustomHTMLSection: "code",
  NewsletterSection: "form", ContactFormSection: "form", FormSection: "form", NewsletterPopupSection: "popup",
  FAQSection: "list", CollapsibleSection: "list", StaffNotesTableSection: "list",
  MarqueeSection: "strip", PromoStripSection: "strip", CountdownSection: "countdown", LaunchSection: "split", EphemeraRowSection: "strip",
  GallerySection: "gallery", ImageCollageSection: "collage", ShoppablePhotoSection: "hero", BuildBoxSection: "columns", LookbookSection: "gallery",
  VideoSection: "video", MapSection: "map", BookTimeSection: "columns", ServiceMenuSection: "list", BookingTeamSection: "columns", BookCallSection: "hero", BookingHoursSection: "map", ClientReviewsSection: "columns",
  StickyAddToBagSection: "bar",
  CompositionSection: "layout", RowSection: "layout",
};

export const thumbKind = (type: string) => KIND[type] || "text";

/** The shop's own look for the pictures: page colours, accent, heading font and sample photos (starters and Studio rethink, step 6). */
import type { ReactNode } from "react";
import { OWN_SCHEME_ID, ownScheme } from "../../features/site/colorSchemes";

export type ThumbLook = { bg?: string; fg?: string; accent?: string; font?: string; photos?: string[] };
/** How a design changes its picture: where the words sit, which side the photo is on, a dark or bright band. */
export type ThumbDesign = { align: "left" | "center" | "right"; photoRight: boolean; photoTop: boolean; band: "page" | "dark" | "bright"; across: number; tag?: "new" | "sale" | "add" };

export function thumbDesign(settings: Record<string, any> = {}): ThumbDesign {
  const align = String(settings.align || settings.textAlign || settings.contentPosition || "");
  const side = [settings.layout, settings.imagePosition, settings.contentPosition].map(v => String(v || "")).join(" ");
  return {
    align: /left|start/.test(align) ? "left" : /right|end/.test(align) ? "right" : "center",
    photoRight: /right|reverse|text-left/.test(side),
    photoTop: /image-top/.test(side),
    across: Math.min(4, Math.max(2, Number(settings.columnsDesktop || settings.columns) || 3)),
    tag: settings.productSource === "newest" ? "new" : settings.productSource === "onSale" ? "sale" : settings.showQuickAdd ? "add" : undefined,
    band: settings.colorSchemeId === "scheme-inverse" ? "dark" : settings.colorSchemeId === "scheme-accent" ? "bright" : "page",
  };
}

type Draw = { s: Record<string, any>; type: string; d: ThumbDesign; photo: () => string | undefined; accent: string; font?: string; /** There is a photo to put light words on. */ lit?: boolean; page?: string };
const box = (x: number, y: number, w: number, h: number, fill = false, key?: string, o?: Draw) => {
  const k = key ?? `${x}-${y}-${w}-${h}`;
  const url = fill ? o?.photo() : undefined;
  if (url) return <g key={k}><image href={url} x={x} y={y} width={w} height={h} preserveAspectRatio="xMidYMid slice" /><rect x={x} y={y} width={w} height={h} fill="none" stroke="currentColor" strokeOpacity="0.25" strokeWidth="1" /></g>;
  return <rect key={k} x={x} y={y} width={w} height={h} fill={fill ? "currentColor" : "none"} fillOpacity={fill ? 0.18 : undefined} stroke="currentColor" strokeWidth="1.5" />;
};
const line = (x: number, y: number, w: number, strong = false, key?: string) =>
  <rect key={key ?? `l${x}-${y}-${w}`} x={x} y={y} width={w} height={strong ? 4 : 2.5} fill="currentColor" fillOpacity={strong ? 0.75 : 0.4} />;
const button = (x: number, y: number, w: number, o: Draw, key = `btn${x}-${y}`) => <rect key={key} x={x} y={y} width={w} height={8} rx="1.5" fill={o.accent} />;
/** Lines placed by the design's alignment inside [left, left + width]. */
const placed = (left: number, width: number, w: number, d: ThumbDesign) => d.align === "left" ? left : d.align === "right" ? left + width - w : left + (width - w) / 2;
const headline = (left: number, width: number, y: number, o: Draw, size = 13, fill = "currentColor") => {
  const anchor = o.d.align === "left" ? "start" : o.d.align === "right" ? "end" : "middle";
  const x = o.d.align === "left" ? left : o.d.align === "right" ? left + width : left + width / 2;
  return <text key={`h${y}`} x={x} y={y} fontSize={size} textAnchor={anchor} fill={fill} style={{ fontFamily: o.font ? `"${o.font}", serif` : undefined, fontWeight: 600 }}>Headline</text>;
};

/** The first line of the part's own headline, wrapped like the page does it. */
const ownTitle = (s: Record<string, any>) => [s.title ?? s.headline, s.accentWord].filter(v => typeof v === "string" && v.trim()).join(" ").split("\n").join(" ").trim();
/** Words in a box of the picture: the headline (at most `lines` lines), then a line of text and the button. */
function words(o: Draw, [x, y, w, h]: number[], { size, lines = 2, at = "bottom", align = "left", ink, bg, more = true }: { size: number; lines?: number; at?: string; align?: string; ink?: string; bg?: string; more?: boolean }) {
  const flex = { left: "flex-start", center: "center", right: "flex-end", top: "flex-start", bottom: "flex-end" } as Record<string, string>;
  const upper = o.s.textTransform === "uppercase" || (o.type === "PhotoOpeningSection" && !/card|clear|words|pair/.test(o.s.layout || "") && o.s.textTransform !== "none");
  return <foreignObject key="words" x={x} y={y} width={w} height={h}>
    <div style={{ height: "100%", display: "flex", flexDirection: "column", justifyContent: flex[at], alignItems: flex[align], textAlign: align as any, color: ink }}>
      <div style={{ background: bg, padding: bg ? "5px 6px" : 0, maxWidth: "100%", display: "flex", flexDirection: "column", alignItems: flex[align], gap: 3 }}>
        <span style={{ display: "-webkit-box", WebkitLineClamp: lines, WebkitBoxOrient: "vertical", overflow: "hidden", fontFamily: o.font ? `"${o.font}", serif` : undefined, fontWeight: 600, fontSize: size, lineHeight: 1.05, textTransform: upper ? "uppercase" : undefined }}>{ownTitle(o.s) || "Headline"}</span>
        {more && <i style={{ width: 20, height: 5, borderRadius: 1, background: ink || "currentColor", opacity: 0.85 }} />}
      </div>
    </div>
  </foreignObject>;
}
function readableOn(hex?: string) {
  const m = String(hex || "").trim().match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (!m) return "#fff";
  const h = m[1].length === 3 ? m[1].split("").map(c => c + c).join("") : m[1];
  const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? "#1f1e1b" : "#fff";
}
/** The openings, each drawn the way the page lays it out, so no two layouts share a picture. */
function opening(o: Draw) {
  const { s, d } = o, full = (h = 72, key = "bg") => box(0, 0, 120, h, true, key, o);
  const shade = (h = 72) => <rect key="shade" x="0" y="0" width="120" height={h} fill="#000" fillOpacity="0.38" />;
  const below = (y: number) => [18, 30].map(dy => line(8, y + dy - 12, 104, false, `below${dy}`));
  const ink = o.lit ? "#fff" : undefined;
  if (o.type === "PhotoOpeningSection" || s.wordsLook === "photo") {
    const [v, h] = String(s.wordsAt || "").split("-");
    if (s.layout === "words") return [words(o, [7, 6, 106, 60], { size: 22, lines: 2, at: v || "center", align: h || "left", more: false })];
    if (s.layout === "drawing") return [<circle key="mark" cx="60" cy="29" r="15" fill="none" stroke="currentColor" strokeWidth="1.6" />, <path key="mark2" d="M52 33 Q60 18 68 33" fill="none" stroke="currentColor" strokeWidth="1.6" />, words(o, [20, 50, 80, 14], { size: 8, lines: 1, at: "top", align: "center", more: false })];
    if (s.layout === "under") return [box(4, 4, 112, 44, true, "p1", o), words(o, [5, 52, 70, 16], { size: 9, lines: 1, at: "top", more: false }), <rect key="link" x="96" y="55" width="20" height="2" fill="currentColor" fillOpacity="0.5" />];
    if (s.layout === "pair" && s.pairWords === "on") return [box(0, 0, 59, 72, true, "p1", o), box(61, 0, 59, 72, true, "p2", o), shade(), words(o, [6, 6, 108, 60], { size: 14, at: "bottom", ink: "#fff" })];
    if (s.layout === "pair") return [box(4, 4, 55, 46, true, "p1", o), box(61, 4, 55, 46, true, "p2", o), words(o, [5, 53, 110, 16], { size: 9, lines: 1, at: "top", more: false })];
    const tall = s.height === "short" ? 42 : s.height === "medium" ? 58 : 72, rest = tall < 72 ? below(tall) : [];
    if (s.layout === "clear") return [full(tall), Number(s.shadeOpacity) > 0 ? <rect key="wash" x="52" y="0" width="68" height={tall} fill={s.bgColor || o.page} fillOpacity={s.shadeOpacity} /> : null, words(o, [62, 6, 54, tall - 12], { size: 11, lines: 3, at: "center" }), ...rest];
    if (s.layout === "card") { const cardBg = s.cardColor || o.accent; return [full(tall), words(o, [5, 5, 110, tall - 10], { size: 10, at: v || "bottom", align: h || "left", bg: cardBg, ink: readableOn(cardBg) }), ...rest]; }
    const mark = s.wordsLook !== "photo" ? null : o.type === "SlideshowSection"
      ? <g key="dots">{[0, 1, 2].map(i => <circle key={i} cx={100 + i * 6} cy={tall - 7} r="1.8" fill={ink || "currentColor"} fillOpacity={i ? 0.5 : 1} />)}</g>
      : <g key="play"><circle cx="60" cy={tall / 3} r="9" fill="#000" fillOpacity="0.55" /><path d={`M57 ${tall / 3 - 5} L65 ${tall / 3} L57 ${tall / 3 + 5} Z`} fill="#fff" /></g>;
    return [full(tall), o.lit ? shade(tall) : null, mark, words(o, [7, 6, 106, tall - 12], { size: tall < 50 ? 11 : 14, at: v || (s.layout === "bottom" || mark ? "bottom" : "center"), align: h || "left", ink }), ...rest];
  }
  if (o.type === "ImageBannerSection") {
    const [v, h] = String(s.contentPosition || "center-center").split("-"), tall = ({ small: 36, medium: 48, large: 60 } as Record<string, number>)[s.height] || 72;
    return [full(tall), o.lit ? shade(tall) : null, words(o, [7, 5, 106, tall - 10], { size: tall < 40 ? 10 : 12, at: v, align: h || "center", ink }), ...(tall < 72 ? below(tall) : [])];
  }
  const tall = s.height === "small" ? 42 : 72;
  const mark = o.type === "SlideshowSection" ? [0, 1, 2].map(i => <circle key={`dot${i}`} cx={54 + i * 6} cy="66" r="1.7" fill={ink || "currentColor"} fillOpacity={i ? 0.5 : 1} />)
    : o.type === "VideoHeroSection" ? [<circle key="vc" cx="60" cy="24" r="9" fill="#000" fillOpacity="0.55" />, <path key="v" d="M57 19 L65 24 L57 29 Z" fill="#fff" />] : [];
  return [full(tall), o.lit ? shade(tall) : null, ...mark, words(o, [9, 8, 102, tall - 18], { size: 12, at: o.type === "VideoHeroSection" ? "bottom" : "center", align: d.align, ink, more: o.type !== "VideoHeroSection" }), ...(tall < 72 ? below(tall) : [])];
}

/** Two halves: the photo, and the lines beside it. */
function halves(o: Draw, b: (x: number, y: number, w: number, h: number, fill?: boolean, key?: string) => ReactNode) {
  const right = o.s.leadSide === "right", x = right ? 6 : 66;
  return [b(right ? 60 : 0, 0, 60, 72, true, "photo"), words(o, [x, 8, 48, 14], { size: 10, lines: 1, at: "top", more: false }),
    ...[0, 1, 2, 3].flatMap(i => [<rect key={`r${i}`} x={x} y={28 + i * 10} width="48" height="0.8" fill="currentColor" />, line(x, 32 + i * 10, 10, true, `l${i}`), line(x + 15, 32 + i * 10, [22, 18, 24, 20][i], false, `n${i}`)])];
}

function shapes(kind: string, o: Draw) {
  const { d } = o;
  const b = (x: number, y: number, w: number, h: number, fill = false, key?: string) => box(x, y, w, h, fill, key, o);
  switch (kind) {
    case "hero": {
      if (o.type === "ShoppablePhotoSection") {
        const dots = (x: number, y: number, w: number, h: number) => [[0.42, 0.4], [0.6, 0.68]].map(([dx, dy], i) => <circle key={`dot${i}`} cx={x + w * dx} cy={y + h * dy} r="3" fill={o.accent} stroke="#fff" strokeWidth="1.4" />);
        const beside = (x: number, at: string) => words(o, [x, 8, 40, 56], { size: 9, lines: 3, at, more: false });
        if (o.s.layout === "scene") return [b(0, 0, 120, 58, true, "photo"), ...dots(0, 0, 120, 58), <circle key="dot2" cx="92" cy="22" r="3" fill={o.accent} stroke="#fff" strokeWidth="1.4" />, ...[0, 1, 2].map(i => line(4 + i * 40, 64, 26, true, `n${i}`))];
        if (o.s.layout === "products") return [b(0, 0, 60, 72, true, "photo"), ...dots(0, 0, 60, 72), words(o, [66, 6, 50, 14], { size: 9, lines: 1, at: "top", more: false }), ...[0, 1].flatMap(i => [b(66 + i * 26, 26, 23, 30, true, `i${i}`), line(66 + i * 26, 60, 16, false, `n${i}`)])];
        if (o.s.layout === "words-left") return [beside(6, "center"), b(50, 6, 64, 60, true, "photo"), ...dots(50, 6, 64, 60)];
        if (o.s.layout === "words-right") return [beside(76, "center"), b(6, 6, 64, 60, true, "photo"), ...dots(6, 6, 64, 60)];
        const [x, w, h] = o.s.aspect === "wide" ? [6, 108, 40] : [18, 84, 52];
        return [words(o, [x, 3, w, 13], { size: 8, lines: 1, at: "top", more: false }), b(x, 17, w, h, true, "photo"), ...dots(x, 17, w, h)];
      }
      const url = o.photo();
      return [
        url ? <image key="bg" href={url} x="0" y="0" width="120" height="72" preserveAspectRatio="xMidYMid slice" /> : box(6, 6, 108, 60, true, "bg"),
        url ? <rect key="shade" x="0" y="0" width="120" height="72" fill="#000" fillOpacity="0.35" /> : null,
        headline(14, 92, 34, o, 13, url ? "#fff" : "currentColor"),
        <rect key="sub" x={placed(14, 92, 44, d)} y="40" width="44" height="2.5" fill={url ? "#fff" : "currentColor"} fillOpacity="0.7" />,
        button(placed(14, 92, 26, d), 48, 26, o),
      ];
    }
    case "opening": return opening(o);
    case "split": {
      if (d.photoTop) return [b(0, 0, 120, 46, true, "photo"), words(o, [6, 49, 108, 20], { size: 10, lines: 1, at: "top", more: false })];
      return [b(d.photoRight ? 60 : 0, 0, 60, 72, true, "photo"), words(o, [d.photoRight ? 6 : 66, 5, 48, 62], { size: 11, lines: 3, at: "center" })];
    }
    case "books": {
      if (o.s.gridStyle === "names") return [b(0, 0, 46, 72, true, "photo"), words(o, [54, 6, 60, 14], { size: 9, lines: 1, at: "top", more: false }),
        ...[0, 1, 2, 3].flatMap(i => [line(54, 25 + i * 11, [40, 46, 34, 42][i], true, `n${i}`), line(106, 26 + i * 11, 8, false, `p${i}`)])];
      if (o.type === "CollectionListSection" && o.s.design === "names") return [22, 42, 62].map((y, i) => line(6, y - 10, [78, 60, 70][i], true, `n${i}`)).concat(b(88, 8, 28, 40, true, "photo"));
      if (o.type === "CollectionListSection" && o.s.nameOn === "photo") {
        const n = d.across, g = o.s.tileGap === "none" ? 0 : 2, w = (120 - g * (n - 1)) / n;
        return Array.from({ length: n }, (_, i) => i).flatMap(i => [b(i * (w + g), 8, w, 64, true, `b${i}`), <rect key={`sc${i}`} x={i * (w + g)} y="54" width={w} height="18" fill="#000" fillOpacity="0.32" />, <rect key={`t${i}`} x={i * (w + g) + 4} y="62" width={w * 0.6} height="4" fill="#fff" />]);
      }
      if (o.s.gridStyle === "band") return [<rect key="band" x="0" y="0" width="120" height="72" fill={o.accent} fillOpacity="0.35" />, words(o, [5, 3, 110, 30], { size: 26, lines: 1, at: "top", more: false }),
        b(14, 32, 24, 34, true, "a"), b(44, 14, 32, 52, true, "b"), b(82, 26, 26, 40, true, "c"), line(14, 68, 14, true, "n0"), line(44, 68, 18, true, "n1"), line(82, 68, 14, true, "n2")];
      if (o.s.gridStyle === "rows") return [0, 1, 2, 3].flatMap(i => [<rect key={`r${i}`} x="4" y={1 + i * 18} width="112" height="0.8" fill="currentColor" />, <rect key={`n${i}`} x="4" y={6 + i * 18} width={[58, 44, 66, 50][i]} height="8" fill="currentColor" />,
        b([70, 54, 80, 62][i], 2.6 + i * 18, 15, 15, true, `p${i}`), <circle key={`c${i}`} cx="111" cy={10 + i * 18} r="4" fill={o.accent} />]);
      if (o.s.gridStyle === "line") return [line(6, 5, 40, true), ...[[6, 20, 30], [32, 24, 40], [62, 16, 24], [84, 30, 36]].map(([x, w, h], i) => b(x, 56 - h, w, h, true, `b${i}`)), <rect key="floor" x="0" y="56" width="120" height="1.2" fill="currentColor" />,
        ...[6, 32, 62, 84].map((x, i) => line(x, 62, 14, false, `n${i}`))];
      if (o.s.gridStyle === "halves") return halves(o, b);
      if (o.s.gridStyle === "wall") {
        const n = Math.max(3, d.across), w = 120 / n, cells = Array.from({ length: n - 2 }, (_, i) => i);
        return [b(0, 9, w * 2 - 0.8, 63, true, "large"), <rect key="bar" x="0" y="2" width="120" height="0.8" fill="currentColor" />, line(3, 4.5, 14, true, "b1"), line(24, 4.5, 14, false, "b2"), line(45, 4.5, 14, false, "b3"),
          ...cells.map(i => b((i + 2) * w, 9, w - (i === n - 3 ? 0 : 0.8), 31, true, `a${i}`)), <rect key="words" x={2 * w} y="40.8" width={w - 0.8} height="31.2" fill="currentColor" />,
          ...cells.slice(1).map(i => b((i + 2) * w, 40.8, w - (i === n - 3 ? 0 : 0.8), 31.2, true, `c${i}`))];
      }
      if (o.s.gridStyle === "plain" || o.s.gridStyle === "ruled") {
        const n = d.across, ruled = o.s.gridStyle === "ruled", w = (120 - (n - 1) * 1.5) / n;
        return [line(3, 5, 30, true), ...Array.from({ length: n }, (_, i) => i).flatMap(i => [b(i * (w + 1.5), 14, w, 42, true, `b${i}`), line(i * (w + 1.5) + 3, 60, w * 0.6, false, `t${i}`), line(i * (w + 1.5) + 3, 65, w * 0.35, false, `p${i}`),
          ruled && <rect key={`r${i}`} x={i * (w + 1.5) - 0.75} y="13.5" width={w + 1.5} height="57" fill="none" stroke="currentColor" />])];
      }
      // As many products across as the layout has, so a two-across and a four-across never look the same.
      const gap = 6, w = (108 - gap * (d.across - 1)) / d.across, h = d.across === 2 ? 40 : d.across === 3 ? 34 : 30;
      return [line(placed(6, 108, 40, d), 6, 40, true), ...Array.from({ length: d.across }, (_, i) => i).flatMap(i => {
        const x = 6 + i * (w + gap), under = 15 + h + 4;
        return [b(x, 15, w, h, true, `b${i}`),
          d.tag === "new" || d.tag === "sale" ? <rect key={`g${i}`} x={x + 2} y="17" width={d.tag === "new" ? 9 : 12} height="5" rx={d.tag === "new" ? 2.5 : 0} fill={o.accent} /> : null,
          line(x, under, w * 0.8, false, `t${i}`),
          d.tag === "add" ? button(x, under + 5, w, o, `a${i}`) : line(x, under + 6, w * 0.45, false, `p${i}`)];
      })];
    }
    case "carousel": return [b(34, 10, 52, 52, true), b(8, 18, 20, 36, true), b(92, 18, 20, 36, true)];
    case "spotlight": {
      const photoX = d.photoRight ? 66 : 8, textX = d.photoRight ? 10 : 62;
      return [b(photoX, 8, 46, 56, true, "photo"), headline(textX, 46, 22, { ...o, d: { ...d, align: d.align === "center" ? "left" : d.align } }, 10),
        line(textX, 30, 36), line(textX, 36, 40), line(textX, 42, 30), button(textX, 50, 26, o)];
    }
    case "beside": if (o.s.design === "wide") return [b(d.photoRight ? 40 : 4, 6, 76, 60, true, "photo"), words(o, [d.photoRight ? 4 : 85, 6, 32, 16], { size: 7, lines: 2, at: "top", more: false }), ...[50, 56, 62].map((y, i) => line(d.photoRight ? 4 : 85, y, [30, 28, 18][i]))];
      if (o.s.design === "over") return [b(d.photoRight ? 32 : 0, 4, 88, 58, true, "photo"), <rect key="card" x={d.photoRight ? 6 : 62} y="18" width="52" height="46" fill={o.page || "var(--rp-surface, #fff)"} stroke="currentColor" strokeOpacity="0.25" />,
      words(o, [d.photoRight ? 11 : 67, 22, 43, 22], { size: 8, lines: 2, more: false, ink: readableOn(o.page) }), line(d.photoRight ? 11 : 67, 47, 40), button(d.photoRight ? 11 : 67, 53, 20, o)];
      return [b(d.photoRight ? 60 : 0, 0, 60, 72, true, "photo"), words(o, [d.photoRight ? 7 : 67, 8, 46, 24], { size: 9, lines: 2, more: false }),
      ...[37, 43, 49].map((y, i) => line(d.photoRight ? 7 : 67, y, [44, 40, 28][i])), button(d.photoRight ? 7 : 67, 57, 22, o)];
    case "intro": return [words(o, [7, 8, 62, 56], { size: 17, lines: 3, at: "center", more: false }), ...[40, 46, 52, 58].map((y, i) => line(78, y, [34, 32, 34, 20][i]))];
    case "columns": {
      if (o.s.cardStyle === "halves") return halves(o, b);
      if (o.s.cardStyle === "notes") return [0, 1, 2].flatMap(i => [line(8 + i * 37, 24, 22, true, `n${i}`), ...[33, 39, 45].map((y, r) => line(8 + i * 37, y, [30, 28, 18][r], false, `n${i}${r}`))]);
      const n = d.across, gap = 6, w = (104 - gap * (n - 1)) / n, h = n === 2 ? 36 : n === 3 ? 26 : 20, top = n === 2 ? 14 : 18;
      // Highlights are words with a small sign; columns carry a photo.
      return [line(placed(8, 104, 40, d), 6, 40, true), ...Array.from({ length: n }, (_, i) => 8 + i * (w + gap)).flatMap((x, i) => [
        o.type === "FeatureGridSection" ? <circle key={`c${i}`} cx={d.align === "center" ? x + w / 2 : x + 5} cy={top + 12} r="5" fill={o.accent} /> : b(x, top, w, h, true, `c${i}`),
        line(o.type === "FeatureGridSection" ? placed(x, w, w * 0.8, d) : x, (o.type === "FeatureGridSection" ? 40 : top + h + 5), w * 0.8, true, `c1${i}`),
        line(o.type === "FeatureGridSection" ? placed(x, w, w * 0.6, d) : x, (o.type === "FeatureGridSection" ? 48 : top + h + 12), w * 0.6, false, `c2${i}`)])];
    }
    case "logos": return [...[0, 1, 2, 3, 4].map(i => box(6 + i * 22, 28, 18, 14, true, `g${i}`))];
    case "quotes": {
      if (o.s.layout === "huge") return [words({ ...o, s: { title: o.s.items?.[0]?.quote || o.s.title } }, [7, 10, 104, 40], { size: 13, lines: 3, at: "top", more: false }), line(7, 60, 26)];
      if (o.s.layout === "beside") return [words({ ...o, s: { title: o.s.items?.[0]?.quote || o.s.title } }, [6, 14, 68, 44], { size: 9, lines: 3, at: "top", more: false }), ...[18, 25, 32, 44].map((y, i) => line(84, y, [30, 28, 20, 16][i], i === 3, `n${i}`))];
      if (o.s.layout === "columns") return [line(6, 10, 30, true), ...[0, 1, 2].flatMap(i => [<rect key={`r${i}`} x={6 + i * 37} y="20" width="34" height="0.8" fill="currentColor" />, line(6 + i * 37, 28, 32, true, `q1${i}`), line(6 + i * 37, 35, 28, true, `q2${i}`), line(6 + i * 37, 42, 31, true, `q3${i}`), line(6 + i * 37, 56, 16, false, `q4${i}`)])];
      if (o.s.layout === "grid") return [0, 1, 2].flatMap(i => [box(6 + i * 37, 14, 33, 44, false, `q${i}`), line(11 + i * 37, 24, 22, true, `q1${i}`), line(11 + i * 37, 32, 23, false, `q2${i}`), line(11 + i * 37, 46, 14, false, `q3${i}`)]);
      if (o.type === "PraiseQuotesSection" || o.s.quoteSize) return [<text key="q" x="60" y="24" textAnchor="middle" fontSize="24" fill={o.accent}>“</text>, line(16, 28, 88, true), line(24, 38, 72, true), line(44, 52, 32)];
      if (d.align !== "left") return [line(40, 10, 40, true), ...[0, 1].flatMap(i => [line(8 + i * 56, 28, 46, false, `t1${i}`), line(12 + i * 56, 35, 38, false, `t2${i}`), line(20 + i * 56, 46, 22, true, `t3${i}`)])];
      return [<text key="q" x="10" y="30" fontSize="26" fill={o.accent}>“</text>, line(28, 20, 80, true), line(28, 30, 70), line(28, 38, 60), line(28, 52, 30)];
    }
    case "text": if (o.s.design === "half") return [b(60, 0, 60, 72, true, "photo"), words(o, [7, 8, 46, 24], { size: 10, lines: 2, at: "top", more: false }), ...[40, 46, 52, 58].map((y, i) => line(7, y, [44, 40, 44, 26][i]))];
      if (o.s.design === "story") return [b(72, 8, 42, 56, true, "photo"), words(o, [7, 8, 56, 56], { size: 13, lines: 4, at: "center", more: false })];
      return [words(o, [10, 6, 100, 16], { size: 11, lines: 1, align: d.align, more: false }), ...[30, 38, 46, 54].map((y, i) => { const w = [100, 94, 100, 80][i] * (o.s.maxWidth === "narrow" ? 0.55 : 1); return line(placed(10, 100, w, d), y, w, false, `tx${i}`); })];
    case "code": return [box(6, 8, 108, 56), <text key="c" x="40" y="44" fontSize="18" fill="currentColor" fillOpacity="0.6">{"</>"}</text>];
    case "form": if (o.s.layout === "photo") return [b(60, 0, 60, 72, true, "photo"), words(o, [7, 6, 46, 14], { size: 10, lines: 1, at: "top", more: false }), ...[24, 35, 46].map(y => box(7, y, 44, 8)), button(7, 59, 22, o)];
      if (o.type === "NewsletterSection" && o.s.layout === "large") return [words(o, [6, 8, 56, 50], { size: 16, lines: 2, at: "top", more: false }), line(70, 46, 34), <rect key="u" x="70" y="58" width="44" height="1" fill="currentColor" />, <rect key="go" x="100" y="49" width="14" height="7" rx="1.5" fill={o.accent} />];
      if (o.type === "NewsletterSection" && o.s.layout === "split") return [<rect key="t" x="0" y="20" width="120" height="0.8" fill="currentColor" />, words(o, [6, 26, 50, 12], { size: 8, lines: 1, at: "top", more: false }), line(6, 42, 38), <rect key="u" x="66" y="42" width="34" height="1" fill="currentColor" />, <rect key="go" x="102" y="33" width="13" height="10" rx="1.5" fill={o.accent} />, <rect key="t2" x="0" y="52" width="120" height="0.8" fill="currentColor" />];
      return [headline(10, 100, 20, o, 11), line(placed(10, 100, 68, d), 26, 68), box(14, 38, 62, 12), <rect key="go" x="80" y="38" width="26" height="12" rx="1.5" fill={o.accent} />];
    case "popup": return [box(2, 2, 116, 68, true), box(22, 12, 76, 48), line(32, 22, 40, true), line(32, 30, 56), box(32, 40, 38, 10), button(72, 41, 18, o)];
    case "list": if (o.s.layout === "ruled") return [words(o, [7, 8, 44, 40], { size: 10, at: "top", more: false }), ...[0, 1, 2, 3].flatMap(i => [line(58, 14 + i * 15, 40, true, `r${i}`), <rect key={`u${i}`} x="58" y={23 + i * 15} width="55" height="0.8" fill="currentColor" fillOpacity="0.35" />])];
      return [line(placed(8, 104, 50, d), 8, 50, true), ...[0, 1, 2, 3].flatMap(i => [box(8, 18 + i * 13, 104, 10, false, `r${i}`), line(12, 22 + i * 13, 50, false, `rl${i}`)])];
    case "strip": if (o.type === "MarqueeSection" && o.s.still) return [18, 52, 86].map(x => line(x - 10, 34, 28, false, `s${x}`));
      if (o.type === "MarqueeSection" && Number(o.s.fontSize) > 48) return [<text key="big" x="-4" y="46" fontSize="30" fontWeight="600" fill="currentColor" style={{ fontFamily: o.font ? `"${o.font}", serif` : undefined }}>{String(o.s.text || "Moving words").slice(0, 16)}</text>];
      return [<rect key="s" x="4" y="28" width="112" height="16" fill={o.accent} />, <rect key="sl" x="28" y="34" width="64" height="4" fill="#fff" fillOpacity="0.85" />];
    case "countdown": return [line(36, 10, 48, true), ...[0, 1, 2, 3].map(i => box(14 + i * 24, 26, 20, 22, true, `d${i}`))];
    case "gallery": {
      const n = Number(o.s.columns) || 3, w = (108 - 4 * (n - 1)) / n, h = n === 2 ? 60 : n === 3 ? 28 : 18, rows = n === 2 ? 1 : n === 3 ? 2 : 3;
      return Array.from({ length: rows * n }, (_, i) => b(6 + (i % n) * (w + 4), 6 + Math.floor(i / n) * (h + 4), w, h, true, `gl${i}`));
    }
    case "collage": if (o.s.layout === "joined" && o.s.photosLayout === "lead") return [b(4, 2, 112, 28, true, "l0"), line(4, 33, 34), b(4, 38, 38, 24, true, "l1"), line(4, 65, 24), b(46, 38, 70, 24, true, "l2"), line(46, 65, 30)];
      if (o.s.layout === "joined") return [b(0, 4, 60, 64, true, "j0"), b(60, 4, 60, 64, true, "j1"), ...[0, 1].filter(i => o.s.items?.[i]?.title).map(i => <rect key={`jw${i}`} x={6 + i * 60} y="11" width="26" height="4" fill={o.lit ? "#fff" : "currentColor"} />)];
      if (o.s.layout === "strip") return [0, 1, 2, 3].map(i => b(i * 30, 18, 30, 38, true, `st${i}`));
      if (o.s.layout === "stagger") return [0, 1, 2, 3].map(i => b(6 + i * 28, i % 2 ? 20 : 6, 24, 44, true, `sg${i}`));
      return [b(8, 8, 52, 56, true), b(64, 8, 24, 26, true), b(92, 8, 20, 26, true), b(64, 38, 48, 26, true)];
    case "video": return [b(14, 8, 92, 56, true), <circle key="vc" cx="60" cy="36" r="10" fill="#000" fillOpacity="0.45" />, <path key="v" d="M56 30 L66 36 L56 42 Z" fill="#fff" />];
    case "map": return [box(8, 8, 104, 56, true), <circle key="m" cx="60" cy="34" r="6" fill={o.accent} />];
    case "bar": return [box(6, 6, 108, 40), box(4, 50, 112, 18, true), b(8, 53, 8, 12, true, "bt"), line(20, 57, 40, true), button(88, 55, 24, o)];
    case "layout": return [b(6, 8, 52, 26, true), box(62, 8, 52, 26), box(6, 38, 108, 26)];
    default: return [line(10, 20, 100)];
  }
}

/** One Add section picture: the design's own arrangement, in the shop's colours, font and sample photos. */
export function SectionThumb({ type, settings, look }: { type: string; settings?: Record<string, any>; look?: ThumbLook }) {
  const d = thumbDesign(settings);
  const s = settings || {};
  // The part's own photos first (a slideshow's are on its slides).
  const own = [s.imageUrl, s.secondImageUrl, s.photo2Url, s.posterUrl, ...(Array.isArray(s.slides) ? s.slides.map((x: any) => x?.imageUrl) : [])].filter((x): x is string => typeof x === "string" && !!x);
  const blocks = [s.items, s.blocks].find(Array.isArray) || [];
  own.push(...blocks.map((x: any) => x?.imageUrl).filter((x: unknown): x is string => typeof x === "string" && !!x));
  const photos = own.length ? [...new Set([...own, ...(look?.photos || [])])] : look?.photos || [];
  let next = 0;
  const accent = look?.accent || "currentColor";
  const page = { bg: look?.bg, fg: look?.fg };
  const ownBand = s.colorSchemeId === OWN_SCHEME_ID ? ownScheme(s.ownColours) : null;
  const colours = ownBand ? { bg: ownBand.background, fg: ownBand.text } : d.band === "dark" ? { bg: page.fg, fg: page.bg } : d.band === "bright" ? { bg: look?.accent, fg: page.bg } : page;
  const o: Draw = { s: s.slides?.[0] && type === "SlideshowSection" ? { ...s, ...s.slides[0] } : s, type, lit: photos.length > 0, page: page.bg, d, accent: ownBand ? ownBand.buttonBg : d.band === "bright" ? (page.fg || accent) : accent, font: look?.font, photo: () => photos.length ? photos[next++ % photos.length] : undefined };
  return (
    <svg className="studio-section-thumb" viewBox="0 0 120 72" aria-hidden="true" focusable="false" data-thumb={thumbKind(type)} data-thumb-band={d.band}
      style={colours.bg || colours.fg ? { background: colours.bg, color: colours.fg } : undefined}>
      {shapes(thumbKind(type), o)}
    </svg>
  );
}
