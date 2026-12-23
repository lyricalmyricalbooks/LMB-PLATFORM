// The product page's built-in parts as sections (features/site/pageParts.ts). BookDetail.tsx draws each part with the
// product, the shopper's choices and the bag it already holds, and hands the finished pieces over here; the section list
// (sectionRender.tsx) then places them among the page's own sections. On any other page these render nothing.
import { createContext, useContext, type ReactNode } from "react";
import type { ProductPartType, ShopPartType } from "../features/site/pageParts";

export type ProductPartNodes = Partial<Record<ProductPartType | ShopPartType, ReactNode>>;
export const ProductPartsContext = createContext<ProductPartNodes>({});

/** True when the part has something to show for this product (no reviews yet, nothing else to recommend… = nothing). */
export const hasPart = (nodes: ProductPartNodes, type: string) => {
  const node = nodes[type as ProductPartType | ShopPartType];
  return node !== undefined && node !== null && node !== false;
};

const part = (type: ProductPartType | ShopPartType) => function ProductPart() { return <>{useContext(ProductPartsContext)[type] ?? null}</>; };

export const ProductMainSection = part("ProductMainSection");
export const ProductRelatedSection = part("ProductRelatedSection");
export const ProductReviewsSection = part("ProductReviewsSection");
export const ProductRecentSection = part("ProductRecentSection");
/** The shop page's products, with their title and filters (MainSite.tsx draws them). */
export const ShopMainSection = part("ShopMainSection");
