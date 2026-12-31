import { describe, expect, it } from "vitest";
import { quoteShipping } from "../../../shared/shippingEngine";
import { GENERAL } from "./profilesWorkspace";
import { boxFor, asIf, chipWords, copyDraft, destChoices, editDraft, freeName, gapsIn, flipRegion, goodsOf, inOrder, isChanged, isStale, isWork, newRate, noPrice, newZone, placeRows, ownPicks, pickedSince, pricedProfile, quickPlaces, quoteBag, readyProfile, restZone, somewhereIn, spanFor, startProfile, startWay, startZones, stillFilledIn, takenIn, troubles, tryWay, usePicks, usualOf, wayProblem, weightWords, wrongWith } from "./shipWork";
import { picksOf } from "./zonePlaces";

const rate = (id: string, name: string, base: any, additional: any = 0, more: any = {}) => ({ id, name, type: "flat", enabled: true, base, additional, deliveryDays: "3-7", ...more });
const zone = (id: string, name: string, where: any, rates: any[]) => ({ id, name, countries: [], continents: [], regions: [], restOfWorld: false, ...where, rates });
const usual = (more: any = {}) => ({ ...more, id: GENERAL, name: "Usual prices", zones: [
  zone("ca", "Canada", { countries: ["CA"] }, [rate("a", "Standard", 9, 4), rate("b", "Express", 19, 6)]),
  zone("far", "The territories", { regions: ["CA-NT", "CA-NU", "CA-YT"] }, [rate("c", "Standard", 16, 6)]),
  zone("us", "United States", { countries: ["US"] }, [rate("d", "Standard", 13, 5)]),
  zone("rest", "Everywhere else", { restOfWorld: true }, [rate("e", "Standard", 22, 8)]),
] });
const fragile = () => ({ id: "fragile", name: "Fragile", handlingFee: 2, onlyThese: true, zones: [zone("f", "Canada", { countries: ["CA"] }, [rate("g", "Standard", 15, 6)])] });
const books = (): any[] => [
  { id: "mug", title: "Mug", retailPrice: 28, weight: "420 g", shippingProfileId: "fragile" },
  { id: "print", title: "Print", retailPrice: 24, weight: "90 g" },
  { id: "stool", title: "Stool", retailPrice: 220, weight: "5.4 kg", shippingProfileId: GENERAL },
  { id: "file", title: "Pattern", retailPrice: 5, digital: true },
];
const things = (n: number) => `${n} product${n === 1 ? "" : "s"}`;
const world = () => { const profiles: any[] = [usual(), fragile()]; return { profiles, goods: goodsOf(books(), profiles) }; };

describe("what is on a profile", () => {
  it("leaves out files, and puts everything unassigned or lost on the usual prices", () => {
    const { profiles, goods } = world();
    expect(goods.map((g) => [g.name, g.on, g.grams])).toEqual([["Mug", "fragile", 420], ["Print", GENERAL, 90], ["Stool", GENERAL, 5400]]);
    expect(goodsOf([{ id: "x", title: "Tee", retailPrice: 1, shippingProfileId: "gone" }], profiles)[0].on).toBe(GENERAL);
  });
  it("takes the first profile as the usual one, as checkout does, when none has the usual id", () => {
    expect(usualOf([{ id: "b7", name: "Standard shipping" }, { id: "zz" }]).id).toBe("b7");
    expect(inOrder([{ id: "z", name: "A" }, usual(), { id: "y", name: "B" }]).map((p) => p.id)).toEqual([GENERAL, "z", "y"]);
  });
});

