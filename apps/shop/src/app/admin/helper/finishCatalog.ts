// What a card can finish on products, gift cards, customers and marketing (functions/shopDo/productMoves.js,
// giftCards.js, customers.js, marketing.js). Everything here writes to people, moves money or can't be taken back, so
// each runs its own page's function on the owner's press. Who it is about is shown only here, in the owner's browser.
import { adminApi } from "../api";
import { jobActive } from "../digitalUpdate";
import { formatMinor } from "../giftCardsAdmin";
import { PLACE_WORDS, postablePlaces, postPhotos } from "../socialChannels";
import { normalizePath, normalizeTarget, redirectIndex, redirectProblemIn } from "../../features/site/redirects";
import type { Finisher } from "./finish";

const people = (n: number) => `${n.toLocaleString()} ${n === 1 ? "person" : "people"}`;
const GONE: [string, string] = ["After", "It can't be brought back"], undoable: [string, string] = ["You can", "Undo it"];
const day = (iso: string) => new Date(iso).toLocaleString(undefined, { weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit" });

type Out = { to: string; products: { id: string; was: string }[] };
async function move(products: { id: string }[], status: (id: string) => string) {
  let failed = 0;
  // One at a time: each save is checked against the product as it is now.
  for (const { id } of products) {
    try { const book: any = await adminApi.getBook(id); await adminApi.updateBook(id, { ...book, status: status(id) }, book); } catch { failed += 1; }
  }
  if (failed === products.length) throw new Error("Nothing was changed. Try again.");
  return failed ? ` ${failed} didn't change: look at those in Products.` : "";
}
const takeOut: Finisher = {
  busy: "Taking it out…",
  async check({ to, products }: Out) {
    const now: any[] = await Promise.all(products.map((p) => adminApi.getBook(p.id)));
    if (now.some((b, i) => !b || (b.status || "draft") !== products[i].was)) return { stop: "One of these changed in the meantime. Ask me again." };
    return { yes: products.length === 1 ? (to === "draft" ? "Make it a draft" : "Archive it") : (to === "draft" ? `Make all ${products.length} drafts` : `Archive all ${products.length}`), rows: [["Their page", "Isn't found any more"], undoable] };
  },
  async run({ to, products }: Out) { return `Out of your shop now.${await move(products, () => to)}`; },
  async undo({ products }: Out) { const was = new Map(products.map((p) => [p.id, p.was])); return `Back as it was.${await move(products, (id) => was.get(id)!)}`; },
};

const tellSavers: Finisher = {
  busy: "Sending…",
  async check({ id }) {
    const p = await adminApi.getPriceDropPeople(id);
    if (!p.on) return { stop: "This email is off. Turn on “It's cheaper now” under Settings, Emails first." };
    if (!p.address) return { stop: "Add your shop's address in Settings first: the law asks for it under a marketing email." };
    if (!p.people) return { stop: "Nobody who saved it can be told just now." };
    return { yes: `Tell ${people(p.people)}`, rows: [["Goes to", `${people(p.people)} who saved it and get your news`], ["When", "Now. It can't be taken back."]] };
  },
  async run({ id, was }) {
    const told = await adminApi.tellPriceDrop(id, was);
    if (!told) throw new Error("The price isn't enough lower to write about, so nobody was told.");
    return `${people(told)} will hear it.`;
  },
};

const tellBuyers: Finisher = {
  busy: "Sending…",
  async check({ id }) {
    const { buyers = 0, latest } = await adminApi.digitalUpdate("status", id);
    if (!buyers) return { stop: "Nobody has bought this as a download yet." };
    if (jobActive(latest)) return { stop: "Buyers are being told already." };
    return { yes: `Tell ${buyers} ${buyers === 1 ? "buyer" : "buyers"}`, rows: [["They get", "Their download links again"], ["When", "Within 15 minutes"]] };
  },
  async run({ id, note }) { await adminApi.digitalUpdate("send", id, { note }); return "Buyers will be told within 15 minutes."; },
};

// ── Gift cards ──
const cardNow = async (id: string) => { const card = await adminApi.getGiftCard(id); if (!card) throw new Error("That gift card isn't there any more."); return card; };
const whose = (card: any): [string, string][] => { const who = [card.recipientName, card.recipientEmail || card.purchaserEmail].filter(Boolean).join(", "); return who ? [["Whose it is", who]] : []; };

const makeGiftCard: Finisher = {
  busy: "Making it…",
  async check({ amountMinor, email, name }) {
    return { yes: email ? `Make it and send ${formatMinor(amountMinor)}` : `Make it for ${formatMinor(amountMinor)}`, rows: [email ? ["Goes to", [name, email].filter(Boolean).join(", ")] : ["The code", "Is shown here once it's made"]] };
  },
  async run({ amountMinor, email, name, message, expiresOn }) {
    const r = await adminApi.giftCardAdmin("issue", { amountMinor, ...(email ? { recipientEmail: email } : {}), ...(name ? { recipientName: name } : {}), ...(message ? { message } : {}), ...(expiresOn ? { expiresOn } : {}), sendEmail: !!email });
    if (r.emailError) return `Made, but the email didn't go out. The code is ${r.code}: send it yourself, or try again under Gift cards.`;
    return email ? `Made and sent. The code is ${r.code}.` : `Made. The code is ${r.code}.`;
  },
};
const changeGiftCard: Finisher = {
  busy: "Changing it…",
  async check({ id, deltaMinor, was }) {
    const card = await cardNow(id);
    if ((Number(card.balanceMinor) || 0) !== was) return { stop: "It was used or changed in the meantime. Ask me again." };
    return { yes: `${deltaMinor > 0 ? "Add" : "Take off"} ${formatMinor(Math.abs(deltaMinor))}`, rows: [...whose(card), ["They", "Aren't told"], undoable] };
  },
  async run({ id, deltaMinor, reason }) { const r = await adminApi.giftCardAdmin("adjust", { id, deltaMinor, reason }); return `Done. ${formatMinor(r.balanceMinor)} is on it now.`; },
  async undo({ id, deltaMinor }) { const r = await adminApi.giftCardAdmin("adjust", { id, deltaMinor: -deltaMinor, reason: "Undone by the owner" }); return `Put back. ${formatMinor(r.balanceMinor)} is on it now.`; },
};
const switchGiftCard: Finisher = {
  busy: "Working…",
  async check({ id, on }) { return { yes: on ? "Switch it on" : "Switch it off", rows: [...whose(await cardNow(id)), undoable] }; },
  async run({ id, on }) { await adminApi.giftCardAdmin("setEnabled", { id, enabled: on }); return on ? "It can be spent again." : "It can't be spent now."; },
  async undo({ id, on }) { await adminApi.giftCardAdmin("setEnabled", { id, enabled: !on }); return "Put back as it was."; },
};
const giftCardUntil: Finisher = {
  busy: "Changing it…",
  async check({ id, was }) {
    const card = await cardNow(id);
    return String(card.expiresOn || "").slice(0, 10) === was ? { yes: "Change its last day", rows: [...whose(card), undoable] } : { stop: "It was changed in the meantime. Ask me again." };
  },
  async run({ id, to }) { await adminApi.giftCardAdmin("setExpiry", { id, expiresOn: to }); return "Changed."; },
  async undo({ id, was }) { await adminApi.giftCardAdmin("setExpiry", { id, expiresOn: was }); return "Put back as it was."; },
};
const sendGiftCard: Finisher = {
  busy: "Sending…",
  async check({ id, to }) { const card = await cardNow(id); return { yes: "Send the code again", rows: [["Goes to", to || card.recipientEmail]] }; },
  async run({ id, to }) { await adminApi.giftCardAdmin("resend", { id, ...(to ? { to } : {}) }); return "Sent."; },
};

// ── Customers ──
const addSubscriber: Finisher = {
  busy: "Adding them…",
  async check({ email }) { return { yes: "They agreed, add them", rows: [["Who", email], ["Only if", "They told you they want your news"]] }; },
  async run({ email }) {
    const { emailHash } = await import("../Customers");
    const consent = await adminApi.getMarketingConsent();
    if (consent.optedOutHashes?.has(await emailHash(email))) throw new Error("They asked not to get your news. Only they can sign up again, on your website.");
    const added = await adminApi.addImportedSubscriber(email, "Agreed to email marketing in person. The owner added the address and confirmed they have this permission.");
    return added ? "They're on your list now." : "They were on your list already.";
  },
};
const customerData: Finisher = {
  busy: "Getting it…",
  async check({ email }) { return { yes: "Download it", rows: [["Who", email], ["You get", "One file, to send them from your own email"]] }; },
  async run({ email }) {
    const data = await adminApi.privacyAction("privacyExport", email);
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" })), a = document.createElement("a");
    a.href = url; a.download = `personal-data-${email.replace(/[^a-z0-9]+/gi, "-")}.json`; a.click(); URL.revokeObjectURL(url);
    return "Downloaded. Send it to them from your own email.";
  },
};
const deleteCustomerData: Finisher = {
  busy: "Deleting…",
  async check({ email }) { return { yes: "Delete their details", rows: [["Who", email], GONE] }; },
  async run({ email, reviews }) { await adminApi.privacyAction("privacyErase", email, undefined, { reviewAction: reviews }); return "Deleted."; },
};

// ── Marketing ──
const deleteDiscount: Finisher = {
  busy: "Deleting…",
  async check({ id, name }) {
    const found = (await adminApi.getDiscounts() as any[]).find((d) => d.id === id);
    if (!found) return { stop: "It isn't there any more." };
    const used = Number(found.usageCount) || 0;
    return { yes: `Delete ${name}`, rows: [["Used so far", used === 1 ? "Once" : used ? `${used} times` : "Never"], ["Orders that used it", "Stay as they are"], GONE] };
  },
  async run({ id }) { await adminApi.deleteDiscount(id); return "Deleted."; },
};

async function placesFor(where: string[]) {
  const all = postablePlaces(await adminApi.social("status") as any);
  // Left open, as the page picks them: the first two places, never a Pinterest board nobody chose.
  return where.length ? all.filter((p) => where.includes(p.network) || where.some((w) => String(p.kind).toLowerCase().includes(w))) : all.filter((p) => p.kind !== "pinterestBoard").slice(0, 2);
}
const socialPost: Finisher = {
  busy: "Posting…",
  async check({ bookId, where, sendAt }) {
    const [places, book] = await Promise.all([placesFor(where), adminApi.getBook(bookId)]);
    if (!places.length) return { stop: where.length ? "That place isn't connected. Connect it under Sales channels first." : "No place to post is connected yet. Connect one under Sales channels first." };
    if (!postPhotos(book).length) return { stop: "This product has no photo to post. Add one first." };
    return { yes: sendAt ? "Plan it" : "Post it", rows: [["Goes on", places.map((p) => `${PLACE_WORDS[p.kind]}, ${p.name}`).join("; ")], ["Photo", "The product's main one"], ["After", sendAt ? "You can stop it until then" : "Take it down on the network itself"]] };
  },
  async run({ bookId, caption, where, sendAt }) {
    const [places, book] = await Promise.all([placesFor(where), adminApi.getBook(bookId)]);
    const { post } = await adminApi.social("savePost", { bookId, imageUrl: postPhotos(book)[0], caption, placeIds: places.map((p) => p.id), sendAt: sendAt || null, tagProduct: true, square: true }) as any;
    if (sendAt) return `Planned for ${day(sendAt)}.`;
    if (post?.status === "failed") throw new Error("It didn't go out. The reason is under the post in Social posts.");
    return post?.status === "partly" ? "Posted, but not everywhere. The reason is under the post in Social posts." : "Posted.";
  },
};
const stopPost: Finisher = {
  busy: "Stopping it…",
  async check() { return { yes: "Stop it", rows: [["After", "It won't go out"]] }; },
  async run({ id }) { await adminApi.social("cancelPost", { id }); return "Stopped. It won't go out."; },
};
const retryPost: Finisher = {
  busy: "Trying again…",
  async check() { return { yes: "Try it again", rows: [] }; },
  async run({ id }) {
    const { post } = await adminApi.social("retryPost", { id }) as any;
    if (post?.status !== "posted") throw new Error("Some places still didn't take it. The reason is under the post in Social posts.");
    return "Posted.";
  },
};

const stopNewsletter: Finisher = {
  busy: "Stopping…",
  async check({ waiting }) { return { yes: waiting ? "Stop it" : "Stop sending", rows: [["After", waiting ? "Nobody gets it" : "People who already got it keep it. Nobody else gets it."]] }; },
  async run({ id, waiting }) { await adminApi.newsletterAdmin("cancel", { id }); return waiting ? "Stopped. Nobody will get it." : "Stopped. Nobody else will get it."; },
};
const resumeNewsletter: Finisher = {
  busy: "Starting again…",
  async check() { return { yes: "Carry on sending", rows: [["Goes to", "Only the people who haven't had it yet"]] }; },
  async run({ id }) { await adminApi.newsletterAdmin("resume", { id }); return "Sending picks up where it stopped."; },
};
const testNewsletter: Finisher = {
  busy: "Sending…",
  async check() { return { yes: "Send me a test", rows: [["Goes to", "Only you"]] }; },
  async run({ subject, body, itemIds }) {
    const r = await adminApi.newsletterAdmin("test", { subject, body, buttonText: "", buttonUrl: "", to: "list", itemIds });
    return `Sent to ${r.to || "you"}. Ask me to send it when you're happy with it.`;
  },
};

// ── Old web addresses ──
const without = async (from: string) => { const list = await adminApi.getRedirects(); return { list, rest: list.filter((r) => normalizePath(r.from) !== normalizePath(from)) }; };
const addRedirect: Finisher = {
  busy: "Saving…",
  async check({ from, to }) {
    const problem = redirectProblemIn({ from, to }, redirectIndex(await adminApi.getRedirects()));
    return problem ? { stop: problem } : { yes: "Send people there", rows: [["Works", "Only while no page of yours has the old address"], undoable] };
  },
  async run({ from, to }) { const { rest } = await without(from); await adminApi.saveRedirects([...rest, { from: normalizePath(from), to: normalizeTarget(to) }]); return "Saved. The old address leads there now."; },
  async undo({ from }) { const { rest } = await without(from); await adminApi.saveRedirects(rest); return "Put back as it was."; },
};
const addRedirects: Finisher = {
  busy: "Saving…",
  async check({ items }) {
    const index = redirectIndex(await adminApi.getRedirects());
    for (const item of items) {
      const problem = redirectProblemIn(item, index);
      if (problem) return { stop: `${item.from}: ${problem}` };
      index.set(normalizePath(item.from), normalizeTarget(item.to));
    }
    return { yes: items.length === 1 ? "Send people there" : `Send all ${items.length}`, rows: [["Works", "Within a few minutes, and only while no page of yours has the old address"], undoable] };
  },
  async run({ items }) {
    const from = new Set(items.map((i: any) => normalizePath(i.from))), list = await adminApi.getRedirects();
    await adminApi.saveRedirects([...list.filter((r) => !from.has(normalizePath(r.from))), ...items.map((i: any) => ({ from: normalizePath(i.from), to: normalizeTarget(i.to) }))]);
    return items.length === 1 ? "Saved. The old address leads there now." : `Saved. ${items.length} old addresses lead to the right pages now.`;
  },
  async undo({ items }) {
    const from = new Set(items.map((i: any) => normalizePath(i.from)));
    await adminApi.saveRedirects((await adminApi.getRedirects()).filter((r) => !from.has(normalizePath(r.from)))); return "Put back as it was.";
  },
};
const dropRedirect: Finisher = {
  busy: "Saving…",
  async check({ from }) {
    const at = (await adminApi.getRedirects()).find((r) => normalizePath(r.from) === normalizePath(from));
    return at ? { yes: "Stop sending it on", rows: [["It leads to", at.to], ["After", "The old address says the page isn't there"]] } : { stop: "That address isn't sent anywhere." };
  },
  async run({ from }) { const { rest } = await without(from); await adminApi.saveRedirects(rest); return "Stopped."; },
};

export const CATALOG_FINISHERS: Record<string, Finisher> = {
  takeOut, tellSavers, tellBuyers, makeGiftCard, changeGiftCard, switchGiftCard, giftCardUntil, sendGiftCard, addSubscriber, customerData, deleteCustomerData,
  deleteDiscount, socialPost, stopPost, retryPost, stopNewsletter, resumeNewsletter, testNewsletter, addRedirect, addRedirects, dropRedirect,
};
