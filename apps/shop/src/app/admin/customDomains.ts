// Settings › General › Your web address (plan 2.9): the words for where each address stands, tested without the page.

export type DnsRecord = { action: "add" | "remove"; host: string; type: string; value: string };
export type DomainState = "connecting" | "waiting_dns" | "securing" | "live" | "conflict" | "missing";
/** `former`: a free address the shop had before a new name (it still opens the shop). `free`: the shop's free address on the platform's shop domain (set up by the platform, never removed). `sendsTo`: this
 * address sends visitors on to that one (www to the bare domain). */
export type DomainEntry = { name: string; state: DomainState; addedAt?: string; paymentDomainAt?: string | null; main?: boolean; free?: boolean; former?: boolean; sendsTo?: string };
/**
 * One thing to add (or take out) by hand, in plain words: `kind` is Address, Text, Mail or Alias (plan 6.15). `pick`
 * is the exact word to choose in the domain seller's own Type box (A, TXT, CNAME), the button the press looks for there.
 */
export type GuideLine = { action: "add" | "remove"; kind: string; pick?: string; name: string; value: string; priority?: number;
  /** What shows from outside right now; left out when it couldn't be read. */ status?: "in" | "needed" | "in_the_way";
  /** Nearly in: the domain is twice in its name, or something else is in its value. */ slip?: "name" | "value";
  /** What the seller's own form calls each box. `empty`: its name box stays empty. */ boxes?: { type: string; name: string; value: string; empty?: boolean };
};
/** `proxy`: Cloudflare's cloud stands in front of the shop. `locked`: the address only takes another company's padlock. */
export type DomainTrouble = { kind: "proxy" | "locked"; name: string };
/** `openUrl`: the seller's own page for a domain's lines, when it is known (the "Open GoDaddy" button). */
export type DomainGuide = { seller: string | null; zone: string; steps: string[]; lines: GuideLine[]; message: { subject: string; body: string }; openUrl?: string;
  /** The words to press at the seller, in order. */ path?: string[] };
/** `allowUrl`: the domain seller's own sign-in-and-Allow window; `guide`: the same by hand (plan 6.15). */
export type DomainCheck = {
  name: string; state: DomainState; records: DnsRecord[]; paymentDomain?: "registered" | "not_yet" | "failed";
  way?: "allow" | "guide"; seller?: string | null; allowUrl?: string; guide?: DomainGuide;
  /** When the owner said yes in the seller's window. */ allowedAt?: string | null;
  /** Where it was bought, when another company looks after it now. */ soldBy?: string;
  trouble?: DomainTrouble[];
  /** The website at the address now. `ask`: does it stay open meanwhile? `making`, `prepare`: it does, and the padlock comes
   * first. `switch`: the padlock is ready, so the address itself can change. */
  move?: "ask" | "making" | "prepare" | "switch";
  /** The padlock has taken more than a day. */ slow?: boolean;
  /** How long an old line can linger for some visitors. */ wait?: string;
  /** The www address (or the one without), which sends visitors here: its lines are in the same guide. */ partner?: { name: string; state: DomainState };
};
/** `own` is the address the shop came with; `main` the one emails, links and Google use (plan 5.9). */
export type DomainList = { domains: DomainEntry[]; max: number; own?: string; main?: string; removed?: string;
  /** Find a name works on this shop. */ finds?: boolean;
  /** The name the owner is off to buy, and whether it exists yet. */ wanted?: { name: string; bought: boolean } };
/** One name from Find a name. `yearly` is what it costs every year in US dollars, not the first-year offer. */
export type FoundName = { name: string; state: "free" | "taken" | "unknown"; yearly: number | null; note: string };
export type DomainStep = "list" | "add" | "connect" | "check" | "makeMain" | "remove" | "renameFree" | "find" | "watchFor" | "stopWatching" | "keepOld" | "switchNow";

/** What the press can do with one address (plan 5.9): only a live one becomes main; the main one is never removed. */
export function domainActions(entry: DomainEntry, main: string | undefined): { canMakeMain: boolean; canRemove: boolean; note: string } {
  const isMain = entry.name === main;
  // The free address before a new name: it sends visitors on to the new one once that works.
  if (entry.free && entry.former) return { canMakeMain: false, canRemove: !isMain, note: isMain ? "Main until your new free address works." : entry.sendsTo ? `Old free address. Sends visitors to ${entry.sendsTo}.` : "Old free address. Still works." };
  if (entry.free) return { canMakeMain: !isMain && entry.state === "live", canRemove: false, note: "Free address. Always works." };
  if (entry.sendsTo) return { canMakeMain: false, canRemove: !isMain, note: `Visitors here are sent on to ${entry.sendsTo}.` };
  if (isMain) return { canMakeMain: false, canRemove: false, note: "This is your main address. To remove it, make another address main first." };
  return { canMakeMain: entry.state === "live", canRemove: true, note: entry.state === "live" ? "" : "Once it shows as Live, you can make it your main address." };
}

