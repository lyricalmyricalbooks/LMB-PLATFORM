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
  updateShippingProfile: act_("update", (id, p) => { if (!w.profiles.some((x) => x.id === id)) throw Object.assign(new Error("gone"), { code: "not-found" }); w.profiles = w.profiles.map((x) => (x.id === id ? { ...x, ...copy(p), id } : x)); }),
  getShippingProfiles: async () => copy(w.profiles),
  createUsualShippingProfile: act_("first", (p) => { w.profiles = [{ ...copy(p), id: "general-profile" }]; return { id: "general-profile" }; }),
  keepUsualShippingProfile: act_("keep", (was) => { w.profiles = w.profiles.map((p) => (p.id === was ? { ...p, id: "general-profile" } : p)); w.books = w.books.map((b) => (b.shippingProfileId === was ? { ...b, shippingProfileId: "general-profile" } : b)); }),
  noteShippingProfile: act_("note", (id, note) => { w.profiles = w.profiles.map((p) => (p.id === id ? { ...p, ...note } : p)); }),
  assignProductsToShippingProfile: act_("assign", (to, add, removed = []) => { w.books = w.books.map((b) => (add.includes(b.id) ? { ...b, shippingProfileId: to } : removed.includes(b.id) ? { ...b, shippingProfileId: "general-profile" } : b)); }),
  deleteShippingProfile: act_("delete", (id) => { w.profiles = w.profiles.filter((p) => p.id !== id); }),
} }));
vi.mock("../../../lib/firebase", () => ({ auth: {}, db: {}, app: {} }));
import { useState } from "react";
import { ShipDesk } from "./ShipDesk";

const rate = (id: string, base: any, additional: any = 0, more: any = {}) => ({ id, name: "Standard", type: "flat", enabled: true, base, additional, deliveryDays: "3-7", ...more });
const zone = (id: string, name: string, where: any, rates: any[]) => ({ id, name, countries: [], continents: [], regions: [], restOfWorld: false, ...where, rates });
const usual = (id = "general-profile") => ({ id, name: "Usual prices", zones: [zone("ca", "Canada", { countries: ["CA"] }, [rate("a", 9, 4)]), zone("us", "United States", { countries: ["US"] }, [rate("b", 13, 5)]), zone("rest", "Everywhere else", { restOfWorld: true }, [rate("c", 22, 8)])] });
const goods = () => [["mug", "Mug", 28, "420 g"], ["print", "Print", 24, "90 g"], ["stool", "Stool", 220, "5.4 kg"]].map(([id, title, price, weight]) => ({ id, title, retailPrice: price, weight, status: "live" }));

let root: Root, box: HTMLElement, reload: () => Promise<void> = async () => {};
function Shop({ settings, live = [] }: any) {
  // The page holds what it last read: another device's changes show only after a reload.
  const [read, setRead] = useState(() => ({ profiles: copy(w.profiles), books: copy(w.books) })), [view, setView] = useState<any>("overview"), [home, setHome] = useState(0);
  const refresh = async () => { setRead({ profiles: copy(w.profiles), books: copy(w.books) }); };
  reload = refresh;
  return <main><button type="button" onClick={() => { setHome((n) => n + 1); setView("profiles"); }}>Profiles tab</button><output>{view}</output>
    {(view === "overview" || view === "profiles") && <ShipDesk view={view} home={home} profiles={read.profiles} books={read.books} settings={settings} live={live} refreshProfiles={refresh} reloadBooks={refresh} onView={setView} onAddress={() => w.calls.push(["address"])} />}</main>;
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
// "Go to that box" waits a few frames for the box to be drawn. One still waiting when a test ends would find the same box in
// the next test, put the cursor in it and take it out again, which tidies its price and clears what the page just said.
const frame = globalThis.requestAnimationFrame, waiting = new Set<number>();
globalThis.requestAnimationFrame = (then) => { const id = frame((at) => { waiting.delete(id); then(at); }); waiting.add(id); return id; };
afterEach(async () => { await act(async () => { root.unmount(); }); for (const id of waiting) cancelAnimationFrame(id); waiting.clear(); });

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
  expect(w.calls.map((c) => c[0])).toEqual(["keep", "create"]);
  expect(w.profiles.map((p) => p.id)).toEqual(["general-profile", "made-1"]);
  expect(new Set(w.books.map((b) => b.shippingProfileId))).toEqual(new Set(["general-profile"]));
});

