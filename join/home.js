// The shop's own Home, drawn small beside the sign-up questions (approved design, 23 December 2026): what they are about to
// get, with their name on it and the cards their answers bring. It follows the real page in the shop's admin
// (apps/shop/src/app/admin/overview/SetupHome.tsx, setupCards.ts); home.test.js fails when the cards' words drift apart.
// Nothing in it can be pressed. The admin is in English, so this is too.
import { ICONS } from "./icons.js";

/** The first three websites the shop would be shown (admin websiteChoice.ts startersForKind). */
export const WEBSITES = Object.freeze({
  products: ["juniper-slow-season", "juniper-catalogue", "aurel-editorial"],
  services: ["starter-salon", "juniper-slow-season", "juniper-catalogue"],
});

const CARDS = Object.freeze({
  product: ["Add your first product", "A photo, a name and a price."],
  service: ["Add your first service", "A photo, a name and a price."],
  pay: ["Get paid", "About 5 minutes, with your bank details."],
  delivery: ["Check your delivery prices", "Filled in with usual prices."],
  hours: ["Set when people can book", "Your days, hours and place."],
  address: ["Get your web address", "Your own, or a new one."],
});

/** What the Home shows for the answers so far: { title, cards [{ id, title, note }], needs, menu, websites } (pure). */
export function homeView({ name = "", things = true, booked = false, productsFirst = false } = {}) {
  const kind = booked && things ? "both" : booked ? "services" : "products";
  const ids = kind === "products" ? ["product", "pay", "delivery", "address"]
    : kind === "services" ? ["service", "pay", "hours", "address"]
      : productsFirst ? ["product", "service", "pay", "delivery", "hours", "address"] : ["service", "product", "pay", "hours", "delivery", "address"];
  const first = kind === "services" || (kind === "both" && !productsFirst) ? "one service" : "one product";
  return {
    kind,
    title: name ? `Let's get ${name} open` : "Let's get your shop open",
    cards: ids.map((id) => ({ id, title: CARDS[id][0], note: CARDS[id][1] })),
    needs: `Still needs a website, ${first} and a way to get paid.`,
    menu: [["home", "Home"], ...(kind === "services" ? [["calendar", "Calendar"], ["customers", "Clients"], ["messages", "Messages"], ["orders", "Sales"]]
      : [["orders", "Orders"], ["messages", "Messages"], ["products", "Products"], ...(kind === "both" ? [["calendar", "Calendar"]] : []), ["customers", "Customers"]]),
    ["ways", "Ways to sell"], ["marketing", "Marketing"], ["analytics", "Analytics"], ["store", "Online store"], ["settings", "Settings"]],
    websites: WEBSITES[kind === "services" ? "services" : "products"],
  };
}

const esc = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const icon = (id) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${ICONS[id]}</svg>`;

/** Draws it into `box`, only when something it shows has changed. `website` is one picked before signing up. */
export function drawHome(box, answers, { making = false, website = null } = {}) {
  const v = homeView(answers), name = answers.name || "Your shop", cards = v.cards.length;
  const hero = website
    ? `<div class="mh-hero"><b>Your website</b><small>${esc(website.name)}</small><span class="mh-shot"><img src="${website.lookStyle ? `/control/pictures/${website.look}-${website.lookStyle}.webp` : `./phones/${website.look}.webp`}" alt=""></span></div>`
    : `<div class="mh-hero" data-next><b>Choose your website</b><small>You can change it any time.</small><span class="mh-phones">${v.websites.map((id) => `<img src="./phones/${id}.webp" alt="">`).join("")}</span></div>`;
  const html = `<div class="mh-side"><p><i>${esc(name[0].toUpperCase())}</i><span><b>${esc(name)}</b><small>Colophon</small></span></p>${v.menu.map(([id, label], i) => `<span class="mh-item"${i ? "" : " data-on"}>${icon(id)}${label}</span>`).join("")}</div>
<div class="mh-page"><div class="mh-top"><span>Search products, orders, customers…</span><em>${making ? '<i class="spin"></i>Making your shop' : "Shop closed"}</em></div>
<div class="mh-head"><div><b>${esc(v.title)}</b><small>Start anywhere. Everything saves as you go.</small></div><span>0 of ${cards + 1} done</span></div>
<div class="mh-grid" data-cards="${cards}">${hero}${v.cards.map((c) => `<div class="mh-card"><span>${icon(c.id)}${icon("arrow")}</span><b>${c.title}</b><small>${c.note}</small></div>`).join("")}</div>
<div class="mh-bar"><div><b>Open your shop</b><small>${v.needs}</small></div><span>Open my shop</span></div></div>`;
  if (box.dataset.drawn === html) return;
  box.dataset.drawn = html;
  box.innerHTML = html;
}
