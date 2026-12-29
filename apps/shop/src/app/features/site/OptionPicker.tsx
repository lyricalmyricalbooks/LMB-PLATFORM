// Option buttons on the product page (plan 10.2): one row of choices per option (Size, Colour), for a product saved
// with options (src/shared/productOptions.ts `usesOptionPicker`). Studio › Style › Book page · buy box & details
// › Option style: "buttons" (text buttons), "swatches" (colour options as dots: the owner's own colour or fabric photo,
// else a colour guessed from the name; other options stay buttons) or "dropdown" (one list per option).
import { useState, type CSSProperties, type ReactNode } from "react";
import { getCopy } from "./storeCopy";
import { photoChoice, photoOption } from "../../../shared/productOptions";
import { smallPhotoUrl } from "./photoSources";
import { isSwatchOptionName, swatchFor } from "./colorSwatches";
import { findVariant, productOptions, valueAvailable, valueMade, type OptionPicks } from "../../../shared/productOptions";

/** A variant can be bought when it has copies, or takes orders while out (back-order). */
export const variantBuyable = (v: any): boolean => Number(v?.stockLevel ?? v?.stock ?? 0) > 0 || !!v?.onBackorder;

/** The row of choices: as they fit, in even columns (`pdpChipColumns`) or one per line with its price (`pdpChipRows`). */
export const choiceRow = (design: any, align: "start" | "center", words: string[] = []): { className: string; style?: Record<string, string> } => {
  if (design?.pdpChipRows === true) return { className: "fm-pdp-choice-rows" };
  // Long names get wider columns, so a word never runs out of its box ("Natural" fits five to a row, "Midnight blue" three).
  const longest = Math.max(0, ...words.map((w) => w.length));
  const cols = Math.min(longest > 14 ? 2 : longest > 8 ? 3 : 8, Math.round(Number(design?.pdpChipColumns) || 0));
  return cols > 1 ? { className: "fm-pdp-choice-cols", style: { gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` } }
    : { className: `flex flex-wrap gap-2 ${align === "center" ? "justify-center" : "justify-start"}` };
};

/** "Panels" page: every choice an equal cell of one wide row, sized so its longest word fits (productPageStyle.ts). */
export const choiceCells = (words: string[]): { className: string; style: Record<string, string | number> } => {
  const n = words.length, longest = Math.max(1, ...words.flatMap((w) => w.split(/\s+/).map((x) => Array.from(x).length)));
  const across = (most: number) => (n <= most ? n : n <= most * 2 ? Math.ceil(n / 2) : most);
  return { className: "fm-pn-cells", style: { "--n": across(longest > 7 ? 5 : 8), "--n-phone": across(longest > 6 ? 2 : longest > 4 ? 3 : 5), "--word": longest } };
};

export function OptionPicker({ design, product, picks, onPick, error, align, priceOf, sizeGuide, part }: {
  design: any;
  product: any;
  picks: OptionPicks;
  onPick: (optionName: string, value: string) => void;
  error?: string;
  align: "start" | "center";
  /** The price of one choice, shown beside it when each choice has a line of its own. */
  priceOf?: (variant: any) => string;
  /** The product's size guide, opened from a link beside its sizes (`pdpSizeLink`). */
  sizeGuide?: ReactNode;
  /** "Panels" page: colours (and the size guide) stand beside the photo, every other choice in the wide row under it. */
  part?: "swatches" | "cells";
}) {
  const [guideOpen, setGuideOpen] = useState(false);
  const heads = design?.pdpChoiceHeads === true;
  // One per line: the button's own words, price included, are its name for a screen reader.
  const rows = design?.pdpChipRows === true;
  // A value no made combination has (a colour the shop doesn't make in any size) is left out, not shown as sold out.
  const options = productOptions(product).map((o) => ({ ...o, values: o.values.filter((v) => valueMade(product, o.name, v)) })).filter((o) => o.values.length);
  const useSwatches = design?.pdpSwatchStyle === "swatches";
  const useDropdown = design?.pdpSwatchStyle === "dropdown";
  // The link sits on the option called Size, else on the first one that isn't a colour.
  const sized = design?.pdpSizeLink === true && sizeGuide ? (options.find((o) => /^(size|waist|taille|tour de taille|größe|talla)$/i.test(o.name)) || options.find((o) => !isSwatchOptionName(o.name)))?.name : "";
  const dots = (option: { name: string; values: string[] }) => useSwatches && isSwatchOptionName(option.name) && option.values.every((v) => swatchFor(product, option.name, v) !== null);
  const drawn = part ? options.filter((o) => dots(o) === (part === "swatches")) : options;
  if (part === "swatches" && !drawn.length && !sized) return null;
  if (part === "cells") return drawn.length || error ? (
    <div className="fm-pn-options" data-rows={drawn.length > 1 ? "" : undefined} style={{ "--count": drawn[0]?.values.length || 1 } as CSSProperties}>
      {drawn.map((option, i) => {
        const labelId = `pdp-cells-${i}-label`, name = <span id={labelId} className={drawn.length > 1 ? "fm-pn-label" : "sr-only"}>{option.name}</span>;
        if (useDropdown) return (
          <div key={option.name} className="fm-pn-option">{name}
            <select className="fm-pdp-select" aria-labelledby={labelId} value={picks[option.name] || ""} onChange={(e) => { if (e.target.value) onPick(option.name, e.target.value); }}>
              <option value="" disabled>{getCopy(design, "pdpOptionChoose", { option: option.name })}</option>
              {option.values.map((value) => <option key={value} value={value}>{valueAvailable(product, picks, option.name, value, variantBuyable) ? value : `${value} · ${getCopy(design, "pdpEditionSoldOut")}`}</option>)}
            </select>
          </div>
        );
        return (
          <div key={option.name} className="fm-pn-option">{name}
            <div role="group" aria-labelledby={labelId} {...choiceCells(option.values)}>
              {option.values.map((value) => {
                const open = valueAvailable(product, picks, option.name, value, variantBuyable);
                return <button key={value} type="button" onClick={() => onPick(option.name, value)} aria-pressed={picks[option.name] === value} aria-label={open ? value : `${value} · ${getCopy(design, "pdpEditionSoldOut")}`} data-soldout={!open} className="fm-pdp-chip"><span>{value}</span></button>;
              })}
            </div>
          </div>
        );
      })}
      {error && <span id="pdp-edition-error" role="alert" className="fm-pn-error">{error}</span>}
    </div>
  ) : null;
  const guideLink = part === "swatches" && sized && !drawn.some((o) => o.name === sized);
  return (
    <div className={`flex flex-col gap-4 w-full ${align === "center" ? "items-center" : "items-start"}`}>
      {drawn.map((option, i) => {
        const labelId = `pdp-option-${i}-label`;
        const swatchColors = useSwatches && isSwatchOptionName(option.name)
          ? option.values.map((v) => ({ value: v, dot: swatchFor(product, option.name, v) }))
          : null;
        const asSwatches = !!swatchColors && swatchColors.every((s) => s.dot !== null);
        // "photos": each choice of the option the photos belong to is its own small photo with the name under it.
        const choicePhotos = design?.pdpSwatchStyle === "photos" && photoOption(product)?.name === option.name
          ? option.values.map((v) => { const own = (product.photos || []).find((ph: any) => photoChoice(ph) === v); return own ? smallPhotoUrl(own, 240) : ""; }) : null;
        const asPhotos = !!choicePhotos && choicePhotos.every(Boolean);
        if (useDropdown) {
          const selectId = `pdp-option-${i}-select`;
          return (
            <div key={option.name} className={`flex flex-col gap-2.5 w-full ${align === "center" ? "items-center" : "items-start"}`}>
              <label htmlFor={selectId} id={labelId} className="fm-pdp-meta">{option.name}</label>
              <select id={selectId} className="fm-pdp-select" value={picks[option.name] || ""}
                onChange={(e) => { if (e.target.value) onPick(option.name, e.target.value); }}>
                <option value="" disabled>{getCopy(design, "pdpOptionChoose", { option: option.name })}</option>
                {option.values.map((value) => {
                  const open = valueAvailable(product, picks, option.name, value, variantBuyable);
                  return <option key={value} value={value}>{open ? value : `${value} · ${getCopy(design, "pdpEditionSoldOut")}`}</option>;
                })}
              </select>
            </div>
          );
        }
        return (
          <div key={option.name} className={`flex flex-col gap-2.5 w-full ${align === "center" ? "items-center" : "items-start"}`}>
            {(() => {
              const link = sized === option.name && <button type="button" className="fm-pdp-size-link" aria-expanded={guideOpen} aria-controls={`pdp-option-${i}-guide`} onClick={() => setGuideOpen((o) => !o)}>{getCopy(design, "tabSizeGuide")}</button>;
              if (!heads) return <>
                <span id={labelId} className={asPhotos || design?.pdpChoiceNames === false ? "sr-only" : "fm-pdp-meta"}>
                  {option.name}{picks[option.name] ? `: ${picks[option.name]}` : ""}
                </span>
                {link}
              </>;
              return <div className="fm-pdp-choice-head"><span id={labelId} className="fm-pdp-meta">{option.name}</span>{link || (asPhotos || asSwatches) && picks[option.name] && <span className="fm-pdp-choice-picked">{picks[option.name]}</span>}</div>;
            })()}
            {sized === option.name && guideOpen && <div id={`pdp-option-${i}-guide`} className="fm-pdp-size-guide">{sizeGuide}</div>}
            <div role="group" aria-labelledby={labelId} {...(asPhotos || asSwatches ? choiceRow({}, align) : choiceRow(design, align, option.values))}>
              {option.values.map((value, idx) => {
                const open = valueAvailable(product, picks, option.name, value, variantBuyable);
                const selected = picks[option.name] === value;
                if (asSwatches) {
                  const dot = swatchColors![idx].dot!;
                  return (
                    <button
                      key={value}
                      type="button"
                      onClick={() => onPick(option.name, value)}
                      aria-pressed={selected}
                      aria-label={open ? value : `${value} · ${getCopy(design, "pdpEditionSoldOut")}`}
                      title={value}
                      data-soldout={!open}
                      data-swatch={value}
                      className="fm-pdp-swatch relative w-9 h-9 rounded-full p-1 flex items-center justify-center transition-transform"
                      style={{
                        borderRadius: "var(--pdp-swatch-radius, 9999px)",
                        border: selected
                          ? "2px solid rgb(var(--fg-rgb, 255, 255, 255))"
                          : "1px solid rgba(var(--border-rgb, 255, 255, 255), 0.45)",
                        opacity: open ? 1 : 0.45,
                      }}
                    >
                      <span
                        className="w-full h-full rounded-full block"
                        style={{
                          borderRadius: "var(--pdp-swatch-radius, 9999px)",
                          backgroundColor: dot.color,
                          ...(dot.image ? { backgroundImage: `url("${dot.image.replace(/"/g, "%22")}")`, backgroundSize: "cover", backgroundPosition: "center" } : {}),
                          border: "1px solid rgba(var(--fg-rgb, 255, 255, 255), 0.2)",
                        }}
                      />
                    </button>
                  );
                }
                if (asPhotos) return (
                  <button key={value} type="button" onClick={() => onPick(option.name, value)} aria-pressed={selected} data-soldout={!open}
                    aria-label={open ? value : `${value} · ${getCopy(design, "pdpEditionSoldOut")}`} className="fm-pdp-choice-photo">
                    <img src={choicePhotos![idx]} alt="" loading="lazy" decoding="async" /><span>{value}</span>
                  </button>
                );
                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => onPick(option.name, value)}
                    aria-pressed={selected}
                    aria-label={rows ? undefined : open ? value : `${value} · ${getCopy(design, "pdpEditionSoldOut")}`}
                    data-soldout={!open}
                    className="fm-pdp-chip"
                  >
                    {rows ? <><span>{value}{!open && <span className="sr-only"> · {getCopy(design, "pdpEditionSoldOut")}</span>}</span>{priceOf && design?.pdpChipShowPrice !== false && options.length === 1 && <>{" "}<span translate="no">{priceOf(findVariant(product, { [option.name]: value }))}</span></>}</> : value}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
      {guideLink && <>
        <button type="button" className="fm-pdp-size-link" aria-expanded={guideOpen} aria-controls="pdp-size-guide" onClick={() => setGuideOpen((o) => !o)}>{getCopy(design, "tabSizeGuide")}</button>
        {guideOpen && <div id="pdp-size-guide" className="fm-pdp-size-guide">{sizeGuide}</div>}
      </>}
      {error && !part && <span id="pdp-edition-error" role="alert" className="fm-pdp-meta" style={{ color: "var(--danger)" }}>{error}</span>}
    </div>
  );
}
