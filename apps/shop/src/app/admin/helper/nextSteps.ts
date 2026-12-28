// What usually comes after a job, as up to three buttons under it (25 December 2026, part 4 of "Make the Helper super
// useful"). A button opens a card filled in here, by rule, so it asks no AI, and nothing happens before the owner's yes
// on that card. `checks`: the card's own look at the shop first (finish.ts), so a step that would only say "you can't"
// (no readers yet, nothing connected to post on, nobody saved it) is never offered. chat.ts runs that and keeps the rest.
import { money } from "../overview/OverviewParts";
import { shopDate } from "../../../shared/preorder";
import type { FeatureId } from "../../../shared/featureSwitches";
import type { HelperChange, HelperFinish, HelperLine } from "../shopHelper";

export type NextStep = {
  label: string;
  /** "open": a card the owner finishes. "propose": a change with old and new. Both are written by rule. */
  op?: "open" | "propose"; request?: Record<string, unknown>;
  /** Plain words the chat answers from the shop's own records. */
  say?: string;
};
export type Offer = NextStep & { /** Left out while the platform has this off. */ needs?: FeatureId; checks?: { run: string; args: Record<string, unknown> } };
/** Most that show, so they stay one short row. */
export const MOST_STEPS = 3;

const post = (product: string, words: string): Offer => ({ label: "Post about it", needs: "social", op: "open", request: { action: "social.draft", product, words }, checks: { run: "socialPost", args: { bookId: product, caption: words, where: [], sendAt: "" } } });
const letter = (label: string, subject: string, body: string, products: string[] = []): Offer => ({ label, needs: "newsletter", op: "open", request: { action: "newsletter.draft", subject, body, products: products.slice(0, 3) }, checks: { run: "sendNewsletter", args: { subject, body, itemIds: [], sendAt: "" } } });
const row = (title: string, products: string[]): Offer => ({ label: products.length === 1 ? "Put it on the home page" : "Put them on the home page", op: "propose", request: { action: "site.products", title, products: products.slice(0, 24), where: "top" } });
const bar = (words: string, to = ""): Offer => ({ label: "Say it at the top of your website", op: "propose", request: { action: "site.announcement", words, ...(to ? { to } : {}) } });
const savers = (product: string, was: number): Offer => ({ label: "Tell people who saved it", needs: "wishlist", op: "open", request: { action: "product.tell_savers", product, was }, checks: { run: "tellSavers", args: { id: product, was } } });

