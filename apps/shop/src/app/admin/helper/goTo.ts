// "Take me to shipping", "where do I change my phone number?", "show me how to refund an order": the way around the
// admin, worked out here from the menu this shop really has (25 December 2026, Julian: "I want the helper to open pages
// and help navigate people"). No AI is asked, and only a sure match counts: anything else goes on as before. Pure.
//
// A place is one string, so any row or button in the chat can hold it (Dashboard `openFromHelper` opens them all):
//   a page        "discounts", "settings/shipping", "stockroom/books", "studio/style"
//   one thing     "products/<id>", "orders/<id>", "customers/<email>", "bookings/<day>"
//   an exact part "spot/<id>" (SPOTS below: its page opens and the part is ringed)
//   its button    "add/<page>" (the page's black button is ringed), or "guide/<id>" (guides/guides.ts)
import { GUIDES, type Guide } from "../guides/guides";
import { nearMiss, stem } from "../helpAnswers";
import type { Report, ReportNext } from "./reports";
import { plain } from "./quickAsks";

/** A page in this shop's menu, by the names the menu uses. */
export type Page = { id: string; label: string; /** Where the menu keeps it: "Settings › Shipping". */ path: string };
type Item = { id: string; label: string; children?: { id: string; label: string }[] };
/** Pages that open from another page or the top bar, not from the menu. */
const OFF_MENU: (Page & { counter?: boolean })[] = [
  { id: "stockroom/pos", label: "Till", path: "Till", counter: true }, { id: "stockroom/qrcodes", label: "QR codes", path: "All sales › QR codes", counter: true },
  { id: "alerts", label: "Alerts", path: "Alerts" }, { id: "help", label: "Help", path: "Help" },
];
/** Every page this shop can open, from its menu as it stands. */
export function pagesIn(menu: Item[], { combined, hidden, w }: { combined: boolean; hidden: ReadonlySet<string>; w: (words: string) => string }): Page[] {
  const pages = menu.flatMap((n) => (n.children || [n]).map((c): Page => ({ id: c.id, label: w(c.label), path: c.label === n.label ? w(n.label) : `${w(n.label)} › ${w(c.label)}` })));
  const more = OFF_MENU.filter((p) => (combined || !p.counter) && !hidden.has(p.id)).map(({ id, label, path }): Page => ({ id, label: w(label), path }));
  return [...new Map([...more, ...pages].map((p) => [p.id, p])).values()];
}
/** The way around this shop: its pages, the ways to sell that are switched off, and how to open a place. */
export type Around = { pages: Page[]; off?: string[]; open: (place: string) => void };

type Spot = { name: string; page: string; words: string[]; says?: string; /** The page's own tab (adminRoute.ts SUB_TABS). */ sub?: string; /** A page inside it, opened by a hand-over (handOver.ts). */ opens?: string; /** Its card, which opens the tab it sits on. */ anchor?: string; /** What to ring: guides.ts selectors, and `@` with a box's name. */ at?: string[]; guide?: string };
const general = (anchor: string, more: Omit<Spot, "page" | "anchor">): Spot => ({ page: "settings/general", anchor, at: [`#${anchor}`], ...more });
const box = (anchor: string, label: string, more: Omit<Spot, "page" | "anchor">): Spot => ({ page: "settings/general", anchor, at: [`@${label}`, `#${anchor}`], ...more });
const card = (page: string, anchor: string, more: Omit<Spot, "page" | "anchor">): Spot => ({ page, anchor, at: [`#${anchor}`], ...more });
const tab = (page: string, sub: string, more: Omit<Spot, "page" | "sub">): Spot => ({ page, sub, ...more });

