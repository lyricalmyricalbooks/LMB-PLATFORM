// What each starter is good at (26 November 2026, plan "Starters vs Shopify and Squarespace", step 6). Theme stores tell
// a shop owner how big a catalogue a design suits and what it does well; ours did not. One list feeds both places that
// show starters: the public starter pages (/demo/starters/, demoShop/libraryPage.ts) and Choose your website in the
// admin (StarterCards.tsx). Plain words only, three short lines per starter (`starterStrengths.test.ts`).

export type CatalogueSize = "few" | "range" | "either" | "services";

/** The "Good for" line: how big a shop the starter suits. */
export const CATALOGUE_SIZE_LABEL: Record<CatalogueSize, string> = {
  few: "Good for a few products",
  range: "Good for a big range",
  either: "Good for a few products or a big range",
  services: "Good for appointments and classes",
};

export const STARTER_STRENGTHS: Record<string, { size: CatalogueSize; strengths: [string, string, string] }> = {
  "juniper-slow-season": { size: "few", strengths: ["Big photos that tell a seasonal story", "Two featured products side by side", "A story band about how things are made"] },
  "juniper-catalogue": { size: "either", strengths: ["A bold headline beside the opening photo", "A moving line for news and offers", "Everything in one clear, even grid"] },
  "aurel-editorial": { size: "few", strengths: ["Opens on two photos and two buttons", "Shop by colour or by kind", "Product rows on one plain background"] },
  "starter-gallery": { size: "few", strengths: ["Products hung like pieces on a gallery wall", "One wide photo, your words in three columns", "Your story beside a photo with three short facts"] },
  "starter-warehouse": { size: "range", strengths: ["Your name huge over one wide photo", "Rows of products that run off the edge", "Sizes, a size guide and quick view"] },
  "starter-larder": { size: "either", strengths: ["Four photos beside your opening words", "Three steps that explain how ordering works", "Questions answered beside a photo"] },
  "starter-salon": { size: "services", strengths: ["Your whole price list on the home page", "Portraits of the people who work with you", "Hours, address and the questions clients ask"] },
  "starter-workshop": { size: "services", strengths: ["Classes as big photos with prices", "What's included, said once in large words", "A shelf of things to buy under the classes"] },
  "starter-expedition": { size: "range", strengths: ["Every category in photos under the opening", "A row for each part of the range", "A service story with three facts"] },
  "starter-ritual": { size: "either", strengths: ["Opens on a wall of photos and colour", "Tap a dot on a photo to see the product", "Shades, refills and returns answered"] },
  "starter-residence": { size: "range", strengths: ["A room photo shoppers can buy from", "Categories shown as photos", "Free samples and delivery explained early"] },
  "starter-wardrobe": { size: "range", strengths: ["Two big photos side by side", "Six pieces across, shown on people", "Sizing and returns answered on the home page"] },
  "starter-toolroom": { size: "range", strengths: ["Search at the top of every page", "Filters by the number that matters", "Parts, cover and trade accounts explained"] },
  "starter-commission": { size: "either", strengths: ["Products standing on one plain background", "How an order works in four photos", "An enquiry form on the home page"] },
};

export const goodFor = (id: string | undefined | null): string => {
  const entry = id ? STARTER_STRENGTHS[id] : undefined;
  return entry ? CATALOGUE_SIZE_LABEL[entry.size] : "";
};

export const strengthsOf = (id: string | undefined | null): string[] => (id && STARTER_STRENGTHS[id]?.strengths) || [];
