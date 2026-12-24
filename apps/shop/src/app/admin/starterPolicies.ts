// "Start from our wording" for an empty store policy (Settings › General › Store policies, plan 7.5).
// Pure: the owner's saved shop details go in, plain policy text comes out. It is a starting point for the owner to
// edit, never legal advice, and it only ever fills a policy that is still empty.
import { returnsPromise } from "../../shared/returnRequests";
import type { PolicyKey } from "../features/site/policyPages";
import { sellsBooks, goodsWords } from "../../shared/shopSells";

export const STARTER_POLICY_NOTE = "A starting point, not legal advice.";

export type StarterFacts = {
  name: string; address: string; email: string; returnDays: number; sells?: string | null;
  /** Who takes the shop's card payments (shopProfile providerName): the policies name it. Stripe when not given. */
  cards?: "Stripe" | "Square";
  /** The province or state the shop is based in (Settings › Your shop), for the law its terms of sale follow. */
  law?: string;
};

const clean = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/** The shop details the starter wording uses, read from the settings document the General tab edits. */
export function starterFacts(settings: any, sells?: string | null, cards?: "Stripe" | "Square"): StarterFacts {
  const loc = settings?.location || {};
  const region = [clean(loc.state), clean(loc.zip)].filter(Boolean).join(" ");
  const address = [clean(loc.street), clean(loc.city), region, clean(loc.country)].filter(Boolean).join(", ");
  // The returns window is the one product pages tell search engines (returnsPromise): 0 = none, or never said.
  const days = returnsPromise(settings).days ?? 0;
  return { name: clean(settings?.info?.legalName) || clean(settings?.info?.name), address, email: clean(settings?.info?.email), returnDays: days, sells, ...(cards ? { cards } : {}), ...(clean(loc.state) ? { law: clean(loc.state) } : {}) };
}

const contact = (f: StarterFacts) => (f.email ? `write to us at ${f.email}` : "contact us");
const sentences = (...parts: Array<string | false>) => parts.filter(Boolean).join(" ");

/**
 * Starter text for one policy, with the shop's own name, address and returns window filled in. A shop that doesn't sell
 * books (sign-up's answer, plan 10.7) reads "product" for "book" and "title" (shared/shopSells.ts), and its returns
 * wording mentions size and colour swaps.
 */
export function starterPolicy(key: PolicyKey, f: StarterFacts): string {
  const text = bookPolicy(key, f);
  if (sellsBooks(f.sells)) return text;
  const goods = goodsWords(text).replace(/\b([Dd])igital titles\b/g, "$1igital products");
  return key === "returns" ? `${goods}\n\nNeed a different size or colour? ${contact(f).replace(/^./, (c) => c.toUpperCase())} and we will arrange a swap while stock lasts.` : goods;
}

