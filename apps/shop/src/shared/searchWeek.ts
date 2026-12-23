// The weekly look at Google (platform search plan, stage 2, 23 December 2026): up to five things worth doing, the ones that
// win or lose the most visitors first. Rules only, so looking costs nothing. Shared: the server looks once a week
// (functions/searchLook.js) and the Helper's report is worked out again when it is opened, so what was put right is gone.
import type { SearchCheck } from "./searchCheck";
import { has, seoPlan, type SeoShop } from "./seoPlan";
import { nearlyThere, openedLess, rarelyOpened, type SearchRow } from "./searchedPages";
import { forwards, type MissedPage } from "./missedPages";
import { postIdeas, saidIn } from "./postIdeas";

export type GoogleFigures = { pages: SearchRow[]; pagesBefore?: SearchRow[]; queries: SearchRow[] };
export type SearchThing = { id: "home" | "less" | "links" | "rare" | "near" | "words" | "post" | "photos" | "noPhoto"; title: string; why: string; /** What the Helper can do about it. */ does?: "seo" | "alts" | "links" | "ideas"; /** Or the page to open. */ open?: string };

export const MOST_THINGS = 5;
const many = (n: number, one: string, more = `${one}s`) => `${n.toLocaleString("en-CA")} ${n === 1 ? one : more}`;
const listed = (names: string[]) => (names.length > 3 ? `${names.slice(0, 2).join(", ")} and ${names.length - 2} more` : names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : names[0] || "");
const place = (position: number) => { const n = Math.round(position), end = n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th"; return `${n}${end}`; };

export function searchWeek(shop: SeoShop, google: GoogleFigures | null, now = new Date().toISOString(), missed: readonly MissedPage[] = []): { things: SearchThing[]; check: SearchCheck } {
  const { check, picks, more, thin } = seoPlan({ ...shop, searched: null }, new Set(), now);
  const things: SearchThing[] = [];
  const home = check.items.find((i) => i.kind === "home");
  if (has(home, "startingTitle", "startingDescription")) things.push({ id: "home", title: "Your home page still has its starting words on Google", why: "It is the page people see first when they look for you.", ...(thin.some((i) => i.kind === "home") ? { open: "settings" } : { does: "seo" as const }) });
  const lost = forwards(missed, shop);
  if (google) {
    for (const p of openedLess(google.pages, google.pagesBefore || [], shop, 1)) {
      things.push({ id: "less", title: `${p.title} is opened less from Google`, why: `${many(p.opened, "time")} in four weeks, ${p.before.toLocaleString("en-CA")} in the four before. Check it is still for sale and says what people look for.`, open: p.place?.kind === "product" ? `products/${p.place.id}` : "searchCheck" });
    }
  }
  if (lost.length) things.push({ id: "links", title: lost.length === 1 ? "One address leads nowhere" : `${lost.length} addresses lead nowhere`, why: `People asked for ${lost[0].path}${lost.length > 1 ? " and others" : ""} and found nothing. I can send them to the right page.`, does: "links" });
  let near: SearchRow | undefined;
  if (google) {
    const rare = rarelyOpened(google.pages, shop, 50);
    if (rare.length) things.push({ id: "rare", title: rare.length === 1 ? `${rare[0].title} is seen but hardly opened` : `${rare.length} pages are seen but hardly opened`, why: rare.length === 1 ? `Google showed it ${many(rare[0].seen, "time")}. Clearer words could bring those people in.` : `${listed(rare.map((p) => p.title))}. Clearer words could bring those people in.`, does: "seo" });
    near = nearlyThere(google.queries, 20).find((q) => !saidIn(q.key, shop));
    if (near) things.push({ id: "near", title: `You are nearly there for “${near.key}”`, why: `${many(near.impressions, "search", "searches")}, and you come up about ${place(near.position)}. If you sell it, say those words in its name or description.`, open: "searchCheck/searched" });
  }
  const left = picks.length + more - (things.some((t) => t.id === "home") && picks.some((p) => p.kind === "home") ? 1 : 0);
  if (left > 0) things.push({ id: "words", title: `${many(left, "page")} with nothing good written for Google`, why: left === 1 ? "I can write its title and description for you to check." : "I can write their titles and descriptions for you to check.", does: "seo" });
  const idea = google && postIdeas(google.queries, shop).find((i) => i.topic !== near?.key);
  if (idea) things.push({ id: "post", title: `People search “${idea.topic}”`, why: `Google showed your shop ${many(idea.seen || 0, "time")} for it, and none of your pages is about it. A short blog post could be.`, does: "ideas" });
  if (check.counts.noPhoto) things.push({ id: "noPhoto", title: `${many(check.counts.noPhoto, "page")} with no photo`, why: `${listed(check.items.filter((i) => has(i, "noPhoto")).map((i) => i.title))}. Google Shopping leaves these out.`, open: "searchCheck" });
  if (check.counts.photoAlt) things.push({ id: "photos", title: `${many(check.counts.photoAlt, "photo")} with no description`, why: "A description helps people find them in Google Images, and people who can't see them.", does: "alts" });
  return { things: things.slice(0, MOST_THINGS), check };
}
