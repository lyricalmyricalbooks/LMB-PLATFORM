import { extractCardSwatches } from "./colorSwatches";
import { getCopy } from "./storeCopy";

/**
 * Compact colour / finish / wood / glaze swatch dots rendered under a product card
 * when Studio › Style › Book cards in the shop grid › Show colour and finish swatches is on.
 */
export function CardSwatches({ product, design, centered = false }: { product: any; design: any; centered?: boolean }) {
  const group = extractCardSwatches(product, 5);
  if (!group) return null;
  return (
    <div
      className={`fm-card-swatches mt-2 flex flex-wrap items-center gap-1.5 ${centered ? "justify-center" : ""}`}
      role="group"
      aria-label={getCopy(design, "cardSwatchesAria", { option: group.optionName })}
    >
      {group.values.map((v) => (
        <span
          key={v.label}
          role="img"
          title={v.label}
          aria-label={v.label}
          className="inline-block w-3.5 h-3.5 rounded-full shrink-0"
          style={{
            backgroundColor: v.color,
            // A fabric photo the owner picked (sizes and colours plan step 4) fills the dot.
            ...(v.image ? { backgroundImage: `url("${v.image.replace(/"/g, "%22")}")`, backgroundSize: "cover", backgroundPosition: "center" } : {}),
            border: "1px solid rgba(var(--fg-rgb, 255, 255, 255), 0.35)",
          }}
        />
      ))}
      {group.overflow > 0 && (
        <span className="text-[10px] leading-none opacity-70" style={{ color: "var(--muted, currentColor)" }}>
          {getCopy(design, "cardSwatchesMore", { count: group.overflow })}
        </span>
      )}
    </div>
  );
}