function bookPolicy(key: PolicyKey, f: StarterFacts): string {
  const we = f.name || "We";
  switch (key) {
    case "shipping":
      return [
        sentences(f.address && `${f.name || "We"} ship${f.name ? "s" : ""} from ${f.address}.`,
          "We process orders within 1–3 business days of payment. Carrier transit time is additional and shown at checkout for your destination and selected service."),
        "You will receive an email with tracking once your order ships. Digital titles are available to download immediately after payment.",
        `If your parcel is late or goes missing, ${contact(f)} and we will help trace it.`,
      ].join("\n\n");
    case "returns":
      return [
        sentences(f.name && `This is how returns work for orders from ${f.name}.`, f.returnDays
          ? `You can send a book back within ${f.returnDays} days of delivery for a refund, as long as it is in the condition you received it. Before you send it, ${contact(f)} so we can tell you where to send it.`
          : "We don't take change-of-mind returns once an order has shipped, except where the law where you live gives you that right. Until it ships, you can ask to cancel it from the order tracking page (the link is in your order confirmation email)."),
        "If you live in the European Union or the United Kingdom, you can cancel within 14 days of delivery without giving a reason: tell us within that time, send the items back within 14 more days, and we refund what you paid, including the standard delivery cost.",
        `If your book arrives damaged or incorrect, ${contact(f)} within 30 days of delivery and we will replace it or refund you.`,
        "Digital downloads can't be returned once you have started downloading them, unless the file is faulty.",
        "None of this limits the rights consumer law gives you where you live, such as a refund or replacement for faulty items.",
      ].join("\n\n");
    case "privacy":
      return [
        sentences(`${we} ${f.address ? `(${f.address}) ` : ""}${f.name ? "is" : "are"} responsible for the personal information you share with this shop.`,
          "When you order, book or open an account, we collect only what we need to serve you: your name, email, address, phone number if you give it, and what you ordered or booked."),
        "We use it to fill your order or booking, answer you, keep our tax records and prevent fraud. We send news, offers or a reminder about a bag you left only if you said yes, and each of those emails has a link to stop them.",
        `Payments are processed by ${f.cards ?? "Stripe"}; we never see or store your card number. We do not sell your personal information.`,
        "Our online shop runs on Colophon, which keeps most of our records in Canada. Sign-in details and some stock and sales records are kept in the United States, so information about you may leave your province or country. We share only what each job needs with the companies that help us: Colophon, our payment company, the carrier that delivers your order, and the services that send our emails and texts. Some of them work in the United States or other countries, where local laws apply.",
        "Cookies the shop needs, such as the one that remembers your bag, are always on. We count visits or use advertising cookies only if you say yes, and you can change your mind at any time.",
        "We keep order records for at least six years, because tax offices can ask for them. We keep everything else only as long as we need it.",
        `To see, correct or delete the information we hold about you, or to take back a yes you gave us, ${contact(f)}. We answer within 30 days. If we can't put it right, you can complain to the privacy office where you live.`,
      ].join("\n\n");
    case "terms":
      return [
        sentences(`These terms apply to every order placed with ${f.name || "this shop"}.`,
          "By placing an order you agree that the details you provide are accurate and that you are authorised to use the payment method."),
        "Prices are shown at checkout in the currency you pay in. We may cancel and refund an order if a title is unavailable or a pricing error occurred.",
        sentences(`${f.name || "This shop"} is the seller of everything ordered here, and is responsible for it.`,
          "Our online shop runs on Colophon, which provides the software only and is not part of your purchase."),
        sentences("As far as the law allows, our responsibility for an order is limited to what you paid for it.",
          "None of this limits the rights consumer law gives you where you live."),
        `These terms follow the law of ${f.law || "the province or state where we are based"}.`,
        sentences(`Questions about an order? ${contact(f).replace(/^./, (c) => c.toUpperCase())}.`, f.address && `Our address is ${f.address}.`),
      ].join("\n\n");
    case "accessibility":
      // Optional page. Claims only what the shop software does; the owner adds what their own photos and words do.
      return [
        sentences(`${f.name || "We"} want${f.name ? "s" : ""} everyone to be able to browse and buy from this shop, including people who use a screen reader, a keyboard instead of a mouse, zoom or high-contrast settings.`,
          "We aim to meet the Web Content Accessibility Guidelines (WCAG) 2.1 at level AA."),
        `The shop's pages work with a keyboard, describe their buttons and links to screen readers, keep text readable when you zoom in, and respect a reduced-motion setting. ${f.cards === "Square" ? "Card payments are taken on Square's own secure page, and Square publishes its own accessibility commitment." : "Checkout is run by Stripe, which publishes its own accessibility commitment."}`,
        "Some photos and older descriptions may not yet have full text alternatives. We add them as we go.",
        `If anything here is hard to use, or you need information in another format, ${contact(f)} and we will help you place your order another way.`,
      ].join("\n\n");
  }
}

/** The starter only fills an empty policy: saved words (anything but blank space) are always kept as they are. */
export const withStarter = (current: string | undefined, key: PolicyKey, f: StarterFacts) =>
  clean(current) ? (current as string) : starterPolicy(key, f);
