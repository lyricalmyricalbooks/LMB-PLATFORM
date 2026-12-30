// Development-only entry for a11y-fixture.html (plan 8.8): the real storefront under one theme from the library, the
// way Studio's preview shows it, so scripts/a11y-check.mjs can run an accessibility check over every theme.
//
//   /a11y-fixture.html?theme=<theme id>&path=/books/salt-hours
//   …&design={"buttonRadius":0}   Studio settings laid over the theme, as if the press had changed them (to see a control work)
//   …&settings={"givingTips":[5,10,15]}   shop settings beside the design (a switch the server keeps, like the tip line)
//   …&books=none   no products (a services shop's booking website)
//   …&books=goods  a general shop's shirts and candles, with sizes, colours and scents (the shop's option filters)
//   …&books=own    the starter's own sample products
//
// The theme is applied as Studio's Apply does it (themedDesign); the sample books and the design go in through the
// preview snapshot (useSiteData reads it), then the address becomes `path?preview=true` and the shop's own entry runs.
// The check answers every request for shop data with nothing, so only these books show.
import { THEME_LIBRARY } from "../app/admin/studio/themeLibrary";
import { starterBookingSamples } from "../app/admin/studio/starterPages";
import { themedDesign } from "../app/admin/studio/themeLook";
import { defaultSettings } from "../app/admin/defaultSettings";
import { starterSampleBooks } from "../app/admin/studio/presetContent";
import { A11Y_BOOKS, A11Y_GOODS } from "./books";

export const STARTING_LOOK = "starting-look";

const params = new URLSearchParams(location.search);
const themeId = params.get("theme") || STARTING_LOOK;
const base = defaultSettings().design;
const theme = (THEME_LIBRARY as any[]).find(t => t.id === themeId);
if (themeId !== STARTING_LOOK && !theme) throw new Error(`No theme called ${themeId} in the library`);
const extra = JSON.parse(params.get("design") || "{}");
const design = { ...(theme ? themedDesign(theme, base) : base), ...extra };

const win = window as any;
win.__studioPreviewDesign = design;
const shopSettings = JSON.parse(params.get("settings") || "{}");
// `patch` changes sample products by id for one check, e.g. {"b3":{"comingSoon":true}}.
const patch = JSON.parse(params.get("patch") || "{}");
const sampleBooks = params.get("books") === "own" ? starterSampleBooks(theme) : params.get("books") === "none" ? [] : params.get("books") === "goods" ? A11Y_GOODS : A11Y_BOOKS;
win.__studioPreviewState = { settings: { ...shopSettings, design }, books: sampleBooks.map((b: any) => (patch[b.id] ? { ...b, ...patch[b.id] } : b)), pages: [],
  // `services=starter`: the starter's own services and team, with their photos, in place of the general samples.
  ...(theme && params.get("services") === "starter" ? starterBookingSamples(theme) : {}) };
win.__studioPreviewStatus = "live";
// `launch=early`: a product in early access as someone let in sees it (features/site/earlyAccess.ts).
win.__studioLaunchView = params.get("launch") || "";
win.__a11yThemes = [STARTING_LOOK, ...(THEME_LIBRARY as any[]).map(t => t.id)];

const path = params.get("path") || "/";
// A path may carry its own search words ("/products/tee?variant=…"): preview=true joins them.
history.replaceState(null, "", `${path.startsWith("/") ? path : `/${path}`}${path.includes("?") ? "&" : "?"}preview=true`);
await import("../main");
