// The starters the maker makes, in the order they were made. Add new ones at the end: each is kept different from every one
// before it, so an earlier starter never changes because a later one arrived.
import type { Recipe } from "./starterMaker";
import { CARLAW } from "./carlaw";
import { DOVERCOURT } from "./dovercourt";
import { TOBIN } from "./tobin";
import { NORTHLINE } from "./northline";
import { PALMERSTON } from "./palmerston";
import { WABASH } from "./wabash";
import { RUSHTON } from "./rushton";
import { HADDON } from "./haddon";
import { PELLERIN } from "./pellerin";
import { OSLER } from "./osler";
import { LISGAR } from "./lisgar";
import { MARCHMOUNT } from "./marchmount";
import { TARLOW } from "./tarlow";
import { BRUNTON } from "./brunton";
import { TILBROOK } from "./tilbrook";
import { GARRICK } from "./garrick";
import { HALFPENNY } from "./halfpenny";
import { SECOND_DRUM } from "./secondDrum";
import { ORDWAY } from "./ordway";
import { HOLLIN } from "./hollin";
import { CALLOWAY } from "./calloway";
import { ASHDOWN } from "./ashdown";
import { MERRIN } from "./merrin";

const OWN: Recipe[] = [CARLAW, DOVERCOURT, TOBIN, NORTHLINE, PALMERSTON, WABASH, RUSHTON, HADDON, PELLERIN, OSLER, LISGAR, MARCHMOUNT, BRUNTON, TARLOW, TILBROOK, GARRICK, HALFPENNY, SECOND_DRUM, ORDWAY, HOLLIN, CALLOWAY, ASHDOWN, MERRIN];

/** A mixed shelf borrows from what each recipe lists as its own, never from another mix. */
export function withMix(r: Recipe, all: Recipe[]): Recipe {
  if (!r.mix) return r;
  return { ...r, products: r.mix.map(([from, title, category]) => {
    const found = all.find((x) => x.id === from)?.products.find((p) => p.title === title);
    if (!found) throw new Error(`${r.name}: no product "${title}" in ${from}`);
    // Only its own list says what is sold out: a mix must not gather everyone's.
    const { alsoIn: _also, goesWith: _with, soldOut, ...product } = found;
    return { ...product, category, ...(soldOut && from === r.id ? { soldOut } : {}) };
  }) };
}

export const RECIPES: Recipe[] = OWN.map((r) => withMix(r, OWN));
