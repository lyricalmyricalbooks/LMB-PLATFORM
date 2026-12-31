// Starter versions (next starters plan phase 4): every whole-website starter carries a version number and a short note
// for each release. Use this look records the version a shop started from (`design.themeBase.version`, themeSwitch.ts),
// so Studio can say "A new version of Aurel is ready", list what changed since, preview it in the canvas and take it with
// every one of the owner's own changes laid back on top (`updateLookKeepingEdits`). The control room counts which
// version live shops are on (control-room/shopLooks.js, its STARTERS mirror keeps the numbers in step).
//
// Changing a starter's look (its colours, fonts or any key Studio › Themes applies, in any style) changes its signature,
// and starterVersions.test.ts then fails until the change is shipped on purpose:
//   1. add a release below (the next number, today's date, one plain sentence an owner understands), and
//   2. copy the new signatures the test prints into `looks`.
// Every shop on the starter is then offered the update. A shop never changes until its owner presses Update and Publish.

export type StarterRelease = { version: number; date: string; note: string };
export type StarterVersions = {
  releases: StarterRelease[];
  /** Each style's signature (themeSwitch `lookSignature`) as the newest release ships it. */
  looks: Record<string, string>;
};

export const STARTER_VERSIONS: Record<string, StarterVersions> = {
  "juniper-slow-season": {
    releases: [
      { version: 1, date: "2026-11-24", note: "The first version, in Terracotta, Sage and Night." },
      { version: 2, date: "2026-11-26", note: "A new frame: product pages open out across the page, a caption line under each product and a one-line footer." },
      { version: 3, date: "2026-11-26", note: "The sample announcement bar now reads like a real shop's (for example a free delivery line) instead of asking you to write one." },
      { version: 4, date: "2026-11-26", note: "On phones the header is one tidy row (a menu button, your name, search and the bag) instead of a second row of links." },
      { version: 5, date: "2026-11-26", note: "Calmer product pages: no glow or tag behind the product, a full-width Add to bag button, a taxes and shipping line under the price, the description beside the photos, and on phones the photo comes first." },
      { version: 6, date: "2026-11-26", note: "A second pair of fonts in the calm colour version, so it feels like its own design and not only new colours." },
      { version: 7, date: "2026-11-26", note: "A Shop link leads the menu with your categories in a drop-down, and on phones the menu button opens a full-screen menu with big links." },
      { version: 8, date: "2026-11-26", note: "The shop page opens with a line about the range and your categories as buttons, and the filters sit behind one Filter button with sort beside it." },
      { version: 9, date: "2026-11-26", note: "A calmer bag: a free-shipping bar, shipping estimate behind one link, quieter type and no trust badges." },
      { version: 10, date: "2026-11-26", note: "Product pages: a sticky Add to bag bar on phones, details that fold open on phones and “You may also like”; Northline Supply adds a size guide." },
      { version: 11, date: "2026-11-26", note: "Footers: the brand's line, a plain Help heading, social and card icons when set up, a readable copyright line; the missing page offers search and four products." },
      { version: 12, date: "2026-11-27", note: "Sections now fade and zoom gently into view as shoppers scroll, and the shorter home pages gained a few more sections." },
      { version: 13, date: "2026-11-27", note: "Product pages use the starter's own fonts, with You may also like as a proper heading, and the shop page no longer shows a second sign-up box." },
      { version: 14, date: "2026-11-28", note: "Colour swatches on product cards and product pages, Quick view with option choices, a slide-out filter drawer, hover photo swap, and sticky Add to bag on computers too." },
      { version: 15, date: "2026-11-29", note: "Added the Ochre fourth colourway with Fraunces display typography and warm parchment bands." },
      { version: 16, date: "2026-12-01", note: "Your shop page heading reads Shop all, and the sample brand's own words (its shop page line and banner) stay in the sample shop instead of arriving on your website." },
      { version: 17, date: "2026-12-02", note: "Small tags on product cards (sale, new, pre-order, only a few left) are rounded labels in the website's own colours, and a product with no photo shows a calm tile in those colours instead of a stock photo." },
      { version: 18, date: "2026-12-02", note: "Every page a shopper can reach is checked on computer and phone: calm square checkout, order, sign-in and pop-up pages in the shop's own colours, a sign-in card in the middle of the page, a slightly deeper terracotta so buttons read clearly, and a sold-out candle in the sample shop." },
      { version: 19, date: "2026-12-03", note: "Size buttons and colour dots in this design's own style (shape, size and lettering), changeable in the designer. The sample mug changes photos between sage and oat, and the notebook shows its real colour dots." },
      { version: 20, date: "2026-12-03", note: "A new footer like the Figma design: your name huge on one line, a thin rule, how to reach you and your line on the left, Visit and Help links on the right, and a plain copyright line." },
      { version: 21, date: "2026-12-23", note: "A new design with real photographs: two big photos to open with, one to buy a candle and one to make one, then steps with pictures and a class. The colour versions are now Turquoise, Pink, Dark and Orange." },
      { version: 22, date: "2026-12-26", note: "The opening pictures take up less room on phones. Shoppers can preview products from the grid, read details before choosing a scent and find delivery information on the product page." },
      { version: 23, date: "2026-12-28", note: "Softer lines and boxes in the shopping bag, in this design's own colours instead of near black." },
    ],
    looks: { terracotta: "14lycpq", sage: "1ocedqh", night: "14utft", ochre: "s7em42" },
  },
  "juniper-catalogue": {
    releases: [
      { version: 1, date: "2026-11-24", note: "The first version, in Acid, Blueprint and Night." },
      { version: 2, date: "2026-11-26", note: "A new frame: links behind a Menu button, numbered products, a list shop page, the title first on product pages and your email large in the footer, on cool grey paper." },
      { version: 3, date: "2026-11-26", note: "Calmer product pages: no glow or tag behind the product, a full-width Add to bag button, a taxes and shipping line under the price, the description beside the photos, and on phones the photo comes first." },
      { version: 4, date: "2026-11-26", note: "A Shop link leads the menu with your categories in a drop-down, and on phones the menu button opens a full-screen menu with big links." },
      { version: 5, date: "2026-11-26", note: "The shop page opens with a line about the range and your categories as buttons, and the filters sit behind one Filter button with sort beside it." },
      { version: 6, date: "2026-11-26", note: "A calmer bag: a free-shipping bar, shipping estimate behind one link, quieter type and no trust badges." },
      { version: 7, date: "2026-11-26", note: "Product pages: a sticky Add to bag bar on phones, details that fold open on phones and “You may also like”; Northline Supply adds a size guide." },
      { version: 8, date: "2026-11-26", note: "Footers: the brand's line, a plain Help heading, social and card icons when set up, a readable copyright line; the missing page offers search and four products." },
      { version: 9, date: "2026-11-27", note: "Sections now fade and zoom gently into view as shoppers scroll, and the shorter home pages gained a few more sections." },
      { version: 10, date: "2026-11-27", note: "Product pages use the starter's own fonts, with You may also like as a proper heading, and the shop page no longer shows a second sign-up box." },
      { version: 11, date: "2026-11-28", note: "Quick view with option choices, a slide-out filter drawer, hover photo swap, discount box and picks in the bag, and sticky Add to bag on computers too." },
      { version: 12, date: "2026-11-29", note: "Added the Crimson fourth colourway with Syne display headings and bone-and-crimson contrast." },
      { version: 13, date: "2026-12-01", note: "Your shop page heading reads Shop all, and the sample brand's own words (its shop page line and banner) stay in the sample shop instead of arriving on your website." },
      { version: 14, date: "2026-12-02", note: "Small tags on product cards (sale, new, pre-order, only a few left) are rounded labels in the website's own colours, and a product with no photo shows a calm tile in those colours instead of a stock photo." },
      { version: 15, date: "2026-12-02", note: "Every page a shopper can reach is checked on computer and phone: product pages with the photo beside plain words and ruled details like the Figma design, calm square checkout and order pages, each card's number shown once and moved clear of a sold-out label, and sample products with choices and one sold out." },
      { version: 16, date: "2026-12-03", note: "Size buttons and colour dots in this design's own style (shape, size and lettering), changeable in the designer. The sample reading throw changes photos between ink and oat." },
      { version: 17, date: "2026-12-03", note: "A new footer like the Figma design: four columns with your name in capitals, how to reach you and when you're open, your links, and one line in the serif." },
      { version: 18, date: "2026-12-23", note: "A new design with real photographs: a headline straight on a bright photo, a wall of products on colour, and plain rows. The colour versions are now Orange, Blue, Navy and Red." },
      { version: 19, date: "2026-12-28", note: "Softer lines and boxes in the shopping bag, in this design's own colours instead of near black." },
    ],
    looks: { acid: "1gfobzh", blueprint: "1jjsrn6", night: "ogf21j", crimson: "iq2tmf" },
  },
  "aurel-editorial": {
    releases: [
      { version: 1, date: "2026-11-24", note: "The first version, in Cobalt, Sand and Night." },
      { version: 2, date: "2026-11-26", note: "A new frame: links in a row under your name, a staggered shop page, your name huge across the footer and a bag that fills the screen." },
      { version: 3, date: "2026-11-26", note: "The sample announcement bar now reads like a real shop's (for example a free delivery line) instead of asking you to write one." },
      { version: 4, date: "2026-11-26", note: "On phones the header is one tidy row (a menu button, your name, search and the bag) instead of a second row of links, and the opening photo comes first." },
      { version: 5, date: "2026-11-26", note: "Calmer product pages: no glow or tag behind the product, a full-width Add to bag button, a taxes and shipping line under the price, the description beside the photos, and on phones the photo comes first." },
      { version: 6, date: "2026-11-26", note: "A Shop link leads the menu with your categories in a drop-down, and on phones the menu button opens a full-screen menu with big links." },
      { version: 7, date: "2026-11-26", note: "The shop page opens with a line about the range and your categories as buttons, and the filters sit behind one Filter button with sort beside it." },
      { version: 8, date: "2026-11-26", note: "A calmer bag: a free-shipping bar, shipping estimate behind one link, quieter type and no trust badges." },
      { version: 9, date: "2026-11-26", note: "Product pages: a sticky Add to bag bar on phones, details that fold open on phones and “You may also like”; Northline Supply adds a size guide." },
      { version: 10, date: "2026-11-26", note: "Footers: the brand's line, a plain Help heading, social and card icons when set up, a readable copyright line; the missing page offers search and four products." },
      { version: 11, date: "2026-11-27", note: "Sections now fade and zoom gently into view as shoppers scroll, and the shorter home pages gained a few more sections." },
      { version: 12, date: "2026-11-27", note: "Product pages use the starter's own fonts, with You may also like as a proper heading, and the shop page no longer shows a second sign-up box." },
      { version: 13, date: "2026-11-28", note: "Visual category mega-menu, hide-on-scroll header, colour swatches, Quick view with option choices, a slide-out filter drawer, and sticky Add to bag on computers too." },
      { version: 14, date: "2026-11-29", note: "Added the Oxblood fourth colourway with Newsreader serif headings and wine accents." },
      { version: 15, date: "2026-12-01", note: "Your shop page heading reads Shop all, and the sample brand's own words (its shop page line and banner) stay in the sample shop instead of arriving on your website." },
      { version: 16, date: "2026-12-02", note: "Small tags on product cards (sale, new, pre-order, only a few left) are rounded labels in the website's own colours, and a product with no photo shows a calm tile in those colours instead of a stock photo." },
      { version: 17, date: "2026-12-02", note: "Every page a shopper can reach is checked on computer and phone: a plain three-column shop page, a calm product page with a big photo, plain small words and ruled details, a simpler bag that slides in from the side, calm square checkout and order pages, and a sold-out scarf in the sample shop." },
      { version: 18, date: "2026-12-03", note: "Size buttons and colour dots in this design's own style (shape, size and lettering), changeable in the designer. The sample wallet comes in sand and cognac with a photo of each, and the bag shows its real colour dots." },
      { version: 19, date: "2026-12-03", note: "A new footer like the Figma design: one slim row on the page's own paper, your name in the serif on the left and your links on the right, instead of a dark band with your name twice." },
      { version: 20, date: "2026-12-23", note: "The sample shop grew from six products to twelve, with a satchel, small leather goods, silver jewellery and gloves, and the home page gained a jewellery row." },
      { version: 21, date: "2026-12-23", note: "A new design: bright colour photos, shop by colour, clean rows of products on one plain background and plain headings. The colour versions are now Amber, Pink, Black and Blue." },
      { version: 22, date: "2026-12-28", note: "Softer lines and boxes in the shopping bag, in this design's own colours instead of near black." },
    ],
    looks: { cobalt: "15f0sie", sand: "1cmedkp", night: "abnp6v", oxblood: "1qamncc" },
  },
  "starter-gallery": {
    releases: [
      { version: 1, date: "2026-11-25", note: "The first version, in Linen, Stone and Night." },
      { version: 2, date: "2026-11-26", note: "Your name now sits in the middle of the header, above a photo that fills the screen." },
      { version: 3, date: "2026-11-26", note: "A new frame: links behind a Menu button, a big photo on top of each product page, centred product names, a staggered shop page and a centred footer." },
      { version: 4, date: "2026-11-26", note: "A redesign: words in light type over the opening photo, two products shown large then three smaller, an open product page with your photos side by side and a breadcrumb, and a slim announcement bar." },
      { version: 5, date: "2026-11-26", note: "The sample announcement bar now reads like a real shop's (for example a free delivery line) instead of asking you to write one." },
      { version: 6, date: "2026-11-26", note: "Calmer product pages: no glow or tag behind the product, a full-width Add to bag button, a taxes and shipping line under the price, the description beside the photos, and on phones the photo comes first." },
      { version: 7, date: "2026-11-26", note: "A second pair of fonts in the calm colour version, so it feels like its own design and not only new colours." },
      { version: 8, date: "2026-11-26", note: "A Shop link leads the menu with your categories in a drop-down, and on phones the menu button opens a full-screen menu with big links." },
      { version: 9, date: "2026-11-26", note: "The shop page opens with a line about the range and your categories as buttons, and the filters sit behind one Filter button with sort beside it." },
      { version: 10, date: "2026-11-26", note: "A calmer bag: a free-shipping bar, shipping estimate behind one link, quieter type and no trust badges." },
      { version: 11, date: "2026-11-26", note: "Product pages: a sticky Add to bag bar on phones, details that fold open on phones and “You may also like”; Northline Supply adds a size guide." },
      { version: 12, date: "2026-11-26", note: "Footers: the brand's line, a plain Help heading, social and card icons when set up, a readable copyright line; the missing page offers search and four products." },
      { version: 13, date: "2026-11-27", note: "Sections now fade and zoom gently into view as shoppers scroll, and the shorter home pages gained a few more sections." },
      { version: 14, date: "2026-11-27", note: "Product pages use the starter's own fonts, with You may also like as a proper heading, and the shop page no longer shows a second sign-up box." },
      { version: 15, date: "2026-11-28", note: "Transparent sticky header, glaze swatches, 2x product photo zoom, Quick view with option choices, a slide-out filter drawer, and sticky Add to bag on computers too." },
      { version: 16, date: "2026-11-28", note: "Framed museum exhibition poster opening, warm alabaster and bronze palette, and plinth borders around product photos." },
      { version: 17, date: "2026-11-29", note: "Added the Slate fourth colourway and refined eyebrow and footer tracking." },
      { version: 18, date: "2026-12-01", note: "Your shop page heading reads Shop all, and the sample brand's own words (its shop page line and banner) stay in the sample shop instead of arriving on your website." },
      { version: 19, date: "2026-12-02", note: "Small tags on product cards (sale, new, pre-order, only a few left) are rounded labels in the website's own colours, and a product with no photo shows a calm tile in those colours instead of a stock photo." },
      { version: 20, date: "2026-12-02", note: "A new design, Limestone Plinth: one wide photo with your words in three columns under it, two products hung like pieces on a wall then three in a row, your story beside a photo, a slim sign-up strip, a light footer, and a header with your links on the left, your name in the middle and Search and Bag as words." },
      { version: 21, date: "2026-12-02", note: "The shop page, product page, bag and About page follow Limestone Plinth: plain category words with the chosen one underlined, a calm product page with ruled details, quiet bag buttons and the About story beside a photo to the edge." },
      { version: 22, date: "2026-12-03", note: "Size buttons and colour dots in this design's own style (shape, size and lettering), changeable in the designer. The sample mug changes photos between oat and sage glazes." },
      { version: 23, date: "2026-12-23", note: "A new design with real photographs: one photo across the screen, framed prints in threes, and the sizes shown in real rooms. The colour versions are now White, Grey, Black and Moss." },
      { version: 24, date: "2026-12-28", note: "Softer lines and boxes in the shopping bag, in this design's own colours instead of near black." },
    ],
    looks: { linen: "eq7nyc", stone: "a6sc5a", night: "1oj3e2n", slate: "rfwzlh" },
  },
  "starter-warehouse": {
    releases: [
      { version: 1, date: "2026-11-25", note: "The first version, in Signal, Cobalt and Night." },
      { version: 2, date: "2026-11-26", note: "A new frame: a big masthead header, half-and-half product pages, framed products and a bag that opens from the left." },
      { version: 3, date: "2026-11-26", note: "A redesign: a search bar in the header, a huge headline beside one photo, the page running wider, a moving band and a bright story band." },
      { version: 4, date: "2026-11-26", note: "Tidier on phones: categories two to a row and your promises one under another. The headline fits beside the photo on smaller screens." },
      { version: 5, date: "2026-11-26", note: "The sample announcement bar now reads like a real shop's (for example a free delivery line) instead of asking you to write one." },
      { version: 6, date: "2026-11-26", note: "On phones the header is one tidy row (a menu button, your name, search and the bag) instead of a second row of links, and the opening photo comes first." },
      { version: 7, date: "2026-11-26", note: "Calmer product pages: no glow or tag behind the product, a full-width Add to bag button, a taxes and shipping line under the price, the description beside the photos, and on phones the photo comes first." },
      { version: 8, date: "2026-11-26", note: "A second pair of fonts in the calm colour version, so it feels like its own design and not only new colours." },
      { version: 9, date: "2026-11-26", note: "A Shop link leads the menu with your categories in a drop-down, and on phones the menu button opens a full-screen menu with big links." },
      { version: 10, date: "2026-11-26", note: "The shop page opens with a line about the range and your categories as buttons, and the filters sit behind one Filter button with sort beside it." },
      { version: 11, date: "2026-11-26", note: "A calmer bag: a free-shipping bar, shipping estimate behind one link, quieter type and no trust badges." },
      { version: 12, date: "2026-11-26", note: "Product pages: a sticky Add to bag bar on phones, details that fold open on phones and “You may also like”; Northline Supply adds a size guide." },
      { version: 13, date: "2026-11-26", note: "Footers: the brand's line, a plain Help heading, social and card icons when set up, a readable copyright line; the missing page offers search and four products." },
      { version: 14, date: "2026-11-27", note: "Sections now fade and zoom gently into view as shoppers scroll, and the shorter home pages gained a few more sections." },
      { version: 15, date: "2026-11-27", note: "Product pages use the starter's own fonts, with You may also like as a proper heading, and the shop page no longer shows a second sign-up box." },
      { version: 16, date: "2026-11-28", note: "Crisp pure-white default backdrop, visual category mega-menu, colour and size swatches, Quick view with option choices, a slide-out filter drawer, and sticky Add to bag on computers too." },
      { version: 17, date: "2026-11-28", note: "Full-bleed 3-slide dark slideshow opening and bold structural borders around product frames." },
      { version: 18, date: "2026-11-29", note: "Added the Olive fourth colourway with Space Grotesk headings and tightened card metadata craft." },
      { version: 19, date: "2026-12-01", note: "Your shop page heading reads Shop all, and the sample brand's own words (its shop page line and banner) stay in the sample shop instead of arriving on your website." },
      { version: 20, date: "2026-12-02", note: "Small tags on product cards (sale, new, pre-order, only a few left) are rounded labels in the website's own colours, and a product with no photo shows a calm tile in those colours instead of a stock photo." },
      { version: 21, date: "2026-12-02", note: "A new design, Pure White Index: a huge wide headline beside one photo with a round New in sticker, your categories over ruled name bars, new arrivals in a ruled grid with colours and sizes, your story on a bright panel, three numbered promises, and a black footer with the sign-up and your name across the bottom. The shop page is a ruled grid, the product page opens up with no box, and About carries the same bright panel." },
      { version: 22, date: "2026-12-03", note: "Size buttons and colour dots in this design's own style (shape, size and lettering), changeable in the designer. The sample merino sweater changes photos with each colour and isn't made in Navy XL, and the knits show their real colour dots." },
      { version: 23, date: "2026-12-22", note: "The sample shop grows to twelve pieces in five categories, with a row of everyday sweaters and a section of questions about fit, care and returns." },
      { version: 24, date: "2026-12-23", note: "A new design: your name in huge letters over one wide photo, rows of products that run off the edge, a size guide and quick view. The colour versions are now Brick, Blue, Black and Olive." },
      { version: 25, date: "2026-12-28", note: "Softer lines and boxes in the shopping bag, in this design's own colours instead of near black." },
    ],
    looks: { signal: "19e14sz", cobalt: "tnrc67", night: "vg7pga", olive: "lff4h4" },
  },
  "starter-larder": {
    releases: [
      { version: 1, date: "2026-11-25", note: "The first version, in Harvest, Olive and Night." },
      { version: 2, date: "2026-11-26", note: "A new frame: links in a row under your name, the title first on product pages, framed products and your email large in the footer." },
      { version: 3, date: "2026-11-26", note: "A redesign: a golden card beside a rounded photo, round photo links, rounded shelf cards, a dark gift band and your story." },
      { version: 4, date: "2026-11-26", note: "Tidier on phones: round photo links three to a row." },
      { version: 5, date: "2026-11-26", note: "The sample announcement bar now reads like a real shop's (for example a free delivery line) instead of asking you to write one." },
      { version: 6, date: "2026-11-26", note: "On phones the header is one tidy row (a menu button, your name, search and the bag) instead of a second row of links, and the opening photo comes first." },
      { version: 7, date: "2026-11-26", note: "Calmer product pages: no glow or tag behind the product, a full-width Add to bag button, a taxes and shipping line under the price, the description beside the photos, and on phones the photo comes first." },
      { version: 8, date: "2026-11-26", note: "A second pair of fonts in the calm colour version, so it feels like its own design and not only new colours." },
      { version: 9, date: "2026-11-26", note: "A Shop link leads the menu with your categories in a drop-down, and on phones the menu button opens a full-screen menu with big links." },
      { version: 10, date: "2026-11-26", note: "The shop page opens with a line about the range and your categories as buttons, and the filters sit behind one Filter button with sort beside it." },
      { version: 11, date: "2026-11-26", note: "A calmer bag: a free-shipping bar, shipping estimate behind one link, quieter type and no trust badges." },
      { version: 12, date: "2026-11-26", note: "Product pages: a sticky Add to bag bar on phones, details that fold open on phones and “You may also like”; Northline Supply adds a size guide." },
      { version: 13, date: "2026-11-26", note: "Footers: the brand's line, a plain Help heading, social and card icons when set up, a readable copyright line; the missing page offers search and four products." },
      { version: 14, date: "2026-11-27", note: "Sections now fade and zoom gently into view as shoppers scroll, and the shorter home pages gained a few more sections." },
      { version: 15, date: "2026-11-27", note: "Product pages use the starter's own fonts, with You may also like as a proper heading, and the shop page no longer shows a second sign-up box." },
      { version: 16, date: "2026-11-28", note: "Visual category mega-menu, Quick view with option choices, a slide-out filter drawer, order note and picks in the bag, and sticky Add to bag on computers too." },
      { version: 17, date: "2026-11-28", note: "Forest green and gold split opening with image on the left, circular aisle photos, and butter-cream backdrop." },
      { version: 18, date: "2026-11-29", note: "Added the Berry fourth colourway and soft linen-framed padding on product cards." },
      { version: 19, date: "2026-11-30", note: "A new design, Berry Market: an opening on your colour with four photos, a delivery strip, three steps to build a box, questions beside a photo and a rounded footer card with the sign-up. Berry comes first." },
      { version: 20, date: "2026-11-30", note: "Berry Market shop and product pages: sentence-case chips and a pill Filter, a round + on each photo, prices in your colour, rounded product photos with plain details rows, and a softer missing page." },
      { version: 21, date: "2026-11-30", note: "Berry Market bag: no lines between its parts, a round close button, rounded photos and quantity pills, the delivery day on a soft card, a plain Proceed to checkout button and two picks side by side when the bag is empty." },
      { version: 22, date: "2026-12-01", note: "Berry Market search and saved list: a rounded search pop-up with photo results and aisle buttons, a soft saved list, and softer nothing-matches and missing-product pages." },
      { version: 23, date: "2026-12-01", note: "Berry Market checkout, sign-in, order tracking and thank-you pages in soft rounded cards, a small rounded Sold out label on photos and a pink Notify me box on sold-out products." },
      { version: 24, date: "2026-12-01", note: "A Thursday-list sign-up pop-up with a photo of the baker, and the bakery's own classes (Sourdough morning, Bread for beginners, Cake tasting) when you also take bookings." },
      { version: 25, date: "2026-12-01", note: "Filters open in a side drawer, and the cookie panel, the phone menu and the Shop drop-down get Larder's soft rounded look." },
      { version: 26, date: "2026-12-01", note: "Classes show as photo cards, the Shop drop-down has two link columns and a big photo, and the phone menu folds the categories away under a +." },
      { version: 27, date: "2026-12-01", note: "Your shop page heading reads Shop all, and the sample brand's own words (its shop page line and banner) stay in the sample shop instead of arriving on your website." },
      { version: 28, date: "2026-12-02", note: "Small tags on product cards (sale, new, pre-order, only a few left) are rounded labels in the website's own colours, and a product with no photo shows a calm tile in those colours instead of a stock photo." },
      { version: 29, date: "2026-12-03", note: "Size buttons and colour dots in this design's own style (shape, size and lettering), changeable in the designer." },
      { version: 30, date: "2026-12-22", note: "The sample shop grows to twelve things in four categories, with rounded photos of each aisle and a row for the pantry shelf." },
      { version: 31, date: "2026-12-23", note: "A new design with real photographs: your categories in very large words, plain rows of food, and what is baked on which day. The colour versions are now Red, Yellow, Green and Black." },
      { version: 32, date: "2026-12-28", note: "Softer lines and boxes in the shopping bag, in this design's own colours instead of near black." },
      { version: 33, date: "2026-12-29", note: "The boxes to fill in at checkout are as round as this design's buttons." },
    ],
    looks: { berry: "4k9r46", harvest: "3fvll8", olive: "nc6xcc", night: "16u8rwf" },
  },
  "starter-salon": {
    releases: [
      { version: 1, date: "2026-11-25", note: "The first version, in Blush, Sage and Night." },
      { version: 2, date: "2026-11-26", note: "A new frame: a side menu on computers, a big photo on product pages, a centred footer, new type and a blush background." },
      { version: 3, date: "2026-11-26", note: "A redesign: light words over a full photo, a wider price list, your space on a soft band and open times on a dark band." },
      { version: 4, date: "2026-11-26", note: "On phones the header is one tidy row (a menu button, your name, search and the bag) instead of a second row of links." },
      { version: 5, date: "2026-11-26", note: "Calmer product pages: no glow or tag behind the product, a full-width Add to bag button, a taxes and shipping line under the price, the description beside the photos, and on phones the photo comes first." },
      { version: 6, date: "2026-11-26", note: "A second pair of fonts in the calm colour version, so it feels like its own design and not only new colours." },
      { version: 7, date: "2026-11-26", note: "On phones the menu button opens a full-screen menu with big links, and Book a time sits right in it." },
      { version: 8, date: "2026-11-26", note: "A calmer bag: shipping estimate behind one link, quieter type and no trust badges." },
      { version: 9, date: "2026-11-26", note: "Product pages: a sticky Add to bag bar on phones and details that fold open on phones." },
      { version: 10, date: "2026-11-26", note: "Footers: a plain Help heading, social and card icons when set up, a readable copyright line; the missing page offers search." },
      { version: 11, date: "2026-11-27", note: "Sections now fade and zoom gently into view as clients scroll, and the home page answers first-visit questions." },
      { version: 12, date: "2026-11-27", note: "Pages use the starter's own text font, and the shop page no longer shows a second sign-up box." },
      { version: 13, date: "2026-11-28", note: "Bespoke studio and service photos, clearer duration and booking pills, Quick view, a slide-out filter drawer, and sticky Add to bag on computers too." },
      { version: 14, date: "2026-11-28", note: "Botanical Sage & Plum-Rose default palette, editorial image-left opening, and softer 18px photo corners." },
      { version: 15, date: "2026-11-29", note: "Added the Dusk fourth colourway and refined eyebrow and masthead spacing." },
      { version: 16, date: "2026-12-02", note: "Small tags on product cards (sale, new, pre-order, only a few left) are rounded labels in the website's own colours, and a product with no photo shows a calm tile in those colours instead of a stock photo." },
      { version: 17, date: "2026-12-02", note: "Sage Ritual: a full photo with your words on a soft card, treatments in tabs, a monthly plan on a sage band, a gift card row, a floating rounded header, rounded cards everywhere and calm new type." },
      { version: 18, date: "2026-12-03", note: "Size buttons and colour dots in this design's own style (shape, size and lettering), changeable in the designer." },
      { version: 19, date: "2026-12-23", note: "A new design with real photographs: a big opening in blue, your full price list in columns, portraits of the team, and hours with a map. The colour versions are now Blue, Coral, Black and Green." },
      { version: 20, date: "2026-12-28", note: "Softer lines and boxes in the shopping bag, in this design's own colours instead of near black." },
    ],
    looks: { sage: "17n5rmj", blush: "av421q", night: "rxfr40", dusk: "m1k8sh" },
  },
  "starter-workshop": {
    releases: [
      { version: 1, date: "2026-11-25", note: "The first version, in Sunny, Mint and Night." },
      { version: 2, date: "2026-11-26", note: "A new frame: half-and-half product pages, centred product names, a list shop page, your name huge in the footer, new type and a sunny background." },
      { version: 3, date: "2026-11-26", note: "A redesign: what every class includes on a sunny band, and a dark newsletter band. On phones the promises sit one under another." },
      { version: 4, date: "2026-11-26", note: "On phones the header is one tidy row (a menu button, your name, search and the bag) instead of a second row of links." },
      { version: 5, date: "2026-11-26", note: "Calmer product pages: no glow or tag behind the product, a full-width Add to bag button, a taxes and shipping line under the price, the description beside the photos, and on phones the photo comes first." },
      { version: 6, date: "2026-11-26", note: "A second pair of fonts in the calm colour version, so it feels like its own design and not only new colours." },
      { version: 7, date: "2026-11-26", note: "On phones the menu button opens a full-screen menu with big links, and Book a time sits right in it." },
      { version: 8, date: "2026-11-26", note: "A calmer bag: shipping estimate behind one link, quieter type and no trust badges." },
      { version: 9, date: "2026-11-26", note: "Product pages: a sticky Add to bag bar on phones and details that fold open on phones." },
      { version: 10, date: "2026-11-26", note: "Footers: a plain Help heading, social and card icons when set up, a readable copyright line; the missing page offers search." },
      { version: 11, date: "2026-11-27", note: "Sections now fade and zoom gently into view as clients scroll, and the home page answers first-visit questions." },
      { version: 12, date: "2026-11-27", note: "Pages use the starter's own text font, and the shop page no longer shows a second sign-up box." },
      { version: 13, date: "2026-11-28", note: "Bespoke pottery studio photos, glaze swatches, clearer class-size and duration pills, Quick view, a slide-out filter drawer, and sticky Add to bag on computers too." },
      { version: 14, date: "2026-11-28", note: "Tighter opening headline so the 5-photo studio mosaic appears right away, plus tactile riso-style card borders." },
      { version: 15, date: "2026-11-29", note: "Added the Cobalt fourth colourway and bolder navigation and metadata typography." },
      { version: 16, date: "2026-11-29", note: "Class-first split opening with a next-class spotlight and upcoming classes moved right under the hero." },
      { version: 17, date: "2026-12-02", note: "Small tags on product cards (sale, new, pre-order, only a few left) are rounded labels in the website's own colours, and a product with no photo shows a calm tile in those colours instead of a stock photo." },
      { version: 18, date: "2026-12-03", note: "Size buttons and colour dots in this design's own style (shape, size and lettering), changeable in the designer." },
      { version: 19, date: "2026-12-23", note: "A new design with real photographs: one wide photo, your classes as big pictures with prices, what's included in large words, and a shelf of things for sale. The colour versions are now Yellow, Blue, Blackboard and Red clay." },
      { version: 20, date: "2026-12-28", note: "Softer lines and boxes in the shopping bag, in this design's own colours instead of near black." },
      { version: 21, date: "2026-12-29", note: "The boxes to fill in at checkout are as round as this design's buttons." },
    ],
    looks: { sunny: "1nmzcmc", mint: "v2477q", night: "wfojdm", cobalt: "1tw3ov8" },
  },
  "starter-expedition": {
    releases: [
      { version: 1, date: "2026-12-22", note: "The first version, in Ridge, Harbour, Summit and Studio." },
      { version: 2, date: "2026-12-23", note: "Calmer product pages: the details fold open between thin lines instead of heavy boxes, coming soon and sold out are small rounded tags in the website's own colours, and the row under the product matches the shop page's corners." },
      { version: 3, date: "2026-12-23", note: "Easier to read: small labels are larger and no longer in capitals, and product names and prices line up on the left." },
      { version: 4, date: "2026-12-23", note: "A new design with real photographs: a dark page with one bright colour, categories in very large words, and a photo shoppers can buy from. The colour versions are now Green and yellow, White and yellow, Black and orange, and Navy and sky." },
      { version: 5, date: "2026-12-28", note: "Softer lines and boxes in the shopping bag, in this design's own colours instead of near black." },
    ],
    looks: { ridge: "1chsugy", harbour: "157w374", summit: "1we6ujy", studio: "17cc9x3" },
  },
  "starter-ritual": {
    releases: [
      { version: 1, date: "2026-12-22", note: "The first version, in Plum, Moss, Midnight and Apricot." },
      { version: 2, date: "2026-12-23", note: "A new design: a wall of photos and bright colour blocks, products you pick from a photo, and questions answered on the home page. The colour versions are now Pink, Mint, Black and Yellow." },
      { version: 3, date: "2026-12-28", note: "Softer lines and boxes in the shopping bag, in this design's own colours instead of near black." },
      { version: 4, date: "2026-12-29", note: "The boxes to fill in at checkout are as round as this design's buttons." },
    ],
    looks: { plum: "1nlq7mw", moss: "1yrt4uf", midnight: "lto3kk", apricot: "a90ztg" },
  },
  "starter-residence": {
    releases: [
      { version: 1, date: "2026-12-22", note: "The first version, in Fern, Clay, Slate and Evening." },
      { version: 2, date: "2026-12-23", note: "Easier to read: small labels are larger and no longer in capitals, and product names and prices line up on the left." },
      { version: 3, date: "2026-12-23", note: "A new design with real photographs: a whole room where every piece can be bought, sofas shown large, and rooms to look at. The colour versions are now Blush, Green, Blue and Dark." },
      { version: 4, date: "2026-12-28", note: "Softer lines and boxes in the shopping bag, in this design's own colours instead of near black." },
      { version: 5, date: "2026-12-29", note: "The boxes to fill in at checkout are as round as this design's buttons." },
    ],
    looks: { fern: "1ohvd15", clay: "14nwfvq", slate: "17gkpx", evening: "1tckvdj" },
  },
  "starter-wardrobe": {
    releases: [
      { version: 1, date: "2026-12-22", note: "The first version, in Mono, Bone, Noir and Rouge." },
      { version: 2, date: "2026-12-23", note: "A new design: two big photos side by side, six pieces across shown on people, and plain headings. The colour versions are now Mint, Taupe, Black and Red." },
      { version: 3, date: "2026-12-28", note: "Softer lines and boxes in the shopping bag, in this design's own colours instead of near black." },
    ],
    looks: { mono: "6rqslq", bone: "3d0dfh", noir: "1vinryn", rouge: "8hl9ly" },
  },
  "starter-toolroom": {
    releases: [
      { version: 1, date: "2026-12-22", note: "The first version, in Amber, Daylight, Cobalt and Ember." },
      { version: 2, date: "2026-12-23", note: "Easier to read: small labels are larger and no longer in capitals, and product names and prices line up on the left." },
      { version: 3, date: "2026-12-23", note: "A new design with real photographs: a coloured card on a wide photo, a workbench where every tool can be bought, and jobs for the season. The colour versions are now Lilac, Yellow, Green and Black." },
      { version: 4, date: "2026-12-28", note: "Softer lines and boxes in the shopping bag, in this design's own colours instead of near black." },
      { version: 5, date: "2026-12-29", note: "The boxes to fill in at checkout are as round as this design's buttons." },
    ],
    looks: { amber: "1u8x0xh", daylight: "eescak", cobalt: "1kjffor", ember: "y5mx3u" },
  },
  "starter-riso": {
    releases: [
      { version: 1, date: "2026-12-25", note: "The first version, in Black, Cream, Blue and Pink." },
      { version: 2, date: "2026-12-28", note: "Softer lines and boxes in the shopping bag, in this design's own colours instead of near black." },
    ],
    looks: { black: "3n0eam", blue: "2yla3d", cream: "iahlsz", pink: "1awt1sd" },
  },
  "starter-mural": {
    releases: [
      { version: 1, date: "2026-12-29", note: "The first version, in Red, Blue, Green and Pink." },
      { version: 2, date: "2026-12-30", note: "The header is now a row of ruled boxes, and the footer shows your links very large." },
    ],
    looks: { red: "sxnawb", blue: "q02stm", green: "10i95ak", pink: "1m8bdph" },
  },
  "starter-spectrum": {
    releases: [
      { version: 1, date: "2026-12-29", note: "The first version, in Candy, Mineral, Citrus and Night." },
      { version: 2, date: "2026-12-30", note: "Your shop's name now runs edge to edge across the top, and the footer is a set of coloured tiles." },
    ],
    looks: { candy: "d6tcua", mineral: "8t7qr9", citrus: "1x097he", night: "1h0hza7" },
  },
  "starter-roster": {
    releases: [
      { version: 1, date: "2026-12-29", note: "The first version, in Red, Blue, Green and Cream." },
      { version: 2, date: "2026-12-30", note: "Your categories are now coloured tabs across the top, and the footer looks like a paper ticket with your opening hours on it." },
    ],
    looks: { red: "18tzxx5", blue: "16awss0", green: "xfredy", cream: "12g20zz" },
  },
  "starter-tableau": {
    releases: [
      { version: 1, date: "2026-12-29", note: "The first version, in Pastel, Clay, Mint and Evening." },
      { version: 2, date: "2026-12-30", note: "The header now floats over the picture in rounded islands, and a sentence of yours moves across the footer." },
    ],
    looks: { pastel: "pigxkj", clay: "17mljwu", mint: "1erxvvo", evening: "1fx4pjj" },
  },
  "starter-duo": {
    releases: [
      { version: 1, date: "2026-12-29", note: "The first version, in Forest, Cobalt, Plum and Night." },
      { version: 2, date: "2026-12-30", note: "The menu and the bag now sit in a bar at the bottom of the screen, and the footer has a picture beside large words." },
    ],
    looks: { forest: "1n640ep", cobalt: "1bx24co", plum: "yrw2uj", night: "1dxlcvv" },
  },
  "starter-photobooks": {
    releases: [
      { version: 1, date: "2026-12-25", note: "The first version, in Orange, Blue, Pink and Black." },
      { version: 2, date: "2026-12-28", note: "Softer lines and boxes in the shopping bag, in this design's own colours instead of near black." },
    ],
    looks: { orange: "7uclou", blue: "x8gzp9", pink: "1dr7b5j", black: "1y19jbp" },
  },
  "starter-denim": {
    releases: [
      { version: 1, date: "2026-12-25", note: "The first version, in Indigo, Brown, Green and Black." },
      { version: 2, date: "2026-12-28", note: "Softer lines and boxes in the shopping bag, in this design's own colours instead of near black." },
    ],
    looks: { indigo: "35kghv", leather: "193enkf", forest: "8lnf38", black: "1dr55br" },
  },
  "starter-homeware": {
    releases: [
      { version: 1, date: "2026-12-24", note: "The first version, in Wine, Olive, Blue and Dark." },
      { version: 2, date: "2026-12-28", note: "Softer lines and boxes in the shopping bag, in this design's own colours instead of near black." },
    ],
    looks: { wine: "nyz443", olive: "uuk3n2", harbour: "o6xn3x", night: "xzgkc1" },
  },
  "starter-commission": {
    releases: [
      { version: 1, date: "2026-11-25", note: "The first version, in Walnut, Chalk and Night." },
      { version: 2, date: "2026-11-26", note: "A new frame: a side menu on computers, open product pages, numbered work, a staggered shop page, a one-line footer and new type." },
      { version: 3, date: "2026-11-26", note: "A redesign: a big serif headline beside a tall photo, recent work in three, how it works on a dark band, four pieces and the enquiry form on a warm band. On phones the steps sit one under another." },
      { version: 4, date: "2026-11-26", note: "On phones the header is one tidy row (a menu button, your name, search and the bag) instead of a second row of links, and the opening photo comes first." },
      { version: 5, date: "2026-11-26", note: "Calmer product pages: no glow or tag behind the product, a full-width Add to bag button, a taxes and shipping line under the price, the description beside the photos, and on phones the photo comes first." },
      { version: 6, date: "2026-11-26", note: "A second pair of fonts in the calm colour version, so it feels like its own design and not only new colours." },
      { version: 7, date: "2026-11-26", note: "A Shop link leads the menu with your categories in a drop-down, and on phones the menu button opens a full-screen menu with big links." },
      { version: 8, date: "2026-11-26", note: "The shop page opens with a line about the range and your categories as buttons, and the filters sit behind one Filter button with sort beside it." },
      { version: 9, date: "2026-11-26", note: "A calmer bag: a free-shipping bar, shipping estimate behind one link, quieter type and no trust badges." },
      { version: 10, date: "2026-11-26", note: "Product pages: a sticky Add to bag bar on phones, details that fold open on phones and “You may also like”; Northline Supply adds a size guide." },
      { version: 11, date: "2026-11-26", note: "Footers: the brand's line, a plain Help heading, social and card icons when set up, a readable copyright line; the missing page offers search and four products." },
      { version: 12, date: "2026-11-27", note: "Sections now fade and zoom gently into view as shoppers scroll, and the shorter home pages gained a few more sections." },
      { version: 13, date: "2026-11-27", note: "Product pages use the starter's own fonts, with You may also like as a proper heading, and the shop page no longer shows a second sign-up box." },
      { version: 14, date: "2026-11-28", note: "Espresso is now the default dark look (with Walnut and Chalk as light styles), plus wood swatches, Quick view with option choices, a slide-out filter drawer, and sticky Add to bag on computers too." },
      { version: 15, date: "2026-11-28", note: "Moody full-bleed workshop opening photo followed by a workshop craft stats counter band." },
      { version: 16, date: "2026-11-29", note: "Added the Cedar fourth colourway with Fraunces typography and refined masthead tracking." },
      { version: 17, date: "2026-12-01", note: "Your shop page heading reads Shop all, and the sample brand's own words (its shop page line and banner) stay in the sample shop instead of arriving on your website." },
      { version: 18, date: "2026-12-02", note: "Small tags on product cards (sale, new, pre-order, only a few left) are rounded labels in the website's own colours, and a product with no photo shows a calm tile in those colours instead of a stock photo." },
      { version: 19, date: "2026-12-02", note: "A new design, Walnut Portfolio: a warm light look with a big serif headline over a row of photos, commission or ready-made side by side, a portfolio with filter buttons, the makers' own words and a walnut call to action. Walnut is now the first colour version, with Espresso as the dark one." },
      { version: 20, date: "2026-12-03", note: "Size buttons and colour dots in this design's own style (shape, size and lettering), changeable in the designer." },
      { version: 21, date: "2026-12-23", note: "A new design with real photographs: furniture standing on one plain grey, the maker at the bench, how an order works in four photos and an enquiry form. The colour versions are now Green, Charcoal, White and Rust." },
      { version: 22, date: "2026-12-28", note: "Softer lines and boxes in the shopping bag, in this design's own colours instead of near black." },
    ],
    looks: { walnut: "mt6lqf", espresso: "biypjq", chalk: "ffvrb0", cedar: "1eqpgpm" },
  },
};

