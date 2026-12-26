// One search matcher for the search pop-up and the shop-page search box.
// Every typed word must match (any order), accents and case are ignored, every alphabet counts, ISBNs match with or
// without hyphens, and a long word may be one letter off ("hobbbit" still finds "hobbit").

type Book = any;

export const normalizeSearch = (s: unknown): string =>
  String(s ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .normalize("NFC")
    .toLowerCase()
    .replace(/œ/g, "oe").replace(/æ/g, "ae").replace(/ß/g, "ss").replace(/ø/g, "o").replace(/ł/g, "l")
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .trim();

interface Fields { codes: string[]; variants: { id: string; codes: string[]; text: string }[]; title: string; subtitle: string; author: string; tags: string; other: string; digits: string; words: string[] }
const cache = new WeakMap<Book, Fields>();

function codesOf(item: Book): string[] {
  return [item.sku, item.isbn, item.barcode].map(v => normalizeSearch(v).replace(/ /g, "")).filter(Boolean);
}

/** Only a unique, exact code can select an option for the shopper. */
export function searchVariantId(book: Book, query: string): string | null {
  const code = normalizeSearch(query).replace(/ /g, "");
  if (!code) return null;
  const hits = fieldsOf(book).variants.filter(v => v.codes.includes(code));
  return hits.length === 1 && hits[0].id ? hits[0].id : null;
}

function fieldsOf(book: Book): Fields {
  let f = cache.get(book);
  if (f) return f;
  const title = normalizeSearch(book.title);
  const subtitle = normalizeSearch(book.subtitle);
  const author = normalizeSearch(book.authorName);
  // Ready-made details (products round two, step 3) count like tags: "linen" finds a shirt whose fabric is linen.
  const details = book.kindFacets && typeof book.kindFacets === "object"
    ? Object.values(book.kindFacets as Record<string, any>).flatMap((f) => (Array.isArray(f?.values) ? f.values.map((v: any) => (Array.isArray(v) ? v[1] : "")) : []))
    : [];
  const tags = normalizeSearch([...(book.categories || []), ...(book.genres || []), ...(book.tags || []), ...details].join(" "));
  const other = normalizeSearch([book.publisher, book.series, book.isbn, book.sku].filter(Boolean).join(" "));
  const digits = String(book.isbn ?? "").replace(/\D/g, "");
  const words = [...new Set(`${title} ${subtitle} ${author}`.split(" ").filter(Boolean))];
  const variants = (Array.isArray(book.variants) ? book.variants : []).filter((v: Book) => v && !v.notMade).map((v: Book) => ({
    id: String(v.id ?? ""), codes: codesOf(v), text: normalizeSearch([v.name, v.format, v.sku, v.isbn, ...Object.values(v.options || {})].join(" ")),
  }));
  f = { variants, codes: codesOf(book), title, subtitle, author, tags, other, digits, words };
  cache.set(book, f);
  return f;
}

// True when a and b differ by at most one inserted, deleted, changed or swapped letter.
function withinOneEdit(a: string, b: string): boolean {
  if (a === b) return true;
  const la = a.length, lb = b.length;
  if (Math.abs(la - lb) > 1) return false;
  let i = 0;
  while (i < la && i < lb && a[i] === b[i]) i++;
  if (la === lb) {
    if (a.slice(i + 1) === b.slice(i + 1)) return true;
    return a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2);
  }
  return la > lb ? a.slice(i + 1) === b.slice(i) : b.slice(i + 1) === a.slice(i);
}

function tokenScore(f: Fields, t: string, isDigits: boolean): number {
  if (isDigits && t.length >= 4 && f.digits.includes(t)) return 70;
  if (f.title.startsWith(t)) return 100;
  if (f.title.split(" ").some(w => w.startsWith(t))) return 85;
  if (f.title.includes(t)) return 75;
  if (f.subtitle.includes(t)) return 60;
  if (f.author.includes(t)) return 50;
  if (f.tags.includes(t)) return 30;
  if (f.other.includes(t)) return 25;
  if (t.length >= 5 && f.words.some(w => w.length >= 4 && (withinOneEdit(w, t) || withinOneEdit(w.slice(0, t.length), t)))) return 15;
  return 0;
}

/** 0 = no match. Higher = better. Every word in the query has to match somewhere. */
export function searchScore(book: Book, query: string): number {
  const q = normalizeSearch(query);
  if (!q) return 0;
  const f = fieldsOf(book);
  const compact = q.replace(/ /g, "");
  if (f.codes.includes(compact) || f.variants.some(v => v.codes.includes(compact))) return 150;
  const tokens = q.split(" ");
  const scores = tokens.map(t => tokenScore(f, t, /^\d+$/.test(t)));
  const missing = tokens.filter((_, i) => !scores[i]);
  // All option-specific terms must belong to a single combination.
  if (missing.length && !f.variants.some(v => missing.every(t => v.text.includes(t)))) return 0;
  const avg = scores.reduce((total, score) => total + (score || 30), 0) / tokens.length;
  // A phrase that is the start of the title, or the whole title, ranks above scattered words.
  return avg + (f.title.startsWith(q) ? 20 : 0) + (f.title === q ? 20 : 0);
}

export function matchesSearch(book: Book, query: string): boolean {
  return !normalizeSearch(query) || searchScore(book, query) > 0;
}
