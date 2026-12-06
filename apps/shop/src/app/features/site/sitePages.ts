// The shop's custom pages as the open page last received them, for sections that list pages (Blog posts). useSiteData
// hands each fresh list here, so a section needs no data request or router of its own; outside the shop it is empty.
import { useSyncExternalStore } from "react";
import type { Page } from "./types";

let current: Page[] = [];
const listeners = new Set<() => void>();

export function shareSitePages(pages: Page[] | null | undefined) {
  const next = Array.isArray(pages) ? pages : [];
  if (next === current) return;
  current = next;
  listeners.forEach((fn) => fn());
}

const subscribe = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
const read = () => current;

export function useSitePages(): Page[] {
  return useSyncExternalStore(subscribe, read, read);
}
