// The signed-in account inside Studio's preview: a made-up customer with a few orders built from the shop's own products,
// so an owner can design every part of the page without orders of their own, and never sees (or changes) real customer
// data there. Only a real Studio preview gets it: the address says preview=true AND Studio's snapshot is on the window
// (as bookTimePreview.ts). Nothing is read, saved or sent.
import { displayPrice } from "../displayPrice";

export const inAccountPreview = () => typeof window !== "undefined"
  && new URLSearchParams(window.location.search).get("preview") === "true" && Boolean((window as any).__studioPreviewState);
/** `&account=1` opens the sample account without a sign-in (the starter pictures, "See it as a customer"). */
export const wantsSampleAccount = () => inAccountPreview() && new URLSearchParams(window.location.search).get("account") === "1";

export const SAMPLE_USER: any = { uid: "sample-customer", email: "maya@example.com", displayName: "Maya Lindqvist", photoURL: null, getIdToken: async () => "" };
export const SAMPLE_PROFILE = {
  uid: SAMPLE_USER.uid, email: SAMPLE_USER.email, name: SAMPLE_USER.displayName, phone: "",
  defaultAddress: { street: "18 Alder Lane", city: "Halifax", state: "NS", zip: "B3H 2N4", country: "Canada" },
};

/** A gift card, some points, one more address and a trade invoice, so every part of the page can be designed. */
export function sampleHome(now = Date.now()): any {
  const home = { ...SAMPLE_PROFILE.defaultAddress, name: SAMPLE_PROFILE.name, phone: "", unit: "" };
  return {
    saved: [], reviewed: [], trade: null, deliveries: true, birthday: { day: "", offer: "$5 off" },
    addresses: [home, { ...home, name: "Elin Lindqvist", street: "5 Pier Road", unit: "Unit 12", city: "Lunenburg", zip: "B0J 2C0" }],
    giftCards: [{ code: "SMPL-4QKT-9XWR-2MHD", last4: "2MHD", balanceMinor: 2500, expiresOn: "", from: "Elin" }],
    card: { name: SAMPLE_PROFILE.name, visit: new Date(now + 3 * DAY).toISOString(), plan: "Studio club" },
    points: { balance: 140, toNext: 60, rewardMinor: 1000, rewards: [{ code: "THX-SMPL", minor: 1000, until: new Date(now + 90 * DAY).toISOString().slice(0, 10) }] },
  };
}

const DAY = 86400000;
export function sampleOrders(books: any[], now = Date.now()): any[] {
  const shelf = (books || []).filter((b) => b?.title && b.photos?.length);
  if (!shelf.length) return [];
  const at = (days: number) => new Date(now - days * DAY).toISOString();
  const order = (id: string, from: number, picks: [number, number][], extra: any) => {
    const items = picks.filter(([i], n) => n === 0 || i < shelf.length).map(([i, quantity]) => {
      const book = shelf[i % shelf.length];
      return { id: book.id, title: book.title, quantity, price: displayPrice(book) || 24, photoUrl: book.photos[0].url };
    });
    const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
    return {
      id, orderId: id, createdAt: at(from), paidAt: at(from), items, subtotal, shipping: 12, discount: 0, tax: 0, total: subtotal + 12,
      paymentStatus: "paid", paymentMethod: "Stripe", status: "processing",
      customer: { name: SAMPLE_PROFILE.name, email: SAMPLE_USER.email, address: SAMPLE_PROFILE.defaultAddress }, ...extra,
    };
  };
  return [
    order("SMPL-104218", 4, [[0, 1], [1, 2]], { status: "completed", fulfillmentStatus: "shipped", shippedAt: at(2), trackingCarrier: "Canada Post", trackingNumber: "7316004822914", shippingEstimate: { days: "3-5" } }),
    order("SMPL-103977", 16, [[2, 1], [3, 1]], { status: "completed", fulfillmentStatus: "delivered", shippedAt: at(14), deliveredAt: at(9) }),
    order("SMPL-102640", 131, [[4, 1]], { status: "completed", fulfillmentStatus: "delivered", shippedAt: at(130), deliveredAt: at(126) }),
    order("SMPL-101905", 214, [[5, 2]], { status: "completed", fulfillmentStatus: "delivered", shippedAt: at(212), deliveredAt: at(208) }),
  ];
}
