// @vitest-environment jsdom
// The redesigned Shipping pages pressed the way an owner does: from the first question to one Save, a price changed from
// Overview, a save that fails, places that move, a delete, and work left for later. The shop is made up.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const w = vi.hoisted(() => ({ profiles: [] as any[], books: [] as any[], fail: "", calls: [] as any[], made: 0 }));
const copy = vi.hoisted(() => (v: any) => JSON.parse(JSON.stringify(v)));
const act_ = vi.hoisted(() => (name: string, fn: (...a: any[]) => any) => async (...a: any[]) => { w.calls.push([name, ...a]); if (w.fail === name) { w.fail = ""; throw Object.assign(new Error("Failed to fetch"), { code: "unavailable" }); } return fn(...a); });
vi.mock("../api", () => ({ adminApi: {
  createShippingProfile: act_("create", (p) => { const id = `made-${++w.made}`; w.profiles.push({ ...copy(p), id }); return { id }; }),
  updateShippingProfile: act_("update", (id, p) => { w.profiles = w.profiles.map((x) => (x.id === id ? { ...x, ...copy(p), id } : x)); }),
  saveUsualShippingProfile: act_("usual", (p, was) => { w.profiles = [{ ...copy(p), id: "general-profile" }, ...w.profiles.filter((x) => x.id !== was)]; w.books = w.books.map((b) => (was && b.shippingProfileId === was ? { ...b, shippingProfileId: "general-profile" } : b)); return { id: "general-profile" }; }),
  assignProductsToShippingProfile: act_("assign", (to, add, removed = []) => { w.books = w.books.map((b) => (add.includes(b.id) ? { ...b, shippingProfileId: to } : removed.includes(b.id) ? { ...b, shippingProfileId: "general-profile" } : b)); }),
  deleteShippingProfile: act_("delete", (id) => { w.profiles = w.profiles.filter((p) => p.id !== id); }),
} }));
vi.mock("../../../lib/firebase", () => ({ auth: {}, db: {}, app: {} }));
import { useState } from "react";
import { ShipDesk } from "./ShipDesk";

const rate = (id: string, base: any, additional: any = 0, more: any = {}) => ({ id, name: "Standard", type: "flat", enabled: true, base, additional, deliveryDays: "3-7", ...more });
const zone = (id: string, name: string, where: any, rates: any[]) => ({ id, name, countries: [], continents: [], regions: [], restOfWorld: false, ...where, rates });
const usual = (id = "general-profile") => ({ id, name: "Usual prices", zones: [zone("ca", "Canada", { countries: ["CA"] }, [rate("a", 9, 4)]), zone("us", "United States", { countries: ["US"] }, [rate("b", 13, 5)]), zone("rest", "Everywhere else", { restOfWorld: true }, [rate("c", 22, 8)])] });
const goods = () => [["mug", "Mug", 28, "420 g"], ["print", "Print", 24, "90 g"], ["stool", "Stool", 220, "5.4 kg"]].map(([id, title, price, weight]) => ({ id, title, price, weight, status: "live" }));

let root: Root, box: HTMLElement;
function Shop({ settings, live = [] }: any) {
  const [, again] = useState(0), [view, setView] = useState<any>("overview"), [home, setHome] = useState(0);
  const refresh = async () => { again((n) => n + 1); };
  return <main><button type="button" onClick={() => { setHome((n) => n + 1); setView("profiles"); }}>Profiles tab</button><output>{view}</output>
    {(view === "overview" || view === "profiles") && <ShipDesk view={view} home={home} profiles={w.profiles} books={w.books} settings={settings} live={live} refreshProfiles={refresh} reloadBooks={refresh} onView={setView} onAddress={() => w.calls.push(["address"])} />}</main>;
}
const open = async (props: any = {}) => { box = document.createElement("div"); document.body.replaceChildren(box); root = createRoot(box); await act(async () => { root.render(<Shop settings={{ location: { street: "18 Harbour Road", city: "Lunenburg", state: "NS", zip: "B0J 2C0", country: "Canada" }, ...props.settings }} live={props.live} />); }); };
const words = (el: Element | null | undefined) => (el?.textContent || "").replace(/\s+/g, " ").trim();
const find = (name: string, within: ParentNode = document) => [...within.querySelectorAll<HTMLElement>("button")].find((b) => (b.getAttribute("aria-label") || words(b)) === name || words(b) === name);
const press = async (name: string, within?: ParentNode) => { const b = find(name, within); if (!b) throw new Error(`No button "${name}" in: ${[...document.querySelectorAll("button")].map(words).join(" | ")}`); await act(async () => { b.click(); }); };
const box_ = (label: string, within: ParentNode = document) => { const l = [...within.querySelectorAll("label")].find((x) => words(x) === label || words(x.querySelector("span")) === label); return (l?.querySelector("input") || (l?.htmlFor && document.getElementById(l.htmlFor))) as HTMLInputElement; };
const type = async (el: HTMLInputElement | HTMLSelectElement, value: string) => { await act(async () => { const proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype; Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(el, value); el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? "change" : "input", { bubbles: true })); }); };
const price = (place: string) => words([...document.querySelectorAll(".shn-pays li")].find((li) => words(li.querySelector("b")) === place)?.querySelector("em"));
const says = (text: string) => expect(words(document.body)).toContain(text);

