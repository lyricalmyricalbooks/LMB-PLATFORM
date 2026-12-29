// @vitest-environment jsdom
// Receipt finder: what is new, what fits a cost missing its receipt, what a person should look at and what is left out.
import { createRequire } from "module";
import { describe, expect, it } from "vitest";
import type { CostLine } from "./costLines";
import type { WaitingReceipt } from "./receiptInboxApi";
import { gmailLink, gmailRule, gmailSearch, sortReceipts, stopUsual, usualMissing } from "./receiptSort";
import { EXPENSE_CATEGORIES } from "./taxExpense";

const line = (over: Partial<CostLine>): CostLine => ({ key: `biz:${over.id || "1"}`, id: "1", scope: "business", itemId: "", itemTitle: "", date: "2026-11-10", desc: "Clay", vendor: "Northside Clay", cat: "Materials & Supplies", trip: "", ref: "", base: 90, noRate: false, amount: 90, currency: "CAD", taxPaid: 0, counts: 1, receipt: "missing", receipts: [], big: null, made: "", ...over });
const mail = (over: Partial<WaitingReceipt> & { facts?: any } = {}): WaitingReceipt => ({ id: "m1", from: "Northside Clay <hello@clay.example>", subject: "Your receipt", receivedAt: "2026-11-11T10:00:00.000Z", looksLike: true, hasFile: true, fileName: "r.pdf", snippet: "", ...over,
  facts: over.facts === null ? null : { vendor: "Northside Clay", what: "Stoneware clay", date: "2026-11-11", total: "90.00", tax: "10.35", currency: "CAD", number: "4471", taxNumber: "123456789 RT0001", kind: "", ...over.facts } });
const sort = (waiting: WaitingReceipt[], lines: CostLine[] = [], over = {}) => sortReceipts({ waiting, lines, taxCenter: null, base: "CAD", currencies: ["CAD", "USD"], today: "2026-12-01", claims: true, money: (n, c) => `${c} ${n.toFixed(2)}`, ...over });

