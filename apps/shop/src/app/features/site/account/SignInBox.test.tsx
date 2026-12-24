// @vitest-environment jsdom
import { act, createElement as h } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

let onUser: ((u: unknown) => void) | null = null;
const signInWithEmailLink = vi.fn(async () => { onUser?.({ uid: "u1" }); });
const signInWithPopup = vi.fn();
vi.mock("firebase/auth", () => ({
  GoogleAuthProvider: class {}, signInWithEmailLink, signInWithPopup,
  onAuthStateChanged: (_a: unknown, cb: (u: unknown) => void) => { onUser = cb; cb(null); return () => {}; },
}));
vi.mock("../../../../lib/firebase", () => ({ auth: {}, googleProvider: {} }));
const functionFetch = vi.fn();
vi.mock("../../../lib/functionsBase", () => ({ functionFetch }));
const { SignInBox } = await import("./SignInBox");

let box: HTMLElement, root: ReturnType<typeof createRoot>;
const reply = (status: number, body: unknown) => functionFetch.mockResolvedValueOnce(new Response(JSON.stringify(body), { status }));
const type = (sel: string, value: string) => act(async () => {
  const el = box.querySelector<HTMLInputElement>(sel)!;
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(el, value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
});
const submit = () => act(async () => { box.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })); });
const mount = async (props: any = {}) => { await act(async () => root.render(h(SignInBox, { design: {}, ...props }))); };
beforeEach(() => { box = document.body.appendChild(document.createElement("div")); root = createRoot(box); });
afterEach(async () => { await act(async () => root.unmount()); box.remove(); vi.clearAllMocks(); functionFetch.mockReset(); window.history.replaceState(null, "", "/"); });

it("signs in with the emailed code as soon as six digits are in, and closes once", async () => {
  const onSignedIn = vi.fn();
  await mount({ onSignedIn, email: "maya@example.com" });
  reply(200, { ok: true, id: "req" });
  await submit();
  expect(box.textContent).toContain("We sent a six-digit code to maya@example.com");
  reply(200, { ok: true, link: "https://shop.example/go" });
  await type("input[name=code]", "042 917");
  expect(JSON.parse(functionFetch.mock.calls[1][1].body)).toEqual({ action: "signInCodeCheck", id: "req", email: "maya@example.com", code: "042917" });
  expect(signInWithEmailLink).toHaveBeenCalledWith({}, "maya@example.com", "https://shop.example/go");
  expect(onSignedIn).toHaveBeenCalledTimes(1);
});

it("a wrong code says so, empties the boxes and can be typed again", async () => {
  await mount({ email: "maya@example.com" });
  reply(200, { ok: true, id: "req" });
  await submit();
  reply(400, { code: "wrong_code" });
  await type("input[name=code]", "111111");
  expect(box.querySelector("[role=alert]")?.textContent).toBe("That code isn't right. Please check the newest email.");
  expect(box.querySelector<HTMLInputElement>("input[name=code]")!.value).toBe("");
  await type("input[name=code]", "0");
  expect(box.querySelector("[role=alert]")).toBeNull();
});

it("closing the Google window is not an error; anything else is", async () => {
  await mount();
  const google = () => act(async () => { [...box.querySelectorAll("button")].find(b => b.textContent === "Continue with Google")!.click(); });
  signInWithPopup.mockRejectedValueOnce({ code: "auth/popup-closed-by-user" });
  await google();
  expect(box.querySelector("[role=alert]")).toBeNull();
  signInWithPopup.mockRejectedValueOnce(new Error("blocked"));
  await google();
  expect(box.querySelector("[role=alert]")?.textContent).toContain("Google");
});

it("never sends an email from the designer's preview", async () => {
  window.history.replaceState(null, "", "/?preview=true");
  await mount({ email: "maya@example.com" });
  await submit();
  expect(functionFetch).not.toHaveBeenCalled();
});
