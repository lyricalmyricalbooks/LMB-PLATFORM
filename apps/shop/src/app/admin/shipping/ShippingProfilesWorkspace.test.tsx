// @vitest-environment jsdom
// Prices and places in a shop with no shipping prices yet: it opens on an empty set to fill in, never a blank page.
import { act, useState } from "react";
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

it("a save that stops half way carries on with the profile it made, and never makes it twice", async () => {
  api.createShippingProfile.mockClear();
  api.assignProductsToShippingProfile.mockRejectedValueOnce(new Error("offline")).mockResolvedValue(undefined);
  const root = document.createElement("div");
  document.body.replaceChildren(root);
  const zones = [{ id: "z", name: "Everywhere else", countries: [], continents: [], regions: [], restOfWorld: true, rates: [{ id: "r", name: "Standard", type: "flat", enabled: true, base: 5, additional: 0 }] }];
  await act(async () => { createRoot(root).render(<ProfilesWorkspace profiles={[{ id: "general-profile", name: "General", zones }]} books={[{ id: "b1", title: "Mug" }]} refreshProfiles={() => {}} reloadBooks={() => {}} />); });
  const button = (words: string) => [...root.querySelectorAll("button")].find((b) => b.textContent?.trim() === words);
  await act(async () => { button("Duplicate")!.click(); });
  await act(async () => { button("Assign books")!.click(); });
  await act(async () => { root.querySelector<HTMLInputElement>(".spw-book input")!.click(); });
  await act(async () => { button("Save")!.click(); });
  await act(async () => { button("Save")!.click(); });
  expect(api.createShippingProfile).toHaveBeenCalledTimes(1);
  expect(api.assignProductsToShippingProfile.mock.calls).toEqual([["made", ["b1"], []], ["made", ["b1"], []]]);
});

it("Discard after a save that stopped half way shows the profile it made", async () => {
  api.createShippingProfile.mockClear();
  api.assignProductsToShippingProfile.mockRejectedValueOnce(new Error("offline"));
  const root = document.createElement("div");
  document.body.replaceChildren(root);
  const zones = [{ id: "z", name: "Everywhere else", countries: [], continents: [], regions: [], restOfWorld: true, rates: [{ id: "r", name: "Standard", type: "flat", enabled: true, base: 5, additional: 0 }] }];
  const general = { id: "general-profile", name: "General", zones };
  const books = [{ id: "b1", title: "Mug" }];
  function Page() {
    const [profiles, setProfiles] = useState<any[]>([general]);
    return <ProfilesWorkspace profiles={profiles} books={books} refreshProfiles={async () => setProfiles([general, ...api.createShippingProfile.mock.calls.map(([p]) => ({ ...p, id: "made" }))])} reloadBooks={() => {}} />;
  }
  await act(async () => { createRoot(root).render(<Page />); });
  const button = (words: string) => [...root.querySelectorAll("button")].find((b) => b.textContent?.trim() === words);
  const listed = () => root.querySelector(".spw-rail")!.textContent;
  await act(async () => { button("Duplicate")!.click(); });
  await act(async () => { button("Assign books")!.click(); });
  await act(async () => { root.querySelector<HTMLInputElement>(".spw-book input")!.click(); });
  await act(async () => { button("Save")!.click(); });
  await act(async () => { button("Discard")!.click(); });
  expect(listed()).toContain(api.createShippingProfile.mock.calls[0][0].name);
  expect(button("Save")).toBeUndefined();
});
