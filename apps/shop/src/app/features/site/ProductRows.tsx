// The big list's rows (rowLayout.ts has the sizes, styles/page-looks.css `.fm-rows*` the look), and the Products part drawn as one.
import type { CSSProperties, MouseEvent, ReactNode } from "react";
import { Plus } from "lucide-react";
import { useCart } from "../../CartContext";
import { useCurrency } from "../../CurrencyContext";
import { CardLines } from "./CardLines";
import { needsChoice, quickAddChoice } from "./buyable";
import { showsSale } from "./displayPrice";
import { framingStyle } from "./photoFraming";
import { photoSrcSet } from "./photoSources";
import { PhotoToneDefs } from "./PhotoToneDefs";
import { rowPhotos, rowVars } from "./rowLayout";
import { getFilteredItems } from "./selectors";
import { shopFilterBarCategories } from "./shopFilterBar";
import { slugify } from "./storeMenu";
import { getCopy } from "./storeCopy";
import type { StandProduct } from "./ColourBands";

export function ProductRows({ items, design, showPrice = true, showAdd = true, eager, attrs }: {
  items: StandProduct[]; design: any; showPrice?: boolean; showAdd?: boolean; eager?: boolean; attrs?: Record<string, any>;
}) {
  const { formatBookPrice } = useCurrency();
  const { addToCart } = useCart();
  const whole = design?.catalogImageFit === "contain";
  return (
    <ul {...attrs} className="fm-rows" data-photos={rowPhotos(design)} data-whole={whole ? "" : undefined} style={rowVars(design, items.map((i) => i.product.title))}>
      {items.map(({ product, href, onOpen, label, attrs: own }, i) => {
        const photo = product.photos?.[0], quick = quickAddChoice(product), choose = needsChoice(product);
        const note = quick.comingSoon ? getCopy(design, "comingSoonBadge") : !quick.inStock ? getCopy(design, "soldOutLabel") : null;
        return (
          <li key={product.id || i} {...own} className="fm-card fm-row" data-out={note ? "" : undefined}>
            <a href={href} aria-label={label} onClick={onOpen} className="fm-row-link" />
            <h3 className="fm-card-title">{product.title}</h3>
            {/* A product without a photo is a line of words: an empty picture box would break the list. */}
            {design?.rowPhotos !== "none" && photo?.url && <div className="fm-row-photo">
              <img src={photo.url} {...photoSrcSet(photo, "(min-width: 768px) 260px, 90px")} alt="" loading={eager && i < 4 ? "eager" : "lazy"} decoding="async" style={framingStyle(photo)} />
              <PhotoToneDefs photo={photo} />
            </div>}
            <CardLines design={design} product={product} />
            {note ? <span className="fm-card-price-wrap fm-row-note">{note}</span> : showPrice && (
              <span className="fm-card-price-wrap" translate="no">{showsSale(product) && <s className="fm-card-price-old">{formatBookPrice(product, true)}</s>}<span className="fm-card-price">{formatBookPrice(product)}</span></span>
            )}
            {showAdd && (note ? <span className="fm-row-add" data-none="" /> : choose
              ? <a href={href} onClick={onOpen} aria-label={`${getCopy(design, "quickAddChoose")}: ${product.title}`} className="fm-row-add"><Plus size={24} strokeWidth={1.75} aria-hidden="true" /></a>
              : <button type="button" onClick={(e: MouseEvent) => { e.stopPropagation(); addToCart(product, quick.variant); }} aria-label={getCopy(design, "sectionQuickAddAria", { title: product.title })} className="fm-row-add"><Plus size={24} strokeWidth={1.75} aria-hidden="true" /></button>)}
          </li>
        );
      })}
    </ul>
  );
}

export function ProductRowsSection({ settings, products, allProducts, design, hrefOf, linkHref, onOpen, follow, viewLabel, headStyle, background, spacing, attrsOf, standIn }: {
  settings: any; products: any[]; allProducts: any[]; design: any; hrefOf: (product: any) => string | undefined; linkHref: (url: string) => string | undefined;
  onOpen: (product: any) => void; follow: (e: any, go: () => void) => void; viewLabel: (title: string) => string; headStyle: CSSProperties; background: CSSProperties; spacing: CSSProperties;
  attrsOf: (product: any, index: number) => Record<string, any>; standIn?: ReactNode;
}) {
  const shown = products.slice(0, Math.max(1, Math.min(24, settings.productLimit ?? 12)));
  const names: string[] = settings.showBar === false ? [] : shopFilterBarCategories(design?.categories || []).map((c: any) => (typeof c === "string" ? c : c?.name)).filter(Boolean);
  // A category with nothing in it yet would send a shopper to an empty page.
  const held = names.filter((name) => getFilteredItems(allProducts || [], name, new Date().toISOString(), design?.categories || []).length);
  return (
    <section style={background}>
      <div className="fm-rows-in" data-studio-spacing="" style={spacing}>
        {(settings.title || settings.note || held.length > 1) && <div className="fm-rows-top">
          {(settings.title || settings.note) && <div>
            {settings.title && <h2 className="fm-rows-title" style={headStyle} data-theme-field={settings.__standIn ? undefined : "title"}>{settings.title}</h2>}
            {settings.note && <p data-theme-field="note">{settings.note}</p>}
          </div>}
          {held.length > 1 && <nav aria-label={getCopy(design, "filterBarAria")} className="fm-rows-bar" data-studio-target="style:catalog|menus:categories" data-studio-label="Category words">
            <a href={linkHref("/collections/all")} aria-current="true">{getCopy(design, "catalogAllCategories")}</a>
            {held.map((name) => <a key={name} href={linkHref(`/collections/${slugify(name)}`)}>{name}</a>)}
          </nav>}
        </div>}
        {standIn}
        <ProductRows design={design} showPrice={settings.showPrices !== false} showAdd={settings.showQuickAdd !== false} eager={settings.__nearTop}
          items={shown.map((product, i) => ({ product, href: hrefOf(product), onOpen: (e) => follow(e, () => onOpen(product)), label: viewLabel(product.title), attrs: attrsOf(product, i) }))} />
        {settings.linkText && <a className="fm-rows-more" href={linkHref(settings.linkUrl || "/collections/all")}><span data-theme-field={settings.__standIn ? undefined : "linkText"}>{settings.linkText}</span></a>}
      </div>
    </section>
  );
}