type Tone = "success" | "warning" | "danger" | "info" | "neutral";

/** A badge and one plain sentence for each state. */
export function describeDomain(state: DomainState | undefined): { tone: Tone; label: string; text: string } {
  switch (state) {
    case "live": return { tone: "success", label: "Live", text: "Your shop opens here." };
    case "securing": return { tone: "info", label: "Almost there", text: "Connected. Adding the padlock, a day at most." };
    case "conflict": return { tone: "danger", label: "In use elsewhere", text: "This address still belongs to another website." };
    case "missing": return { tone: "warning", label: "Setting up", text: "Getting the address ready." };
    case "waiting_dns": return { tone: "warning", label: "Not finished", text: "Not finished yet." };
    default: return { tone: "neutral", label: "Connecting", text: "Getting the address ready." };
  }
}

/** Where one address stands, for its card: a free address is set up by the platform, so there is nothing to finish. */
export function describeEntry(entry: Pick<DomainEntry, "free" | "former">, state: DomainState | undefined): { tone: Tone; label: string; text: string } {
  if (entry.free && state !== "live" && state !== "conflict") {
    return { tone: "info", label: "Setting up", text: "Ready within the hour. Nothing to do." };
  }
  return describeDomain(state);
}

/** How often the card looks again by itself while an address isn't working yet. */
export const RECHECK_MS = 30_000;

/** A name typed for the free address, as the platform cleans it: "Moth Books!" -> "moth-books". */
export function freeNameOf(text: string): string {
  return text.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 30).replace(/-+$/, "");
}

/** A mail link that sends the guide to the press's web person. */
export function guideMailto(guide: DomainGuide): string {
  return `mailto:?subject=${encodeURIComponent(guide.message.subject)}&body=${encodeURIComponent(guide.message.body)}`;
}

const TLD_TYPOS: Record<string, string> = {
  con: "com",
  cmo: "com",
  ocm: "com",
  ogr: "org",
  rog: "org",
  nte: "net",
  ent: "net",
};

const SHARED_MAIL = /^(gmail|googlemail|hotmail|outlook|live|msn|yahoo|ymail|icloud|me|mac|aol|proton|protonmail|gmx|web)\./;
/** What is wrong with a typed address, in words; "" when it can be sent. */
export function draftProblem(cleaned: string): string {
  if (cleaned.includes("@")) return "That's an email address. Type your web address, like yourshop.com.";
  return /^[^\s.]+(\.[^\s.]+)+$/.test(cleaned) ? "" : "Type the whole address, like yourshop.com.";
}
/** The part of an address that is bought: shop.mothpress.com -> mothpress.com. */
export function boughtPartOf(address: string): string {
  const parts = address.split(".");
  return parts.slice(/^(co|com|org|net)$/.test(parts.at(-2) || "") && parts.length > 2 ? -3 : -2).join(".");
}

