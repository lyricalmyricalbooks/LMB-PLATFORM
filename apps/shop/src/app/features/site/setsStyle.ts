// The Pick a set page (SetsPage.tsx). Tokens only, so it follows the shop's own look; buttons and headings are the order
// slip's (trackingStyle.ts), which the shop's page style already reshapes.
export const SETS_CSS = `
.fm-sets{--s-gap:clamp(20px,2.4vw,32px)}
.fm-sets-tabs{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:28px}
.fm-sets-tabs button{min-height:44px;padding:0 18px;border:1px solid rgba(var(--fg-rgb),.28);border-radius:999px;background:transparent;color:inherit;font:inherit;font-size:15px;cursor:pointer}
.fm-sets-tabs button[aria-pressed="true"]{background:rgb(var(--fg-rgb));color:var(--bg-color);border-color:transparent}
.fm-sets-top{display:flex;flex-wrap:wrap;align-items:end;justify-content:space-between;gap:16px 48px;margin-bottom:clamp(28px,5vw,64px)}
.fm-sets-top h1{font-size:clamp(38px,6vw,76px);line-height:1;max-width:14ch;overflow-wrap:anywhere;text-wrap:balance}
.fm-sets-top p{margin:0;max-width:34ch;font-size:16px;line-height:1.55;color:var(--muted,currentColor)}
.fm-sets-shelf{display:grid;grid-template-columns:repeat(var(--s-cols,5),minmax(0,1fr));gap:calc(var(--s-gap)*1.6) var(--s-gap);margin:0;padding:0;list-style:none}
.fm-sets-item{display:flex;flex-direction:column;min-width:0;text-align:center}
.fm-sets-photo{position:relative;display:flex;align-items:end;justify-content:center;aspect-ratio:3/4;transition:transform .18s ease}
.fm-sets-photo img{display:block;max-width:100%;max-height:100%;object-fit:contain;border-radius:3px}
.fm-sets-blank{width:100%;height:100%;border-radius:3px;background:rgba(var(--fg-rgb),.08)}
.fm-sets-item[data-in] .fm-sets-photo{transform:translateY(-8px)}
.fm-sets-tick{position:absolute;top:-10px;right:-10px;display:grid;place-items:center;min-width:38px;height:38px;padding:0 6px;border-radius:999px;background:var(--accent);color:var(--on-accent,rgb(var(--fg-rgb)));box-shadow:0 0 0 4px var(--bg-color);font-size:15px;font-weight:700}
.fm-sets-item h2{margin:18px 0 0;font:inherit;font-size:16px;font-weight:650;line-height:1.35;overflow-wrap:anywhere}
.fm-sets-item h2 a{color:inherit;text-decoration:none}.fm-sets-item h2 a:hover{text-decoration:underline;text-underline-offset:3px}
.fm-sets-own{margin:4px 0 14px;font-size:14px;color:var(--muted,currentColor)}
.fm-sets-item select{width:100%;min-height:44px;margin-bottom:8px;padding:0 12px;border:1px solid rgba(var(--fg-rgb),.28);border-radius:var(--rp-card-radius,0);background:var(--bg-color);color:inherit;font:inherit;font-size:16px}
.fm-sets-acts{display:flex;gap:8px;margin-top:auto}
.fm-sets-acts .fm-track-btn{flex:1;min-width:0;padding:0 6px;letter-spacing:.02em}
.fm-sets-acts .fm-sets-more{flex:none;width:48px;padding:0;font-size:20px}
.fm-sets .fm-track-btn:disabled{cursor:not-allowed}
.fm-sets-bar{position:sticky;bottom:0;z-index:20;margin-top:clamp(36px,6vw,72px);background:var(--accent);color:var(--on-accent,rgb(var(--fg-rgb)))}
.fm-sets-bar>div{display:flex;align-items:center;gap:16px 28px;max-width:1280px;margin:0 auto;padding:18px clamp(20px,4vw,48px)}
.fm-sets-slots{display:flex;gap:10px;margin:0;padding:0;list-style:none}
.fm-sets-slots li{width:52px;height:72px}
.fm-sets-slots button,.fm-sets-slots span{display:grid;place-items:center;width:100%;height:100%;padding:0;border:0;border-radius:4px;background:transparent;color:inherit;font:inherit;font-size:18px;font-weight:650;overflow:hidden}
.fm-sets-slots button{cursor:pointer}.fm-sets-slots span{border:2px dashed currentColor;opacity:.62}
.fm-sets-slots img{width:100%;height:100%;object-fit:cover}
.fm-sets-say{flex:1;min-width:0}.fm-sets-say strong{display:block;font-size:clamp(19px,2vw,26px);line-height:1.2}.fm-sets-say p{margin:4px 0 0;font-size:14px;line-height:1.45}
/* Not .fm-track-btn: the shop's usual button is the bar's own colour and would vanish on it. */
.fm-sets-bar .fm-sets-go{display:inline-flex;align-items:center;justify-content:center;min-height:54px;padding:0 26px;border:0;border-radius:var(--tpl-btn-radius,var(--btn-radius,0));background:var(--on-accent,rgb(var(--fg-rgb)));color:var(--accent);font:inherit;font-size:16px;font-weight:700;cursor:pointer}
.fm-sets-bar .fm-sets-go:disabled{opacity:.76;cursor:not-allowed}
.fm-sets-bar button:focus-visible{outline:2px solid currentColor;outline-offset:3px}
@media (max-width:1100px){.fm-sets-shelf{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media (max-width:767px){
.fm-sets-acts{gap:6px}.fm-sets-acts .fm-track-btn{padding:0 4px;letter-spacing:0;font-size:13px;white-space:nowrap}.fm-sets-acts .fm-sets-more{width:44px}
.fm-sets-say p.is-hint{display:none}
.fm-sets-shelf{grid-template-columns:repeat(2,minmax(0,1fr))}
.fm-sets-top{margin-bottom:32px}
.fm-sets-bar>div{flex-wrap:wrap;gap:10px 16px;padding:12px 20px calc(12px + env(safe-area-inset-bottom))}
.fm-sets-slots li{width:40px;height:56px}.fm-sets-slots{gap:6px}
.fm-sets-say{text-align:right}.fm-sets-say p{font-size:13px}
.fm-sets-bar .fm-sets-go{width:100%}
}
@media (max-width:767px){.fm-sets-bar[data-count="4"] .fm-sets-slots li,.fm-sets-bar[data-count="5"] .fm-sets-slots li{width:30px;height:42px}}
@media (prefers-reduced-motion:reduce){.fm-sets-photo{transition:none}}
`;