export const SPOTS: Record<string, Spot> = {
  "shop-name": box("gs-identity", "Shop name", { name: "Your shop’s name", words: ["name", "business name", "store name", "name of my shop"], says: "It’s on your website, emails and invoices." }),
  "contact-email": box("gs-identity", "Contact email", { name: "Your contact email", words: ["contact email", "email address", "shop email", "contact details", "contact info"], says: "Customers write to you here." }),
  phone: box("gs-identity", "Phone", { name: "Your phone number", words: ["phone", "phone number", "telephone"], says: "It goes on shipping labels." }),
  "legal-name": box("gs-identity", "Legal business name", { name: "Your legal business name", words: ["legal name", "legal business name", "company name", "registered name"], says: "Only if it differs from your shop’s name." }),
  about: box("gs-identity", "About your shop", { name: "What your shop is about", words: ["about my shop", "shop description", "about us", "tagline"], says: "Google and social media show these words." }),
  socials: general("gs-social", { name: "Your social media links", words: ["social media", "social links", "social media links", "social accounts", "instagram", "facebook", "tiktok", "instagram link", "facebook link", "social icons"], says: "They show as small icons on your website." }),
  "shop-address": general("gs-location", { name: "Your shop’s address", words: ["address", "business address", "location", "street address", "return address", "ship from address", "where i ship from"], says: "Parcels ship from here, and invoices show it." }),
  "web-address": general("gs-domain", { name: "Your web address", words: ["web address", "domain", "domain name", "custom domain", "own domain", "url", "website address", "website link"], says: "Use the free one, or your own.", guide: "web-address" }),
  "shop-type": general("gs-offer", { name: "What you offer", words: ["shop type", "type of shop", "what i offer", "what i sell", "sell products", "sell services"], says: "Products, services or both. The menu follows it." }),
  ways: general("gs-ways", { name: "Ways to sell", words: ["ways to sell", "turn on bookings", "more ways to sell"], says: "Switch on bookings, events, classes, donations, memberships or rentals." }),
  extras: general("gs-extras", { name: "Extra features", words: ["extra features", "extras", "features", "more features"], says: "Repeat deliveries, trade accounts, points and ads. Switch on only what you use." }),
  policies: general("gs-policies", { name: "Your store policies", words: ["policies", "store policies", "privacy policy", "refund policy", "return policy", "returns policy", "shipping policy", "terms", "terms of service", "terms and conditions"], says: "The links at the foot of your website." }),
  status: general("gs-status", { name: "Open or close your shop", words: ["store status", "shop status", "open or close", "pause my shop", "under construction", "maintenance mode", "vacation mode", "holiday mode", "opening my shop"], says: "What people see when they visit." }),
  holds: general("gs-holds", { name: "Stock held at checkout", words: ["stock holds", "checkout holds", "stock hold", "reserved stock"] }),
  downloads: general("gs-downloads", { name: "Download limits", words: ["download limit", "downloads", "digital downloads"], says: "How often a buyer can download each file." }),

  look: { page: "studio/style", name: "Your logo, colours and fonts", words: ["logo", "colours", "fonts", "font", "brand", "branding", "brand colours", "website colours", "website fonts", "theme", "style"], says: "They’re in the designer, under Style." },
  words: { page: "studio/text", name: "The words on your website", words: ["website words", "words on my website", "website text", "wording", "text on my website", "button words"], says: "They’re in the designer, under Text." },
  menus: { page: "studio/menus", name: "Your website’s menu", words: ["website menu", "menu", "navigation", "top menu", "header menu", "footer menu", "footer", "header"], says: "It’s in the designer, under Menus." },
  "site-pages": { page: "studio/pages", name: "Your website’s pages", words: ["website pages", "about page", "contact page", "faq page", "blog", "blog posts", "blog post", "journal", "posts"], says: "They’re in the designer, under Pages." },
  designer: { page: "settings/designer", name: "The designer", words: ["designer", "studio", "design studio", "website editor", "theme editor", "website builder"] },
  redirects: card("design", "gs-redirects", { name: "Old links", words: ["redirects", "redirect", "old links", "broken links"], says: "Send an old address to a page that’s there now." }),

  stripe: card("settings/payments", "pay-stripe", { name: "Card payments", words: ["stripe", "card payments", "credit cards", "credit card payments", "debit cards", "apple pay", "google pay", "accept cards"] }),
  manual: card("settings/payments", "pay-manual", { name: "Paying by transfer or cash", words: ["manual payments", "manual payment methods", "e-transfer", "etransfer", "bank transfer", "cash", "cash payments", "cheque", "check payments"] }),
  test: card("settings/payments", "pay-test", { name: "Test payments", words: ["test mode", "test payments", "test order", "practice order"] }),
  icons: card("settings/payments", "pay-icons", { name: "The payment icons", words: ["payment icons", "card icons"] }),
  currency: card("settings/payments", "pay-currency", { name: "Your currency", words: ["currency", "shop currency"] }),
  "big-orders": card("settings/payments", "pay-review", { name: "Check big orders", words: ["big orders", "fraud", "check big orders", "fraud check"], says: "Hold a large card order until you look at it." }),

  rates: tab("settings/shipping", "profiles", { name: "Your shipping prices", words: ["shipping prices", "shipping rates", "shipping price", "shipping cost", "shipping costs", "shipping zones", "zones", "postage", "delivery prices", "delivery rates", "free shipping", "shipping profiles", "shipping countries", "where i ship to"], says: "What shoppers pay, by place.", guide: "shipping" }),
  carrier: tab("settings/shipping", "carrier", { name: "Carriers and labels", words: ["carrier", "carriers", "shipping labels", "labels", "postage labels", "canada post", "usps", "ups", "fedex", "live rates", "box sizes", "parcel sizes"] }),
  local: tab("settings/shipping", "local", { name: "Pickup and local delivery", words: ["pickup", "pick up", "local pickup", "store pickup", "local delivery", "pickup and local delivery", "curbside pickup"] }),
  "return-rules": tab("settings/shipping", "returns", { name: "How returns work", words: ["returns", "return settings", "return rules", "return window", "return label", "return labels"] }),

  templates: tab("settings/notifications", "email-templates", { name: "The emails customers get", words: ["email templates", "order confirmation", "confirmation email", "receipt email", "order emails", "shipping email", "customer emails", "email wording"] }),
  "email-alerts": tab("settings/notifications", "email-alerts", { name: "Emails to you", words: ["order alerts", "email alerts", "notifications", "new order alerts", "sale alerts", "who gets order emails"] }),
  "email-sender": tab("settings/notifications", "email-setup", { name: "Who your emails come from", words: ["email sender", "sender", "sender name", "reply to", "reply-to address", "gmail", "from address", "email logo", "email look", "email colours"] }),
  "sent-emails": tab("settings/notifications", "email-deliveries", { name: "Emails that went out", words: ["sent emails", "email deliveries", "email log", "bounced emails", "email history"] }),

  "receipt-finder": { page: "stockroom/expenses", opens: "receipt-finder", name: "Find receipts in your email", words: ["receipt finder", "find receipts", "find my receipts", "find receipts in my email", "emailed receipts", "gmail receipts", "import receipts", "scan my email for receipts"], says: "Send a year of emailed receipts in one go. Each is read and sorted." },

  quickbooks: tab("settings/apps", "quickbooks", { name: "QuickBooks", words: ["quickbooks", "quickbooks sync"] }),
  privacy: card("settings/data", "gs-privacy", { name: "Privacy requests", words: ["privacy requests", "delete customer data", "customer data", "data requests"] }),
  "download-shop": card("settings/data", "gs-download-shop", { name: "Download your whole shop", words: ["download my shop", "export", "export my shop", "export my data", "download my data", "download everything"] }),
  "next-bill": card("settings/plan", "next-bill", { name: "Your next bill", words: ["next bill", "next payment", "colophon bill"] }),

  "welcome-offer": tab("newsletter", "nl-welcome", { name: "The welcome offer", words: ["welcome offer", "welcome email", "sign up offer", "newsletter popup", "sign-up discount", "email pop-up"] }),
  searched: tab("searchCheck", "search-words", { name: "What people searched on Google", words: ["search words", "google searches", "searched words", "keywords"] }),
  visitors: tab("analytics", "an-traffic", { name: "Your visitors", words: ["visitors", "traffic", "where visitors come from", "website visitors", "website traffic", "visits"] }),
  "sales-figures": tab("analytics", "an-sales", { name: "What your sales are made of", words: ["sales report", "sales figures", "average order", "profit", "where orders go", "discount report"] }),
  "customer-figures": tab("analytics", "an-customers", { name: "Who comes back", words: ["returning customers", "repeat customers", "customer report", "who spent the most", "top customers"] }),
  "product-figures": tab("analytics", "an-products", { name: "How each product does", words: ["product analytics", "product performance", "product report", "product views"] }),
  "checkout-figures": tab("analytics", "an-checkout", { name: "Where shoppers stop at checkout", words: ["checkout analytics", "conversion", "conversion rate", "checkout report"] }),
};

