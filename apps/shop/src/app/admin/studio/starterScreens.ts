// The screen list (starter playbook, part 1, 1 December 2026): every screen a shopper can reach on a starter website,
// and how to reach it in the preview shop. A starter is only finished when each screen here is drawn, built and checked
// on computer and phone (plan https://claude.ai/artifact/Mthn75yNavnPxC392tvM8u). `scripts/starter-check.mjs` walks
// this list for every starter; `starterScreens.test.ts` keeps it complete.
//
// How a screen is reached: `steps` run in order on the preview shop (demo.html), then the screen counts as shown when
// `shows` is on screen. A step names a button by its words in Text & labels (`label`, the copy key, so the check
// follows the shop's own wording), by its Studio region (`region`), or opens a page (`go`). Special pages:
//   "product"          the first product on the shop page
//   "product-options"  the first product whose card says "Choose options"
//   "product-sold-out" the first product whose card says it is sold out (each starter's sample shop has one)
//   "category"         the first category button on the shop page
//   "product-colour-photos"  the first sample product with photos for each colour (sizes and colours plan step 10)
//   "product-not-made"       the first sample product with a combination not made, opened on a colour that lacks it
//   "product-launch"         the sample product launching soon (products round two, step 17)
//   "product-limit"          the sample product with a limit per order (same step)
// A screen that the preview shop can't reach yet carries `pending` with the plan part that makes it reachable; the
// check lists those instead of failing, and the test makes sure each one names its part.
import type { StarterKind } from "./starterDesign";

export type ScreenGroup = "Shop pages" | "Bag and buying" | "Frame" | "Pages and sign-ups" | "Account" | "Services and extras" | "Feature it shows off";

/** `opened`: what the last clicked button opens (its `aria-controls` panel, else a pop-up), for menus and panels drawn in place. */
export type ScreenTarget = { label: string } | { region: string } | { dialog: true } | { opened: true } | { css: string };

export type ScreenStep =
  | { go: string }
  /** `inMenu`: on a phone whose header keeps only the bag and the menu, the button is in the menu, opened first. */
  | { click: ScreenTarget; inMenu?: true }
  | { hover: ScreenTarget }
  | { fill: ScreenTarget; text: string }
  | { press: string }
  /** Open a pop-over the way Studio's Page › Pop-overs does (the preview never opens the pop-up on its own). */
  | { open: "popup" | "cookie" };

export type StarterScreen = {
  id: string;
  group: ScreenGroup;
  /** The screen's name in plain words, as the plan and the coverage page show it. */
  name: string;
  /** Shop kinds that have this screen (all three when left out). */
  kinds?: StarterKind[];
  /** Only at this width (a phone menu exists only on phones; a drop-down menu only on computers). */
  size?: "phone" | "desktop";
  /** Only when the starter turns this on (a Style key in its `global` that must not be false). */
  whenOn?: string;
  /** Only when the starter turns this on (a Style key in its `global` that is off unless set, such as the announcement bar). */
  whenSet?: string;
  /** Not when the starter sets one of these Style keys to this value (a header with only a Menu button has no drop-down). */
  unless?: Record<string, string | string[]>;
  /** Only when the starter's sample shop fills this every-page section group (the pop-up). */
  whenGroup?: string;
  /** Only when the shop has a page with this address (Shipping and Build a box are not on every starter). */
  whenPage?: string;
  /** Only when one of the starter's sample products has this (photos per colour, a combination not made). */
  whenSample?: "choicePhotos" | "notMade" | "options" | "details";
  steps: ScreenStep[];
  /** What must be on screen for the screen to count as shown. */
  shows: ScreenTarget;
  /** Not reachable in the preview shop yet: why, and which plan part reaches it. */
  pending?: string;
};

// A custom page (About, Contact, Build a box) draws its sections without a <main> of its own: its first heading shows it.
const PAGE_BODY = "h1, h2";
const SEARCH: ScreenStep[] = [{ go: "/" }, { click: { label: "ariaSearch" }, inMenu: true }];
// The bag opens over the page, or is a page of its own (Studio › Bag › Where the bag opens).
const BAG = '[role="dialog"], dialog[open], .fm-bag-page';
const ADD_ONE: ScreenStep[] = [{ go: "product" }, { click: { label: "addToBagLabel" } }];
// The bag may open by itself after adding: close it before the next step.
const ADD_ONE_CLOSED: ScreenStep[] = [...ADD_ONE, { press: "Escape" }];

