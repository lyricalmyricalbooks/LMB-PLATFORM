// The side panel (SidePanel.tsx): in from the right on a computer, up from the bottom on a phone. Theme variables only.
const S = ".fm-acct.fm-track";

/** A panel's title beside its Close, also on the account page's own sign-in box. */
export const SIDE_TOP_CSS = [
  `${S} .fm-side-top{display:flex;align-items:baseline;justify-content:space-between;gap:20px;margin-bottom:12px;}`,
  `${S} .fm-side-top :is(h1,h2){margin:0;font-size:clamp(30px,3.4vw,40px);line-height:1.1;letter-spacing:-0.015em;text-transform:var(--acct-case, none);text-wrap:balance;outline:none;}`,
  `${S} .fm-side-top .fm-acct-u{flex:none;}`,
].join("\n");

export const SIDE_PANEL_CSS = [
  SIDE_TOP_CSS,
  `.fm-side-shade{position:fixed;inset:0;z-index:80;background:rgba(var(--overlay-rgb, 0, 0, 0), 0.45);}`,
  `${S}.fm-side-panel{position:fixed;z-index:90;top:0;right:0;bottom:0;box-sizing:border-box;width:min(100%,520px);min-height:0;overflow-y:auto;overscroll-behavior:contain;--side-foot:28px;padding:clamp(28px,4vw,56px) clamp(28px,4vw,56px) var(--side-foot);color:rgb(var(--fg-rgb));outline:none;}`,
  `@media (max-width:640px){${S}.fm-side-panel{top:auto;left:0;width:100%;max-height:92dvh;--side-foot:calc(20px + env(safe-area-inset-bottom));padding:24px 20px var(--side-foot);}}`,
].join("\n");

/** Returning, cancelling and changing the address of an order (OrderPanels.tsx). */
export const ORDER_PANEL_CSS = [
  `${S} .fm-ask{display:grid;gap:28px;margin-top:24px;}`,
  `${S} .fm-ask p{margin:0;overflow-wrap:anywhere;}`,
  `${S} .fm-ask fieldset{min-width:0;margin:0;padding:0;border:0;}`,
  `${S} .fm-ask legend,${S} .fm-ask-label{padding:0;margin:0 0 8px;font-size:16px;font-weight:600;}`,
  `${S} .fm-ask label:has(> .fm-track-input){display:grid;gap:8px;font-size:15px;}`,
  `${S} .fm-ask textarea.fm-track-input{padding:12px 16px;min-height:104px;resize:vertical;}`,
  // The browser's own arrow sits hard against the edge: ours takes the text colour and lines up with the padding.
  `${S} .fm-ask-select{position:relative;display:block;}`,
  `${S} .fm-ask-select select.fm-track-input{appearance:none;padding-right:44px;cursor:pointer;}`,
  `${S} .fm-ask-select::after{content:"";position:absolute;right:20px;top:50%;width:8px;height:8px;margin-top:-7px;border-right:1.5px solid currentColor;border-bottom:1.5px solid currentColor;transform:rotate(45deg);pointer-events:none;}`,
  `${S} .fm-ask .fm-track-btn{width:100%;}`,
  `${S} .fm-ask-lines{margin:0;padding:0;list-style:none;border-bottom:1px solid color-mix(in srgb, currentColor 16%, transparent);}`,
  `${S} .fm-ask-lines > li{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:16px;align-items:center;padding:14px 0;border-top:1px solid color-mix(in srgb, currentColor 16%, transparent);}`,
  `${S} .fm-ask-lines label{display:grid;grid-template-columns:24px 72px minmax(0,1fr);gap:16px;align-items:center;cursor:pointer;}`,
  `${S} .fm-ask-lines strong{display:block;font-weight:600;overflow-wrap:anywhere;}`,
  `${S} .fm-ask-lines .fm-ask-select select.fm-track-input{width:auto;min-width:108px;padding:0 40px 0 16px;}`,
  `${S} .fm-ask-lines .fm-ask-select::after{right:16px;}`,
  `${S} .fm-ask input:is([type="checkbox"],[type="radio"]){width:22px;height:22px;margin:0;accent-color:var(--accent);cursor:pointer;}`,
  `${S} .fm-ask-pick{display:flex;align-items:center;gap:14px;min-height:44px;cursor:pointer;}`,
  `${S} .fm-ask-two{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:20px 16px;}`,
  `${S} .fm-ask-two > :nth-child(-n+2){grid-column:1 / -1;}`,
  // Always in reach, however many items the order holds.
  `${S} .fm-ask-send{position:sticky;bottom:calc(-1 * var(--side-foot));z-index:1;display:grid;gap:14px;margin-bottom:calc(-1 * var(--side-foot));padding:16px 0 var(--side-foot);background:var(--bg-color);}`,
  `${S} .fm-ask-bad{color:var(--danger, currentColor);}`,
].join("\n");
