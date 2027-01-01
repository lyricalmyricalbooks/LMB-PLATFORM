// The green prompt under the page (designer step 4, 23 December 2026): the things that make a starter the owner's
// own, which are done, and what comes next. Pure; StudioYoursPrompt.tsx shows it and the Publish dialog names what is
// still the sample. A website that wasn't started from a starter has no list.
import { DEFAULT_SHOP_NAME, shopName } from "../../../shared/shopIdentity";
import { starterOf, wordsTile } from "./makeItYours";
import { presetSections, sampleSectionList } from "./presetContent";
import { getSections, type Section } from "./studioModel";

/** What the page is asked to click for the owner: words to type in, or a photo to change. */
export type YoursSpot = { kind: "name" } | { kind: "words" | "photo" | "part"; sectionId: string; field?: string; blockId?: string };
export type YoursItem = { id: "name" | "product" | "headline" | "photo" | "story" | "look"; what: string; done: boolean; spot?: YoursSpot };

const HOME = { kind: "template" as const, id: "heroPage" };
const STORY = /^(ImageWithText|StoryOrbit|RichText|TextContent)Section$/;
const SAMPLE_PHOTO = /(^|\/)(starters|samples)\/(art\/)?[^/]+\/((clear|drawn)\/)?[^/]+$/;
const own = (v: unknown) => typeof v === "string" && v.trim() !== "";
const same = (a: unknown, b: unknown) => String(a ?? "").trim() === String(b ?? "").trim();

type Photo = { key: string; url: string; blockId?: string };
/** The first photo a part shows: its own, else its first card's. */
function firstPhoto(section: Section | undefined): Photo | null {
  const settings = section?.settings || {};
  for (const key of ["imageUrl", "backgroundImage", "photoUrl"]) if (own(settings[key])) return { key, url: settings[key] };
  for (const list of Object.values(settings)) {
    if (!Array.isArray(list)) continue;
    const card = list.find(c => own(c?.imageUrl));
    if (card) return { key: "imageUrl", url: card.imageUrl, blockId: card.id };
  }
  return null;
}

/**
 * All of them, in order. `live` is the published design, or null when nothing was ever published: whatever the owner has
 * published is theirs, sample words included, so a shop that likes its starter's headline isn't asked about it again.
 */
export function yoursItems({ design, live, words = t => t, lookSeen, product, service }: {
  design: any; live: any; words?: (text: string) => string; lookSeen: boolean;
  /** Whether the shop has a product of its own; left out where there is nothing to add. */ product?: boolean;
  /** A shop of services adds a service instead. */ service?: boolean;
}): YoursItem[] {
  const starter = starterOf(design)?.theme;
  if (!starter) return [];
  const specs = presetSections(starter as any).heroPage || [];
  const home: Section[] = getSections(design, HOME), liveHome: Section[] = live ? getSections(live, HOME) : [];
  const openingOf = (list: Section[]) => list.slice(0, 3).find(s => s.type === specs[0]?.type);
  const opening = openingOf(home), liveOpening = openingOf(liveHome);
  // `sample: false` is the owner's own "Keep these words and pictures".
  const kept = opening?.sample === false;
  const items: YoursItem[] = [{
    id: "name", what: "your shop name", spot: { kind: "name" },
    done: !!live || shopName(design) !== DEFAULT_SHOP_NAME || [design?.logoUrl, design?.logoText, design?.wordmarkPrimary].some(own),
  }];
  if (product !== undefined) items.push({ id: "product", what: service ? "your first service" : "your first product", done: product });
  // An opening of tiles has no heading of its own: its headline is the first tile with words and no photo.
  // A big list may open with its line of words alone.
  const field = !own(specs[0]?.settings?.title) && specs[0]?.settings?.gridStyle === "rows" ? "note" : "title";
  const words0 = specs[0]?.settings?.[field], tiles = own(words0) ? null : wordsTile(specs[0]?.settings), tile = tiles && wordsTile(opening?.settings, tiles.key);
  const title = tiles ? tiles.card.title : words0, now = tiles ? tile?.card.title : opening?.settings?.[field];
  const liveNow = tiles ? wordsTile(liveOpening?.settings, tiles.key)?.card.title : liveOpening?.settings?.[field];
  if (opening && own(title) && (!tiles || tile)) items.push({
    id: "headline", what: "your headline", spot: { kind: "words", sectionId: opening.id, field, blockId: tile?.card.id },
    done: kept || !(same(now, title) || same(now, words(String(title)))) || (!!liveOpening && same(liveNow, now)),
  });
  const photo = firstPhoto(opening);
  if (opening && photo) items.push({
    id: "photo", what: "your opening photo", spot: { kind: "photo", sectionId: opening.id, field: photo.key, blockId: photo.blockId },
    done: kept || !SAMPLE_PHOTO.test(photo.url) || firstPhoto(liveOpening)?.url === photo.url,
  });
  const story = home.find(s => s !== opening && STORY.test(s.type) && (own(s.settings?.title) || own(s.settings?.content)));
  if (story) items.push({
    id: "story", what: "your story", spot: { kind: own(story.settings?.title) ? "words" : "part", sectionId: story.id, field: "title" },
    done: story.sample !== true || liveHome.some(s => s.type === story.type && same(s.settings?.title, story.settings?.title)),
  });
  items.push({ id: "look", what: "your colours and fonts", done: lookSeen || !!live });
  return items;
}

/** "headline, opening photo and 3 more parts": what Publish says is still the starter's. "" when nothing is. */
export function stillTheSample(items: YoursItem[], design: any): { text: string; partId: string | null } {
  const left = items.filter(i => !i.done && i.id !== "look" && i.id !== "product");
  const counted = new Set(left.map(i => i.spot && "sectionId" in i.spot ? i.spot.sectionId : ""));
  const others = sampleSectionList(design).filter(s => !counted.has(s.id));
  const names = left.map(i => i.what.replace(/^your /, ""));
  if (others.length) names.push(`${others.length}${left.length ? " more" : ""} part${others.length === 1 ? "" : "s"}`);
  return { text: names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : names[0] || "", partId: others[0]?.id || null };
}