/** Other names people have for a page, besides the menu's own. */
export const CALLED: Record<string, string[]> = {
  overview: ["home", "dashboard", "home page", "start", "front page", "overview", "accueil", "tableau de bord"], analytics: ["analytics", "stats", "statistics", "figures", "reports", "analytique", "statistiques", "rapports"], orders: ["orders", "website orders", "online orders", "new orders", "commandes"], messages: ["messages", "inbox", "customer messages", "contact form messages", "boite de reception"],
  catalog: ["products", "books", "catalogue", "catalog", "items", "product list", "all products", "produits", "livres"], collections: ["collections", "categories", "product groups"], filters: ["filters", "product filters"], reviews: ["reviews", "customer reviews", "ratings", "avis"],
  countries: ["prices by country", "country prices", "other currencies"], launches: ["launches", "waiting list", "waitlist", "waitlists"], inventory: ["inventory", "stock", "stock count", "stock levels", "count", "inventaire"], customers: ["customers", "clients", "buyers", "customer list", "people", "clientele"],
  trade: ["trade accounts", "wholesale", "trade customers"], points: ["points", "loyalty", "rewards", "loyalty program"], shopCard: ["shop card", "loyalty card", "member card", "customer card", "card on their phone"], discounts: ["discounts", "discount codes", "coupons", "promo codes", "codes", "promotions", "rabais", "codes promo"], giftCards: ["gift cards", "gift card", "vouchers", "cartes cadeaux"], newsletter: ["newsletter", "newsletters", "mailing list", "email marketing", "subscribers", "infolettre"],
  tellFriend: ["tell a friend", "referrals", "referral program"], bringBack: ["bring people back", "abandoned carts", "abandoned cart emails", "cart emails", "left carts"], linkPage: ["link page", "links", "bio link", "link in bio", "instagram links", "page de liens", "liens"], campaignLinks: ["campaign links", "tracking links"], socialPosts: ["social posts", "social media posts"],
  searchCheck: ["search", "seo", "google search"], ads: ["ads", "advertising", "adverts"], channels: ["channels", "sales channels", "marketplaces", "etsy", "ebay", "amazon"], design: ["online store", "website", "website design", "my website", "design", "starter websites", "themes"], languages: ["languages", "translations", "language"],
  bookings: ["bookings", "calendar", "appointments", "reservations", "rendez vous", "calendrier"], takePayment: ["take a payment", "card reader"], events: ["events", "tickets"], classes: ["classes", "timetable"], giving: ["donations", "tips"], memberships: ["memberships", "members"], rentals: ["rentals"], repeats: ["repeat deliveries", "subscriptions"], helper: ["helper", "assistant"], help: ["help", "help centre", "help center", "help articles", "guides", "support", "aide"], alerts: ["alerts", "warnings", "problems", "alertes"],
  "settings/general": ["settings", "shop settings", "store settings", "shop details", "store details", "parametres", "reglages"], "settings/shipping": ["shipping", "delivery", "livraison", "expedition"], "settings/payments": ["payments", "payment methods", "ways to pay", "payouts", "paypal", "bank details", "bank account", "paiements"], "settings/taxes": ["sales tax", "tax", "taxes", "tax rates", "gst", "hst", "vat", "tax number"], "settings/accounts": ["customer accounts", "customer login", "customer sign-in"], "settings/questions": ["checkout questions", "checkout form"], "settings/rules": ["rules", "automations", "automation"],
  "settings/notifications": ["emails", "email settings"], "settings/google": ["google", "google analytics", "search console", "google merchant center", "google shopping"], "settings/apps": ["apps", "app store", "integrations", "connected apps", "connections"], "settings/data": ["my data", "your data"], "settings/move": ["move my shop", "import", "bring my shop", "old shop"], "settings/team": ["team", "staff", "employees", "team members", "permissions", "users"], "settings/security": ["security", "two-step sign-in", "two factor", "password", "authenticator"],
  "settings/plan": ["plan", "billing", "plan and billing", "subscription", "bills", "my card", "my plan", "trial", "colophon plan"], "settings/refer": ["refer a shop"], "settings/close": ["close shop", "close my shop", "delete my shop", "cancel my plan", "closing my shop"],
  sales: ["all sales", "sales", "every sale"], reorder: ["reorder list", "what to order"], "stockroom/dashboard": ["stock and sales"], "stockroom/pos": ["till", "pos", "register", "cash register", "fair mode"], "stockroom/manual": ["record a sale", "manual sale"], "stockroom/shipping": ["parcels", "parcels to send"], "stockroom/consignment": ["stockists", "consignment", "stores that sell my products"],
  "stockroom/invoices": ["invoices"], "stockroom/quotes": ["quotes", "estimates"], "stockroom/recurring": ["repeating invoices", "recurring invoices"], "stockroom/books": ["bookkeeping", "tax and bookkeeping", "accounting", "profit", "accounts"], "stockroom/reconcile": ["money in and out", "bank feed", "bank transactions", "transactions"], "stockroom/expenses": ["expenses", "receipts", "costs", "expenses and receipts"], "stockroom/taxcenter": ["tax centre", "tax center", "tax return"],
  "stockroom/artists": ["shares and royalties", "royalties", "makers shares", "shares"], "stockroom/bkreports": ["tax reports", "profit and loss", "bookkeeping reports", "financial reports", "accounting reports"], "stockroom/sheets": ["sales spreadsheet", "google sheet", "spreadsheet"], "stockroom/backups": ["backups", "backup"],
};
/** Pages with a black button for a new one, and the guide that goes with it. */
const ADDS: Record<string, string> = { catalog: "add-product", discounts: "discount", bookings: "book-someone", collections: "", newsletter: "", socialPosts: "", events: "", classes: "", giftCards: "", campaignLinks: "", launches: "", rentals: "", memberships: "" };
/** What a guide shows, in the owner's words. Its own name counts too. */
const SHOWS: Record<string, string[]> = {
  "add-product": ["add a product", "add products", "add a new product", "make a product", "create a product", "add a book"], shipping: ["set shipping prices", "set up shipping", "set shipping rates", "set my shipping prices"], "send-order": ["send an order", "ship an order", "pack an order", "ship my first order"],
  discount: ["make a discount code", "make a discount", "create a discount", "create a discount code", "add a discount", "make a code", "make a coupon"], "get-paid": ["get paid", "set up payments", "take cards", "take payments", "accept payments"], "book-someone": ["add a booking", "book someone", "make a booking"], "take-bookings": ["set up bookings", "take bookings"],
  website: ["change my website", "choose a website", "change how my shop looks", "change my theme"], refund: ["refund an order", "give a refund", "refund a customer", "refund someone"], count: ["count my stock", "count stock", "do a stock count", "do a stocktake"], "web-address": ["get my web address", "get a domain", "connect my domain", "use my own domain", "connect a domain"],
  "look-around": ["get around", "find my way around", "use the admin", "use this", "use colophon", "look around"],
};

