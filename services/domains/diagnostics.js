const TLD_TYPOS = Object.freeze({
  con: "com",
  cmo: "com",
  ocm: "com",
  ogr: "org",
  rog: "org",
  nte: "net",
  ent: "net",
  ac: "ca",
});

/**
 * Cleans pasted web addresses and catches common keyboard typos (commas, .con, .ogr, .nte).
 */
export function sanitizeDomainInput(raw) {
  let cleaned = String(raw ?? "").trim().toLowerCase();
  cleaned = cleaned.replace(/^https?:\/\//i, "").replace(/[/?#].*$/, "").replace(/\.+$/, "").replace(/\s+/g, "");
  if (!cleaned) {
    return { cleaned: "", suggestion: null, problem: "Type the address, like shop.yourpress.com." };
  }

  let suggestion = null;
  if (cleaned.includes(",")) {
    suggestion = cleaned.replace(/,/g, ".");
  } else {
    const parts = cleaned.split(".");
    const last = parts.at(-1) || "";
    if (parts.length >= 2 && Object.hasOwn(TLD_TYPOS, last) && last !== "ac") {
      suggestion = [...parts.slice(0, -1), TLD_TYPOS[last]].join(".");
    }
  }

  return { cleaned, suggestion, problem: null };
}

function ipToInt(ip) {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(String(ip || "").trim());
  if (!m) return null;
  const parts = m.slice(1).map(Number);
  if (parts.some((n) => n < 0 || n > 255)) return null;
  return (((parts[0] << 24) >>> 0) + (parts[1] << 16) + (parts[2] << 8) + parts[3]) >>> 0;
}

const PROXY_RANGES = [
  ["104.16.0.0", 12],
  ["172.64.0.0", 13],
  ["188.114.96.0", 20],
  ["162.158.0.0", 15],
];

/**
 * True when an IPv4 address belongs to common CDN proxy ranges (e.g. Cloudflare orange cloud).
 */
export function isProxyIp(ip) {
  const n = ipToInt(ip);
  if (n === null) return false;
  return PROXY_RANGES.some(([base, prefix]) => {
    const baseInt = ipToInt(base);
    const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
    return (n & mask) === (baseInt & mask);
  });
}

const normHost = (h) => String(h || "").trim().toLowerCase().replace(/\.$/, "");
const normVal = (v) => String(v || "").trim().toLowerCase().replace(/^"|"$/g, "").replace(/\.$/, "");
const normType = (t) => String(t || "").trim().toUpperCase();

/**
 * Checks each desired line against live observed lines and marks matched, missing, or conflict.
 */
export function verifyRecordProgress(desiredRecords = [], observedRecords = []) {
  const items = desiredRecords.map((rec) => {
    const action = rec.action === "remove" ? "remove" : "add";
    const host = normHost(rec.host);
    const type = normType(rec.type);
    const value = normVal(rec.value);

    const present = observedRecords.some(
      (obs) =>
        normHost(obs.host) === host &&
        normType(obs.type) === type &&
        normVal(obs.value) === value,
    );

    const status = action === "add"
      ? (present ? "matched" : "missing")
      : (present ? "conflict" : "matched");

    return { ...rec, action, status };
  });

  const matchedCount = items.filter((i) => i.status === "matched").length;
  return {
    items,
    matchedCount,
    totalCount: items.length,
    allMatched: items.length > 0 && matchedCount === items.length,
  };
}

/**
 * Plans the www <-> bare-domain companion address so visitors always land on the shop.
 */
export function planWwwPartner(domain, connectedDomains = []) {
  const clean = normHost(domain);
  const parts = clean.split(".");
  let partner = null;
  if (clean.startsWith("www.") && parts.length >= 3) {
    partner = clean.slice(4);
  } else if (parts.length === 2 || (parts.length === 3 && /^(co|com|org|net|qc|on|bc|ab)\./i.test(parts.slice(-2).join(".")))) {
    partner = `www.${clean}`;
  }

  const normalizedSet = new Set(connectedDomains.map((d) => normHost(typeof d === "string" ? d : d?.name)));
  const partnerConnected = partner ? normalizedSet.has(partner) : false;

  return {
    domain: clean,
    partner,
    partnerConnected,
    recommendation: !partner
      ? null
      : partnerConnected
        ? `Both ${clean} and ${partner} are connected.`
        : `Also connect ${partner} so visitors reach your shop either way.`,
  };
}

/**
 * Translates an old record refresh window (TTL seconds) into an honest plain-English estimate.
 */
export function estimatePropagation(observedTtlSeconds) {
  const ttl = Number(observedTtlSeconds);
  if (!Number.isFinite(ttl) || ttl <= 600) {
    return { bucket: "fast", label: "Usually 5–15 minutes" };
  }
  if (ttl <= 3600) {
    return { bucket: "standard", label: "Usually 15–60 minutes" };
  }
  if (ttl <= 14400) {
    return { bucket: "slow", label: "May take 1–4 hours while your old setting refreshes" };
  }
  return { bucket: "day", label: "May take up to a day because your old address refreshes slowly" };
}

/**
 * Runs pre-flight diagnostics for domain setup: proxy traps, stale lines, CAA lockouts,
 * email safety reassurance, per-line progress, www partner, and propagation time.
 */
export function diagnoseDomainSetup({
  domain,
  zone = "",
  desiredRecords = [],
  observedRecords = [],
  seller = null,
  observedTtlSeconds = null,
  connectedDomains = [],
} = {}) {
  const targetHost = normHost(domain);
  const zoneHost = normHost(zone || domain);

  const proxyTrap = observedRecords.some(
    (obs) => normHost(obs.host) === targetHost && normType(obs.type) === "A" && isProxyIp(obs.value),
  );

  const desiredAdds = desiredRecords.filter((r) => r.action !== "remove");
  const staleRecords = observedRecords.filter((obs) => {
    const t = normType(obs.type);
    if (normHost(obs.host) !== targetHost) return false;
    if (!["A", "AAAA", "CNAME"].includes(t)) return false;
    return !desiredAdds.some(
      (d) => normHost(d.host) === targetHost && normType(d.type) === t && normVal(d.value) === normVal(obs.value),
    );
  });

  const caaRecords = observedRecords.filter(
    (obs) => normType(obs.type) === "CAA" && (normHost(obs.host) === targetHost || normHost(obs.host) === zoneHost),
  );
  const caaBlocked =
    caaRecords.length > 0 &&
    !caaRecords.some((r) => /pki\.goog|letsencrypt\.org/i.test(String(r.value || "")));

  const hasBusinessEmail = observedRecords.some(
    (obs) =>
      normType(obs.type) === "MX" ||
      (normType(obs.type) === "TXT" && /v=spf1/i.test(String(obs.value || ""))),
  );

  const blockers = [];
  if (proxyTrap) {
    blockers.push(
      seller === "Cloudflare"
        ? "Turn off the orange cloud next to this address at Cloudflare so it shows grey."
        : "This address is behind a proxy shield. Turn off proxying at your domain seller so it points straight to your shop.",
    );
  }
  if (staleRecords.length > 0) {
    blockers.push("Remove the old website address lines listed below so your padlock certificate can finish.");
  }
  if (caaBlocked) {
    blockers.push("Your domain has a certificate lock that blocks Google from securing this address.");
  }

  return {
    domain: targetHost,
    proxyTrap,
    staleRecords,
    caaBlocked,
    emailSafety: {
      hasBusinessEmail,
      note: hasBusinessEmail
        ? "Your business email lines are in place. Leave all Mail lines untouched so your inbox keeps working."
        : "Your email at this domain stays untouched when you only edit the lines shown below.",
    },
    progress: verifyRecordProgress(desiredRecords, observedRecords),
    wwwPartner: planWwwPartner(targetHost, connectedDomains),
    propagation: estimatePropagation(observedTtlSeconds),
    blockers,
  };
}