const lastDay = (at: unknown) => { const on = at ? new Date(String(at)) : null; return on && !Number.isNaN(on.getTime()) ? shopDate(on) : ""; };
/** A day someone reads: "Sunday, January 4". */
const dayWords = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString("en-CA", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" });
const num = (v: unknown) => (v === null || v === "" || v === undefined ? NaN : Number(v));
const productsOf = (lines: HelperLine[]) => [...new Map(lines.filter((l) => l.productId).map((l) => [l.productId, l.product])).entries()];

/** After a change was made. */
export function afterChange(change: HelperChange): Offer[] {
  if (change.status !== "done" && change.status !== "partly") return [];
  const all = productsOf(change.changes), ids = all.map(([id]) => id), [first] = all;
  const of = (field: string) => change.changes.filter((l) => l.field === field);
  if (change.action === "sale.start") {
    const until = lastDay(of("saleEndsAt")[0]?.to), ends = until ? ` It ends on ${dayWords(until)}.` : "";
    const starts = of("saleStartsAt")[0]?.to;
    // Not on yet: telling people today would send them to the old price.
    if (starts && Date.parse(String(starts)) > Date.now()) return [];
    if (all.length !== 1) return all.length ? [letter("Tell your mailing list", "Our sale is on", `Our sale is on, with ${all.length} things at a lower price.${ends}`, ids), bar("Our sale is on", until), row("On sale now", ids)] : [];
    // One with sizes keeps each size's own price, so no figure is claimed for it.
    const sizes = of("salePrice").some((l) => l.variantId), price = num(of("salePrice")[0]?.to), says = `${first[1]} is on sale${!sizes && price > 0 ? ` for ${money(price)}` : ""}.${ends}`;
    return [post(first[0], says), letter("Tell your mailing list", `${first[1]} is on sale`, says, ids), row("On sale now", ids)];
  }
  if (change.action === "product.update" && all.length === 1) {
    const price = of("retailPrice")[0], from = num(price?.from), to = num(price?.to);
    if (to > 0 && from > to) return [savers(first[0], from), post(first[0], `${first[1]} is now ${money(to)}, down from ${money(from)}.`), row("Now for less", ids)];
    const stock = of("stockLevel").find((l) => !l.variantId);
    if (stock && num(stock.from) <= 0 && num(stock.to) > 0) return [post(first[0], `${first[1]} is back in stock.`), row("Back in stock", ids)];
    return [];
  }
  if (change.action === "product.launch" && all.length) {
    const on = lastDay(of("launchAt")[0]?.to);
    if (!on) return [];
    const what = all.length === 1 ? first[1] : `${all.length} new things`, says = `${what} ${all.length === 1 ? "goes" : "go"} on sale on ${dayWords(on)}.`;
    return [
      letter("Tell your mailing list", `Coming on ${dayWords(on)}`, says, ids),
      ...(all.length === 1 ? [post(first[0], says)] : []),
      bar(says, on),
      ...(all.length === 1 ? [{ label: "Feature on your link page", needs: "linkpage" as FeatureId, op: "propose" as const, request: { action: "linkpage.feature", product: first[0] } }] : []),
    ];
  }
  if (change.action === "sale.end") {
    return [{ label: "What’s on sale now?", say: "What’s on sale?" }, { label: "Plan a sale", say: "Plan a sale" }];
  }
  if (change.action === "linkpage.switch") {
    const turnedOn = change.changes.some((l) => l.field === "linkPage" && (l.to as any)?.on === true);
    return turnedOn ? [{ label: "Check your link page", say: "How’s my link page doing?" }] : [];
  }
  if (change.action === "linkpage.feature" || change.action === "linkpage.card_add") {
    return [{ label: "Check your link page", say: "How’s my link page doing?" }];
  }
  if (change.action === "rule.add") {
    return [{ label: "See what I remember", say: "What do you remember?" }];
  }
  if (change.action === "redirect.add") {
    return [{ label: "Check broken links", say: "Which links lead nowhere?" }];
  }
  if (change.action === "discount.disable_expired") {
    return [{ label: "See active codes", say: "What discount codes are active?" }];
  }
  const { type, data } = change.make || { type: "", data: {} as Record<string, any> };
  if (type === "discount" && data.code) {
    // A code for later is told about later.
    if (data.startDate && String(data.startDate).slice(0, 10) > shopDate(new Date())) return [];
    const until = data.expiryDate ? String(data.expiryDate).slice(0, 10) : "", off = data.type === "fixed" ? money(Number(data.value)) : `${Number(data.value)}%`;
    const says = `Use the code ${data.code} for ${off} off`;
    return [letter("Tell your mailing list", `${off} off for you`, `${says} at checkout.${until ? ` It works until ${dayWords(until)}.` : ""}`), bar(says, until)];
  }
  if (type === "product") return [{ label: "Publish it", op: "open", request: { action: "product.publish", product: `helper-${change.id}` }, checks: { run: "publishProduct", args: { id: `helper-${change.id}` } } }];
  if (type === "post" && data.title) return [{ label: "Publish it", needs: "blog", op: "open", request: { action: "post.publish", post: String(data.title) } }];
  return [];
}

/** After something the owner's own page did for the chat (finish.ts). `title`: what it was about, where the card says. */
export function afterFinish(finish: HelperFinish, rows: [string, string][] = []): Offer[] {
  if (finish.status !== "done") return [];
  const id = String(finish.args.id || ""), named = (label: string) => rows.find(([l]) => l === label)?.[1] || "";
  if (finish.run === "publishProduct" && id) {
    const name = named("Product");
    return name ? [post(id, `New in the shop: ${name}.`), letter("Tell your mailing list", `New: ${name}`, `${name} is new in the shop.`, [id]), row("New in the shop", [id])] : [row("New in the shop", [id])];
  }
  if (finish.run === "send") return [{ label: "What else is there to ship?", say: "What do I need to ship?" }];
  return [];
}