describe("sorting what was read", () => {
  it("a receipt nothing like it in the books is new, with its form filled in", () => {
    const [found] = sort([mail()]);
    expect(found).toMatchObject({ group: "new", why: null, name: "Northside Clay", form: { desc: "Stoneware clay", vendor: "Northside Clay", amount: "90.00", taxPaid: "10.35", currency: "CAD", date: "2026-11-11", ref: "4471", cat: "Other" } });
  });
  it("the category comes from the owner's rules, then the last cost from that seller, then the reader's idea", () => {
    const lines = [line({ date: "2026-08-01", amount: 12, receipt: "kept" })];
    expect(sort([mail({ facts: { kind: "Travel" } })], lines, { taxCenter: { expenseRules: [{ id: "a", match: "Northside", cat: "Equipment & Tools" }] } })[0].form.cat).toBe("Equipment & Tools");
    expect(sort([mail({ facts: { kind: "Travel" } })], lines)[0].form.cat).toBe("Materials & Supplies");
    expect(sort([mail({ facts: { kind: "Travel" } })])[0].form.cat).toBe("Travel");
  });
  it("one that fits a cost with no receipt is matched to it, once", () => {
    const found = sort([mail(), mail({ id: "m2", receivedAt: "2026-11-10T10:00:00.000Z", facts: { number: "4470" } })], [line({})]);
    expect(found.map((f) => [f.r.id, f.group, f.line?.id])).toEqual([["m1", "match", "1"], ["m2", "new", undefined]]);
  });
  it("one in a currency the books don't keep is never taken for a cost with the same number", () => {
    for (const receipt of ["kept", "missing"] as const) expect(sort([mail({ facts: { currency: "INR" } })], [line({ receipt })])[0]).toMatchObject({ group: "check", why: { title: "Paid in INR" } });
  });
  it("a cost that already has its receipt, or is kept on a product, leaves it out", () => {
    expect(sort([mail()], [line({ receipt: "kept" })])[0]).toMatchObject({ group: "out", why: { title: "Already in your costs" } });
    expect(sort([mail()], [line({ scope: "item", itemTitle: "Blue mug" })])[0].why?.text).toBe("It is kept with Blue mug.");
  });
  it("the same amount from someone else on the same day is asked about, never matched by itself", () => {
    expect(sort([mail()], [line({ desc: "Card statement", vendor: "Bank", date: "2026-11-11" })])[0]).toMatchObject({ group: "check", why: { title: "Maybe already in your costs" }, line: { id: "1" } });
  });
  it("a second copy never becomes a new cost once the first has found its cost", () => {
    for (const receipt of ["missing", "kept"] as const) expect(sort([mail(), mail({ id: "m2" })], [line({ receipt })]).map((f) => f.group)).toEqual([receipt === "missing" ? "match" : "out", "out"]);
    expect(sort([mail({ facts: { number: "" } }), mail({ id: "m2", facts: { number: "" } })], [line({})]).map((f) => f.group)).toEqual(["match", "out"]);
  });
  it("two alike on one day with no number each find a cost of their own", () => {
    const none = { facts: { number: "" } };
    expect(sort([mail(none), mail({ id: "m2", ...none })], [line({}), line({ key: "biz:2", id: "2" })]).map((f) => [f.group, f.line?.id])).toEqual([["match", "1"], ["match", "2"]]);
  });
  it("two copies of one receipt count once", () => {
    expect(sort([mail(), mail({ id: "m2" })]).map((f) => f.group)).toEqual(["new", "out"]);
  });
  it.each([
    ["Two totals", { said: "79.65" }], ["Two totals", { orderTotal: "79.65" }], ["Couldn’t be read", { facts: null }], ["No total found", { facts: { total: "" } }],
    ["Behind a link", { skip: "no-amount", link: "https://pay.example/1", facts: null }], ["Too much in one email", { drive: true, skip: "no-amount", facts: null }],
    ["Paid in JPY", { facts: { currency: "JPY" } }], ["Odd date", { facts: { date: "2027-11-11" } }], ["No tax number", { facts: { total: "120.00", taxNumber: "" } }], ["The tax doesn’t add up", { facts: { tax: "95.00" } }],
  ])("%s is to be checked", (title, over) => { expect(sort([mail(over as any)])[0]).toMatchObject({ group: "check", why: { title } }); });
  it("a file we couldn't keep is always said, whatever else was found, unless the cost already has its receipt", () => {
    const big = { missed: [{ name: "scan.pdf", why: "big" as const }] }, heic = { missed: [{ name: "IMG_1.HEIC", why: "type" as const }, { name: "IMG_2.HEIC", why: "type" as const }] };
    expect(sort([mail({ ...big, hasFile: false })])[0]).toMatchObject({ group: "check", why: { title: "The file is too big", text: "“scan.pdf” is over 5 MB, so we couldn’t keep it. Send a smaller copy, or add the cost here and put the file on it in Expenses." } });
    expect(sort([mail({ ...heic, skip: "no-amount", facts: null, hasFile: false })])[0]).toMatchObject({ group: "check", why: { title: "A file we can’t open", text: "We can’t open “IMG_1.HEIC”. The same goes for 1 more. Send it again as a PDF or a JPG photo." } });
    expect(sort([mail(big)], [line({})])[0]).toMatchObject({ group: "check", line: { id: "1" }, why: { title: "The file is too big" } });
    expect(sort([mail(big)], [line({ receipt: "kept" })])[0].group).toBe("out");
    expect(sort([mail({ ...big, skip: "sender", facts: null })])[0].group).toBe("out");
  });
  it("says when an email held another receipt, but never makes one of something that isn't", () => {
    const one = { missed: [{ name: "INV-2.pdf", why: "more" as const }] };
    expect(sort([mail(one)])[0]).toMatchObject({ group: "check", why: { title: "More than one receipt", text: "“INV-2.pdf” came in the same email and wasn’t kept. If it is another cost, send it on its own or add it in Expenses." } });
    expect(sort([mail({ missed: [...one.missed, { name: "INV-3.pdf", why: "more" }] })])[0].why?.text).toContain("“INV-2.pdf” and 1 more came in the same email");
    expect(sort([mail(one)], [line({})])[0]).toMatchObject({ group: "check", line: { id: "1" } });
    expect(sort([mail(one)], [line({ receipt: "kept" })])[0]).toMatchObject({ group: "check", why: { text: expect.stringMatching(/already in your costs, so don’t add it again.*INV-2\.pdf/) } });
    expect(sort([mail({ receivedAt: "2026-12-01T00:00:00.000Z" }), mail({ ...one, id: "m2", receivedAt: "2026-11-30T00:00:00.000Z" })]).map((f) => [f.group, f.why?.text ?? ""])).toEqual([["new", ""], ["check", expect.stringContaining("already in this list")]]);
    expect(sort([mail(one)], [line({ desc: "Card statement", vendor: "Bank", date: "2026-11-11" })])[0]).toMatchObject({ group: "check", why: { title: "Maybe already in your costs", text: expect.stringContaining("INV-2.pdf") }, line: { id: "1" } });
    expect(sort([mail({ ...one, said: 999 })])[0].why).toMatchObject({ title: "More than one receipt", text: expect.stringMatching(/INV-2\.pdf.*The email says/) });
    expect(sort([mail({ ...one, looksLike: false, facts: {} })])[0].why?.title).toBe("Not a receipt");
  });
  it("one dated in a closed month is to be checked, never added with the rest", () => {
    const [found] = sort([mail()], [], { taxCenter: { closedMonths: [{ id: "2026-11" }] } });
    expect(found).toMatchObject({ group: "check", why: { title: "A closed month", text: "November 2026 is closed. Open it again on Overview, or give this another date." } });
  });
  it("a missing tax number is only asked about when it matters", () => {
    expect(sort([mail({ facts: { taxNumber: "" } })])[0].group).toBe("new"); // under $100
    expect(sort([mail({ facts: { total: "120.00", taxNumber: undefined } })])[0].group).toBe("new"); // never looked for
    expect(sort([mail({ facts: { total: "120.00", taxNumber: "" } })], [], { claims: false })[0].group).toBe("new");
  });
  it("what was left out says why", () => {
    expect(["notice", "no-amount", "sender"].map((skip) => sort([mail({ skip, facts: null })])[0]).map((f) => [f.group, f.why?.title])).toEqual([["out", "Just a notice"], ["out", "No amount in it"], ["out", "From a sender you leave out"]]);
    expect(sort([mail({ looksLike: false })])[0].why?.title).toBe("Not a receipt");
  });
});

