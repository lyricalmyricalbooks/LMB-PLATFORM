// @vitest-environment jsdom
// Settings › Security as the admin opens it, with no Firebase helper handed in: it must draw and then settle.
import { act, createElement as h } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";

const factors = vi.fn(() => []);
vi.mock("../../lib/firebase", () => ({ auth: { currentUser: { email: "owner@example.com" } } }));
vi.mock("./api", () => ({ adminApi: { getPublicSettings: async () => ({}) } }));
vi.mock("./adminTwoStep", async (load) => ({ ...(await load<typeof import("./adminTwoStep")>()), firebaseTwoStep: () => ({ factors }), backupApiFor: () => null }));
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const { SecuritySettings } = await import("./SecuritySettings");

it("reads the sign-in apps once, not on every render", async () => {
  const root = createRoot(document.body.appendChild(document.createElement("div")));
  await act(async () => { root.render(h(SecuritySettings, {})); });
  await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
  expect(factors.mock.calls.length).toBeLessThan(5);
  act(() => root.unmount());
});
