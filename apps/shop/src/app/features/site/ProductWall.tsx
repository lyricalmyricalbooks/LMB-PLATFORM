// The wall's own pieces (wallLayout.ts has the arithmetic, styles/index.css `.fm-wall*` the look): the bar of joined
// buttons above it, the cell of words among the products, one product's cell, and the Products part drawn as a wall.
import { useMemo, useState, type CSSProperties, type MouseEvent, type ReactNode } from "react";
import { useCurrency } from "../../CurrencyContext";
import { getCopy } from "./storeCopy";
import { quickAddChoice } from "./buyable";
import { showsSale } from "./displayPrice";
import { placeholderImage } from "./constants";
import { framingStyle } from "./photoFraming";
import { gridPhotoSizes, photoSrcSet } from "./photoSources";
import { PhotoToneDefs } from "./PhotoToneDefs";
import CardHoverPhoto from "./CardHoverPhoto.tsx";
import { cardHoverPhoto } from "./cardHoverPhoto";
import { choiceFilterKey, filterRowsIn, matchesOptions, type FilterGroup, type ShopFilterSettings } from "./catalogFilters";
import { shopFilterBarCategories } from "./shopFilterBar";
import { getFilteredItems, getPublishedBooks } from "./selectors";
import { slugify } from "./storeMenu";
import { longestWord, wallCells, wallCellStyle, wallWordsAt, type WallCell } from "./wallLayout";

/**
 * The one choice the bar offers beside the categories: the named one ("Size", "Finish", whatever the shop's products
 * have), else the choice most of these products come in. Nothing when they have no choices, so the bar never shows an
 * empty place. The shop page passes the owner's Products › Filters settings, so the bar offers what the list can filter by:
 * a filter switched off stays off, and the owner's names and colour groups are used.
 */
export function wallPick(products: any[], name?: unknown, filters?: ShopFilterSettings): FilterGroup | null {
  const groups = filterRowsIn(products, filters).flatMap((r) => (r.group && r.shown ? [{ ...r.group, name: r.name }] : []));
  const wanted = choiceFilterKey(name);
  if (wanted) return groups.find((g) => g.key === wanted || choiceFilterKey(g.name) === wanted) ?? null;
  return groups.filter((g) => g.fromChoices).sort((a, b) => b.products - a.products)[0] ?? null;
}

export type WallBarItem = { key: string; label: string; count?: number; current?: boolean; href?: string; onClick?: (e: MouseEvent) => void };

/** Categories on the left, one choice on the right, all in one ruled row. A phone scrolls it sideways. */
export function WallBar({ label, items, pick, picked, onPick, target, studioLabel }: {
  label: string; items: WallBarItem[]; pick?: { name: string; values: { key: string; label: string }[] } | null; picked?: string[]; onPick?: (key: string) => void; target?: string; studioLabel?: string;
}) {
  if (!items.length && !pick) return null;
  return (
    <div role="group" aria-label={label} className="fm-wall-bar" data-studio-target={target} data-studio-label={studioLabel}>
      {items.map((item) => {
        const words = <>{item.label}{item.count !== undefined && <span className="fm-wall-bar-count">{item.count}</span>}</>;
        return item.href
          ? <a key={item.key} href={item.href} onClick={item.onClick} aria-current={item.current ? "page" : undefined} className="fm-wall-bar-cell">{words}</a>
          : <button key={item.key} type="button" onClick={item.onClick} aria-pressed={!!item.current} className="fm-wall-bar-cell">{words}</button>;
      })}
      {pick && (
        <div role="group" aria-label={pick.name} className="fm-wall-bar-pick">
          <span aria-hidden="true">{pick.name}</span>
          {pick.values.map((v) => <button key={v.key} type="button" aria-pressed={!!picked?.includes(v.key)} onClick={() => onPick?.(v.key)}>{v.label}</button>)}
        </div>
      )}
    </div>
  );
}

/** The cell of words. `as`: h1 where it names the page. `field`: the words' own settings, for typing on the page. */
export function WallWords({ title, note, linkText, linkHref, cell, as: Heading = "h2", editable, short, headStyle, attrs }: {
  title: string; note?: string; linkText?: string; linkHref?: string; cell?: WallCell; as?: "h1" | "h2"; editable?: boolean; /** A row of words alone needs no more height than its words. */ short?: boolean; headStyle?: CSSProperties; attrs?: Record<string, any>;
}) {
  return (
    <div {...attrs} className="fm-wall-words" data-short={short ? "" : undefined} style={{ ...wallCellStyle(cell), "--wall-word": longestWord(title) } as CSSProperties}>
      <Heading className="fm-wall-words-title" style={headStyle} data-theme-field={editable ? "title" : undefined}>{title}</Heading>
      {(note || linkText) && <div className="fm-wall-words-end">
        {note && <p data-theme-field={editable ? "note" : undefined}>{note}</p>}
        {linkText && <a href={linkHref}><span data-theme-field={editable ? "linkText" : undefined}>{linkText}</span></a>}
      </div>}
    </div>
  );
}

