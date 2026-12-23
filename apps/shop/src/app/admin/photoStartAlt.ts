// Starting photo descriptions (sizes and colours plan step 13): a new photo is described from the product's name and,
// for a colour's photo, its colour ("Linen work shirt in red"). One tap on a view ("Back") makes it "…, from the back".
// The owner's own words are never replaced: only a blank description, a file name or one written here follows along.
import { PHOTO_VIEWS, looksLikeFileName, startingAlt, type PhotoView } from "../../shared/searchWords";
export { PHOTO_VIEWS, startingAlt, type PhotoView };
import { photoChoice } from "../../shared/productOptions";

const clean = (value: unknown) => String(value ?? "").replace(/\s+/g, " ").trim();

const isVideo = (photo: any) => !!photo?.videoUrl;

/** True when a description is blank, a file name or one startingAlt wrote for this name and colour (any view). */
export function isStartingAlt(alt: unknown, title: unknown, choice?: string | null): boolean {
  const text = clean(alt);
  if (!text || looksLikeFileName(text)) return true;
  return [null, ...PHOTO_VIEWS.map((v) => v.id)].some((view) => startingAlt(title, choice, view) === text);
}

/** Nobody has said what this photo shows yet: its words are blank, a file name or only the product's name. */
export function needsDescribing(photo: any, title: unknown): boolean {
  return !!photo?.url && !isVideo(photo) && isStartingAlt(photo.altText, title, photoChoice(photo));
}

/** The view a starting description names, so the right chip shows as picked. */
export function startingView(alt: unknown, title: unknown, choice?: string | null): PhotoView | null {
  const text = clean(alt);
  return PHOTO_VIEWS.find((v) => startingAlt(title, choice, v.id) === text)?.id ?? null;
}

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
