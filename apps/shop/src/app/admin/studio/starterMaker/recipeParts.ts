// Pieces more than one recipe uses.

/** A row of one category's products. `across` is how many sit side by side on a computer (three show two on phones). */
export const row = (title: string, category: string, across = 4) => ({ type: "ProductShowcaseGridSection", settings: { overlayOpacity: 0, grainOpacity: 0, eyebrow: "", title, linkText: `See all ${category.toLowerCase()}`, linkUrl: `/collections/${category.toLowerCase()}`, productSource: "category", productCategory: category, productLimit: 4, productLimitMobile: across === 3 ? 2 : 4, columnsDesktop: across, columnsMobile: 2, imageAspectRatio: "4:5", showCategoryTag: false, showQuickAdd: true, showFormatLine: false } });
