// One card, one saved setting (finishDelivery.ts, finishSettings.ts): read as it is now, shown, saved with the page's own
// function, and put back by Undo only while it still stands as the card left it.
import type { Finisher } from "./finish";
import { card, stop, UNDO, type Rec, type Row } from "./stockroomFind";

/** Keys in order: the database gives them back in its own. */
const steady = (v: any): any => (Array.isArray(v) ? v.map(steady) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => [k, steady(v[k])])) : v ?? null);
export const alike = (a: unknown, b: unknown) => JSON.stringify(steady(a)) === JSON.stringify(steady(b));
export const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v ?? null));

/** The open pages read the shop's settings once; this tells them to read again (Dashboard.tsx). */
export const SETTINGS_SAVED = "shop-settings-saved";
const tell = () => { if (typeof window !== "undefined") window.dispatchEvent(new Event(SETTINGS_SAVED)); };

export type Made<T> = { yes: string; rows: Row[]; next: T; said: string };
const wrote = new Map<string, { was: unknown; is: unknown }>();

export function change<T>({ busy = "Saving…", page, read, plan, save, undo = true, last = undo ? [UNDO] : [] }: {
  busy?: string;
  /** Where the owner changes it by hand, for when Undo can't. */
  page: string;
  read: (args: Rec) => Promise<T>;
  plan: (args: Rec, now: T) => Made<T> | Promise<Made<T>>;
  /** `was` is what it replaces: Undo calls it the other way round. */
  save: (next: T, was: T, args: Rec) => Promise<unknown>;
  undo?: boolean; last?: Row[];
}): Finisher {
  return card({
    busy,
    async check(args) {
      const now = await read(args), { yes, rows, next } = await plan(args, clone(now));
      if (alike(next, now)) return stop("It's like that already.");
      return { yes, rows: [...rows, ...last] };
    },
    async run(args, id) {
      if (wrote.has(id)) return "It's saved already.";
      const now = await read(args), { next, said } = await plan(args, clone(now));
      await save(next, now, args);
      wrote.set(id, { was: now, is: next });
      // As it reads once saved, so Undo compares like with like. A read that fails leaves what was sent.
      if (undo) await read(args).then((is) => wrote.set(id, { was: now, is }), () => {});
      tell();
      return said;
    },
    ...(undo ? { async undo(args: Rec, id: string) {
      const kept = wrote.get(id);
      if (!kept) throw new Error(`This page was reloaded since, so change it back under ${page}.`);
      const now = await read(args);
      if (!alike(now, kept.is)) throw new Error("It was changed since, so it stays as it is.");
      await save(kept.was as T, now, args);
      wrote.delete(id);
      tell();
      return "Put back as it was.";
    } } : {}),
  });
}
