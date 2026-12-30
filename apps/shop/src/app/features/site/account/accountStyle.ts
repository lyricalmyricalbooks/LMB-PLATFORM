// The signed-in customer account (Account.tsx): a quiet page of photos and plain words on the shop's own background, in the
// shop's own fonts and colours. Token-driven only: every colour is a theme variable. The root also carries `fm-track`, so
// the cards inside (bookings, membership, your data) and the "soft" page style (softPagesStyle.ts) keep their buttons and
// fields; the rules here only calm the order slip's print look (offset shadows, small capitals) down to this page's.
//   fm-acct-wrap   menu beside the page            fm-acct-menu    the menu (a row that scrolls on phones)
//   fm-acct-h1/-h2 headings in the heading font    fm-acct-sec     one section, fm-acct-bar its heading row
//   fm-acct-now    the latest order                fm-acct-steps   its progress
//   fm-acct-cards  earlier orders and saved items (-four: four across)      fm-acct-photo   one product photo
//   fm-acct-lines  rows with a hairline between    fm-acct-order   one order: its lines beside its totals
//   fm-acct-form   the details form                fm-acct-u       underlined text button or link
const S = ".fm-acct.fm-track";
const HAIR = "color-mix(in srgb, currentColor 16%, transparent)";

export const ACCOUNT_CSS = [
  `${S}{--acct-case:var(--rp-heading-transform, none);padding-bottom:0;color:rgb(var(--fg-rgb));font-size:16px;line-height:1.5;}`,
  `${S} .fm-acct-wrap{box-sizing:border-box;margin:0 auto;padding:72px 24px 112px;display:grid;grid-template-columns:180px minmax(0,1fr);gap:0 clamp(40px,7vw,104px);align-items:start;}`,
  // The trade order page needs the whole width, so it has a way back instead of the menu.
  `${S} .fm-acct-wrap[data-wide]{display:block;}`,
  `${S} .fm-acct-menu{display:flex;flex-direction:column;align-items:flex-start;gap:2px;padding-top:8px;position:sticky;top:calc(var(--fm-header-offset, 0px) + 24px);}`,
  `${S} .fm-acct-menu :is(a,button){display:inline-flex;align-items:center;min-height:44px;padding:0;border:0;background:none;color:var(--muted, currentColor);font:inherit;text-align:left;text-decoration:none;white-space:nowrap;cursor:pointer;}`,
  `${S} .fm-acct-menu :is(a,button):hover,${S} .fm-acct-menu a[aria-current]{color:rgb(var(--fg-rgb));}`,
  `${S} .fm-acct-menu a[aria-current]{text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:7px;}`,
  `${S} .fm-acct-menu button{margin-top:24px;}`,
  `${S} .fm-acct-page{min-width:0;}`,
  `${S} .fm-acct-h1{margin:0;font-size:clamp(38px,5.4vw,68px);line-height:1.04;letter-spacing:-0.02em;text-transform:var(--acct-case, none);text-wrap:balance;overflow-wrap:anywhere;outline:none;}`,
  `${S} .fm-acct-h1.fm-acct-h1-long{font-size:clamp(32px,4.2vw,52px);line-height:1.1;}`,
  `${S} .fm-acct-h2{margin:0;font-size:clamp(24px,2.4vw,32px);line-height:1.2;letter-spacing:-0.01em;text-transform:var(--acct-case, none);}`,
  `${S} .fm-acct-u + .fm-acct-h1{margin-top:8px;}`,
  `${S} .fm-acct-soft{margin:0;color:var(--muted, currentColor);}`,
  `${S} .fm-acct-sec{margin-top:clamp(56px,7vw,96px);scroll-margin-top:calc(var(--fm-header-offset, 0px) + 24px);}`,
  `${S} .fm-acct-page > div:first-child + .fm-acct-sec{margin-top:clamp(28px,4vw,52px);}`,
  `${S} .fm-acct-bar{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:4px 24px;margin-bottom:24px;}`,
  `${S} .fm-acct-u{display:inline-flex;align-items:center;min-height:44px;padding:0;border:0;background:none;color:inherit;font:inherit;text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:5px;cursor:pointer;}`,
  `${S} .fm-acct-u:hover{text-decoration-thickness:2px;}`,
  `${S} .fm-acct-acts{display:flex;flex-wrap:wrap;gap:12px;}`,
  `${S} [data-asked]:focus{outline:none;}`,
  `${S} .fm-track-btn{min-height:52px;padding:0 26px;border:1px solid var(--accent);border-radius:var(--btn-radius, 0px);font-family:inherit;font-size:16px;font-weight:500;letter-spacing:0;text-transform:none;text-decoration:none;white-space:nowrap;transition:opacity .15s ease;}`,
  `${S} a.fm-track-btn:hover{color:var(--on-accent, rgb(var(--fg-rgb)));}`,
  `${S} .fm-track-btn:hover:not(:disabled){transform:none;box-shadow:none;opacity:.86;}`,
  `${S} .fm-track-btn-ghost,${S} a.fm-track-btn-ghost:hover{border-color:color-mix(in srgb, currentColor 40%, transparent);background:transparent;color:inherit;}`,
  `${S} .fm-track-card{border:1px solid ${HAIR};box-shadow:none;border-radius:var(--rp-card-radius, 0px);background:none;}`,
  `${S} .fm-track-display{text-transform:var(--acct-case, none);}`,
  `${S} .fm-track-mono{font-family:inherit;font-size:15px;letter-spacing:0;text-transform:none;}`,
  `${S} .fm-track-input{min-height:52px;border:1px solid color-mix(in srgb, currentColor 40%, transparent);border-radius:var(--btn-radius, 0px);font-size:16px;}`,
  // One product photo, in the shape the shop's own cards use.
  `${S} .fm-acct-photo{position:relative;display:block;overflow:hidden;aspect-ratio:var(--acct-shape, 4 / 5);background:var(--surface, transparent);}`,
  `${S} .fm-acct-photo img{display:block;width:100%;height:100%;object-fit:cover;}`,
  // The latest order.
  `${S} .fm-acct-now{display:grid;grid-template-columns:minmax(0,7fr) minmax(0,5fr);gap:clamp(28px,4vw,56px);align-items:center;}`,
  `${S} .fm-acct-now-photos{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;}`,
  `${S} .fm-acct-now-photos[data-one]{grid-template-columns:minmax(0,1fr);}`,
  `${S} .fm-acct-now-photos[data-one] .fm-acct-photo{aspect-ratio:1 / 1;}`,
  `${S} .fm-acct-now h2{font-size:clamp(30px,3.3vw,44px);line-height:1.1;margin-bottom:12px;}`,
  `${S} .fm-acct-now p{margin:0;overflow-wrap:anywhere;}`,
  `${S} .fm-acct-steps{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin:30px 0 0;padding:0;list-style:none;}`,
  `${S} .fm-acct-steps li{border-top:3px solid ${HAIR};padding-top:10px;font-size:14px;line-height:1.35;color:var(--muted, currentColor);}`,
  `${S} .fm-acct-steps li[data-done]{border-top-color:var(--accent);color:rgb(var(--fg-rgb));}`,
  `${S} .fm-acct-steps + .fm-acct-acts,${S} .fm-acct-now p + .fm-acct-acts{margin-top:30px;}`,
  // Earlier orders, saved items.
  `${S} .fm-acct-cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:40px 16px;margin:0;padding:0;list-style:none;}`,
  `${S} .fm-acct-cards.fm-acct-four{grid-template-columns:repeat(4,minmax(0,1fr));}`,
  `${S} .fm-acct-cards > li{min-width:0;}`,
  `${S} .fm-acct-cards a{color:inherit;text-decoration:none;}`,
  `${S} .fm-acct-cards a:hover .fm-acct-name{text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:4px;}`,
  `${S} .fm-acct-line{display:flex;justify-content:space-between;gap:4px 14px;padding-top:12px;}`,
  `${S} .fm-acct-name{min-width:0;overflow-wrap:anywhere;}`,
  `${S} .fm-acct-line .fm-acct-soft{white-space:nowrap;}`,
  `${S} .fm-acct-cards .fm-acct-u{text-decoration:underline;text-decoration-thickness:1px;}`,
  // One order.
  `${S} .fm-acct-order{display:grid;grid-template-columns:minmax(0,1fr) minmax(260px,340px);gap:48px clamp(40px,5vw,80px);align-items:start;margin-top:clamp(32px,4vw,48px);}`,
  `${S} .fm-acct-order > div{min-width:0;}`,
  `${S} .fm-acct-lines{margin:0;padding:0;list-style:none;border-bottom:1px solid ${HAIR};}`,
  `${S} .fm-acct-lines > li{display:grid;grid-template-columns:92px minmax(0,1fr) auto;gap:4px 20px;align-items:center;padding:18px 0;border-top:1px solid ${HAIR};}`,
  `${S} .fm-acct-lines > li.fm-acct-plain{grid-template-columns:minmax(0,1fr) auto;}`,
  `${S} .fm-acct-lines strong{font-weight:600;overflow-wrap:anywhere;}`,
  `${S} .fm-acct-lines p,${S} .fm-acct-lines ul{margin:0;padding:0;list-style:none;}`,
  `${S} .fm-acct-sum{margin:0;border-top:1px solid ${HAIR};padding-top:18px;font-variant-numeric:tabular-nums;}`,
  `${S} .fm-acct-sum > div{display:flex;justify-content:space-between;gap:16px;padding:6px 0;}`,
  `${S} .fm-acct-sum dt,${S} .fm-acct-sum dd{margin:0;}`,
  `${S} .fm-acct-sum .fm-acct-total{margin-top:10px;padding-top:16px;border-top:1px solid ${HAIR};font-weight:600;}`,
  `${S} .fm-acct-side{margin-top:24px;padding-top:20px;border-top:1px solid ${HAIR};}`,
  `${S} .fm-acct-side h2{margin:0 0 4px;font:inherit;font-weight:600;letter-spacing:0;text-transform:none;}`,
  `${S} .fm-acct-side p{margin:0;overflow-wrap:anywhere;}`,
  `${S} .fm-acct-under{margin-top:32px;display:grid;gap:20px;justify-items:start;}`,
  `${S} .fm-acct-under > *{max-width:100%;}`,
  `${S} .fm-acct-return{display:grid;gap:14px;justify-items:start;}`,
  `${S} .fm-acct-acts + .fm-acct-return:has(> h2){margin-top:20px;}`,
  `${S} .fm-acct-return .fm-track-btn{margin:6px 0;}`,
  `${S} .fm-acct-return :is(p,ul){margin:0;padding:0;list-style:none;overflow-wrap:anywhere;}`,
  // Sections that were cards: bookings, membership, library, your data.
  `${S} .fm-acct-part{display:grid;gap:20px;}`,
  `${S} .fm-acct-part > .fm-acct-lines{margin-top:4px;}`,
  `${S} .fm-mbr-ship{margin-top:20px;}`,
  // Waiting for you, gift cards, addresses.
  `${S} .fm-acct-wait-list{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:32px 16px;margin:24px 0 0;padding:24px 0 0;border-top:1px solid ${HAIR};list-style:none;}`,
  `${S} .fm-acct-wait-list:has(> :nth-child(4)){grid-template-columns:repeat(4,minmax(0,1fr));}`,
  `${S} .fm-acct-wait-list h3{margin:0 0 4px;font:inherit;font-weight:600;letter-spacing:0;text-transform:none;}`,
  `${S} .fm-acct-wait-list p{margin:0;overflow-wrap:anywhere;}`,
  `${S} .fm-acct-page .fm-acct-big{margin:0;font-family:var(--rp-heading-font, inherit);font-size:clamp(26px,2.4vw,32px);line-height:1.25;letter-spacing:-0.01em;font-variant-numeric:tabular-nums;}`,
  `${S} .fm-acct-page .fm-acct-code{letter-spacing:.04em;overflow-wrap:anywhere;}`,
  `${S} .fm-acct-places{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;margin:0;padding:0;list-style:none;}`,
  `${S} .fm-acct-places > li{display:flex;flex-direction:column;border:1px solid ${HAIR};border-radius:var(--rp-card-radius, 0px);padding:22px 24px 12px;}`,
  `${S} .fm-acct-places p{margin:0;overflow-wrap:anywhere;}`,
  `${S} .fm-acct-places .fm-acct-soft{margin-top:8px;}`,
  `${S} .fm-acct-links{display:flex;flex-wrap:wrap;gap:0 24px;margin-top:auto;padding-top:8px;}`,
  // Finding an order in a long list.
  `${S} .fm-acct-find{display:flex;flex-wrap:wrap;align-items:flex-end;gap:16px;margin-bottom:32px;}`,
  `${S} .fm-acct-find[hidden]{display:none;}`,
  `${S} .fm-acct-find label{display:grid;gap:8px;font-size:15px;}`,
  `${S} .fm-acct-find label:first-child{flex:1 1 240px;}`,
  `${S} .fm-acct-find select.fm-track-input{padding-right:12px;}`,
  // The details form.
  `${S} .fm-acct-form{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:20px 16px;max-width:680px;}`,
  `${S} .fm-acct-form label{display:grid;gap:8px;grid-column:span 6;font-size:15px;}`,
  `${S} .fm-acct-form .fm-acct-half{grid-column:span 3;}`,
  `${S} .fm-acct-form .fm-acct-acts{grid-column:span 6;margin-top:8px;}`,
  `${S} .fm-acct-empty{display:grid;justify-items:start;gap:20px;}`,
  `${S} .fm-acct-wait{min-height:280px;display:flex;align-items:center;gap:12px;color:var(--muted, currentColor);}`,
  `@media (max-width:899px){${S} .fm-acct-wrap{display:block;padding:20px 20px 72px;}`
    + `${S} .fm-acct-menu{position:static;flex-direction:row;align-items:center;gap:24px;margin:0 -20px 28px;padding:0 20px;overflow-x:auto;scrollbar-width:none;-webkit-overflow-scrolling:touch;}`
    + `${S} .fm-acct-menu::-webkit-scrollbar{display:none;}${S} .fm-acct-menu button{margin:0;}`
    + `${S} .fm-acct-now{gap:32px;}}`,
  `@media (max-width:767px){${S} .fm-acct-now{grid-template-columns:minmax(0,1fr);gap:24px;}${S} .fm-acct-now-photos{gap:12px;}`
    + `${S} :is(.fm-acct-now,.fm-acct-under) .fm-acct-acts .fm-track-btn{flex:1 1 auto;padding:0 16px;}${S} .fm-acct-under > .fm-acct-acts:first-child{width:100%;}`
    + `${S} .fm-acct-cards,${S} .fm-acct-cards.fm-acct-four{grid-template-columns:repeat(2,minmax(0,1fr));gap:32px 12px;}`
    + `${S} .fm-acct-cards[data-first] > li:nth-child(n+3){display:none;}`
    + `${S} .fm-acct-line{flex-direction:column;gap:0;}`
    + `${S} .fm-acct-order{grid-template-columns:minmax(0,1fr);}${S} .fm-acct-wait-list.fm-acct-wait-list,${S} .fm-acct-places{grid-template-columns:minmax(0,1fr);}${S} .fm-acct-wait-list{gap:28px;}`
    + `${S} .fm-acct-lines > li:not(.fm-acct-plain){grid-template-columns:72px minmax(0,1fr) auto;column-gap:14px;}}`,
].join("\n");
