// The colour bands' pieces (bandLayout.ts says which colour, styles/page-parts.css `.fm-band*` and `.fm-stand*` the look): products
// standing in a row at the foot of a band, and the Products part drawn as one band.
import { useLayoutEffect, useRef, type CSSProperties, type MouseEvent, type ReactNode } from "react";
import { useCurrency } from "../../CurrencyContext";
import { bandColours, bandVars, productColour, standSizes } from "./bandLayout";
import { quickAddChoice } from "./buyable";
import { placeholderImage } from "./constants";
import { showsSale } from "./displayPrice";
import { framingStyle } from "./photoFraming";
import { photoSrcSet } from "./photoSources";
import { PhotoToneDefs } from "./PhotoToneDefs";
import { aspectRatioValue } from "./imageAspect";
import { headerLayout } from "./headerLayout";
import { headerOnPhoto, openingPhoto } from "./headerOnPhoto";
import { getCopy } from "./storeCopy";
import { letterWidth } from "./wallLayout";

export type StandProduct = { product: any; href?: string; onOpen?: (e: MouseEvent) => void; label: string; attrs?: Record<string, any> };

/** Products side by side, standing on one line: the photo whole, the name and price as wide as the photo under it. */
export function StandingProducts({ items, design, sizes, showPrice = true, eager, line, attrs }: {
  items: StandProduct[]; design: any; sizes?: number[]; showPrice?: boolean; eager?: boolean; /** A line under the photos, as a floor or a shelf. */ line?: boolean; attrs?: Record<string, any>;
}) {
  const { formatBookPrice } = useCurrency();
  const whole = design?.catalogImageFit === "contain";
  return (
    <ul {...attrs} className="fm-stand" data-line={line ? "" : undefined} data-whole={whole ? "" : undefined} style={{ "--stand-n": items.length, ...(whole ? {} : { "--stand-ratio": aspectRatioValue(design?.imageAspectRatio, "4 / 5") }) } as CSSProperties}>
      {items.map(({ product, href, onOpen, label, attrs: own }, i) => {
        const photo = product.photos?.[0], quick = quickAddChoice(product);
        const note = quick.comingSoon ? getCopy(design, "comingSoonBadge") : !quick.inStock ? getCopy(design, "soldOutLabel") : null;
        return (
          <li key={product.id || i} {...own} className="fm-card fm-stand-item" style={{ "--stand": sizes?.[i] ?? 1 } as CSSProperties}>
            <a href={href} aria-label={label} onClick={onOpen} className="fm-stand-link" />
            <div className="fm-stand-photo">
              <img src={photo?.url || placeholderImage(design, product)} {...photoSrcSet(photo, `(min-width: 768px) ${Math.round(80 / Math.max(1, items.length))}vw, ${Math.round(100 / Math.min(2, items.length))}vw`)} alt={product.title || ""} loading={eager ? "eager" : "lazy"} {...(eager && i < 2 ? { fetchpriority: "high" } : {})} decoding="async" style={framingStyle(photo)} />
              <PhotoToneDefs photo={photo} />
            </div>
            <div className="fm-stand-words">
              <h3 className="fm-card-title">{product.title}</h3>
              {note ? <span className="fm-card-price-wrap">{note}</span> : showPrice && (
                <span className="fm-card-price-wrap" translate="no">{showsSale(product) && <s className="fm-card-price-old">{formatBookPrice(product, true)}</s>}<span className="fm-card-price">{formatBookPrice(product)}</span></span>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** Letters in the longest line of a giant word, for the size that just fits the page. */
const lettersOf = (text: string) => Math.max(1, ...text.split("\n").map((l) => Array.from(l.trim()).length));

/** How wide a giant word really is, in em. The letter count is only a guess: "Home" or a wide font runs past it. It is read again
 *  when the font arrives or the words change, and only ever makes the word smaller (page-looks.css takes the larger of the two). */
function useWordWidth(text: string) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const word = ref.current;
    if (!word || typeof ResizeObserver === "undefined") return;
    let last = 0;
    const read = () => {
      const { width, fontSize } = getComputedStyle(word);
      const em = parseFloat(width) / parseFloat(fontSize);
      if (!Number.isFinite(em) || Math.abs(em - last) < 0.01) return;
      last = em;
      word.style.setProperty("--band-wide", em.toFixed(3));
    };
    read();
    const watch = new ResizeObserver(read);
    watch.observe(word);
    return () => watch.disconnect();
  }, [text]);
  return ref;
}

/** The giant word is a picture of a word: close to its band's colour, so it is never the only place the words are said. */
export function BandWord({ text, at, style, editable, design }: { text: string; at?: string; style?: CSSProperties; editable?: boolean; design: any }) {
  const ref = useWordWidth(text);
  const size = { "--band-letters": lettersOf(text), "--band-letter": letterWidth(design?.headingFont) === 0.5 ? 0.42 : 0.56 } as CSSProperties;
  return <span ref={ref} className="fm-band-word" data-at={at} style={{ ...style, ...size }} aria-hidden="true" data-theme-field={editable ? "title" : undefined}>{text}</span>;
}

const CORNERS = ["top-left", "top-right", "bottom-left", "bottom-right"];

export function ColourBandSection({ settings, products, design, hrefOf, linkHref, onOpen, follow, viewLabel, headStyle, spacing, attrsOf, standIn }: {
  settings: any; products: any[]; design: any; hrefOf: (product: any) => string | undefined; linkHref: (url: string) => string | undefined;
  onOpen: (product: any) => void; follow: (e: any, go: () => void) => void; viewLabel: (title: string) => string; headStyle: CSSProperties; spacing: CSSProperties;
  attrsOf: (product: any, index: number) => Record<string, any>; standIn?: ReactNode;
}) {
  const shown = products.slice(0, Math.max(1, Math.min(4, settings.productLimit ?? 3)));
  const colour = String(settings.bgColor || "").trim() || (settings.__turn === undefined ? productColour(design, shown[0]) : bandColours(design)[settings.__turn % 4]);
  const at = CORNERS.includes(settings.bandWordAt) ? settings.bandWordAt : "top-left";
  // The first band with the header lying on it keeps its word clear of the logo and the menu.
  const opening = !!settings.__sectionId && openingPhoto(design)?.id === settings.__sectionId && (!!headerOnPhoto(design?.storefront ?? design) || headerLayout(design?.storefront ?? design) === "islands");
  return (
    <section className="fm-band" data-opening={opening ? "" : undefined} data-tall={settings.bandHeight === "short" ? "short" : undefined} style={bandVars(colour, design, settings.bandWordColor)}>
      <div className="fm-band-in" data-studio-spacing="" data-at={at} style={spacing}>
        {settings.title && <h2 className="sr-only">{settings.title}</h2>}
        {settings.title && <BandWord text={String(settings.title)} at={at} style={headStyle} editable={!settings.__standIn} design={design} />}
        {standIn}
        {(settings.note || settings.linkText) && <div className="fm-band-note">
          {settings.note && <p data-theme-field="note">{settings.note}</p>}
          {settings.linkText && <a href={linkHref(settings.linkUrl || "/collections/all")}><span data-theme-field={settings.__standIn ? undefined : "linkText"}>{settings.linkText}</span></a>}
        </div>}
        <StandingProducts design={design} sizes={standSizes(shown.length, settings.bandSizes !== "even")} showPrice={settings.showPrices !== false} eager={settings.__nearTop}
          items={shown.map((product, i) => ({ product, href: hrefOf(product), onOpen: (e) => follow(e, () => onOpen(product)), label: viewLabel(product.title), attrs: attrsOf(product, i) }))} />
      </div>
    </section>
  );
}
