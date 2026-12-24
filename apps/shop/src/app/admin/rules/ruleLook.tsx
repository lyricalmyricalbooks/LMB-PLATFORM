// How each rule looks and reads: its two icons, its colour and its sentence with the parts the owner can change underlined.
import type { ReactNode } from "react";
import { Bell, Clock, Coins, EyeOff, Globe, Hand, Heart, PackageX, Sparkles, StickyNote, Tag, Users } from "lucide-react";
import type { OwnerRules, RuleId } from "../../../shared/ownerRules";
import { MONEY_SIGN, amountText } from "../moneySign";
import { nth } from "./rulesView";

/** "Add a card" inside a sentence; "SMS them" stays. */
const small = (words: string) => (/^[A-Z][a-z]/.test(words) || /^A /.test(words) ? words[0].toLowerCase() + words.slice(1) : words);
/** "CA$200": whole amounts without the cents. */
const amount = (n: number) => `${MONEY_SIGN}${amountText(n).replace(/\.00$/, "")}`;
export const RULE_LOOK: Record<RuleId, { name: string; tint: string; When: typeof Tag; Do: typeof Tag; words: (r: OwnerRules) => ReactNode }> = {
  big: { name: "Big orders", tint: "apricot", When: Coins, Do: Tag, words: (r) => <>When an order is over <mark>{amount(r.big.amount)}</mark>, mark it <mark>{r.big.mark}</mark>{r.big.email && " and email me"}</> },
  first: { name: "First orders", tint: "mint", When: Sparkles, Do: StickyNote, words: (r) => <>When someone orders for the first time, remind me to <mark>{small(r.first.todo)}</mark></> },
  regular: { name: "Regular customers", tint: "lilac", When: Heart, Do: Users, words: (r) => <>When someone buys a <mark>{nth(r.regular.times)}</mark> time, put them in <mark>{r.regular.group}</mark></> },
  soldOut: { name: "Sold out products", tint: "sky", When: PackageX, Do: EyeOff, words: () => <>When a product sells out, hide it until it's back</> },
  late: { name: "Orders waiting too long", tint: "apricot", When: Clock, Do: Bell, words: (r) => <>When an order isn't sent after <mark>{r.late.days === 1 ? "1 day" : `${r.late.days} days`}</mark>, email me</> },
  abroad: { name: "Orders going abroad", tint: "sky", When: Globe, Do: Hand, words: () => <>When an order goes to another country, wait for me to check it</> },
};