const DO = "change|edit|update|set up|set|see|find|manage|add|create|make|put|turn on|turn off|switch on|switch off|check|view|look at|choose|pick|upload|connect|write|get|enter|type|start";
const GO = [
  /^(?:take|bring|get|lead|send) (?:me|us) (?:back |over |straight |right )?to (.+)$/, /^(?:go|jump|navigate|head|switch|move) (?:back |over |straight )?(?:to|into) (.+)$/, /^(?:open|pull up|bring up|visit)(?: up)? (.+)$/,
  /^(?:i )?(?:want|need|would like|id like) to (?:go to|open|get to|visit|look at|see) (.+)$/,
  /^(?:emmene|ammene|amene|emmène|amène)[ -]moi (?:a|à|au|aux|dans|vers) (.+)$/,
  /^(?:va|aller) (?:a|à|au|aux|dans|vers) (.+)$/,
  /^(?:ouvre|ouvrir|montre[ -]moi) (?:la |le |les |l |ma |mon |mes )?(.+)$/,
];
const WHERE = [
  /^(?:show me )?where (?:is|are) (.+?)(?: kept| hiding| hidden)?$/, /^(?:show me )?wheres (.+)$/, /^(?:show me )?where (.+) (?:is|are|lives?|live)$/, /^(?:i )?(?:cant|cannot|can not|couldnt) (?:find|see) (.+)$/, /^(?:im |i am )?looking for (.+)$/, /^point me to (.+)$/, /^how (?:do|can) i (?:get|go) to (.+)$/, /^(?:help me )?find (?:me )?(.+)$/,
  new RegExp(`^(?:show me )?where (?:do|can|should|would|could) i (?:go to )?(?:${DO}) (.+?)(?: (?:on|up|in))?$`), new RegExp(`^(?:show me )?where (?:to|i can|i could|i) (?:${DO}) (.+)$`),
  /^(?:ou|où) (?:est|sont|trouver|se trouve|se trouvent) (?:la |le |les |l |ma |mon |mes )?(.+)$/,
];
const HOW = new RegExp(`^how (?:do|can|should|would|could) i (?:${DO}) (.+)$`);
const SHOW_HOW = /^(?:show me|teach me|walk me through|guide me through|help me|can i see) (?:how (?:to|i|i can|do i) )?(.+)$/;
const MAKES = /\b(?:add|create|make|start|write)\b/;

