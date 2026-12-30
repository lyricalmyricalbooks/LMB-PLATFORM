import { expect, test, vi } from "vitest";
import { createRequire } from "node:module";
import { makeDb } from "./memoryDb.fakes.mjs";
const require = createRequire(import.meta.url);
const { createWalletCards, lookOf, walletDoor } = require("./walletCards");
const { cardKey } = require("./customerCards");

const MAYA = "maya@example.com", KEY = cardKey(MAYA), CARD = { code: "CARD-23456789ABCDEFGHJKLM", email: MAYA, name: "Maya Lind", scans: 0 };
const WORDS = { name: "Nom", points: "Points", reward: "Prochaine récompense", off: "{amount} de rabais", gift: "Cartes-cadeaux", visit: "Prochaine visite", plan: "Membre", ready: "{amount} de rabais vous attend" };
const shop = (extra = {}, website = {}) => ({ "settings/website": { shopCard: { on: true, shows: { visit: true } }, info: { name: "Fern & Comb" }, ...website }, [`shopCards/${KEY}`]: CARD, ...extra });
function build(rows = shop(), { answer = () => ({ ok: true }) } = {}) {
  const db = makeDb(rows), money = { points: { balance: 84, rewardMinor: 1000 }, giftMinor: 2500 }, clock = { now: Date.parse("2027-01-04T12:00:00Z") };
  const door = vi.fn(async (op, args) => (op === "add" ? { ok: true, link: "https://pay.google.com/gp/v/save/x", ...answer(op, args) } : op === "status" ? { google: true } : answer(op, args)));
  const cards = createWalletCards({ db, door, cardMoney: async () => ({ ...money }), site: () => "https://fern.example/", setupName: () => "", sign: () => "$", zone: () => "America/Toronto", now: () => clock.now });
  return { db, door, cards, money, clock, card: () => db.store.get(`shopCards/${KEY}`) };
}

test("pressing Google's button sends what the card shows, in the customer's language, and remembers how", async () => {
  const { cards, door, card } = build(shop({ "bookings/1": { start: "2027-01-09T19:00:00Z", status: "confirmed", customer: { email: MAYA } } }));
  expect(await cards.add(MAYA, { words: WORDS, lang: "fr-CA" })).toBe("https://pay.google.com/gp/v/save/x");
  const { look, person } = door.mock.calls[0][1];
  expect(look).toEqual({ name: "Fern & Comb", colour: "#1f4a3c", site: "https://fern.example", picture: "https://fern.example/card-art/tiles.png", logo: "https://fern.example/card-art/f.png" });
  expect(person).toMatchObject({ key: KEY, code: CARD.code, name: "Maya Lind", points: { label: "Points", value: "84" } });
  expect(person.lines[0]).toEqual({ label: "Prochaine récompense", value: "$10 de rabais" });
  expect(person.lines[1].label).toBe("Prochaine visite");
  expect(person.lines[1].value).toMatch(/janv.*14/);
  expect(card().google).toMatchObject({ lang: "fr-CA", words: WORDS, until: "2027-01-09T19:00:00Z" });
});

test("no link, no card kept: a shop with its card off, a stranger, a refusal, or an address that isn't Google's", async () => {
  expect(await build(shop({}, { shopCard: { on: false } })).cards.add(MAYA, {})).toBe("");
  expect(await build().cards.add("ben@example.com", {})).toBe("");
  for (const answer of [() => ({ ok: false }), () => ({ link: "https://evil.example/" })]) {
    const it = build(shop(), { answer });
    expect(await it.cards.add(MAYA, {})).toBe("");
    expect(it.card().google).toBeUndefined();
  }
});

test("a wallet card follows points, once per change; one never added is left alone", async () => {
  const { cards, door, money } = build();
  await cards.freshenFor([MAYA, MAYA, "", undefined]);
  expect(door).not.toHaveBeenCalled();
  await cards.add(MAYA, {});
  await cards.freshen(KEY);
  expect(door).toHaveBeenCalledTimes(1);
  money.points = { balance: 90, rewardMinor: 1000 };
  await cards.freshenFor([` ${MAYA.toUpperCase()} `]);
  await cards.freshenFor([MAYA]);
  expect(door).toHaveBeenCalledTimes(2);
  expect(door.mock.calls[1]).toMatchObject(["change", { person: { points: { value: "90" } } }]);
});

test("a change the platform couldn't take is sent again next time", async () => {
  let up = true;
  const { cards, door, money } = build(shop(), { answer: () => ({ ok: up }) });
  await cards.add(MAYA, {});
  up = false; money.giftMinor = 0;
  await cards.freshen(KEY);
  up = true;
  await cards.freshen(KEY);
  await cards.freshen(KEY);
  expect(door).toHaveBeenCalledTimes(3);
});

