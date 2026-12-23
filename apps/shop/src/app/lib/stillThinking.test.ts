// @vitest-environment jsdom
import { beforeEach, expect, test, vi } from "vitest";
import { createRequire } from "module";
const m = vi.hoisted(() => ({ marketing: true, user: null as any, owner: false, calls: [] as any[], answer: { on: true } as any }));
vi.mock("./consent", () => ({ consentAllows: () => m.marketing }));
vi.mock("../../lib/authSession", () => ({ restoredUser: async () => m.user }));
vi.mock("./ownerDevice", () => ({ isOwnerDevice: () => m.owner, looksAutomated: () => false }));
vi.mock("./trackingGuard", () => ({ inEditorPreview: () => false }));
vi.mock("../features/site/themePreview", () => ({ inThemePreview: () => false }));
vi.mock("./functionsBase", () => ({ functionFetch: async (_n: string, init: any) => { m.calls.push({ ...JSON.parse(init.body), auth: init.headers.Authorization }); return { ok: true, json: async () => m.answer }; } }));
import { forgetReader, noteLook, rememberReader } from "./stillThinking";
import { previewProductCard, previewProducts } from "../admin/emailPreviewData";

const TOKEN = "a".repeat(40);
beforeEach(() => { localStorage.clear(); sessionStorage.clear(); Object.assign(m, { marketing: true, user: null, owner: false, calls: [], answer: { on: true } }); });

test("a visitor nobody can name sends nothing", async () => {
  await noteLook("b1");
  expect(m.calls).toEqual([]);
});

test("the browser that confirmed the newsletter says who it is, until it unsubscribes", async () => {
  rememberReader(" Ann@Example.com ", TOKEN);
  await noteLook("b1");
  expect(m.calls).toEqual([{ action: "noteLook", bookId: "b1", email: "ann@example.com", token: TOKEN, auth: undefined }]);
  forgetReader();
  await noteLook("b1");
  expect(m.calls).toHaveLength(1);
});

test("a signed-in shopper sends their sign-in, never a typed address", async () => {
  rememberReader("other@example.com", TOKEN);
  m.user = { getIdToken: async () => "tok" };
  await noteLook("b1");
  expect(m.calls).toEqual([{ action: "noteLook", bookId: "b1", auth: "Bearer tok" }]);
});

test("no marketing cookies, or the owner's own device: nothing kept, nothing sent", async () => {
  m.marketing = false;
  rememberReader("ann@example.com", TOKEN);
  expect(localStorage.length).toBe(0);
  m.user = { getIdToken: async () => "tok" };
  await noteLook("b1");
  m.marketing = true; m.owner = true;
  await noteLook("b1");
  expect(m.calls).toEqual([]);
});

test("once the server says it's off, the visit stops asking", async () => {
  m.user = { getIdToken: async () => "tok" }; m.answer = { on: false };
  await noteLook("b1"); await noteLook("b2");
  expect(m.calls).toHaveLength(1);
});

test("the admin's preview draws the product exactly as the server's email does", () => {
  const { productCard } = createRequire(import.meta.url)("../../../functions/stillThinking.js");
  const escapeHtml = (v: unknown) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
  for (const theme of ["light", "dark"]) for (const photo of ["https://x.example/a.jpg", ""]) {
    const product = { title: "Odes & <More>", price: "CA$20.00", photo };
    expect(previewProductCard(product, theme)).toBe(productCard({ ...product, url: "#", theme, escapeHtml }));
  }
  expect(previewProducts([{ title: "Draft", status: "draft" }, { title: "Plain" }, { title: "Pictured", photos: [{ url: "https://x.example/a.jpg" }] }], () => "$1")).toEqual([{ title: "Pictured", price: "$1", photo: "https://x.example/a.jpg" }, { title: "Plain", price: "$1", photo: "" }]);
  expect(previewProducts([], () => "")).toEqual([]);
});