describe("prices are checkout's own", () => {
  it("matches the engine for a mixed bag, with and without a typed draft in it", () => {
    const { profiles, goods } = world(), [mug, print] = goods;
    expect(quoteBag([{ goods: mug, qty: 2 }, { goods: print, qty: 1 }], "CA-ON", profiles)[0].price).toBe(quoteShipping([{ price: 28, quantity: 2, shippingProfileId: "fragile", weightGrams: 420 }, { price: 24, quantity: 1, shippingProfileId: GENERAL, weightGrams: 90 }], { country: "Canada", state: "Ontario" }, profiles)[0].price);
    const d = editDraft(profiles[1], goods);
    d.p.zones[0].rates[0].base = "8,50"; d.p.handlingFee = "";
    expect(quoteBag([{ goods: mug, qty: 1 }], "CA", asIf(profiles, d))[0].price).toBe(8.5);
  });
  it("never offers a price that isn't filled in yet, and shows the packing fee in a profile's list", () => {
    const p = fragile(); p.zones[0].rates[0].base = "";
    expect(pricedProfile(p).zones[0].rates).toEqual([]);
    const { profiles, goods } = world();
    expect(chipWords(fragile(), fragile().zones[0], goods, profiles, "CA")).toEqual({ text: "CA$17.00", bad: false });
    p.zones[0].rates = []; expect(chipWords(p, p.zones[0], goods, profiles, "CA")).toEqual({ text: "no price", bad: true });
  });
  it("finds somewhere each place really covers, whatever the others hold", () => {
    const zones = usual().zones;
    expect(zones.map((z) => somewhereIn(z, zones, "CA-NS"))).toEqual(["CA-NS", "CA-NT", "US", "GB"]);
    expect(somewhereIn(zones[1], zones, "CA-YT")).toBe("CA-YT");
    expect(somewhereIn(zones[0], zones, "CA-YT")).toBe("CA");
    for (const z of zones) expect(quoteShipping([{ price: 1, quantity: 1 }], { country: somewhereIn(z, zones, "CA-NS").split("-")[0], state: somewhereIn(z, zones, "CA-NS").split("-")[1] }, [usual()])[0].price).toBe(z.rates[0].base);
  });
  it("lists every place once, with its range and how many can go", () => {
    const { profiles, goods } = world(), rows = placeRows(profiles, goods, "CA-ON");
    expect(rows.map((r) => [r.name, r.lo, r.hi, `${r.can} of ${r.of}`, r.short])).toEqual([["Canada", 9, 17, "3 of 3", false], ["The territories", 16, 17, "3 of 3", false], ["United States", 13, 13, "2 of 3", false], ["Everywhere else", 22, 22, "2 of 3", false]]);
    profiles[1].onlyThese = false;
    expect(placeRows(profiles, goods, "CA-ON")[2].short).toBe(true);
  });
});

describe("what stops people buying", () => {
  const say = (profiles: any[], list = books()) => troubles(profiles, goodsOf(list, profiles), things).map((t) => [t.stop, t.text, t.act]);
  it("says nothing about a shop that is set up, or about places left out on purpose", () => expect(say([usual(), fragile()])).toEqual([]));
  it("puts what stops a sale first", () => {
    const f: any = fragile(); f.onlyThese = false;
    const u = usual(); u.zones[2].rates[0].enabled = false; u.zones[3].rates = [];
    expect(say([u, f])).toEqual([[true, "Usual prices is switched off for United States", "Switch it on"], [true, "Usual prices has no price for Everywhere else", "Add the price"], [false, "Fragile isn't sent everywhere", "Add the rest"]]);
  });
  it("says a price left empty is free at checkout, not that nobody can buy", () => {
    const u = usual(); u.zones[2].rates[0].base = null;
    const [t] = troubles([u], goodsOf(books(), [u]), things);
    expect([t.stop, t.sub]).toEqual([false, "It goes there free until you add one."]);
    expect(quoteShipping([{ price: 1, quantity: 1 }], { country: "US" }, [u])[0].price).toBe(0);
  });
  it("names lost products, provinces left out, and a shop with no prices at all", () => {
    expect(say([usual()], [{ id: "x", title: "Tee", retailPrice: 1, shippingProfileId: "gone" }])).toEqual([[false, "1 product lost its profile", "Keep usual prices"]]);
    const p = { id: GENERAL, name: "Usual", zones: [zone("on", "Ontario", { regions: ["CA-ON"] }, [rate("a", "Standard", 5)])] };
    expect(gapsIn(p.zones)).toHaveLength(12);
    expect(say([p])[0][1]).toBe("Alberta, British Columbia and 10 more can't buy Usual");
    expect(say([])).toEqual([[true, "There are no delivery prices yet", "Set them up"]]);
  });
  it("still tells of a country in two lists, which the earlier page did", () => {
    const u = usual(); u.zones[1] = zone("far", "Also Canada", { countries: ["CA"] }, [rate("c", "Standard", 16)]);
    expect(say([u], books().slice(1))).toEqual([[false, "Usual prices: Also Canada overlaps another zone", "Open it"]]);
  });
});

