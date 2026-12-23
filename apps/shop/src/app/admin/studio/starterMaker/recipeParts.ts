// Pieces more than one recipe uses.

/** A row of one category's products. `across` is how many sit side by side on a computer (three show two on phones); `photo` is
 *  their shape, the same as the shop page's, so square photos of wide things aren't cut at the sides. */
export const row = (title: string, category: string, across = 4, photo = "4:5") => ({ type: "ProductShowcaseGridSection", settings: { overlayOpacity: 0, grainOpacity: 0, eyebrow: "", title, linkText: `See all ${category.toLowerCase()}`, linkUrl: `/collections/${category.toLowerCase()}`, productSource: "category", productCategory: category, productLimit: 4, productLimitMobile: across === 3 ? 2 : 4, columnsDesktop: across, columnsMobile: 2, imageAspectRatio: photo, showCategoryTag: false, showQuickAdd: true, showFormatLine: false } });
