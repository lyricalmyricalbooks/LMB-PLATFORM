// What each starter is good at (26 November 2026, plan "Starters vs Shopify and Squarespace", step 6). Theme stores tell
// a shop owner how big a catalogue a design suits and what it does well; ours did not. One list feeds both places that
// show starters: the public starter pages (/demo/starters/<id>, demoShop/libraryPage.ts) and Choose your website in the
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
  "juniper-slow-season": { size: "either", strengths: ["Two big photos that send shoppers two ways", "Step by step pictures that lead to products", "Room to sell a class beside your products"] },
  "juniper-catalogue": { size: "either", strengths: ["A headline straight on a bright photo", "A wall of products on colour, with prices", "A shop page that reads as one list"] },
  "aurel-editorial": { size: "few", strengths: ["Opens on two photos and two buttons", "Shop by colour or by kind", "Product rows on one plain background"] },
  "starter-gallery": { size: "few", strengths: ["One photograph across the whole screen", "Your sizes shown in real rooms", "Categories as four tall photos"] },
  "starter-warehouse": { size: "range", strengths: ["Your name huge over one wide photo", "Rows of products that run off the edge", "Sizes, a size guide and quick view"] },
  "starter-larder": { size: "range", strengths: ["Your categories in very large words", "What you make on which day", "How ordering and collecting works"] },
  "starter-salon": { size: "services", strengths: ["Your whole price list on the home page", "Portraits of the people who work with you", "Hours, address and the questions clients ask"] },
  "starter-workshop": { size: "services", strengths: ["Classes as big photos with prices", "What's included, said once in large words", "A shelf of things to buy under the classes"] },
  "starter-expedition": { size: "range", strengths: ["Your categories in very large words", "One photo shoppers can buy from", "Repairs and questions answered"] },
  "starter-ritual": { size: "either", strengths: ["Opens on a wall of photos and colour", "Tap a dot on a photo to see the product", "Shades, refills and returns answered"] },
  "starter-residence": { size: "range", strengths: ["A room photo shoppers can buy from", "Sofas and big pieces shown large", "Delivery and returns answered on the home page"] },
  "starter-wardrobe": { size: "range", strengths: ["Two big photos side by side", "Six pieces across, shown on people", "Sizing and returns answered on the home page"] },
  "starter-toolroom": { size: "range", strengths: ["Search at the top of every page", "A bench photo with every tool for sale", "Seasonal jobs with links to what they need"] },
  "starter-riso": { size: "either", strengths: ["One loud headline over a full-width picture", "Boxed products with hard, bright shadows", "Your name in huge letters across the foot"] },
  "starter-mural": { size: "range", strengths: ["Products fill the whole page, edge to edge", "The first one stands four times the size", "Every size and colour in one wide row"] },
  "starter-spectrum": { size: "either", strengths: ["One colour from edge to edge for each category", "A very large word behind three products", "The bag and checkout keep each colour"] },
  "starter-roster": { size: "either", strengths: ["Every product is one very large line", "Works with a few photos, or none at all", "A checkout like a receipt in big letters"] },
  "starter-tableau": { size: "range", strengths: ["Shop straight from one wide picture", "Products stand on one floor, drawn to scale", "Each product has a room in its own colour"] },
  "starter-duo": { size: "either", strengths: ["A photo fills one half, a plain list the other", "Point at a name and its picture appears", "Products and booked evenings in the same list"] },
  "starter-photobooks": { size: "either", strengths: ["Every product at its true size beside the others", "Editions as rows, each with its price", "Your own mark in a footer of one strong colour"] },
  "starter-denim": { size: "either", strengths: ["One wide photo that fills the first screen", "Clothes shown on people, four across", "A photo of your own cloth behind the footer"] },
  "starter-homeware": { size: "either", strengths: ["Your headline on the empty side of one photo", "A photo of your shelf beside a price list", "Large product photos beside the buy button"] },
  "starter-commission": { size: "either", strengths: ["Products standing on one plain background", "How an order works in four photos", "An enquiry form on the home page"] },
};

export const goodFor = (id: string | undefined | null): string => {
  const entry = id ? STARTER_STRENGTHS[id] : undefined;
  return entry ? CATALOGUE_SIZE_LABEL[entry.size] : "";
};

export const strengthsOf = (id: string | undefined | null): string[] => (id && STARTER_STRENGTHS[id]?.strengths) || [];

/** A website that suits a few products or a big range. */
export const suitsAnySize = (id: string): boolean => STARTER_STRENGTHS[id]?.size === "either";