/** One product: its photo fills the cell, its name and price stand on a ruled strip under it. */
export function WallProduct({ product, design, cell, href, onOpen, showPrice = true, eager, attrs, label }: {
  product: any; design: any; cell?: WallCell; href?: string; onOpen?: (e: MouseEvent) => void; showPrice?: boolean; eager?: boolean; attrs?: Record<string, any>; label: string;
}) {
  const { formatBookPrice } = useCurrency();
  const photo = product.photos?.[0];
  const whole = design?.catalogImageFit === "contain";
  const quick = quickAddChoice(product);
  const second = design?.showCardHoverPhoto === true && quick.inStock ? cardHoverPhoto(product) : null;
  const sizes = gridPhotoSizes([{ from: 0, cols: cell?.phone === 2 ? 1 : 2 }, { from: 1024, cols: 4 / Math.min(4, cell?.across ?? 1) }], { photo, frame: "1:1", cover: !whole });
  const price = quick.comingSoon ? getCopy(design, "comingSoonBadge") : !quick.inStock ? getCopy(design, "soldOutLabel") : null;
  return (
    <div {...attrs} className="fm-card fm-wall-product group" data-large={cell?.down === 2 && cell.across > 1 ? "" : undefined} style={wallCellStyle(cell)}>
      <a href={href} aria-label={label} onClick={onOpen} className="fm-wall-link" />
      <div className={`fm-wall-photo${whole ? " fm-wall-whole" : ""}`}>
        <img src={photo?.url || placeholderImage(design, product)} {...photoSrcSet(photo, sizes)} alt={product.title || ""} loading={eager ? "eager" : "lazy"} decoding="async" style={framingStyle(photo)} />
        <PhotoToneDefs photo={photo} />
        {second && <CardHoverPhoto photo={second} sizes={sizes} className={`${whole ? "object-contain" : "object-cover"} transition-opacity duration-500 motion-reduce:transition-none`} />}
      </div>
      <div className="fm-wall-strip">
        <h3 className="fm-card-title">{product.title}</h3>
        {price ? <p className="fm-card-price-wrap">{price}</p> : showPrice && (
          <p className="fm-card-price-wrap" translate="no">{showsSale(product) && <span className="fm-card-price-old line-through">{formatBookPrice(product, true)}</span>}<span className="fm-card-price">{formatBookPrice(product)}</span></p>
        )}
      </div>
    </div>
  );
}

export function ProductWallSection({ settings, products, allProducts, design, hrefOf, linkHref, onOpen, follow, viewLabel, headStyle, background, spacing, attrsOf, standIn }: {
  settings: any; products: any[]; allProducts: any[]; design: any; hrefOf: (product: any) => string | undefined; linkHref: (url: string) => string | undefined;
  onOpen: (product: any) => void; follow: (e: any, go: () => void) => void; viewLabel: (title: string) => string; headStyle: CSSProperties; background: CSSProperties; spacing: CSSProperties;
  attrsOf: (product: any, index: number) => Record<string, any>; standIn?: ReactNode;
}) {
  const [picked, setPicked] = useState("");
  const pick = useMemo(() => (settings.showBar !== false && settings.showPick !== false ? wallPick(products, settings.pickName) : null), [products, settings.showBar, settings.showPick, settings.pickName]);
  const on = pick?.values.some((v) => v.key === picked) ? picked : "";
  const limit = Math.max(1, Math.min(24, settings.productLimit ?? 12));
  const shown = (pick && on ? products.filter((b) => matchesOptions(b, { [pick.key]: [on] })) : products).slice(0, limit);
  const categories: any[] = shopFilterBarCategories(design?.categories || []).filter((c) => (typeof c === "string" ? c : c?.name));
  const counts = design?.shopFilterBarCounts === true;
  const held = categories.map((c) => { const name = typeof c === "string" ? c : c.name; return { name, count: getFilteredItems(allProducts || [], c, new Date().toISOString(), design?.categories || []).length }; });
  // A shelf with nothing on it yet would send a shopper to an empty page.
  const shelves = held.some((c) => c.count) ? held.filter((c) => c.count) : held;
  const items: WallBarItem[] = settings.showBar === false || !shelves.length ? [] : [
    { key: "all", label: getCopy(design, "catalogAllCategories"), count: counts ? getPublishedBooks(allProducts || []).length : undefined, href: linkHref("/collections/all"), current: true },
    ...shelves.map((c) => ({ key: c.name, label: c.name, count: counts ? c.count : undefined, href: linkHref(`/collections/${slugify(c.name)}`) })),
  ];
  const words = Boolean(settings.title || settings.note);
  const at = wallWordsAt(shown.length, settings.wordsAfter);
  const cells = wallCells(shown.length + (words ? 1 : 0), settings.firstLarge !== false && at !== 0, settings.columnsDesktop ?? 4, settings.columnsMobile ?? 2);
  const wordCell = words ? <WallWords key="words" cell={cells[at]} title={settings.title || ""} note={settings.note} linkText={settings.linkText} linkHref={settings.linkText ? linkHref(settings.linkUrl || "/collections/all") : undefined} editable={!settings.__standIn} headStyle={headStyle} /> : null;
  return (
    <section style={background}>
      <div className="fm-wall-in" data-studio-spacing="" style={spacing}>
        <WallBar label={getCopy(design, "filterBarAria")} items={items} pick={pick} picked={on ? [on] : []} onPick={(key) => setPicked(key === on ? "" : key)} target="style:catalog|menus:categories" studioLabel="Bar above the wall" />
        {standIn}
        <div className="fm-wall" style={{ "--wall-cols": Math.max(2, Math.min(6, settings.columnsDesktop ?? 4)) } as CSSProperties}>
          {at === 0 && wordCell}
          {shown.map((product, i) => {
            const cell = cells[i + (words && i >= at ? 1 : 0)];
            return [
              <WallProduct key={product.id || i} product={product} design={design} cell={cell} href={hrefOf(product)} onOpen={(e) => follow(e, () => onOpen(product))} showPrice={settings.showPrices !== false} eager={settings.__nearTop && i < 3} attrs={attrsOf(product, i)} label={viewLabel(product.title)} />,
              i + 1 === at ? wordCell : null,
            ];
          })}
        </div>
      </div>
    </section>
  );
}
