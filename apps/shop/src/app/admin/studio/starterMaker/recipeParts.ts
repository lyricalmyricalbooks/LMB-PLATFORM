// Pieces more than one recipe uses.

/** A row of one category's products. `across` is how many sit side by side on a computer (three show two on phones); `photo` is
 *  their shape, the same as the shop page's, so square photos of wide things aren't cut at the sides. */
export const row = (title: string, category: string, across = 4, photo = "4:5") => ({ type: "ProductShowcaseGridSection", settings: { overlayOpacity: 0, grainOpacity: 0, eyebrow: "", title, linkText: `See all ${category.toLowerCase()}`, linkUrl: `/collections/${category.toLowerCase()}`, productSource: "category", productCategory: category, productLimit: 4, productLimitMobile: across === 3 ? 2 : 4, columnsDesktop: across, columnsMobile: 2, imageAspectRatio: photo, showCategoryTag: false, showQuickAdd: true, showFormatLine: false } });

/** A row of clean products with no frame around it, nearly to the edges of the page (the standard since 23 December 2026). */
export const plainRow = (title: string, linkText: string, linkUrl: string, more: Record<string, unknown>) => ({ type: "ProductShowcaseGridSection", settings: {
  title, eyebrow: "", linkText, linkUrl, overlayOpacity: 0, grainOpacity: 0, imageAspectRatio: "3:4", gridStyle: "plain", showCategoryTag: false, showQuickAdd: false, showFormatLine: false, columnsMobile: 2, ...more } });

/** What every polished starter shares (31 December 2026): one grid from the header to the footer, so every edge lines up, and a product
 *  page, pages and bag without small print nobody reads. A recipe's own settings come after it and win. */
export const POLISHED = { pageGrid: true, pageGridSide: 32, pageGridSidePhone: 16, pageGridGap: 16, pageGridRow: 40, pageGridSpace: 96, pageWidth: "full", pageShowRule: false, pageShowEyebrow: false, pageBodySize: "lg", pageTextWidthPx: 640, showPdpTaxNote: false, pdpShowStock: false, showFooterDividers: false, cartDrawerShowCheckoutArrow: false, cartDrawerShowDeliveryNote: false } as const;
