// Domain Connect (plan 6.15): the domain seller's own sign-in-and-Allow window adds the lines a press's domain needs,
// so the press never sees one. Colophon registers one template with each seller (a one-time step, Go-live plan); each
// Allow link names the template's groups it needs and fills in the template's variables, and is signed with
// Colophon's private key (config.js) so the seller knows the link came from Colophon.
//
// Spec: Domain Connect v2 (domainconnect.org), the synchronous flow:
//   {urlSyncUX}/v2/domainTemplates/providers/{providerId}/services/{serviceId}/apply
//     ?domain=<zone>&host=<part before it>&<variables>&groupId=<a,b>&redirect_uri=<..>&state=<..>&key=<..>&sig=<..>
// `sig` is the RSA-SHA256 signature of everything before `&key=`, in Base64; `key` names the line under the provider id
// where the public key is published. The template's A line replaces the address lines already there (the spec's
// conflict rule), so lines Firebase Hosting wants removed need no group of their own.
import { createPublicKey, createSign, createVerify } from "node:crypto";

/** Where Firebase Hosting serves every address of its customers. Fixed in the template, so a link can't send a domain anywhere else. */
export const HOSTING_IP = "199.36.158.100";

/**
 * Colophon's template: one line per group, so a link asks only for the lines an address still needs. `host` is relative
 * to the address the link is for, and the www lines go in the same press. A variable never fills a whole line: the fixed
 * words around it are what lets a domain seller accept the template unread (Domain-Connect/Templates, rule 6).
 * Version 1 was never registered anywhere, so its email lines are simply gone (Gmail sends from Colophon's mailbox).
 */
export const TEMPLATE_LINES = Object.freeze([
  { group: "shop", purpose: "hosting", type: "A", host: "@", data: HOSTING_IP },
  { group: "shop-owner", purpose: "hosting", type: "TXT", host: "@", data: "hosting-site=%site%" },
  { group: "www", purpose: "hosting", type: "A", host: "www", data: HOSTING_IP },
  { group: "www-alias", purpose: "hosting", type: "CNAME", host: "www", data: "%site%.web.app" },
  { group: "www-owner", purpose: "hosting", type: "TXT", host: "www", data: "hosting-site=%site%" },
  { group: "google", purpose: "google", type: "TXT", host: "@", data: "google-site-verification=%googletoken%" },
]);
/** The reasons lines are added. Email lines have no group: they are always added by hand. */
export const PURPOSES = Object.freeze(["hosting", "email", "google"]);

const clean = (value) => String(value ?? "").trim().toLowerCase().replace(/\.$/, "");

/**
 * One line in one shape, whoever asked for it: Firebase Hosting's (`{ action, host, type, value }`, host in full),
 * Resend's (`{ name, type, value, priority }`, name relative to the domain) or Google's (`{ type, host, value }`).
 */
export function normalRecord(record, domain) {
  const base = clean(domain);
  let host = clean(record?.host ?? record?.name ?? "@");
  if (!host || host === "@") host = base;
  else if (host !== base && !host.endsWith(`.${base}`)) host = `${host}.${base}`;
  const out = { action: record?.action === "remove" ? "remove" : "add", type: String(record?.type ?? "").toUpperCase(), host, value: String(record?.value ?? record?.rdata ?? "") };
  if (record?.priority !== undefined && record?.priority !== null) out.priority = Number(record.priority);
  return out;
}

/** `host` as the part before `base` ("@" for `base` itself), the way domain sellers' forms ask for it. */
export function relativeHost(host, base) {
  const h = clean(host);
  const b = clean(base);
  if (h === b) return "@";
  return h.endsWith(`.${b}`) ? h.slice(0, -(b.length + 1)) : h;
}

/** The value of `data`'s variable in `value` ({} when it has none), or null when the line isn't this one. */
function varsOf(data, value) {
  const [before, name, after] = data.split("%");
  if (name === undefined) return clean(value) === data ? {} : null;
  const text = after && !before ? clean(value) : String(value).trim().replace(/^"(.*)"$/, "$1");
  if (!text.startsWith(before) || !text.endsWith(after)) return null;
  const inside = text.slice(before.length, text.length - after.length);
  return /^[\w.=-]+$/.test(inside) ? { [name]: inside } : null;
}

/**
 * Which template groups add `records`, and the variables that fill them; null when a line isn't in Colophon's template
 * (the press gets the guide instead). `base` is the address the link is for. Only lines to add count.
 */