describe("a new profile", () => {
  const { profiles, goods } = world();
  it("starts from the usual prices, times what makes these products different", () => {
    const heavy = startProfile("heavy", profiles, [], "CA-ON").p;
    expect(heavy.zones.map((z: any) => [z.name, z.rates[0].base, z.rates[0].additional])).toEqual([["Canada", "18.00", "8.00"], ["The territories", "32.00", "12.00"], ["United States", "26.00", "10.00"], ["Everywhere else", "44.00", "16.00"]]);
    expect(new Set([...heavy.zones, ...usual().zones].map((z: any) => z.id)).size).toBe(8);
    expect(startProfile("fragile", profiles, [], "CA").p).toMatchObject({ name: "Fragile", handlingFee: "2.00" });
    expect(startProfile("small", profiles, [], "CA").p.zones[2].rates[0].base).toBe("8.00");
  });
  it("keeps to the home country when they can't go everywhere, and starts it free when the shop pays", () => {
    expect(startProfile("some", profiles, [], "CA-ON").p.zones.map((z: any) => z.name)).toEqual(["Canada"]);
    const free = startProfile("free", profiles, [], "CA-ON").p;
    expect([free.zones[0].rates[0].type, free.zones[2].rates[0].base]).toEqual(["free", 13]);
  });
  it("gives a shop with no prices its first ones, for where it is", () => {
    const d = startProfile("other", [], [], "IE", "clothing");
    expect(d.p.name).toBe("Usual prices");
    expect(d.p.zones.map((z: any) => [z.name, z.countries, z.restOfWorld])).toEqual([["Ireland", ["IE"], false], ["Everywhere else", [], true]]);
    expect(startZones("US-ME").map((z) => z.name)).toEqual(["United States", "Alaska, Hawaii & Puerto Rico", "Canada", "Everywhere else"]);
    expect(wrongWith(d, [])).toEqual([]);
  });
  it("never repeats a name", () => {
    expect(freeName("Fragile", ["fragile", "Fragile 2"])).toBe("Fragile 3");
    expect(copyDraft(fragile(), ["Fragile", "Fragile copy"]).p.name).toBe("Fragile copy 2");
  });
  it("is worth keeping only once someone has touched it", () => {
    const d = startProfile("heavy", profiles, [], "CA");
    expect([isChanged(d), isWork(d), isWork({ ...d, touched: true })]).toEqual([true, false, true]);
    const e = editDraft(profiles[0], goods);
    expect([isChanged(e), isStale(e, profiles[0]), isStale(e, { ...profiles[0], name: "Else" })]).toEqual([false, false, true]);
    expect(isChanged({ ...e, picks: [...e.picks].reverse() })).toBe(false);
  });
  it("says what is missing, in the page's order, and where", () => {
    const d = startProfile("other", profiles, [], "CA"); d.p.zones[1].rates[0].base = " "; d.p.zones[2].rates = [];
    expect(wrongWith(d, profiles).map((x) => x.text)).toEqual(["Give it a name", "Add a price for The territories", "Add a price for United States"]);
    expect(wrongWith({ ...d, p: { ...d.p, name: "fragile", zones: [] } }, profiles).map((x) => x.text)).toEqual(["You already have one called fragile", "Add a place it goes to"]);
  });
  it("never saves words or a minus as free: it says so, and stops Save", () => {
    for (const typed of ["n/a", "TBD", "-9", "ask us"]) {
      const d = editDraft(usual(), []); d.p.zones[0].rates[0].base = typed;
      expect(wrongWith(d, []).map((x) => x.text)).toEqual(["Add the price of Standard for Canada"]);
      expect(wayProblem(d.p.zones[0].rates[0], d.p.zones[0])).toEqual({ text: "The price isn't a number", at: "base" });
      expect(readyProfile(d.p).zones[0].rates[0].base).toBeNull();
    }
    const d = editDraft(usual({ handlingFee: "two", freeShippingOver: "never", defaultItemWeightG: "heavy" }), []); d.p.zones[0].rates[0].additional = "?";
    expect(wrongWith(d, []).map((x) => x.at)).toEqual([`shn-${d.p.zones[0].id}-row`, "shn-free", "shn-pack", "shn-weight"]);
  });
  it("reads a typed weight with its unit", () => {
    const p = readyProfile({ name: "A", defaultItemWeightG: "1.5 kg", zones: [zone("a", "Canada", { countries: ["CA"] }, [rate("r", "Letter", 5, 0, { maxWeight: "2 kg", minWeight: "1,5 kg" })])] });
    expect(p.defaultItemWeightG).toBe(1500);
    expect(p.zones[0].rates[0]).toMatchObject({ maxWeight: 2000, minWeight: 1500 });
  });
  it("dearer goods don't copy the free way along with the prices", () => {
    const u = usual(); u.zones[0].rates.push({ ...startWay(u.zones[0], "free"), minPrice: 100 });
    const ways = (why: string) => startProfile(why, [u], [], "CA").p.zones[0].rates.map((r: any) => r.type);
    expect(ways("heavy")).toEqual(["flat", "flat"]);
    expect(ways("other")).toEqual(["flat", "flat", "free"]);
  });
  it("saves numbers, and remembers when it goes nowhere else on purpose", () => {
    const p = readyProfile({ name: " Heavy ", freeShippingOver: "", handlingFee: "2,50", zones: [zone("a", "Canada", { countries: ["CA"] }, [rate("r", "Standard", "CA$8.50", "")])] });
    expect(p).toMatchObject({ name: "Heavy", freeShippingOver: null, handlingFee: 2.5, onlyThese: true });
    expect(p.zones[0].rates[0]).toMatchObject({ base: 8.5, additional: 0, minPrice: null });
    expect(readyProfile(usual()).onlyThese).toBe(false);
  });
});

