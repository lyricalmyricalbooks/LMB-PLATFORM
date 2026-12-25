// Where a press bought their domain (plan 6.15), and the plain-words guide for adding the lines by hand when that
// domain seller has no Allow window for Colophon. Press-facing words here never say what kind of technical line it
// is by its technical name: an "Address" line, a "Text" line, a "Mail" line or an "Alias" line, with a Copy button
// for each value on the card. The one exception is `pick` on each line: the exact word to choose in the seller's
// own Type box (A, TXT, CNAME...), because that is the button the press has to find there.
//
// The lookup is public: RDAP (the registries' own "who sold this domain" answer) finds the zone and the seller, and
// the zone's `_domainconnect` line names the seller's Domain Connect settings. Tests pass a pretend lookup (fakes.js).
import { hostInZone, normalRecord, relativeHost } from "./domainConnect.js";

/**
 * Domain sellers with their own steps. `match` reads the seller's registered name. Never a rival shop platform.
 * `open` is the seller's own page for a domain's lines, as the seller itself names it (GoDaddy's `urlControlPanel`
 * answer, read 14 November 2026): the card's "Open GoDaddy" button.
 * The five biggest also carry, read in their own help pages on 25 December 2026: `path`, the words to press in order,
 * and `boxes`, what their form calls each box (`emptyRoot`: the name box stays empty instead of @). Both are the exact
 * words on the seller's screen, so like `pick` they may be technical.
 */
