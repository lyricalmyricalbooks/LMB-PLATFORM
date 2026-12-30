// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const subscribe = vi.hoisted(() => vi.fn());
vi.mock("./newsletterSignup", async (real) => ({ ...(await real<any>()), subscribeNewsletter: subscribe }));
import { TellMeWhen } from "./TellMeWhen";
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root, at: HTMLElement;
beforeEach(async () => {
  subscribe.mockReset().mockResolvedValue(undefined);
  // jsdom has no dialogs.
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
  window.history.replaceState(null, "", "/");
  at = document.body.appendChild(document.createElement("div"));
  root = createRoot(at);
  await act(async () => root.render(<><a href="#tell-me-when"><span>Tell me when</span></a><TellMeWhen design={{}} /></>));
  await act(async () => at.querySelector("span")!.click());
});
afterEach(async () => { await act(async () => root.unmount()); at.remove(); });
const type = (value: string) => act(async () => {
  const box = at.querySelector("input")!;
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(box, value);
  box.dispatchEvent(new Event("input", { bubbles: true }));
});
const send = () => act(async () => at.querySelector("form")!.requestSubmit());

it("opens from the button and puts the email on the newsletter list", async () => {
  expect(at.querySelector("dialog")!.open).toBe(true);
  await type("reader@example.com"); await send();
  expect(subscribe).toHaveBeenCalledWith("reader@example.com", "opening-day");
  expect(at.querySelector("[role=status]")).toBeTruthy();
});
it("asks again for a wrong address, and says so when it couldn't be saved", async () => {
  await send();
  expect(at.querySelector("[role=alert]")).toBeTruthy();
  expect(subscribe).not.toHaveBeenCalled();
  subscribe.mockRejectedValue(new Error("offline"));
  await type("reader@example.com");
  expect(at.querySelector("[role=alert]")).toBeNull();
  await send();
  expect(at.querySelector("[role=alert]")).toBeTruthy();
});
it("never adds an address from the designer", async () => {
  window.history.replaceState(null, "", "/?preview=true");
  await type("reader@example.com"); await send();
  expect(at.querySelector("[role=status]")).toBeTruthy();
  expect(subscribe).not.toHaveBeenCalled();
});
