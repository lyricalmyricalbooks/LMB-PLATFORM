import type { FulfillmentSelection } from './FulfillmentMethodPicker';
import { isGiftCardProduct } from './promotions';
import { bogoPercent } from '../../../shared/discountMath';
import { setSavingByLine } from '../../../shared/pickSet';
import { discountCovers } from '../../../shared/discountCovers';

export { bogoPercent };

export type CatalogFulfillmentItem = { id: string; variantId?: string; price: number; quantity: number; format: string; physical: boolean; promoGift?: boolean };
const digitalFormat = /digital|ebook|e-book|epub|pdf|audiobook/i;
const cents = (value: number) => Math.round(Number(value || 0) * 100);
export function catalogFulfillmentItems(cart: Array<{ id: string; variantId?: string; price: number; quantity: number; promoGift?: boolean; addOns?: { price: number }[] }>, books: Map<string, any>): CatalogFulfillmentItem[] | null {
  const items: CatalogFulfillmentItem[] = [];
  for (const item of cart) {
    const book = books.get(item.id);
    if (!book) return null;
    const variant = item.variantId ? (book.variants || []).find((v: any) => v.id === item.variantId) : null;
    if (item.variantId && !variant) return null;
    const format = variant?.format || (digitalFormat.test(String(variant?.name || '')) || /paperback|hardcover|hardback|softcover/i.test(String(variant?.name || '')) ? variant.name : book.format || '');
    // Gift cards are emailed codes: always digital, whatever their editions say (functions/index.js).
    const digital = isGiftCardProduct(book) || variant?.digital === true || variant?.isDigital === true || (!variant && (book.digital === true || book.isDigital === true)) || digitalFormat.test(String(format));
    items.push({ id: item.id, variantId: item.variantId, price: item.price, quantity: item.quantity, format: isGiftCardProduct(book) ? 'Gift card' : format, physical: !digital, ...(item.promoGift === true ? { promoGift: true } : {}), ...(item.addOns?.length ? { addOns: item.addOns } : {}) });
  }
  return items;
}
export function discountedPhysicalSubtotal(items: CatalogFulfillmentItem[], discountAmount: number, discount: any, books: Map<string, any>): number {
  const physicalCents = items.filter(item => item.physical).reduce((sum, item) => sum + cents(item.price) * item.quantity, 0);
  const allCents = items.reduce((sum, item) => sum + cents(item.price) * item.quantity, 0);
  if (!physicalCents || !allCents) return 0;
  const discountCents = Math.max(0, Math.min(cents(discountAmount), allCents));
  if (!discountCents) return physicalCents / 100;
  const selected = (item: CatalogFulfillmentItem) => discountCovers(discount, item.id, books.get(item.id));
  // A free gift's discount pays for the gift line itself (shared/localFulfillment.ts).
  if (discount?.type === 'gift') {
    const gift = items.find(item => item.promoGift === true);
    const giftCents = gift && gift.physical ? cents(gift.price) * gift.quantity : 0;
    return Math.max(0, physicalCents - Math.min(giftCents, discountCents)) / 100;
  }
  // A set's saving belongs to the items in it (shared/pickSet.ts).
  if (discount?.type === 'set') {
    const off = setSavingByLine(discount, items, id => books.get(id));
    const physicalOff = items.reduce((sum, item, i) => sum + (item.physical ? off[i] : 0), 0);
    return Math.max(0, physicalCents - Math.min(physicalOff, discountCents)) / 100;
  }
  const eligible = items.filter(selected);
  if (discount?.type === 'bogo') {
    const getQty = Number(discount.getQuantity) || 1;
    const setSize = (Number(discount.buyQuantity) || 1) + getQty;
    const units = eligible.flatMap(item => Array.from({ length: item.quantity }, () => ({ price: cents(item.price), physical: item.physical })));
    units.sort((a, b) => b.price - a.price);
    const count = Math.floor(units.length / setSize) * getQty;
    const discountedUnits = count ? units.slice(-count) : [];
    const worth = (list: typeof units) => list.reduce((sum, unit) => sum + Math.round(unit.price * bogoPercent(discount.getDiscountValue) / 100), 0);
    const physicalDiscount = worth(discountedUnits.filter(unit => unit.physical)), allDiscount = worth(discountedUnits);
    // With a limit on the offer, the shelf items carry only their share of it (shared/localFulfillment.ts).
    return Math.max(0, physicalCents - (allDiscount > discountCents ? Math.round(discountCents * physicalDiscount / allDiscount) : physicalDiscount)) / 100;
  }
  const eligibleCents = eligible.reduce((sum, item) => sum + cents(item.price) * item.quantity, 0);
  const eligiblePhysicalCents = eligible.filter(item => item.physical).reduce((sum, item) => sum + cents(item.price) * item.quantity, 0);
  const physicalDiscount = eligibleCents ? Math.round(discountCents * eligiblePhysicalCents / eligibleCents) : 0;
  return Math.max(0, physicalCents - physicalDiscount) / 100;
}
export function selectionAfterChange(selection: FulfillmentSelection, previousKey: string, nextKey: string): FulfillmentSelection {
  return previousKey === nextKey ? selection : { ...selection, optionId: '' };
}

