// Studio › Style › Design scales › Corners & page style › "Pop-ups, menus, search, sign-in, checkout and order pages"
// (`utilityPagesDesign`). The default keeps each page's own look (ruled lines, small capitals, offset shadows).
// "soft" (Larder's Berry Market, Figma "Larder C · Berry Market — every page") turns the search pop-up, the saved
// list, the pop-up, sign-in, checkout, the back-in-stock signup, the order-confirmed and order-tracking pages (and the help page, which shares their look),
// the cookie panel, the filter drawer, the phone menu and the big Shop drop-down (1 December 2026),
// the shop's "nothing matches" box and the missing-product page into the soft look the bag already has (cartDrawerStyle.ts › softBagCss): white cards with a hairline and round
// corners, pill fields and buttons, headings in the heading font in sentence case, small labels in the body font.
//
// CSS only, tokens only: every colour is a theme variable, so all four Larder colour versions (and any shop that
// picks it) follow their palette. Written words never come from here; they stay in Text & labels.
// Each rule starts with `[data-fm-store]:not(#fm-soft)` so it outranks the pages' own class rules (Tailwind,
// templateStyles, checkoutSlipCss, TRACKING_CSS) wherever those are injected; `!important` appears only where the page sets an inline
// style or an `!important` of its own.

import { pageKind, siteKind } from "./pageLook";

const X = "[data-fm-store]:not(#fm-soft)";
const PHONE = "@media (max-width:767px)";
const WIDE = "@media (min-width:768px)";

/** Corners: the soft look's rounded sizes, or square for the quiet look. */
let quiet = false;
const R = (n: number) => (quiet ? "0" : `${n}px`);
const hair = "rgb(var(--border-rgb, var(--fg-rgb)))";
// Set by pickKit before any rule is written.
let card = "", field = "", pill = "", berry = "", outline = "", heading = "", btnR = "0";
const small = "font-family:var(--body-font, inherit);text-transform:none;letter-spacing:0;";

/**
 * "quiet" (Aurel, Slow Season and Catalogue, from their Figma designs): the same pages square and calm instead of round,
 * hairline cards with no shadow, buttons and fields in the shop's own button corners, colours and lettering, headings in
 * the heading font and weight in sentence case. Swaps the building blocks above; every rule below reads them.
 */
function pickKit(kind: "soft" | "quiet" | "open", design?: any) {
  quiet = kind !== "soft";
  // Only "quiet" follows the shop's button corners and heading weight; "open" sets its own sizes and weights below.
  const own = kind === "quiet", capitals = design?.buttonUppercase === true;
  // A shop that picked fully round buttons gets them on these pages too, in every look.
  btnR = own || Number(design?.buttonRadius) >= 100 ? "var(--btn-radius, 0px)" : quiet ? "0" : "999px";
  heading = `font-family:var(--heading-font, inherit);font-weight:${own ? "var(--rp-heading-weight, 400)" : "400"};text-transform:none;letter-spacing:-0.01em;`;
  const base = "display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:48px;";
  card = `background:var(--surface);border:1px solid ${hair};border-radius:${R(24)};box-shadow:none;`;
  field = `background:var(--bg-color);border:1px solid ${hair};border-radius:${btnR};color:rgb(var(--fg-rgb));font:400 15px/1.4 var(--body-font, inherit);text-transform:none;letter-spacing:0;`;
  pill = quiet
    ? `${base}padding:0 24px;border-radius:${btnR};font:500 ${own && !capitals ? 15 : 13}px/1.2 var(--body-font, inherit);text-transform:var(--tpl-btn-case, none);letter-spacing:${own && !capitals ? "0" : ".08em"};`
    : `${base}padding:0 22px;border-radius:999px;font:600 15px/1.2 var(--body-font, inherit);text-transform:none;letter-spacing:0;`;
  berry = quiet
    ? `${pill}background:var(--btn-bg, rgb(var(--fg-rgb)));color:var(--btn-text, var(--bg-color));border:0;`
    : `${pill}background:var(--accent);color:var(--on-accent, #fff);border:0;`;
  outline = quiet
    ? `${pill}background:transparent;color:rgb(var(--fg-rgb));border:1px solid rgb(var(--fg-rgb));`
    : `${pill}background:var(--surface);color:rgb(var(--fg-rgb));border:1px solid ${hair};`;
}

