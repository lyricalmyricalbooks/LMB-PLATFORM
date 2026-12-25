// Saved replies, the plain rules (savedReplies.ts keeps them). Pure.
import { customerTrackUrl } from "./orderLines";

export type SavedReply = { id: string; name: string; body: string };
export const MAX_REPLIES = 50;
export const MAX_REPLY = 3000;

/** The list as read back: anything malformed is dropped, never shown. */
export function cleanReplies(raw: unknown): SavedReply[] {
  let list: unknown = raw;
  if (typeof raw === "string") { try { list = JSON.parse(raw); } catch { return []; } }
  if (!Array.isArray(list)) return [];
  const seen = new Set<string>();
  return list.flatMap((r) => {
    const id = String(r?.id || "").slice(0, 40), name = String(r?.name || "").trim().slice(0, 60), body = String(r?.body || "").trim().slice(0, MAX_REPLY);
    if (!id || !name || !body || seen.has(id)) return [];
    seen.add(id);
    return [{ id, name, body }];
  }).slice(0, MAX_REPLIES);
}

/** Ones to start from, until the shop has written its own. */
export const STARTER_REPLIES: SavedReply[] = [
  { id: "starter-look", name: "I'll look into it", body: "Hi {name},\n\nThank you for your message. I'll look into this and get back to you soon." },
  { id: "starter-way", name: "It's on its way", body: "Hi {name},\n\nYour order is on its way. If it hasn't reached you in a few days, reply to this email and I'll find out where it is." },
  { id: "starter-wrong", name: "Sorry, let's fix it", body: "Hi {name},\n\nI'm sorry about that. Could you reply with a photo? I'll put it right as soon as I see it." },
  { id: "starter-thanks", name: "Thank you", body: "Hi {name},\n\nThank you for the kind words. It means a lot to a small shop." },
];

/** A saved reply made out to this person. With no name, "Hi {name}," reads "Hello,". */
export function filledReply(body: string, name: string): string {
  const first = name.trim().split(/\s+/)[0] || "";
  return first ? body.replaceAll("{name}", first) : body.replace(/\b(Hi|Hello|Dear) \{name\}/g, "Hello").replaceAll("{name}", "").replace(/ +([,.!])/g, "$1");
}

/** Added under what is already written, with one empty line between. */
export const addedTo = (draft: string, more: string) => (draft.trim() ? `${draft.trimEnd()}\n\n${more}` : more);

/** The line that lets someone follow their newest order, or null when it has no private link yet. */
export function followOrderLine(order: any, origin: string, base = "/"): string | null {
  const url = customerTrackUrl(order, origin, base);
  return url ? `You can follow order ${order.orderId || order.id} here: ${url}` : null;
}
