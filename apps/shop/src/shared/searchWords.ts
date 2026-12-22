// The words Google and a link preview show for a product or page, and what can be written for them from the shop's own
// words. One copy for the shop, its admin, the Search check (searchCheck.ts) and the shop's helper on the server. Pure.
import { descriptionPlainText } from "./descriptionText";

type Words = Record<string, any>;

/** Search descriptions are plain text, even when catalog descriptions are rich HTML. */
export function searchText(value = ''): string {
  return value.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(amp|lt|gt|quot|apos|nbsp|#\d+|#x[\da-f]+);/gi, (_, entity) => {
      const named: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
      if (entity[0] !== '#') return named[entity.toLowerCase()] ?? '';
      const code = entity[1].toLowerCase() === 'x' ? parseInt(entity.slice(2), 16) : Number(entity.slice(1));
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    }).replace(/\s+/g, ' ').trim();
}

/** Shortens a search snippet at a word boundary (with an ellipsis) instead of mid-word. */
export function snippet(text: string, max = 160): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const space = cut.lastIndexOf(' ');
  return (space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s.,;:!?\-–—]+$/, '') + '…';
}

/** The opening whole sentences of `text` that fit in `max` characters; one long first sentence is
 *  cut on a word instead. Used by the search-listing auto-fill (pages and books). */
export function leadSentences(text: string, max = 160): string {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  let out = '';
  for (const sentence of clean.split(/(?<=[.!?])\s+/)) {
    const next = out ? `${out} ${sentence}` : sentence;
    if (next.length > max) break;
    out = next;
  }
  return out || snippet(clean, max);
}

/** The first of `candidates` whose finished tab title (`format`) fits in `max`; else the last (shortest)
 *  one, cut on a word only if it alone is longer than `max` (a title is never chopped just to fit the shop name). */
export function fittingTitle(candidates: string[], format: (title: string) => string = t => t, max = 60): string {
  const options = [...new Set(candidates.map(c => c.replace(/\s+/g, ' ').trim()).filter(Boolean))];
  const fit = options.find(c => format(c).length <= max);
  if (fit) return fit;
  return snippet(options[options.length - 1] || '', max);
}

/** A credit that names no single creator: "Various artists", "AA.VV.", "Autori vari", "Magazine x Press". */
const GROUP_CREDIT = /^(various|vari[eo]?\b|aa\.?\s*vv\.?|autori vari|artisti vari|multiple|anthology)|\s[x×]\s/i;

/** The people credited on a book, from the editor's "Author / contributors" box (`subtitle`), else the
 *  legacy `authorName`. Group credits ("Various artists", "A x B") name no person, so they give none. */
export function bookCreators(book: Words): string[] {
  const credit = searchText(book.subtitle) || searchText(book.authorName);
  if (!credit || GROUP_CREDIT.test(credit)) return [];
  return [...new Set(credit.split(/\s*(?:,|;|&|\s\+\s|\sand\s)\s*/i).map(name => name.trim()).filter(name => name.length > 1))].slice(0, 10);
}

/** Search title + description written from the book's own catalog facts (Books › edit › Search (SEO) ›
 *  Auto-fill from book). A book's custom search title is used exactly, so it carries the shop name itself
 *  when there is room ("Title by Author — Shop"). The description is the book description's opening
 *  sentences, or (with no description) a sentence of real facts: author, format, pages, publisher. */
export function autoBookSeo(book: Words, siteName = ''): { metaTitle: string; metaDescription: string } {
  const title = searchText(book.title);
  const author = searchText(book.authorName) || bookCreators(book).join(', ');
  const site = searchText(siteName);
  const byline = author ? `${title} by ${author}` : title;
  const metaTitle = !title ? '' : fittingTitle([
    site ? `${byline} — ${site}` : '', byline, site ? `${title} — ${site}` : '', title,
  ]);
  let metaDescription = leadSentences(searchText(descriptionPlainText(book.description)));
  if (!metaDescription && title) {
    const format = searchText(book.edition) || searchText(book.format);
    const pages = Math.floor(Number(book.pageCount));
    const facts = [format, pages > 0 ? `${pages} pages` : ''].filter(Boolean).join(', ');
    metaDescription = leadSentences([
      `${byline}.`,
      facts ? `${facts.charAt(0).toUpperCase()}${facts.slice(1)}.` : '',
      searchText(book.publisher) ? `Published by ${searchText(book.publisher)}.` : '',
    ].filter(Boolean).join(' '));
  }
  return { metaTitle, metaDescription };
}

export function bookMetadata(book: Words) {
  return {
    title: searchText(book.metaTitle) || searchText(book.title),
    exactTitle: !!searchText(book.metaTitle),
    description: searchText(book.metaDescription) || snippet(searchText(descriptionPlainText(book.description))),
    image: book.seoImage?.trim() || book.photos?.[0]?.url || '',
  };
}