export const SELLERS = Object.freeze([
  { id: "godaddy", name: "GoDaddy", match: /godaddy/i, open: "https://dcc.godaddy.com/manage/dns", path: ["{zone}", "DNS", "Add New Record"], boxes: {},
    steps: ["Open GoDaddy and choose {zone}.", "Delete each line marked Take out. GoDaddy may show its value as Parked.", "For each line marked Add, press Add New Record, choose the type, then paste the name and value.", "Press Save. GoDaddy may ask for a code from your phone or email."] },
  { id: "namecheap", name: "Namecheap", match: /namecheap/i, open: "https://ap.www.namecheap.com/domains/list/", path: ["Domain List", "Manage", "Advanced DNS", "Add New Record"],
    boxes: { type: { A: "A Record", AAAA: "AAAA Record", TXT: "TXT Record", CNAME: "CNAME Record" }, name: "Host" },
    steps: ["Sign in at Namecheap and open Domain List.", "Press Manage next to {zone}, then open the Advanced tab.", "Delete any line Namecheap put there itself with the same name, like a URL Redirect or a parking page.", "For each line marked Add, press Add New Record, fill in the boxes, and press the green tick to save."] },
  { id: "cloudflare", name: "Cloudflare", match: /cloudflare/i, open: "https://dash.cloudflare.com/", path: ["{zone}", "DNS", "Records", "Add record"],
    boxes: { value: { A: "IPv4 address", AAAA: "IPv6 address", CNAME: "Target", TXT: "Content", MX: "Mail server" } },
    steps: ["Sign in at Cloudflare and choose {zone}.", "Open Records in the menu on the left.", "For each line marked Add, press Add record, choose the type and fill in the boxes.", "Turn the orange cloud off, so it shows grey, then press Save."] },
  { id: "porkbun", name: "Porkbun", match: /porkbun/i, open: "https://porkbun.com/account/domainsSpeedy", path: ["{zone}", "DNS"],
    boxes: { name: "Host", value: { A: "Answer", AAAA: "Answer", CNAME: "Answer", TXT: "Answer", MX: "Answer" }, emptyRoot: true },
    steps: ["Sign in at Porkbun and open Domain Management.", "Find {zone} and open its records, just under the name.", "Delete the lines Porkbun put there itself. Their answer ends in porkbun.com.", "For each line marked Add, choose the type, fill in the boxes, and press Add."] },
  { id: "hover", name: "Hover", match: /hover|tucows/i, open: "https://www.hover.com/control_panel/domains", steps: ["Sign in at Hover and choose {zone}.", "Open the tab that lists its records.", "For each line below, press Add a record, copy across its kind, name and value, and save."] },
  { id: "gandi", name: "Gandi", match: /gandi/i, open: "https://admin.gandi.net/domain", steps: ["Sign in at Gandi and open Domain, then choose {zone}.", "Open the Records tab.", "For each line below, press Add record, copy across its kind, name and value, and press Create."] },
  { id: "ionos", name: "IONOS", match: /ionos|1&1/i, open: "https://my.ionos.com/domains", path: ["Domains & SSL", "{zone}", "DNS", "Add record"],
    boxes: { name: "Host name", value: { A: "Points to", AAAA: "Points to", CNAME: "Points to", MX: "Points to" } },
    steps: ["Sign in at IONOS and open Domains & SSL.", "Next to {zone}, open the menu and the page that lists its records.", "For each line marked Add, press Add record, pick its type, fill in the boxes, and save."] },
  { id: "namecom", name: "Name.com", match: /name\.com/i, open: "https://www.name.com/account/domain", steps: ["Sign in at Name.com and open My Domains.", "Choose {zone}, then Manage records.", "For each line below, fill in its kind, name and value, and press Add Record."] },
  { id: "dynadot", name: "Dynadot", match: /dynadot/i, open: "https://www.dynadot.com/account/domain/name/list.html", steps: ["Sign in at Dynadot and open My Domains, then Manage Domains.", "Choose {zone} and open the records settings.", "For each line below, fill in its kind, name and value, and press Save."] },
  { id: "whc", name: "WHC.ca", match: /web hosting canada|whc\.ca/i, open: "https://my.whc.ca/clientarea.php?action=domains", steps: ["Sign in at WHC.ca and open Domains.", "Next to {zone}, open the Zone Editor or Manage menu.", "For each line below, add a new line and copy across its kind, name and value, then save."] },
  { id: "rebel", name: "Rebel.ca", match: /rebel\.com|rebel\.ca/i, open: "https://www.rebel.com/myaccount/domains", steps: ["Sign in at Rebel.ca and open Domain Manager.", "Choose {zone} and open the Manager tab for its records.", "For each line below, add a new line and copy across its kind, name and value, then save."] },
  { id: "canspace", name: "CanSpace", match: /canspace/i, open: "https://www.canspace.ca/clients/clientarea.php?action=domains", steps: ["Sign in at CanSpace and open My Domains.", "Choose {zone} and open the records editor.", "For each line below, add a new line and copy across its kind, name and value, then save."] },
  { id: "ovh", name: "OVHcloud", match: /ovh/i, open: "https://www.ovh.com/manager/", steps: ["Sign in at OVHcloud and open Web Cloud, then Domains.", "Choose {zone} and open the Zone tab.", "For each line below, press Add an entry, copy across its kind, name and value, and save."] },
  { id: "123reg", name: "123-reg", match: /123-?reg/i, open: "https://www.123-reg.co.uk/secure/domains", steps: ["Sign in at 123-reg and open Control Panel.", "Choose {zone} and open Manage Zone.", "For each line below, add a new entry, copy across its kind, name and value, and save."] },
  { id: "dreamhost", name: "DreamHost", match: /dreamhost/i, open: "https://panel.dreamhost.com/", steps: ["Sign in at DreamHost and open Manage Websites.", "Next to {zone}, open the records settings.", "For each line below, add a custom record, copy across its kind, name and value, and save."] },
  { id: "namesilo", name: "NameSilo", match: /namesilo/i, open: "https://www.namesilo.com/account_domains.php", steps: ["Sign in at NameSilo and open Domain Manager.", "Choose {zone} and open the records icon.", "For each line below, add a new line, copy across its kind, name and value, and submit."] },
  { id: "route53", name: "Amazon Route 53", match: /amazon registrar|route ?53/i, open: "https://console.aws.amazon.com/route53/v2/hostedzones", steps: ["Sign in to Route 53 and open Hosted zones.", "Choose {zone}.", "For each line below, choose Create record, fill in its kind, name and value, and save."] },
]);

// Rival shop platforms also sell domains; their names never reach a press (CLAUDE.md), so they read as "your domain seller".
const RIVALS = /shopify|squarespace|wix|big ?cartel|etsy|woocommerce/i;
const GENERIC_STEPS = [
  "Sign in where you bought {zone} (your domain seller).",
  "Find the settings page that lists the lines for {zone}. It may be called Records, Zone or Advanced settings.",
  "For each line below, add a new line and copy across its kind, name and value, then save.",
];

/** The press-facing name of a seller from its registered name, or null ("your domain seller"). */
export function sellerName(registered) {
  const text = String(registered ?? "").trim();
  if (!text || RIVALS.test(text)) return null;
  const known = SELLERS.find((s) => s.match.test(text));
  if (known) return known.name;
  return text.replace(/,?\s+(inc|llc|ltd|limited|corp|corporation|gmbh|sas|s\.a\.|se|ag|bv|b\.v\.|pty)\.?$/i, "").trim() || null;
}