function searchCss(): string {
  const D = `${X} .fm-search-drawer`;
  return [
    `${X} .fm-search-backdrop{background:rgba(var(--fg-rgb), .28);}`,
    `${D}{background:var(--bg-color) !important;box-shadow:0 24px 60px rgba(var(--fg-rgb), .14) !important;border-bottom:0;}`,
    `${WIDE}{${D}{border-radius:0 0 ${R(28)} ${R(28)};}}`,
    `${D} .fm-search-top{border-bottom:0;gap:14px;padding:20px 28px 12px;font-size:17px;}`,
    `${PHONE}{${D} .fm-search-top{padding:14px 16px 8px;}}`,
    `${D} [data-store-region=searchPrompt]{display:none;}`,
    `${D} .fm-search-input{${field}font-family:var(--body-font, inherit) !important;font-size:17px;height:52px;padding:0 24px;background:var(--surface);border:1.5px solid var(--accent);}`,
    `${D} .fm-search-input:focus,${D} .fm-search-input:focus-visible{outline:0;box-shadow:0 0 0 3px rgba(var(--accent-rgb), .16);}`,
    `${D} [data-store-region=searchClose]{display:inline-flex;align-items:center;justify-content:center;width:44px;height:44px;min-width:44px;padding:0;border:0;border-radius:${R(999)};background:var(--accent-2);color:var(--accent);font-size:16px;}`,
    `${D} .fm-search-close-word{display:none;}`,
    // Columns: no rules between them; the products column takes the room, empty columns step aside.
    `${D} .fm-search-cols > *{border-color:transparent;}`,
    `${WIDE}{${D} .fm-search-cols{display:flex;} ${D} .fm-search-cols > *{flex:1 1 0;} ${D} .fm-search-cols > :first-child{flex-grow:2.4;}}`,
    `${D} :is([data-store-region=searchArtists],[data-store-region=searchCategories])[data-empty]{display:none;}`,
    `${D} .fm-search-col{padding:16px 28px 20px;gap:16px;}`,
    `${PHONE}{${D} .fm-search-col{padding:14px 16px;}}`,
    `${D} .fm-search-cap{${heading}font-size:24px;line-height:1.2;color:rgb(var(--fg-rgb));}`,
    `${D} h3.fm-search-cap{justify-content:flex-start;align-items:baseline;gap:10px;}`,
    `${D} h3.fm-search-cap > span + span{${small}font-size:13px;color:var(--muted);}`,
    `${D} .fm-search-n{${small}font-size:12px;}`,
    // Product results: photo cards on computers, photo rows on phones.
    `${D} .fm-search-hit{margin:0;border:0 !important;background:none;color:rgb(var(--fg-rgb));}`,
    `${D} .fm-search-hit [data-store-region=searchPhoto]{border:0;border-radius:${R(14)};}`,
    `${D} .fm-search-hit .fm-card-title{white-space:normal;overflow:visible;font:500 15px/1.35 var(--body-font, inherit);text-transform:none;letter-spacing:0;}`,
    `${D} .fm-search-hit .fm-card-price{font:600 14px/1.35 var(--body-font, inherit);letter-spacing:0;color:var(--accent);}`,
    `${D} .fm-search-hit[aria-selected=true] [data-store-region=searchPhoto]{outline:2px solid var(--accent);outline-offset:2px;}`,
    `${WIDE}{${D} #fm-search-results{grid-template-columns:repeat(auto-fill, minmax(168px, 1fr));gap:20px 16px;}`
      + ` ${D} .fm-search-hit{grid-template-columns:minmax(0,1fr) auto;align-items:start;row-gap:10px;column-gap:8px;padding:0;}`
      + ` ${D} .fm-search-hit [data-store-region=searchPhoto]{grid-column:1 / -1;width:100%;aspect-ratio:4 / 3;}`
      + ` ${D} .fm-search-sub{display:none;}}`,
    `${PHONE}{${D} .fm-search-hit{grid-template-columns:64px minmax(0,1fr) auto;padding:10px 0;border-bottom:1px solid ${hair} !important;}`
      + ` ${D} .fm-search-hit [data-store-region=searchPhoto]{width:64px;aspect-ratio:1 / 1;border-radius:${R(12)};}}`,
    `${D} [data-store-region=searchNewIn] [data-store-region=searchPhoto]{border:0;border-radius:${R(14)};aspect-ratio:4 / 3;}`,
    `${D} [data-store-region=searchNewIn] .fm-card-title{font:500 14px/1.35 var(--body-font, inherit);text-transform:none;letter-spacing:0;}`,
    `${D} [data-store-region=searchNewIn] .fm-card-price{font:600 13px/1.35 var(--body-font, inherit);letter-spacing:0;color:var(--accent);}`,
    // Aisles as pills, pages as quiet rows.
    `${D} .fm-search-row{border-color:${hair};padding:12px 0;font:400 15px/1.3 var(--body-font, inherit);}`,
    `${D} [data-store-region=searchCategories] > div{display:flex;flex-wrap:wrap;gap:8px;}`,
    `${D} [data-store-region=searchCategories] .fm-search-row{${outline}min-height:40px;padding:0 16px;font-weight:500;font-size:14px;justify-content:flex-start;gap:8px;}`,
    `${D} .fm-search-chip{${outline}min-height:40px;padding:0 16px;font-weight:500;font-size:14px;}`,
    `${D} .fm-search-chip:hover,${D} [data-store-region=searchCategories] .fm-search-row:hover{border-color:var(--accent);color:var(--accent);}`,
    `${D} [data-store-region=searchRecent] button{border-radius:${R(999)};${small}}`,
    `${D} .fm-search-foot{${small}font-size:13px;color:var(--muted);border-top:1px solid ${hair};margin:4px 28px 0;padding:18px 0 22px;}`,
    `${PHONE}{${D} .fm-search-foot{margin:0 16px;}}`,
    `${D} .fm-search-keys{display:none;}`,
    `${D} [data-store-region=searchSeeAll]{${berry}min-height:44px;padding:0 22px;font-size:14px;}`,
    `${D} [data-store-region=searchEmpty]{padding:24px 28px 32px;}`,
    `${D} .fm-search-none{${heading}font-family:var(--heading-font, inherit) !important;font-size:34px;line-height:1.1;color:rgb(var(--fg-rgb));}`,
  ].join("\n");
}