describe("places in a draft", () => {
  it("move from the price that had them, and an emptied one goes", () => {
    const zones = usual().zones, d = editDraft({ id: "n", name: "N", zones }, []), z = newZone({ countries: ["US"], regions: ["CA-NT"], restOfWorld: false }, "Mix", d, [usual()], "CA-ON");
    const next = usePicks(zones, z, { countries: ["US"], regions: ["CA-NT"], restOfWorld: false }, "Mix");
    expect(next.map((x) => x.name)).toEqual(["Canada", "The territories", "Mix", "Everywhere else"]);
    expect(picksOf(next[1]).regions).toEqual(["CA-NU", "CA-YT"]);
    expect(z.rates[0].base).toBe("13.00");
    expect([...takenIn(zones, "us").countries.keys()]).toEqual(["CA"]);
  });
  it("puts everywhere else back at the usual price for these products", () => {
    const d = startProfile("heavy", [usual()], [], "CA");
    expect(restZone(d, [usual()]).rates[0].base).toBe("44.00");
    expect(restZone(editDraft(usual(), []), [usual()]).rates[0].base).toBe("");
  });
  it("offers quick picks and places to try for wherever the shop is", () => {
    expect(quickPlaces("CA-ON").map((x) => x.label)).toEqual(["Canada", "The territories", "United States", "Europe", "United Kingdom", "Australia & New Zealand"]);
    expect(quickPlaces("IE").map((x) => x.label)).toEqual(["Ireland", "Europe", "United Kingdom", "United States", "Canada", "Australia & New Zealand"]);
    const [near, every] = destChoices("CA-ON", [usual()]);
    expect(near.options).toEqual([["CA-ON", "Canada"], ["US", "United States"], ["CA-NT", "Canada, Northwest Territories"]]);
    expect(every.options.length + 2).toBeGreaterThan(240);
  });
});

