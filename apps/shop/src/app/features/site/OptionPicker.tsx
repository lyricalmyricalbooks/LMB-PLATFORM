// Option buttons on the product page (plan 10.2): one row of choices per option (Size, Colour), for a product saved
// with options (src/shared/productOptions.ts `usesOptionPicker`). Studio › Style › Book page · buy box & details
// › Option style: "buttons" (text buttons), "swatches" (colour options as dots: the owner's own colour or fabric photo,
// else a colour guessed from the name; other options stay buttons) or "dropdown" (one list per option).
import { getCopy } from "./storeCopy";
import { photoChoice, photoOption } from "../../../shared/productOptions";
import { smallPhotoUrl } from "./photoSources";
import { isSwatchOptionName, swatchFor } from "./colorSwatches";
import { productOptions, valueAvailable, valueMade, type OptionPicks } from "../../../shared/productOptions";

/** A variant can be bought when it has copies, or takes orders while out (back-order). */
export const variantBuyable = (v: any): boolean => Number(v?.stockLevel ?? v?.stock ?? 0) > 0 || !!v?.onBackorder;

export function OptionPicker({ design, product, picks, onPick, error, align }: {
  design: any;
  product: any;
  picks: OptionPicks;
  onPick: (optionName: string, value: string) => void;
  error?: string;
  align: "start" | "center";
}) {
  // A value no made combination has (a colour the shop doesn't make in any size) is left out, not shown as sold out.
  const options = productOptions(product).map((o) => ({ ...o, values: o.values.filter((v) => valueMade(product, o.name, v)) })).filter((o) => o.values.length);
  const useSwatches = design?.pdpSwatchStyle === "swatches";
  const useDropdown = design?.pdpSwatchStyle === "dropdown";
  return (
    <div className={`flex flex-col gap-4 w-full ${align === "center" ? "items-center" : "items-start"}`}>
      {options.map((option, i) => {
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
            <span id={labelId} className={asPhotos ? "sr-only" : "fm-pdp-meta"}>
              {option.name}{picks[option.name] ? `: ${picks[option.name]}` : ""}
            </span>
            <div role="group" aria-labelledby={labelId} className={`flex flex-wrap gap-2 ${align === "center" ? "justify-center" : "justify-start"}`}>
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
                    aria-label={open ? value : `${value} · ${getCopy(design, "pdpEditionSoldOut")}`}
                    data-soldout={!open}
                    className="fm-pdp-chip"
                  >
                    {value}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
      {error && <span id="pdp-edition-error" role="alert" className="fm-pdp-meta" style={{ color: "var(--danger)" }}>{error}</span>}
    </div>
  );
}
