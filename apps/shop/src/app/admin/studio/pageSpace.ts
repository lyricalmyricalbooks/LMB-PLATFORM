// Look › Space (plan "Designer ready for primetime", step 3): how much room the whole website has, in one press. Each choice
// is the four spaces of One grid for the whole page (features/site/pageGrid.ts), which stay under More choices one by one.
import { PAGE_GRID, pageGridOn, pageGridValues } from "../../features/site/pageGrid";
import { writeDesignValue } from "../../features/site/designModel";

export type PageSpace = { side: number; gap: number; row: number; space: number };
export const SPACES: readonly { id: string; name: string; says: string; values: PageSpace }[] = [
  { id: "close", name: "Close", says: "More on the screen at once.", values: { side: 20, gap: 8, row: 40, space: 88 } },
  { id: "calm", name: "Calm", says: "Room between things.", values: { ...PAGE_GRID } },
  { id: "airy", name: "Airy", says: "A lot of quiet around everything.", values: { side: 72, gap: 32, row: 96, space: 200 } },
];
const KEYS = { side: "pageGridSide", gap: "pageGridGap", row: "pageGridRow", space: "pageGridSpace" } as const;

/** The choice in use: "" when each part keeps its own space (no shared grid), "own" when the four were set by hand. */
export function currentSpace(design: any): string {
  if (!pageGridOn(design)) return "";
  const now = pageGridValues(design);
  return SPACES.find(s => (Object.keys(KEYS) as (keyof PageSpace)[]).every(k => s.values[k] === now[k]))?.id || "own";
}

/** The design with one of the choices, on every page. "" takes the shared grid off again; its four spaces stay saved. */
export function applySpace(design: any, id: string): any {
  const pick = SPACES.find(s => s.id === id);
  let next = writeDesignValue(design, "pageGrid", pick ? true : undefined);
  if (pick) for (const k of Object.keys(KEYS) as (keyof PageSpace)[]) next = writeDesignValue(next, KEYS[k], pick.values[k]);
  return next;
}
