// Studio › Style › Design scales › Corners & page style › "Search pop-up, saved list and empty pages"
// (`utilityPagesDesign`). The default keeps each page's own look (ruled lines, small capitals, offset shadows).
// "soft" (Larder's Berry Market, Figma "Larder C · Berry Market — every page") turns the search pop-up, the saved
// list, the shop's "nothing matches" box and the missing-product page into the soft look the bag already has (cartDrawerStyle.ts › softBagCss): white cards with a hairline and round
// corners, pill fields and buttons, headings in the heading font in sentence case, small labels in the body font.
//
// CSS only, tokens only: every colour is a theme variable, so all four Larder colour versions (and any shop that
// picks it) follow their palette. Written words never come from here; they stay in Text & labels.
// Each rule starts with `[data-fm-store]:not(#fm-soft)` so it outranks the pages' own class rules (Tailwind,
// templateStyles) wherever those are injected; `!important` appears only where the page sets an inline
// style or an `!important` of its own.

const X = "[data-fm-store]:not(#fm-soft)";
const PHONE = "@media (max-width:767px)";
const WIDE = "@media (min-width:768px)";

const hair = "rgb(var(--border-rgb, var(--fg-rgb)))";
const card = `background:var(--surface);border:1px solid ${hair};border-radius:24px;box-shadow:none;`;
const field = `background:var(--bg-color);border:1px solid ${hair};border-radius:999px;color:rgb(var(--fg-rgb));font:400 15px/1.4 var(--body-font, inherit);text-transform:none;letter-spacing:0;`;
const pill = "display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:48px;padding:0 22px;border-radius:999px;font:600 15px/1.2 var(--body-font, inherit);text-transform:none;letter-spacing:0;";
const berry = `${pill}background:var(--accent);color:var(--on-accent, #fff);border:0;`;
const outline = `${pill}background:var(--surface);color:rgb(var(--fg-rgb));border:1px solid ${hair};`;
const heading = "font-family:var(--heading-font, inherit);font-weight:400;text-transform:none;letter-spacing:-0.01em;";
const small = "font-family:var(--body-font, inherit);text-transform:none;letter-spacing:0;";

