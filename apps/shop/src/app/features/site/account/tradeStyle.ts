// The trade order page (TradeOrder.tsx): one row per product with its price steps, beside a total that stays in view (along
// the bottom on phones). Theme variables only.
const S = ".fm-acct.fm-track";
const HAIR = "color-mix(in srgb, currentColor 16%, transparent)";

export const TRADE_CSS = [
  `${S} .fm-trade{display:grid;grid-template-columns:minmax(0,1fr) minmax(300px,372px);gap:clamp(32px,4vw,56px);align-items:start;margin-top:clamp(20px,3vw,36px);font-variant-numeric:tabular-nums;}`,
  `${S} .fm-trade :is(p,ul,ol,h2){margin:0;padding:0;list-style:none;}`,
  `${S} .fm-trade-who{display:flex;flex-wrap:wrap;gap:0 14px;padding-bottom:24px!important;}`,
  `${S} .fm-trade-who span{color:var(--muted, currentColor);}`,
  `${S} .fm-trade-list > .fm-track-input{width:100%;box-sizing:border-box;margin-bottom:20px;}`,
  `${S} .fm-trade-none{padding:24px 0!important;}`,
  `${S} .fm-trade-row{display:grid;grid-template-columns:96px minmax(0,1fr) minmax(230px,300px) 128px 86px;gap:20px;align-items:center;padding:14px 0;border-top:1px solid ${HAIR};}`,
  `${S} .fm-trade-row:last-child{border-bottom:1px solid ${HAIR};}`,
  `${S} .fm-trade-row .fm-acct-photo{aspect-ratio:1/1;border-radius:min(var(--rp-card-radius, 0px), 12px);}`,
  `${S} .fm-trade-name{min-width:0;}`,
  `${S} .fm-trade-name h2{font-size:19px;line-height:1.25;letter-spacing:-0.01em;text-transform:var(--acct-case, none);overflow-wrap:anywhere;}`,
  `${S} .fm-trade-name p{margin-top:3px;font-size:15px;line-height:1.4;}`,
  `${S} .fm-trade-steps{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:3px;font-size:14px;line-height:1.35;}`,
  `${S} .fm-trade-steps li{padding:9px 0 0 2px;border-top:3px solid ${HAIR};color:var(--muted, currentColor);}`,
  `${S} .fm-trade-steps b{display:block;font-weight:400;font-size:17px;}`,
  `${S} .fm-trade-steps li[data-on]{border-top-color:var(--accent);color:rgb(var(--fg-rgb));}`,
  `${S} .fm-trade-steps li[data-on] b{font-weight:600;}`,
  `${S} .fm-trade-qty{display:grid;grid-template-columns:40px minmax(0,1fr) 40px;height:48px;border:1px solid currentColor;border-radius:var(--btn-radius, 0px);overflow:hidden;}`,
  `${S} .fm-trade-qty[data-empty]{border-color:color-mix(in srgb, currentColor 40%, transparent);}`,
  `${S} .fm-trade-qty :is(button,input){min-width:0;padding:0;border:0;background:none;color:inherit;font:inherit;font-size:17px;text-align:center;}`,
  `${S} .fm-trade-qty button{display:grid;place-items:center;cursor:pointer;}`,
  `${S} .fm-trade-qty button:disabled{opacity:.35;cursor:default;}`,
  `${S} .fm-trade-qty :is(button,input):focus-visible{outline:2px solid currentColor;outline-offset:-4px;}`,
  `${S} .fm-trade-sum{text-align:right;font-size:18px;}`,
  `${S} .fm-trade-total{position:sticky;top:calc(var(--fm-header-offset, 0px) + 20px);display:grid;gap:18px;padding:30px 28px 28px;background:var(--surface, transparent);border:1px solid ${HAIR};border-radius:var(--rp-card-radius, 0px);}`,
  `${S} .fm-trade-pair{display:flex;justify-content:space-between;align-items:baseline;gap:16px;}`,
  `${S} .fm-trade-least{display:grid;gap:10px;}`,
  `${S} .fm-trade-meter{display:block;height:8px;background:${HAIR};border-radius:var(--btn-radius, 0px);overflow:hidden;}`,
  `${S} .fm-trade-meter i{display:block;height:100%;background:var(--accent);transition:width .25s ease;}`,
  `${S} .fm-trade-total label{display:grid;gap:8px;}`,
  `${S} .fm-trade-total label input{width:100%;box-sizing:border-box;min-height:46px;background:transparent;}`,
  `${S} .fm-trade-big{padding-top:18px!important;border-top:1px solid ${HAIR};}`,
  `${S} .fm-trade-big strong{font-weight:500;font-size:32px;line-height:1.1;letter-spacing:-0.02em;}`,
  `${S} .fm-trade-total .fm-track-btn{width:100%;justify-content:center;}`,
  `${S} .fm-trade-note{font-size:18px;max-width:56ch;}`,
  `${S} .fm-trade-ask{display:grid;gap:20px;max-width:560px;}`,
  `${S} .fm-trade-ask :is(p,label){margin:0;}`,
  `${S} .fm-trade-ask label{display:grid;gap:8px;}`,
  `${S} .fm-trade-ask .fm-track-input{width:100%;box-sizing:border-box;}`,
  `${S} .fm-trade-ask textarea{padding-top:14px;resize:vertical;}`,
  `${S} .fm-trade-ask .fm-track-btn{justify-self:start;}`,
  // By the list's own width: some websites keep their menu beside the page.
  `${S} .fm-trade-list{container-type:inline-size;min-width:0;}`,
  `@container (max-width:820px){${S} .fm-trade-row{grid-template-columns:84px minmax(0,1fr) 128px;gap:12px 18px;}${S} .fm-trade-steps{grid-column:2 / -1;grid-row:2;}${S} .fm-trade-sum{display:none;}}`,
  `@media (max-width:899px){${S} .fm-trade{grid-template-columns:minmax(0,1fr);padding-bottom:150px;}`
    + `${S} .fm-trade-row{grid-template-columns:76px minmax(0,1fr) 116px;gap:12px 14px;padding:16px 0;}${S} .fm-trade-steps{grid-column:1 / -1;}${S} .fm-trade-name h2{font-size:17px;}${S} .fm-trade-qty{height:44px;grid-template-columns:36px minmax(0,1fr) 36px;}`
    + `${S} .fm-trade-total{position:fixed;z-index:40;inset:auto 0 0 0;top:auto;gap:12px;padding:14px 20px calc(16px + env(safe-area-inset-bottom, 0px));border-width:1px 0 0;border-radius:0;background:var(--surface-solid, var(--bg-color));}`
    + `${S} .fm-trade-total .fm-trade-wide{display:none;}${S} .fm-trade-big{padding-top:0!important;border:0;}${S} .fm-trade-big strong{font-size:24px;}}`,
].join("\n");
