// Sandboxed custom-domain flow for the platform's own test shops (Pillar T3).
// Only active when `row.testShop === true` and the domain ends in `.example`.
// Simulates registrar guide, waiting_dns -> securing -> live progression, makeMain, and remove
// in `row.sampleDomains` without ever calling Firebase Hosting, DNS, or redeploying.
import { guideFor } from "./sellers.js";
import { MAX_DOMAINS, mainAddress, normalDomain, ownAddress } from "./names.js";

export const isSampleDomain = (row, domain) => row?.testShop === true && normalDomain(domain).endsWith(".example");

function sampleRecords(name) {
  return [
    { action: "add", host: name, type: "A", value: "199.36.158.100" },
    { action: "add", host: `_acme.${name}`, type: "TXT", value: `colophon-verify=${name.replace(/[^a-z0-9]/g, "")}` },
  ];
}

function listAnswer(row, sampleDomains, sampleMain) {
  const realMain = mainAddress(row);
  const realDomains = Array.isArray(row.domains) ? row.domains.filter((d) => d && typeof d.name === "string") : [];
  const main = sampleMain || realMain;
  const merged = [
    ...realDomains.map(({ name, state, addedAt, paymentDomainAt, free, former, redirectTo }) => ({
      name,
      state: state ?? "connecting",
      addedAt,
      paymentDomainAt: paymentDomainAt ?? null,
      main: name === main,
      ...(free ? { free: true } : {}),
      ...(former ? { former: true } : {}),
      ...(redirectTo ? { sendsTo: redirectTo } : {}),
    })),
    ...sampleDomains.map((d) => ({
      name: d.name,
      state: d.state,
      addedAt: d.addedAt,
      paymentDomainAt: null,
      main: d.name === main,
      sample: true,
    })),
  ];
  return { domains: merged, own: ownAddress(row), main, max: MAX_DOMAINS };
}

/** Handles `list` / `add` / `connect` / `check` / `makeMain` / `remove` for `.example` domains on a test shop. */
export async function handleSampleDomainAction({ action, shopId, domain = "", row, registry, now = () => new Date() }) {
  if (row?.testShop !== true) throw new Error("Sample domains are only available on test shops.");
  const list = Array.isArray(row.sampleDomains) ? [...row.sampleDomains] : [];
  const sampleMain = typeof row.sampleMainDomain === "string" && row.sampleMainDomain ? row.sampleMainDomain : null;
  const name = normalDomain(domain);

  if (action === "list") {
    return listAnswer(row, list, sampleMain);
  }

  if (action === "add" || action === "connect") {
    if (!isSampleDomain(row, name)) throw new Error("Only .example domains use the test-shop sandbox.");
    let entry = list.find((d) => d.name === name);
    if (!entry) {
      entry = {
        name,
        state: "waiting_dns",
        seller: "GoDaddy",
        addedAt: now().toISOString(),
        checks: 0,
        records: sampleRecords(name),
      };
      list.push(entry);
      await registry.updateShop(shopId, { sampleDomains: list });
    }
    return {
      name: entry.name,
      state: entry.state,
      records: entry.records ?? [],
      paymentDomain: null,
      way: "guide",
      seller: entry.seller,
      guide: guideFor({ seller: entry.seller, zone: name, domain: name, records: entry.records ?? [] }),
    };
  }

  if (action === "check") {
    const idx = list.findIndex((d) => d.name === name);
    if (idx < 0) return null;
    const prev = list[idx];
    const checks = (prev.checks ?? 0) + 1;
    const state = checks >= 2 ? "live" : "securing";
    const records = state === "live" ? [] : (prev.records ?? sampleRecords(name));
    const nextEntry = { ...prev, checks, state, records };
    list[idx] = nextEntry;
    await registry.updateShop(shopId, { sampleDomains: list });
    return {
      name: nextEntry.name,
      state: nextEntry.state,
      records: nextEntry.records,
      paymentDomain: null,
      way: "guide",
      seller: nextEntry.seller,
      ...(records.length ? { guide: guideFor({ seller: nextEntry.seller, zone: name, domain: name, records }) } : {}),
    };
  }

  if (action === "makeMain") {
    if (name && name !== ownAddress(row)) {
      const entry = list.find((d) => d.name === name);
      if (!entry) return null;
      if (entry.state !== "live") {
        return { error: "This address isn't working yet. Make it your main address once it shows as Live.", status: 409, code: "not_live" };
      }
      await registry.updateShop(shopId, { sampleMainDomain: name });
      return listAnswer(row, list, name);
    }
    await registry.updateShop(shopId, { sampleMainDomain: null });
    return listAnswer(row, list, null);
  }

  if (action === "remove") {
    const entry = list.find((d) => d.name === name);
    if (!entry) return null;
    if (sampleMain === name) {
      return { error: "This is your shop's main address. Make another address main first, then remove this one.", status: 409, code: "is_main" };
    }
    const nextList = list.filter((d) => d.name !== name);
    await registry.updateShop(shopId, { sampleDomains: nextList });
    return { removed: name, ...listAnswer(row, nextList, sampleMain) };
  }

  return null;
}
