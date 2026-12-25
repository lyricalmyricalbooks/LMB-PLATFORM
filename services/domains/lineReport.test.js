import { test } from "node:test";
import assert from "node:assert/strict";
import { lineReport } from "./lineReport.js";
import { publicLinesClient, whereToChange } from "./sellers.js";

const NAME = "mothpress.example";
const A = { action: "add", host: NAME, type: "A", value: "199.36.158.100" };
const TXT = { action: "add", host: NAME, type: "TXT", value: "hosting-site=moth-press" };
const OLD = { action: "remove", host: NAME, type: "A", value: "192.0.2.10" };
const seen = (records = [], more = {}) => ({ records: records.map(({ host, type, value }) => ({ host, type, value })), unknown: [], ttl: 3600, ...more });
const short = (r) => r.lines.map((l) => [l.action, l.type, l.value, l.status ?? null]);

test("each line reads as in, still needed or in the way", () => {
  const r = lineReport({ name: NAME, asked: [OLD, A, TXT], seen: seen([OLD, TXT]) });
  assert.deepEqual(short(r), [["remove", "A", "192.0.2.10", "in_the_way"], ["add", "A", "199.36.158.100", "needed"], ["add", "TXT", "hosting-site=moth-press", "in"]]);
  assert.deepEqual(r.trouble, []);
  assert.ok(r.wait, "an old line in the way says how long it can linger");
});

test("a line Google no longer names stays ticked while it shows, and leaves the list when it doesn't", () => {
  const first = lineReport({ name: NAME, asked: [A, TXT], seen: seen([]) });
  const next = lineReport({ name: NAME, asked: [A], before: first.keep, seen: seen([TXT]) });
  assert.deepEqual(short(next), [["add", "A", A.value, "needed"], ["add", "TXT", TXT.value, "in"]]);
  assert.deepEqual(short(lineReport({ name: NAME, asked: [A], before: next.keep, seen: seen([]) })), [["add", "A", A.value, "needed"]]);
});

test("an address Google now wants out is never kept as one to add", () => {
  const r = lineReport({ name: NAME, asked: [{ ...A, action: "remove" }, { ...A, value: "199.36.158.101" }], before: [A], seen: seen([A]) });
  assert.deepEqual(short(r).map(([a, , v]) => [a, v]), [["remove", "199.36.158.100"], ["add", "199.36.158.101"]]);
});

test("an old line Google didn't name is found, and one already taken out isn't asked for", () => {
  const extra = { host: NAME, type: "AAAA", value: "2001:db8::1" };
  assert.deepEqual(short(lineReport({ name: NAME, asked: [OLD, A], seen: seen([extra]) })), [["remove", "AAAA", "2001:db8::1", "in_the_way"], ["add", "A", A.value, "needed"]]);
});

test("a line that couldn't be read has no status, never 'needed'", () => {
  const r = lineReport({ name: NAME, asked: [OLD, A, TXT], seen: seen([TXT], { unknown: ["A"] }) });
  assert.deepEqual(short(r), [["remove", "A", "192.0.2.10", null], ["add", "A", A.value, null], ["add", "TXT", TXT.value, "in"]]);
});

test("the orange cloud and a certificate lock are named; the cloud's own addresses never read as old lines", () => {
  const cloud = lineReport({ name: NAME, asked: [A], seen: seen([{ host: NAME, type: "A", value: "104.21.5.5" }]), seller: "Cloudflare" });
  assert.deepEqual(cloud.trouble.map((t) => t.kind), ["proxy"]);
  assert.deepEqual(short(cloud), [["add", "A", A.value, "needed"]]);
  const lock = (value) => lineReport({ name: NAME, asked: [A], seen: seen([{ host: NAME, type: "CAA", value }]) }).trouble.map((t) => t.kind);
  assert.deepEqual(lock("digicert.com"), ["locked"]);
  assert.deepEqual(lock("pki.goog"), []);
});

test("where lines are changed is who runs the domain, not who sold it", () => {
  const sold = { registrar: { name: "GoDaddy.com, LLC" } };
  assert.deepEqual(whereToChange({ ...sold, nameservers: ["ada.ns.cloudflare.com", "bob.ns.cloudflare.com"] }), { seller: "Cloudflare", soldBy: "GoDaddy" });
  assert.deepEqual(whereToChange({ ...sold, nameservers: ["NS11.domaincontrol.com."] }), { seller: "GoDaddy", soldBy: null });
  // Run by a company we don't know: GoDaddy's steps would be wrong, so none is named.
  assert.deepEqual(whereToChange({ ...sold, nameservers: ["ns1.somewhere.example"] }), { seller: null, soldBy: "GoDaddy" });
  // A look-alike name isn't the company.
  assert.equal(whereToChange({ nameservers: ["ns.cloudflare.com.evil.example"] }).seller, null);
  assert.deepEqual(whereToChange(sold), { seller: "GoDaddy", soldBy: null });
  assert.deepEqual(whereToChange(null), { seller: null, soldBy: null });
});

test("reading from outside: no such line is an answer, a broken server is not, and an alias hides its target's addresses", async () => {
  const none = async () => { throw Object.assign(new Error("none"), { code: "ENODATA" }); };
  const broken = async () => { throw Object.assign(new Error("broken"), { code: "ESERVFAIL" }); };
  const base = { resolveCname: none, resolveTxt: none, resolve4: none, resolve6: none, resolveCaa: none };
  const plain = await publicLinesClient({ resolver: { ...base, resolve4: async () => [{ address: "192.0.2.10", ttl: 600 }], resolve6: broken } }).look(NAME);
  assert.deepEqual(plain, { records: [{ host: NAME, type: "A", value: "192.0.2.10" }], unknown: ["AAAA"], ttl: 600 });
  const alias = await publicLinesClient({ resolver: { ...base, resolveCname: async () => ["old.shop.example"], resolve4: async () => ["192.0.2.10"] } }).look(NAME);
  assert.deepEqual(alias.records, [{ host: NAME, type: "CNAME", value: "old.shop.example" }]);
  const slow = await publicLinesClient({ timeoutMs: 5, resolver: { ...base, resolveTxt: () => new Promise((r) => setTimeout(r, 50, [])) } }).look(NAME);
  assert.deepEqual(slow.unknown, ["TXT"]);
});

test("a proof line with something else in it is nearly right; one for another service isn't", async () => {
  const { markSlips } = await import("./lineReport.js");
  const lines = [{ action: "add", host: "moth.example", type: "TXT", value: "hosting-site=moth", status: "needed" }];
  const slip = (value) => markSlips(lines, { zone: "moth.example", seen: [{ host: "moth.example", type: "TXT", value }] })[0].slip;
  assert.equal(slip("hosting-site=mot"), "value");
  assert.equal(slip("v=spf1 -all"), undefined);
});