describe("a usual receipt that hasn't come", () => {
  const monthly = (...dates: string[]) => dates.map((date, i) => line({ key: `k${i}`, id: String(i), date, vendor: "Example Cloud", receipt: "kept" }));
  it("names a monthly seller gone quiet, and nobody else", () => {
    expect(usualMissing(monthly("2026-10-03", "2026-09-03", "2026-08-03"), "2026-12-01")).toEqual([{ id: "example cloud", name: "Example Cloud", last: "2026-10-03" }]);
    expect(usualMissing(monthly("2026-11-03", "2026-10-03", "2026-09-03"), "2026-12-01")).toEqual([]); // not late yet
    expect(usualMissing(monthly("2026-10-03", "2026-09-20", "2026-08-03"), "2026-12-01")).toEqual([]); // not monthly
    expect(usualMissing(monthly("2026-05-03", "2026-04-03", "2026-03-03"), "2026-12-01")).toEqual([]); // long over
  });
  it("stays quiet once the owner says it stopped, until that seller sends another", () => {
    const lines = monthly("2026-10-03", "2026-09-03", "2026-08-03"), [u] = usualMissing(lines, "2026-12-01");
    const tc = stopUsual({ expenseRules: [] }, u);
    expect(tc).toEqual({ expenseRules: [], usualStopped: [{ id: "example cloud", last: "2026-10-03" }] });
    expect(usualMissing(lines, "2026-12-01", tc)).toEqual([]);
    expect(usualMissing(monthly("2026-11-03", "2026-10-03", "2026-09-03"), "2026-12-15", tc)).toHaveLength(1);
  });
});

describe("the owner's own email", () => {
  it("the search covers both days picked", () => {
    expect(gmailSearch("2026-01-01", "2026-12-31")).toMatch(/ after:2026\/01\/01 before:2027\/01\/01$/);
    expect(gmailLink("a b:c")).toBe("https://mail.google.com/mail/#search/a%20b%3Ac");
  });
  it("the rule is a file Gmail can bring in, sending on to the shop's address", () => {
    const xml = gmailRule("receipts+yourpress.kqmtrwzd@colophon.example");
    const doc = new DOMParser().parseFromString(xml, "text/xml");
    expect(doc.querySelector("parsererror")).toBeNull();
    const props = Object.fromEntries([...doc.getElementsByTagName("apps:property")].map((p) => [p.getAttribute("name"), p.getAttribute("value")]));
    expect(props.forwardTo).toBe("receipts+yourpress.kqmtrwzd@colophon.example");
    expect(props.hasTheWord).toContain('"order confirmation"');
  });
});

it("the reader knows the same kinds of cost as the books", () => {
  const { TASKS } = createRequire(import.meta.url)("../../../../functions/aiWriter.js");
  const prompt = TASKS.receiptEmail.prompt({ text: "x" });
  expect(prompt).toContain(EXPENSE_CATEGORIES.join("; "));
});