test("a visit that is over comes off the card", async () => {
  const { cards, door, clock, card } = build(shop({ "bookings/1": { start: "2027-01-09T19:00:00Z", status: "confirmed", customer: { email: MAYA } } }));
  await cards.add(MAYA, {});
  await cards.pastVisits();
  expect(door).toHaveBeenCalledTimes(1);
  clock.now = Date.parse("2027-01-09T19:10:00Z");
  await cards.pastVisits();
  expect(door.mock.calls[1][1].person.lines.map((l) => l.label)).not.toContain("Next visit");
  expect(card().google.until).toBe("");
});

test("a new colour reaches cards in wallets; other settings, or nobody with one, ask nothing", async () => {
  const { cards, door, db } = build(), was = db.store.get("settings/website"), is = { ...was, shopCard: { ...was.shopCard, colour: "#c2532c" } };
  await cards.lookChanged(was, is);
  expect(door).not.toHaveBeenCalled();
  await cards.add(MAYA, {});
  await cards.lookChanged(was, { ...was, theme: "x" });
  expect(door).toHaveBeenCalledTimes(1);
  await cards.lookChanged(was, is);
  expect(door.mock.calls[1]).toMatchObject(["change", { look: { colour: "#c2532c" } }]);
});

test("the shop's own icon is used when Google can show it, else its letter", () => {
  const logo = (faviconUrl, name = "Fern") => lookOf({ info: { name }, design: { faviconUrl } }, "https://fern.example", "").logo;
  expect(logo("https://files.example/icon.png?x=1")).toBe("https://files.example/icon.png?x=1");
  expect(logo("https://files.example/icon.svg")).toBe("https://fern.example/card-art/f.png");
  expect(logo("", "Éclat")).toBe("https://fern.example/card-art/e.png");
  expect(logo("", "42 Street")).toBe("https://fern.example/card-art/shop.png");
});

test("the door proves which shop asks, and any trouble is only a no", async () => {
  const fetch = vi.fn(async () => ({ ok: true, json: async () => ({ google: true }) })), of = (extra) => walletDoor({ url: "https://p.example/api/wallet", shopId: () => "fern", serviceKey: () => "k", fetch, ...extra });
  expect(await of()("status")).toEqual({ google: true });
  expect(fetch.mock.calls[0]).toMatchObject(["https://p.example/api/wallet/shop", { headers: { "X-Shop-Id": "fern", Authorization: "Bearer k" } }]);
  expect(await of({ url: "" })("status")).toEqual({ ok: false });
  expect(await of({ fetch: async () => { throw new Error("down"); } })("status")).toEqual({ ok: false });
});

test("points that go up are said on the phone; points spent, or a shop that doesn't want it, are not", async () => {
  const { cards, door, money, db } = build();
  await cards.add(MAYA, {});
  money.points = { balance: 90, rewardMinor: 1000 };
  await cards.pointsMoved(KEY, { points: 84 }, { points: 90 });
  expect(door.mock.calls.at(-1)[1].person.tell).toBe(true);
  money.points = { balance: 10, rewardMinor: 1000 };
  await cards.pointsMoved(KEY, { points: 90 }, { points: 10 });
  expect(door.mock.calls.at(-1)[1].person.tell).toBeUndefined();
  const was = db.store.get("settings/website");
  db.store.set("settings/website", { ...was, shopCard: { ...was.shopCard, speaks: { points: false } } });
  money.points = { balance: 20, rewardMinor: 1000 };
  await cards.pointsMoved(KEY, { points: 10 }, { points: 20 });
  expect(door.mock.calls.at(-1)[1].person).toMatchObject({ points: { value: "20" } });
  expect(door.mock.calls.at(-1)[1].person.tell).toBeUndefined();
});

test("a reward earned is said once, in the customer's words, even when the news arrives twice", async () => {
  const { cards, door, card } = build();
  await cards.add(MAYA, { words: WORDS, lang: "fr-CA" });
  for (let i = 0; i < 2; i += 1) await cards.pointsMoved(KEY, { points: 95, rewards: 0 }, { points: 3, rewards: 1 });
  const said = door.mock.calls.filter(([op]) => op === "say");
  expect(said).toEqual([["say", { note: { id: "reward-1", title: "Fern & Comb", text: "$10 de rabais vous attend" }, keys: [KEY] }]]);
  expect(card().google.told).toBe(1);
});

test("phones passing by are told only at the address that was looked up", () => {
  const at = { street: "12 Harbour St", city: "Halifax" }, card = { speaks: { nearby: true }, place: { lat: 44.6, lng: -63.5, of: "12 Harbour St, Halifax" } };
  const place = (shopCard, location) => lookOf({ shopCard, location, info: { name: "Fern" } }, "https://fern.example", "").place;
  expect(place(card, at)).toEqual({ lat: 44.6, lng: -63.5 });
  expect(place(card, { ...at, street: "9 New Rd" })).toBeUndefined();
  expect(place({ ...card, speaks: {} }, at)).toBeUndefined();
});
