export type BuyBoxTrustInput = {
  price: number;
  stock: number | null | undefined;
  lowStockThreshold?: number;
  shipByDays?: number | null;
  freeShipThreshold?: number | null;
  returnDays?: number | null;
  isDigital?: boolean;
  isPreorder?: boolean;
  releaseDate?: string | null;
};

export type TrustLine = {
  key: string;
  vars?: Record<string, string | number>;
};

export type BuyBoxTrustSummary = {
  stockBadge: { tone: "ok" | "warn" | "info" | "muted"; key: string; vars?: Record<string, string | number> };
  shippingLine: TrustLine;
  freeShipLine: TrustLine | null;
  returnLine: TrustLine | null;
};

/**
 * Builds Baymard-style buy-box transparency indicators (stock urgency,
 * dispatch/delivery expectation, free-shipping threshold progress, and return window).
 */
export function buildBuyBoxTrust(input: BuyBoxTrustInput): BuyBoxTrustSummary {
  const lowThreshold = Math.max(1, Math.floor(Number(input.lowStockThreshold) || 5));
  const stockNum = input.stock === null || input.stock === undefined ? null : Number(input.stock);
  const hasFiniteStock = stockNum !== null && Number.isFinite(stockNum);

  let stockBadge: BuyBoxTrustSummary["stockBadge"];
  if (input.isDigital) {
    stockBadge = { tone: "info", key: "buyBoxInstantDigital" };
  } else if (input.isPreorder) {
    stockBadge = input.releaseDate
      ? { tone: "info", key: "buyBoxPreorderDate", vars: { date: input.releaseDate } }
      : { tone: "info", key: "buyBoxPreorderTba" };
  } else if (hasFiniteStock && stockNum <= 0) {
    stockBadge = { tone: "muted", key: "buyBoxOutOfStock" };
  } else if (hasFiniteStock && stockNum <= lowThreshold) {
    stockBadge = { tone: "warn", key: "buyBoxLowStock", vars: { count: Math.floor(stockNum) } };
  } else {
    stockBadge = { tone: "ok", key: "buyBoxInStock" };
  }

  let shippingLine: TrustLine;
  if (input.isDigital) {
    shippingLine = { key: "buyBoxShipsInstant" };
  } else if (input.isPreorder && input.releaseDate) {
    shippingLine = { key: "buyBoxShipsPreorder", vars: { date: input.releaseDate } };
  } else {
    const days = Math.max(1, Math.floor(Number(input.shipByDays) || 2));
    shippingLine = { key: "buyBoxShipsDays", vars: { days } };
  }

  let freeShipLine: TrustLine | null = null;
  const threshold = Number(input.freeShipThreshold);
  if (!input.isDigital && Number.isFinite(threshold) && threshold > 0) {
    const remaining = Math.max(0, Math.round((threshold - Number(input.price || 0)) * 100) / 100);
    freeShipLine = remaining <= 0
      ? { key: "buyBoxFreeShipQualified" }
      : { key: "buyBoxFreeShipAway", vars: { threshold: threshold.toFixed(2) } };
  }

  let returnLine: TrustLine | null = null;
  if (input.returnDays !== undefined && input.returnDays !== null && Number.isFinite(Number(input.returnDays))) {
    const days = Math.max(0, Math.floor(Number(input.returnDays)));
    returnLine = days > 0
      ? { key: "buyBoxReturnsWindow", vars: { days } }
      : { key: "buyBoxFinalSale" };
  }

  return { stockBadge, shippingLine, freeShipLine, returnLine };
}
