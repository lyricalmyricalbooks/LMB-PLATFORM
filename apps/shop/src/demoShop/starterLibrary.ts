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
  "juniper-slow-season": { kinds: ["products"], bestFor: ["Candles and scent", "Craft supplies", "Makers who also teach"], sells: "home" },
  "juniper-catalogue": { kinds: ["products", "books"], bestFor: ["Stationery and paper", "Books and prints", "Small ranges"], sells: "home" },
  "aurel-editorial": { kinds: ["products", "books"], bestFor: ["Bags and accessories", "Clothing", "Homeware"], sells: "clothing" },
  "starter-gallery": { kinds: ["products", "books"], bestFor: ["Photographers and artists", "Art and prints", "A few products"], sells: "home" },
  "starter-warehouse": { kinds: ["products"], bestFor: ["Sportswear", "Clothing", "A big range"], sells: "clothing" },
  "starter-larder": { kinds: ["products"], bestFor: ["Food and drink", "Bakeries", "Coffee and tea"], sells: "home" },
  "starter-salon": { kinds: ["services"], bestFor: ["Hair and nail salons", "Beauty and wellness", "Appointments"], sells: "beauty" },
  "starter-workshop": { kinds: ["services"], bestFor: ["Classes and workshops", "Craft studios", "Teaching with a small shop"], sells: "studio" },
  "starter-expedition": { kinds: ["products"], bestFor: ["Outdoor and camping", "Sports equipment", "A wide range"], sells: "clothing" },
  "starter-ritual": { kinds: ["products"], bestFor: ["Make-up", "Beauty and skincare", "Colourful products"], sells: "home" },
  "starter-residence": { kinds: ["products"], bestFor: ["Furniture and home", "Larger pieces", "Shops with a showroom"], sells: "home" },
  "starter-riso": { kinds: ["products", "books"], bestFor: ["Prints, posters and zines", "Bold small brands", "Music, skate and art shops"], sells: "home" },
  "starter-mural": { kinds: ["products"], bestFor: ["A lot to show", "Photos of every kind", "Short, strong names"], sells: "clothing" },
  "starter-spectrum": { kinds: ["products"], bestFor: ["A small range with strong shapes", "Shops with clear categories", "Brands that aren't shy"], sells: "clothing" },
  "starter-roster": { kinds: ["products"], bestFor: ["A list people read from top to bottom", "Names worth reading out loud", "Shops with few photos, or none"], sells: "home" },
  "starter-tableau": { kinds: ["products"], bestFor: ["Pictures that show several things together", "Selling a whole look, not one piece", "Few words and large photos"], sells: "home" },
  "starter-duo": { kinds: ["products"], bestFor: ["A short range that's quick to read", "Selling things and evenings side by side", "One good photo per page"], sells: "home" },
  "starter-photobooks": { kinds: ["products", "books"], bestFor: ["Books, zines and prints", "Small publishers", "Shops that show the work itself"], sells: "books" },
  "starter-denim": { kinds: ["products"], bestFor: ["Jeans and workwear", "Clothes made in small batches", "Shops with good photos"], sells: "clothing" },
  "starter-homeware": { kinds: ["products"], bestFor: ["Homeware and tableware", "Small ranges", "Shops with good photos"], sells: "home" },
  "starter-wardrobe": { kinds: ["products"], bestFor: ["Clothing labels", "Small collections", "Seasonal drops"], sells: "clothing" },
  "starter-toolroom": { kinds: ["products"], bestFor: ["Garden and hardware", "Tools and supplies", "Many small things"], sells: "home" },
  "starter-commission": { kinds: ["products", "services"], bestFor: ["Furniture makers", "Work made to order", "Quotes before you make"], sells: "home" },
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