export const STARTER_SCREENS: StarterScreen[] = [
  // Shop pages
  { id: "home", group: "Shop pages", name: "Home", steps: [{ go: "/" }], shows: { css: "main" } },
  { id: "shop", group: "Shop pages", name: "Shop (all products)", kinds: ["products", "both"], steps: [{ go: "/collections/all" }], shows: { css: "main" } },
  { id: "category", group: "Shop pages", name: "One category", kinds: ["products", "both"], steps: [{ go: "category" }], shows: { css: "main" } },
  { id: "product", group: "Shop pages", name: "Product page", kinds: ["products", "both"], steps: [{ go: "product" }], shows: { css: "main" } },
  { id: "product-options", group: "Shop pages", name: "Product with many options", kinds: ["products", "both"], steps: [{ go: "product-options" }], shows: { css: "main" } },
  // Sizes and colours (plan step 10): what a shopper sees while choosing.
  { id: "colour-photos", group: "Shop pages", name: "Choosing a colour (the photos change)", kinds: ["products", "both"], whenSample: "choicePhotos", steps: [{ go: "product-colour-photos" }, { click: { css: 'main :is(.fm-pdp-swatch, .fm-pdp-choice-photo)[aria-pressed="false"]' } }], shows: { css: 'main :is(.fm-pdp-swatch, .fm-pdp-choice-photo)[aria-pressed="true"]' } },
  { id: "not-made", group: "Shop pages", name: "A combination that isn't made", kinds: ["products", "both"], whenSample: "notMade", steps: [{ go: "product-not-made" }], shows: { css: 'main .fm-pdp-chip[data-soldout="true"]' } },
  { id: "product-sold-out", group: "Shop pages", name: "Product, sold out", kinds: ["products", "both"], steps: [{ go: "product-sold-out" }], shows: { css: "main" } },
  // Products round two (step 17): what each starter's sample shop shows of the new product features.
  { id: "collection", group: "Shop pages", name: "A collection (New in)", kinds: ["products", "both"], steps: [{ go: "/collections/new-in" }], shows: { css: '[data-collection-page="sample-new-in"]' } },
  { id: "detail-filter", group: "Shop pages", name: "Filtering by a detail (Room, Fit…)", kinds: ["products", "both"], whenOn: "showCatalogControls", whenSample: "details", steps: [{ go: "/collections/all" }, { click: { label: "filterToggle" } }], shows: { css: '[data-option-filter^="d-"],[data-option-filter="finish"]' } },
  { id: "goes-well-with", group: "Shop pages", name: "Goes well with (the row under a product)", kinds: ["products", "both"], steps: [{ go: "product" }], shows: { region: "relatedBooks" } },
  { id: "launch", group: "Shop pages", name: "Launching soon (the countdown and Join the list)", kinds: ["products", "both"], whenOn: "showPdpLaunchCountdown", steps: [{ go: "product-launch" }], shows: { css: "main .fm-pdp-launch-countdown" } },
  { id: "order-limit", group: "Shop pages", name: "Limit per order (the note)", kinds: ["products", "both"], whenOn: "showPdpOrderLimit", steps: [{ go: "product-limit" }], shows: { css: "main .fm-pdp-order-limit" } },
  { id: "search", group: "Shop pages", name: "Search pop-up and results", steps: [...SEARCH, { fill: { region: "searchField" }, text: "a" }], shows: { region: "searchPanel" } },
  { id: "search-empty", group: "Shop pages", name: "Search, nothing found", steps: [...SEARCH, { fill: { region: "searchField" }, text: "zzqxv" }], shows: { region: "searchEmpty" } },
  { id: "missing", group: "Shop pages", name: "Missing page (404)", steps: [{ go: "/no-such-page" }], shows: { region: "notFoundPanel" } },

  // Bag and buying
  { id: "bag", group: "Bag and buying", name: "Bag drawer", kinds: ["products", "both"], steps: [...ADD_ONE_CLOSED, { go: "/" }, { click: { label: "ariaCart" } }], shows: { css: BAG } },
  { id: "bag-address", group: "Bag and buying", name: "Bag page (the /cart address)", kinds: ["products", "both"], steps: [...ADD_ONE_CLOSED, { go: "/cart" }], shows: { css: BAG } },
  { id: "bag-empty", group: "Bag and buying", name: "Empty bag", kinds: ["products", "both"], steps: [{ go: "/" }, { click: { label: "ariaCart" } }, { click: { label: "cartRemoveLabel" } }], shows: { css: BAG } },
  { id: "added", group: "Bag and buying", name: "“Added to bag” message", kinds: ["products", "both"], steps: ADD_ONE, shows: { css: "main" } },
  { id: "bag-sized", group: "Bag and buying", name: "Bag with a size or colour picked", kinds: ["products", "both"], whenSample: "options", steps: [{ go: "product-options" }, { click: { label: "addToBagLabel" } }, { press: "Escape" }, { go: "/" }, { click: { label: "ariaCart" } }], shows: { css: ':is([role="dialog"], .fm-bag-page) .fm-bag-meta' } },
  { id: "checkout", group: "Bag and buying", name: "Checkout: address, delivery, pay", kinds: ["products", "both"], steps: [...ADD_ONE_CLOSED, { go: "/checkout" }], shows: { region: "checkoutForm" } },
  { id: "checkout-empty", group: "Bag and buying", name: "Checkout with an empty bag", kinds: ["products", "both"], steps: [{ go: "/checkout?state=empty&preview=true" }], shows: { region: "checkoutEmpty" } },
  { id: "order-confirmed", group: "Bag and buying", name: "Order confirmed", kinds: ["products", "both"], steps: [{ go: "/checkout?success=true&order_id=sample&preview=true" }], shows: { region: "checkoutSuccess" } },
  { id: "track", group: "Bag and buying", name: "Track an order", steps: [{ go: "/track" }], shows: { region: "trackingForm" } },
  { id: "back-in-stock", group: "Bag and buying", name: "Back-in-stock sign-up", kinds: ["products", "both"], whenOn: "showBackInStock", steps: [{ go: "product-sold-out" }], shows: { css: ".fm-pdp-alert-heading" } },

  // Frame
  { id: "header", group: "Frame", name: "Header on computer", size: "desktop", steps: [{ go: "/" }], shows: { css: "header" } },
  { id: "phone-menu", group: "Frame", name: "Phone menu, open", size: "phone", steps: [{ go: "/" }, { click: { label: "navMenu" } }], shows: { dialog: true } },
  { id: "phone-menu-fold", group: "Frame", name: "Phone menu, sub-categories unfolded", size: "phone", whenSet: "phoneMenuFoldSubs", steps: [{ go: "/" }, { click: { label: "navMenu" } }, { click: { css: ".fm-menu-fold-btn" } }], shows: { css: ".fm-menu-fold-subs" } },
  { id: "filter", group: "Frame", name: "Filter panel", kinds: ["products", "both"], whenOn: "showCatalogControls", steps: [{ go: "/collections/all" }, { click: { label: "filterToggle" } }], shows: { opened: true } },
  { id: "photo", group: "Frame", name: "Photo enlarged", kinds: ["products", "both"], steps: [{ go: "product" }, { click: { label: "ariaEnlargePhoto" } }], shows: { dialog: true } },
  { id: "footer", group: "Frame", name: "Footer", steps: [{ go: "/" }], shows: { region: "footerPanel" } },
  // Boxes, tabs and the noticeboard show the categories themselves, so they have no Shop drop-down (headerShapes.ts shapeLinks).
  { id: "shop-menu", group: "Frame", name: "Shop drop-down menu", size: "desktop", kinds: ["products", "both"], unless: { headerLayout: ["minimal", "boxes", "tabs", "notice"], navShopLink: ["link", "only", "off"] }, steps: [{ go: "/" }, { hover: { label: "navShopLabel" } }], shows: { css: "[data-nav-dropdown-panel]" } },
  { id: "announcement", group: "Frame", name: "Announcement bar", whenSet: "showAnnouncement", steps: [{ go: "/" }], shows: { css: ".fm-announce" } },

  // Pages and sign-ups
  { id: "about", group: "Pages and sign-ups", name: "About", steps: [{ go: "/page/about" }], shows: { css: PAGE_BODY } },
  { id: "contact", group: "Pages and sign-ups", name: "Contact", steps: [{ go: "/page/contact" }], shows: { css: PAGE_BODY } },
  { id: "shipping", group: "Pages and sign-ups", name: "Shipping and returns page", kinds: ["products", "both"], whenPage: "/page/shipping", steps: [{ go: "/page/shipping" }], shows: { css: PAGE_BODY } },
  { id: "cookies", group: "Pages and sign-ups", name: "Cookie bar", steps: [{ go: "/" }, { click: { label: "footerCookieSettings" } }], shows: { region: "cookiePanel" } },
  { id: "signup-popup", group: "Pages and sign-ups", name: "Sign-up pop-up", whenGroup: "overlaySections", steps: [{ go: "/" }, { open: "popup" }], shows: { css: ".fm-popup" } },
  { id: "form-sent", group: "Pages and sign-ups", name: "Contact form sent", whenPage: "/page/contact", steps: [{ go: "/page/contact" }, { fill: { css: 'form input[autocomplete="name"]' }, text: "Sam Lee" }, { fill: { css: 'form input[type="email"]' }, text: "sam@example.org" }, { fill: { css: "form textarea" }, text: "Do you bake on Sundays?" }, { click: { css: 'form button[type="submit"]' } }], shows: { css: '[data-theme-field="successMessage"]' } },
  { id: "form-error", group: "Pages and sign-ups", name: "Contact form error", whenPage: "/page/contact", steps: [{ go: "/page/contact?preview=true&form=error" }, { fill: { css: 'form input[autocomplete="name"]' }, text: "Sam Lee" }, { fill: { css: 'form input[type="email"]' }, text: "sam@example.org" }, { fill: { css: "form textarea" }, text: "Do you bake on Sundays?" }, { click: { css: 'form button[type="submit"]' } }], shows: { css: '[data-theme-field="errorMessage"]' } },

  // Account
  { id: "account", group: "Account", name: "Sign in and my orders", steps: [{ go: "/account" }], shows: { region: "accountIntro" } },
  { id: "wishlist", group: "Account", name: "Wishlist", steps: [{ go: "/wishlist" }], shows: { region: "wishlistHeader" } },
  { id: "quick-view", group: "Account", name: "Quick view", kinds: ["products", "both"], whenOn: "showQuickView", steps: [{ go: "/collections/all" }, { hover: { css: "main article.fm-card" } }, { click: { label: "quickViewButton" } }], shows: { dialog: true } },
  { id: "quick-view-choices", group: "Account", name: "Quick view with sizes and colours", kinds: ["products", "both"], whenOn: "showQuickView", steps: [{ go: "/collections/all" }, { hover: { css: "main article.fm-card[data-choices]" } }, { click: { css: "main article.fm-card[data-choices] .fm-card-quickview" } }], shows: { css: '[role="dialog"] :is(.fm-pdp-chip, .fm-pdp-swatch, .fm-pdp-select)' } },

  // Services and extras (only when the shop has them)
  { id: "book", group: "Services and extras", name: "Book a time", kinds: ["services", "both"], steps: [{ go: "/book" }], shows: { region: "bookingsIntro" } },

  // The existing features a starter shows off
  { id: "build-a-box", group: "Feature it shows off", name: "Build a box", kinds: ["products", "both"], whenPage: "/page/build-a-box", steps: [{ go: "/page/build-a-box" }], shows: { css: PAGE_BODY } },
];

