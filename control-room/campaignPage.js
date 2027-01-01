// The page a campaign's link opens (control-room/marketing.js): one promise, one website to start from and one button, in
// the look of Colophon's public website (waitlist/site.css). Drawn by the server, so it needs no script; the button takes
// the visitor to sign-up with that website picked and the campaign's name in the address.
import { artSvg } from "./artwork.js";
import { saysDays } from "./marketingWords.js";

const escape = (text) => String(text ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const LOGO = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="7" cy="7" r="4.5"/><circle cx="17" cy="7" r="4.5"/><rect x="2.5" y="12" width="19" height="10" rx="4"/></svg>';

/** What every campaign's page says under the promise: a drawing, a colour, a few words, a line. */
const FACTS = [
  ["globe", "sky", "A website you can change", "Every word, photo and colour is yours."],
  ["card", "lilac", "Paid straight to you", "Cards go through your own Stripe account."],
  ["parcel", "apricot", "Orders, stock and parcels", "All in one place, on your phone or computer."],
];
const CLASS = { sky: "sky", lilac: "lil", apricot: "apr", mint: "mint" };

const CSS = `
.go-hero{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.05fr);gap:var(--gap);padding:20px 0 var(--gap)}
.go-say{display:flex;flex-direction:column;align-items:flex-start;justify-content:space-between;gap:48px;min-height:620px;padding:56px var(--pad);border-radius:var(--round);background:#fff}
.go-say h1{font-size:clamp(46px,6vw,84px);line-height:.97;letter-spacing:-.05em}
.go-say p{max-width:32ch;margin-bottom:28px;font-size:21px;line-height:1.4}
.go-free{display:block;margin-top:16px;font-size:17px;font-weight:500}
.go-shot{padding:44px 44px 0;border-radius:var(--round);background:var(--apr);overflow:hidden}
.go-shot img{height:100%;object-fit:cover;object-position:50% 0;border-radius:22px 22px 0 0}
.go-facts{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:var(--gap);padding:0 0 var(--gap)}
.go-facts li{display:flex;flex-direction:column;gap:6px;padding:34px 34px 32px;border-radius:var(--round)}
.go-facts svg{width:104px;height:74px;margin-bottom:34px}.go-facts b{font-size:23px;font-weight:600;letter-spacing:-.025em;line-height:1.15}
.go-foot{display:flex;flex-wrap:wrap;gap:6px 28px;padding:12px 4px 40px;font-size:16px}
.go-foot a{display:inline-flex;align-items:center;min-height:44px}
@media (max-width:1000px){.go-hero{grid-template-columns:1fr}.go-say{min-height:0;gap:36px}.go-shot{height:520px}}
@media (max-width:720px){.go-say{padding:32px 26px 30px}.go-say p{font-size:19px}.go-say .btn{width:100%}.go-shot{height:400px;padding:26px 26px 0}.go-facts{grid-template-columns:1fr;gap:12px}.go-facts li{padding:26px;display:grid;grid-template-columns:84px 1fr;column-gap:20px;align-items:center}.go-facts svg{grid-row:1/3;width:84px;height:60px;margin:0}.go-facts b{align-self:end;font-size:19px}.go-facts span{align-self:start;font-size:16px}}`;

/** Fonts and the public site's own sheet and pictures, and nothing else. */
const POLICY = "default-src 'none'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'self'";

export function drawCampaignPage({ campaign, starter, style, site }) {
  const to = (path, more = {}) => `${path}?${new URLSearchParams({ ...more, by: "campaign", go: campaign.id })}`.replace(/&/g, "&amp;");
  const join = to("/join/", { starter: starter.id, style, name: starter.name });
  const picture = `/control/pictures/${starter.id}-${style}.webp`;
  const title = escape(campaign.headline);
  const line = escape(campaign.line);
  const free = campaign.trialDays && !saysDays(campaign.headline) && !saysDays(campaign.line) ? `<small class="go-free">Free for ${Number(campaign.trialDays)} days. No card needed.</small>` : "";
  return {
    status: 200,
    headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex", "Content-Security-Policy": POLICY },
    html: `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title} · Colophon</title><meta name="description" content="${line}">
<meta property="og:title" content="${title}"><meta property="og:description" content="${line}"><meta property="og:image" content="${site}${picture}"><meta property="og:type" content="website">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wght@400..700&amp;display=swap"><link rel="stylesheet" href="/waitlist/site.css"><style>${CSS}</style></head>
<body><div class="w"><header class="bar"><a class="wm" href="${to("/")}">${LOGO}Colophon</a><nav class="wide" aria-label="Main"><a href="${to("/websites")}">Websites</a><a href="${to("/pricing")}">Pricing</a></nav><a class="btn small" href="${join}">Start your shop</a></header>
<main><section class="go-hero"><div class="go-say"><h1>${title}</h1><div><p>${line}</p><a class="btn" href="${join}">Start with this website</a>${free}</div></div><div class="go-shot"><img src="${picture}" alt="A sample shop wearing the ${escape(starter.name)} website"></div></section>
<ul class="go-facts">${FACTS.map(([art, tint, name, words]) => `<li class="${CLASS[tint]}">${artSvg(art, tint)}<b>${name}</b><span>${words}</span></li>`).join("")}</ul></main>
<footer class="go-foot"><a href="${to("/websites")}">See the other websites</a><a href="${to("/pricing")}">What it costs</a><a href="/privacy/">Privacy</a></footer></div></body></html>`,
  };
}
