// @vitest-environment jsdom
// Settings › General › Web address and its full-screen flow, with a pretend domain service.
import { act, createElement as h } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const FREE = "moth-press.shops.example", OWN = "mothpress.example";
const api = vi.hoisted(() => ({ customDomains: vi.fn(), getBooks: vi.fn(async () => []) }));
vi.mock("./api", () => ({ adminApi: api }));
vi.mock("./overview/LiveShop", () => ({ LiveShop: () => null }));
vi.mock("./stockroom/qrCodesStore", () => ({ qrPicture: async () => "data:image/gif;base64,AA" }));
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const { CustomDomainCard } = await import("./CustomDomainCard");
await import("./WebAddressFlow");

let state: { main: string; domains: any[]; wanted?: any; finds?: boolean };
let answers: Record<string, (domain?: string) => any>;
const listOf = () => ({ domains: state.domains.map((d) => ({ ...d, main: d.name === state.main })), own: FREE, main: state.main, max: 3, finds: state.finds, wanted: state.wanted });
const GUIDE = {
  seller: "Namecheap", zone: OWN, steps: ["Sign in at Namecheap.", "Add each line."],
  lines: [{ action: "add", kind: "Address", pick: "A", name: "@", value: "199.36.158.100", status: "in" }, { action: "add", kind: "Text", pick: "TXT", name: "@", value: "proof", status: "needed" }],
  message: { subject: `Please connect ${OWN}`, body: "Kind: Address" }, openUrl: "https://seller.example/lines",
};
const waiting = (more = {}) => ({ name: OWN, state: "waiting_dns", records: [], way: "guide", seller: "Namecheap", guide: GUIDE, ...more });

let root: Root | null = null;
beforeEach(() => {
  state = { main: FREE, domains: [{ name: FREE, state: "live", free: true }], finds: true };
  answers = {
    list: listOf,
    check: (name) => ({ name, state: state.domains.find((d) => d.name === name)?.state, records: [] }),
    makeMain: (name) => { state.main = name!; return listOf(); },
    remove: (name) => { state.domains = state.domains.filter((d) => d.name !== name); return listOf(); },
  };
  api.customDomains.mockImplementation(async (step: string, domain?: string) => {
    if (!answers[step]) throw new Error(`unexpected ${step}`);
    return answers[step](domain);
  });
});
afterEach(async () => { await act(async () => root?.unmount()); root = null; document.body.innerHTML = ""; api.customDomains.mockReset(); vi.useRealTimers(); });

const settle = () => act(async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); });
async function mount() {
  const el = document.createElement("div"); document.body.appendChild(el); root = createRoot(el);
  await act(async () => { root!.render(h(CustomDomainCard, { fallback: h("p", null, "fallback") })); });
  await settle();
  return el;
}
const button = (text: string, scope: ParentNode = document.body) => [...scope.querySelectorAll("button")].find((b) => b.textContent?.trim().startsWith(text)) as HTMLButtonElement;
const press = async (el: HTMLElement) => { await act(async () => el.click()); await settle(); };
const type = async (text: string) => {
  const input = flow()!.querySelector("input")!;
  await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, text); input.dispatchEvent(new Event("input", { bubbles: true })); });
};
const flow = () => document.querySelector<HTMLElement>("[data-web-address-flow]");
const title = () => flow()!.querySelector("h2")!.textContent;
const row = (el: HTMLElement, name: string) => el.querySelector<HTMLElement>(`[data-domain="${name}"]`);
const more = async (el: HTMLElement, name: string) => { await press(row(el, name)!.querySelector<HTMLElement>("[aria-haspopup=menu]")!); return [...row(el, name)!.querySelectorAll<HTMLElement>("[role^=menuitem]")]; };

