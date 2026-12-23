// In-memory stand-ins for the domain service's tests: a pretend Firebase Hosting and a pretend deploy. Nothing here
// reaches Google.

/** Firebase Hosting's custom domains, one `state` per domain that the test moves along. */
export function fakeHosting() {
  const domains = new Map();
  const calls = [];
  const key = (projectId, domain) => `${projectId}/${domain}`;
  // As Google answers: lines to add under `desired`, lines it found that must go under `discovered` (with a trailing
  // dot on names, and found lines repeated in both lists).
  const DNS = (domain) => ({
    discovered: [{ domainName: `${domain}.`, records: [
      { domainName: `${domain}.`, type: "A", rdata: "192.0.2.10", requiredAction: "REMOVE" },
    ] }],
    desired: [{ domainName: domain, records: [
      { domainName: domain, type: "A", rdata: "199.36.158.100", requiredAction: "ADD" },
      { domainName: domain, type: "TXT", rdata: "hosting-site=moth-press", requiredAction: "NONE" },
    ] }],
  });
  const MOVING = (domain) => {
    const lines = DNS(domain);
    lines.desired[0].records[1].requiredAction = "ADD";
    return lines;
  };
  return {
    calls,
    /** Moves a domain to "dns" (waiting), "securing", "live" or "conflict". */
    set(projectId, domain, state) {
      const found = domains.get(key(projectId, domain));
      if (!found) throw new Error(`no ${domain}`);
      found.state = state;
    },
    async getDomain(projectId, domain) {
      calls.push(["getDomain", projectId, domain]);
      const found = domains.get(key(projectId, domain));
      if (!found) return null;
      const name = `projects/${projectId}/sites/${projectId}/customDomains/${domain}`;
      if (found.state === "live") return { name, hostState: "HOST_ACTIVE", ownershipState: "OWNERSHIP_ACTIVE", cert: { state: "CERT_ACTIVE" }, requiredDnsUpdates: { desired: [] } };
      if (found.state === "securing") return { name, hostState: "HOST_ACTIVE", ownershipState: "OWNERSHIP_ACTIVE", cert: { state: "CERT_PROPAGATING" } };
      if (found.state === "conflict") return { name, hostState: "HOST_CONFLICT", ownershipState: "OWNERSHIP_CONFLICT" };
      // The same, with the padlock's proof line made ("moving"), and then with the padlock ready before the switch.
      if (found.state === "moving") return { name, hostState: "HOST_MISMATCH", ownershipState: "OWNERSHIP_MISSING", requiredDnsUpdates: MOVING(domain),
        cert: { state: "CERT_VALIDATING", verification: { dns: { desired: [{ domainName: `_acme-challenge.${domain}`, records: [{ domainName: `_acme-challenge.${domain}`, type: "TXT", rdata: "proof-1", requiredAction: "ADD" }] }] } } } };
      if (found.state === "ready-to-switch") return { name, hostState: "HOST_MISMATCH", ownershipState: "OWNERSHIP_ACTIVE", cert: { state: "CERT_ACTIVE" }, requiredDnsUpdates: DNS(domain) };
      // Still showing the website it had before: Google names the old lines to take out.
      if (found.state === "old-site") return { name, hostState: "HOST_MISMATCH", ownershipState: "OWNERSHIP_MISSING", cert: { state: "CERT_PREPARING" }, requiredDnsUpdates: DNS(domain) };
      return { name, hostState: "HOST_UNHOSTED", ownershipState: "OWNERSHIP_MISSING", cert: { state: "CERT_PREPARING" }, requiredDnsUpdates: DNS(domain) };
    },
    async addDomain(projectId, domain, options) {
      calls.push(options ? ["addDomain", projectId, domain, options] : ["addDomain", projectId, domain]);
      if (!domains.has(key(projectId, domain))) domains.set(key(projectId, domain), { state: "dns", ...(options?.redirectTo ? { redirectTo: options.redirectTo } : {}) });
    },
    async removeDomain(projectId, domain) {
      calls.push(["removeDomain", projectId, domain]);
      domains.delete(key(projectId, domain));
    },
    async redirectDomain(projectId, domain, redirectTo) {
      calls.push(["redirectDomain", projectId, domain, redirectTo]);
      const found = domains.get(key(projectId, domain));
      if (found) found.redirectTo = redirectTo;
    },
  };
}