const DROPS = new Set("the my our your a an me i of for to in on at is are and all screen tab section area option part please new some any la le les l ma mon mes de du des d à a au aux".split(" "));
const SOFT = new Set(["shop", "store", "business", "setting", "page"]);
/** The words that tell one place from another, in any order. */
export function keyOf(said: string): string[] {
  const all = plain(said).replace(/\bcolors?\b/g, "colour").replace(/-/g, " ").split(" ").map(stem).filter((t) => t && !DROPS.has(t)), hard = all.filter((t) => !SOFT.has(t));
  return [...new Set(hard.length ? hard : all)].sort();
}
const same = (a: string[], b: string[]) => a.length > 0 && a.length === b.length && a.every((t, i) => t === b[i]);
const close = (a: string[], b: string[]) => a.length > 0 && a.length === b.length && a.every((t) => b.some((u) => t === u || nearMiss(t, u)));

export type Found = { place: string; name: string; path: string; says?: string; guide?: string };
const pageOf = (around: Around, id: string) => around.pages.find((p) => p.id === (id.startsWith("studio/") || id === "settings/designer" ? "design" : id));
/** Every place this shop has, with what it is called. */
function known(around: Around): (Found & { called: string[][]; page?: boolean })[] {
  return [
    ...around.pages.map((p) => ({ place: p.id, name: p.label, path: p.path, page: true, called: [p.label, ...(CALLED[p.id] || [])].map(keyOf) })),
    ...Object.entries(SPOTS).flatMap(([id, s]) => { const p = pageOf(around, s.page); return p ? [{ place: `spot/${id}`, name: s.name, path: p.path, says: s.says, guide: s.guide, called: [s.name, ...s.words].map(keyOf) }] : []; }),
  ];
}
/** What the words can mean: the sure ones, or up to three that hold every word of it. */
function placed(around: Around, target: string): { sure: boolean; list: Found[] } | null {
  const want = keyOf(target), all = known(around);
  if (!want.length) return null;
  for (const like of [same, close]) {
    const hits = all.filter((k) => k.called.some((c) => like(c, want))), pages = hits.filter((h) => h.page);
    // The menu's own name for a page comes before what else it is called.
    const titled = pages.filter((h) => like(h.called[0], want));
    if (titled.length === 1) return { sure: true, list: titled };
    if (hits.length) return { sure: (pages.length || hits.length) === 1, list: (pages.length ? pages : hits).slice(0, 3) };
  }
  const part = want.some((t) => t.length > 3) ? all.filter((k) => k.called.some((c) => want.every((t) => c.includes(t)))) : [];
  return part.length && part.length <= 3 ? { sure: false, list: part } : null;
}

