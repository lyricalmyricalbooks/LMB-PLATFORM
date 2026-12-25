// What a press's domain shows from outside, set against the lines Google asks for (24 December 2026, "Get your web
// address" plan, step one): each line in, still needed or in the way, so the press never reads a bare "Waiting for you".
//
// Google stops naming a line once it has seen it, so the lines asked for are kept on the address (`keep`, the registry
// row's `lines`) and shown as in for as long as they show from outside. Old lines that Google didn't name (it can take
// hours to look again) are found here too.
import { estimatePropagation, isProxyIp } from "./diagnostics.js";

const clean = (value) => String(value ?? "").trim().toLowerCase().replace(/^"|"$/g, "").replace(/\.$/, "");
const same = (a, b) => clean(a.host) === clean(b.host) && a.type === b.type && clean(a.value) === clean(b.value);
/** The certificate is Google's own or Let's Encrypt's; a lock that names neither stops it. */
const ISSUERS = /pki\.goog|letsencrypt\.org/i;
const ADDRESS_TYPES = ["A", "AAAA", "CNAME"];
const KEEP_MOST = 12;

/**
 * `asked`: Google's lines ({ action, host, type, value }); `before`: the ones kept so far; `seen`: publicLines.look().
 * Answers `{ lines, keep, trouble, wait }`. A line's `status` is "in", "needed" or "in_the_way", or left out when it
 * couldn't be read. `trouble`: "proxy" (the orange cloud stands in front of the shop) and "locked" (another company's
 * certificates only). `wait`: how long an old line can linger once it is gone, only while one is in the way.
 */
export function lineReport({ name, asked = [], before = [], seen, seller = null }) {
  const shows = (line) => seen.records.some((r) => same(r, line));
  const known = (type) => !seen.unknown.includes(type);
  const adds = asked.filter((l) => l.action === "add").map(({ host, type, value }) => ({ host, type, value }));
  const olds = asked.filter((l) => l.action === "remove").map(({ host, type, value }) => ({ host, type, value }));
  const kept = before.filter((l) => !adds.some((a) => same(a, l)) && !olds.some((o) => same(o, l)) && (shows(l) || !known(l.type)));
  const wanted = [...adds, ...kept];

  const proxied = seen.records.some((r) => r.type === "A" && isProxyIp(r.value));
  const wantedAddress = wanted.some((l) => ADDRESS_TYPES.includes(l.type));
  // Behind the orange cloud the addresses seen are Cloudflare's, not lines anyone can find in the list to take out.
  if (wantedAddress && !proxied) {
    for (const r of seen.records) if (ADDRESS_TYPES.includes(r.type) && !wanted.some((l) => same(l, r)) && !olds.some((l) => same(l, r))) olds.push(r);
  }

  const lines = [
    // An old line that no longer shows is done with, so it isn't listed.
    ...olds.filter((l) => !known(l.type) || shows(l) || (proxied && ADDRESS_TYPES.includes(l.type))).map((l) => ({ action: "remove", ...l, ...(shows(l) ? { status: "in_the_way" } : {}) })),
    ...wanted.map((l) => ({ action: "add", ...l, ...(shows(l) ? { status: "in" } : known(l.type) ? { status: "needed" } : {}) })),
  ];
  const locks = seen.records.filter((r) => r.type === "CAA");
  const trouble = [];
  if (proxied) trouble.push({ kind: "proxy", name, seller });
  if (locks.length && !locks.some((r) => ISSUERS.test(r.value))) trouble.push({ kind: "locked", name, seller });
  const lingering = lines.some((l) => l.status === "in_the_way");
  return { lines, keep: wanted.slice(0, KEEP_MOST), trouble, wait: lingering && seen.ttl ? estimatePropagation(seen.ttl).bucket : null };
}

/** The hosts a needed line lands on when its name was typed in full: most sellers add the domain to it once more. */
export const doubledHosts = (lines, zone) => [...new Set(lines.filter((l) => l.action === "add" && l.status === "needed").map((l) => `${clean(l.host)}.${zone}`))];

/**
 * A line that isn't in, but nearly is (25 December 2026): `slip` "name" when it shows with the domain twice in its name,
 * "value" when a proof line for the shop is there with something else in it. `doubled`: the lines on doubledHosts.
 */
export function markSlips(lines, { zone, doubled = [], seen = [] }) {
  return lines.map((l) => {
    if (l.action !== "add" || l.status !== "needed") return l;
    if (doubled.some((r) => same(r, { ...l, host: `${clean(l.host)}.${zone}` }))) return { ...l, slip: "name" };
    const label = /^hosting-site=/i.exec(l.value)?.[0];
    if (label && seen.some((r) => clean(r.host) === clean(l.host) && r.type === l.type && clean(r.value).startsWith(label))) return { ...l, slip: "value" };
    return l;
  });
}
