// Who can't start a shop (control room › Shops › People): single addresses, and every address at one domain. Asked where a
// shop begins: signed in at the front door (frontDoor.js), sign-up's own start (signup.js) and invites from the waiting
// list (control-room/platformControls.js). A shop somebody already has is never touched here: pausing or closing it is on its page.
//
// Kept as platformState/blockedPeople: { items: [{ id, what: "address" | "domain", value, why, at, by }] }
import { createHash } from "node:crypto";

export const BLOCKED_RECORD = "blockedPeople";
export const MOST_BLOCKED = 1000;
const KEPT_MS = 30_000;
const ADDRESS = /^[^\s@<>"',;/]+@[^\s@<>"',;/]+\.[^\s@<>"',;/]+$/;
const DOMAIN = /^(?=.{4,253}$)([a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z][a-z0-9-]*[a-z0-9]$/;
/** Everybody's mail companies: blocking one of these would shut out thousands of people. */
export const EVERYBODYS = Object.freeze(new Set(["gmail.com", "googlemail.com", "outlook.com", "hotmail.com", "live.com", "msn.com", "yahoo.com", "yahoo.ca", "yahoo.fr", "ymail.com", "icloud.com", "me.com", "mac.com", "proton.me", "protonmail.com", "aol.com", "gmx.com", "mail.com", "zoho.com", "fastmail.com", "hey.com", "bell.net", "rogers.com", "videotron.ca", "sympatico.ca", "shaw.ca", "telus.net", "comcast.net", "verizon.net", "att.net"]));

/** What was typed, as { what, value } or null: an address, or a domain with or without its @. */
export function readBlock(typed) {
  const value = String(typed ?? "").trim().toLowerCase();
  if (value.length <= 254 && ADDRESS.test(value)) return { what: "address", value };
  const domain = value.replace(/^@/, "");
  return DOMAIN.test(domain) ? { what: "domain", value: domain } : null;
}
export const blockId = ({ what, value }) => createHash("sha256").update(`${what} ${value}`).digest("hex").slice(0, 16);
/** One inbox, however it's written: "sam+2@…" is sam's too, and Gmail reads no dots. */
export function inboxOf(email) {
  const [name = "", domain = ""] = String(email ?? "").trim().toLowerCase().split("@");
  const plain = name.replace(/\+.*$/, "") || name;
  return `${/^(gmail|googlemail)\.com$/.test(domain) ? plain.replace(/\./g, "") : plain}@${domain}`;
}
/** The line that shuts this address out, or null. A domain takes its own subdomains with it. */
export const blockFor = (items, email) => {
  const address = String(email ?? "").trim().toLowerCase();
  const domain = address.split("@")[1] ?? "";
  if (!domain) return null;
  return items.find((item) => (item.what === "address" ? inboxOf(item.value) === inboxOf(address) : domain === item.value || domain.endsWith(`.${item.value}`))) ?? null;
};

export function createBlockList({ state, supportEmail = "", now = () => new Date() }) {
  let held = { items: [], until: 0 };
  const read = async () => (await state.get(BLOCKED_RECORD))?.items ?? [];
  return {
    list: read,
    /** Kept for half a minute; a list that can't be read keeps what it last said, so sign-up never stops with it. */
    async blocks(email) {
      const ms = now().getTime();
      if (ms >= held.until) {
        try { held = { items: await read(), until: ms + KEPT_MS }; } catch { held = { ...held, until: ms + 5_000 }; }
      }
      return blockFor(held.items, email);
    },
    /** Changed in one step, so two people at the same moment never undo each other. */
    async change(fn) {
      const { items } = await state.change(BLOCKED_RECORD, (was) => ({ items: fn(was?.items ?? []).slice(0, MOST_BLOCKED) }));
      held = { items, until: now().getTime() + KEPT_MS };
    },
    /** What the person at the door is told when this address may not start a shop, or null. */
    async refusal(email) {
      return (await this.blocks(email)) ? `We can’t open a shop for this address.${supportEmail ? ` If that’s a mistake, write to ${supportEmail}.` : ""}` : null;
    },
  };
}