function wishlistCss(): string {
  const H = `${X} [data-store-region=wishlistHeader]`;
  const E = `${X} [data-store-region=wishlistEmpty]`;
  return [
    `${H}{border:0;max-width:72rem;margin:0 auto;padding:40px 24px 8px;display:flex;flex-wrap:wrap;align-items:baseline;justify-content:flex-start;gap:12px 14px;}`,
    `${H} > a{flex-basis:100%;${small}font-size:14px;color:var(--muted);}`,
    `${H} [data-store-region=wishlistTitle]{${heading}font-size:clamp(40px, 6vw, 64px) !important;line-height:1.05;color:rgb(var(--fg-rgb));}`,
    `${H} [data-store-region=wishlistCount]{${small}font-size:14px !important;color:var(--muted);}`,
    `${X} [data-store-region=wishlistShareBar]{padding-top:16px;}`,
    `${X} [data-store-region=wishlistShareBar] p{${small}font-size:14px;color:var(--muted);}`,
    `${X} [data-store-region=wishlistShareBar] button{${outline}min-height:44px;font-size:14px;}`,
    `${X} [data-store-region=wishlistShareBar] button.fm-active{${berry}min-height:44px;font-size:14px;}`,
    `${X} [data-store-region=wishlistGrid]{padding-top:24px;gap:28px 20px;}`,
    `${X} [data-store-region=wishlistPhoto]{border-color:${hair};border-radius:${R(18)};}`,
    `${X} [data-store-region=wishlistGrid] .fm-card-title{font:500 15px/1.35 var(--body-font, inherit);text-transform:none;letter-spacing:0;color:rgb(var(--fg-rgb));}`,
    `${X} [data-store-region=wishlistGrid] .fm-card-price{font:600 14px/1.35 var(--body-font, inherit);letter-spacing:0;color:var(--accent);}`,
    `${X} [data-store-region=wishlistActions] .fm-active{${berry}min-height:44px;font-size:14px;}`,
    `${X} [data-store-region=wishlistActions] button:not(.fm-active){border-color:${hair};width:44px;height:44px;display:inline-flex;align-items:center;justify-content:center;}`,
    `${E}{${card}max-width:${quiet ? "calc(72rem - 48px)" : "860px"};margin:32px auto 64px;padding:56px 24px;gap:16px;}`,
    `${PHONE}{${E}{margin:24px 16px 48px;padding:40px 20px;}}`,
    `${E} > div:first-child{width:56px;height:56px;border:0;background:var(--accent-2);}`,
    `${E} > div:first-child svg{color:var(--accent);}`,
    `${E} p{${heading}font-size:28px;line-height:1.2;color:rgb(var(--fg-rgb));text-align:center;}`,
    `${E} :is(a,button){${berry}}`,
  ].join("\n");
}

function accountCss(): string {
  return [
    // The account, signed in or not (account/accountStyle.ts): headings in sentence case, as on the pages above.
    `${X}.fm-acct{--acct-case:none;}`,
  ].join("\n");
}

function trackingCss(): string {
  const T = `${X}.fm-track`;
  return [
    `${T} .fm-track-strip{display:none;}`,
    `${T}{--t-mono:var(--body-font, inherit);}`,
    `${T} .fm-track-ledger .font-mono{font-family:var(--body-font, inherit);font-weight:600;color:rgb(var(--fg-rgb));}`,
    `${T} .fm-track-ledger .fm-track-total .font-mono{${heading}font-size:28px;color:var(--accent);}`,
    `${T} .fm-track-ledger .fm-track-row:has(+ .fm-track-total){border-bottom:0;}`,
    // Order confirmed (Figma 72:41): the thank-you sits open on the page, centred, above the order card.
    `${T} .fm-track-card[data-store-region=checkoutSuccessHeader]{background:none;border:0;box-shadow:none;text-align:center;padding:8px 0 0;}`,
    `${T} [data-store-region=checkoutSuccessHeader] > div:first-child{flex-direction:column-reverse;align-items:center;gap:16px;}`,
    `${T} [data-store-region=checkoutSuccessHeading]{font-size:clamp(40px, 6vw, 56px);margin-top:12px;}`,
    `${T} [data-store-region=checkoutSuccessHeader] .fm-track-rule{border-top:0;padding-top:0;margin-top:12px;}`,
    `${T} [data-store-region=trackingHeader]{border-bottom-width:1px;border-color:${hair};}`,
    // "Your order" already stands at the top right: not a second time above the heading.
    `${T} [data-store-region=trackingIntro] > p:first-child{display:none;}`,
    `${T} .fm-track-mono{${small}font-size:13px;font-weight:500;}`,
    // Book a time: a group of services (Classes, Tastings) is a heading, not a small label.
    `${T} h2.fm-book-group-name.fm-track-mono{${heading}font-size:24px;line-height:1.2;color:rgb(var(--fg-rgb));}`,
    `${T} .fm-track-display{${heading}line-height:1.05;}`,
    `${T} .fm-track-card{${card}}`,
    `${T} .fm-track-input{${field}min-height:52px;padding:0 20px;}`,
    `${T} .fm-track-input:focus-visible{outline:0;border-color:var(--accent);box-shadow:0 0 0 3px rgba(var(--accent-rgb), .18);}`,
    `${T} .fm-track-btn{${berry}min-height:52px;}`,
    `${T} .fm-track-btn:hover:not(:disabled){transform:none;box-shadow:none;filter:brightness(1.06);}`,
    `${T} .fm-track-btn-ghost{${outline}}`,
    `${T} .fm-track-stamp{transform:none;border:0;border-radius:${R(999)};background:var(--accent-2);${small}font-size:13px;padding:6px 14px;}`,
    `${T} .fm-track-notice{border:1px solid currentColor;border-radius:${R(16)};}`,
    `${T} .fm-track-dot{border-width:1px;border-radius:999px;}`,
    `${T} .fm-track-step[data-current="true"] .fm-track-dot{box-shadow:none;}`,
    `${T} .fm-track-step{border-top-width:1px;}`,
    `${T} .fm-track-rule{border-top-width:1px;border-color:${hair};}`,
    `${T} .fm-track-thumb{border:0;border-radius:${R(12)};}`,
    `${T} .fm-track-ledger .fm-track-row{border-bottom:1px solid ${hair};}`,
    `${T} .fm-track-ledger .fm-track-total{border-top:1px solid ${hair};}`,
  ].join("\n");
}

