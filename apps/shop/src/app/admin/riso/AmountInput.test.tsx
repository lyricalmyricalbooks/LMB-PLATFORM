// @vitest-environment jsdom
// Every box for money or decimals hears "12,50" as 12.50 and "1,250" as 1250, whichever way the page keeps it.
import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import { TextField } from "./components";
import { AmountInput, pickZero, plainNumber } from "./AmountInput";
import { parseCost } from "../inventoryInsights";
import { dollarsToMinor } from "../giftCardsAdmin";
import { readPrice } from "../serviceImport";
import { valueFor } from "../helper/pageBoxes";
import { readExpenseLines } from "../stockroom/taxExpenseLines";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let heard: unknown;
async function box(props: Record<string, unknown>, asNumber = false) {
  heard = undefined;
  function Page() {
    const [v, setV] = useState<string | number>("");
    return <TextField label="Price" {...props} value={v} onChange={(e) => { heard = asNumber ? Number(e.target.value) : e.target.value; setV(heard as string); }} />;
  }
  const root = document.createElement("div");
  document.body.replaceChildren(root);
  await act(async () => { createRoot(root).render(<Page />); });
  const el = root.querySelector("input")!;
  const put = (text: string) => act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(el, text);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
  return { el, put, type: async (text: string) => { for (let i = 1; i <= text.length; i++) await put(text.slice(0, i)); return heard; },
    leave: () => act(async () => { el.dispatchEvent(new FocusEvent("focusout", { bubbles: true })); }) };
}

it("hears a comma for cents, and still knows thousands", async () => {
  for (const props of [{ type: "number", step: "0.01" }, { type: "number", inputMode: "decimal" }, { inputMode: "decimal" }]) {
    const { type, el, leave } = await box(props);
    expect(await type("12,50")).toBe("12.50");
    expect(el.value).toBe("12,50"); // their own characters while they type
    await leave();
    expect(el.value).toBe("12.50");
    expect(await type("1,250")).toBe("1250");
    expect(await type("1,250.50")).toBe("1250.50");
    expect(await type("-5")).toBe("-5"); // the page still refuses it, as before
    expect(await type("")).toBe("-5"); // nothing typed, nothing heard
  }
});

it("keeps the point on the way to the cents when the page turns each key into a number", async () => {
  const { type, el } = await box({ type: "number", step: "0.01" }, true);
  expect(await type("499,99")).toBe(499.99);
  expect(el.value).toBe("499,99");
});

it("hears an emptied box as empty, and letters as nothing in a number box", async () => {
  const strict = await box({ type: "number", step: "0.01" });
  await strict.put("12"); await strict.put("");
  expect(heard).toBe("");
  await strict.put("abc");
  expect(heard).toBe("");
  const own = await box({ inputMode: "decimal" });
  await own.put("abc");
  expect(heard).toBe("abc"); // the page's own message says it isn't an amount
});

it("still holds a form back when the amount is out of range", async () => {
  const { put, el } = await box({ type: "number", step: "0.01", min: 1, max: 1000 });
  for (const [text, ok] of [["12,50", true], ["0,50", false], ["1001", false], ["12.505", false], ["-3", false], ["", true]] as const) {
    await put(text);
    expect([text, el.checkValidity()]).toEqual([text, ok]);
  }
});

it("reads a comma as the decimal one in a percentage and an exchange rate", async () => {
  expect(await (await box({ inputMode: "decimal", max: 100 })).type("14,975")).toBe("14.975");
  expect(await (await box({ inputMode: "decimal", rate: true })).type("1,3625")).toBe("1.3625");
});

it("hands a refund exactly what was typed, so it can ask what 1,234 means", async () => {
  expect(await (await box({ inputMode: "decimal", asTyped: true })).type("1,234")).toBe("1,234");
});

it("leaves whole-number boxes to the browser", async () => {
  expect((await box({ type: "number", step: 1 })).el.type).toBe("number");
  expect(AmountInput).toBeTruthy();
});

it("leaves no browser number box for an amount in the admin", () => {
  const pages = import.meta.glob(["../**/*.tsx", "!../studio/**", "!../**/*.test.tsx", "!./AmountInput.tsx"], { query: "?raw", import: "default", eager: true }) as Record<string, string>;
  expect(Object.keys(pages).length).toBeGreaterThan(100);
  const raw = Object.entries(pages).flatMap(([file, code]) => (code.match(/<input\b[^\n]*/g) || [])
    .filter((tag) => /type="number"/.test(tag) && /inputMode="decimal"|step="(any|\d*\.\d+)"/.test(tag)).map(() => file));
  expect(raw).toEqual([]);
});

it("reads typed amounts the same way wherever the admin turns words into money", () => {
  expect(["$12,50", "1,250", "2 500,50", "12.", "-4,5", "", "-", "1.2.3"].map((t) => plainNumber(t))).toEqual(["12.50", "1250", "2500.50", "12", "-4.5", null, null, null]);
  expect(["12,50", "1,250", "", "-3", "abc"].map(parseCost)).toEqual([12.5, 1250, null, undefined, undefined]);
  expect(["12,50", "$1,250", "1,250.50", "-12,50", ""].map(dollarsToMinor)).toEqual([1250, 125000, 125050, -1250, NaN]);
  expect(["12,50", "12,5", "1,250", "1.200,50"].map(readPrice)).toEqual([1250, 1250, 125000, 120050]);
  expect(valueFor({ n: 1, label: "Price", type: "number", el: document.createElement("input") }, "$12,50")?.value).toBe("12.50");
  const lines = readExpenseLines("Tape 16,99\nStickers,5,12\nPaper, $1,200.50", { taxCenter: null, base: "CAD", today: "2026-12-26", cat: "Other" });
  expect(lines.map((l) => l.form.amount)).toEqual(["16.99", "12", "1200.50"]);
});

it("selects a lone zero on a click, and nothing else", () => {
  const picked = (value: string) => {
    const el = document.createElement("input");
    el.value = value; el.setSelectionRange(value.length, value.length); pickZero(el);
    return el.selectionStart === 0 && el.selectionEnd === value.length;
  };
  expect(["0", "0.00"].map(picked)).toEqual([true, true]);
  expect(["10", "0.5"].map(picked)).toEqual([false, false]);
});