/** Cleans pasted addresses (https://, paths, spaces) and suggests fixes for common typos. */
export function cleanDomainDraft(raw: string): { cleaned: string; suggestion: string | null } {
  let cleaned = String(raw || "").trim().toLowerCase();
  cleaned = cleaned.replace(/^https?:\/\//i, "").replace(/[/?#].*$/, "").replace(/\.+$/, "").replace(/\s+/g, "");
  if (!cleaned) return { cleaned: "", suggestion: null };
  if (cleaned.includes("@")) {
    // An email address: its own domain is most likely the one, unless it is a mailbox everyone uses.
    const at = cleaned.slice(cleaned.lastIndexOf("@") + 1);
    return { cleaned, suggestion: at.includes(".") && !SHARED_MAIL.test(at) ? at : null };
  }
  if (cleaned.includes(",")) {
    return { cleaned, suggestion: cleaned.replace(/,/g, ".") };
  }
  const parts = cleaned.split(".");
  const last = parts[parts.length - 1] || "";
  if (parts.length >= 2 && Object.prototype.hasOwnProperty.call(TLD_TYPOS, last)) {
    return { cleaned, suggestion: [...parts.slice(0, -1), TLD_TYPOS[last]].join(".") };
  }
  if (parts.length === 1 && /^[a-z0-9-]{3,63}$/.test(cleaned)) return { cleaned, suggestion: `${cleaned}.com` };
  return { cleaned, suggestion: null };
}

/** Companion www <-> bare address for a top-level address; null for subdomains like shop.yourpress.com. */
export function wwwPartnerOf(domain: string): string | null {
  const clean = String(domain || "").trim().toLowerCase().replace(/\.$/, "");
  const parts = clean.split(".");
  if (clean.startsWith("www.") && parts.length >= 3) return clean.slice(4);
  if (parts.length === 2 || (parts.length === 3 && /^(co|com|org|net|qc|on|bc|ab)$/i.test(parts[1] || ""))) {
    return `www.${clean}`;
  }
  return null;
}

/** What one address needs from the owner next, which is also the page the full-screen flow shows for it. */
export type DomainView = "live" | "ask" | "wait" | "fix" | "allow" | "hand" | "taken" | "ready";

const isAddress = (line: GuideLine) => line.kind === "Address" || line.kind === "Alias";

/**
 * Which page an address is on. By hand comes before problems while lines are still missing, so an owner who has just
 * started isn't told something is wrong; one old line left behind, Cloudflare's cloud or a padlock lock gets a page of
 * its own with the one thing to do.
 */
export function viewOf(check: DomainCheck | undefined, now = Date.now()): DomainView {
  if (!check) return "ready";
  if (check.state === "live") return "live";
  if (check.state === "conflict") return "taken";
  if (check.move === "ask") return "ask";
  if (check.move === "making") return "ready";
  const lines = check.guide?.lines ?? [];
  const old = lines.filter((l) => l.action === "remove");
  const missing = lines.filter((l) => l.action === "add" && l.status !== "in");
  const cloud = !!check.trouble?.some((t) => t.kind === "proxy");
  const troubled = !!check.trouble?.length;
  if (check.state === "securing") return old.length || troubled ? "fix" : "wait";
  if (check.state !== "waiting_dns" && !lines.length) return "ready";
  // After a yes the lines take a few minutes to show. An hour on without them, it is worth asking again.
  if (check.allowUrl) return check.allowedAt && now - Date.parse(check.allowedAt) < 3_600_000 ? "ready" : "allow";
  // Behind the cloud its address line can't be seen, so only the other lines count as missing.
  if (missing.some((l) => !cloud || !isAddress(l))) return "hand";
  if (old.length || troubled) return "fix";
  return lines.length ? "wait" : "ready";
}

const ALLOWING = "colophon-web-address-allowing";
/** Remembers which address the owner has gone to the seller for, so Settings opens on it when they come back. */
export function leaveForSeller(name: string): void {
  try { sessionStorage.setItem(ALLOWING, name); } catch { /* they open it from the list instead */ }
}
/** The address the owner has just come back from the seller for, once. */
export function backFromSeller(): string | null {
  try {
    const name = sessionStorage.getItem(ALLOWING);
    sessionStorage.removeItem(ALLOWING);
    return name;
  } catch { return null; }
}

const NUMBERS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const count = (n: number, one: string) => `${NUMBERS[n] ?? n} ${one}${n === 1 ? "" : "s"}`;

/** "Add three lines at Namecheap", from what is still to do. */
export function handTitle(check: DomainCheck): string {
  const lines = check.guide?.lines ?? [];
  const add = lines.filter((l) => l.action === "add" && l.status !== "in").length, take = lines.filter((l) => l.action === "remove").length;
  const at = ` at ${check.seller || "your domain seller"}`;
  if (!add) return `Take out ${count(take, "old line")}${at}`;
  return take ? `Swap ${count(take, "old line")} for ${count(add, "new one")}${at}` : `Add ${count(add, "line")}${at}`;
}

/** What one line is for, in words: "Address, for www". */
export function lineTitle(line: GuideLine): string {
  if (line.name.startsWith("_acme-challenge")) return line.name.endsWith(".www") ? "For the padlock, for www" : "For the padlock";
  const what = line.action === "remove" ? "Take out the old address" : ({ Address: "Your shop's address", Alias: "Your shop's address", Text: "Proof it's yours", Mail: "Mail" } as Record<string, string>)[line.kind] ?? line.kind;
  return line.name === "www" ? `${what}, for www` : what;
}

/** What to put right on a line that is nearly in, or null. */
export function slipNote(line: GuideLine, zone: string): string | null {
  const box = line.boxes?.name ?? "Name";
  if (line.slip === "name") return `It's there, but with ${zone} twice in its name. ${line.boxes?.empty ? `Empty the ${box} box.` : `Change ${box} to just ${line.name}.`}`;
  if (line.slip === "value") return `There's a line like this with another ${(line.boxes?.value ?? "Value").toLowerCase()}. Add this one too, or correct it.`;
  return null;
}

/** The lines that let Google's padlock in, for an address that only takes another company's. */
export const PADLOCK_LINES = ["pki.goog", "letsencrypt.org"];

/** Where an owner with no address yet can buy one, on a shop that can't look for names itself. */
export const BUY_DOMAIN_URL = "https://www.godaddy.com/domains";

/** Where the owner buys the name they picked. Only Cloudflare sells at cost, so only its price is named. */
export function buyAt(name: string): { id: string; title: string; url: string }[] {
  const q = encodeURIComponent(name);
  return [
    { id: "cloudflare", title: "Cloudflare", url: `https://domains.cloudflare.com/?domain=${q}` },
    { id: "godaddy", title: "GoDaddy", url: `https://www.godaddy.com/domainsearch/find?domainToCheck=${q}` },
  ];
}
