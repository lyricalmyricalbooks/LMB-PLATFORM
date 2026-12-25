import { describe, expect, test } from "vitest";
import { BUY_DOMAIN_URL, buyAt, cleanDomainDraft, draftProblem, boughtPartOf, describeDomain, describeEntry, domainActions, guideMailto, handTitle, lineTitle, viewOf, wwwPartnerOf, type DomainCheck, type GuideLine } from "./customDomains";

const line = (action: "add" | "remove", status?: GuideLine["status"], more: Partial<GuideLine> = {}): GuideLine => ({ action, kind: "Address", pick: "A", name: "@", value: "192.0.2.1", status, ...more });
const checkOf = (lines: GuideLine[], more: Partial<DomainCheck> = {}): DomainCheck => ({
  name: "mothpress.example", state: "waiting_dns", records: [], seller: "Namecheap",
  guide: { seller: "Namecheap", zone: "mothpress.example", steps: [], lines, message: { subject: "s", body: "b" } }, ...more,
});

describe("the words for where an address stands", () => {
  const states = ["live", "securing", "conflict", "missing", "waiting_dns", "connecting", undefined] as const;
  test("each state has a badge and a plain sentence, with no technical word", () => {
    expect(describeDomain("live")).toMatchObject({ tone: "success", label: "Live" });
    expect(describeDomain("waiting_dns").label).toBe("Not finished");
    expect(describeDomain("conflict").tone).toBe("danger");
    for (const state of states) expect(describeDomain(state).text).not.toMatch(/add it again|DNS|CNAME|TXT|record/i);
    expect(describeEntry({ free: true }, "waiting_dns").label).toBe("Setting up");
    expect(describeEntry({}, "waiting_dns").label).toBe("Not finished");
  });

  test("someone who helps gets a mail with the lines", () => {
    const mail = guideMailto({ seller: null, zone: "a.example", steps: [], lines: [], message: { subject: "Please connect a.example", body: "Kind: Address\nName: @" } });
    expect(mail).toBe("mailto:?subject=Please%20connect%20a.example&body=Kind%3A%20Address%0AName%3A%20%40");
  });
});

describe("what can be done with an address (plan 5.9)", () => {
  test("only a live address can be made main, and the main one can't be removed", () => {
    expect(domainActions({ name: "a.example", state: "live" }, "shop.web.app")).toMatchObject({ canMakeMain: true, canRemove: true, note: "" });
    expect(domainActions({ name: "a.example", state: "waiting_dns" }, "shop.web.app")).toMatchObject({ canMakeMain: false, canRemove: true });
    expect(domainActions({ name: "a.example", state: "live" }, "a.example")).toMatchObject({ canMakeMain: false, canRemove: false });
  });
  test("a free address is never removed, and a www address sends visitors on and is never made main", () => {
    expect(domainActions({ name: "moth-press.shops.example", state: "live", free: true }, "mothpress.example")).toMatchObject({ canMakeMain: true, canRemove: false });
    const www = domainActions({ name: "www.mothpress.example", state: "live", sendsTo: "mothpress.example" }, "mothpress.example");
    expect(www).toMatchObject({ canMakeMain: false, canRemove: true });
    expect(www.note).toContain("sent on to mothpress.example");
  });
});

