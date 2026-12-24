// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { BookingService } from "../../shared/bookingTimes";
import { StartWindow } from "./riso/makeWindow";
import { copyService, EMPTY_SERVICE, ServiceDialog } from "./ServiceWindow";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const service = (over: Partial<BookingService> = {}): BookingService => ({ ...EMPTY_SERVICE, id: "s1", name: "Letterpress lesson", minutes: 60, priceMinor: 4500, ...over });

let root: Root; let host: HTMLDivElement;
beforeEach(() => { host = document.createElement("div"); document.body.append(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); });
const button = (words: RegExp) => [...document.querySelectorAll("button")].find((b) => words.test(b.textContent || ""))!;

describe("copying a service", () => {
  test("keeps its settings, with a name and ids of its own", () => {
    const from = service({ questions: [{ id: "q1", label: "Been before?" }] as BookingService["questions"], extras: [{ id: "x1", name: "Paper", minutes: 0, priceMinor: 500 }] as BookingService["extras"] });
    const copy = copyService(from, 4);
    expect(copy).toMatchObject({ id: "", name: "Letterpress lesson copy", order: 4, minutes: 60, priceMinor: 4500, questions: [{ label: "Been before?" }], extras: [{ name: "Paper", priceMinor: 500 }] });
    expect(copy.questions?.[0].id).not.toBe("q1");
    expect(copy.extras?.[0].id).not.toBe("x1");
  });
  test("a course keeps how many meetings and their times, never the old dates", () => {
    expect(copyService(service({ places: 6, courseDates: ["2026-01-05T10:00", "2026-01-12T10:00"] }), 0).courseDates).toEqual(["T10:00", "T10:00"]);
  });
});

describe("the service window", () => {
  test("shows the customer's card as it is filled in, and what is still to add", () => {
    act(() => root.render(<ServiceDialog service={service({ description: "" })} rooms={[]} onClose={() => {}} onSaved={() => {}} /> as never));
    const side = document.querySelector(".rp-mk-seen")!;
    expect(side.textContent).toContain("Letterpress lesson");
    expect(document.body.textContent).toContain("Still to add");
  });
});

describe("the start window", () => {
  test("starts fresh or from the one picked", () => {
    const onFresh = vi.fn(); const onPick = vi.fn();
    act(() => root.render(<StartWindow title="Add a service" fresh="An empty service" onFresh={onFresh} onPick={onPick} onClose={() => {}} cards={[{ id: "s1", title: "Letterpress lesson", note: "1 hr" }]} />));
    act(() => button(/Start fresh/).click());
    act(() => button(/Copy it|Letterpress lesson/).click());
    expect(onFresh).toHaveBeenCalledOnce();
    expect(onPick).toHaveBeenCalledWith("s1");
  });
});
