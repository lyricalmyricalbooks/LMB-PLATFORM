// Pure rules behind the section inspector: which tab stays open between selections, how a block
// moves among its siblings, and the explicit per-device "hide" toggles. No React here, so they are tested.
import type { StudioBlock } from "./studioModel";

/** Which group of settings is open: "content" = only the common ones; the rest are the groups under More choices. */
export type InspectorTab = "content" | "words" | "details" | "background" | "letters" | "buttons" | "boxes" | "shape" | "move" | "layout" | "phones" | "visibility" | "order" | "reuse" | "code";
const TABS: InspectorTab[] = ["content", "words", "details", "background", "letters", "buttons", "boxes", "shape", "move", "layout", "phones", "visibility", "order", "reuse", "code"];

/** The settings owners change most, shown as soon as a section is picked. Everything else is under More choices. */
const COMMON_KEYS = new Set([
  "eyebrow", "title", "titleOverride", "accentWord", "headline", "sectionTitle", "sectionSubtitle", "subtitle", "subheadline", "tagline",
  "text", "body", "bodyOverride", "content", "html", "description", "quote", "quoteSource",
  "imageUrl", "sideImageUrl", "videoUrl", "logoUrl",
  "ctaText", "ctaUrl", "ctaLink", "buttonText", "buttonUrl", "buttonLabel", "linkText", "linkUrl",
  "source", "productSource", "manualSlugs", "productCategory", "productSlug", "productLimit", "columns", "columnsDesktop",
  "appId", "address", "countTo", "targetDate", "formName", "layout",
]);
/** What a part is about. The page can't be clicked for these, so they never wait under More choices. */
export const WHICH_KEYS = new Set(["source", "productSource", "manualSlugs", "productCategory", "productSlug", "appId", "address", "countTo", "targetDate", "formName", "html", "videoUrl"]);
/** At or under this many settings, a section shows them all: hiding two of five would only add a click. */
const SHOW_ALL_UP_TO = 5;

/** Splits a section's own fields into the common ones and the rest, each in the order they were written. */
export function splitCommon<T extends { key: string }>(fields: T[]): { common: T[]; rest: T[] } {
  if (fields.length <= SHOW_ALL_UP_TO) return { common: fields, rest: [] };
  const common = fields.filter(f => COMMON_KEYS.has(f.key));
  if (!common.length) return { common: fields, rest: [] };
  return { common, rest: fields.filter(f => !COMMON_KEYS.has(f.key)) };
}

/**
 * A setting that waits on another one is left out until it applies: the hand-picked books show only for "Books I pick",
 * the shop category only for "Books in a shop category". Sections without that choice always show them.
 */
export function appliesNow<T extends { key: string }>(field: T, fields: T[], settings: any): boolean {
  // A slideshow or video opening with light words over the photo has its own places and heights instead of the older ones.
  if (fields.some(f => f.key === "wordsLook")) {
    const lit = settings?.wordsLook === "photo";
    if (field.key === "wordsAt" || field.key === "height") return lit;
    if (field.key === "minHeight" || field.key === "textAlign" || field.key === "slideTextColor") return !lit;
  }
  if (field.key === "drawingUrl" || field.key === "drawingSize") return settings?.layout === "drawing";
  if ((field.key === "nameOn" || field.key === "tileGap") && fields.some(f => f.key === "photoShape")) return settings?.design === "wide";
  if (field.key === "photoShape") return settings?.design === "wide" || settings?.design === "cards";
  if (field.key === "pairWords" || field.key === "pairGap") return settings?.layout === "pair";
  const wants = field.key === "manualSlugs" ? "manual" : field.key === "productCategory" ? "category" : null;
  if (!wants || !fields.some(f => f.key === "productSource")) return true;
  return settings?.productSource === wants;
}

/**
 * The tab to show after the owner selects a section. It is kept when the new section is of the same
 * kind (so picking the next Hero while on Style stays on Style) and falls back to Content when the
 * kind changes or the remembered tab doesn't exist.
 */
export function tabAfterSelection(current: string, previousType: string | undefined, nextType: string): InspectorTab {
  if (previousType !== nextType) return "content";
  return TABS.includes(current as InspectorTab) ? current as InspectorTab : "content";
}

/** The list of blocks (top level or nested) that holds block `id`, or null. */
export function siblingsOf(blocks: StudioBlock[], id: string): StudioBlock[] | null {
  if ((blocks || []).some(b => b.id === id)) return blocks;
  for (const b of blocks || []) {
    const found = b.children?.length ? siblingsOf(b.children, id) : null;
    if (found) return found;
  }
  return null;
}

/** Whether block `id` can move up / down among the blocks beside it. */
export function blockMoveRoom(blocks: StudioBlock[], id: string): { up: boolean; down: boolean } {
  const list = siblingsOf(blocks, id);
  const i = list ? list.findIndex(b => b.id === id) : -1;
  return { up: i > 0, down: i >= 0 && !!list && i < list.length - 1 };
}

/** Reorder a placement without changing its group, children or shared content. */
export function positionBlock(blocks: StudioBlock[], id: string, to: number): StudioBlock[] {
  if (!Number.isInteger(to) || to < 0) return blocks;
  const from = blocks.findIndex(item => item.id === id);
  if (from >= 0) {
    if (from === to || to >= blocks.length) return blocks;
    const next = blocks.slice();
    next.splice(from, 1);
    next.splice(to, 0, blocks[from]);
    return next;
  }
  for (const [index, item] of blocks.entries()) {
    if (!item.children?.length) continue;
    const children = positionBlock(item.children, id, to);
    if (children === item.children) continue;
    const next = blocks.slice();
    next[index] = { ...item, children };
    return next;
  }
  return blocks;
}

export function moveBlockBy(blocks: StudioBlock[], id: string, direction: -1 | 1): StudioBlock[] {
  const list = siblingsOf(blocks, id);
  return list ? positionBlock(blocks, id, list.findIndex(b => b.id === id) + direction) : blocks;
}

/** The devices a block can be hidden on, in the order shown. Same keys the "responsive" overrides always used.
 *  The storefront's tablet rule is "up to tablet width" (`UP_TO.tablet`), so hiding on tablets hides on phones too. */
export const HIDE_DEVICES: { device: "mobile" | "tablet"; label: string }[] = [
  { device: "mobile", label: "Hide on phones" },
  { device: "tablet", label: "Hide on tablets and phones" },
];

/**
 * The block's `responsive` map with `hidden` switched for one device. It writes exactly what the old
 * "Hide at this size" box wrote (`responsive[device].hidden`, removed when off), whatever size is previewed.
 */
export function withDeviceHidden(responsive: Record<string, any> | undefined, device: "mobile" | "tablet", hidden: boolean) {
  return { ...(responsive || {}), [device]: { ...(responsive?.[device] || {}), hidden: hidden || undefined } };
}