// Whose servers answer for a domain, by the names of its nameservers. This, not who sold it, is where its lines are
// changed: a domain bought at GoDaddy and moved to Cloudflare is changed at Cloudflare, and a line added at GoDaddy
// does nothing.
const RUN_BY = Object.freeze([
  ["GoDaddy", /(^|\.)domaincontrol\.com$/], ["Cloudflare", /(^|\.)ns\.cloudflare\.com$/],
  ["Namecheap", /(^|\.)(registrar-servers\.com|namecheaphosting\.com)$/], ["Porkbun", /(^|\.)porkbun\.com$/],
  ["Hover", /(^|\.)hover\.com$/], ["Gandi", /(^|\.)(gandi\.net|gandi-ns\.fr)$/], ["IONOS", /(^|\.)ui-dns\.(com|org|biz|de)$/],
  ["Name.com", /(^|\.)name\.com$/], ["Dynadot", /(^|\.)(dynadot\.com|dyna-ns\.net)$/], ["WHC.ca", /(^|\.)whc\.ca$/],
  ["Rebel.ca", /(^|\.)rebel\.(com|ca)$/], ["CanSpace", /(^|\.)canspace\.ca$/], ["OVHcloud", /(^|\.)(ovh\.(net|ca)|anycast\.me)$/],
  ["123-reg", /(^|\.)123-reg\.co\.uk$/], ["DreamHost", /(^|\.)dreamhost\.com$/], ["NameSilo", /(^|\.)(dnsowl|namesilo)\.com$/],
  ["Amazon Route 53", /(^|\.)awsdns-\d+\.(com|net|org|co\.uk)$/],
]);

/**
 * Where a domain's lines are changed, from the public lookup's answer: `seller` is the company to open (null: not one
 * we know by name), and `soldBy` the company it was bought from when that is a different one, so the press can be told
 * "bought at GoDaddy, run by Cloudflare". Without nameservers (the lookup failed) the company that sold it is the
 * best guess.
 */
export function whereToChange(found) {
  const sold = sellerName(found?.registrar?.name);
  const servers = (found?.nameservers ?? []).map((n) => String(n).toLowerCase().replace(/\.$/, "")).filter(Boolean);
  const offered = sellerName(found?.domainConnect?.providerName);
  if (!servers.length) return { seller: sold ?? offered, soldBy: null };
  const seller = RUN_BY.find(([, match]) => servers.some((n) => match.test(n)))?.[0] ?? offered;
  return { seller, soldBy: sold && sold !== seller ? sold : null };
}

// The companies whose one-press settings we read. The address comes from a public line anyone can write, so it is
// only followed to a company on this list; a new one is added here once it takes Colophon's template.
const ONE_PRESS_HOSTS = /(^|\.)(godaddy\.com|secureserver\.net|cloudflare\.com|ionos\.(com|de|co\.uk|fr|es|it|ca|mx)|1and1\.(com|org|de)|namesilo\.com|squarespace\.com|vercel\.com|plesk\.com)$/i;
const onePressUrl = (value, hosts) => {
  try {
    const url = new URL(String(value));
    return url.protocol === "https:" && !url.port && !url.username && hosts.test(url.hostname) ? url.href.replace(/\/+$/, "") : null;
  } catch { return null; }
};

const KINDS = { A: "Address", AAAA: "Address", TXT: "Text", MX: "Mail", CNAME: "Alias" };

/**
 * The guide: steps for this seller, then one line per thing to add (and old lines to take out), with names as the
 * seller's form asks for them (relative to `zone`). `message` is the same in an email for the press's web person.
 */
