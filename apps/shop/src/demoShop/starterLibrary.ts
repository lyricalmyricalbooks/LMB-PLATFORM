// Each website's own page on the platform site, /demo/starters/<id>: what it suits, its colours, a live look at computer
// and phone size, and the way in. Anyone can open one before signing up, from the public Websites page.
// This file holds the data and rules; libraryPage.ts draws them.
//
// Only the starters the control room offers are listed (`GET /api/starters/offered`, control-room/starterSites.js), so a
// new starter waiting for the owner's yes stays off the public page too; if the record can't be read, the ready ones show.
import { libraryLook, offeredStarters, offeredStyles, STARTER_SITES, type StarterChoice } from "../app/admin/lookGallery";
import { type DemoKind } from "./demoShop";

export type StarterKind = "products" | "services" | "books";

/**
 * What each starter suits: the kinds of shop named on its page, and the sample shop it opens as. `kinds` isn't shown:
 * scripts/starter-check.mjs reads it to choose which screens each starter is walked through.
 */
export const STARTER_INFO: Record<string, { kinds: StarterKind[]; bestFor: string[]; sells: DemoKind }> = {
  "juniper-slow-season": { kinds: ["products"], bestFor: ["Two big photos", "Step by step pictures", "Room for classes"], sells: "home" },
  "juniper-catalogue": { kinds: ["products", "books"], bestFor: ["A wall of colour", "Prices in view", "A list to read through"], sells: "home" },
  "aurel-editorial": { kinds: ["products", "books"], bestFor: ["Two opening photos", "Shop by colour", "Calm rows"], sells: "clothing" },
  "starter-gallery": { kinds: ["products", "books"], bestFor: ["Pictures first", "Lots of white", "Serif lettering"], sells: "home" },
  "starter-warehouse": { kinds: ["products"], bestFor: ["Huge lettering", "Long rows", "A big range"], sells: "clothing" },
  "starter-larder": { kinds: ["products"], bestFor: ["Very large words", "Plain rows", "A weekly rhythm"], sells: "home" },
  "starter-salon": { kinds: ["services"], bestFor: ["A price list up front", "Your team", "Appointments"], sells: "beauty" },
  "starter-workshop": { kinds: ["services"], bestFor: ["Classes as big photos", "Prices in view", "A shelf under the classes"], sells: "studio" },
  "starter-expedition": { kinds: ["products"], bestFor: ["A dark page", "One bright colour", "Very large words"], sells: "clothing" },
  "starter-ritual": { kinds: ["products"], bestFor: ["A wall of photos", "Colour blocks", "Shop from a picture"], sells: "home" },
  "starter-residence": { kinds: ["products"], bestFor: ["Whole-room pictures", "Large pieces shown large", "Shop from a picture"], sells: "home" },
  "starter-riso": { kinds: ["products", "books"], bestFor: ["Loud colour", "Heavy capitals", "Hard shadows"], sells: "home" },
  "starter-mural": { kinds: ["products"], bestFor: ["A lot to show", "Photos edge to edge", "Short, strong names"], sells: "clothing" },
  "starter-spectrum": { kinds: ["products"], bestFor: ["A small range", "A colour for each category", "A very large word"], sells: "clothing" },
  "starter-roster": { kinds: ["products"], bestFor: ["A list read top to bottom", "Very large names", "Few photos, or none"], sells: "home" },
  "starter-tableau": { kinds: ["products"], bestFor: ["Wide pictures", "Shop from a picture", "Few words"], sells: "home" },
  "starter-duo": { kinds: ["products"], bestFor: ["Half photo, half list", "Quick to read", "Products and evenings"], sells: "home" },
  "starter-photobooks": { kinds: ["products", "books"], bestFor: ["True sizes", "Quiet white pages", "A bright footer"], sells: "books" },
  "starter-denim": { kinds: ["products"], bestFor: ["One wide photo", "Four across", "A picture behind the footer"], sells: "clothing" },
  "starter-homeware": { kinds: ["products"], bestFor: ["Headline beside a photo", "Four across", "Lots of white"], sells: "home" },
  "starter-wardrobe": { kinds: ["products"], bestFor: ["Two photos side by side", "Six across", "Seasonal news"], sells: "clothing" },
  "starter-toolroom": { kinds: ["products"], bestFor: ["Search at the top", "A card on a wide photo", "Many small things"], sells: "home" },
  "starter-commission": { kinds: ["products", "services"], bestFor: ["Made to order", "How an order works", "An enquiry form"], sells: "home" },
};

export type LibraryEntry = {
  id: string;
  name: string;
  bestFor: string[];
  sells: DemoKind;
  styles: { id: string; name: string; swatches: [string, string, string]; shared?: boolean }[];
};

/** Every starter the control room offers, in its order. */
export function libraryEntries(choice: StarterChoice): LibraryEntry[] {
  return offeredStarters(choice).flatMap((id) => {
    const theme = libraryLook(id);
    const info = STARTER_INFO[id];
    if (!theme || !info) return [];
    const styles = offeredStyles(id, choice).map((s) => ({ id: s.id, name: s.name, swatches: s.swatches, shared: s.shared }));
    return [{ id, name: String(theme.name), ...info, styles }];
  });
}

/** Which page an address inside the demo folder is: the library, one starter's page, or (null) a sample shop. */
export function libraryRoute(pathname: string, base = "/demo/"): { page: "library" } | { page: "starter"; id: string } | null {
  const root = base.replace(/\/?$/, "/");
  if (!pathname.startsWith(`${root}starters`)) return null;
  const rest = pathname.slice(`${root}starters`.length).replace(/^\/+|\/+$/g, "");
  if (!rest) return { page: "library" };
  return STARTER_SITES.includes(rest) ? { page: "starter", id: rest } : { page: "library" };
}

/** The live sample shop for a starter in one style. */
export const liveHref = (entry: LibraryEntry, style: string, base = "/demo/", lang?: string) =>
  `${base.replace(/\/?$/, "/")}?${new URLSearchParams({ starter: entry.id, style, sells: entry.sells, ...(lang ? { lang } : {}) })}`;

/** Sign-up with the starter and style already picked (join/app.js reads these). */
export const joinHref = (entry: LibraryEntry, style: string, lang?: string) => {
  const at = entry.styles.findIndex((s) => s.id === style);
  const name = at > 0 ? `${entry.name} ${entry.styles[at].name}` : entry.name;
  return `/join/?${new URLSearchParams({ starter: entry.id, style, name, ...(lang ? { lang } : {}) })}`;
};

/** The control room's choice of starters, or null (the ready ones show) when it can't be read in time. */
export async function readOfferedChoice(fetcher: typeof fetch = fetch, wait = 2500): Promise<StarterChoice> {
  try {
    const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), wait));
    const answer = await Promise.race([fetcher("/api/starters/offered").then((r) => (r.ok ? r.json() : null)), timeout]);
    return answer && typeof answer === "object" && answer.choice && typeof answer.choice === "object" ? answer.choice : null;
  } catch {
    return null;
  }
}

