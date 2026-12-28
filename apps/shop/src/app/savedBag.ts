// What a bag line sends to the server and what is kept of it for "You left something in your bag", so an extra, a file,
// a chosen amount or a rhythm is never lost on one of the ways through checkout.
import { repriceCart, sanitizeCart, type CartItem } from "./CartContext";
import { smallPhotoUrl } from "./features/site/photoSources";

/** The shopper's choices on a line. The server checks and prices each one again; labels and prices are never sent. */
export function lineChoices(line: CartItem) {
  return {
    ...(line.addOns?.length ? { addOns: line.addOns.map((addOn) => ({ id: addOn.id, ...(addOn.text ? { text: addOn.text } : {}), ...(addOn.file ? { file: addOn.file } : {}) })) } : {}),
    ...(line.giftCardDetails ? { giftCardDetails: line.giftCardDetails } : {}),
    ...(line.chosenPrice !== undefined ? { chosenPrice: line.chosenPrice } : {}),
    ...(line.earlyPass ? { earlyPass: line.earlyPass } : {}),
    ...(line.repeat ? { repeat: { every: line.repeat } } : {}),
  };
}

/** The bag as saved for the reminder email. A gift card's recipient is someone else's details, so it is never saved. */
export function linesToSave(cart: CartItem[]) {
  return cart.map((line) => ({
    id: line.id,
    variantId: line.variantId || "",
    variantName: line.variantName || "",
    title: line.title,
    price: line.price,
    quantity: line.quantity,
    photoUrl: line.photoUrl || "",
    stripePriceId: line.stripePriceId || "",
    stockLimit: line.stockLimit ?? null,
    shippingProfileId: line.shippingProfileId || "",
    ...(line.addOns?.length ? { addOns: line.addOns } : {}),
    ...(line.chosenPrice !== undefined ? { chosenPrice: line.chosenPrice } : {}),
    ...(line.earlyPass ? { earlyPass: line.earlyPass } : {}),
    ...(line.repeat ? { repeat: line.repeat } : {}),
  }));
}

/**
 * The bag the reminder's link brings back, at today's prices. A gift card can't come back without who it is for, so the
 * ones still in this browser's bag stay as they are.
 */
export function savedLinesToBag(saved: unknown, books: any[], current: CartItem[]): CartItem[] {
  const byId = new Map(books.map((book) => [book.id, book]));
  const lines = (Array.isArray(saved) ? saved : []).map((line: any) => ({
    ...line,
    variantId: line?.variantId || undefined,
    quantity: line?.quantity || line?.qty || 1,
    photoUrl: line?.photoUrl || smallPhotoUrl(byId.get(line?.id)?.photos?.[0]) || "",
    shippingProfileId: line?.shippingProfileId || byId.get(line?.id)?.shippingProfileId || "",
  }));
  return [...repriceCart(sanitizeCart(lines), books).cart, ...current.filter((line) => line.giftCard)];
}