export type Going = { how: "go" | "where"; target: string; /** They want a new one of it. */ add?: boolean } | { how: "guide"; guide: Guide; now: boolean };
/** What kind of direction it asks for, or null when it isn't one. */
export function going(words: string): Going | null {
  const said = plain(words).replace(/^(?:can|could|would|will) (?:you|i) (?:please )?/, "").replace(/ (?:again|instead|for me)$/, "");
  if (/^(?:show me around|give me (?:a |the )?tour|(?:start |take )?the tour|(?:im|i am) lost)$/.test(said)) return { how: "guide", guide: GUIDES.find((g) => g.id === "look-around")!, now: true };
  const task = (what: string | undefined) => { const key = keyOf(what || ""); return GUIDES.find((g) => [g.name, ...(SHOWS[g.id] || [])].some((n) => same(keyOf(n), key))); };
  const shown = /\bhow\b|^(?:teach|walk|guide)/.test(said) ? task(SHOW_HOW.exec(said)?.[1]) : undefined;
  if (shown) return { how: "guide", guide: shown, now: true };
  for (const like of GO) { const m = like.exec(said); if (m) return { how: "go", target: m[1] }; }
  for (const like of WHERE) { const m = like.exec(said); if (m) return { how: "where", target: m[1], ...(MAKES.test(said.slice(0, said.length - m[1].length)) ? { add: true } : {}) }; }
  const asked = task(/^where (?:do|can|should) i (.+)$/.exec(said)?.[1]);
  if (asked) return { how: "guide", guide: asked, now: false };
  const see = /^show me (.+)$/.exec(said);
  return see ? { how: "go", target: see[1] } : null;
}