const decodeEntities = (s: string) =>
  s.replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'");

export function pageBodyText(html: string): string {
  return decodeEntities(String(html || "").replace(/<(br|\/p|\/h[1-6]|\/li|\/blockquote)\b[^>]*>/gi, " ").replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ").trim();
}

/** Search title and description written from the page itself (Studio › Pages › Auto-fill from page).
 *  The title is the page title (the storefront adds the shop name around it, so `formatTitle` shortens it
 *  to fit 60 characters with the name); the description is the
 *  body's opening sentences (headings skipped unless the page has nothing else), ending on a whole
 *  sentence or word within 160 characters. */
export function autoSeo(page: { title?: string; body?: string }, formatTitle: (title: string) => string = (t) => t): { seoTitle: string; metaDescription: string } {
  const body = String(page.body || "");
  const text = pageBodyText(body.replace(/<h[1-6]\b[^>]*>[\s\S]*?<\/h[1-6]>/gi, " ")) || pageBodyText(body);
  return { seoTitle: fittingTitle([String(page.title || "")], formatTitle), metaDescription: leadSentences(text) };
}

/** Only the search fields this page leaves blank, filled from the page; {} when nothing would change. */
export function missingSeo(page: { title?: string; body?: string; seoTitle?: string; metaDescription?: string }, formatTitle?: (title: string) => string) {
  const auto = autoSeo(page, formatTitle);
  const patch: { seoTitle?: string; metaDescription?: string } = {};
  if (!String(page.seoTitle || "").trim() && auto.seoTitle) patch.seoTitle = auto.seoTitle;
  if (!String(page.metaDescription || "").trim() && auto.metaDescription) patch.metaDescription = auto.metaDescription;
  return patch;
}

/**
 * A photo's own description (Books › edit › Images), or "" when what is saved there is really a file name.
 * Imported photos carried their file names ("01", "IMG_9564", "preview_DL01130214", "libro (1) (1)") as alt text,
 * which tells shoppers using screen readers and Google Images nothing; those fall back to the shop's wording.
 */
export function describedAlt(value: unknown): string {
  const text = String(value ?? "").trim();
  if (!text) return "";
  return looksLikeFileName(text) ? "" : text;
}

/** One "word" (after dropping " (1)" copy counters) with a digit, underscore or file extension, or a bare number. */
export function looksLikeFileName(text: string): boolean {
  const core = text.trim().replace(/\s*\(\d+\)/g, "").trim();
  if (!core) return true;
  if (/\.(jpe?g|png|webp|gif|heic|tiff?|avif)$/i.test(core)) return true;
  if (/\s/.test(core)) return false;
  return /[\d_]/.test(core) || core.length <= 3 || /^(img|dsc|image|photo|foto|libro|scan|preview|copertina|cover)$/i.test(core);
}

export const PHOTO_VIEWS = [
  { id: "front", label: "Front", words: "from the front" },
  { id: "back", label: "Back", words: "from the back" },
  { id: "side", label: "Side", words: "from the side" },
  { id: "close", label: "Close up", words: "close up" },
  { id: "use", label: "In use", words: "in use" },
] as const;
export type PhotoView = (typeof PHOTO_VIEWS)[number]["id"];

const clean = (value: unknown) => String(value ?? "").replace(/\s+/g, " ").trim();

/** A colour as it reads mid-sentence: "Oat" → "oat", but "RAL 9005" or "OD Green" stay as typed. */
function colourWords(value: string): string {
  return /^[A-Z][a-z'’-]*(\s[A-Z]?[a-z'’-]+)*$/.test(value) ? value.toLocaleLowerCase() : value;
}

/** "Linen work shirt in red, from the back"; "" while the product has no name. */
export function startingAlt(title: unknown, choice?: string | null, view?: PhotoView | null): string {
  const name = clean(title);
  if (!name) return "";
  const colour = clean(choice);
  const words = PHOTO_VIEWS.find((v) => v.id === view)?.words;
  return `${name}${colour ? ` in ${colourWords(colour)}` : ""}${words ? `, ${words}` : ""}`;
}

/** How many sentences a plain description holds (a sentence ends with . ! or ? and has a few words). */
export function sentenceCount(text: string): number {
  return (searchText(text).match(/[^.!?]{12,}[.!?]+/g) || []).length;
}

/** No search summary written and a description shorter than two sentences: Google has little to show. */
export function missingSearchWords(book: any): boolean {
  if (String(book?.metaDescription || "").trim()) return false;
  return sentenceCount(descriptionPlainText(book?.description)) < 2;
}
