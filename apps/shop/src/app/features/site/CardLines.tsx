// Up to two quiet lines under a product card's name and price: its maker, size, material or format (Style › Product cards ›
// "First line under the name", 25 December 2026). Every card shows them the same way: product rows, the shop page, "Goes with".
import { cardCreator } from "./cardCreator";

export const CARD_LINES = ["", "creator", "size", "material", "format"] as const;
export type CardLine = (typeof CARD_LINES)[number];
export const CARD_LINE_OPTIONS: { value: CardLine; label: string }[] = [
  { value: "", label: "Nothing" },
  { value: "creator", label: "Author, artist or maker" },
  { value: "size", label: "Size" },
  { value: "material", label: "Material" },
  { value: "format", label: "Format" },
];

/** What each chosen line says for this product. An empty one leaves no gap. */
export function cardLines(design: any, product: any): string[] {
  const read = (line: unknown) => {
    switch (line) {
      case "creator": return cardCreator(product);
      case "size": return product?.dimensions;
      case "material": return product?.material;
      case "format": return product?.format;
      default: return "";
    }
  };
  return [design?.cardLine1, design?.cardLine2].map(line => String(read(line) ?? "").trim()).filter(Boolean);
}

export function CardLines({ design, product }: { design: any; product: any }) {
  const lines = cardLines(design, product);
  if (!lines.length) return null;
  return <div className="fm-card-lines" data-studio-target="style:products" data-studio-label="Lines under the name">
    {lines.map((line, i) => <p key={i}>{line}</p>)}
  </div>;
}
