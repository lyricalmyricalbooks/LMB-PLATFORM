// @vitest-environment jsdom
// The new lists, calendars and colour boxes over the browser's own controls, with React listening as it does on every page.
import { act, useState, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startPickers } from "./pickers";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | null = null;
const cleanup = () => { act(() => root?.unmount()); root = null; document.body.innerHTML = ""; };
const render = (what: ReactElement) => {
  const container = document.body.appendChild(document.createElement("div"));
  root = createRoot(container);
  act(() => root!.render(what));
  return { container, getByLabelText: (label: string) => container.querySelector<HTMLElement>(`[aria-label="${label}"]`)! };
};
let stop = () => {};
beforeEach(() => { Object.defineProperty(window, "innerWidth", { value: 1280, configurable: true }); stop = startPickers({ also: (l) => (l === "Item 14" ? "tape" : "") }); });
afterEach(() => { stop(); cleanup(); });

const host = () => document.querySelector<HTMLElement>("[data-picker]");
const panel = () => host()!.shadowRoot!;
const rows = () => [...panel().querySelectorAll<HTMLElement>(".row")];
const words = (el: Element) => el.querySelector(".words")!.textContent;
const press = (el: Element) => act(() => { el.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true, composed: true })); (el as HTMLElement).click(); });
const key = (k: string) => act(() => { const at = host()?.shadowRoot!.activeElement ?? document.activeElement!; at.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, composed: true })); });
const keyOn = (el: HTMLElement, k: string) => act(() => { el.focus(); el.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, composed: true })); });

function Box({ many = 0, seen = () => {} }: { many?: number; seen?: (v: string) => void }) {
  const [v, setV] = useState("b");
  return <form><label>Shows to <select value={v} onChange={(e) => { setV(e.target.value); seen(e.target.value); }}>
    {many ? Array.from({ length: many }, (_, i) => <option key={i} value={`i${i}`}>Item {i}</option>)
      : <><option value="a">Everyone</option><option value="b" data-hint="People who bought">Buyers</option><optgroup label="Groups"><option value="c">Regulars</option><option value="d" disabled>Away</option></optgroup></>}
  </select></label></form>;
}
function Field({ type, start = "", seen = () => {}, ...more }: any) {
  const [v, setV] = useState(start);
  return <><input aria-label="Box" type={type} value={v} onChange={(e) => { setV(e.target.value); seen(e.target.value); }} {...more} /><datalist id="names"><option value="Paper Lantern" /><option value="Kiln House" /></datalist></>;
}

