// The starters the maker makes, in the order they were made. Add new ones at the end: each is kept different from every one
// before it, so an earlier starter never changes because a later one arrived.
import type { Recipe } from "./starterMaker";
import { TARNFELL } from "./tarnfell";
import { ISOLDE_QUAY } from "./isoldeQuay";
import { HALDEN_ROW } from "./haldenRow";
import { MAREN_VOSS } from "./marenVoss";
import { KILNFORTH } from "./kilnforth";

export const RECIPES: Recipe[] = [TARNFELL, ISOLDE_QUAY, HALDEN_ROW, MAREN_VOSS, KILNFORTH];