describe("Settings: the addresses a shop has", () => {
  it("shows where the shop opens, and two ways to get an address of its own", async () => {
    const el = await mount();
    expect(el.querySelector("[data-domain-main]")!.textContent).toContain(FREE);
    expect(button("I have my own")).toBeTruthy();
    expect(button("I want a new one")).toBeTruthy();
    expect(el.querySelectorAll("[data-domain]")).toHaveLength(0);
  });

  it("the cursor waits in the box when moving between finding a name and typing one", async () => {
    answers.find = () => ({ names: [] });
    await mount();
    await press(button("I want a new one"));
    await press(button("I already have one"));
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Your address");
  });

  it("a shop without the domain service keeps the older field", async () => {
    answers.list = () => { throw Object.assign(new Error("no"), { code: "not_available" }); };
    expect((await mount()).textContent).toBe("fallback");
  });

  it("a shop that can't look for names gets a link to buy one", async () => {
    state.finds = false;
    const el = await mount();
    expect(el.querySelector<HTMLAnchorElement>("a[target=_blank]")!.href).toMatch(/^https:\/\/www\.godaddy\.com\//);
  });

  it("makes a live address main after asking; the free one stays, and never offers Remove", async () => {
    state.domains.push({ name: OWN, state: "live" }, { name: "new.mothpress.example", state: "waiting_dns" });
    const el = await mount();
    expect((await more(el, "new.mothpress.example")).map((i) => i.textContent)).toEqual(["Remove"]);
    const items = await more(el, OWN);
    expect(items.map((i) => i.textContent)).toEqual(["Copy link", "Make main", "Remove"]);
    await press(items[1]);
    expect(document.body.textContent).toContain(`Make ${OWN} your main address?`);
    await press(button("Make main", document.querySelector(".rp-dialog-foot")!));
    expect(el.querySelector("[data-domain-main]")!.textContent).toContain(OWN);
    expect((await more(el, FREE)).map((i) => i.textContent)).not.toContain("Remove");
  });

  it("removes an address only after a yes", async () => {
    state.domains.push({ name: OWN, state: "live" });
    const el = await mount();
    await press((await more(el, OWN))[2]);
    await press(button("Cancel", document.querySelector(".rp-dialog-foot")!));
    expect(api.customDomains).not.toHaveBeenCalledWith("remove", expect.anything());
    await press((await more(el, OWN))[2]);
    await press(button("Remove address"));
    expect(row(el, OWN)).toBeNull();
    expect(el.textContent).toContain(`${OWN} was removed from your shop.`);
  });

  it("www has no row of its own, and a main address whose www isn't finished says so", async () => {
    state.main = OWN;
    state.domains.push({ name: OWN, state: "live" }, { name: `www.${OWN}`, state: "waiting_dns", sendsTo: OWN });
    const el = await mount();
    expect(row(el, `www.${OWN}`)).toBeNull();
    await press(button("Finish www"));
    expect(api.customDomains).toHaveBeenCalledWith("check", `www.${OWN}`);
  });

  it("the free address can get a new name; the one before keeps working", async () => {
    answers.renameFree = (name) => { state.domains = [{ name: FREE, state: "live", free: true, former: true }, { name: `${name}.shops.example`, state: "waiting_dns", free: true }]; return listOf(); };
    const el = await mount();
    await press(button("Change name"));
    const input = el.querySelector("[data-rename] input") as HTMLInputElement;
    await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, "Moth Books!"); input.dispatchEvent(new Event("input", { bubbles: true })); });
    expect(el.textContent).toContain("moth-books.shops.example");
    await press(button("Use this name"));
    expect(api.customDomains).toHaveBeenCalledWith("renameFree", "moth-books");
    expect(el.textContent).toContain(`${FREE} sends visitors to it`);
    expect(row(el, "moth-books.shops.example")!.textContent).toContain("Setting up");
    expect(button("I have my own")).toBeTruthy();
  });

  it("looks again by itself, says when an address opens, then stops looking", async () => {
    vi.useFakeTimers();
    state.domains.push({ name: OWN, state: "waiting_dns" });
    const el = await mount();
    expect(row(el, OWN)!.textContent).toContain("Finish");
    state.domains[1].state = "live"; state.main = OWN;
    await act(async () => { await vi.advanceTimersByTimeAsync(31_000); });
    expect(el.textContent).toContain(`${OWN} now opens your shop.`);
    const calls = api.customDomains.mock.calls.length;
    await act(async () => { await vi.advanceTimersByTimeAsync(65_000); });
    expect(api.customDomains.mock.calls.length).toBe(calls);
  });
});