function checkoutCss(): string {
  const C = `${X}.fm-co`;
  const tick = `background:var(--accent-2);border-color:var(--accent);color:rgb(var(--fg-rgb));`;
  return [
    `${C} .fm-co-header{border-bottom:1px solid ${hair};}`,
    `${C} .fm-co-mono{${small}font-size:13px;line-height:18px;font-weight:500;}`,
    `${C} .fm-co-title{${heading}}`,
    `${C} .fm-co-brand{${heading}}`,
    `${C} .fm-co-paybar{border-top:1px solid ${hair};box-shadow:0 -12px 32px rgba(var(--fg-rgb), .06);}`,
    `${C} .fm-co-section{${card}padding:28px;gap:20px;}`,
    `${PHONE}{${C} .fm-co-section{padding:20px 16px;border-radius:${R(20)};}}`,
    `${C} .fm-co-section-head{border-bottom:0;padding-bottom:0;align-items:center;gap:12px;}`,
    `${C} .fm-co-marker{display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;flex:none;border-radius:${R(999)};background:var(--accent);color:var(--on-accent, #fff);font:600 13px/1 var(--body-font, inherit);letter-spacing:0;}`,
    `${C} .fm-co-h2{${heading}letter-spacing:0;font-size:24px;}`,
    `${C} .fm-co-label{${small}font:600 13px/18px var(--body-font, inherit);color:rgb(var(--fg-rgb));}`,
    `${C} .fm-co-input:not(#fm-studio){padding:0 20px;}`,
    `${C} .fm-co-input:not(#fm-studio):focus{box-shadow:0 0 0 3px rgba(var(--accent-rgb), .18);}`,
    `${C} .fm-address-suggest{overflow:hidden;}`,
    `${C} .fm-co-box,${C} .fm-co-empty{border-color:${hair};border-radius:${R(16)};}`,
    `${C} .fm-co-choices{display:grid;grid-template-columns:repeat(auto-fit, minmax(200px, 1fr));gap:12px;}`,
    `${C} .fm-co-choice,${C} .fm-co-choice + .fm-co-choice{border:1px solid ${hair};border-radius:${R(16)};background:var(--surface);}`,
    `${C} .fm-co-choice:has(input:checked){outline:0;${tick}box-shadow:inset 0 0 0 1px var(--accent);}`,
    `${C} .fm-co-choice-price{${small}font-weight:600;}`,
    `${C} .fm-co-seg,${C} .fm-co-pickup-days,${C} .fm-co-pay[data-pay-tabs="tabs"]{gap:8px;}`,
    `${C} :is(.fm-co-seg-btn,.fm-co-pickup-day),${C} .fm-co-pay[data-pay-tabs="tabs"] .fm-co-pay-tab,`
      + `${C} :is(.fm-co-seg-btn + .fm-co-seg-btn,.fm-co-pickup-day + .fm-co-pickup-day),${C} .fm-co-pay[data-pay-tabs="tabs"] .fm-co-pay-tab + .fm-co-pay-tab`
      + `{border:1px solid ${hair};border-radius:${R(999)};${small}}`,
    `${C} .fm-co-pickup-day{border-radius:${R(16)};}`,
    `${C} :is(.fm-co-seg-btn[aria-pressed="true"],.fm-co-pickup-day[aria-pressed="true"],.fm-co-tip-choice:has(input:checked),.fm-co-pickup-time:has(input:checked)),`
      + `${C} .fm-co-pay[data-pay-tabs="tabs"] .fm-co-pay-tab:has(input:checked){${tick}}`,
    `${C} :is(.fm-co-tip-choice,.fm-co-pickup-time){border-color:${hair};border-radius:${R(14)};}`,
    `${C} :is(.fm-co-tip-amt,.fm-co-pickup-time){${small}}`,
    `${C} .fm-co-ask-days{border:0;gap:6px;}${C} .fm-co-ask-day{border:1px solid ${hair};border-radius:${R(14)};overflow:hidden;}${C} .fm-co-ask-picks:not([data-photos]) .fm-co-ask-pick{border-color:${hair};border-radius:${R(999)};}${C} :is(.fm-co-ask-pick img,.fm-co-ask-photo){border-radius:${R(16)};}`,
    `${C} .fm-co-ask-day:has(input:checked),${C} .fm-co-ask-picks:not([data-photos]) .fm-co-ask-pick:has(input:checked){${tick}}${C} .fm-co-ask-day:has(input:checked) :is(span,b){color:rgb(var(--fg-rgb));}`,
    `${C} .fm-co-pay[data-pay-tabs="list"] .fm-co-pay-tab{border-color:${hair};border-radius:${R(16)};}`,
    `${C} .fm-co-pay[data-pay-tabs="list"] > * + .fm-co-pay-tab{border-top:1px solid ${hair};margin-top:8px;}`,
    `${C} .fm-co-pay[data-pay-tabs="list"] .fm-co-pay-tab:has(input:checked){outline:0;${tick}}`,
    `${C} .fm-co-pay[data-pay-tabs="list"] .fm-co-pay-body{border:0;}`,
    `${C} .fm-co-brands span{border-color:${hair};border-radius:${R(6)};${small}}`,
    `${C} .fm-co-paybtn{${berry}width:100%;justify-content:center;box-shadow:none;font-size:17px;}`,
    `${C} .fm-co-paybtn:active:not(:disabled){transform:none;}`,
    `${C} .fm-co-btn-outline{${outline}min-height:0;}`,
    // The order summary: a white card, no outline shadow, no ruled rows.
    `${C} .fm-co-slip{${card}overflow:hidden;}`,
    `${C} .fm-co-slip-head{border-bottom:0;padding:28px 28px 8px;}`,
    `${C} .fm-co-slip-title{${heading}letter-spacing:0;font-size:28px;}`,
    `${C} .fm-co-lines{padding:0 28px;}`,
    `${C} .fm-co-line{border-bottom:0;padding:10px 0;align-items:center;}`,
    `${C} .fm-co-thumb{aspect-ratio:1 / 1;border-radius:${R(12)};}`,
    `${C} .fm-co-line-title{font-weight:500;font-size:15px;}`,
    `${C} :is(.fm-co-line-price,.fm-co-ledger dd){${small}font-weight:600;}`,
    `${C} .fm-co-codes{border-bottom:1px solid ${hair};padding:12px 28px 16px;}`,
    `${C} .fm-co-ledger{padding:16px 28px;}`,
    `${C} .fm-co-total{margin:0 28px;border-top:1px solid ${hair};}`,
    `${C} .fm-co-total-label{${heading}letter-spacing:0;font-size:22px;}`,
    `${C} .fm-co-total-amount{${heading}letter-spacing:0;color:var(--accent);}`,
    `${C} .fm-co-slip-extra{padding:0 28px 20px;}`,
    `${C} .fm-co-slip-foot{background:transparent;color:var(--muted);text-align:center;padding:0 28px 24px;}`,
    `${C} .fm-co-slipbar{border:1px solid ${hair};border-radius:${R(20)};box-shadow:none;background:var(--surface);}`,
    `${C} :is(.fm-co-slipbar-title,.fm-co-slipbar-total){${heading}letter-spacing:0;}`,
    `${C} .fm-co-covers img{border-radius:${R(8)};}`,
  ].join("\n");
}

