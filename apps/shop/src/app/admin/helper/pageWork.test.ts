// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const ai = vi.hoisted(() => vi.fn());
vi.mock("../aiWriter", () => ({ askAi: (...a: unknown[]) => ai(...a) }));
import { boxesOn, choiceFor, doorsOn, plainOnly, valueFor } from "./pageBoxes";
import { closeWork, pace, putBack, stopWork, workNow, workPage } from "./pageWork";

const page = (html: string) => { document.body.innerHTML = `<main>${html}</main>`; return document.querySelector("main")!; };
const labels = (list: { label: string }[]) => list.map((x) => x.label);
beforeEach(() => { Object.assign(pace, { settle: 1, tries: 6, between: 1 }); ai.mockReset(); });
afterEach(() => closeWork());

describe("what the helper may touch on a page", () => {
  it("sees a box's name and choices, never what is in it", () => {
    const [name, kind] = boxesOn(page(`<label>Name *<input value="Priya Shah"></label><label>Kind<select><option>Talk</option><option>Workshop</option></select></label>`), false);
    expect(name).toMatchObject({ n: 1, label: "Name", type: "text" });
    expect(kind.options).toEqual(["Talk", "Workshop"]);
    expect(JSON.stringify([{ ...name, el: 0 }, { ...kind, el: 0 }])).not.toContain("Priya");
  });
  it("leaves out passwords, keys, cards, banks, files, searches and boxes that can't be typed in", () => {
    const root = page(`<label>Password<input type="password"></label><label>Secret key<input></label><label>Card number<input></label><label>Account number<input></label><label>Code<input autocomplete="one-time-code"></label>
      <label>Photo<input type="file"></label><input placeholder="Search orders"><label>Fixed<input readonly></label><label>Off<input disabled></label><label>Amount<input inputmode="decimal"></label>`);
    expect(labels(boxesOn(root, false))).toEqual(["Amount"]);
  });
  it("presses only what opens a form, never what saves, sends, pays or removes", () => {
    const root = page(["New event", "Create quote", "Add a bill", "Add", "Log as expense", "Save", "Send", "Delete draft", "Create and send", "Refund", "Publish", "Edit row", "Edit row"].map((b) => `<button>${b}</button>`).join("") + `<nav><button>More</button></nav><form><button>Add this line</button></form>`);
    expect(labels(doorsOn(root, false))).toEqual(["New event", "Create quote", "Add a bill"]);
  });
  it("passes on no name from a page about people", () => {
    expect(plainOnly("Street address")).toBe(true);
    expect(plainOnly("Reply to Priya Shah")).toBe(false);
    const root = page(`<label>Note for Priya<input></label><label>Client<select><option>Priya Shah</option></select></label><button>Edit Priya Shah</button><button>New booking</button>`);
    expect(boxesOn(root, true).map(({ label, options }) => [label, options])).toEqual([["Client", undefined]]);
    expect(labels(doorsOn(root, true))).toEqual(["New booking"]);
  });
  it("takes only a value the box can hold", () => {
    const [amount, day, pick] = boxesOn(page(`<label>Amount<input type="number"></label><label>Day<input type="date"></label><label>Where<select><option value="">Choose</option><option value="t">Toronto shop</option><option value="o">Ottawa shop</option></select></label>`), false);
    expect(valueFor(amount, "$45")).toEqual({ value: "45", shown: "45" });
    expect(valueFor(amount, "about ten")).toBeNull();
    expect(valueFor(day, "next Friday")).toBeNull();
    expect(valueFor(pick, "ottawa")).toEqual({ value: "o", shown: "Ottawa shop" });
    expect(choiceFor(pick.el as HTMLSelectElement, "shop")).toBeNull();
  });
});

describe("filling in a page while the owner watches", () => {
  const work = { page: "Events", words: "Marbling night, $45, tickets on", people: false };
  const form = `<label>Name<input value="Old"></label><label>Price<input type="number"></label><label><input type="checkbox">Tickets</label><button class="rp-btn-primary">Save event</button>`;
  it("opens the form, types, leaves switches, and never presses Save", async () => {
    const root = page(`<button>New event</button>`), saved = vi.fn(), typed: string[] = [];
    root.querySelector("button")!.onclick = () => { root.innerHTML = form; root.querySelector("button")!.onclick = saved; root.addEventListener("input", (e) => typed.push((e.target as HTMLInputElement).value)); };
    ai.mockResolvedValueOnce({ press: 1, fills: [], missing: "" }).mockResolvedValueOnce({ press: 0, fills: [{ n: 1, value: "Marbling night" }, { n: 2, value: "45" }, { n: 3, value: "on" }, { n: 9, value: "x" }], missing: "" });
    await workPage(work);
    expect(typed).toEqual(["Marbling night", "45"]);
    expect(workNow()).toMatchObject({ step: "done", save: "Save event", filled: [{ label: "Name", was: "Old", now: "Marbling night" }, { label: "Price", now: "45" }, { label: "Tickets", now: "On", yours: true }] });
    expect((root.querySelector("[type=checkbox]") as HTMLInputElement).checked).toBe(false);
    expect(saved).not.toHaveBeenCalled();
    putBack();
    expect([...root.querySelectorAll("input")].slice(0, 2).map((i) => i.value)).toEqual(["Old", ""]);
    expect(workNow()!.step).toBe("back");
  });
  it("says so when nothing fits, and when the AI can't be reached", async () => {
    page(form);
    ai.mockResolvedValueOnce({ press: 0, fills: [], missing: "a date" });
    await workPage(work);
    expect(workNow()).toMatchObject({ step: "none", missing: "a date", filled: [] });
    ai.mockRejectedValueOnce(new Error("Couldn't reach the shop's server."));
    await workPage(work);
    expect(workNow()).toMatchObject({ step: "failed", problem: "Couldn't reach the shop's server." });
  });
  it("stops at once when asked, with nothing more typed", async () => {
    const root = page(form);
    let answer!: (a: unknown) => void;
    ai.mockReturnValueOnce(new Promise((r) => { answer = r; }));
    const going = workPage(work);
    await vi.waitFor(() => expect(ai).toHaveBeenCalled());
    stopWork();
    answer({ press: 0, fills: [{ n: 1, value: "Late" }], missing: "" });
    await going;
    expect(root.querySelector("input")!.value).toBe("Old");
    expect(workNow()).toBeNull();
  });
});