export function guideFor({ seller = null, zone, domain, records = [] }) {
  const known = SELLERS.find((s) => s.name === seller);
  const steps = (known?.steps ?? GENERIC_STEPS).map((s) => s.replaceAll("{zone}", zone));
  const boxes = known?.boxes;
  steps.push(boxes?.emptyRoot ? "Where a name says Leave empty, don't type anything." : "If a name is @ and the box won't take it, leave it empty.");
  const lines = [];
  for (const raw of records) {
    const r = normalRecord(raw, domain);
    const kind = KINDS[r.type];
    if (!kind || !r.value) continue;
    const line = { action: r.action, kind, pick: r.type, name: relativeHost(r.host, zone), value: r.value };
    if (r.priority !== undefined) line.priority = r.priority;
    if (raw.status) line.status = raw.status;
    if (raw.slip) line.slip = raw.slip;
    if (boxes) line.boxes = { type: boxes.type?.[r.type] ?? r.type, name: boxes.name ?? "Name", value: boxes.value?.[r.type] ?? "Value", ...(boxes.emptyRoot && line.name === "@" ? { empty: true } : {}) };
    if (!lines.some((l) => l.action === line.action && l.kind === line.kind && l.name === line.name && l.value === line.value)) lines.push(line);
  }
  const where = seller ?? "your domain seller";
  const describe = (l) => [
    l.action === "add" ? "Add a line" : "Remove the line, if it's there",
    `Kind: ${l.kind} (type ${l.pick})`, `Name: ${l.name}`, `Value: ${l.value}`, ...(l.priority !== undefined ? [`Priority: ${l.priority}`] : []),
  ].join("\n");
  const message = {
    subject: `Please connect ${domain} to our shop`,
    body: [
      `Hello,\n\nCould you add these lines for ${zone} at ${where}? They open our shop at ${domain}.`,
      ...lines.filter((l) => l.status !== "in").map(describe),
      "Thank you!",
    ].join("\n\n"),
  };
  return { seller, zone, host: hostInZone(domain, zone), steps, lines, message, ...(known?.path ? { path: known.path.map((s) => s.replaceAll("{zone}", zone)) } : {}), ...(known?.open ? { openUrl: known.open } : {}) };
}

// Endings that are two parts long, so yourpress.co.uk is the domain and not co.uk. Only a fallback: the public lookup
// names the domain as bought whenever it answers.
const TWO_PART_ENDINGS = new Set(["co.uk", "org.uk", "me.uk", "ltd.uk", "com.au", "net.au", "org.au", "co.nz", "org.nz", "co.za", "com.mx", "com.br", "co.jp", "co.in", "com.sg", "co.il", "qc.ca", "on.ca", "bc.ca", "ab.ca", "mb.ca", "sk.ca", "ns.ca", "nb.ca", "nl.ca", "pe.ca"]);

/** The zone when nothing better is known: the last two parts of the address (three for endings like co.uk). */
export const zoneGuess = (domain) => {
  const parts = String(domain).toLowerCase().split(".");
  return parts.slice(TWO_PART_ENDINGS.has(parts.slice(-2).join(".")) && parts.length > 2 ? -3 : -2).join(".");
};

/**
 * The public lookup: `lookup(domain) -> { zone, registrar: { name } | null, nameservers, domainConnect }`, where `domainConnect`
 * is the seller's settings plus `hasTemplate` (Colophon's template is registered there) or null. Any failure reads as
 * "not known", so the press gets the generic guide rather than an error. `expiry(domain)` reads when the domain is paid up
 * until from the same public answer (the daily watch in domains.js checkAll).
 */
export function sellerLookupClient({ fetch, resolveTxt, resolveNs = null, config = null, rdapBase = "https://rdap.org", timeoutMs = 8000, onePressHosts = ONE_PRESS_HOSTS }) {
  const get = async (url, options = {}) => {
    try {
      const response = await fetch(url, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(timeoutMs), ...options });
      return response.ok ? await response.json().catch(() => null) : null;
    } catch { return null; }
  };
  const registrarOf = (rdap) => {
    for (const entity of rdap?.entities ?? []) {
      if (!entity?.roles?.includes("registrar")) continue;
      const fn = (entity.vcardArray?.[1] ?? []).find((field) => field?.[0] === "fn");
      if (typeof fn?.[3] === "string") return { name: fn[3] };
    }
    return null;
  };
  // The registry's answer for the domain as bought: the longest name RDAP knows, from the address up.
  const rdapOf = async (domain) => {
    const labels = String(domain).toLowerCase().split(".");
    for (let i = 0; i < labels.length - 1; i += 1) {
      const candidate = labels.slice(i).join(".");
      const rdap = await get(`${rdapBase}/domain/${encodeURIComponent(candidate)}`);
      if (rdap) return { zone: candidate, rdap };
    }
    return { zone: null, rdap: null };
  };
  return {
    /** When the domain is paid up until (RDAP's "expiration" event), as an ISO date, or null when not known. */
    async expiry(domain) {
      const { rdap } = await rdapOf(domain);
      const event = (rdap?.events ?? []).find((e) => e?.eventAction === "expiration");
      const at = Date.parse(event?.eventDate ?? "");
      return Number.isFinite(at) ? new Date(at).toISOString() : null;
    },
    async lookup(domain) {
      const found = await rdapOf(domain);
      const registrar = registrarOf(found.rdap);
      const zone = found.zone ?? zoneGuess(domain);
      let nameservers = [];
      try { nameservers = (await resolveNs?.(zone)) ?? []; } catch { nameservers = []; }
      let domainConnect = null;
      try {
        const host = String((await resolveTxt(`_domainconnect.${zone}`))?.[0]?.join("") ?? "").trim();
        const base = /^[a-z0-9.-]+(\/[\w./-]*)?$/i.test(host) ? onePressUrl(`https://${host}`, onePressHosts) : null;
        if (base) {
          const settings = await get(`${base}/v2/${encodeURIComponent(zone)}/settings`, { redirect: "error" });
          // The window the press is sent to must be that company's too.
          if (onePressUrl(settings?.urlSyncUX, onePressHosts)) {
            let hasTemplate = false;
            const api = onePressUrl(settings.urlAPI, onePressHosts);
            if (config && api) {
              hasTemplate = Boolean(await get(`${api}/v2/domainTemplates/providers/${encodeURIComponent(config.providerId)}/services/${encodeURIComponent(config.serviceId)}`, { redirect: "error" }));
            }
            domainConnect = { providerName: settings.providerDisplayName ?? settings.providerName ?? null, urlSyncUX: settings.urlSyncUX, width: settings.width ?? null, height: settings.height ?? null, hasTemplate };
          }
        }
      } catch { domainConnect = null; }
      return { zone, registrar, nameservers, domainConnect };
    },
  };
}

