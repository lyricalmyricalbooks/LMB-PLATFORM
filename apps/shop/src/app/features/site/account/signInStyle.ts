// Signing in (SignInBox.tsx), on the account page and in the panel. Sits on top of ACCOUNT_CSS, which gives it the shop's
// own buttons, fields and headings. Theme variables only.
import { SIDE_TOP_CSS } from "./sidePanelStyle";

const S = ".fm-acct.fm-track";

export const SIGN_IN_CSS = [
  SIDE_TOP_CSS,
  // The account page while signed out: one calm column.
  `${S} .fm-signin-page{box-sizing:border-box;width:100%;max-width:468px;margin:0 auto;padding:clamp(48px,9vw,112px) 24px clamp(72px,10vw,128px);color:rgb(var(--fg-rgb));}`,
  `${S} .fm-signin-page > .fm-acct-u{margin-top:28px;}`,
  // The box.
  `${S} .fm-signin p{margin:0;overflow-wrap:anywhere;}`,
  `${S} .fm-signin strong{font-weight:600;}`,
  `${S} .fm-signin form{display:grid;gap:20px;margin-top:28px;}`,
  `${S} .fm-signin label{display:grid;gap:8px;font-size:15px;}`,
  `${S} .fm-signin .fm-track-btn{width:100%;}`,
  // Six boxes drawn under one real field, so typing, pasting and the phone's "fill in the code" all just work.
  `${S} .fm-signin-code{position:relative;display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:8px;}`,
  `${S} .fm-signin-code span{display:flex;align-items:center;justify-content:center;height:64px;padding:0;font-size:26px;font-variant-numeric:tabular-nums;}`,
  `${S} .fm-signin-code:focus-within span[data-now]{outline:2px solid rgb(var(--fg-rgb));outline-offset:-1px;}`,
  `${S} .fm-signin-code[data-wrong] span:not([data-now]){outline:1px solid var(--danger, currentColor);outline-offset:-1px;}`,
  `${S} .fm-signin-code input{position:absolute;inset:0;width:100%;height:100%;padding:0;border:0;background:transparent !important;color:transparent !important;caret-color:transparent;font-size:16px;letter-spacing:2.4em;outline:none;box-shadow:none !important;cursor:text;}`,
  `${S} .fm-signin-code input::selection{background:transparent;}`,
  `${S} .fm-signin-links{display:flex;flex-wrap:wrap;gap:0 24px;margin-top:12px;}`,
  `${S} .fm-signin-links button:disabled{opacity:.6;cursor:default;text-decoration:none;}`,
  `${S} .fm-signin .fm-signin-bad{color:var(--danger, currentColor);}`,
  `${S} .fm-signin-or{margin-top:28px;padding-top:28px;border-top:1px solid color-mix(in srgb, currentColor 16%, transparent);display:grid;gap:20px;}`,
].join("\n");