describe("connecting an address the owner has", () => {
  const connects = (more = {}) => { answers.connect = answers.check = () => waiting(more); };

  it("tidies what is typed, offers a likely fix, and shows the lines with what we can see", async () => {
    connects({ soldBy: "GoDaddy" });
    await mount();
    await press(button("I have my own"));
    expect(title()).toBe("What's your address?");
    await type("https://MothPress.con/");
    await press(button("Did you mean"));
    await type("https://MothPress.example/books");
    await act(async () => { flow()!.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })); });
    await settle();
    expect(api.customDomains).toHaveBeenCalledWith("connect", OWN, {});
    expect(title()).toBe("Add one line at Namecheap");
    expect(flow()!.textContent).toContain("You bought it at GoDaddy, but Namecheap looks after it now");
    const lines = [...flow()!.querySelectorAll("[data-guide-line]")];
    expect(lines.map((l) => /Found|Not yet/.exec(l.textContent!)![0])).toEqual(["Found", "Not yet"]);
    // The one still to do is open, with its type and copy buttons.
    expect(lines[0].hasAttribute("data-open")).toBe(false);
    expect(lines[1].textContent).toContain("TypeTXT");
    expect(lines[1].querySelectorAll("[aria-label^=Copy]")).toHaveLength(2);
    expect(flow()!.querySelector<HTMLAnchorElement>("[data-open-seller]")!.href).toBe(GUIDE.openUrl);
    await press(button("Send this to someone"));
    expect(button("Copy it")).toBeTruthy();
    expect(flow()!.querySelector<HTMLAnchorElement>("a[href^=mailto]")!.href).toContain("Please%20connect");
    expect(flow()!.textContent).toContain("Leave any mail lines alone");
    expect(flow()!.textContent).not.toMatch(/DNS|record/i);
  });

  const send = async () => { await act(async () => { flow()!.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })); }); await settle(); };

  it("draws the seller's own form, and says what to put right on a line that is nearly in", async () => {
    connects({ guide: { ...GUIDE, path: ["Domain List", "Manage"], lines: [
      { ...GUIDE.lines[1], slip: "value", boxes: { type: "TXT Record", name: "Host", value: "Answer", empty: true } },
      { action: "add", kind: "Alias", pick: "CNAME", name: "www", value: "shops.example", status: "needed", slip: "name" }] } });
    state.domains.push({ name: OWN, state: "waiting_dns" });
    await mount();
    await press(button("Finish"));
    const [first, second] = [...flow()!.querySelectorAll("[data-guide-line]")];
    expect(first.textContent).toContain("TypeTXT Record");
    expect(first.textContent).toContain("HostLeave empty");
    expect(first.querySelectorAll("[aria-label^=Copy]")).toHaveLength(1);
    expect(first.textContent).toContain("another answer");
    expect(second.textContent).toContain(`${OWN} twice in its name. Change Name to just www.`);
    expect(flow()!.querySelector(".rp-wa-path")!.textContent).toBe("Domain ListManage");
  });

  it("a name nobody owns: buy it, or say it was just bought", async () => {
    const calls: any[] = [];
    api.customDomains.mockImplementation(async (step: string, name?: string, more?: any) => {
      if (step === "list") return listOf();
      calls.push([step, name, more]);
      if (!more?.sure) throw Object.assign(new Error("Nobody owns it."), { code: "not_registered" });
      return waiting();
    });
    await mount();
    await press(button("I have my own"));
    await type("shop.mothpres.com");
    await send();
    expect(flow()!.querySelector("[data-nobody]")!.textContent).toContain("Nobody owns mothpres.com yet");
    await press(button("It's mine"));
    expect(calls).toEqual([["connect", "shop.mothpres.com", {}], ["connect", "shop.mothpres.com", { sure: true }]]);
    expect(title()).toBe("Add one line at Namecheap");
  });

  it("a mistyped address is swapped for the right one, and Back keeps it", async () => {
    connects();
    state.domains.push({ name: OWN, state: "waiting_dns" });
    await mount();
    await press(button("Finish"));
    await press(button("Use a different address"));
    expect(flow()!.querySelector("input")!.value).toBe(OWN);
    await press(button("Back"));
    expect(title()).toBe("Add one line at Namecheap");
    await press(button("Use a different address"));
    await type("moth.example");
    await send();
    expect(api.customDomains).toHaveBeenCalledWith("connect", "moth.example", { instead: OWN });
  });

  it("a first look that fails can be tried again", async () => {
    answers.check = () => { throw new Error("offline"); };
    state.domains.push({ name: OWN, state: "waiting_dns" });
    await mount();
    await press(button("Finish"));
    expect(title()).toBe("We couldn't look just now");
    connects();
    await press(button("Try again"));
    expect(title()).toBe("Add one line at Namecheap");
  });

  it("asks for a whole address before asking the service", async () => {
    await mount();
    await press(button("I have my own"));
    await type("mothpress");
    await act(async () => { flow()!.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })); });
    expect(flow()!.querySelector("[role=alert]")!.textContent).toContain("Type the whole address");
    expect(api.customDomains).not.toHaveBeenCalledWith("connect", expect.anything());
  });

  it("one press where the company allows it, saying first that an old website is replaced; by hand is one tap away", async () => {
    connects({ way: "allow", seller: "GoDaddy", allowUrl: "https://seller.example/allow" });
    state.domains.push({ name: OWN, state: "waiting_dns" });
    await mount();
    await press(button("Finish"));
    expect(flow()!.querySelector<HTMLAnchorElement>("[data-allow]")!.textContent).toBe("Connect with GoDaddy");
    expect(flow()!.textContent).toContain("It replaces any old website there");
    await press(button("Do it by hand"));
    expect(title()).toContain("Add one line");
    await press(button("Back"));
    expect(flow()!.querySelector("[data-allow]")).toBeTruthy();
  });

  it("opens on the address again when the owner comes back from the company", async () => {
    connects({ way: "allow", allowUrl: "https://seller.example/allow", allowedAt: new Date().toISOString() });
    state.domains.push({ name: OWN, state: "waiting_dns" });
    sessionStorage.setItem("colophon-web-address-allowing", OWN);
    await mount();
    expect(title()).toBe(`Getting ${OWN} ready`);
    expect(sessionStorage.length).toBe(0);
  });

  it.each([
    ["one old line", { guide: { ...GUIDE, lines: [{ action: "remove", kind: "Address", pick: "A", name: "@", value: "192.0.2.10", status: "in_the_way" }] }, wait: "1 hour" }, "One old line is in the way", "192.0.2.10"],
    ["the orange cloud", { guide: { ...GUIDE, lines: [{ ...GUIDE.lines[0], status: "needed" }] }, trouble: [{ kind: "proxy", name: OWN }] }, "Turn the orange cloud grey", "199.36.158.100"],
    ["a padlock lock", { guide: { ...GUIDE, lines: [] }, trouble: [{ kind: "locked", name: OWN }] , state: "securing" }, "Your address needs one more yes", "pki.goog"],
  ])("%s gets a page of its own with the one thing to do", async (_, found, heading, text) => {
    connects(found);
    state.domains.push({ name: OWN, state: "waiting_dns" });
    await mount();
    await press(button("Finish"));
    expect(title()).toBe(heading);
    expect(flow()!.textContent).toContain(text);
  });

  it("moves on by itself while the page is open, and ends on the shop's new address", async () => {
    vi.useFakeTimers();
    let now: any = waiting();
    answers.check = () => now;
    state.domains.push({ name: OWN, state: "waiting_dns" });
    const el = await mount();
    await press(button("Finish"));
    now = { name: OWN, state: "securing", records: [] };
    await act(async () => { await vi.advanceTimersByTimeAsync(31_000); });
    expect(title()).toContain("Adding the padlock");
    now = { name: OWN, state: "live", records: [] }; state.domains[1].state = "live"; state.main = OWN;
    await act(async () => { await vi.advanceTimersByTimeAsync(31_000); });
    expect(title()).toBe(`${OWN} is open`);
    expect(flow()!.textContent).toContain("on your emails, receipts");
    await press(button("Back to Settings"));
    expect(flow()).toBeNull();
    expect(el.querySelector("[data-domain-main]")!.textContent).toContain(OWN);
  });

  it("the service's own words are shown when it says no", async () => {
    answers.connect = () => { throw Object.assign(new Error("That address is already connected to another shop."), { code: "taken" }); };
    await mount();
    await press(button("I have my own"));
    await type(OWN);
    await act(async () => { flow()!.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })); });
    await settle();
    expect(flow()!.querySelector("[role=alert]")!.textContent).toBe("That address is already connected to another shop.");
  });
});