describe("a list", () => {
  it("opens beside its box, never inside the label, and tells React what was picked", () => {
    const seen = vi.fn();
    const { container } = render(<Box seen={seen} />);
    const select = container.querySelector("select")!;
    press(select);
    expect(host()!.closest("label")).toBeNull();
    expect(host()!.closest("form")).not.toBeNull();
    expect(rows().map(words)).toEqual(["Everyone", "BuyersPeople who bought", "Regulars", "Away"]);
    expect(panel().querySelector('[aria-selected="true"]')!.textContent).toContain("Buyers");
    press(rows()[2]);
    expect(seen).toHaveBeenCalledWith("c");
    expect(select.value).toBe("c");
    expect(host()).toBeNull();
    expect(document.activeElement).toBe(select);
  });
  it("shows choices that arrive while it is open, and picks the one that was pressed", async () => {
    const seen = vi.fn();
    let arrive = () => {};
    const Orders = () => { const [more, setMore] = useState<string[]>([]), [v, setV] = useState(""); arrive = () => setMore(["Order 12", "Order 11"]); return <select aria-label="Show it with" value={v} onChange={(e) => { setV(e.target.value); seen(e.target.value); }}><option value="">A sample order</option>{more.map((o) => <option key={o} value={o}>{o}</option>)}</select>; };
    const { container } = render(<Orders />);
    press(container.querySelector("select")!);
    expect(rows().map(words)).toEqual(["A sample order"]);
    await act(async () => { arrive(); });
    expect(rows().map(words)).toEqual(["A sample order", "Order 12", "Order 11"]);
    press(rows()[2]);
    expect(seen).toHaveBeenCalledWith("Order 11");
  });
  it("leaves what can't be picked alone, and a press elsewhere puts it away", () => {
    const seen = vi.fn();
    const { container } = render(<Box seen={seen} />);
    press(container.querySelector("select")!);
    press(rows()[3]);
    expect(seen).not.toHaveBeenCalled();
    expect(host()).not.toBeNull();
    press(document.body);
    expect(host()).toBeNull();
  });
  it("works by keys alone; Escape closes only the list, not the window it is in", () => {
    const outer = vi.fn();
    window.addEventListener("keydown", outer);
    const { container } = render(<Box />);
    const select = container.querySelector("select")!;
    keyOn(select, " ");
    key("ArrowDown"); key("Enter");
    expect(select.value).toBe("c");
    keyOn(select, "ArrowDown");
    expect(host()).not.toBeNull();
    outer.mockClear();
    key("Escape");
    expect(host()).toBeNull();
    expect(outer).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(select);
    window.removeEventListener("keydown", outer);
  });
  it("a long one has a box to type in, which finds other words too", () => {
    const { container } = render(<Box many={30} />);
    const select = container.querySelector("select")!;
    press(select);
    const find = panel().querySelector<HTMLInputElement>("[data-find]")!;
    expect(panel().activeElement).toBe(find);
    act(() => { find.value = "tape"; find.dispatchEvent(new Event("input", { bubbles: true })); });
    expect(rows().map(words)).toEqual(["Item 14"]);
    key("Enter");
    expect(select.value).toBe("i14");
  });
  it("leaves a box that is off, and one that takes several", () => {
    const { container } = render(<><select disabled><option>A</option></select><select multiple><option>A</option></select></>);
    for (const s of container.querySelectorAll("select")) { press(s); expect(host()).toBeNull(); }
  });
  it("on a phone it is a named sheet with a way out", () => {
    Object.defineProperty(window, "innerWidth", { value: 390, configurable: true });
    const { container } = render(<Box />);
    press(container.querySelector("select")!);
    const sheet = panel().querySelector('[role="dialog"]')!;
    expect(sheet.getAttribute("aria-label")).toBe("Shows to");
    press(panel().querySelector("[data-shut]")!);
    expect(host()).toBeNull();
  });
});

