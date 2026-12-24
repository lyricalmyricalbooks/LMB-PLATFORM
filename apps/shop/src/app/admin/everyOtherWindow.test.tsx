// @vitest-environment jsdom
// The windows of stage 4 (docs/agent-notes/admin/2026-12-24-popup-windows.md).
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { fillRules } from "./NewCollectionWindow";
import { ProductPicks } from "./ProductPicks";
import { CashCount, countedCents, piecesOf } from "./stockroom/CashCount";
import { usualDrives } from "./stockroom/mileage";
import { leftOf } from "./stockroom/PickList";
import { recentFairs, rememberFair } from "./stockroom/recentFairs";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root; let host: HTMLDivElement;
beforeEach(() => { localStorage.clear(); host = document.createElement("div"); document.body.append(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); });
const button = (words: RegExp) => [...document.querySelectorAll("button")].find((b) => words.test(b.textContent || ""))!;

describe("counting the drawer", () => {
  test("adds up exactly, and leaves out a box that is empty or half typed", () => {
    expect(countedCents({ 20: "3", 0.1: "3", 0.05: "", 5: "-" })).toBe(6030);
  });
  test("a currency it doesn't know the coins of is typed as a total", () => {
    expect(piecesOf("JPY")).toEqual([]);
    expect(piecesOf("cad")).toContain(0.05);
  });
  test("counting fills the total, and clearing the counts empties it", () => {
    const onChange = vi.fn();
    act(() => root.render(<CashCount label="Cash" value="" onChange={onChange} currency="CAD" />));
    act(() => button(/Count notes/).click());
    const box = document.querySelector<HTMLInputElement>("li input")!;
    const type = (v: string) => act(() => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(box, v); box.dispatchEvent(new Event("input", { bubbles: true })); });
    type("2");
    expect(onChange).toHaveBeenLastCalledWith("200.00");
    type("");
    expect(onChange).toHaveBeenLastCalledWith("");
  });
});

describe("places sold at before", () => {
  test("newest first, once each, five at most", () => {
    ["A", "B", "C", "D", "E", "F", "b"].forEach(rememberFair);
    expect(recentFairs()).toEqual(["b", "F", "E", "D", "C"]);
  });
  test("damaged storage reads as none", () => {
    localStorage.setItem("colophon-fair-names", "{oops");
    expect(recentFairs()).toEqual([]);
  });
});

test("a collection's starting rule, and none while its number is missing", () => {
  expect(fillRules("hand", "")).toBeNull();
  expect(fillRules("under", "0")).toBeNull();
  expect(fillRules("new", "2.5")).toBeNull();
  expect(fillRules("sale", "")?.conditions).toEqual([{ field: "onSale" }]);
  expect(fillRules("under", "40")?.conditions).toEqual([{ field: "priceUnder", value: "40" }]);
});

test("stock that isn't counted is not the same as none", () => {
  const left = leftOf({ a: { stock: 0 }, b: {}, c: { stock: "4" } });
  expect([left("a"), left("b"), left("c"), left("gone")]).toEqual([0, null, 4, null]);
});

test("the drives made most come first, only in the unit used now", () => {
  const drive = (id: string, to: string, date: string, unit = "km") => ({ id, date, from: "Studio", to, purpose: "", distance: 5, unit, roundTrip: true });
  const list = usualDrives({ drives: [drive("1", "Post office", "2026-01-01"), drive("2", "Printer", "2026-02-01"), drive("3", "Post office", "2026-01-05"), drive("4", "Fair", "2026-03-01", "mi")] }, "km");
  expect(list.map((d) => d.to)).toEqual(["Post office", "Printer"]);
});

test("picking products by photo: a press picks, and one already there can't be pressed", () => {
  const onPick = vi.fn();
  const books = [{ id: "a", title: "Mug", categories: [] }, { id: "b", title: "Bowl", categories: [] }];
  act(() => root.render(<ProductPicks books={books} tick where="picked" inIt={(id) => (id === "a" ? 1 : 0)} locked={(id) => id === "a"} onPick={onPick} />));
  act(() => button(/Mug/).click());
  expect(onPick).not.toHaveBeenCalled();
  act(() => button(/Bowl/).click());
  expect(onPick).toHaveBeenCalledWith(books[1]);
});