export function fitTemplate(records, base) {
  const adds = (records ?? []).map((r) => normalRecord(r, base)).filter((r) => r.action === "add");
  if (!adds.length) return null;
  const groups = new Set();
  const vars = {};
  for (const r of adds) {
    let found = null;
    for (const line of TEMPLATE_LINES) {
      const got = line.type === r.type && line.host === relativeHost(r.host, base) ? varsOf(line.data, r.value) : null;
      if (got) { found = { line, got }; break; }
    }
    // The same variable can't be two things in one link.
    if (!found || Object.entries(found.got).some(([k, v]) => k in vars && vars[k] !== v)) return null;
    groups.add(found.line.group);
    Object.assign(vars, found.got);
  }
  // An alias and an address can't share a name.
  if (groups.has("www") && groups.has("www-alias")) return null;
  return { groups: TEMPLATE_LINES.map((l) => l.group).filter((g) => groups.has(g)), vars };
}

/** The zone a seller holds (`mothpress.example`) and the part of the address before it (`shop`, or "" for the zone). */
export function hostInZone(domain, zone) {
  const rel = relativeHost(domain, zone);
  return rel === "@" ? "" : rel;
}

/**
 * The signed Allow link for the seller's window. `sync` is the seller's settings (`urlSyncUX`); `back` is added to the
 * address the seller sends the press back to (the shop and the address), and the seller adds `state` to it.
 */
export function allowLink({ config, sync, zone, host, groups, vars, state, back = {} }) {
  if (!/^https:\/\/[^\s]+$/.test(String(sync?.urlSyncUX ?? ""))) throw new Error("the domain seller has no https Allow address");
  const params = new URLSearchParams();
  params.set("domain", zone);
  if (host) params.set("host", host);
  for (const name of Object.keys(vars).sort()) params.set(name, vars[name]);
  params.set("groupId", groups.join(","));
  // The state goes in the way back as well: Cloudflare ignores the one it is given.
  const backQuery = new URLSearchParams({ ...back, s: state }).toString();
  params.set("redirect_uri", backQuery ? `${config.redirectUrl}${config.redirectUrl.includes("?") ? "&" : "?"}${backQuery}` : config.redirectUrl);
  params.set("state", state);
  const query = params.toString();
  const sig = createSign("RSA-SHA256").update(query).sign(config.privateKey, "base64");
  const base = sync.urlSyncUX.replace(/\/+$/, "");
  const path = `/v2/domainTemplates/providers/${encodeURIComponent(config.providerId)}/services/${encodeURIComponent(config.serviceId)}/apply`;
  // `sig` last: Cloudflare asks for it, and nobody else minds. Neither it nor `key` is part of what is signed.
  return `${base}${path}?${query}&key=${encodeURIComponent(config.keyHost)}&sig=${encodeURIComponent(sig)}`;
}

/** Whether `url`'s signature matches `publicKey`: what the seller checks (tests use it). */
export function linkSignatureValid(url, publicKey) {
  const [, query = ""] = String(url).split("?");
  const at = query.indexOf("&key=");
  if (at < 0) return false;
  const signed = query.slice(0, at);
  const sig = new URLSearchParams(query.slice(at + 1)).get("sig") ?? "";
  return createVerify("RSA-SHA256").update(signed).verify(publicKey, sig, "base64");
}

/** The template file for the public list the domain sellers read (`oneStepSetup.js` writes it). */
export function colophonTemplate({ providerId, serviceId = "shop", providerName = "Colophon", syncRedirectDomain, logoUrl }) {
  return {
    providerId, providerName, serviceId, serviceName: "Online shop", version: 1,
    ...(logoUrl ? { logoUrl } : {}),
    description: "Opens your online shop at your own web address.",
    variableDescription: "site: the shop's hosting site; googletoken: Google's ownership check",
    syncBlock: false, syncPubKeyDomain: providerId, syncRedirectDomain,
    records: TEMPLATE_LINES.map(({ group, type, host, data }) => ({
      groupId: group, type, host, ttl: 3600,
      ...(type === "TXT" ? { data, txtConflictMatchingMode: "Prefix", txtConflictMatchingPrefix: data.slice(0, data.indexOf("=") + 1) } : { pointsTo: data }),
    })),
  };
}

/** The lines that publish the matching public key at `<keyHost>.<providerId>`: what a seller checks each link with. */
export function publicKeyLines(privateKey) {
  const key = createPublicKey(privateKey).export({ type: "spki", format: "der" }).toString("base64");
  const parts = key.match(/.{1,180}/g);
  return parts.map((d, i) => `p=${i + 1},a=RS256,d=${d}`);
}