it("sets up a shop that has no prices at all", async () => {
  w.profiles = []; await open(); says("There are no delivery prices yet");
  await press("Set them up"); expect((document.getElementById("shn-name") as HTMLInputElement).value).toBe("Usual prices");
  says("Everything you sell uses these prices."); await press("Save profile");
  expect(w.calls.map((c) => c[0])).toEqual(["first"]); expect(w.profiles[0].zones.length).toBe(4);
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

/* Found in a second look, 27 December 2026: prices and saves that went wrong quietly. */
const heavy = (more: any = {}) => ({ id: "h", name: "Heavy", zones: [zone("hca", "Canada", { countries: ["CA"] }, [rate("ha", 30, 8)])], onlyThese: true, ...more });
const base_ = (id: string) => document.getElementById(`shn-${id}-base`) as HTMLInputElement;
const on = () => Object.fromEntries(w.books.map((b) => [b.id, b.shippingProfileId || "general-profile"]));
const soon = () => act(async () => { await new Promise((r) => setTimeout(r, 60)); });
const again = () => act(async () => { await reload(); });
const tickFirst = async () => { await press("Choose books"); await act(async () => { document.querySelector<HTMLInputElement>(".shn-ticks input")!.click(); }); await press("Use these"); };

it("never saves an emptied price, even beside another way to deliver", async () => {
  w.profiles[0].zones[0].rates.push(rate("x", 20, 6, { name: "Express" })); await open(); await press("Profiles tab"); await press("Open Usual prices");
  await type(base_("ca"), ""); says("Add the price of Standard for Canada"); await press("Save"); expect(w.calls).toEqual([]); expect(base_("ca").getAttribute("aria-invalid")).toBe("true");
});
it("keeps products where they are now when older work is saved", async () => {
  w.profiles.push(heavy()); w.books[1].shippingProfileId = "h"; await open(); await press("Profiles tab"); await press("Open Heavy"); await type(base_("hca"), "31"); await press("Profiles tab");
  w.books[1].shippingProfileId = "general-profile"; w.books[2].shippingProfileId = "h"; await again();
  await press("Carry on: Heavy"); await press("Save");
  expect(w.calls.map((c) => c[0])).toEqual(["update"]); expect(on()).toEqual({ mug: "general-profile", print: "general-profile", stool: "h" });
});
it("stops once when the prices were changed on another device, then saves", async () => {
  await open(); await press("Profiles tab"); await press("Open Usual prices"); await type(base_("us"), "14"); w.profiles[0].zones[0].rates[0].base = 15;
  await press("Save"); expect(w.calls).toEqual([]); says("Usual prices was changed somewhere else while you were here."); says("Saving replaces it with what you see here.");
  await press("Undo changes"); expect(base_("ca").value).toBe("15"); await type(base_("us"), "14"); await press("Save");
  expect(w.profiles[0].zones.map((z: any) => z.rates[0].base)).toEqual([15, 14, 22]);
});
it("answers and a second profile never write older prices back", async () => {
  w.profiles = [usual("zz9")]; w.profiles[0].zones.pop(); w.books = goods().map((b) => ({ ...b, shippingProfileId: "zz9" })); await open(); w.profiles[0].zones[0].rates[0].base = 15;
  await press("Leave it: Usual prices isn't sent everywhere"); expect(w.profiles[0].zones[0].rates[0].base).toBe(15);
  w.profiles[0].zones[0].rates[0].base = 16; await press("Profiles tab"); await press("New profile"); await press("FragileThey need more packing."); await press("Save profile");
  expect(w.profiles.map((p) => [p.id, p.zones[0].rates[0].base])).toEqual([["general-profile", 16], ["made-1", 22.5]]);
});
it("says which half was saved when the products didn't move", async () => {
  w.profiles.push(heavy()); await open(); await press("Profiles tab"); await press("Open Heavy"); await type(base_("hca"), "50"); await tickFirst(); w.fail = "assign"; await press("Save");
  says("Couldn't move its books."); says("The prices are saved."); expect(words(document.body)).not.toContain("changed somewhere else");
  await press("Undo changes"); expect(base_("hca").value).toBe("50"); expect(on().mug).toBe("general-profile");
});
it("follows a profile that took the usual id, and keeps work on one that was deleted", async () => {
  w.profiles = [usual("zz9"), heavy()]; await open(); await press("Profiles tab"); await press("Open Heavy"); await type(base_("hca"), "31"); await press("Profiles tab"); await press("Open Usual prices"); await type(base_("ca"), "12");
  w.profiles = [{ ...w.profiles[0], id: "general-profile" }]; await again();
  expect(base_("ca").value).toBe("12"); await press("Profiles tab"); says("Not finished."); await press("Carry on: Usual prices"); await press("Save");
  expect(w.profiles.map((p) => [p.id, p.zones[0].rates[0].base])).toEqual([["general-profile", 12]]);
  await press("Carry on: Heavy"); await press("Save profile"); expect(w.profiles[1]).toMatchObject({ id: "made-1", name: "Heavy" });
});
it("shows a half-made profile once, and throwing it away leaves nothing behind", async () => {
  await open(); await press("Profiles tab"); await press("New profile"); await press("FragileThey need more packing."); await tickFirst(); w.fail = "assign"; await press("Save profile");
  await press("Profiles tab"); expect(find("Open Fragile")).toBeUndefined(); w.profiles.pop(); await again();
  await press("Carry on: Fragile"); w.fail = "assign"; await press("Save profile"); expect(w.profiles.length).toBe(2); await press("Profiles tab");
  await press("Throw away: Fragile"); expect(w.profiles.length).toBe(1); expect(document.querySelector(".shn-drafts")).toBeNull();
});
it("keeps a second tab's unfinished work", async () => {
  w.profiles.push(heavy()); await open(); await press("Profiles tab"); await press("Open Heavy"); await type(base_("hca"), "44"); const kept = localStorage.getItem(localStorage.key(0)!);
  const other = document.createElement("div"); document.body.append(other); const two = createRoot(other);
  await act(async () => { root.unmount(); }); localStorage.clear(); await act(async () => { two.render(<Shop settings={{}} />); }); localStorage.setItem("x", ""); localStorage.removeItem("x");
  localStorage.setItem(Object.keys({ [`colophon.admin.shippingDrafts.${(await import("../../../lib/shopProfile")).shopProfile.shopId || "shop"}`]: 1 })[0], kept!);
  await press("Profiles tab", other); await press("Open Usual prices", other); await type(other.querySelector<HTMLInputElement>("#shn-ca-base")!, "10");
  expect(localStorage.length).toBe(1); expect(Object.keys(JSON.parse(localStorage.getItem(localStorage.key(0)!)!)).sort()).toEqual(["general-profile", "h"]); await act(async () => { two.unmount(); }); root = createRoot(document.createElement("div"));
});
it("opens older profiles with parts missing", async () => {
  const p: any = heavy(); delete p.name; w.profiles.push(p); delete w.profiles[0].zones[1].rates; w.profiles[0].zones.forEach((z: any) => { delete z.id; (z.rates || []).forEach((r: any) => { delete r.id; }); });
  await open(); await press("Profiles tab"); await press("Open Usual prices"); await type(document.querySelector<HTMLInputElement>(".shn-zone input")!, "11");
  expect([...document.querySelectorAll<HTMLInputElement>(".shn-zone [id$=-base]")].map((x) => x.value)).toEqual(["11", "", "22"]);
  await press("More for United States"); await press("Price it another way"); await press("Cancel", document.querySelector(".rp-dialog")!);
  await press("Profiles tab"); await press("Open No name"); await type(base_("hca"), "12"); await press("Profiles tab"); says("New profile");
});
it("sends archived products where the owner picked, too", async () => {
  w.profiles.push(heavy(), heavy({ id: "s", name: "Small" })); w.books[0].shippingProfileId = "h"; w.books[1] = { ...w.books[1], shippingProfileId: "h", status: "archived" };
  await open(); await press("Profiles tab"); await press("More for Heavy"); await press("Delete"); const win = document.querySelector(".rp-dialog")!; await type(win.querySelector("select")!, "s"); await press("Move and delete", win);
  expect(on()).toEqual({ mug: "s", print: "s", stool: "general-profile" });
});
it("puts the keyboard on the page that opens and back on its row", async () => {
  await open(); await press("Profiles tab"); await press("Open Usual prices"); await soon(); expect(document.activeElement?.id).toBe("shn-page");
  await press("Save"); await soon(); expect(document.activeElement?.id).toBe("shn-open-general-profile");
});

it("opens a place's price from Overview and comes back to it", async () => {
  await open(); await press("United States3-7 daysCA$13.00All 3 books");
  await soon(); expect(document.activeElement?.id).toBe("shn-us-base");
  await type(base_("us"), "14"); await press("Save"); await soon();
  expect(words(document.querySelector("output"))).toBe("overview"); expect(words(document.querySelector(".shn-places li[data-hit]"))).toContain("CA$14.00"); expect(document.activeElement?.closest("li")?.hasAttribute("data-hit")).toBe(true);
});
it("keeps asking the same question once its price is changed, and shows unfinished work on Overview", async () => {
  w.profiles.push(heavy()); w.books[2].shippingProfileId = "h"; await open();
  const pick = () => document.querySelectorAll<HTMLSelectElement>(".shn-ask select"); await type(pick()[0], "stool"); await press("Change this price"); await soon();
  await type(document.activeElement as HTMLInputElement, "33"); await press("← Overview"); says("Has changes you haven't saved."); expect(pick()[0].value).toBe("stool");
  await press("Carry on: Heavy"); await press("Save"); expect(document.querySelector(".shn-drafts")).toBeNull(); expect(words(document.querySelector(".shn-answer"))).toContain("CA$33.00");
});
it("sends a product somewhere new from the answer that says it can't go", async () => {
  w.profiles[0].zones.pop(); await open(); await type(document.querySelectorAll<HTMLSelectElement>(".shn-ask select")[1], "GB");
  await press("Send it there"); await soon(); expect(document.activeElement?.id).toBe("shn-rest");
});
it("leaves the owner where they went while a save was on its way", async () => {
  await open(); await press("Change this price"); await soon(); await type(base_("ca"), "10");
  await act(async () => { find("Save")!.click(); find("Profiles tab")!.click(); });
  expect(words(document.querySelector("output"))).toBe("profiles"); expect(w.profiles[0].zones[0].rates[0].base).toBe(10);
});
it("leads with the prices on a profile you have, and with the name on a new one", async () => {
  w.profiles.push(heavy()); w.books[2].shippingProfileId = "h"; await open();
  const names = () => [...document.querySelectorAll(".shn-main > section")].map((x) => x.getAttribute("aria-label") || x.getAttribute("aria-labelledby"));
  await press("Change this price"); await soon(); expect(names()).toEqual(["shn-where", "Name", "shn-goods", "shn-order"]);
  await press("Profiles tab"); await press("New profile"); await press("Something elseStart from your usual prices."); expect(names()).toEqual(["Name", "shn-goods", "shn-where", "shn-order"]);
});