describe("a way to deliver", () => {
  const z = usual().zones[2], d = editDraft(usual(), []), item = goodsOf(books(), [usual()])[1];
  it("starts from what the place has, and is tried by checkout's rules", () => {
    expect(startWay(z, "fast")).toMatchObject({ name: "Express", base: "23.00", additional: "7.00" });
    expect(startWay({ ...z, rates: [...z.rates, rate("x", "express", 1)] }, "fast").name).toBe("");
    expect(tryWay(startWay(z, "fast"), z, d, item, 3, "CA-ON")).toBe(37);
    expect(tryWay(startWay(z, "free"), z, d, item, 1, "CA-ON")).toBeNull();
    expect(tryWay({ ...startWay(z, "weight"), minWeight: "" }, z, d, { ...item, grams: 2000 }, 1, "CA-ON")).toBe(19);
  });
  it("says what is wrong in plain words", () => {
    expect(wayProblem(newRate(""), z)?.at).toBe("name");
    expect(wayProblem(newRate("standard", { base: 1 }), z)?.text).toBe("United States already has one called standard");
    expect(wayProblem(newRate("Slow"), z)?.at).toBe("base");
    expect(wayProblem(newRate("Slow", { base: 1, minPrice: "50", maxPrice: "20" }), z)?.at).toBe("rules");
    expect(wayProblem(newRate("Slow", { base: "4" }), z)).toBeNull();
  });
});

it("asks a new shop to look its filled-in prices over, once, and only before it opens", () => {
  const at = "2026-12-20T10:00:00.000Z", p = { ...usual(), id: "x1", name: "Standard shipping", createdAt: at, updatedAt: at };
  expect([stillFilledIn([p], false), stillFilledIn([p], true), stillFilledIn([{ ...p, looked: true }], false), stillFilledIn([{ ...p, updatedAt: "2026-12-21T10:00:00.000Z" }], false)]).toEqual([true, false, false, false]);
  expect(weightWords(1500)).toBe("1.5 kg");
});