// The back-in-stock and coming-soon signup (BackInStockForm, Figma 72:150): a soft pink card, the heading in the
// heading font, a pill field and a pill button. One class below Studio's "Notify me" signup box controls
// (productPageStyle.ts › signupBoxCss), so an owner's colour, corner or spacing there still wins.
function signupBoxSoftCss(): string {
  const A = "[data-fm-store] div.fm-pdp-alert";
  return [
    `${A}{background:var(--accent-2);border:0;border-radius:${R(24)};padding:24px;}`,
    `${PHONE}{${A}{padding:20px;border-radius:${R(20)};}}`,
    `${A} p.fm-pdp-alert-heading{${heading}font-size:24px;line-height:1.2;color:rgb(var(--fg-rgb));}`,
    `${A} form{gap:10px;margin-top:14px;}`,
    `${A} input.fm-pdp-alert-input{${field}background:var(--surface);min-height:48px;padding:0 20px;}`,
    `${A} input.fm-pdp-alert-input:focus{border-color:var(--accent);box-shadow:0 0 0 3px rgba(var(--accent-rgb), .18);}`,
    `${A} button.fm-pdp-alert-btn{${berry}font-size:15px;}`,
    `${A} button.fm-pdp-alert-btn:hover:not(:disabled){background:var(--accent);filter:brightness(1.06);}`,
    `${A} p[role]{${small}font-size:14px;opacity:1;color:rgb(var(--fg-rgb));}`,
  ].join("\n");
}

// The pop-up (PopupSections, Figma 73:2): a rounded card with the photo beside the words, a round close button,
// the title in the heading font and the email field above a full-width pill button. Style › Pop-up's colours,
// outline and width still apply (they are inline styles on the card).
function popupCss(): string {
  const P = `${X} .fm-popup`;
  return [
    `${P}{border-radius:${R(28)};box-shadow:0 30px 80px rgba(var(--fg-rgb), .22);}`,
    `${PHONE}{${P}{border-radius:${R(24)};}}`,
    `${P} > button:first-child{top:16px;right:16px;width:40px;height:40px;border-radius:${R(999)};background:var(--surface);border:1px solid ${hair};}`,
    `${P} section > div > div:first-child img{height:100%;object-fit:cover;}`,
    `${P} [data-theme-field=eyebrow]{${small}font-size:12px;font-weight:600;}`,
    `${P} h2[data-theme-field=title]{${heading}font-size:clamp(28px, 3vw, 34px);line-height:1.12;}`,
    `${P} [data-theme-field=description]{${small}font-size:15px;line-height:1.55;}`,
    `${P} form{flex-direction:column;gap:10px;}`,
    `${P} [data-theme-field=smallPrint]{${small}font-size:12px;}`,
    `${P} form input{${field}background:var(--surface);color:rgb(var(--fg-rgb));min-height:48px;padding:0 20px;font-size:15px;}`,
    `${P} form input:focus{border-color:var(--accent);box-shadow:0 0 0 3px rgba(var(--accent-rgb), .18);}`,
    `${P} form button[type=submit]{${berry}width:100%;}`,
  ].join("\n");
}

/** The cookie panel and the booking page's slim cookie bar (CookieConsent.tsx; Figma Larder "Cookie bar"). */
function cookieCss(): string {
  const K = "[data-fm-store].fm-cookie:not(#fm-soft)";
  const B = `${K} :is(.fm-cookie-accept,.fm-cookie-reject,.fm-cookie-save,.fm-cookie-more)`;
  return [
    `${K}{${card}border:0;box-shadow:0 24px 64px rgba(var(--fg-rgb), .2);padding:20px;}`,
    `${WIDE}{${K}:not(.fm-cookie-bar){padding:28px;max-width:26rem;}}`,
    `${K}.fm-cookie-bar{border-radius:0;border-top:1px solid ${hair};box-shadow:0 -8px 32px rgba(var(--fg-rgb), .08);padding:12px 20px;}`,
    `${K} .fm-cookie-tag{${small}rotate:0deg;border:0;background:transparent;box-shadow:none;padding:0;color:var(--accent);font-size:12px;font-weight:600;}`,
    `${K} .fm-cookie-title{${heading}font-size:clamp(22px, 2.4vw, 26px);line-height:1.15;}`,
    `${K} .fm-cookie-body{${small}font-size:14px;line-height:1.55;font-weight:400;}`,
    `${K} .fm-cookie-choices{border-width:1px 0;border-color:${hair};font-size:13px;}`,
    `${K} .fm-cookie-actions{display:grid;grid-template-columns:1fr 1fr;gap:8px;}`,
    `${K} .fm-cookie-actions > .fm-cookie-accept{grid-column:1 / -1;}`,
    `${B}{${outline}min-height:44px;padding:0 18px;font-size:14px;box-shadow:none;translate:none;text-decoration:none;white-space:nowrap;}`,
    quiet
      ? `${K} :is(.fm-cookie-accept,.fm-cookie-save){background:var(--btn-bg, rgb(var(--fg-rgb)));color:var(--btn-text, var(--bg-color));border-color:transparent;}`
      : `${K} :is(.fm-cookie-accept,.fm-cookie-save){background:var(--accent);color:var(--on-accent, #fff);border-color:var(--accent);}`,
    `${B}:hover{border-color:var(--accent);}`,
    `${B}:focus-visible{outline:2px solid var(--accent);outline-offset:2px;}`,
  ].join("\n");
}

