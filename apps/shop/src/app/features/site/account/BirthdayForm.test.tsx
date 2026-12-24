// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const saveBirthday = vi.hoisted(() => vi.fn());
vi.mock("./accountHome", () => ({ saveBirthday }));
import { BirthdayForm } from "./BirthdayForm";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let root: ReturnType<typeof createRoot>, box: HTMLElement;
const onSaved = vi.fn();
const show = (day: string) => act(async () => root.render(<BirthdayForm design={{}} day={day} offer="$5 off" onSaved={onSaved} />));
const pick = (n: number, value: string) => act(async () => { const s = box.querySelectorAll("select")[n]; s.value = value; s.dispatchEvent(new Event("change", { bubbles: true })); });
const button = () => box.querySelector("button")!;
const press = () => act(async () => { box.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })); });
beforeEach(() => { box = document.body.appendChild(document.createElement("div")); root = createRoot(box); saveBirthday.mockReset(); onSaved.mockReset(); });
afterEach(() => { act(() => root.unmount()); box.remove(); });

test("asks for a day and a month, never a year, and saves both together", async () => {
  await show("");
  expect(box.textContent).toContain("$5 off");
  expect(box.querySelectorAll("select, input")).toHaveLength(2);
  await pick(0, "03");
  expect(button().disabled).toBe(true);
  await pick(1, "09");
  saveBirthday.mockResolvedValue("03-09");
  await press();
  expect(saveBirthday).toHaveBeenCalledWith("03-09");
  expect(onSaved).toHaveBeenCalledWith("03-09");
});

test("a shorter month drops a day it doesn't have, and emptying both takes it off", async () => {
  await show("01-31");
  await pick(0, "02");
  expect(box.querySelectorAll("select")[1].value).toBe("");
  await pick(0, "");
  saveBirthday.mockResolvedValue("");
  await press();
  expect(onSaved).toHaveBeenCalledWith("");
});

test("a save that fails keeps what they picked", async () => {
  await show("");
  await pick(0, "03"); await pick(1, "09");
  saveBirthday.mockResolvedValue(null);
  await press();
  expect(onSaved).not.toHaveBeenCalled();
  expect(box.querySelectorAll("select")[1].value).toBe("09");
});
