// Shop the picture (roomLayout.ts): one picture across the page with a dot on everything in it, the words on it or under it, and
// what it holds named and priced beneath. And the Products part drawn as things standing side by side on one line.
import { useState, type CSSProperties, type ReactNode } from "react";
import { useCurrency } from "../../CurrencyContext";
import { StandingProducts } from "./ColourBands";
import { contrastRatio, WHITE } from "./colorSchemes";
import { lineSizes } from "./roomLayout";

export type SceneDot = { book: any; x: number; y: number; place?: string };
type Links = { hrefOf: (product: any) => string | undefined; onOpen: (product: any) => void; follow: (e: any, go: () => void) => void; viewLabel: (title: string) => string };

/** Words on a picture are dark whatever the page: the darker of the shop's text and page colours. An owner's heading colour wins. */
const inkOf = (design: any) => {
  const text = String(design?.textColor || "#111111"), background = String(design?.backgroundColor || "#ffffff");
  return (contrastRatio(text, WHITE) ?? 0) >= (contrastRatio(background, WHITE) ?? 0) ? text : background;
};

export function RoomScene({ settings, dots, picture, Title, headStyle, bodyStyle, background, spacing, design, hrefOf, onOpen, follow, viewLabel }: Links & {
  settings: any; design: any; dots: SceneDot[]; picture: ReactNode; Title: "h1" | "h2"; headStyle: CSSProperties; bodyStyle: CSSProperties; background: CSSProperties; spacing: CSSProperties;
}) {
  const { formatBookPrice } = useCurrency();
  const [open, setOpen] = useState<number | null>(settings.sceneLabel === false ? null : 0);
  const under = settings.sceneWords === "under", prices = settings.showPrices !== false;
  const held = dots.filter((d, i) => dots.findIndex((o) => o.book.id === d.book.id) === i).slice(0, 4);
  const focal = Number(settings.imageUrl__focalX);
  const focalX = Number.isFinite(focal) && settings.imageUrl__focalX !== undefined ? focal / 100 : 0.5;
  // A phone shows a slice of the picture as tall as its frame (the CSS's 258.46%): where the dot lands in it says which side its name opens on.
  const phoneX = (x: number) => x * 2.5846 - 158.46 * focalX;
  const words = (settings.title || settings.body) && (
    <div className="fm-scene-words" data-on-picture={under ? undefined : ""} style={under ? undefined : { color: inkOf(design) }}>
      {settings.title && <Title className="fm-scene-title" style={headStyle} data-theme-field="title">{settings.title}</Title>}
      {settings.body && <p style={bodyStyle} data-theme-field="body">{settings.body}</p>}
      {settings.__button?.text && <a className="fm-scene-btn store-btn-primary" href={settings.__button.url}>{settings.__button.text}</a>}
    </div>
  );
  const link = (book: any) => ({ href: hrefOf(book), onClick: (e: any) => follow(e, () => onOpen(book)) });
  return (
    <section className="fm-scene" data-words={under ? "under" : undefined} style={background}>
      <div className="fm-scene-frame" onKeyDown={(e) => { if (e.key === "Escape" && open !== null) { e.stopPropagation(); setOpen(null); } }}>
        <div className="fm-scene-in" style={{ "--scene-x": focalX } as CSSProperties}>
          {picture}
          {dots.map((d, i) => (
            <span key={i} className="fm-scene-spot" data-side={d.x > 62 ? "left" : undefined} data-phone-side={phoneX(d.x) > 52 ? "left" : undefined} style={{ left: `${d.x}%`, top: `${d.y}%` }}>
              <button type="button" data-shop-dot={i + 1} data-dot={d.place || undefined} className="fm-shop-dot fm-scene-dot" aria-expanded={open === i} aria-label={viewLabel(d.book.title)} onClick={() => setOpen(open === i ? null : i)} />
              {open === i && <a className="fm-scene-label" {...link(d.book)}>{d.book.title}{prices && <span translate="no">{formatBookPrice(d.book)}</span>}</a>}
            </span>
          ))}
        </div>
        {!under && words}
      </div>
      <div className="fm-scene-under" data-studio-spacing="" style={spacing}>
        {under && words}
        {held.length > 0 && <ul className="fm-scene-list">
          {held.map(({ book }) => <li key={book.id}><a {...link(book)}>{book.title}{prices && <span translate="no">{formatBookPrice(book)}</span>}</a></li>)}
        </ul>}
      </div>
    </section>
  );
}

export function ProductLineSection({ settings, products, design, hrefOf, linkHref, onOpen, follow, viewLabel, headStyle, background, spacing, attrsOf, standIn }: Links & {
  settings: any; products: any[]; design: any; linkHref: (url: string) => string | undefined; headStyle: CSSProperties; background: CSSProperties; spacing: CSSProperties;
  attrsOf: (product: any, index: number) => Record<string, any>; standIn?: ReactNode;
}) {
  const shown = products.slice(0, Math.max(1, Math.min(12, settings.productLimit ?? 6)));
  return (
    <section className="fm-line" style={background}>
      <div className="fm-line-in" data-studio-spacing="" style={spacing}>
        {(settings.title || settings.note) && <div className="fm-line-head">
          {settings.title && <h2 className="fm-line-title" style={headStyle} data-theme-field={settings.__standIn ? undefined : "title"}>{settings.title}</h2>}
          {settings.note && <p data-theme-field="note">{settings.note}</p>}
        </div>}
        {standIn}
        <StandingProducts line design={design} sizes={lineSizes(shown, settings.lineScale !== "even")} showPrice={settings.showPrices !== false} eager={settings.__nearTop}
          items={shown.map((product, i) => ({ product, href: hrefOf(product), onOpen: (e) => follow(e, () => onOpen(product)), label: viewLabel(product.title), attrs: attrsOf(product, i) }))} />
        {settings.linkText && <a className="fm-line-more" href={linkHref(settings.linkUrl || "/collections/all")}><span data-theme-field={settings.__standIn ? undefined : "linkText"}>{settings.linkText}</span></a>}
      </div>
    </section>
  );
}
