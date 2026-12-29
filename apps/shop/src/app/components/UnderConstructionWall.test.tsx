// @vitest-environment jsdom
// Coming-soon page (plan "Studio to Shopify/Squarespace level", phase 5): the poster stays the default; "shop" draws the
// calm look; either can show an opening date and a "tell me when you open" box that joins the newsletter.
import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router";
import { beforeEach, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ design: {} as any, joined: [] as any[] }));
vi.mock("../features/site/useSiteData", () => ({ useLiveDesign: () => state.design }));
vi.mock("../features/site/StorefrontThemeStyle", () => ({ StorefrontThemeStyle: () => null }));
vi.mock("../lib/practiceHint", () => ({ practiceHint: () => false }));
vi.mock("../features/site/newsletterSignup", () => ({
  isEmailAddress: (e: string) => /@/.test(e),
  subscribeNewsletter: async (email: string, source: string) => { state.joined.push({ email, source }); },
}));
import { UnderConstructionWall } from "./UnderConstructionWall";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let host: HTMLDivElement;
beforeEach(() => { state.joined = []; host = document.createElement("div"); document.body.replaceChildren(host); });

async function draw(design: any) {
  state.design = design;
  const root = createRoot(host);
  await act(async () => { root.render(<MemoryRouter><UnderConstructionWall /></MemoryRouter>); });
  return root;
}

it("stays hidden until switched on, and the poster is still the default look", async () => {
  await draw({});
  expect(host.textContent).toBe("");
  await draw({ showUnderConstruction: true });
  expect(host.textContent).toContain("construction.");
  expect(host.querySelector("[data-soon-look]")).toBeNull();
  expect(host.querySelector(".fm-soon-signup")).toBeNull();
  expect(host.querySelector(".fm-soon-date")).toBeNull();
});

it("draws the shop's look with its name, the opening date and the email box", async () => {
  await draw({ showUnderConstruction: true, underConstructionLook: "shop", underConstructionDate: "12 January", underConstructionSignup: true, copy: { siteName: "Moth Goods" } });
  expect(host.querySelector("[data-soon-look='shop']")).not.toBeNull();
  expect(host.textContent).toContain("Moth Goods");
  expect(host.textContent).toContain("Opening soon");
  expect(host.textContent).toContain("Opening 12 January");
  const input = host.querySelector<HTMLInputElement>("#fm-soon-email")!;
  const form = host.querySelector("form")!;
  await act(async () => { form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })); });
  expect(host.textContent).toContain("Please check your email address.");
  expect(state.joined).toEqual([]);
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  await act(async () => { setter.call(input, "reader@example.com"); input.dispatchEvent(new Event("input", { bubbles: true })); });
  await act(async () => { form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })); });
  expect(state.joined).toEqual([{ email: "reader@example.com", source: "coming-soon" }]);
  expect(host.textContent).toContain("Check your inbox to confirm");
});

it("never covers an invoice's payment page, only that page", async () => {
  state.design = { showUnderConstruction: true };
  for (const [at, covered] of [[`/track?invoicePay=${"a".repeat(32)}`, false], ["/track", true], ["/track?invoicePay=x", true], [`/?invoicePay=${"a".repeat(32)}`, true]] as const) {
    const root = createRoot(host);
    await act(async () => { root.render(<MemoryRouter initialEntries={[at]}><UnderConstructionWall /></MemoryRouter>); });
    expect(host.textContent !== "", at).toBe(covered);
    await act(async () => { root.unmount(); });
  }
});

it("never covers the admin", async () => {
  state.design = { showUnderConstruction: true, underConstructionLook: "shop" };
  const root = createRoot(host);
  await act(async () => { root.render(<MemoryRouter initialEntries={["/admin"]}><UnderConstructionWall /></MemoryRouter>); });
  expect(host.textContent).toBe("");
});

it("in Studio's preview shows the website, private or not, until Studio opens the coming-soon page", async () => {
  window.history.replaceState({}, "", "/?preview=true");
  try {
    await draw({ showUnderConstruction: true });
    expect(host.textContent).toBe("");
    await act(async () => { window.dispatchEvent(new CustomEvent("fm:studio-open-overlay", { detail: { overlay: "soon" } })); });
    expect(host.textContent).toContain("construction.");
    await act(async () => { window.dispatchEvent(new CustomEvent("fm:studio-open-overlay", { detail: { overlay: "close" } })); });
    expect(host.textContent).toBe("");
  } finally { window.history.replaceState({}, "", "/"); }
});