/** The shop's server code and pages: which version each runs, and what was deployed again. */
export function fakeDeploy(live = { version: "1.4.0", region: "northamerica-northeast1" }, pages = { version: "1.4.0", url: "https://moth-press.web.app" }) {
  const shipped = [];
  const pagesShipped = [];
  return {
    shipped,
    pagesShipped,
    deployed: async (_shopId, part) => (part === "functions" ? live : part === "pages:shop" ? pages : null),
    async functions(shopId, options) { shipped.push({ shopId, ...options }); },
    async pages(shopId, options) { pagesShipped.push({ shopId, ...options }); },
  };
}

/** The shop's saved server settings files. */
export function fakeEnvFiles(files = {}) {
  const map = new Map(Object.entries(files));
  return { map, read: async (shopId) => map.get(shopId) ?? null, async write(shopId, text) { map.set(shopId, text); } };
}

/** The /shop-profile.js files the shops' pages ship with. */
export function fakeProfileFiles(files = {}) {
  const map = new Map(Object.entries(files));
  return { map, read: async (shopId) => map.get(shopId) ?? null, async write(shopId, text) { map.set(shopId, text); } };
}

/**
 * The public "who sold this domain" lookup (sellers.js), from a table: `{ "mothpress.example": { registrar,
 * domainConnect } }`. A name not in the table reads as unknown. `calls` keeps every lookup.
 */
export function fakeSellers(table = {}) {
  const calls = [];
  return {
    calls,
    async lookup(domain) {
      calls.push(domain);
      const zone = Object.keys(table).find((z) => domain === z || domain.endsWith(`.${z}`));
      if (!zone) return { zone: domain.split(".").slice(-2).join("."), registrar: null, nameservers: [], domainConnect: null };
      return { zone, registrar: table[zone].registrar ?? null, nameservers: table[zone].nameservers ?? [], domainConnect: table[zone].domainConnect ?? null };
    },
    /** `table[zone].expiresAt`, which a test moves (a renewal), or null. */
    async expiry(domain) {
      calls.push(`expiry ${domain}`);
      const zone = Object.keys(table).find((z) => domain === z || domain.endsWith(`.${z}`));
      return zone ? table[zone].expiresAt ?? null : null;
    },
  };
}

/** A pretend Domain Connect seller's settings, with Colophon's template registered unless `hasTemplate` is false. */
export function fakeDomainConnectSeller({ name = "GoDaddy", hasTemplate = true } = {}) {
  return { providerName: name, urlSyncUX: "https://dcc.seller.example/manage", width: 750, height: 750, hasTemplate };
}

/** Lines seen from outside: `show(record)` makes one visible, `hide` takes it away (sellers.js publicLinesClient's shape). */
export function fakePublicLines() {
  const seen = new Map();
  const key = (r) => [r.type, String(r.host).toLowerCase(), String(r.value).toLowerCase()].join(" ");
  return {
    show(record) { seen.set(key(record), record); }, hide(record) { seen.delete(key(record)); },
    has: async (record) => seen.has(key(record)),
    look: async (host) => ({ records: [...seen.values()].filter((r) => r.host === host).map(({ host: h, type, value }) => ({ host: h, type, value })), unknown: [], ttl: 3600 }),
  };
}

/** The platform emails sent, once per idempotency key (services/email sendPlatform's shape). */
export function fakePlatformEmail() {
  const sent = new Map();
  return {
    sent,
    list: () => [...sent.values()],
    sendPlatform: async (message) => void (sent.has(message.idempotencyKey) || sent.set(message.idempotencyKey, structuredClone(message))),
  };
}