/** The shop's filter drawer (CatalogControls.tsx, Filters › "Slides over the page"; Figma Larder "Filter"). */
function filterDrawerCss(): string {
  const F = `${X} [data-filter-drawer]`;
  return [
    `${X} div:has(> [data-filter-drawer]){background:rgba(var(--fg-rgb), .28);}`,
    `${F}{box-shadow:-24px 0 64px rgba(var(--fg-rgb), .16);}`,
    `${F} > div:first-child{border-bottom:0;padding-top:24px;}`,
    `${F} > div:first-child h2{${heading}font-size:28px;line-height:1.1;}`,
    `${F} > div:first-child button{width:40px;height:40px;border-radius:${R(999)};background:var(--surface);}`,
    `${F} .fm-filter-groups,${F} [data-option-filter]{border-color:${hair};}`,
    `${F} button[aria-pressed]{${outline}min-height:40px;padding:0 16px;font-size:14px;font-weight:500;letter-spacing:0;}`,
    `${F} button[aria-pressed=true]{background:var(--accent);color:var(--on-accent, #fff);border-color:var(--accent);}`,
    `${F} input:not([type=range]){${field}min-height:44px;}`,
    `${F} input:not([type=range]):focus{border-color:var(--accent);box-shadow:0 0 0 3px rgba(var(--accent-rgb), .18);}`,
    `${F} [role=group] input:not([type=range]){width:auto;flex:1 1 0;min-width:0;padding:0 18px;}`,
    `${F} > div:last-child{border-top:0;gap:10px;padding-bottom:24px;}`,
    `${F} > div:last-child button{${outline}flex:0 0 auto;}`,
    `${F} > div:last-child button:last-child{${berry}flex:1 1 auto;}`,
  ].join("\n");
}

/** The full-screen phone menu (MobileStorefrontNav.tsx PhonePanelMenu) and the big Shop drop-down (NavDropdown.tsx). */
function menusCss(): string {
  const M = "[data-fm-store].fm-menu-panel:not([data-plain]):not(#fm-soft)";
  const L = `${M} .fm-menu-panel-links`;
  const D = "[data-fm-store][data-nav-mega]:not(#fm-soft)";
  return [
    `${M} > div:first-of-type{border-bottom:0;min-height:80px;padding-right:20px;}`,
    `${M} > div:first-of-type > span{${heading}font-size:24px;color:var(--accent);}`,
    `${M} > div:first-of-type > button{width:44px;height:44px;border-radius:${R(999)};border:1px solid ${hair};}`,
    `${L}{padding:0 0 24px;}`,
    `${L} > :is(div, a[style]){margin-inline:24px;border-bottom:1px solid ${hair};}`,
    `${L} > div > a:first-child,${L} > a[style]{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:18px 0;font-size:32px;line-height:1.1;}`,
    `${L} > div > a:first-child::after,${L} > a[style]::after{content:"\\2192";font:400 20px/1 var(--body-font, inherit);color:var(--accent);}`,
    `${L} > div > a:not(:first-child){padding:8px 0 8px 16px;font-size:16px;}`,
    // Style › Header layout › "Sub-categories fold under a +": the big link and a round + in one row, the arrow left out.
    `${L} > .fm-menu-fold .fm-menu-fold-row > a{display:block;padding:18px 0;font-size:32px;line-height:1.1;}`,
    `${L} > .fm-menu-fold .fm-menu-fold-btn{margin-right:0;border:1px solid ${hair};color:var(--accent);}`,
    `${L} > .fm-menu-fold .fm-menu-fold-subs > a{display:block;padding:8px 0 8px 16px;font-size:16px;}`,
    `${L} > .fm-menu-fold .fm-menu-fold-subs > a:last-child{margin-bottom:14px;}`,
    `${L} > div > a:last-child:not(:first-child){margin-bottom:14px;}`,
    `${L} > hr{display:none;}`,
    `${L} > :is(button, a:not([style])){margin-inline:24px;padding:10px 0;font-size:15px;}`,
    `${L} > a[style] + :is(button, a:not([style])),${L} > div + :is(button, a:not([style])){margin-top:auto;padding-top:28px;}`,
    `${D}{box-shadow:0 24px 64px rgba(var(--fg-rgb), .14);}`,
    `${D} .group > div:first-child{border-radius:${R(14)};}`,
    `${D} .group > span{${small}font-size:14px;font-weight:600;margin-top:4px;}`,
  ].join("\n");
}

function emptyStatesCss(): string {
  const M = `:is(${X}.fm-missing, ${X} .fm-missing)`;
  return [
    `${X} [data-store-region=catalogEmptyMessage]:not([data-shop-soon]){${card}${heading}font-size:clamp(22px, 3vw, 28px) !important;line-height:1.2;color:rgb(var(--fg-rgb));padding:56px 24px;margin:8px 0 32px;}`,
    `${M}{padding:48px 20px;}`,
    `${M} > svg{display:none;}`,
    `${M} .fm-missing-text{${heading}font-size:clamp(32px, 5vw, 48px);line-height:1.1;text-align:center;color:rgb(var(--fg-rgb)) !important;}`,
    `${M} .fm-missing-btn{${berry}background:${quiet ? "var(--btn-bg, rgb(var(--fg-rgb)))" : "var(--accent)"} !important;color:${quiet ? "var(--btn-text, var(--bg-color))" : "var(--on-accent, #fff)"} !important;border:0 !important;border-radius:${btnR} !important;}`,
  ].join("\n");
}

/**
 * "open" (Tilbrook, 24 December 2026): the quiet pages with no boxes. A large page title at the page's own left side, words
 * and fields straight on the page with one line under each field, and only the order summary on the shop's tinted colour.
 */