beforeEach(() => { localStorage.clear(); w.profiles = [usual()]; w.books = goods(); w.fail = ""; w.calls = []; w.made = 0; Element.prototype.scrollIntoView = () => {}; });
afterEach(async () => { await act(async () => { root.unmount(); }); });

it("makes a profile from one answer, with one Save", async () => {
  await open();
  says("Yes, all 3 books have a delivery price"); says("Sent from 18 Harbour Road, Lunenburg, NS");
  await press("Profiles tab"); says("One is enough for most shops");
  await press("New profile"); says("What's different about these books?");
  await press("Heavy or largeThey cost more to send.");
  expect(price("Canada")).toBe("CA$18.00");
  says("Stool weighs 1.5 kg or more"); says("usually CA$9.00");
  await press("Add it");
  await type(document.getElementById(document.querySelector(".shn-zone")!.id.replace("-row", "-base")) as HTMLInputElement, "20");
  expect(price("Canada")).toBe("CA$20.00"); says("Mug in the same bag");
  await press("Save profile");
  expect(w.calls.map((c) => c[0])).toEqual(["create", "assign"]);
  expect(w.calls[1]).toEqual(["assign", "made-1", ["stool"], []]);
  expect(w.calls[0][1]).toMatchObject({ name: "Heavy and large", onlyThese: false, handlingFee: null });
  expect(w.calls[0][1]).not.toHaveProperty("id");
  expect(document.querySelector(".shn-rows li[data-hit] b")?.textContent).toBe("Heavy and large");
  says("For everything else"); expect(localStorage.length).toBe(0);
});

it("carries on after a save that stopped half way, and never makes a second one", async () => {
  await open(); await press("Profiles tab"); await press("New profile"); await press("FragileThey need more packing.");
  await press("Choose books"); await act(async () => { document.querySelector<HTMLInputElement>(".shn-ticks input")!.click(); }); await press("Use these");
  w.fail = "assign"; await press("Save profile");
  says("Your changes are still here."); expect(words(document.body)).not.toContain("Failed to fetch");
  await press("Try again");
  expect(w.calls.map((c) => c[0])).toEqual(["create", "assign", "update", "assign"]);
  expect(w.profiles.map((p) => p.name)).toEqual(["Usual prices", "Fragile"]);
  expect(w.books[0].shippingProfileId).toBe("made-1");
});

it("gives the shop's first profile the usual id before there is a second one", async () => {
  w.profiles = [usual("zz9")]; w.books = goods().map((b) => ({ ...b, shippingProfileId: "zz9" }));
  await open(); await press("Profiles tab"); await press("New profile"); await press("Something elseStart from your usual prices.");
  await press("Save profile"); expect(w.calls).toEqual([]);
  expect(document.getElementById("shn-name")!.getAttribute("aria-invalid")).toBe("true");
  await type(document.getElementById("shn-name") as HTMLInputElement, "Zines"); await press("Save profile");
  expect(w.calls.map((c) => c[0])).toEqual(["usual", "create"]);
  expect(w.profiles.map((p) => p.id)).toEqual(["general-profile", "made-1"]);
  expect(new Set(w.books.map((b) => b.shippingProfileId))).toEqual(new Set(["general-profile"]));
});

it("sets up a shop that has no prices at all", async () => {
  w.profiles = []; await open(); says("There are no delivery prices yet");
  await press("Set them up"); expect((document.getElementById("shn-name") as HTMLInputElement).value).toBe("Usual prices");
  says("Everything you sell uses these prices."); await press("Save profile");
  expect(w.calls.map((c) => c[0])).toEqual(["usual"]); expect(w.profiles[0].zones.length).toBe(4);
});

it("keeps unfinished work through a tab, a reload and Finish later, and throws it away when asked", async () => {
  await open(); await press("Profiles tab"); await press("Open Usual prices");
  await press("Profiles tab"); expect(document.querySelector(".shn-drafts")).toBeNull();
  await press("Open Usual prices"); await type(document.getElementById("shn-ca-base") as HTMLInputElement, "11");
  says("was CA$9.00"); await press("Profiles tab"); says("Has changes you haven't saved.");
  await act(async () => { root.unmount(); }); await open(); await press("Profiles tab");
  await press("Carry on: Usual prices"); expect((document.getElementById("shn-ca-base") as HTMLInputElement).value).toBe("11");
  await press("Undo changes"); expect((document.getElementById("shn-ca-base") as HTMLInputElement).value).toBe("9");
  await press("Profiles tab"); await press("New profile"); await press("FragileThey need more packing."); await press("Finish later");
  says("Not finished. No books picked."); await press("Throw away: Fragile");
  expect(document.querySelector(".shn-drafts")).toBeNull(); expect(w.calls).toEqual([]);
});

