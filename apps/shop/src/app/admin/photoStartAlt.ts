// Starting photo descriptions (sizes and colours plan step 13): a new photo is described from the product's name and,
// for a colour's photo, its colour ("Linen work shirt in red"). One tap on a view ("Back") makes it "…, from the back".
// The owner's own words are never replaced: only a blank description, a file name or one written here follows along.
import { looksLikeFileName } from "../features/site/photoAlt";
import { photoChoice } from "../../shared/productOptions";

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

/** True when a description is blank, a file name or one startingAlt wrote for this name and colour (any view). */
export function isStartingAlt(alt: unknown, title: unknown, choice?: string | null): boolean {
  const text = clean(alt);
  if (!text || looksLikeFileName(text)) return true;
  return [null, ...PHOTO_VIEWS.map((v) => v.id)].some((view) => startingAlt(title, choice, view) === text);
}

/** The view a starting description names, so the right chip shows as picked. */
export function startingView(alt: unknown, title: unknown, choice?: string | null): PhotoView | null {
  const text = clean(alt);
  return PHOTO_VIEWS.find((v) => startingAlt(title, choice, v.id) === text)?.id ?? null;
}

const isVideo = (photo: any) => !!photo?.videoUrl;

/** After any change to the form: photos whose description still follows (see isStartingAlt) get the new name/colour. */
export function followPhotoAlts<T extends Record<string, any>>(prev: T, next: T): T {
  const photos: any[] = Array.isArray(next.photos) ? next.photos : [];
  if (!photos.length || !clean(next.title)) return next;
  const before = new Map((Array.isArray(prev.photos) ? prev.photos : []).map((p: any) => [p?.id, p]));
  let changed = false;
  const out = photos.map((photo) => {
    if (!photo || isVideo(photo)) return photo;
    const old: any = before.get(photo.id);
    const oldTitle = old ? prev.title : next.title;
    const oldChoice = old ? photoChoice(old) : photoChoice(photo);
    if (!isStartingAlt(photo.altText, oldTitle, oldChoice)) return photo;
    const view = startingView(photo.altText, oldTitle, oldChoice);
    const alt = startingAlt(next.title, photoChoice(photo), view);
    if (alt === photo.altText) return photo;
    changed = true;
    return { ...photo, altText: alt };
  });
  return changed ? { ...next, photos: out } : next;
}
