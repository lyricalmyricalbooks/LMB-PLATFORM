// Which language a customer shopped in, when it isn't the shop's own (the order's `locale`, from checkout). Their order
// emails go in it (functions/emailFrench.js emailLanguage, same rule), so the admin tags the order to reply in kind.
import type { ShopLanguage } from "../../shared/shopLanguages";

const NAMES: Record<ShopLanguage, string> = { en: "English", fr: "French", es: "Spanish", de: "German" };
let own: ShopLanguage = "en";
/** The shop's own language, noted when its settings are read (Dashboard): an order in it needs no tag. */
export function noteOwnLanguage(lang: ShopLanguage) { own = lang; }

export const orderLanguage = (order: { locale?: unknown } | null | undefined): ShopLanguage =>
  (/^(fr|es|de)\b/i.exec(String(order?.locale ?? ""))?.[1].toLowerCase() as ShopLanguage | undefined) ?? "en";

/** "Spanish" for an order in a language that isn't the shop's; "" for the rest and for orders that never said. */
export function foreignOrder(order: { locale?: unknown } | null | undefined): { code: string; name: string; hint: string } | null {
  const lang = orderLanguage(order);
  if (!order?.locale || lang === own) return null;
  return { code: lang.toUpperCase(), name: NAMES[lang], hint: `This customer shopped in ${NAMES[lang]}, so their order emails go in ${NAMES[lang]}.` };
}
