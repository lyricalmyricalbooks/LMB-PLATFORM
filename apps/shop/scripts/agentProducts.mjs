// What agent-commerce.json says about each product: the same page address, price and stock as the shop's own pages.
import { createRequire } from 'node:module';
import { resolveProductRoutes } from '../src/app/features/site/productRouteData.mjs';
import { saleActive, isLive, preorderDate, stockOf, bundleStock, unitPrice, variantSalePrice } from '../src/app/features/site/merchantFeed.mjs';

const { stillComingSoon } = createRequire(import.meta.url)('../functions/shared/launchDay.js');

export function agentProducts(listed, { now }) {
  const byId = new Map(listed.map(book => [book.id, book]));
  return resolveProductRoutes(listed.filter(book => isLive(book, now) && book.isExample !== true)).map(book => {
    const variants = (Array.isArray(book.variants) ? book.variants : []).filter(v => v && v.id && v.notMade !== true);
    const copies = book.bundleItems?.length ? [bundleStock(book, id => byId.get(id))]
      : variants.length ? variants.map(v => stockOf(book, v.id)) : [stockOf(book)];
    // A product sold in editions is charged an edition's price, so it is listed "from" the cheapest one (displayPrice).
    const editions = variants.map(v => variantSalePrice(book, v, now) ?? unitPrice(book, v, now)).filter(n => Number.isFinite(n) && n >= 0);
    const price = editions.length ? Math.min(...editions) : saleActive(book, now) ? Number(book.salePrice) : Number(book.price ?? book.retailPrice ?? 0);
    // Coming soon can't be bought yet, whatever is in stock.
    const waiting = stillComingSoon(book, now.getTime());
    return { ...book, price, retailPrice: price, inStock: !waiting && copies.some(n => n > 0), preorder: !waiting && preorderDate(book, now) !== null };
  });
}
