// Live demo shops (next starters plan phase 3): every starter as a sample shop anyone can click around before signing up,
// served by the platform site at /demo/ (vite.demo.config.ts, site/build.js). The front page links to each one.
//
//   /demo/?starter=aurel-editorial&style=sand&sells=clothing
//
// The starter is applied the way Choose your look applies it (applyStarter, in the style, with its sample photos and
// sample products) and handed to the shop's own pages through the preview snapshot, like Studio's preview and the
// accessibility fixture. The address then becomes the shop's page with ?preview=true, so the shop never reads or writes a
// database. The choice is kept for the tab, so a link inside the shop (or a reload) stays in the same starter.
//
// The starter library (/demo/starters/ and /demo/starters/<id>, round three phase 2b) is served by the same page: it
// draws itself (libraryPage.ts) and opens sample shops in frames, which leave out the sample bar (`frame=1`).
import { demoDesign, demoChoice, demoShopName, demoShipping, DEMO_KEY, underBase } from "./demoShop";
import { frenchSample } from "./sampleFrench";
import { libraryRoute } from "./starterLibrary";
import { ownShopState, readOwnLook } from "./ownShop";

const route = libraryRoute(location.pathname, import.meta.env.BASE_URL);
if (route) await (await import("./libraryPage")).showLibrary(route);
else await showShop();

async function showShop() {
  const params = new URLSearchParams(location.search);
  // Sign-up's live preview (join/, 25 November 2026) shows a starter inside "Your new store" with the brand name being
  // typed: ?name= is that name and ?embed=1 leaves out the sample bar. An embedded demo never keeps its choice for the
  // tab, so the visitor's own /demo/ visits aren't changed by it.
  const embedded = params.get("embed") === "1";
  const shopName = demoShopName(params.get("name"));
  let saved: Record<string, string> | null = null;
  try { saved = JSON.parse(sessionStorage.getItem(DEMO_KEY) || "null"); } catch { saved = null; }
  const fresh = params.has("starter") || embedded;
  const french = (params.get("lang") ?? (!fresh ? saved?.lang : null)) === "fr";
  const country = (params.get("country") ?? (!fresh ? saved?.country : null)) === "US" ? "US" : "CA";
  if (fresh) saved = null;
  const choice = demoChoice({ starter: params.get("starter") || saved?.starter, style: params.get("style") || saved?.style, sells: params.get("sells") || saved?.sells, kind: params.get("kind") || saved?.kind, lead: params.get("lead") || saved?.lead });
  if (!embedded) try { sessionStorage.setItem(DEMO_KEY, JSON.stringify({ ...choice, country, lang: french ? "fr" : "en" })); } catch { /* the starter is still shown */ }

  const sample = demoDesign(choice, import.meta.env.BASE_URL, shopName, french);
  const { design, books, pages, name, sells, shopName: shownName, bookingSamples, collections } = french ? frenchSample(sample) : sample;
  // "See your own shop" (see-your-shop/): the visitor's own name, products and photos in this starter, never a sample.
  let own = null;
  try { own = params.get("own") === "1" ? readOwnLook(localStorage) : null; } catch { own = null; }
  document.documentElement.lang = french ? "fr-CA" : "en";
  document.title = name + (french ? " · Boutique fictive" : " · Sample shop");
  const win = window as any;
  const ownShop = own ? underBase(ownShopState(own, choice.starter, choice.style, { french, currency: country === "US" ? "USD" : "CAD" }), import.meta.env.BASE_URL) : null;
  if (own) document.title = own.name;
  win.__studioPreviewDesign = ownShop?.design ?? design;
  // `sells` makes the shop read as that kind of shop (its words, menu and banner), as a real shop's settings do. No draft
  // status is set, so the shop shows no "your live shop" banner: there is no Studio behind a demo.
  // The snapshot is the whole shop: nothing is read from a database (features/site/useSiteData.ts readSiteData).
  win.__studioPreviewOnly = true;
  // A shop with services takes bookings, so its header, phone menu and footer show "Book a time" as a live one's do: a
  // booking starter, or any starter shown as Services or Both (its Book a time page shows the sample services).
  const takesBookings = choice.kind !== "products" && (bookingSamples.starterServices.length > 0 || choice.kind === "services" || choice.kind === "both");
  win.__studioPreviewState = ownShop?.state ?? { demoCurrency: country === "US" ? "USD" : "CAD", settings: { design, sells, collections, ...(choice.kind === "both" ? { sellsProducts: true, shopKind: "both", shopLead: choice.lead ?? "services" } : choice.kind ? { shopKind: choice.kind } : {}), ...(takesBookings ? { bookingsLive: true } : {}), info: { name: shownName } }, books, pages, ...bookingSamples, shippingProfiles: demoShipping(books) };

  if (params.get("preview") !== "true") {
    const url = new URL(location.href);
    for (const key of ["starter", "style", "sells", "kind", "lead", "frame", "name", "embed", "own"]) url.searchParams.delete(key);
    url.searchParams.set("preview", "true");
    history.replaceState(null, "", url);
  }
  await import("../main");
  if (!embedded && params.get("frame") !== "1" && window.top === window) showSampleBar(name, choice, french, country);
}