/**
 * Starters whose every screen the full check walks on each pull request (the playbook's stage 6). A starter joins once
 * its screens are drawn and built; the rest are walked only when asked (`SCREENS=all`), as a report.
 */
export const FULLY_CHECKED_STARTERS: string[] = ["starter-spectrum", "starter-roster", "starter-tableau", "starter-duo", "starter-mural", "starter-riso", "starter-larder", "starter-gallery", "juniper-slow-season", "juniper-catalogue", "aurel-editorial", "starter-expedition", "starter-ritual", "starter-residence", "starter-wardrobe", "starter-toolroom", "starter-homeware", "starter-denim", "starter-photobooks"];

/**
 * Screens every starter walks on each pull request, fully checked or not (sizes and colours plan step 10: choosing a
 * colour, a combination not made, quick view with choices, the bag with a size picked).
 */
export const EVERY_STARTER_SCREENS: string[] = ["colour-photos", "not-made", "quick-view-choices", "bag-sized", "collection", "detail-filter", "goes-well-with", "launch", "order-limit"];

/** The screens a starter has for one shop kind and width (pending ones included, so the check can list them). */
export function screensFor(kind: StarterKind, size: "phone" | "desktop", global: Record<string, any> = {}, sections: Record<string, any> = {}, samples: any[] = []): StarterScreen[] {
  return STARTER_SCREENS.filter((s) =>
    (!s.kinds || s.kinds.includes(kind)) &&
    (!s.size || s.size === size) &&
    (!s.whenOn || global[s.whenOn] !== false) &&
    (!s.whenSet || global[s.whenSet] === true) &&
    (!s.unless || !Object.entries(s.unless).some(([k, v]) => [v].flat().includes(global[k]))) &&
    (!s.whenGroup || (Array.isArray(sections[s.whenGroup]) && sections[s.whenGroup].length > 0)) &&
    (!s.whenSample || (Array.isArray(samples) && samples.some((p) => p && p[s.whenSample!] && Object.keys(p[s.whenSample!]).length > 0))));
}
