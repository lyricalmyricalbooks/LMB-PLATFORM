// The link page (/links). Every colour, font and corner is a theme variable, so the page always wears the shop's website.
//   fm-lp            page root (data-layout: list | tiles | photo)
//   fm-lp-card       a card   fm-lp-head  its heading   fm-lp-row  one line in it (photo, words, pill)
//   fm-lp-grid       two products side by side           fm-lp-tiles  links as squares (the Tiles layout)
//   fm-lp-top        the big card with a large photo     fm-lp-pill   a free time          fm-lp-go  a button
const S = ".fm-lp";
const edge = "1px solid rgba(var(--fg-rgb),.12)";
const corner = "min(var(--rp-card-radius, 0px), 28px)";
const inner = `calc(${corner} * .6)`;
const pill = "min(var(--btn-radius, var(--rp-card-radius, 0px)), 999px)";

export const LINK_PAGE_CSS = [
  `${S}{min-height:100vh;min-height:100dvh;color:rgb(var(--fg-rgb));}`,
  `${S} main{width:100%;max-width:480px;margin:0 auto;padding:36px 16px 44px;display:flex;flex-direction:column;gap:14px;}`,
  `${S} a{color:inherit;text-decoration:none;}`,
  `${S} a:hover{color:inherit;}`,
  `${S} a:focus-visible{outline:3px solid var(--rp-focus, var(--accent));outline-offset:3px;border-radius:${corner};}`,
  `${S}-shop{display:flex;flex-direction:column;align-items:center;gap:10px;text-align:center;margin-bottom:8px;}`,
  `${S}-face{width:88px;height:88px;border-radius:999px;object-fit:cover;display:block;}`,
  `${S}-logo{height:64px;width:auto;max-width:240px;object-fit:contain;display:block;}`,
  `${S}-name{margin:0;font-family:var(--heading-font, inherit);font-size:30px;line-height:1.08;overflow-wrap:anywhere;}`,
  `${S}-intro{margin:0;max-width:34ch;font-size:16px;line-height:1.45;color:var(--muted, currentColor);text-wrap:balance;}`,
  `${S}-cover{display:block;width:100%;height:clamp(200px,58vw,290px);object-fit:cover;}`,
  `${S}[data-layout="photo"] main{padding-top:22px;}`,
  `@media (min-width:768px){${S}[data-layout="photo"] ${S}-cover{max-width:480px;margin:28px auto 0;border-radius:${corner};}}`,
  `${S}-card{background:var(--surface, transparent);border:${edge};border-radius:${corner};overflow:hidden;}`,
  `${S}-head{margin:0;padding:16px 16px 6px;font-family:var(--heading-font, inherit);font-size:20px;line-height:1.2;overflow-wrap:anywhere;}`,
  `${S}-row{display:flex;align-items:center;gap:12px;min-height:66px;padding:10px 14px 10px 12px;}`,
  `${S}-row + ${S}-row{border-top:${edge};}`,
  `${S}-row img{width:52px;height:52px;object-fit:cover;border-radius:${inner};flex:none;}`,
  `${S}-row[data-plain]{padding-left:16px;}`,
  `${S}-words{flex:1;min-width:0;display:block;overflow-wrap:anywhere;}`,
  `${S}-words b{display:block;font-weight:600;font-size:16px;line-height:1.25;}`,
  `${S}-words small{display:block;margin-top:2px;font-size:14px;line-height:1.35;color:var(--muted, currentColor);}`,
  `${S}-end{flex:none;color:var(--muted, currentColor);}`,
  `${S}-pill{flex:none;padding:7px 11px;border-radius:${pill};background:var(--btn-bg);color:var(--btn-text);font-size:13px;font-weight:600;line-height:1.2;white-space:nowrap;}`,
  `${S}-all{display:block;padding:14px 16px 16px;border-top:${edge};font-weight:600;font-size:15px;text-align:center;}`,
  `${S}-row:hover b,${S}-item:hover b,${S}-tile:hover b,${S}-all:hover{text-decoration:underline;text-underline-offset:3px;}`,
  `${S}-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px 12px;padding:10px 14px 16px;}`,
  `${S}-item img,${S}-item > span:first-child:empty{display:block;width:100%;aspect-ratio:1;object-fit:cover;border-radius:${inner};background:rgba(var(--fg-rgb),.06);margin-bottom:8px;}`,
  `${S}-item b{display:block;font-size:15px;font-weight:600;line-height:1.25;overflow-wrap:anywhere;}`,
  `${S}-item small{display:block;margin-top:2px;font-size:14px;line-height:1.35;color:var(--muted, currentColor);}`,
  `${S}-top{display:block;}`,
  `${S}-top > img{display:block;width:100%;aspect-ratio:16/10;object-fit:cover;}`,
  `${S}-top > span{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:12px;padding:16px;}`,
  `${S}-top b{display:block;font-family:var(--heading-font, inherit);font-size:21px;line-height:1.15;overflow-wrap:anywhere;}`,
  `${S}-top small{display:block;margin-top:4px;font-size:15px;line-height:1.4;color:var(--muted, currentColor);}`,
  `${S}-go{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 18px;border-radius:${pill};background:var(--btn-bg);color:var(--btn-text);font-size:15px;font-weight:600;}`,
  `${S}-tiles{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;}`,
  `${S}-tile{display:flex;flex-direction:column;}`,
  `${S}-tile:last-child:nth-child(odd){grid-column:1/-1;}`,
  `${S}-tile img{display:block;width:100%;height:112px;object-fit:cover;}`,
  `${S}-tile > span{flex:1;display:flex;flex-direction:column;justify-content:center;padding:13px 14px 14px;min-height:64px;}`,
  `${S}-tile b{font-size:15px;font-weight:600;line-height:1.25;overflow-wrap:anywhere;}`,
  `${S}-tile small{margin-top:2px;font-size:14px;color:var(--muted, currentColor);}`,
  `${S}-text{padding:16px;font-size:16px;line-height:1.5;white-space:pre-line;overflow-wrap:anywhere;}`,
  `${S}-text > img{display:block;width:calc(100% + 32px);max-width:none;margin:-16px -16px 14px;max-height:280px;object-fit:cover;}`,
  `${S}-text h2{margin:0 0 6px;font-family:var(--heading-font, inherit);font-size:20px;line-height:1.2;}`,
  `${S}-text p{margin:0;}`,
  `${S}-text a{display:inline-flex;align-items:center;min-height:44px;font-weight:600;text-decoration:underline;text-underline-offset:4px;}`,
  `${S}-hours{display:grid;grid-template-columns:auto 1fr;gap:5px 18px;margin:0 0 6px;font-size:15px;}`,
  `${S}-hours dt{color:var(--muted, currentColor);}`,
  `${S}-hours dd{margin:0;text-align:right;}`,
  `${S}-hours [data-today]{color:rgb(var(--fg-rgb));font-weight:600;}`,
  `${S}-social{display:flex;flex-wrap:wrap;justify-content:center;gap:6px;padding:4px 0;list-style:none;margin:0;}`,
  `${S}-social a{display:grid;place-items:center;width:48px;height:48px;border-radius:999px;}`,
  `${S}-social a:hover{background:rgba(var(--fg-rgb),.08);}`,
].join("\n");