const quote = (g: Guide): ReportNext => ({ label: "Show me, step by step", open: `guide/${g.id}` });
const which = (list: Found[]): Report => ({ tone: "white", title: "Which one do you mean?", groups: [{ rows: list.map((f) => ({ title: f.name, detail: f.path, open: f.place })) }] });
const there = (f: Found, went: boolean): Report => {
  const guide = GUIDES.find((g) => g.id === f.guide), alone = f.path === f.name;
  return {
    tone: "white", headline: f.name, title: went ? "Opened for you" : alone ? "In your menu" : f.path, intro: [went && !alone ? `It’s in ${f.path}.` : "", f.says].filter(Boolean).join(" ") || undefined, groups: [],
    next: [{ label: went ? "Open it again" : "Take me there", open: f.place, ...(went ? {} : { first: true }) }, ...(guide ? [quote(guide)] : [])],
  };
};
export type Directions = { report: Report; /** Open this right away. */ open?: string };
const answer = (f: Found, how: "go" | "where"): Directions => ({ report: there(f, how === "go"), ...(how === "go" ? { open: f.place } : {}) });

export const WAYS: string[] = ["bookings", "events", "classes", "giving", "memberships", "rentals"];
/** What a shop switches on for itself, by its page. */
const NAMES: Record<string, string> = { bookings: "Bookings", events: "Events", classes: "Classes", giving: "Donations", memberships: "Members", rentals: "Rentals", repeats: "Repeat deliveries", trade: "Trade accounts", points: "Points", ads: "Ads", countries: "Prices by country", languages: "Languages" };
export const SWITCHED_ON = Object.keys(NAMES);
export { NAMES as SWITCHED_ON_NAMES };

/** The way to a page or a part of one, or null when the words don't surely name one. */
export function directions(words: string, around: Around): Directions | null {
  const ask = going(words.replace(/\bfulfill?\b/i, "pack"));
  // "Open my shop" is about letting shoppers in, not a page.
  if (!ask || ("target" in ask && /^(?:the |my |our )?(?:shop|store)$/.test(ask.target))) return null;
  if (ask.how === "guide") {
    const { guide } = ask, page = pageOf(around, guide.page);
    if (!page) return null;
    return { report: { tone: "white", headline: guide.name, title: ask.now ? "I’ll point at each step" : page.path, intro: ask.now ? "You press the buttons. Nothing changes until you do." : undefined, groups: [], next: ask.now ? [{ label: "Start again", open: `guide/${guide.id}` }] : [{ ...quote(guide), first: true }, { label: "Just open the page", open: page.id }] }, ...(ask.now ? { open: `guide/${guide.id}` } : {}) };
  }
  const found = placed(around, ask.target);
  if (found?.sure) {
    const [f] = found.list;
    return ask.how === "where" && ask.add && Object.hasOwn(ADDS, f.place) ? answer({ ...f, place: `add/${f.place}`, guide: ADDS[f.place] }, "where") : answer(f, ask.how);
  }
  // Something this shop has switched off: say so, and where to switch it on.
  const off = (around.off || []).find((id) => NAMES[id] && [NAMES[id], ...(CALLED[id] || [])].some((n) => same(keyOf(n), keyOf(ask.target))));
  if (off && pageOf(around, "settings/general")) {
    const spot = WAYS.includes(off) ? "ways" : "extras";
    return { report: { tone: "white", headline: `${NAMES[off]} are switched off`, title: "Not in your menu yet", intro: `Switch them on under ${SPOTS[spot].name}, and they join your menu.`, groups: [], next: [{ label: "Show me where", open: `spot/${spot}`, first: true }] } };
  }
  return found ? { report: which(found.list) } : null;
}