/**
 * The one thing on the page that isn't the shop: a small black pill saying it's a sample, with the way to start one.
 * Drawn outside the shop's own page (it isn't part of any shop), in the Colophon look.
 */
function showSampleBar(starterName: string, picked: { starter: string; style: string; sells?: string; kind?: string; lead?: string }, french: boolean, country: string) {
  const bar = document.createElement("aside");
  bar.lang = french ? "fr-CA" : "en";
  bar.setAttribute("aria-label", french ? "Boutique fictive" : "Sample shop");
  bar.dataset.demoBar = "";
  // Centred by its margins, not a shift: a shifted box only gets half the screen to grow into, so the words cut off.
  bar.style.cssText = "position:fixed;left:0;right:0;bottom:16px;margin:0 auto;width:max-content;z-index:2147483000;display:flex;align-items:center;gap:14px;"
    + "max-width:calc(100vw - 32px);box-sizing:border-box;padding:8px 8px 8px 18px;border-radius:999px;background:#111;color:#f6f1e7;"
    + "font:500 14px/1.3 Inter,system-ui,sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.25)";
  const words = document.createElement("span");
  words.style.cssText = "min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap";
  // On a phone the starter's name is left out, so the line never cuts off.
  const small = window.matchMedia("(max-width: 480px)").matches;
  words.textContent = french ? (small ? "Démo" : "Boutique fictive · " + starterName)
    : small ? "A sample shop" : "A sample shop in " + starterName;
  const start = document.createElement("a");
  // Use this starter (round three phase 1): sign-up opens with this starter, in this style, already picked.
  const join = new URLSearchParams({ starter: picked.starter, style: picked.style, name: starterName });
  const services = picked.sells === "studio" || picked.sells === "beauty";
  join.set("type", picked.kind || (services ? "services" : "products"));
  if (picked.sells === "books") join.set("catalogue", "books");
  join.set("lang", french ? "fr" : "en");
  start.href = `/join/?${join}`;
  start.dataset.useStarter = picked.starter;
  start.textContent = french ? "Choisir ce modèle" : "Use this starter";
  start.style.cssText = "flex:none;display:inline-flex;align-items:center;min-height:44px;box-sizing:border-box;padding:8px 16px;border-radius:999px;background:#a9e8c6;color:#111;text-decoration:none;font-weight:600";
  const other = document.createElement("a");
  other.textContent = french ? "EN" : "FR";
  other.lang = french ? "en" : "fr-CA";
  other.setAttribute("aria-label", french ? "Preview in English" : "Voir l’aperçu en français");
  const destination = new URL(location.href);
  destination.searchParams.set("lang", french ? "en" : "fr");
  destination.searchParams.set("country", country);
  destination.searchParams.set("starter", picked.starter);
  destination.searchParams.set("style", picked.style);
  if (picked.kind) destination.searchParams.set("kind", picked.kind);
  if (picked.sells) destination.searchParams.set("sells", picked.sells);
  if (picked.lead) destination.searchParams.set("lead", picked.lead);
  other.href = destination.href;
  other.style.cssText = "display:inline-flex;align-items:center;justify-content:center;min-width:44px;min-height:44px;color:white;text-decoration:underline";
  if (small) {
    // A slim strip above the shop on a phone: floating over it, the bar covered the opening's words.
    bar.style.cssText += "position:static;width:auto;max-width:none;margin:0;gap:4px;padding:4px 8px 4px 16px;border-radius:0;box-shadow:none";
    words.style.flex = "1";
  }
  bar.append(words, other, start);
  if (small) document.body.prepend(bar);
  else document.body.append(bar);
}
