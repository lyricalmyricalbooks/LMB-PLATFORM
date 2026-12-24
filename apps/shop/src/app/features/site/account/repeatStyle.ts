// "Your deliveries" in the account (AccountRepeats.tsx): the next one large with its dates on a line, the others below it.
// Theme variables only.
const S = ".fm-acct.fm-track";
const HAIR = "color-mix(in srgb, currentColor 34%, transparent)";

export const REPEAT_CSS = [
  `${S} .fm-dlv{margin-top:clamp(28px,4vw,40px);display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);background:var(--surface, transparent);border-radius:var(--rp-card-radius, 0px);overflow:hidden;}`,
  `${S} .fm-dlv > .fm-acct-photo{aspect-ratio:auto;min-height:100%;}`,
  `${S} .fm-dlv > .fm-acct-photo img{position:absolute;inset:0;}`,
  `${S} .fm-dlv-body{display:grid;align-content:space-between;gap:32px;min-width:0;min-height:460px;box-sizing:border-box;padding:clamp(24px,3.4vw,44px);}`,
  `${S} .fm-dlv p{margin:0;overflow-wrap:anywhere;}`,
  `${S} .fm-dlv h2{margin:0 0 12px;font-size:clamp(28px,3vw,40px);line-height:1.1;letter-spacing:-0.02em;text-transform:var(--acct-case, none);text-wrap:balance;overflow-wrap:anywhere;}`,
  `${S} .fm-dlv-road{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));margin:0;padding:0;list-style:none;}`,
  `${S} .fm-dlv-road li{position:relative;padding:28px 6px 0 0;font-size:15px;line-height:1.35;}`,
  `${S} .fm-dlv-road li::before{content:"";position:absolute;top:7px;left:0;right:0;height:1px;background:${HAIR};}`,
  `${S} .fm-dlv-road li:last-child::before{background:linear-gradient(90deg, ${HAIR}, transparent);}`,
  `${S} .fm-dlv-road li::after{content:"";position:absolute;top:0;left:0;box-sizing:border-box;width:15px;height:15px;border-radius:50%;border:1px solid currentColor;background:var(--surface, var(--bg-color));}`,
  `${S} .fm-dlv-road li[data-done]::after{background:var(--accent);border-color:var(--accent);}`,
  `${S} .fm-dlv-road span{display:block;color:var(--muted, currentColor);}`,
  `${S} .fm-dlv-do{display:grid;gap:14px;}`,
  `${S} .fm-dlv-do > .fm-acct-links{margin:0;padding:0;gap:0 26px;}`,
  `${S} .fm-dlv-note{border-left:3px solid var(--accent);padding-left:16px;display:grid;gap:4px;}`,
  `${S} .fm-dlv [role="group"]{display:grid;gap:16px;padding:0;border:0;}`,
  `${S} .fm-dlv-said{margin:20px 0 0;}`,
  `${S} .fm-dlv-more{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;margin:16px 0 0;padding:0;list-style:none;}`,
  `${S} .fm-dlv-more > li{display:grid;grid-template-columns:minmax(110px,34%) minmax(0,1fr);border:1px solid color-mix(in srgb, currentColor 16%, transparent);border-radius:var(--rp-card-radius, 0px);overflow:hidden;}`,
  `${S} .fm-dlv-more .fm-acct-photo{aspect-ratio:auto;min-height:190px;height:100%;}`,
  `${S} .fm-dlv-more .fm-acct-photo img{position:absolute;inset:0;}`,
  `${S} .fm-dlv-small{display:flex;flex-direction:column;min-width:0;padding:22px 24px 12px;}`,
  `${S} .fm-dlv-small h3{margin:0 0 4px;font:inherit;font-size:18px;font-weight:600;letter-spacing:0;text-transform:none;overflow-wrap:anywhere;}`,
  `${S} .fm-dlv-small p{margin:0;overflow-wrap:anywhere;}`,
  `${S} .fm-dlv-small > :is(.fm-acct-links,.fm-acct-u){margin-top:auto;padding-top:10px;align-self:flex-start;}`,
  `@media (max-width:899px){${S} .fm-dlv{grid-template-columns:minmax(0,1fr);}${S} .fm-dlv > .fm-acct-photo{min-height:0;aspect-ratio:4 / 3;}${S} .fm-dlv-body{min-height:0;gap:26px;}`
    + `${S} .fm-dlv-do .fm-acct-acts .fm-track-btn{flex:1 1 0;width:auto;min-width:0;padding:0 14px;}${S} .fm-dlv-do .fm-acct-acts .fm-track-btn:first-child:not(:only-child){flex-grow:1.7;}}`,
  `@media (max-width:767px){${S} .fm-dlv-more{grid-template-columns:minmax(0,1fr);}${S} .fm-dlv-road li{font-size:14px;}}`,
].join("\n");