describe("which page an address is on", () => {
  const proxy = [{ kind: "proxy" as const, name: "mothpress.example" }];
  test.each<[string, DomainCheck | undefined, string]>([
    ["nothing known yet", undefined, "ready"],
    ["it works", checkOf([], { state: "live" }), "live"],
    ["another website has it", checkOf([], { state: "conflict" }), "taken"],
    ["one press is offered", checkOf([line("add", "needed")], { allowUrl: "https://seller.example" }), "allow"],
    ["another website is open there", checkOf([line("remove", "in_the_way"), line("add", "needed")], { move: "ask", allowUrl: "https://seller.example" }), "ask"],
    ["the padlock's line is being made", checkOf([line("add", "needed")], { move: "making" }), "ready"],
    ["the old website stays open and lines are missing", checkOf([line("add", "needed")], { move: "prepare" }), "hand"],
    ["the old website stays open and the padlock is being made", checkOf([line("add", "in")], { move: "prepare" }), "wait"],
    ["the owner has just said yes there", checkOf([line("add", "needed")], { allowUrl: "https://seller.example", allowedAt: new Date().toISOString() }), "ready"],
    ["they said yes two hours ago and nothing came", checkOf([line("add", "needed")], { allowUrl: "https://seller.example", allowedAt: new Date(Date.now() - 7_200_000).toISOString() }), "allow"],
    ["lines are missing", checkOf([line("remove", "in_the_way"), line("add", "needed")]), "hand"],
    ["we couldn't look", checkOf([line("add")]), "hand"],
    ["only the old line is left", checkOf([line("remove", "in_the_way"), line("add", "in")]), "fix"],
    ["the orange cloud hides its address", checkOf([line("add", "needed"), line("add", "in", { kind: "Text" })], { trouble: proxy }), "fix"],
    ["the cloud, and the proof is missing too", checkOf([line("add", "needed"), line("add", "needed", { kind: "Text" })], { trouble: proxy }), "hand"],
    ["everything is in", checkOf([line("add", "in")]), "wait"],
    ["the padlock is on its way", checkOf([], { state: "securing" }), "wait"],
    ["the padlock is blocked", checkOf([], { state: "securing", trouble: [{ kind: "locked", name: "mothpress.example" }] }), "fix"],
  ])("%s", (_, check, page) => { expect(viewOf(check)).toBe(page); });

  test("the title says how many lines, and at whom", () => {
    expect(handTitle(checkOf([line("add"), line("add")]))).toBe("Add two lines at Namecheap");
    expect(handTitle(checkOf([line("remove"), line("add")]))).toBe("Swap one old line for one new one at Namecheap");
    expect(handTitle(checkOf([line("add")], { seller: null }))).toBe("Add one line at your domain seller");
    expect(lineTitle(line("add", "in", { kind: "Alias", name: "www" }))).toBe("Your shop's address, for www");
    expect(lineTitle(line("add", "in", { kind: "Text" }))).toBe("Proof it's yours");
  });
});

test("where to buy a name opens on that name", () => {
  expect(buyAt("fern & kiln").map((s) => s.url)).toEqual(["https://domains.cloudflare.com/?domain=fern%20%26%20kiln", "https://www.godaddy.com/domainsearch/find?domainToCheck=fern%20%26%20kiln"]);
  expect(BUY_DOMAIN_URL).toMatch(/^https:\/\/www\.godaddy\.com\//);
});

test("cleans pasted addresses, catches typos and knows the www partner", () => {
  expect(cleanDomainDraft("https://Shop.MothPress.ca/books")).toEqual({ cleaned: "shop.mothpress.ca", suggestion: null });
  expect(cleanDomainDraft("mothpress,ca").suggestion).toBe("mothpress.ca");
  expect(cleanDomainDraft("mothpress.con").suggestion).toBe("mothpress.com");
  expect(wwwPartnerOf("mothpress.ca")).toBe("www.mothpress.ca");
  expect(wwwPartnerOf("www.mothpress.ca")).toBe("mothpress.ca");
  expect(wwwPartnerOf("shop.mothpress.ca")).toBeNull();
});

describe("what an owner types", () => {
  test("an email address points to its own domain, never to a mailbox everyone uses; a bare name gets .com", () => {
    expect(cleanDomainDraft("Hello@MothPress.example").suggestion).toBe("mothpress.example");
    expect(cleanDomainDraft(["moth", "gmail.com"].join("@")).suggestion).toBeNull();
    expect(cleanDomainDraft("Moth Press").suggestion).toBe("mothpress.com");
    expect(draftProblem(["moth", "gmail.com"].join("@"))).toContain("email address");
    expect(draftProblem("mothpress.com")).toBe("");
  });
  test("knows which part is bought", () => {
    expect(boughtPartOf("shop.mothpress.com")).toBe("mothpress.com");
    expect(boughtPartOf("www.moth.co.uk")).toBe("moth.co.uk");
  });
});
