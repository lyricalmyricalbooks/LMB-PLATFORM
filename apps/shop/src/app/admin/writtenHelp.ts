// Help pages Colophon writes in its control room (LMB-PLATFORM control-room/helpPages.js), beside the answers that came
// with this version (help/articles.js). They are read when Help, a page's "?" or the helper is used, never when the admin
// opens. What an owner looked for and didn't find, and "Did this help?", go back the same way, so the next page can be
// written; a search that holds an email or a number is never sent. When the platform can't be reached, Help is as it was.
import { useEffect, useState } from "react";
import { appsApi } from "./appActivity";
import { wherePage, type HelpEntry } from "./helpAnswers";
import { NAV, SETTINGS_ITEM_PREFIX } from "./riso/nav";

export interface WrittenPage {
  id: string; /** One of our own answers this is added under. */ about: string | null;
  question: string; answer: string[]; steps?: string[]; /** What owners typed when they looked for it. */ also?: string;
  open?: { page?: string; url?: string; words: string };
}

const FRESH_MS = 5 * 60_000;
let kept: { at: number; pages: WrittenPage[] } | null = null;
let asking: Promise<WrittenPage[]> | null = null;
const sent = new Set<string>();

function read(): Promise<WrittenPage[]> {
  if (kept && Date.now() - kept.at < FRESH_MS) return Promise.resolve(kept.pages);
  asking ??= appsApi.helpPages().then((pages) => { kept = { at: Date.now(), pages }; return pages; }).finally(() => { asking = null; });
  return asking;
}

/** The pages written since this version; none until they are read, and none when they can't be. */
export function useWrittenHelp(on = true): { pages: WrittenPage[]; ready: boolean } {
  const [state, setState] = useState<{ pages: WrittenPage[]; ready: boolean }>(() => ({ pages: kept?.pages ?? [], ready: Boolean(kept) }));
  useEffect(() => {
    if (!on) return;
    let here = true;
    read().then((pages) => { if (here) setState({ pages, ready: true }); }, () => {});
    return () => { here = false; };
  }, [on]);
  return state;
}

/** Where a written page sits among the topics, from the page it opens. */
function topicOf(page?: string): string {
  if (page === "orders") return "Orders";
  if (page === "inventory" || page?.startsWith("stockroom/")) return "Stockroom";
  if (page === "settings/team" || page === "settings/plan") return "Your account";
  return "Selling";
}

/** Our answers with what was written since: a page of its own, or a part added under the answer it is about. */
export function withWritten(list: HelpEntry[], pages: readonly WrittenPage[]): HelpEntry[] {
  if (!pages.length) return list;
  const added = new Map(pages.filter((p) => p.about).map((p) => [p.about!, p]));
  return [
    ...pages.filter((p) => !p.about).map((p): HelpEntry => ({ id: p.id, topic: topicOf(p.open?.page), question: p.question, answer: p.answer, steps: p.steps, also: p.also, open: p.open })),
    ...list.map((a) => { const more = added.get(a.id); return more ? { ...a, more: { answer: more.answer, steps: more.steps }, also: more.also, open: more.open } : a; }),
  ];
}

/** The button under an answer: the page (or web address) it opens, and the name that page has in this menu. */
export function goesTo(entry: HelpEntry, { combined }: { combined: boolean }): { page?: string; url?: string; label: string } | null {
  if (entry.open?.url) return { url: entry.open.url, label: "the page" };
  if (entry.open?.page) {
    const id = entry.open.page;
    const item = id.startsWith(SETTINGS_ITEM_PREFIX) ? NAV.find((n) => n.id === "settings")?.children?.find((c) => c.id === id.slice(SETTINGS_ITEM_PREFIX.length)) : NAV.find((n) => n.id === id);
    return { page: id, label: item?.label ?? entry.open.words };
  }
  for (const path of entry.where || []) {
    const page = wherePage(path, { combined });
    const [first, second] = path.split(" › ");
    if (page) return { page, label: first === "Settings" ? second : first };
  }
  return null;
}

/** True when a search could name a person: an email, a phone or an order number. */
const aPerson = (text: string) => /@|\d[\d\s().-]{4,}\d/.test(text);

/** An owner looked for this and found nothing. Said once a visit; nobody waits for it. */
export function sayLooked(text: string): void {
  const words = text.replace(/\s+/g, " ").trim().slice(0, 80);
  const key = `looked ${words.toLowerCase()}`;
  if (words.length < 3 || aPerson(words) || sent.has(key)) return;
  sent.add(key);
  appsApi.helpLooked(words).catch(() => {});
}

export function sayHelped(id: string, helped: boolean): void {
  appsApi.helpVoted(id, helped).catch(() => {});
}
