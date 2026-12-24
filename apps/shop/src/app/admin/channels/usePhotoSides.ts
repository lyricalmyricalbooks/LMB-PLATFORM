// The size of photos saved without one (older uploads and imports), read once by loading each in the background. The
// answer lasts as long as the admin is open; the browser keeps the photos themselves.
import { useEffect, useMemo, useState } from "react";
import { unmeasured, type PhotoSides } from "./places";

const known: PhotoSides = {};
const AT_ONCE = 4;
/** Enough for a small shop's whole list; past it the rest stay unchecked rather than pulling a big shop's every photo. */
export const MOST_PHOTOS = 80;

const sideOf = (url: string) => new Promise<number>((done) => {
  const img = new Image();
  img.onload = () => done(Math.min(img.naturalWidth, img.naturalHeight));
  img.onerror = () => done(0);
  img.src = url;
});

export function usePhotoSides(books: any[] | null): PhotoSides {
  const [sides, setSides] = useState<PhotoSides>(() => ({ ...known }));
  const todo = useMemo(() => (books ? [...new Set(unmeasured(books, known))].slice(0, MOST_PHOTOS) : []), [books]);
  useEffect(() => {
    if (!todo.length) return;
    let live = true;
    const queue = [...todo];
    const work = async () => {
      for (let url = queue.shift(); url && live; url = queue.shift()) { const side = await sideOf(url); if (side) known[url] = side; }
    };
    void Promise.all(Array.from({ length: AT_ONCE }, work)).then(() => { if (live) setSides({ ...known }); });
    return () => { live = false; };
  }, [todo]);
  return sides;
}
