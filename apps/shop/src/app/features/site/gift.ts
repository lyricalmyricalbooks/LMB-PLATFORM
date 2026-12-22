// Style › Checkout › "This is a gift" tick (off by default). A ticked order carries `gift` and an
// optional `giftMessage`; the packing slip prints the message and no prices go in the parcel.
export const GIFT_MESSAGE_MAX = 500;

export function giftBoxOn(design: any): boolean {
  return design?.showGiftOption === true;
}

/** The fields a checkout adds to its order: nothing unless the box is on, shown and ticked. */
export function giftFields(on: boolean, ticked: boolean, message: string): { gift?: true; giftMessage?: string } {
  if (!on || !ticked) return {};
  const text = String(message ?? "").trim().slice(0, GIFT_MESSAGE_MAX);
  return { gift: true, ...(text ? { giftMessage: text } : {}) };
}
