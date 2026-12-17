import { useEffect, useState } from "react";
import { shopInstant, isNonexistentTorontoTime } from "./shopTime";

type Scheduled = { settings?: { showFrom?: string; showUntil?: string } };
export function scheduleIssue(settings: Scheduled["settings"]) {
  const { showFrom, showUntil } = settings || {};
  for (const value of [showFrom, showUntil]) {
    if (!value) continue;
    if (!Number.isFinite(shopInstant(value))) return "invalid";
    if (isNonexistentTorontoTime(value)) return "skipped";
  }
  if (showFrom && showUntil && shopInstant(showFrom) >= shopInstant(showUntil)) return "order";
  return null;
}

export function nextSectionChange(sections: readonly Scheduled[], now: number) {
  let next = Infinity;
  for (const section of sections) {
    const settings = section?.settings;
    if (!settings?.showFrom && !settings?.showUntil) continue;
    const from = shopInstant(settings.showFrom);
    const until = shopInstant(settings.showUntil);
    if (from > now) next = Math.min(next, from);
    // The storefront includes the exact final millisecond.
    if (until >= now) next = Math.min(next, until + 1);
  }
  return next;
}

/** One timer per list, including schedules outside the browser's timer range. */
export function useSectionSchedule(sections: readonly Scheduled[] | undefined) {
  const [revision, refresh] = useState(0);
  const next = nextSectionChange(sections || [], Date.now());
  useEffect(() => {
    if (!Number.isFinite(next)) return;
    const tick = () => refresh(n => n + 1);
    const timer = window.setTimeout(tick, Math.max(0, Math.min(next - Date.now(), 2147483647)));
    const resume = () => { if (!document.hidden && Date.now() >= next) tick(); };
    document.addEventListener("visibilitychange", resume);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [next, revision]);
}

export function inSchedule(settings: Scheduled["settings"], at: number) {
  return !(settings?.showFrom && at < shopInstant(settings.showFrom)) &&
    !(settings?.showUntil && at > shopInstant(settings.showUntil));
}

/** Group simultaneous changes so owners can inspect a whole campaign at once. */
export function sectionTransitions(sections: readonly (Scheduled & { visible?: boolean })[]) {
  const events = new Map<number, { at: number; starts: number[]; ends: number[] }>();
  sections.forEach((section, index) => {
    const s = section.settings;
    if (section.visible === false || !s || scheduleIssue(s)) return;
    function add(at: number, action: "starts" | "ends") {
      if (!Number.isFinite(at)) return;
      const event = events.get(at) || { at, starts: [], ends: [] };
      event[action].push(index);
      events.set(at, event);
    }
    if (s.showFrom) add(shopInstant(s.showFrom), "starts");
    if (s.showUntil) add(shopInstant(s.showUntil) + 1, "ends");
  });
  return [...events.values()].sort((a, b) => a.at - b.at);
}