function openKit() {
  const side = "var(--page-side, 24px)";
  const title = "font-family:var(--heading-font, inherit);font-weight:var(--rp-heading-weight, 600);font-size:clamp(48px, 6.1vw, 88px);line-height:.98;letter-spacing:-.035em;text-transform:none;";
  const h2 = "font-family:var(--heading-font, inherit);font-weight:var(--rp-heading-weight, 600);font-size:30px;line-height:1.15;letter-spacing:-.02em;text-transform:none;";
  const line = "1px solid rgba(var(--fg-rgb), .4)";
  const bare = "background:none;border:0;border-radius:0;box-shadow:none;";
  const input = `${bare}border-bottom:${line};padding-inline:0;font-size:20px;`;
  const inputOn = "border-bottom-color:currentColor;box-shadow:0 1px 0 currentColor;outline:0;";
  const label = "font-weight:400;font-size:15px;color:var(--text-muted, rgba(var(--fg-rgb), .72));";
  const button = "font-size:1em;letter-spacing:0;min-height:56px;padding-inline:32px;";
  return { side, title, h2, bare, input, inputOn, label, button };
}

/** Reviews and questions on a product's page: the page's own sides, large headings, one line under each field. */
function openReviewsCss(): string {
  const { side, h2, bare, input, inputOn, button } = openKit();
  const V = `${X} [data-store-region=productReviews]`;
  return [
    `${V} > div{border:0;margin:0;}${V} > div > .max-w-4xl{max-width:none;padding:0 ${side};}${V} > div > .max-w-4xl > *{max-width:720px;}`,
    `${V} [data-store-region=reviewsHeading]{margin-bottom:24px;}${V} [data-store-region=reviewsHeading] p{${small}font-weight:400;font-size:16px;color:inherit;}${V} [data-store-region=reviewsHeading] p:first-child,${V} .fm-qa h3{${h2}color:inherit;margin-bottom:12px;}`,
    `${V} [data-store-region=reviewsEmpty]{${small}font-size:1em;color:inherit;}${V} .fm-qa{margin-top:var(--page-row, 64px);border:0;padding:0 0 var(--page-space, 96px);}${V} .fm-qa svg{display:none;}${V} .fm-qa p{${small}font-size:1em;color:inherit;}`,
    `${V} :is(p,span,button,select){letter-spacing:0;text-transform:none;font-family:inherit;font-weight:400;}`,
    // The stars' table stands open, and a review reads larger than the line that says who wrote it.
    `${V} .rounded-2xl:has(+ [data-store-region=reviewsList]){${bare}padding:0;}${V} :is(button:not([type=submit]),select).rounded-full{${bare}padding-inline:0;min-height:44px;text-decoration:underline;text-underline-offset:5px;}`,
    `${V} [data-store-region=reviewsList] li{border-color:${hair};}${V} [data-store-region=reviewsList] :is(h4,[data-store-region=reviewsBody]){font-size:18px;line-height:1.45;color:inherit;}${V} [data-store-region=reviewsList] h4{font-weight:500;}${V} [data-store-region=reviewsReply] p{font-size:1em;}`,
    `${V} :is([data-store-region=reviewsForm],.fm-qa form){${bare}padding:0;}${V} [data-store-region=reviewsForm] :is(h3,span,p),${V} .fm-qa form > p{${small}font-weight:400;font-size:16px;color:inherit;}`,
    `${V} :is(input:not([type=checkbox]):not([type=file]),textarea){${input}font-size:18px;padding-block:12px;}${V} :is(input,textarea):focus{${inputOn}}`,
    `${V} :is([data-store-region=reviewsForm],.fm-qa) button[type=submit]{${berry}${button}}`,
  ].join("\n");
}

/** The search panel in the open look. */
function openSearchCss(): string {
  const { side, input, inputOn } = openKit(), D = `${X} .fm-search-drawer`;
  return [
    `${D} .fm-search-input{${input}height:64px;font-size:30px;letter-spacing:-.02em;}${D} .fm-search-input:focus,${D} .fm-search-input:focus-visible{${inputOn}}`,
    `${D} :is(.fm-search-top,.fm-search-col,.fm-search-foot,[data-store-region=searchEmpty]){padding-inline:${side};}${D} .fm-search-foot{margin-inline:0;}`,
    `${D} [data-store-region=searchClose]{background:none;color:inherit;font-size:22px;}${D} :is([data-store-region=searchSeeAll],.fm-search-chip,[data-store-region=searchCategories] .fm-search-row){letter-spacing:0;}${D} .fm-search-cap{font-weight:var(--rp-heading-weight, 600);}`,
    `${D} .fm-search-hit [data-store-region=searchPhoto],${D} [data-store-region=searchNewIn] [data-store-region=searchPhoto]{aspect-ratio:4 / 5;}`,
    `${D} :is(.fm-search-hit,[data-store-region=searchNewIn]) .fm-card-title{font-weight:400;font-size:1em;}${D} :is(.fm-search-hit,[data-store-region=searchNewIn]) .fm-card-price{font-weight:400;font-size:1em;color:var(--text-muted, inherit);}`,
  ].join("\n");
}

