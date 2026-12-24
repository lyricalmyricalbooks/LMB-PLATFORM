// @vitest-environment jsdom
// Prices and places in a shop with no shipping prices yet: it opens on an empty set to fill in, never a blank page.
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const api = vi.hoisted(() => ({ createShippingProfile: vi.fn(async (_p: any) => ({ id: "made" })), updateShippingProfile: vi.fn(), deleteShippingProfile: vi.fn(), assignProductsToShippingProfile: vi.fn(), getAllBooks: vi.fn(async () => []) }));
vi.mock("../api", () => ({ adminApi: api }));
import { ProfilesWorkspace } from "./ShippingProfilesWorkspace";

it("a shop with no shipping prices gets one empty profile, saved only when the owner presses Save", async () => {
  const root = document.createElement("div");
  document.body.replaceChildren(root);
  await act(async () => { createRoot(root).render(<ProfilesWorkspace profiles={[]} books={[{ id: "b1", title: "Mug" }]} refreshProfiles={() => {}} reloadBooks={() => {}} />); });
  const button = (words: string) => [...root.querySelectorAll("button")].find((b) => b.textContent?.trim() === words);
  expect(root.querySelector<HTMLInputElement>("[aria-label='Profile name']")?.value).toBe("Standard shipping");
  expect(button("Save")).toBeUndefined();
  await act(async () => { button("Add “Everywhere else”")!.click(); });
  expect(button("Save")).toBeTruthy();
  expect(api.createShippingProfile).not.toHaveBeenCalled();
});
