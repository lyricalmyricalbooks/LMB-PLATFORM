// The one id a product (or one of its editions) has in every product file the shop publishes (merchantFeed.mjs) and in
// what ad codes send (adPixels.ts). Ad companies match the two, so they can never be worked out twice.
export const feedItemId = (productId, variantId) => (variantId ? `${productId}_${variantId}` : String(productId)).slice(0, 50);
