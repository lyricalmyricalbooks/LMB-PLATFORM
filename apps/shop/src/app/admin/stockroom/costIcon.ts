// A small icon for a cost, picked from its category's words, so a list of costs can be scanned: post, print, software, travel…
// Decoration only: the category is always written beside it, and an unknown one gets the receipt.
import { Car, CreditCard, Factory, Gift, Globe, Landmark, Megaphone, Package, Paperclip, ReceiptText, Store, Truck, Users, Wrench, type LucideIcon } from "lucide-react";

const ICONS: Array<[RegExp, LucideIcon]> = [
  [/ship|post|freight|courier|deliver/i, Truck],
  [/packag/i, Package],
  [/rent|studio|utilit/i, Store],
  [/equipment|tool/i, Wrench],
  [/print|production|material|manufactur|making|ingredient/i, Factory],
  [/bank|card|processing|payment fee|interest/i, CreditCard],
  [/software|website|hosting|domain|subscription|internet|phone/i, Globe],
  [/advert|marketing|promo/i, Megaphone],
  [/travel|vehicle|mileage|meal|fuel|parking/i, Car],
  [/fair|event|booth|table|rent|studio/i, Store],
  [/wage|contract|labou?r|salar|artist|author|royalt|fee/i, Users],
  [/tax|licen[cs]e|insurance|legal|account/i, Landmark],
  [/gift|donat/i, Gift],
  [/office|suppl|equipment|tool/i, Paperclip],
];

export const costIcon = (category: unknown): LucideIcon => ICONS.find(([words]) => words.test(String(category || "")))?.[1] || ReceiptText;