it("moves a place to the price it is picked for, and takes one out", async () => {
  await open(); await press("Profiles tab"); await press("Open Usual prices"); await press("Add a place");
  const win = document.querySelector(".rp-dialog")!; expect(find("Add it", win)!.hasAttribute("disabled")).toBe(true);
  await type(win.querySelector<HTMLInputElement>("input[type=search]")!, "nova");
  await act(async () => { win.querySelector<HTMLInputElement>(".shn-tree input")!.click(); });
  says("These provinces get this price. The rest of Canada keeps its own.");
  await press("Add it", win);
  const boxes = [...document.querySelectorAll(".shn-zn b")].map(words); expect(boxes).toEqual(["Canada", "United States", "Nova Scotia", "Everywhere else"]);
  says("Add a price for Nova Scotia"); expect(price("Nova Scotia")).toBe("Can't buy it");
  await press("More for United States"); await press("Take this place out");
  await press("More for Everywhere else"); await press("Stop sending there"); says("People there can't buy these.");
  await press("Send there too"); expect(document.querySelectorAll(".shn-zone").length).toBe(3);
});

it("adds a faster way, prices it another way and says what is wrong", async () => {
  await open(); await press("Profiles tab"); await press("Open Usual prices"); await press("Add a way to deliver");
  let win = document.querySelector(".rp-dialog")!; expect(words(win.querySelector(".shn-steps"))).toContain("1 × MugCA$19.00");
  await type(box_("Name people see at checkout", win), "Standard"); await press("Use this", win); says("Canada already has one called Standard");
  await type(box_("Name people see at checkout", win), "Express"); await press("Use this", win);
  expect(document.querySelector(".rp-dialog")).toBeNull(); says("CA$19.00, then CA$6.00 each");
  await press("More for United States"); await press("Price it another way"); win = document.querySelector(".rp-dialog")!;
  await press("One price an order", win); await type(box_("Price an order", win), "15"); await press("Use this", win); says("CA$15.00 an order");
  await press("Save"); expect(w.profiles[0].zones[0].rates[1]).toMatchObject({ name: "Express", base: 19, additional: 6 }); expect(w.profiles[0].zones[1].rates[0]).toMatchObject({ type: "order", base: 15 });
});

it("deletes a profile into the one the owner picks, showing what changes", async () => {
  w.profiles.push({ ...usual("f"), name: "Fragile", zones: [zone("x", "Canada", { countries: ["CA"] }, [rate("y", 15, 6)])], onlyThese: true }, { ...usual("s"), name: "Small", zones: [zone("q", "Canada", { countries: ["CA"] }, [rate("r", 5, 1)])], onlyThese: true });
  w.books[0].shippingProfileId = "f"; await open(); await press("Profiles tab"); await press("More for Usual prices"); expect(find("Delete")).toBeUndefined();
  await press("More for Fragile"); await press("Delete"); const win = document.querySelector(".rp-dialog")!; expect(words(win.querySelector(".shn-change li"))).toContain("CanadaCA$15.00CA$9.00");
  await type(win.querySelector("select")!, "s"); expect(words(win.querySelector(".shn-change li"))).toContain("CA$5.00"); await press("Move and delete", win);
  expect(w.calls).toEqual([["assign", "s", ["mug"]], ["delete", "f"]]); expect(w.profiles.map((p) => p.id)).toEqual(["general-profile", "s"]);
});

it("fixes what stops a sale from Overview, and stops asking about places left out on purpose", async () => {
  w.profiles[0].zones = w.profiles[0].zones.slice(0, 2); w.profiles[0].zones[1].rates[0].enabled = false; await open();
  says("One thing stops people buying"); await press("Leave it: Usual prices isn't sent everywhere"); expect(w.profiles[0].onlyThese).toBe(true);
  await press("Switch it on: Usual prices is switched off for United States"); await press("Save"); expect(w.profiles[0].zones[1].rates[0].enabled).toBe(true);
  await press("Profiles tab"); says("Not sent anywhere else");
});

it("answers what someone would pay, and says so when the carrier's price shows first", async () => {
  await open({ live: ["US"] }); const [item, dest] = document.querySelectorAll<HTMLSelectElement>(".shn-ask select"); await type(item, "stool");
  expect(words(document.querySelector(".shn-answer"))).toContain("CA$9.00"); await type(dest, "US");
  expect(words(document.querySelector(".shn-answer"))).toBe("Carrier's priceWorked out at checkout. If the carrier doesn't answer, CA$13.00.");
  await press("Change this price"); says("The carrier's live price shows first here."); await press("Change"); expect(w.calls).toEqual([["address"]]);
});

it("asks a new shop to look the filled-in prices over", async () => {
  const at = "2026-12-20T10:00:00.000Z"; w.profiles = [{ ...usual("n1"), name: "Standard shipping", createdAt: at, updatedAt: at }];
  await open({ settings: { design: { showUnderConstruction: true } } }); says("Delivery is filled in for you"); await press("They're fine");
  expect(w.profiles[0].looked).toBe(true); says("Yes, all 3 books have a delivery price");
});