function openPagesCss(): string {
  const { side, title, h2, bare, input, inputOn, label, button } = openKit();
  const T = `${X}.fm-track`, A = `${X} [data-store-region=accountLogin]`, H = `${X} [data-store-region=wishlistHeader]`, E = `${X} [data-store-region=wishlistEmpty]`, C = `${X}.fm-co`;
  const signIn = `:is(${X} div:has(> [data-store-region=accountLogin]),${X}.fm-acct:has(> .contents > [data-page-words] > [data-store-region=accountLogin]))`;
  return [
    // Order tracking and the pages that share its look.
    `${T} [data-store-region=trackingHeader]{display:none;}`,
    `${T} [data-page-words] > .max-w-5xl{max-width:none;padding:36px ${side} 0;}${WIDE}{${T} [data-page-words] > .max-w-5xl{padding-top:64px;}}`,
    `${T} [data-store-region=trackingForm]{max-width:560px;margin:0;}`,
    `${T} [data-store-region=trackingIntro]{margin-bottom:56px;}${T} [data-store-region=trackingIntro] > p:first-child{display:none;}`,
    `${T} [data-store-region=trackingIntro] h1{${title}}${T} [data-store-region=trackingIntro] h1 + p{margin-top:28px;font-size:20px;line-height:1.45;color:inherit;}`,
    `${T} form.fm-track-card{${bare}padding:0;}${T} form.fm-track-card > * + *{margin-top:24px;}`,
    `${T} form.fm-track-card .fm-track-mono{${label}}`,
    `${T} .fm-track-input{${input}min-height:44px;}${T} .fm-track-input:focus-visible{${inputOn}}`,
    `${T} .fm-track-btn{${button}}${T} form.fm-track-card .fm-track-btn{width:auto;}`,
    `${T} .fm-track-card:not(form){background:var(--surface);border:0;}`,
    // Sign-in: what holds it is the page, or half of it beside a photo (PagePhoto.tsx).
    `${signIn}{align-items:flex-start;justify-content:flex-start;padding:36px ${side} 96px;}${WIDE}{${signIn}{padding-top:64px;}}`,
    `${A}{${bare}padding:0;max-width:560px;}${A} h1{${title}}${A} [data-store-region=accountIntro] p{margin-top:28px;font-size:20px;line-height:1.45;color:inherit;}`,
    `${A} button{${button}}${A} label{${label}}${A} input{${input}height:48px;padding-left:32px;}${A} input:focus{${inputOn}}${A} form .relative svg{left:0;}`,
    `${A} form button[type=submit]{min-height:56px;margin-top:24px;}${A} > .text-center:last-child{text-align:left;}`,
    // The saved list.
    `${H}{max-width:none;padding:36px ${side} 0;}${H} > a{display:none;}${H} [data-store-region=wishlistTitle][data-store-region]{${title}font-size:clamp(48px, 6.1vw, 88px);}${WIDE}{${H}{padding-top:64px;}}`,
    `${X} [data-store-region=wishlistGrid]{max-width:none;padding:56px ${side} var(--page-space, 96px);gap:var(--page-row, 36px) var(--page-gap, 16px);}${X} [data-store-region=wishlistPhoto]{border:0;aspect-ratio:4/5;}`,
    `${X} [data-store-region=wishlistShareBar]{max-width:none;padding-inline:${side};}`,
    `${E}{${bare}align-items:flex-start;max-width:none;margin:0;padding:28px ${side} 96px;gap:32px;}${E} > div:first-child{display:none;}${E} p{${small}font-size:20px;text-align:left;}${E} :is(a,button){${button}}`,
    // Checkout: numbered boxes become open parts with a line between them; the summary keeps the tinted colour.
    `${C} .fm-co-header{border-bottom:0;}${C} .fm-co-grid{max-width:none;padding-inline:${side};}`,
    `${WIDE}{${C} .fm-co-grid{column-gap:min(112px, 8vw);}}`,
    `${C} .fm-co-title{${title}}${C} .fm-co-marker{display:none;}${C} .fm-co-h2{${h2}}`,
    `${C} .fm-co-section{${bare}padding:0;gap:24px;}${C} .fm-co-section + .fm-co-section{border-top:1px solid ${hair};padding-top:40px;}`,
    `${C} .fm-co-label{${label}}${C} .fm-co-input:not(#fm-studio){padding-inline:0;font-size:18px;box-shadow:inset 0 -1px 0 rgba(var(--fg-rgb), .4);}${C} .fm-co-input:not(#fm-studio):focus{box-shadow:inset 0 -2px 0 currentColor;}${C} .fm-co-input:not(#fm-studio)[aria-invalid="true"]{box-shadow:inset 0 -2px 0 var(--danger, currentColor);}${C} .fm-co-select .fm-co-input{padding-right:44px;}`,
    `${C} .fm-co-lines .fm-co-line{grid-template-columns:auto minmax(0,1fr) auto;align-items:start;}`,
    `${C} .fm-co-ask-day:has(input:checked),${C} .fm-co-ask-picks:not([data-photos]) .fm-co-ask-pick:has(input:checked){background:var(--accent);border-color:var(--accent);color:var(--on-accent, #fff);}${C} .fm-co-ask-day:has(input:checked) :is(span,b){color:var(--on-accent, #fff);}`,
    `${C} .fm-co-paybtn{font-size:1em;letter-spacing:0;min-height:56px;}${C} .fm-co-btn-outline{${button}}`,
    `${C} .fm-co-slip{border:0;}${C} .fm-co-slip-title{${h2}}${C} .fm-co-line-num{display:none;}${C} .fm-co-thumb{aspect-ratio:4/5;}${C} .fm-co-slipbar{border:0;}`,
    `${C} .fm-co-total-amount{color:inherit;font-size:24px;}${C} .fm-co-total-label{font-size:24px;}`,
  ].join("\n");
}

/** The soft look for search, the saved list, sign-in, checkout, order pages and empty states; "" unless chosen. */
export function softPagesCss(design: any): string {
  // What opens over any page keeps the shop's look; the page itself may have its own (pageLook.ts).
  const site = siteKind(design), page = pageKind(design), css: string[] = [];
  if (site) { pickKit(site, design); css.push(searchCss(), popupCss(), cookieCss(), filterDrawerCss(), menusCss(), emptyStatesCss(), ...(site === "open" ? [openSearchCss()] : [])); }
  if (page) { pickKit(page, design); css.push(wishlistCss(), accountCss(), trackingCss(), checkoutCss(), ...(page === "open" ? [openPagesCss()] : [])); }
  return css.join("\n");
}

/** The soft "Notify me" signup on product pages (BookDetail draws its own styles, not the shop frame's). */
export function softSignupBoxCss(design: any): string {
  const kind = design?.utilityPagesDesign;
  if (kind !== "soft" && kind !== "quiet" && kind !== "open") return "";
  pickKit(kind, design);
  return signupBoxSoftCss() + (kind === "open" ? openReviewsCss() : "");
}
