import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ACTIONS, GROUPS, PLACES, findResults, placeOf } from "./palette.js";

const page = readFileSync(new URL("./index.html", import.meta.url), "utf8");

test("the find bar reaches every page of the control room", () => {
  const pages = [...page.matchAll(/data-page="([^"]+)"/g)].map((m) => m[1]);
  // One shop's page has no place of its own: the find bar lists every shop instead. A person is found by their address.
  for (const id of pages.filter((id) => !["shop", "person"].includes(id))) assert.ok(PLACES.some((p) => p.go === id), `the find bar goes to #${id}`);
  for (const place of PLACES) assert.ok(page.includes(`data-page="${place.go}"`) || page.includes(`id="${place.go}"`), `#${place.go} is on the page`);
});

test("shops come first when something is typed, matched on name, email or tag", () => {
  const shops = [
    { shopId: "fable", pressName: "Fable & Ink", ownerEmail: "press@fable.example" },
    { shopId: "quill", pressName: "Quill & Spine", ownerEmail: "hi@quill.example" },
  ];
  const found = findResults("fable", { shops });
  assert.equal(found[0].kind, "shop");
  assert.equal(found[0].shopId, "fable");
  assert.equal(findResults("zines", { shops, tags: { quill: ["zines"] } })[0].shopId, "quill");
  assert.deepEqual(findResults("", { shops }).filter((r) => r.kind === "shop"), [], "no shops until something is typed");
  assert.equal(findResults("", { shops, mode: "shops" }).length, 2, "Act as a shop lists the shops");
});

test("pages, actions, and intent keywords match every word typed", () => {
  assert.ok(findResults("failed pay").some((r) => r.go === "brands-leaving"));
  assert.ok(findResults("invite").some((r) => r.kind === "action" && r.run === "invite"));
  assert.ok(findResults("inbox").some((r) => r.go === "support"), "a group's name finds its pages");
  assert.ok(findResults("open test lab").some((r) => r.go === "test-lab"), "an old name still finds the page");
  assert.ok(findResults("opening doctor").some((r) => r.go === "opening-doctor"));
  // Intent / synonym keywords
  assert.ok(findResults("dns").some((r) => r.go === "shops"));
  assert.ok(findResults("2fa").some((r) => r.go === "recovery"));
  assert.ok(findResults("stripe").some((r) => r.go === "payments"));
  assert.ok(findResults("tax").some((r) => r.go === "tax-watch"));
  assert.ok(findResults("pipeda").some((r) => r.go === "breaches"));
  assert.ok(findResults("themes").some((r) => r.go === "starters"));
  assert.ok(findResults("rollback").some((r) => r.go === "runbook"));
  assert.ok(findResults("day-1").some((r) => r.go === "test-lab"));
  assert.deepEqual(findResults("nothing matches this"), []);
});

test("empty find bar shows recent pages first followed by quick actions instead of all places", () => {
  const results = findResults("", { recent: ["test-lab", "signups", "test-lab"] });
  assert.deepEqual(
    results.filter((r) => r.kind === "recent").map((r) => r.go),
    ["test-lab", "signups"],
  );
  assert.equal(results.filter((r) => r.kind === "place").length, 0);
  assert.equal(results.filter((r) => r.kind === "action").length, ACTIONS.length);
});

test("every page sits in exactly one of the eight places of the menu, and in one of its tabs", () => {
  const pages = [...page.matchAll(/data-page="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(GROUPS.map((g) => g.name), ["Today", "Shops", "Inbox", "Messages", "Money", "Marketing", "What shops get", "Behind the scenes"]);
  for (const id of pages) {
    assert.equal(GROUPS.filter((g) => g.pages.includes(id)).length, 1, `#${id} is in one group`);
    assert.ok(placeOf(id).tab.pages.some(([tabPage]) => tabPage === id), `#${id} is in a tab`);
  }
  for (const group of GROUPS) {
    for (const id of group.pages) assert.ok(pages.includes(id), `${group.name}: #${id} is a page`);
    // A tab that holds several pages names each one.
    for (const tab of group.tabs.filter((t) => t.pages.length > 1)) for (const [id, words] of tab.pages) assert.ok(words, `#${id} has a name in ${tab.words}`);
    assert.match(page, new RegExp(`href="#${group.id}" data-nav="${group.id}"`), `${group.name} is in the menu`);
  }
  for (const place of PLACES) assert.ok(GROUPS.some((g) => g.name === place.group), `${place.words} says where it is`);
});

test("only Today and Inbox carry a number in the menu", () => {
  assert.deepEqual([...new Set([...page.matchAll(/data-badge="([^"]+)"/g)].map((m) => m[1]))].sort(), ["inbox", "today"]);
});

test("the find bar opens either test shop by what it is: book test shop or general test shop", () => {
  const shops = [
    { shopId: "test-press", pressName: "Test Press", testShop: true, sells: { books: true } },
    { shopId: "test-goods", pressName: "Test Goods", testShop: true, sells: { books: false } },
    { shopId: "fable", pressName: "Fable & Ink", sells: { books: true } },
  ];
  const shopsFor = (typed) => findResults(typed, { shops }).filter((r) => r.kind === "shop").map((r) => r.shopId);
  assert.deepEqual(shopsFor("general test shop"), ["test-goods"]);
  assert.deepEqual(shopsFor("book test shop"), ["test-press"]);
  assert.deepEqual(shopsFor("test shop"), ["test-press", "test-goods"]);
});

test("every page is titled with its menu name, so every page top reads the same (redesign two)", () => {
  const unescape = (words) => words.replace(/&amp;/g, "&");
  for (const group of GROUPS.filter((g) => g.id !== "today")) { // Today greets you by name
    for (const id of group.pages.filter((page) => page !== "shop")) { // a shop's page carries the shop's own name
      const section = page.match(new RegExp(`<section data-page="${id}"[\\s\\S]*?</section>`))?.[0] ?? "";
      assert.equal(unescape(section.match(/class="rp-page-title"[^>]*>([^<]*)</)?.[1] ?? ""), group.name, `#${id} is titled ${group.name}`);
    }
    // A tab never repeats the page title above it.
    for (const tab of group.tabs) assert.notEqual(tab.words, group.name, `${group.name} has no tab of the same name`);
  }
});
