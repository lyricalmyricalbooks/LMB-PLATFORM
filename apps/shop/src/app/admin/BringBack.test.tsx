// @vitest-environment jsdom
// Marketing › Bring people back: the preview draws what the server sends, and the switches save only themselves.
import { createRequire } from "node:module";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, test, vi } from "vitest";
import { adminApi } from "./api";
import { BringBack, figureLine } from "./BringBack";
import { DEFAULT_SETTINGS } from "./customerEmail";
import { takeNextEmail } from "./emailMoments";
import { previewProductRow } from "./emailPreviewData";

const server = createRequire(import.meta.url)("../../../functions/bringBack.js");
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
afterEach(() => { vi.restoreAllMocks(); document.body.innerHTML = ""; });

test("the preview and the server agree on the words and the products", () => {
  expect(DEFAULT_SETTINGS.first_hello).toEqual(server.FIRST_HELLO_TEMPLATE);
  expect(DEFAULT_SETTINGS.missed_you).toEqual(server.MISSED_YOU_TEMPLATE);
  const esc = (v: unknown) => String(v).replace(/&/g, "&amp;");
  const items = [{ title: "Salt & Sea", price: "$20.00", photo: "https://x.example/a.jpg", url: "#" }, { title: "Tram", price: "", photo: "", url: "#" }];
  for (const theme of ["light", "dark"]) expect(previewProductRow(items, theme)).toBe(server.productRow(items, theme, esc));
});

test("what each email has done, in a few words", () => {
  const f = { hello: { sent: 18, back: 4 }, missed: { sent: 0, back: 0, people: 31 } };
  expect(figureLine("first_hello", f, true)).toBe("18 sent, 4 bought again");
  expect(figureLine("missed_you", f, true)).toBe("Goes to 31 people this month");
  expect(figureLine("missed_you", f, false)).toBe("Would go to 31 people this month");
  expect(figureLine("missed_you", { ...f, missed: { sent: 0, back: 0, people: 0 } }, false)).toBe("");
  expect(figureLine("missed_you", null, true)).toBe("");
});

test("turning one on saves both choices, and Change the words opens that email", async () => {
  vi.spyOn(adminApi, "getNotificationSettings").mockResolvedValue({ first_hello: { subject: "Hello!" } });
  vi.spyOn(adminApi, "getBringBackFigures").mockRejectedValue(new Error("offline"));
  vi.spyOn(adminApi, "getBooks").mockResolvedValue([] as any);
  const save = vi.spyOn(adminApi, "setBringBack").mockResolvedValue(undefined);
  const root = document.body.appendChild(document.createElement("div"));
  await act(async () => { createRoot(root).render(<BringBack settings={{ location: {} }} />); });
  await act(async () => {});
  const button = (name: string) => [...document.querySelectorAll<HTMLButtonElement>("button")].filter((b) => b.textContent === name || b.getAttribute("aria-label") === name);
  expect(document.body.textContent).not.toContain("Waiting for your postal address");
  await act(async () => { button("Send “A hello after the first order”")[0].click(); });
  expect(document.body.textContent).toContain("Waiting for your postal address");
  await act(async () => { button("Save")[0].click(); });
  expect(save).toHaveBeenCalledWith({ first_hello: { enabled: true, delayDays: 2 }, missed_you: { enabled: false, afterDays: 90 } });
  await act(async () => { button("Change the words")[1].click(); });
  expect(takeNextEmail()).toEqual({ id: "missed_you", back: { label: "Bring people back", hash: "bring-people-back" } });
  expect(takeNextEmail()).toBeNull();
});
