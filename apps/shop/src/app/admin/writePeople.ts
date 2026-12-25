// "Write to everyone coming": sending the owner's message a few people at a time until nobody is left. The server
// (functions/ownerMessage.js) never writes to anyone twice for one message, so pressing Send again after a problem
// reaches only the people it missed.
export type WriteAnswer = { ok: true; sent?: number; failed?: { id: string; name: string }[]; left?: number };
export type WriteBody = { messageId: string; subject: string; body: string; skip?: string[]; test?: boolean };
export type Idea = { label: string; subject: string; body: string };

/** What is missing before it can go, in plain words, or "". Dots mark the gaps a starting text leaves for the owner. */
export function messageProblem(m: { subject: string; body: string }): { field: "subject" | "body"; words: string } | null {
  if (!m.subject.trim()) return { field: "subject", words: "Add a subject." };
  if (!m.body.trim()) return { field: "body", words: "Write your message." };
  if (m.subject.includes("…")) return { field: "subject", words: "Fill in the gap marked with … first." };
  if (m.body.includes("…")) return { field: "body", words: "Fill in the gaps marked with … first." };
  return null;
}

/** Calls `send` until it says nobody is left. `onStep` hears how many have it so far. */
export async function sendAll(send: (body: WriteBody) => Promise<WriteAnswer>, message: Omit<WriteBody, "skip" | "test">, onStep: (sent: number) => void = () => {}) {
  let sent = 0;
  const failed: { id: string; name: string }[] = [];
  // Every call moves on by ten people, so this ends; the cap only stops a server that answers nonsense.
  for (let i = 0; i < 200; i += 1) {
    const answer = await send({ ...message, skip: failed.map((f) => f.id) });
    sent += answer.sent || 0;
    failed.push(...(answer.failed || []));
    onStep(sent);
    if (!answer.left) break;
  }
  return { sent, failed };
}

/** How many different people can be emailed. */
export const peopleWithEmail = (emails: readonly (string | undefined)[]): number =>
  new Set(emails.map((e) => String(e || "").trim().toLowerCase()).filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e))).size;

/** The messages people were sent, newest first, each once, with how many got it. */
export function sentNotes(people: readonly { notes?: { id: string; at: string; subject: string }[] }[]): { id: string; at: string; subject: string; people: number }[] {
  const by = new Map<string, { id: string; at: string; subject: string; people: number }>();
  for (const p of people) for (const n of p.notes || []) {
    const old = by.get(n.id);
    if (old) { old.people += 1; if (n.at < old.at) old.at = n.at; } else by.set(n.id, { ...n, people: 1 });
  }
  return [...by.values()].sort((a, b) => b.at.localeCompare(a.at));
}

// ── Starting texts ──────────────────────────────────────────────────────────────────────────────────────────────────

/** For everyone in a class, or on one day (`name` empty: they booked different things). */
export function visitIdeas({ name, when, over }: { name: string; when: string; over: boolean }): Idea[] {
  const to = name ? ` to ${name}` : "";
  if (over) return [{ label: "Thank you", subject: `Thank you for coming${to}`, body: `Hello,\n\nThank you for coming${to}. It was good to see you.\n\nIf you have a minute, reply and tell us how it was.` }];
  const line = `We'll see you${name ? ` for ${name}` : ""} on ${when}.`;
  return [
    { label: "See you soon", subject: `See you on ${when}`, body: `Hello,\n\n${line}\n\nIf you can't make it, reply to this email so we can give your place to someone else.\n\nSee you there.` },
    { label: "What to bring", subject: `What to bring on ${when}`, body: `Hello,\n\n${line}\n\nPlease bring …\n\nSee you there.` },
    { label: "Running late", subject: `We're running late today`, body: `Hello,\n\nWe're running about … minutes late. Sorry for the wait, and thank you for your patience.` },
    { label: "Something changed", subject: `A change on ${when}`, body: `Hello,\n\nThere is a change to ${name || "your booking"} on ${when}: …\n\nIf that doesn't work for you, reply to this email.` },
  ];
}

/** For one renter: asking for a late thing back, or a word before they collect it. */
export function rentalIdeas({ item, status, late, due }: { item: string; status: string; late: boolean; due: string }): Idea[] {
  if (late) return [
    { label: "Ask for it back", subject: `${item} was due back`, body: `Hello,\n\n${item} was due back ${due} and we don't have it yet.\n\nPlease bring it back as soon as you can, or reply and tell us when to expect it.\n\nThank you.` },
    { label: "Someone is waiting", subject: `Someone is waiting for ${item}`, body: `Hello,\n\n${item} was due back ${due}, and someone else has it reserved next.\n\nPlease bring it back today, or reply right away if you can't.\n\nThank you.` },
  ];
  if (status === "returned") return [
    { label: "Thank you", subject: `Thank you for returning ${item}`, body: `Hello,\n\nThank you for bringing ${item} back. We hope it went well.\n\nReply any time if you'd like it again.` },
    { label: "Something is missing", subject: `About ${item}`, body: `Hello,\n\nThank you for bringing ${item} back. We noticed …\n\nCould you have a look and reply to this email?` },
  ];
  return [
    { label: "Before you collect it", subject: `Collecting ${item}`, body: `Hello,\n\n${item} is ready for you. When you come, please bring …\n\nSee you soon.` },
    { label: "Something changed", subject: `A change to your rental of ${item}`, body: `Hello,\n\nThere is a change to your rental of ${item}: …\n\nIf that doesn't work for you, reply to this email.` },
  ];
}

/** For one member. */
export function memberIdeas({ plan, state }: { plan: string; state: string }): Idea[] {
  const membership = plan ? `your ${plan} membership` : "your membership";
  if (state === "pastDue") return [{ label: "Payment didn't go through", subject: `The payment for ${membership} didn't go through`, body: `Hello,\n\nThe last payment for ${membership} didn't go through. This is often just a card that ran out.\n\nThe card is tried again over the next few days. If you have a new one, you can change it in your account on our website.\n\nReply if you need a hand.` }];
  if (state === "ended" || state === "ending") return [{ label: "Ask why", subject: `About ${membership}`, body: `Hello,\n\nWe saw that ${membership} is ending. Thank you for being part of it.\n\nIf you have a minute, reply and tell us what would have made you stay.` }];
  return [
    { label: "Thank you", subject: `Thank you for being a member`, body: `Hello,\n\nThank you for ${membership}. It makes a real difference to us.\n\nReply any time if there is something you'd like to see.` },
    { label: "Something changed", subject: `A change to ${membership}`, body: `Hello,\n\nThere is a change to ${membership}: …\n\nReply to this email if you have a question.` },
  ];
}
