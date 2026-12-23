// The starters the maker makes, in the order they were made. Add new ones at the end: each is kept different from every one
// before it, so an earlier starter never changes because a later one arrived.
import type { Recipe } from "./starterMaker";
import { TARNFELL } from "./tarnfell";
import { CARLAW } from "./carlaw";
import { HALDEN_ROW } from "./haldenRow";
import { DOVERCOURT } from "./dovercourt";
import { KILNFORTH } from "./kilnforth";
import { TOBIN } from "./tobin";
import { NORTHLINE } from "./northline";
import { PALMERSTON } from "./palmerston";
import { WABASH } from "./wabash";
import { RUSHTON } from "./rushton";

export const RECIPES: Recipe[] = [TARNFELL, CARLAW, HALDEN_ROW, DOVERCOURT, KILNFORTH, TOBIN, NORTHLINE, PALMERSTON, WABASH, RUSHTON];