/**
 * Public lines seen from outside (`has(record) -> boolean`), so lines a press typed by hand count as in. Node's
 * resolver; tests pass a pretend one.
 */
export function publicLinesClient({ resolver, timeoutMs = 4000 }) {
  const read = { TXT: async (h) => (await resolver.resolveTxt(h)).map((parts) => parts.join("")), MX: async (h) => (await resolver.resolveMx(h)).map((m) => m.exchange), A: (h) => resolver.resolve4(h), CNAME: (h) => resolver.resolveCname(h) };
  // "There is no such line" is an answer; anything else (a slow or broken server) is not, and never reads as "missing".
  const ask = async (type, reading) => {
    let timer;
    const late = new Promise((_, no) => { timer = setTimeout(() => no(Object.assign(new Error("slow"), { code: "ETIMEOUT" })), timeoutMs); });
    try { return { type, found: await Promise.race([reading, late]) }; } catch (err) {
      return { type, found: ["ENODATA", "ENOTFOUND"].includes(err?.code) ? [] : null };
    } finally { clearTimeout(timer); }
  };
  return {
    /**
     * Everything that shows from outside for one address: `{ records, unknown, ttl }`. `unknown` lists the types that
     * couldn't be read; `ttl` is how long (seconds) others may keep the address lines they already have.
     */
    async look(host, { zone = host } = {}) {
      const alias = await ask("CNAME", resolver.resolveCname(host));
      const answers = [alias, await ask("TXT", resolver.resolveTxt(host))];
      // An alias answers with the addresses of the place it points to, so those aren't lines of this domain.
      if (!alias.found?.length) answers.push(...await Promise.all([ask("A", resolver.resolve4(host, { ttl: true })), ask("AAAA", resolver.resolve6(host))]));
      const locks = resolver.resolveCaa ? await Promise.all([...new Set([host, zone])].map((h) => ask("CAA", resolver.resolveCaa(h)))) : [];
      const records = [];
      let ttl = null;
      for (const { type, found } of [...answers, ...locks]) for (const one of found ?? []) {
        if (type === "CAA") { if (one?.issue !== undefined) records.push({ host, type, value: String(one.issue) }); continue; }
        if (type === "A" && Number.isFinite(one?.ttl)) ttl = Math.max(ttl ?? 0, one.ttl);
        records.push({ host, type, value: type === "TXT" ? [].concat(one).join("") : String(one?.address ?? one).replace(/\.$/, "") });
      }
      return { records, unknown: answers.filter((a) => a.found === null).map((a) => a.type), ttl };
    },
    async has(record) {
      const reader = read[record.type];
      if (!reader) return false;
      try {
        const values = (await reader(record.host)).map((v) => String(v).toLowerCase().replace(/\.$/, ""));
        return values.includes(String(record.value).toLowerCase().replace(/\.$/, ""));
      } catch { return false; }
    },
  };
}
