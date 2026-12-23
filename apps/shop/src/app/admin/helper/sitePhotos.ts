// Photos without a description beyond the products (platform search plan, stage 1): the website's own parts and the
// photos inside pages and posts. Pure: helper/chat.ts looks at them and functions/shopDo/products.js writes the words.
import { describedAlt } from "../../features/site/photoAlt";
import { photosOf, type PhotoSchema } from "../studio/canvasPhoto";
import { MAX_BLOCK_DEPTH } from "../studio/studioModel";
import { SECTION_GROUP_KEYS } from "../../features/site/sectionGroups";

/** Where the photo is, as the server takes it, with what tells the AI about it. */
export type PlacedPhoto = { url: string; on: string; label: string; place: string; words: string } & ({ at: string[]; photo: string; box: string } | { pageId: string });

/** Only photos the shop uploaded can be looked at (functions/aiWriter.js photoImageUrl); a starter's own come described. */
const uploaded = (url: string) => /^https:\/\/(firebasestorage|storage)\.googleapis\.com\//.test(url);
const plain = (value: unknown) => (typeof value === "string" ? value.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim() : "");
const wordsOf = (record: any) => ["title", "heading", "name", "subtitle", "body", "text", "description"].map((k) => plain(record?.[k])).filter(Boolean).join(". ").slice(0, 400);
const spaced = (type: string) => type.replace(/Section$/, "").replace(/([a-z])([A-Z])/g, "$1 $2");

/** The published design's photos with a place for a description and none written. */
export function designPhotos(design: any, schema: PhotoSchema): PlacedPhoto[] {
  const out: PlacedPhoto[] = [];
  const look = (record: any, fields: ReturnType<PhotoSchema["sectionFields"]>, at: string[], on: string, about: string) => {
    for (const p of photosOf(record, fields, "", null)) {
      if (!p.altKey || !uploaded(p.url)) continue;
      const alt = record[p.altKey];
      // A description filled in from a product or page (Studio's connected details) counts as written.
      if ((alt && typeof alt !== "string") || describedAlt(alt)) continue;
      out.push({ at, photo: p.key, box: p.altKey, url: p.url, on, label: p.label.replace(/ URL$/i, ""), place: `${p.label} in the part “${on}”`, words: wordsOf(record) || about });
    }
  };
  const blocks = (list: any, type: string, at: string[], on: string, about: string, depth = 0) => {
    if (!Array.isArray(list) || depth >= MAX_BLOCK_DEPTH) return;
    for (const block of list) {
      // A part shared between places is kept, and described, once.
      if (!block?.id || block.sharedBlockId) continue;
      const here = [...at, `#${block.id}`];
      look(block, schema.blockFields(type), here, on, about);
      blocks(block.children, type, [...here, "children"], on, about, depth + 1);
    }
  };
  const sections = (list: any, at: string[]) => {
    for (const s of Array.isArray(list) ? list : []) {
      if (!s?.id || s.visible === false || !s.settings) continue;
      const here = [...at, `#${s.id}`, "settings"], on = plain(s.settings.title || s.settings.heading).slice(0, 60) || s.label || spaced(String(s.type || "")), about = wordsOf(s.settings);
      look(s.settings, schema.sectionFields(s.type), here, on, about);
      const key = Array.isArray(s.settings[schema.blocksKey(s.type)]) ? schema.blocksKey(s.type) : "blocks";
      blocks(s.settings[key], s.type, [...here, key], on, about);
    }
  };
  for (const [key, value] of Object.entries(design || {}) as [string, any][]) {
    if ((SECTION_GROUP_KEYS as string[]).includes(key)) sections(value, [key]);
    else if (Array.isArray(value?.sections)) sections(value.sections, [key, "sections"]);
  }
  return out;
}

/** Photos in the words of published pages and posts, each address once a page. */
export function pagePhotos(pages: any[]): PlacedPhoto[] {
  return pages.filter((p) => p?.id && p.status === "published" && typeof p.body === "string" && p.body.includes("<img")).flatMap((page) => {
    const body = new DOMParser().parseFromString(page.body, "text/html"), seen = new Set<string>();
    return [...body.querySelectorAll("img")].flatMap((img): PlacedPhoto[] => {
      const url = img.getAttribute("src") || "";
      if (!uploaded(url) || seen.has(url) || describedAlt(img.getAttribute("alt"))) return [];
      seen.add(url);
      const near = plain(img.closest("p, figure, div")?.textContent) || plain(img.closest("p, figure")?.previousElementSibling?.textContent);
      return [{ pageId: String(page.id), url, on: plain(page.title) || "A page", label: "Photo", place: `${page.kind === "post" ? "A blog post" : "A page"} called “${plain(page.title)}”`, words: near.slice(0, 400) }];
    });
  });
}