describe("finding and buying a name", () => {
  it("lists what is free with the yearly price, sends the owner to a seller, and notices when it is bought", async () => {
    vi.useFakeTimers();
    let bought = false;
    answers.find = () => ({ names: [{ name: "fernkiln.com", state: "free", yearly: 11, note: "The one everyone knows" }, { name: "fernkiln.studio", state: "unknown", yearly: null, note: "" }, { name: "fernkiln.shop", state: "taken", yearly: 30, note: "" }] });
    answers.watchFor = (name) => { state.wanted = { name, bought }; return { name, bought }; };
    answers.connect = (name) => waiting({ name });
    const el = await mount();
    await press(button("I want a new one"));
    await type("Fern Kiln");
    await act(async () => { await vi.advanceTimersByTimeAsync(600); });
    expect(api.customDomains).toHaveBeenCalledWith("find", "Fern Kiln");
    expect(flow()!.textContent).toContain("The one everyone knows. About US$11 a year.");
    expect(flow()!.textContent).toContain("Check it's free at the seller.");
    expect(flow()!.textContent).toContain("Taken");
    await press(button("Choose"));
    expect(title()).toBe("Buy fernkiln.com");
    const shops = [...flow()!.querySelectorAll<HTMLAnchorElement>("a[target=_blank]")];
    expect(shops.map((a) => new URL(a.href).hostname)).toEqual(["domains.cloudflare.com", "www.godaddy.com"]);
    await press(button("I will"));
    expect(title()).toBe("We're watching for fernkiln.com");
    bought = true;
    await act(async () => { await vi.advanceTimersByTimeAsync(16_000); });
    expect(title()).toBe("fernkiln.com is bought");
    // Someone else may have bought it, so connecting is still the owner's press.
    expect(api.customDomains).not.toHaveBeenCalledWith("connect", expect.anything());
    await press(button("Close"));
    expect(el.querySelector("[data-domain-wanted]")!.textContent).toContain("It's bought. Is it yours?");
    await press(button("Connect it", el));
    await press(button("Connect it", flow()!));
    expect(api.customDomains).toHaveBeenCalledWith("connect", "fernkiln.com", { sure: true });
  });
});