describe("dates, times, suggestions and colours", () => {
  it("a date keeps to the days it takes", () => {
    const seen = vi.fn();
    const { getByLabelText } = render(<Field type="date" start="2027-01-14" min="2027-01-10" max="2027-02-20" seen={seen} />);
    const box = getByLabelText("Box") as HTMLInputElement;
    press(box);
    const day = (k: string) => panel().querySelector<HTMLElement>(`[data-day="${k}"]`)!;
    expect(day("2027-01-14").hasAttribute("data-on")).toBe(true);
    expect(day("2027-01-09").getAttribute("aria-disabled")).toBe("true");
    press(day("2027-01-09"));
    expect(seen).not.toHaveBeenCalled();
    press(panel().querySelector('[data-turn="1"]')!);
    press(day("2027-02-03"));
    expect(seen).toHaveBeenLastCalledWith("2027-02-03");
    expect(host()).toBeNull();
  });
  it("a day can be typed", () => {
    const { getByLabelText } = render(<Field type="date" start="2027-01-14" />);
    const box = getByLabelText("Box") as HTMLInputElement;
    press(box);
    const typed = panel().querySelector<HTMLInputElement>("[data-type]")!;
    act(() => { typed.focus(); typed.value = "Mar 9 2027"; });
    key("Enter");
    expect(box.value).toBe("2027-03-09");
  });
  it("a day with a time is set in one go", () => {
    const { getByLabelText } = render(<Field type="datetime-local" start="2027-01-14T10:00" />);
    const box = getByLabelText("Box") as HTMLInputElement;
    press(box);
    press(panel().querySelector('[data-day="2027-01-20"]')!);
    press(panel().querySelector('[data-time="14:30"]')!);
    expect(box.value).toBe("2027-01-14T10:00");
    press(panel().querySelector("[data-set]")!);
    expect(box.value).toBe("2027-01-20T14:30");
  });
  it("a time is one press", () => {
    const { getByLabelText } = render(<Field type="time" start="10:00" />);
    press(getByLabelText("Box"));
    press(panel().querySelector('[data-time="16:15"]')!);
    expect((getByLabelText("Box") as HTMLInputElement).value).toBe("16:15");
  });
  it("opening hours go by five minutes, and any minute the box takes can be typed", () => {
    const type = (words: string) => { const box = panel().querySelector<HTMLInputElement>("[data-type]")!; act(() => { box.focus(); box.value = words; }); key("Enter"); };
    const { getByLabelText } = render(<Field type="time" start="09:00" step={300} />);
    const box = getByLabelText("Box") as HTMLInputElement;
    press(box);
    expect(panel().querySelector('[data-time="09:05"]')).not.toBeNull();
    type("9:07");
    expect(panel().querySelector(".type span")!.textContent).toBe("That time can’t be picked here");
    type("9:10");
    expect(box.value).toBe("09:10");
  });
  it("a typed minute joins a day's times", () => {
    const { getByLabelText } = render(<Field type="datetime-local" start="2027-01-14T10:00" />);
    const box = getByLabelText("Box") as HTMLInputElement;
    press(box);
    const typed = panel().querySelector<HTMLInputElement>("[data-type]")!;
    act(() => { typed.focus(); typed.value = "10:07"; });
    key("Enter");
    press(panel().querySelector("[data-set]")!);
    expect(box.value).toBe("2027-01-14T10:07");
  });
  it("picking a suggestion never leaves the box, so half a word isn't saved first", () => {
    const left = vi.fn();
    const { getByLabelText } = render(<Field type="text" list="names" onBlur={left} />);
    const box = getByLabelText("Box") as HTMLInputElement;
    act(() => box.focus());
    press(box);
    const down = new MouseEvent("mousedown", { bubbles: true, cancelable: true, composed: true });
    act(() => { rows()[1].dispatchEvent(down); });
    expect(down.defaultPrevented).toBe(true);
    key("ArrowDown"); key("ArrowDown");
    expect(document.activeElement).toBe(box);
    expect(panel().querySelector(".said")!.textContent).toBe("Kiln House");
    key("Enter");
    expect(box.value).toBe("Kiln House");
    expect(left).not.toHaveBeenCalled();
  });
  it("suggestions take over the browser's list and give it back", () => {
    const seen = vi.fn();
    const { getByLabelText } = render(<Field type="text" list="names" seen={seen} />);
    const box = getByLabelText("Box") as HTMLInputElement;
    act(() => box.focus());
    press(box);
    expect(box.hasAttribute("list")).toBe(false);
    expect(rows().map(words)).toEqual(["Paper Lantern", "Kiln House"]);
    press(rows()[1]);
    expect(seen).toHaveBeenLastCalledWith("Kiln House");
    stop();
    expect(box.getAttribute("list")).toBe("names");
    expect(box.hasAttribute("autocomplete")).toBe(false);
  });
  it("a colour is written as it changes", () => {
    const { getByLabelText } = render(<Field type="color" start="#336699" />);
    const box = getByLabelText("Box") as HTMLInputElement;
    press(box);
    const code = panel().querySelector<HTMLInputElement>("[data-code]")!;
    act(() => { code.value = "#a9e8c6"; code.dispatchEvent(new Event("input", { bubbles: true })); });
    expect(box.value).toBe("#a9e8c6");
  });
  it("switched off, nothing of ours opens", () => {
    stop();
    const { container } = render(<Box />);
    press(container.querySelector("select")!);
    expect(host()).toBeNull();
  });
});
