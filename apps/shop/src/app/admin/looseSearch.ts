// Whole phrases in a search box: "change password", "how do I add a customer", "close for vacation". Each word is checked on
// its own, small words and "do it" words are dropped, and every word left has to fit. The boxes use it only when the words
// as typed found nothing, so a name search never gets muddier. Pure.
import { nearMiss, stem } from "./helpAnswers";

/** Words that say "do something" or join a sentence. They never decide which page is meant. */
const FILLER = new Set(("a an the i me my mine we us our you your it its is are was be do does did can could should would will how what when where which who why "
  + "to of in on at by for from with about into up out off and or some any this that these those all please want need like make get let help find see show view open go "
  + "add new create put set change edit update fix write print manage use turn start stop").split(" "));
const split = (text: string) => text.toLowerCase().replace(/[’']/g, "").replace(/\bcolor/g, "colour").split(/[^a-z0-9]+/).filter(Boolean);

/** The words that say what someone is after, cut to their stem. All of them when nothing else is left. */
export function wordsThatMatter(typed: string): string[] {
  const all = split(typed), kept = all.filter((x) => !FILLER.has(x));
  return [...new Set((kept.length ? kept : all).map(stem))];
}

/** How well a place fits every word (bigger is better), or 0 when one of them is nowhere in its name or everyday words. */
export function looseFit(label: string, keywords: readonly string[], wanted: readonly string[]): number {
  const name = split(label).map(stem), said = keywords.flatMap(split).map(stem);
  const hit = (list: string[], x: string) => list.includes(x) ? 1 : x.length > 2 && list.some((y) => y.startsWith(x)) ? 0.8 : list.some((y) => nearMiss(x, y)) ? 0.6 : 0;
  let total = 0;
  for (const x of wanted) {
    const best = Math.max(hit(name, x) * 1.5, hit(said, x));
    if (!best) return 0;
    total += best;
  }
  return total;
}
