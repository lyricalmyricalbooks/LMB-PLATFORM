// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { sectionInWindow } from "../../components/sectionRender";
import { sectionTransitions, nextSectionChange, scheduleIssue, useSectionSchedule } from "./sectionSchedule";

it("reviews invalid, reversed and skipped shop times", () => {
  expect(scheduleIssue({ showFrom: "bad" })).toBe("invalid");
  expect(scheduleIssue({ showFrom: "2026-03-08T02:15" })).toBe("skipped");
  expect(scheduleIssue({ showFrom: "2026-04-02", showUntil: "2026-04-01" })).toBe("order");
  expect(scheduleIssue({ showUntil: "2026-12-03" })).toBeNull();
  expect(nextSectionChange([], 0)).toBe(Infinity);
});

it("updates an already open page at both boundaries without a reload", () => {
  vi.useFakeTimers();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const now = Date.parse("2026-12-01T10:00Z");
  vi.setSystemTime(now);
  const sections = [{ settings: { showFrom: new Date(now + 1000).toISOString(), showUntil: new Date(now + 2000).toISOString() } }];
  function Page() {
    useSectionSchedule(sections);
    return sectionInWindow(sections[0]) ? "sale" : "regular";
  }
  const el = document.createElement("div");
  const root = createRoot(el);
  try {
    act(() => root.render(createElement(Page)));
    expect(el.textContent).toBe("regular");
    act(() => { vi.advanceTimersByTime(1000); });
    expect(el.textContent).toBe("sale");
    act(() => { vi.advanceTimersByTime(1000); });
    expect(el.textContent).toBe("sale");
    act(() => { vi.advanceTimersByTime(1); });
    expect(el.textContent).toBe("regular");
  } finally {
    act(() => root.unmount());
    vi.useRealTimers();
    vi.unstubAllGlobals();
  }
});

it("groups simultaneous starts and previews ends after their inclusive boundary", () => {
  const start = "2030-07-01T12:00Z", end = "2030-07-02T12:00Z";
  expect(sectionTransitions([
    { settings: { showFrom: start, showUntil: end } }, { settings: { showFrom: start } },
    { visible: false, settings: { showFrom: start } }, { settings: { showFrom: end, showUntil: start } },
  ])).toEqual([
    { at: Date.parse(start), starts: [0, 1], ends: [] },
    { at: Date.parse(end) + 1, starts: [], ends: [0] },
  ]);
});
