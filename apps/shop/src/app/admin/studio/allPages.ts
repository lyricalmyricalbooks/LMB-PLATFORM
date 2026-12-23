// What All pages shows (designer step 3, 23 December 2026): every page of the website as one card, grouped by where a
// shopper meets it, with what is waiting to be published. Pure.
import { getSections } from "./studioModel";
import type { PickerOption } from "./templatePicker";

export type PageStatus = "changed" | "look" | "hidden" | "live";
export type PageCard = { id: string; label: string; option: PickerOption; templateId: string; pageSlug?: string; status: PageStatus };
export type PageGroup = { id: "menu" | "product" | "pages" | "other"; label: string; cards: PageCard[] };

type Template = { id: string; label: string; pageSlug?: string };
type Page = { slug: string; title?: string; status?: string; showInNav?: boolean };

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const isProduct = (id: string) => /^(productPage|collectionPage)(~|$)/.test(id);

export function allPages(input: {
  templates: Template[]; options: PickerOption[]; pages: Page[]; draft: any; live: any; productSlug?: string; collectionSlug?: string;
}): PageGroup[] {
  const { templates, options, pages, draft, live } = input;
  // Anything no page owns (colours, fonts, the menu) shows on every page.
  const own = new Set(templates.flatMap(t => [t.id, t.id.split("~")[0]]).concat("pageSections", "templates", "altTemplates"));
  const lookChanged = [...new Set([...Object.keys(draft || {}), ...Object.keys(live || {})])].some(k => !own.has(k) && !same(draft?.[k], live?.[k]));
  const status = (t: Template, page?: Page): PageStatus => {
    if (page && page.status === "draft") return "hidden";
    const target = { kind: "template", id: t.id } as const;
    if (!same(getSections(draft, target), getSections(live, target)) || !same(draft?.[t.id], live?.[t.id])) return "changed";
    return lookChanged ? "look" : "live";
  };
  const optionFor = (t: Template) => options.find(o => o.templateId === t.id && (!o.productSlug || o.productSlug === input.productSlug) && (!o.collectionSlug || o.collectionSlug === input.collectionSlug)) || options.find(o => o.templateId === t.id);
  const groups: Record<PageGroup["id"], PageCard[]> = { menu: [], product: [], pages: [], other: [] };
  for (const t of templates) {
    // The shared layout of custom pages is a setting, not a page: it is found by searching.
    const option = t.id === "page" ? undefined : optionFor(t);
    if (!option) continue;
    const page = t.pageSlug ? pages.find(p => p.slug === t.pageSlug) : undefined;
    const group = isProduct(t.id) ? "product" : t.id === "heroPage" || t.id === "storefront" || page?.showInNav ? "menu" : t.pageSlug ? "pages" : "other";
    groups[group].push({ id: t.id, label: page?.title || t.label, option, templateId: t.id, pageSlug: t.pageSlug, status: status(t, page) });
  }
  const labels: Record<PageGroup["id"], string> = { menu: "In your menu", product: "Used by every product", pages: "Not in your menu", other: "Your shop also has" };
  return (["menu", "product", "pages", "other"] as const).map(id => ({ id, label: labels[id], cards: groups[id] })).filter(g => g.cards.length || g.id === "product");
}

export const STATUS_WORDS: Record<PageStatus, string> = { changed: "Changes not published", look: "New look not published", hidden: "Not published", live: "Published" };
