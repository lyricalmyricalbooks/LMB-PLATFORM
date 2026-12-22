// The owner's own pieces among the products (Studio › Shop page › Products › Add a piece): a short note, a note that folds
// out and a line. Their words can be connected to the open category, like a section's.
import { resolveDynamicSettings } from "../features/site/dynamicSources";
import type { ShopPiece } from "../features/site/shopPieces";

export function ShopNote({ piece, category, preview }: { piece: ShopPiece; category?: any; preview?: boolean }) {
  const resolved = resolveDynamicSettings(piece.settings || {}, { category }, { preview });
  if (resolved.hidden) return null;
  const v = resolved.settings as Record<string, any>;
  const text = (key: string) => (typeof v[key] === "string" ? v[key].trim() : "");
  if (piece.type === "divider") return <hr className="fm-shop-line my-8 w-full border-0 border-t border-current opacity-20" />;
  if (piece.type === "text") {
    return text("text") || text("bold") ? (
      <p data-box={v.box ? "on" : undefined} style={v.box ? { background: "rgba(var(--fg-rgb), .06)", borderRadius: "var(--rp-card-radius, 0px)" } : undefined}
        className={`fm-shop-note my-6 w-full max-w-3xl text-sm leading-relaxed whitespace-pre-line md:text-base${v.box ? " px-4 py-3" : ""}`}>
        {text("bold") && <strong className="font-semibold">{text("bold")}{text("text") ? " " : ""}</strong>}{text("text")}
      </p>
    ) : null;
  }
  return text("heading") ? (
    <details className="fm-shop-note my-6 w-full max-w-3xl">
      <summary className="cursor-pointer py-1 text-sm font-semibold md:text-base">{text("heading")}</summary>
      {text("body") && <p className="mt-2 text-sm leading-relaxed whitespace-pre-line md:text-base">{text("body")}</p>}
    </details>
  ) : null;
}
