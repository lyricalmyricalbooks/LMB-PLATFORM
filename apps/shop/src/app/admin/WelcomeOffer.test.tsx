// @vitest-environment jsdom
// Newsletter › Welcome offer: choices save together, the previews follow them, and it asks for the address it needs.
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, test, vi } from "vitest";
import { USUAL_WELCOME, welcomeChoice, welcomeOnWebsite } from "../../shared/welcomeOffer";
import { welcomeLine, welcomeOfferFrom } from "../features/site/welcomeOffer";
import { adminApi } from "./api";
import { hashForRoute, routeFromHash } from "./adminRoute";
import { takeNextEmail } from "./emailMoments";
import { WelcomeOffer } from "./WelcomeOffer";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
afterEach(() => { vi.restoreAllMocks(); document.body.innerHTML = ""; });

async function open(settings: any, saved: any = {}) {
  vi.spyOn(adminApi, "getNotificationSettings").mockResolvedValue(saved);
  vi.spyOn(adminApi, "getWelcomeFigures").mockResolvedValue({ sent: 64, orders: 1, sold: 6000, saved: 0 });
  vi.spyOn(adminApi, "getBooks").mockResolvedValue([] as any);
  const root = document.body.appendChild(document.createElement("div"));
  await act(async () => { createRoot(root).render(<WelcomeOffer settings={settings} onBack={() => {}} />); });
  await act(async () => {});
}
const button = (name: string) => [...document.querySelectorAll<HTMLButtonElement>("button")].find((b) => b.textContent === name || b.getAttribute("aria-label") === name)!;
const pick = async (label: string, value: string) => act(async () => {
  const el = document.querySelector<HTMLSelectElement>(`select[aria-label="${label}"]`)!;
  el.value = value;
  el.dispatchEvent(new Event("change", { bubbles: true }));
});

test("turning it on with free shipping and no last day saves all three together", async () => {
  await open({ location: {} });
  const save = vi.spyOn(adminApi, "setWelcomeOffer").mockImplementation(async (c) => c);
  expect(document.body.textContent).toContain("10% off your first order");
  expect(document.body.textContent).toContain("first order from 64 people who joined");
  expect(document.body.textContent).not.toContain("Taken off");
  expect(document.body.textContent).not.toContain("Waiting for your postal address");
  await pick("What they get", "freeship");
  await pick("How long the code works", "any");
  await act(async () => { document.querySelector<HTMLElement>('[role="switch"], input[type="checkbox"]')!.click(); });
  expect(document.body.textContent).toContain("Free shipping on your first order");
  expect(document.body.textContent).toContain("Waiting for your postal address");
  await act(async () => { button("Save").click(); });
  expect(save).toHaveBeenCalledWith({ enabled: true, offer: { type: "freeship", value: 0 }, days: null });
  await act(async () => { button("Change the words").click(); });
  expect(takeNextEmail()).toEqual({ id: "welcome_offer", back: { label: "Welcome offer", hash: "newsletter/welcome" } });
});

test("an amount and a length of the owner's own open ready to change", async () => {
  await open({ location: { city: "Halifax" } }, { welcome_offer: { enabled: true, offer: { type: "fixed", value: 8 }, days: 45 } });
  expect(document.querySelector<HTMLInputElement>('[aria-label="How much off"]')!.value).toBe("8");
  expect(document.querySelector<HTMLInputElement>('[aria-label^="Days, 1 to"]')!.value).toBe("45");
  expect(button("Save").disabled).toBe(true);
});

test("the page has its own address, and Newsletter keeps the plain one", () => {
  expect(routeFromHash("#newsletter/welcome")).toMatchObject({ tab: "newsletter", subTab: "nl-welcome" });
  expect(hashForRoute({ tab: "newsletter", subTab: "nl-welcome" })).toBe("#newsletter/welcome");
  expect(hashForRoute({ tab: "newsletter" })).toBe("#newsletter");
});

test("the website promises something only while it's on and the shop has an address", () => {
  expect(welcomeOnWebsite({ enabled: false })).toBeNull();
  const welcomeOffer = welcomeOnWebsite({ enabled: true });
  expect(welcomeOffer).toEqual(USUAL_WELCOME.offer);
  expect(welcomeOfferFrom({ welcomeOffer })).toBeNull();
  expect(welcomeOfferFrom({ welcomeOffer, location: { city: "Halifax" } })).toEqual(USUAL_WELCOME.offer);
  expect(welcomeLine({ language: "fr" }, USUAL_WELCOME.offer)).toMatch(/10/);
});

test("senseless saved choices fall back to the usual ones", () => {
  expect(welcomeChoice({ enabled: true, offer: { type: "percentage", value: -4 }, days: 9999 } as any)).toMatchObject({ offer: { type: "percentage" }, days: 14 });
});
