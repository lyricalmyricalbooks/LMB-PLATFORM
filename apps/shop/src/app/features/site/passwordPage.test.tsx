// @vitest-environment jsdom
// Password pages (plan "Studio to Shopify/Squarespace level", phase 5): the title and a password box until the right
// password, then the page's words; only addresses on the public list ask the server.
import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router";
import { beforeEach, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  data: { settings: { design: {}, policies: {}, passwordPages: { p9: "trade" } }, books: [], pages: [], loading: false, fresh: true } as any,
  asked: [] as any[],
  seo: [] as any[],
}));
vi.mock("./useSiteData", () => ({ useSiteData: () => state.data, useMembershipsLive: () => false }));
vi.mock("./membershipLive", () => ({ useMembershipsLive: () => false }));
vi.mock("../../admin/api", () => ({ adminApi: { getPageBySlug: vi.fn() } }));
vi.mock("./StoreFooter", () => ({ StoreFooter: () => <footer>Footer</footer> }));
vi.mock("./StoreHeader", () => ({ StoreHeader: () => <header>Shop navigation</header> }));
vi.mock("./StorefrontThemeStyle", () => ({ StorefrontThemeStyle: () => null }));
vi.mock("./NotFoundPage", () => ({ NotFoundContent: () => <p>Missing page</p> }));
vi.mock("../../lib/seo", () => ({ useSEO: (seo: any) => { state.seo.push(seo); } }));
vi.mock("../../components/sectionRender", () => ({ TemplateSections: () => null, GlobalSections: () => null }));
vi.mock("../../components/SectionComponents", async () => {
  const { createContext, useContext } = await import("react");
  const CurrentPageContext = createContext<any>({});
  return { CurrentPageContext, PageContentSection: () => { const page = useContext(CurrentPageContext); return <main>{page.title} {page.body}</main>; } };
});
vi.mock("../../lib/functionsBase", () => ({
  functionFetch: async (_name: string, init: any) => {
    const body = JSON.parse(init.body);
    state.asked.push(body);
    const page = { id: "p9", slug: "trade", title: "Trade prices" };
    if (body.slug !== "trade") return new Response(JSON.stringify({ code: "not_found" }), { status: 404 });
    if (body.password === "letmein") return new Response(JSON.stringify({ locked: false, page: { ...page, body: "The secret list" } }), { status: 200 });
    return new Response(JSON.stringify({ locked: true, ...(body.password ? { wrong: true } : {}), page }), { status: 200 });
  },
}));
import { PageView } from "./PageView";
import { isPasswordPage } from "./passwordPage";

beforeEach(() => { state.asked.length = 0; state.seo.length = 0; sessionStorage.clear(); (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true; });

async function open(path: string) {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  await act(async () => root.render(<MemoryRouter initialEntries={[path]}><Routes><Route path="/page/:slug" element={<PageView />} /></Routes></MemoryRouter>));
  await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
  return { container, root };
}
async function typeAndOpen(container: HTMLElement, password: string) {
  const input = container.querySelector<HTMLInputElement>("#fm-page-password")!;
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  await act(async () => { setter.call(input, password); input.dispatchEvent(new Event("input", { bubbles: true })); });
  await act(async () => { container.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })); });
  await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
}

it("shows the title and a password box, says when the password is wrong, then opens the page and keeps it open", async () => {
  const { container, root } = await open("/page/trade");
  expect(container.textContent).toContain("Trade prices");
  expect(container.textContent).toContain("This page needs a password");
  expect(container.textContent).not.toContain("secret");
  expect(state.seo.at(-1).noindex).toBe(true);
  await typeAndOpen(container, "guess");
  expect(container.querySelector('[role="alert"]')?.textContent).toBe("That password isn't right. Please try again.");
  await typeAndOpen(container, "letmein");
  expect(container.textContent).toContain("The secret list");
  expect(container.querySelector("#fm-page-password")).toBeNull();
  await act(async () => root.unmount());
  // Back on the page in the same tab: no box again.
  const again = await open("/page/trade");
  expect(again.container.textContent).toContain("The secret list");
  expect(state.asked.at(-1)).toMatchObject({ action: "pagePassword", slug: "trade", password: "letmein" });
  await act(async () => again.root.unmount());
});

it("never asks the server about an address that isn't a password page", async () => {
  const { container, root } = await open("/page/nowhere");
  expect(container.textContent).toContain("Missing page");
  expect(state.asked).toEqual([]);
  await act(async () => root.unmount());
  expect(isPasswordPage({ a: "trade" }, "trade")).toBe(true);
  expect(isPasswordPage(null, "trade")).toBe(false);
  expect(isPasswordPage({ a: "trade" }, undefined)).toBe(false);
});