/** "How do I change my phone number?" with no help article for it: where it is. */
export function whereToDo(words: string, around: Around): Directions | null {
  const target = HOW.exec(plain(words))?.[1], found = target ? placed(around, target) : null;
  return found?.sure ? answer(found.list[0], "where") : null;
}
/** Only a page's own name ("discounts"): the same as asking to go there. */
export function pageNamed(words: string, around: Around): Directions | null {
  const want = keyOf(words), hits = around.pages.filter((p) => same(keyOf(p.label), want));
  return hits.length === 1 && plain(words).split(" ").length <= 4 ? answer({ place: hits[0].id, name: hits[0].label, path: hits[0].path }, "go") : null;
}

/** Which one of their own things they want to open: an order's number, or words for a product or a person. */
export function thingAsked(words: string): { order: string } | { name: string; person: boolean } | null {
  const ask = going(words.replace(/\bfulfill?\b/i, "pack"));
  if (!ask || ask.how === "guide") return null;
  const order = /^(?:the |my )?order (?:number |no )?([a-z]*-?\d[\w-]*)$/.exec(ask.target)?.[1];
  if (order) return ask.how === "go" && !/^\s*show/i.test(words) ? { order } : null;
  if (/^show me/.test(plain(words)) || ask.add) return null;
  const person = /^(?:the )?(?:customer|client) (.{2,60})$/.exec(ask.target)?.[1];
  return person ? { name: person, person: true } : { name: ask.target.replace(/^(?:the |my )?product (?:called )?/, "").replace(/ (?:product )?page$/, ""), person: false };
}
/** One of their own things, or a few that fit. */
export function thingFound(list: { place: string; name: string; detail?: string }[], kind: string, open = true): Directions | null {
  if (!list.length || list.length > 6) return null;
  if (list.length > 1) return { report: { tone: "white", title: "Which one do you mean?", groups: [{ rows: list.map((t) => ({ title: t.name, ...(t.detail ? { detail: t.detail } : {}), open: t.place })) }] } };
  return { report: { tone: "white", headline: list[0].name, title: open ? "Opened for you" : kind, intro: list[0].detail, groups: [], next: [{ label: open ? "Open it again" : "Open it", open: list[0].place, ...(open ? {} : { first: true }) }] }, ...(open ? { open: list[0].place } : {}) };
}

/** Pages offered while typing: those whose name starts with the last words, as something to send. */
const USUAL = ["orders", "catalog", "customers", "discounts", "settings/shipping"];
export function pagesFor(typed: string, pages: Page[]): string[] {
  const m = /^\s*(?:(take me to|go to|open|where is|where are|show me|emm[eè]ne[- ]moi [aà]|va [aà]|ouvre|o[uù] est|o[uù] sont|montre[- ]moi)\s*(?:the |my |la |le |les |l['’]|ma |mon |mes )?)?(.*)$/i.exec(typed)!, asks = !!m[1], start = m[2].toLowerCase().trim();
  if (!start) return asks ? USUAL.flatMap((id) => pages.find((p) => p.id === id) ?? []).map((p) => `Take me to ${p.label}`) : [];
  if (start.length < 3 && !asks) return [];
  const list = pages.filter((p) => p.id !== "helper" && [p.label, ...(CALLED[p.id] || [])].some((n) => n.toLowerCase().startsWith(start))).sort((a, b) => Number(b.label.toLowerCase().startsWith(start)) - Number(a.label.toLowerCase().startsWith(start)));
  return [...new Set(list.map((p) => `Take me to ${p.label}`))].slice(0, asks ? 4 : 1);
}

/** The one stop that rings what they asked for, once its page is open (GuideRunner.tsx). */
export function pointAt(place: string): Guide | null {
  const spot = place.startsWith("spot/") ? SPOTS[place.slice(5)] : null, adds = place.startsWith("add/");
  if (!adds && !spot?.at) return null;
  return {
    id: `here-${place}-${Date.now()}`, name: spot?.name || "Start here", tone: "lilac", art: "chat", page: "", answers: [],
    stops: [{ title: spot?.name || "Press this one", text: spot ? `Here it is.${spot.says ? ` ${spot.says}` : ""}` : "It starts a new one. Nothing is made until you save it.", at: spot?.at || [".rp-page-header .rp-page-actions .rp-btn-primary"], none: "I can’t see it on this page. It may not be switched on, or only the owner has it.", ...(adds ? { press: true } : {}) }],
  };
}