function searchCss(): string {
  const D = `${X} .fm-search-drawer`;
  return [
    `${X} .fm-search-backdrop{background:rgba(var(--fg-rgb), .28);}`,
    `${D}{background:var(--bg-color) !important;box-shadow:0 24px 60px rgba(var(--fg-rgb), .14) !important;border-bottom:0;}`,
    `${WIDE}{${D}{border-radius:0 0 28px 28px;}}`,
    `${D} .fm-search-top{border-bottom:0;gap:14px;padding:20px 28px 12px;font-size:17px;}`,
    `${PHONE}{${D} .fm-search-top{padding:14px 16px 8px;}}`,
    `${D} [data-store-region=searchPrompt]{display:none;}`,
    `${D} .fm-search-input{${field}font-family:var(--body-font, inherit) !important;font-size:17px;height:52px;padding:0 24px;background:var(--surface);border:1.5px solid var(--accent);}`,
    `${D} .fm-search-input:focus,${D} .fm-search-input:focus-visible{outline:0;box-shadow:0 0 0 3px rgba(var(--accent-rgb), .16);}`,
    `${D} [data-store-region=searchClose]{display:inline-flex;align-items:center;justify-content:center;width:44px;height:44px;min-width:44px;padding:0;border:0;border-radius:999px;background:var(--accent-2);color:var(--accent);font-size:16px;}`,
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
    `${D} .fm-search-hit [data-store-region=searchPhoto]{border:0;border-radius:14px;}`,
    `${D} .fm-search-hit .fm-card-title{white-space:normal;overflow:visible;font:500 15px/1.35 var(--body-font, inherit);text-transform:none;letter-spacing:0;}`,
    `${D} .fm-search-hit .fm-card-price{font:600 14px/1.35 var(--body-font, inherit);letter-spacing:0;color:var(--accent);}`,
    `${D} .fm-search-hit[aria-selected=true] [data-store-region=searchPhoto]{outline:2px solid var(--accent);outline-offset:2px;}`,
    `${WIDE}{${D} #fm-search-results{grid-template-columns:repeat(auto-fill, minmax(168px, 1fr));gap:20px 16px;}`
      + ` ${D} .fm-search-hit{grid-template-columns:minmax(0,1fr) auto;align-items:start;row-gap:10px;column-gap:8px;padding:0;}`
      + ` ${D} .fm-search-hit [data-store-region=searchPhoto]{grid-column:1 / -1;width:100%;aspect-ratio:4 / 3;}`
      + ` ${D} .fm-search-sub{display:none;}}`,
    `${PHONE}{${D} .fm-search-hit{grid-template-columns:64px minmax(0,1fr) auto;padding:10px 0;border-bottom:1px solid ${hair} !important;}`
      + ` ${D} .fm-search-hit [data-store-region=searchPhoto]{width:64px;aspect-ratio:1 / 1;border-radius:12px;}}`,
    `${D} [data-store-region=searchNewIn] [data-store-region=searchPhoto]{border:0;border-radius:14px;aspect-ratio:4 / 3;}`,
    `${D} [data-store-region=searchNewIn] .fm-card-title{font:500 14px/1.35 var(--body-font, inherit);text-transform:none;letter-spacing:0;}`,
    `${D} [data-store-region=searchNewIn] .fm-card-price{font:600 13px/1.35 var(--body-font, inherit);letter-spacing:0;color:var(--accent);}`,
    // Aisles as pills, pages as quiet rows.
    `${D} .fm-search-row{border-color:${hair};padding:12px 0;font:400 15px/1.3 var(--body-font, inherit);}`,
    `${D} [data-store-region=searchCategories] > div{display:flex;flex-wrap:wrap;gap:8px;}`,
    `${D} [data-store-region=searchCategories] .fm-search-row{${outline}min-height:40px;padding:0 16px;font-weight:500;font-size:14px;justify-content:flex-start;gap:8px;}`,
    `${D} .fm-search-chip{${outline}min-height:40px;padding:0 16px;font-weight:500;font-size:14px;}`,
    `${D} .fm-search-chip:hover,${D} [data-store-region=searchCategories] .fm-search-row:hover{border-color:var(--accent);color:var(--accent);}`,
    `${D} [data-store-region=searchRecent] button{border-radius:999px;${small}}`,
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
    `${X} [data-store-region=wishlistPhoto]{border-color:${hair};border-radius:18px;}`,
    `${X} [data-store-region=wishlistGrid] .fm-card-title{font:500 15px/1.35 var(--body-font, inherit);text-transform:none;letter-spacing:0;color:rgb(var(--fg-rgb));}`,
    `${X} [data-store-region=wishlistGrid] .fm-card-price{font:600 14px/1.35 var(--body-font, inherit);letter-spacing:0;color:var(--accent);}`,
    `${X} [data-store-region=wishlistActions] button.fm-active{${berry}min-height:44px;font-size:14px;}`,
    `${X} [data-store-region=wishlistActions] button:not(.fm-active){border-color:${hair};width:44px;height:44px;display:inline-flex;align-items:center;justify-content:center;}`,
    `${E}{${card}max-width:860px;margin:32px auto 64px;padding:56px 24px;gap:16px;}`,
    `${PHONE}{${E}{margin:24px 16px 48px;padding:40px 20px;}}`,
    `${E} > div:first-child{width:56px;height:56px;border:0;background:var(--accent-2);}`,
    `${E} > div:first-child svg{color:var(--accent);}`,
    `${E} p{${heading}font-size:28px;line-height:1.2;color:rgb(var(--fg-rgb));text-align:center;}`,
    `${E} :is(a,button){${berry}}`,
  ].join("\n");
}

function emptyStatesCss(): string {
  const M = `:is(${X}.fm-missing, ${X} .fm-missing)`;
  return [
    `${X} [data-store-region=catalogEmptyMessage]{${card}${heading}font-size:clamp(22px, 3vw, 28px) !important;line-height:1.2;color:rgb(var(--fg-rgb));padding:56px 24px;margin:8px 0 32px;}`,
    `${M}{padding:48px 20px;}`,
    `${M} > svg{display:none;}`,
    `${M} .fm-missing-text{${heading}font-size:clamp(32px, 5vw, 48px);line-height:1.1;text-align:center;color:rgb(var(--fg-rgb)) !important;}`,
    `${M} .fm-missing-btn{${berry}background:var(--accent) !important;color:var(--on-accent, #fff) !important;border:0 !important;border-radius:999px !important;}`,
  ].join("\n");
}

/** The soft look for the search pop-up, the saved list and the empty states; "" unless chosen. */
export function softPagesCss(design: any): string {
  if (design?.utilityPagesDesign !== "soft") return "";
  return [searchCss(), wishlistCss(), emptyStatesCss()].join("\n");
}
