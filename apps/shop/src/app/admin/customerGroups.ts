// Customers › saved groups: the rules live in src/shared/customerGroups.ts, shared with the server.
import type { CustomerGroup } from "../../shared/customerGroups";
export { CONSENTS, SEGMENTS, SORTS, MAX_GROUPS, cleanFilters, groupNameProblem, matchingGroup, readGroups, removeGroup, saveGroup } from "../../shared/customerGroups";
export type { CustomerGroup, GroupFilters } from "../../shared/customerGroups";

const WHO: Record<CustomerGroup["seg"], string> = {
  all: "", vip: "Spent the most or order often", "vip-lapsed": "Best customers, drifting away", returning: "Bought at least twice", new: "Bought once, lately",
  "at-risk": "No order for a while", moved: "Brought over, no order here yet", booked: "Booked, no order yet", "in-person": "Bought in person",
};
/** Who is in a group, in a few words, for a list that shows only its name. */
export function groupWords(g: CustomerGroup): string {
  return [WHO[g.seg], g.tag && `Tagged ${g.tag}`, g.country && `In ${g.country}`, g.q && `Matching “${g.q}”`].filter(Boolean).join(", ") || "Everyone you know";
}
