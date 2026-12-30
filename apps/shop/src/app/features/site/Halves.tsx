// The two halves (halfLayout.ts): the picture that follows the row under the pointer, the ruled rows, and the Products part.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useCurrency } from "../../CurrencyContext";
import { CardLines } from "./CardLines";
import { quickAddChoice } from "./buyable";
import { bandVars, productColour } from "./bandLayout";
import { placeholderImage } from "./constants";
import { showsSale } from "./displayPrice";
import { halfSide, halfVars, rowLabel, type HalfSide } from "./halfLayout";
import { framingStyle } from "./photoFraming";
import { photoSrcSet } from "./photoSources";
import { PhotoToneDefs } from "./PhotoToneDefs";
import { getCopy } from "./storeCopy";
import type { StandProduct } from "./ColourBands";

/** One product large on its own colour: the first of the list, then whichever row the pointer or the keyboard is on.
 *  `colours` is the design that lists the categories. `lead` is the owner's own picture for the start (a category's). `header` hands the colour to the header above it. */
export function HalfPicture({ products, design, colours = design, lead, header, eager }: { products: any[]; design: any; colours?: any; lead?: string; header?: boolean; eager?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(-1);
  const key = products.map((p) => p?.id || p?.title).join("|");
  useEffect(() => { setAt(-1); }, [key]);
  // An empty list draws no picture: listen again once there is one.
  const shown = products.length > 0;
  useEffect(() => {
    const list = ref.current?.parentElement;
    if (!list) return;
    const look = (e: Event) => {
      const row = (e.target as Element | null)?.closest?.("[data-half-at]");
      if (row) setAt(Number(row.getAttribute("data-half-at")));
    };
    list.addEventListener("pointerover", look);
    list.addEventListener("focusin", look);
    return () => { list.removeEventListener("pointerover", look); list.removeEventListener("focusin", look); };
  }, [shown]);
  const product = products[at] || products[0], photo = product?.photos?.[0], own = at < 0 && lead;
  const colour = product ? productColour(colours, product) : "";
  useEffect(() => {
    if (!header || !colour) return;
    const root = document.documentElement.style, vars = Object.entries(halfVars(colour, design));
    vars.forEach(([name, value]) => root.setProperty(name, value));
    return () => vars.forEach(([name]) => root.removeProperty(name));
  }, [header, colour, design]);
  if (!product) return null;
  return (
    <div ref={ref} aria-hidden="true" className="fm-hv-side" data-follows="" data-whole={design?.catalogImageFit === "contain" ? "" : undefined} style={bandVars(colour, design)} data-studio-target="style:catalogLayout|style:products" data-studio-label="Picture beside the list">
      {own ? <img key="lead" src={lead} alt="" decoding="async" /> : <>
        <img key={product.id || product.title} src={photo?.url || placeholderImage(design, product)} {...photoSrcSet(photo, "(min-width: 768px) 50vw, 100vw")} alt="" loading={eager ? "eager" : "lazy"} decoding="async" style={framingStyle(photo)} />
        <PhotoToneDefs photo={photo} />
      </>}
    </div>
  );
}

/** Products as ruled rows: a short word, the name with a line under it, the price at the end. */
export function HalfRows({ items, design, showPrice = true, labels = true, attrs }: { items: StandProduct[]; design: any; showPrice?: boolean; labels?: boolean; attrs?: Record<string, any> }) {
  const { formatBookPrice } = useCurrency();
  return (
    <ul {...attrs} className="fm-hv-rows" data-labels={labels ? "" : undefined}>
      {items.map(({ product, href, onOpen, attrs: own }, i) => {
        const quick = quickAddChoice(product), note = quick.comingSoon ? getCopy(design, "comingSoonBadge") : !quick.inStock ? getCopy(design, "soldOutLabel") : "";
        return (
          <li key={product.id || i} {...own} data-half-at={i} data-out={note ? "" : undefined}>
            <a href={href} onClick={onOpen} className="fm-hv-row">
              {labels && <span className="fm-hv-label">{rowLabel(product)}</span>}
              <span className="fm-hv-name"><span className="fm-card-title">{product.title}</span><CardLines design={design} product={product} /></span>
              {note ? <span className="fm-hv-end">{note}</span> : showPrice && <span className="fm-hv-end" translate="no">{showsSale(product) && <s>{formatBookPrice(product, true)}</s>}{formatBookPrice(product)}</span>}
            </a>
          </li>
        );
      })}
    </ul>
  );
}

/** The frame both parts share: the picture half and the words half, either way round. */
export function Halves({ side, picture, background, spacing, children }: { side: HalfSide; picture: ReactNode; background: CSSProperties; spacing: CSSProperties; children: ReactNode }) {
  return (
    <section className="fm-hv" data-side={side} data-alone={picture ? undefined : ""} style={background}>
      {picture}
      <div className="fm-hv-words" data-studio-spacing="" style={spacing}>{children}</div>
    </section>
  );
}

export function HalfListSection({ settings, products, design, picture, hrefOf, onOpen, follow, linkHref, viewLabel, headStyle, background, spacing, attrsOf, standIn }: {
  settings: any; products: any[]; design: any; picture: ReactNode; hrefOf: (product: any) => string | undefined; onOpen: (product: any) => void; follow: (e: any, go: () => void) => void; linkHref: (url: string) => string | undefined;
  viewLabel: (title: string) => string; headStyle: CSSProperties; background: CSSProperties; spacing: CSSProperties; attrsOf: (product: any, index: number) => Record<string, any>; standIn?: ReactNode;
}) {
  const shown = products.slice(0, Math.max(1, Math.min(12, settings.productLimit ?? 5)));
  // Under a title that is the category itself, the same word before every name says nothing new.
  const title = String(settings.title || "").trim().toLowerCase(), titled = !!title && shown.length > 0 && shown.every((product) => rowLabel(product).toLowerCase() === title);
  return (
    <Halves side={halfSide(settings)} background={background} spacing={spacing} picture={picture || <HalfPicture products={shown} design={design} eager={settings.__nearTop} />}>
      {(settings.title || settings.note) && <div>
        {settings.title && <h2 className="fm-hv-title" style={headStyle} data-theme-field={settings.__standIn ? undefined : "title"}>{settings.title}</h2>}
        {settings.note && <p className="fm-hv-note" data-theme-field="note">{settings.note}</p>}
      </div>}
      {standIn}
      <HalfRows design={design} showPrice={settings.showPrices !== false} labels={settings.showLabels !== false && !titled}
        items={shown.map((product, i) => ({ product, href: hrefOf(product), onOpen: (e) => follow(e, () => onOpen(product)), label: viewLabel(product.title), attrs: attrsOf(product, i) }))} />
      {settings.linkText && <a className="fm-hv-more" href={linkHref(settings.linkUrl || "/collections/all")}><span data-theme-field={settings.__standIn ? undefined : "linkText"}>{settings.linkText}</span></a>}
    </Halves>
  );
}
