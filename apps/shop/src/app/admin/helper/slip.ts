// Lines read off a packing slip, matched to the shop's own products by name. Only a clear single match is used.
export type SlipLine = { name: string; qty: number };
export type StockChoice = { bookId: string; variantId: string | null; title: string; edition: string; now: number };
export type StockLine = SlipLine & Partial<StockChoice> & { /** The owner chose it, because the name didn't match. */ picked?: boolean };

const wordsOf = (value: unknown) => new Set(String(value ?? "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").split(/[^a-z0-9]+/).filter((w) => w.length > 1));

/** Every product, or colour and size of one, whose stock the shop counts. */
export function stockChoices(products: any[]): StockChoice[] {
  return products.filter((p) => p && p.status !== "archived" && p.trackInventory === true).flatMap((p) => {
    const variants = Array.isArray(p.variants) ? p.variants.filter(Boolean) : [];
    return variants.length
      ? variants.map((v: any) => ({ bookId: p.id, variantId: v.id, title: String(p.title || ""), edition: String(v.name ?? v.title ?? ""), now: Number(v.stockLevel ?? v.stock) || 0 }))
      : [{ bookId: p.id, variantId: null, title: String(p.title || ""), edition: "", now: Number(p.stockLevel) || 0 }];
  });
}

export function matchLines(lines: SlipLine[], products: any[]): StockLine[] {
  const choices = stockChoices(products);
  return lines.map((line) => {
    const said = wordsOf(line.name);
    let best: (typeof choices)[number] | null = null;
    let score = 0;
    let tied = false;
    for (const choice of choices) {
      const title = [...wordsOf(choice.title)];
      const all = [...title, ...wordsOf(choice.edition)];
      // Every word of the product's name has to be on the line.
      if (!title.length || !title.every((w) => said.has(w))) continue;
      const found = all.filter((w) => said.has(w)).length - (all.length - all.filter((w) => said.has(w)).length) / 10;
      if (found > score) { best = choice; score = found; tied = false; } else if (found === score) tied = true;
    }
    return best && !tied ? { ...line, ...best } : { ...line };
  });
}
