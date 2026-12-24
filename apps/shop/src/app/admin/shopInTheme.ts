// This shop in a website it hasn't chosen yet, as Use this would make it (chooseLook.ts applyChosenLook): its own name,
// products and menu, general words, and its own banner. For previews only: nothing here saves. Used by the starter
// preview's My products and by Mix your own.
import { withOwnBanner, withStarterWords } from "./sells";
import { menuFromShop } from "./studio/shopMenu";
import { shopNameFromSettings } from "../../shared/shopIdentity";
import { wordsFor } from "../../shared/shopSells";
import { isExampleProduct } from "./exampleProducts";
import { publicationState } from "./catalogList";
import { getSectionMeta } from "./ThemeEditorExtensions";
import { applyStarter, starterForShop } from "./studio/starterDesign";
import { sellerPlace } from "../features/site/sellerLine";
import { starterPhotos } from "./studio/starterPhotos";
import { starterBookingSamples, starterSamplePages } from "./studio/starterWalkthrough";
import { buildPreviewState } from "./studio/studioWorkflow";
import type { ShowAs } from "./websiteChoice";

/** The shop's live products (never our examples or hidden ones); none when they can't be read. */
export const liveProducts = (): Promise<any[]> => import("./api").then((m) => m.adminApi.getAllBooks({ includePrivate: false }))
  .then((list: any[]) => list.filter((b) => !isExampleProduct(b) && publicationState(b) === "published")).catch(() => []);

export function shopInTheme(theme: any, showAs: ShowAs, settings: any, sells: string | null | undefined, myBooks: any[]) {
  const shaped = starterForShop(theme, showAs.kind, showAs.lead);
  const sellsProducts = showAs.kind !== "services";
  const books = sellsProducts ? myBooks : [];
  const real = applyStarter(settings?.design || {}, shaped, getSectionMeta, wordsFor(sells), starterPhotos(sells), { place: sellerPlace(settings) });
  // The shop's own name, spelled out: the frame may still hold the sample brand's from Sample shop.
  const own = shopNameFromSettings(settings);
  const filled = menuFromShop(withOwnBanner(withStarterWords(real, sells), shaped, sells), books);
  const design = { ...filled, copy: { ...(filled.copy || {}), siteName: own }, showUnderConstruction: false };
  const takesBookings = showAs.kind !== "products";
  const bookings = !takesBookings ? { starterServices: [], starterTeam: [] } : starterBookingSamples(theme);
  const shown = { ...settings, sellsProducts, bookingsLive: takesBookings, info: { ...(settings?.info || {}), name: own } };
  return { ...buildPreviewState(shown, design, starterSamplePages(shaped), books), ...bookings, shippingProfiles: [] };
}
