// Your whole website at once (designer stage 11, 24 December 2026): where a part dragged over a page would land. Pure.

/** A part as it stands on the picture of its page, in the page's own pixels. */
export type PartBox = { id: string; top: number; height: number };
export type Drop = { /** The part it lands above; null is the end of the page. */ before: string | null; /** Where the line shows. */ y: number };

/** The place between two parts nearest to `y`. `end` is where an empty page takes its first part. */
export function dropAt(boxes: PartBox[], y: number, end: number): Drop {
  const next = boxes.find(b => y < b.top + b.height / 2);
  if (next) return { before: next.id, y: next.top };
  const last = boxes[boxes.length - 1];
  return { before: null, y: last ? last.top + last.height : end };
}

/** Whether the drop leaves the part where it is: above itself, or above the part that already follows it. */
export function staysPut(boxes: PartBox[], id: string, before: string | null): boolean {
  const at = boxes.findIndex(b => b.id === id);
  return at >= 0 && (before === id || before === (boxes[at + 1]?.id ?? null));
}

/** The place in the page's full list, hidden parts included, for a part that lands above `before`. */
export function indexFor(list: { id: string }[], id: string, before: string | null): number {
  const rest = list.filter(s => s.id !== id), at = before ? rest.findIndex(s => s.id === before) : -1;
  return at < 0 ? rest.length : at;
}

export const ZOOMS = [0.1, 0.14, 0.2, 0.28, 0.4, 0.55];
export const nextZoom = (zoom: number, way: 1 | -1): number =>
  (way > 0 ? ZOOMS.find(z => z > zoom + 0.001) : [...ZOOMS].reverse().find(z => z < zoom - 0.001)) ?? zoom;
