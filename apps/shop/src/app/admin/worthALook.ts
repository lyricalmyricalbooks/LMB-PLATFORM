// Marketing › SEO, "Also worth a look": four short answers that live on other pages of the admin. Pure.
import { ownIdeas, postIdeas } from "../../shared/postIdeas";
import type { SearchRow } from "../../shared/searchedPages";
import { pageSpeed } from "./analytics/salesModel";
import type { ShoppingProblems } from "./googleConnect";

export type Look = { id: "speed" | "shopping" | "ideas" | "asked"; title: string; text: string; /** Something to put right. */ needs?: boolean };

const MIN_VISITS = 20, PAGE_ONE = 10;
const times = (n: number) => (n === 1 ? "once" : `${n.toLocaleString("en-CA")} times`);

/** How fast the shop opened on phones, from its own visits (lib/pageSpeed.ts counts them, and only the grade). */
export function speedLook(days: any[]): Look {
  const phone = pageSpeed(days)?.find((s) => s.device === "phone"), title = "Shop speed";
  if (!phone || phone.visits < MIN_VISITS) return { id: "speed", title, text: "Shows once a few more people have visited on a phone." };
  const share = Math.round(phone.quick), slow = phone.slow >= 25 || phone.quick < 50;
  return { id: "speed", title, needs: slow, text: `${share === 100 ? "Every" : `${share}% of`} phone ${share === 100 ? "visit" : "visits"} opened within 2.5 seconds.${phone.quick >= 75 ? " That’s good." : slow ? " Lighter photos help most." : ""}` };
}

/** What Google Shopping turned down; nothing at all when it can't be read or isn't connected. */
export function shoppingLook(found: ShoppingProblems | null): Look | null {
  if (!found?.available) return null;
  const n = found.problems.length;
  return { id: "shopping", title: "Google Shopping", needs: n > 0, text: n ? `${n === 1 ? "One product isn’t" : `${n} products aren’t`} showing. See why.` : "Nothing was turned down." };
}

export function ideasLook(queries: readonly SearchRow[] | null, shop: { books: any[]; pages: any[]; settings: any }): Look | null {
  // A search one of the shop's pages already comes up near the top for is answered, whatever that page is called.
  const [asked] = postIdeas((queries || []).filter((q) => q.position > PAGE_ONE), shop), [own] = ownIdeas(shop), title = "Ideas for a post";
  if (asked) return { id: "ideas", title, text: `“${asked.topic}” was searched ${times(asked.seen || 0)}, and none of your pages is about it.` };
  return own ? { id: "ideas", title, text: `“${own.topic}” could be a good one to start with.` } : null;
}

/** What shoppers typed in the shop's own search and didn't find. */
export function askedLook(days: any[]): Look {
  const by = new Map<string, number>();
  for (const day of days) for (const [words, n] of Object.entries(day?.noResults || {})) if (Number(n) > 0) by.set(words, (by.get(words) || 0) + Number(n));
  const [top] = [...by].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  return { id: "asked", title: "Searched in your shop", needs: !!top && top[1] > 1, text: top ? `“${top[0]}” found nothing, ${times(top[1])}.` : "Every search found something." };
}