/* Found in a second look, 27 December 2026. */
describe("each product at its own price and weight", () => {
  const with_ = (...more: any[]) => { const u: any = usual(); u.zones[0].rates = more; const goods = goodsOf(books().slice(1), [u]); return { u, goods, chip: chipWords(u, u.zones[0], goods, [u], "CA").text, row: placeRows([u], goods, "CA")[0] }; };
  it("doesn't call a price free because a dearer order would be", () => {
    // Print is CA$24 and 90 g, Stool CA$220 and 5.4 kg.
    expect(with_(rate("a", "Standard", 8), rate("b", "Free", 0, 0, { type: "free", minPrice: 75 })).chip).toBe("Free to CA$8.00");
    expect(with_(rate("a", "By weight", 0, 0, { type: "weight", perKg: 12 })).chip).toBe("CA$1.08 to CA$64.80");
    const share = with_(rate("a", "Share", 0, 0, { type: "percent", percent: 10 })); expect([share.row.lo, share.row.hi]).toEqual([2.4, 22]);
  });
  it("counts only what can go on its own, and says so", () => {
    const big = with_(rate("a", "Standard", 8, 0, { minPrice: 100 }));
    expect([big.row.can, big.row.of, big.row.short, big.row.lo]).toEqual([1, 2, true, 8]);
    expect(troubles([big.u], big.goods, things).map((t) => t.text)).toEqual(["1 product on Usual prices can't go to Canada alone"]);
  });
  it("matches the engine for every product, whatever the rules", () => {
    let seed = 7; const pick = (n: number) => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
    for (let i = 0; i < 400; i += 1) {
      const list = Array.from({ length: 6 }, (_, k) => ({ id: `p${k}`, title: `P${k}`, retailPrice: 5 + pick(200), weight: `${50 + pick(4000)} g` }));
      const types = ["flat", "order", "weight", "percent", "free"], u: any = usual(); u.handlingFee = pick(3); u.freeShippingOver = pick(4) ? null : 60 + pick(100);
      u.zones[0].rates = [0, 1].map((k) => rate(`r${k}`, `R${k}`, pick(20), pick(5), { type: types[pick(5)], perKg: pick(6), percent: pick(12), minPrice: pick(3) ? null : pick(120), maxWeight: pick(4) ? null : pick(4000), freeOver: pick(4) ? null : 40 + pick(90) }));
      const goods = goodsOf(list, [u]), got = list.map((b) => quoteShipping([{ price: b.retailPrice, quantity: 1, shippingProfileId: GENERAL, weightGrams: Number.parseInt(b.weight, 10) }], { country: "CA" }, [u]).filter((q) => q.type !== "pickup")[0]?.price).filter((x) => x !== undefined) as number[];
      const s = spanFor(goods, u, "CA", [u]);
      expect([s.can, s.lo?.price ?? null, s.hi?.price ?? null]).toEqual([got.length, got.length ? Math.min(...got) : null, got.length ? Math.max(...got) : null]);
    }
  });
});
describe("places that keep a price of their own", () => {
  const none = { regions: [], restOfWorld: false };
  it("leaves the territories alone when Canada is renamed or grows", () => {
    const zones = usual().zones, next = usePicks(zones, zones[0], { countries: ["CA", "GL"], ...none }, "North");
    expect(next.map((z) => z.name)).toEqual(["North", "The territories", "United States", "Everywhere else"]);
    const taken = takenIn(zones, "ca"), some = flipRegion({ countries: ["CA"], ...none }, "CA-ON", taken);
    expect(some.regions).toHaveLength(9); expect(some.regions).not.toContain("CA-YT");
    expect(usePicks(zones, zones[0], flipRegion({ countries: ["CA"], ...none }, "CA-YT", taken), "Canada").map((z) => picksOf(z).regions.length)).toEqual([0, 2, 0, 0]);
  });
  it("keeps older continent and free-text places charging what they did", () => {
    const zones: any[] = [zone("eu", "Europe", { continents: ["Europe"] }, [rate("a", "Standard", 25)]), zone("fr", "France", { countries: ["FR"] }, [rate("b", "Standard", 15)]), zone("old", "Old", { region: "Asia" }, [rate("c", "Standard", 30)]), zone("rest", "Everywhere else", { restOfWorld: true }, [rate("d", "Standard", 40)])];
    expect(ownPicks(zones[0], zones).countries).not.toContain("FR");
    const next = usePicks(usePicks(zones, zone("de", "Germany", {}, [rate("e", "Standard", 9)]), { countries: ["DE"], ...none }, "Germany"), zones[2], { countries: ["JP"], ...none }, "Japan");
    const pays = (country: string) => quoteShipping([{ price: 1, quantity: 1 }], { country }, [{ id: GENERAL, name: "U", zones: next }])[0].price;
    expect(["FR", "DE", "IT", "JP", "IN"].map(pays)).toEqual([15, 9, 25, 30, 40]);
  });
});
it("keeps the packing fee in a way's own prices, and a switched-off price empty", () => {
  const u = { ...usual(), handlingFee: 2 }, item = goodsOf(books(), [u])[1];
  expect(tryWay(rate("a", "Standard", 9, 4), u.zones[0], editDraft(u, []), item, 1, "CA")).toBe(11);
  const off = readyProfile({ ...usual(), zones: [zone("a", "Canada", { countries: ["CA"] }, [rate("r", "Slow", "", 0, { enabled: false })])] }).zones[0].rates[0];
  expect([off.base, noPrice(off)]).toEqual([null, true]);
});
it("remembers what was added and taken off, not the list", () => {
  const goods = goodsOf(books(), [usual(), fragile()]), d = editDraft(fragile(), goods);
  expect(pickedSince({ ...d, picks: ["print"] })).toEqual({ add: ["print"], removed: ["mug"] });
});

describe("where a price is changed", () => {
  const rate = (id: string, base: number, more = {}) => ({ id, name: id, type: "flat", base, enabled: true, ...more });
  const at = (...rates: any[]) => boxFor({ id: "p", zones: [{ id: "z", name: "Canada", countries: ["CA"], rates }] }, "CA");
  it("goes to the price itself when a place has one", () => {
    expect(at(rate("Standard", 5))).toBe("shn-z-base");
    expect(at(rate("Standard", 5), rate("Express", 20, { enabled: false }))).toBe("shn-z-base");
  });
  it("goes to the place when it has several, never to a price that isn't the one shown", () => {
    expect(at(rate("Express", 20), rate("Standard", 5))).toBe("shn-z-row");
  });
});
