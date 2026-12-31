// Settings another choice has taken over (26 December 2026). A layout can decide something itself: one grid for the whole
// page sets the widths, details in sections have no tabs to put in order. The setting then changed nothing and looked
// broken. The designer now says in one line what decides it, and offers the way back where there is one. Found by trying every
// setting on the Denim starter (`AUDIT_STARTER` in scripts/studio-control-audit.mjs). Switches that a setting waits for
// are styleSchema.ts › NEEDS. Pure.
import { FOOTER_SHAPES } from "../../features/site/footerShapes";
import { headerLayout, HEADER_SHAPES } from "../../features/site/headerLayout";
type Way = { key: string; value: any; label: string };
export type Quiet = { id: string; say: string; way?: Way };
type Rule = { id: string; match: RegExp; when: (v: (key: string) => any) => boolean; say: string; way?: Way };

/** Header layouts that put the logo in a place of their own (StoreHeader). */
const LOGO_PLACED = ["split", "rail", "centered", "market", ...HEADER_SHAPES];
const classic = (v: (key: string) => any) => headerLayout({ headerLayout: v("headerLayout"), catalogLayoutStyle: v("catalogLayoutStyle") }) === "classic";
/** What columns over a bar need and the six shaped footers place themselves. */
const FOOTER_PLACED = /^(footer(Layout|Columns|NavigationLayout|BarPaddingY|LinksAlign|GroupHeadingsAccent|AccentColor|AccentLineWidth|Brand(Align|VAlign|CenterMobile)|SocialPlace|SocialBoxes|SocialHoverColor|NameFit|LinksSpace|SignupSize|SignupBox|SignupBoxBg|BigName|CardRadius|Drawing\w*)|showFooter(AccentLine|Dividers|BrandDivider|LegalHeading))$/;
const shaped = (v: (key: string) => any) => HEADER_SHAPES.includes(v("headerLayout"));
const LOGO_SAY = "Your header's layout decides where the logo goes. Pick another layout to move it.";
const LINKS_SAY = "Your header's layout decides where the links go. Pick another layout to move them.";
const RULES: Rule[] = [
  { id: "logo-words", match: /^logoHeight$/, when: v => !v("logoUrl"), say: "This sizes a logo picture. Your name is in words, so nothing changes until you add a picture." },
  { id: "logo-photo", match: /^logoColor$/, when: v => v("transparentHeader") === true, say: "While the header lies over a photo, your name takes the colour of the photo's words. This colour shows once shoppers scroll, and on every other page." },
  { id: "page-grid", match: /^(fullWidth|contentWidthMode|contentSideMargin|containerWidth|catalogGridGap)$/, when: v => v("pageGrid") === true,
    say: "“One grid for the whole page” sets the widths and gaps now.", way: { key: "pageGrid", value: false, label: "Turn the one grid off" } },
  { id: "width-margins", match: /^containerWidth$/, when: v => v("contentWidthMode") === "margins" && v("fullWidth") !== true,
    say: "Your pages are set by their side margins now.", way: { key: "contentWidthMode", value: "fixed", label: "Use a set width" } },
  { id: "details-sections", match: /^(pdpShowDetailIcons|pdpTabOrder\d|pdpDetailsPlacement|showPdpPolicyTab)$/, when: v => v("productDetailsLayout") === "sections",
    say: "This is for details in tabs. Yours are in sections, one under another.", way: { key: "productDetailsLayout", value: "tabs", label: "Use tabs" } },
  { id: "title-exact", match: /^productTitleSize$/, when: v => Number(v("pdpTitleSize")) > 0,
    say: "The title has an exact size now.", way: { key: "pdpTitleSize", value: 0, label: "Use this size instead" } },
  { id: "photo-caption", match: /^pdpShowCaption$/, when: v => !!v("productImageLayout") && v("productImageLayout") !== "slider",
    say: "The caption shows when photos change in one place. Yours all show at once.", way: { key: "productImageLayout", value: "slider", label: "Show one photo at a time" } },
  { id: "photo-grow-all", match: /^productImageHoverScale$/, when: v => !!v("productImageLayout") && v("productImageLayout") !== "slider", say: "This is for photos that change in one place. “Zoom follows the mouse” works with yours.", way: { key: "productImageLayout", value: "slider", label: "Show one photo at a time" } },
  { id: "photo-grow", match: /^productImageHoverScale$/, when: v => v("showPdpMagnifier") === true, say: "“Zoom follows the mouse” is on and does this instead.", way: { key: "showPdpMagnifier", value: false, label: "Turn that off" } },
  { id: "tag-off", match: /^pdpTagStyle$/, when: v => v("pdpShowTag") === false, say: "The category tag is off, so there is nothing to style.", way: { key: "pdpShowTag", value: true, label: "Show the tag" } },
  { id: "phone-tabs", match: /^mobileNavTabSize$/, when: v => ["menu", "icon"].includes(v("mobileNavStyle")),
    say: "This sizes the tabs across the top. Your phone menu opens from a button.", way: { key: "mobileNavStyle", value: "tabs", label: "Use tabs" } },
  { id: "bag-page", match: /^cartDrawer(Width|BackdropColor|BackdropBlur)$/, when: v => v("cartDrawerSide") === "page",
    say: "This is for a bag that slides in. Yours is a page of its own.", way: { key: "cartDrawerSide", value: "right", label: "Slide it in" } },
  { id: "missing-photo", match: /^notFoundDesign$/, when: v => v("page404")?.pagePhotoPlace === "behind" && !!v("page404")?.pagePhotoUrl,
    say: "A photo fills this page, so the words stay large on top of it. Take the photo away to pick a design." },
  { id: "missing-drawing", match: /^notFoundDrawing$/, when: v => v("page404")?.pagePhotoPlace === "behind" && !!v("page404")?.pagePhotoUrl,
    say: "A photo fills this page, so your drawing stays out of it. Take the photo away to show the drawing." },
  { id: "footer-drawing", match: /^footerDrawing(Size|Place)?$/, when: v => !!v("footerPhotoUrl"),
    say: "A photo lies behind your footer, so your drawing stays out of it.", way: { key: "footerPhotoUrl", value: "", label: "Take the photo away" } },
  { id: "header-own", match: /^(navPlacement|navCentred|logoPosition|phoneNameSide)$/, when: v => v("headerLayout") === "own",
    say: "You placed the header's pieces yourself. Click the header, then Layout, to move this one." },
  // The six headers of 30 December 2026 (site/headerShapes.ts) place everything themselves, and each has one or two settings of its own.
  { id: "name-wide", match: /^headerName(Width|HomeOnly)$/, when: v => v("headerLayout") !== "giant", say: "This is for the “Edge to edge” header. Click the header, then Layout, to pick it." },
  { id: "own-colours", match: /^headerCategoryColours$/, when: v => !["boxes", "tabs"].includes(v("headerLayout")), say: "This is for the “Boxes” and “Tabs” headers. Click the header, then Layout, to pick one." },
  { id: "bar-look", match: /^headerBarLook$/, when: v => v("headerLayout") !== "dock", say: "This is for the “Bottom bar” header. Click the header, then Layout, to pick it." },
  { id: "board-hours", match: /^showHeaderHours$/, when: v => v("headerLayout") !== "notice", say: "This is for the “Noticeboard” header. Click the header, then Layout, to pick it." },
  { id: "shape-phone", match: /^mobileNav(Style|TabSize)$/, when: shaped, say: "Your header's layout has its own phone menu. Pick another layout to use this." },
  { id: "shape-second-row", match: /^showSecondaryNavigation$/, when: shaped, say: "Your header's layout shows every link together, the small row's too. Pick another layout for a row of its own." },
  { id: "shape-floating", match: /^headerFloating$/, when: shaped, say: "Your header's layout decides how it sits on the page. For pieces that float, pick “Islands”." },
  { id: "shape-photo", match: /^transparentHeader$/, when: v => shaped(v) && v("headerLayout") !== "dock", say: "Your header's layout stays above the opening photo. Pick another layout to lay it over the photo." },
  { id: "classic-name", match: /^wordmark/, when: classic, say: "The Classic header shows your name as one large line. Pick another layout to use these at the top of your pages." },
  { id: "classic-header", match: /^(cartLabel|navPlacement|navCentred|navShopLink|headerActionsAsWords|phoneHeaderBagOnly)$/, when: classic,
    say: "The Classic header has its own row of links and its own bag. Pick another layout to use this." },
  { id: "logo-placed", match: /^logoPosition$/, when: v => LOGO_PLACED.includes(v("headerLayout")), say: LOGO_SAY },
  { id: "logo-placed", match: /^phoneNameSide$/, when: v => ["rail", "market", ...HEADER_SHAPES].includes(v("headerLayout")), say: LOGO_SAY },
  { id: "name-side", match: /^phoneNameSide$/, when: v => !LOGO_PLACED.includes(v("headerLayout")) && v("logoPosition") !== "center",
    say: "This is for a header with the logo in the middle. Yours is at the side." },
  { id: "footer-logo-side", match: /^(footerBrandVAlign|footerBrandCenterMobile)$/, when: v => v("footerBrandAlign") === "start",
    say: "This is for a logo in the middle of the footer. Yours is at the side.", way: { key: "footerBrandAlign", value: "center", label: "Put it in the middle" } },
  { id: "links-placed", match: /^navPlacement$/, when: v => LOGO_PLACED.includes(v("headerLayout")) || (v("navAroundLogo") === true && v("logoPosition") === "center"),
    say: LINKS_SAY },
  { id: "links-placed", match: /^navCentred$/, when: v => ["split", "centered", ...HEADER_SHAPES].includes(v("headerLayout")), say: LINKS_SAY },
  { id: "links-middle", match: /^navCentred$/, when: v => !!v("logoPosition") && v("logoPosition") !== "left", say: "This needs the logo on the left.", way: { key: "logoPosition", value: "left", label: "Put it on the left" } },
  { id: "links-fit", match: /^navLineMode$/, when: () => true, say: "You see this only when the links are too many for one line." },
  // Settings that always need a moment the preview may not be showing.
  { id: "link-current", match: /^navLinkActiveColor$/, when: () => true, say: "You see this on the page a link goes to, not on the home page." },
  { id: "after-looking", match: /^showRecentlyViewed$/, when: () => true, say: "Shoppers see this row once they have looked at a product." },
  { id: "inside-shop-menu", match: /^navFlatSubcategories$/, when: v => v("navShopLink") === "menu", say: "Your categories are inside the Shop menu, so they have no drop-downs of their own." },
  { id: "no-inner-lists", match: /^(navDropdownHideAll|navFlatSubcategories)$/, when: v => v("navShopLink") !== "menu" && Array.isArray(v("categories")) && !v("categories").some((c: any) => c?.parentId),
    say: "This is for categories with smaller categories inside. Yours have none yet." },
  { id: "not-on-home", match: /^hideNewsletter$/, when: v => !["card", "signup", "sides", "boxes", "tiles", "ticket", "moving"].includes(v("footerDesign")) && v("footerSignup") !== true, say: "This box is above the footer on the shop page and your category pages." },
  { id: "bag-full", match: /^cartDrawerWidth$/, when: v => ["full", "middle", "bottom", "corner"].includes(v("cartDrawerSide")), say: "This is for a bag beside the page. Yours opens another way.", way: { key: "cartDrawerSide", value: "right", label: "Slide it in" } },
  { id: "corners-all", match: /^cardRadius$/, when: v => !!v("siteCorners") || !!v("radiusScale"), say: "“Corners” for the whole website decides this now. Choose Off there to set cards on their own." },
  { id: "cards-no-box", match: /^cardRadius$/, when: v => !!v("productCardStyle") && v("productCardStyle") !== "card", say: "This rounds the box around a product card. Yours have no box." },
  { id: "page-of-parts", match: /^page(?!Grid|404)[A-Z]/, when: v => v("onPageOfParts") === true,
    say: "This page is made of parts, and each has its own look. This changes pages of plain words, such as your policies." },
  { id: "few-products", match: /^productColumnsDesktop$/, when: v => v("fitFewProducts") !== false && v("productsShown") > 0 && v("productsShown") <= 3 && Number(v("productColumnsDesktop") || 4) > v("productsShown"),
    say: "With three products or fewer, bigger cards share the width. This counts once you have more.", way: { key: "fitFewProducts", value: false, label: "Turn bigger cards off" } },
  { id: "enough-products", match: /^fitFewProducts$/, when: v => v("productsShown") > 3, say: "You see this when your shop has three products or fewer." },
  { id: "shop-list", match: /^catalogGridGap$/, when: v => v("shopPageLayout") === "list",
    say: "Your shop page is a list, one product per row, so there is no gap between cards.", way: { key: "shopPageLayout", value: "", label: "Show a grid" } },
  { id: "shop-ruled", match: /^catalogGridGap$/, when: v => v("shopPageLayout") === "ruled",
    say: "Your products share thin lines, so there is no gap between them.", way: { key: "shopPageLayout", value: "", label: "Use a plain grid" } },
  { id: "shop-wall", match: /^(catalogGridGap|imageAspectRatio)$/, when: v => v("shopPageLayout") === "wall",
    say: "On the wall your photos fill joined cells, so they have no space or shape of their own.", way: { key: "shopPageLayout", value: "", label: "Use a plain grid" } },
  { id: "only-wall", match: /^shopWall/, when: v => v("shopPageLayout") !== "wall", say: "This is for the Wall layout of your shop page.", way: { key: "shopPageLayout", value: "wall", label: "Use the wall" } },
  { id: "shop-own-rows", match: /^(catalogGridGap|productColumns(Desktop|Mobile))$/, when: v => ["band", "rows", "line", "halves"].includes(v("shopPageLayout")),
    say: "Your shop page's layout decides how the products stand side by side.", way: { key: "shopPageLayout", value: "", label: "Use a plain grid" } },
  { id: "only-joined", match: /^shopFilterBarPick/, when: v => v("shopFilterBarLook") !== "joined", say: "This is for the joined row.", way: { key: "shopFilterBarLook", value: "joined", label: "Use the joined row" } },
  { id: "only-joined", match: /^shopFilterBarBorderColor$/, when: v => v("shopFilterBarLook") === "joined", say: "The joined row uses the colour of your words for its lines." },
  { id: "name-last", match: /^footerNameLast$/, when: v => v("footerDesign") !== "wordmark", say: "This is for the Big name footer.", way: { key: "footerDesign", value: "wordmark", label: "Use Big name" } },
  // The six footers of 30 December 2026 (site/footerShapes.ts) place everything themselves, and some have settings of their own.
  { id: "footer-picture", match: /^footerPictureSide$/, when: v => v("footerDesign") !== "picture", say: "This is for the “Picture beside” footer.", way: { key: "footerDesign", value: "picture", label: "Use Picture beside" } },
  { id: "footer-paper", match: /^footerPaperColor$/, when: v => v("footerDesign") !== "ticket", say: "This is for the “Ticket” footer.", way: { key: "footerDesign", value: "ticket", label: "Use Ticket" } },
  { id: "footer-moving", match: /^footerMovingSpeed$/, when: v => v("footerDesign") !== "moving", say: "This is for the “Moving line” footer.", way: { key: "footerDesign", value: "moving", label: "Use Moving line" } },
  { id: "footer-shape", match: FOOTER_PLACED, when: v => FOOTER_SHAPES.includes(v("footerDesign")), say: "Your footer's layout decides this itself. Pick another layout to use it.", way: { key: "footerDesign", value: "", label: "Use Columns" } },
  { id: "footer-photo-inside", match: /^footerPhotoShade$/, when: v => ["tiles", "picture"].includes(v("footerDesign")), say: "Your photo has a place of its own in this footer, so no colour lies over it." },
  { id: "boxes-lines", match: /^hideHeaderLine$/, when: v => v("headerLayout") === "boxes", say: "The “Boxes” header is made of its lines, so they stay. Their colour is yours to pick." },
  { id: "no-header-line", match: /^headerLineColor$/, when: v => v("hideHeaderLine") === true && v("headerLayout") !== "boxes", say: "The line is left out now.", way: { key: "hideHeaderLine", value: false, label: "Show the line" } },
  { id: "riso-only", match: /^risoGrain$/, when: v => v("themeStyle") !== "riso", say: "Only the Riso Press template draws this texture." },
  { id: "groups-own", match: /^footerGroupHeadingsAccent$/, when: v => !!v("footerHeadingColor"),
    say: "The headings have a colour of their own now.", way: { key: "footerHeadingColor", value: undefined, label: "Use the accent instead" } },
];

/** What decides `key` right now in place of the setting itself, or null when the setting works. */
export function quietSetting(key: string, design: any): Quiet | null {
  const read = (k: string) => design?.[k] ?? design?.storefront?.[k];
  const rule = RULES.find(r => r.match.test(key) && r.when(read));
  return rule ? { id: rule.id, say: rule.say, ...(rule.way && { way: rule.way }) } : null;
}
/** A note that fits several settings of one list is said once, beside the first of them (drawn in a <style> by the designer). */
export const QUIET_ONCE_CSS = [...new Set(RULES.map(r => r.id))].map(id => [`.studio-field[data-quiet="${id}"] ~ .studio-field[data-quiet="${id}"] [data-quiet-note]`,
  `.studio-style-page :has([data-quiet="${id}"]) ~ * [data-quiet-note="${id}"]`, `.studio-found-field:has([data-quiet="${id}"]) ~ .studio-found-field [data-quiet-note="${id}"]`].join(",")).join(",") + "{display:none}";
/** Every setting a way back writes: each must be a real setting (quietSettings.test.ts). */
export const QUIET_WAYS = RULES.flatMap(r => (r.way ? [r.way] : []));
