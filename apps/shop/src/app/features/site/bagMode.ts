/** Style › Bag › Where the bag opens › "Its own page": the bag is the page /cart (features/site/BagPage.tsx), not a panel.
 *  On its own so App can ask without loading the bag. */
export const bagIsPage = (d: any): boolean => (d?.storefront?.cartDrawerSide ?? d?.cartDrawerSide) === "page";