/** The newest version of a starter, or null for a look that isn't a versioned starter. */
export function starterVersion(id: string | undefined | null): number | null {
  const releases = id ? STARTER_VERSIONS[id]?.releases : undefined;
  return releases?.length ? releases[releases.length - 1].version : null;
}

/**
 * What changed since `from` (a shop that started before versions were recorded counts as version 1), newest first.
 * A look changed with no newer release (it can't ship that way: the test fails) still gets one plain line.
 */
export function releasesSince(id: string, from: number | undefined | null): StarterRelease[] {
  const releases = STARTER_VERSIONS[id]?.releases || [];
  const newer = releases.filter((r) => r.version > (from || 1)).reverse();
  return newer.length ? newer : [{ version: starterVersion(id) || 1, date: "", note: "Colours and type were refined." }];
}

/** Each starter in the twelve colour themes every starter comes in (colourThemes.ts, in its order), as `looks` above. */
export const THEME_LOOKS: Record<string, string> = {
  "juniper-slow-season": "1p8zffd y7118f 1rfurwm 9tfxpc 101y0dc szn5bl joqbk9 1sngg2u 1jxyn10 105qrt1 120n5cc ewwljb",
  "juniper-catalogue": "m2vd1y 3n0bb9 h7ir0d 15j0j9q 1syb7mi p6znfm 1wr1ucc 2mnoot 89vkf 1nr6l61 y1al18 fkd2dm",
  "aurel-editorial": "1uvnhpx ihndbr 1etid32 dhv3pz uqm7gj 1yuqlxd wil1o9 1md87r9 12w5i81 88p51z 3ebokm lkt0hi",
  "starter-gallery": "r2ffzu 205rnw 119m13y 189tn7k ryoi5w 10bwx4o 6bvaot 1exsnyq 7evlnp j01f2d deb3mp 13e5io6",
  "starter-warehouse": "142fio0 1f05hrl 1xu6baf b9vy4w b6lfdp 1r2188g 1clpr37 1c7uan2 gxfadf n4ukj1 1kvtlns 1iwjy17",
  "starter-larder": "r4twqy 126ws96 1kh8h6b i0vmk4 1e8ickf 1ioz8ia 1d9e53l 12f1m9v yf1ax8 x6g9rm 16q8c61 wimh90",
  "starter-salon": "21xq6m kn598p 1n42q4y 1b5jg7a 10g5n29 1d3zrz9 12n4w9k hmn1ot xi5p8e dfdzat 16u4yic 1dpyo8p",
  "starter-workshop": "aa1px8 1nh0j5m 13060iy 1jycstq 7owfav 1q1ksgy 1rpbfdf 1aoo01z ia9i70 1aiqaj4 8hl5e3 1rn8fe6",
  "starter-commission": "18tbkvy udp2j3 1gkf2yv d5bfbz 1vhiom4 14u9az1 17roo6p 1ddween rfliv7 1bwm3jq 1rmcw5h uc2k39",
  "starter-expedition": "10xs9ln 161qfow 199pviq j5thme 1pbwjxi ol64ws h3prvv 1hy51hn eyu55d muql2a esnw89 15ro6ge",
  "starter-ritual": "19pg5lt hm6gnd 1huamb2 1vh5lwg 166f3q9 ca2c3h kkir8u 1anrwp1 tr4vhi 1f86s5j gy8fp2 161j50m",
  "starter-residence": "1i8wjf6 9ymcby 1jxygxs a1iff0 1g4ntro jdyidw 1izhq6k 1xw9mzq r4znmw yg1l8 15r4ylb 17a5eod",
  "starter-wardrobe": "az8d61 1gxkman 6jv5ak 1m7hp8y 1st7axj 8y34hv ei9dd4 120zz7v 172qxhv ify4zt 18kwhug xdoq3u",
  "starter-toolroom": "1izo1rk 1byr6jw 3zeqce gqqhd6 1cda3qq 18880c2 896o8a 1g1fhhg 1xwdlba 1vohvuy d64ivx 1r6lap7",
  "starter-homeware": "4j6o97 b214c6 rgk79y 1as3xs8 41q2kz 3h0d1 1jvsnhf otmf0v 6aud2q viudi4 mlfc49 1vikosr",
  "starter-denim": "caasxy ntsc5d 1cxssej 18j0jft g4jrev 1y3tg6f ohe6di 1h2mr94 rowis5 i1vkcs 1cjnffy 6kcahp",
  "starter-photobooks": "1kxb2x6 lkl16x 9q6wcz 1dmab7w qmy2wo na8ale s21fy0 1bfk6qz 1ajb3or 1ymnnko uib9z9 1q2zs6w",
  "starter-riso": "ufj8sz 1h8eky1 e9mpmj 1syrdkd 1bixr1c 1jwlkfo 54q80h 23clen ms6txh 1yxlcnl 1dh7gnl 1s5snny",
  "starter-mural": "r01sr7 11hbtr9 t8qcu3 1el4us4 e7etxf 1rhcl9w fyzdd4 5j2rd9 12psgez 1wzhuid iyswg2 vitdkx",
  "starter-spectrum": "6vw1yu gezvk 1xkpr2w k5pq8u 97wprg 57qcc9 1jqkc4s 1ym4c14 8cq7zk yg6q8w j2nm21 mk9opl",
  "starter-roster": "lsuge2 1efc7no eoub0k 8m03qv 3dotf2 1h2zz1w 1trxhcr 1texwle 1j1jnv5 1xvo30n lv04gy 1kb5uga",
  "starter-tableau": "1gy9098 51t0v0 yyry20 x1c8vb i9qkup h1v7a3 9xwrek wtj8xx 46mvrv 1dx357m nmzufe rj8dea",
  "starter-duo": "1d61tog 1w20u7s 1nv4yl 74sctn wbypa9 1kzbwx4 1n1r62x cw5rma 1744s93 1wo4xzj 1u53fb 1rglac8",
};
