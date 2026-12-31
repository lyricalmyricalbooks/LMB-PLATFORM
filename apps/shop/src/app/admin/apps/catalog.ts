// The app store's own words (23 December 2026, plan https://claude.ai/artifact/Ev4i75Dea476eShACJqgri): every app that works
// with a Colophon shop, what it does in one line, its three-step picture, how to connect it, what it gets and what it
// never gets. Apps from other makers bring their own words through the store door and join the last group.
//
// An app shows only when it can really be connected: the platform names the ones it can (states.ts). QuickBooks waits in
// the "Opening soon" strip until then.
import type { BrandId } from "../../components/brand/BrandLogo";
import type { AppId } from "./appIds";

export type AppGroup = "email" | "orders" | "website" | "ads" | "else";
export const GROUPS: Array<{ id: AppGroup; title: string; filter: string }> = [
  { id: "email", title: "Email and messages", filter: "Email" },
  { id: "orders", title: "Orders and parcels", filter: "Orders" },
  { id: "website", title: "Your website", filter: "Website" },
  { id: "ads", title: "Ads", filter: "Ads" },
  { id: "else", title: "Everything else", filter: "More" },
];

/** A company whose logo we may not draw gets its first letter on one of the look's tiles. */
export type AppLook = { brand: BrandId } | { letter: string; ink: "mint" | "apricot" | "sky" | "lilac" | "black" };
export type FlowPicture = "shopper" | "app" | "mail" | "parcel" | "chat" | "chart" | "sheet" | "bolt";
export type AppStep = { text: string; open?: { label: string; url: string } };
export type AppField = { key: string; label: string; placeholder: string; secret?: boolean; hint?: string };

export type AppEntry = {
  id: AppId;
  name: string;
  look: AppLook;
  group: AppGroup;
  /** Under the name on its page. */
  kind: string;
  /** The card's one line. */
  line: string;
  /** The page's opening sentence. */
  lead: string;
  /** The suggestion tile's words, for the few apps it can suggest. */
  pitch?: string;
  flow: [FlowPicture, string, string][];
  gets: string[];
  never: string[];
  cost: string;
  /**
   * How it connects: "paste" (a form here), "settings" (its own page elsewhere in the admin), "page" (the platform's
   * connect page, with a permission step) or "here" (its steps are drawn on this page, QuickBooks).
   */
  connect: "paste" | "settings" | "page" | "here";
  /** What to do, first to last. A "paste" app's own last step, pasting, is drawn by its page. */
  steps: AppStep[];
  /** Zapier: the steps instead once Colophon's own app is on the store, which signs in and needs nothing pasted. */
  listed?: AppStep[];
  fields?: AppField[];
  /** The second question once connected ("Which list?"). */
  choose?: string;
  /** "Send a test" says what it sends. */
  test?: string;
  /** Only for shops that send parcels. */
  parcels?: boolean;
  /** Only offered to shops in this country, where the company works. One already connected stays. */
  only?: "CA" | "US";
  /** Everyday words an owner might look for it by, beyond its name and line. */
  words: readonly string[];
  /** Apps doing the same job share a `job`; `best` helps pick between them. */
  job?: "newsletter" | "team" | "labels" | "link";
  best?: string;
  /** What Disconnect stops, and what stays. */
  off: string;
  /** New, not yet tried with a real account. */
  beta?: boolean;
};

const NOTHING_EXTRA = "Nothing extra from Colophon.";
const AD_GETS = ["Visits, from people who agree", "What they looked at, put in the bag and bought"];
const AD_NEVER = ["Names, emails or addresses", "Shoppers who said no to cookies"];

export const CATALOG: AppEntry[] = [
  {
    id: "klaviyo", name: "Klaviyo", look: { letter: "K", ink: "sky" }, group: "email", kind: "Email and newsletters", beta: true,
    line: "Newsletter readers and what they buy, for emails that send themselves",
    words: ["newsletter", "newsletters", "email", "emails", "marketing", "campaign", "campaigns", "automation", "automatic", "welcome", "abandoned", "win", "back", "subscribers", "mailing", "list"],
    job: "newsletter", best: "Emails that send themselves after someone buys",
    off: "New readers and orders stop going to Klaviyo. Everyone already there stays.",
    lead: "Welcome new readers, thank buyers and win people back, without writing each email.",
    pitch: "Write to your customers with Klaviyo",
    flow: [["shopper", "A reader buys something", "Your shop"], ["app", "Their order reaches Klaviyo", "A few minutes later"], ["mail", "Your thank-you email goes out", "Written once, by you"]],
    gets: ["Readers who said yes to your newsletter", "What those readers bought, and when"],
    never: ["Card details", "Buyers who didn't join your newsletter"],
    cost: `${NOTHING_EXTRA} Klaviyo has its own plans.`,
    connect: "paste", choose: "Which Klaviyo list should your readers join?",
    steps: [{ text: "Open Klaviyo and sign in. It opens on the right page.", open: { label: "Open Klaviyo", url: "https://www.klaviyo.com/create-private-api-key?scopes=accounts:read,lists:read,lists:write,profiles:read,profiles:write,subscriptions:write,events:write" } }, { text: "Give it any name, press Create and copy the code. What it may do is already picked." }],
    fields: [{ key: "key", label: "Klaviyo private code", placeholder: "pk_…", secret: true }],
  },
  {
    id: "mailerlite", name: "MailerLite", look: { letter: "M", ink: "mint" }, group: "email", kind: "Email and newsletters", beta: true,
    line: "Your newsletter readers, kept up to date",
    words: ["newsletter", "newsletters", "email", "emails", "marketing", "campaign", "campaigns", "subscribers", "mailing", "list"],
    job: "newsletter", best: "A simple newsletter you write yourself",
    off: "New readers stop going to MailerLite. Everyone already there stays.",
    lead: "Write your newsletter in MailerLite. New readers arrive by themselves, and people who leave are left alone everywhere.",
    pitch: "Send your newsletter with MailerLite",
    flow: [["shopper", "Someone joins your newsletter", "Your shop"], ["app", "They appear in MailerLite", "Within half an hour"], ["mail", "Your next newsletter reaches them", "Sent by you"]],
    gets: ["Readers who said yes to your newsletter"],
    never: ["Card details", "Orders", "Buyers who didn't join your newsletter"],
    cost: `${NOTHING_EXTRA} MailerLite has its own plans.`,
    connect: "paste", choose: "Which MailerLite group should your readers join?",
    steps: [{ text: "Open MailerLite and sign in. It opens on the right page.", open: { label: "Open MailerLite", url: "https://dashboard.mailerlite.com/integrations/api" } }, { text: "Press Generate new token, give it any name and copy it" }],
    fields: [{ key: "key", label: "MailerLite token", placeholder: "eyJ…", secret: true, hint: "Everyone on your list joins now. If your group has a welcome email, pause it first." }],
  },
  {
    id: "mailchimp", name: "Mailchimp", look: { brand: "mailchimp" }, group: "email", kind: "Email and newsletters", beta: true,
    line: "Your newsletter readers in your Mailchimp audience",
    words: ["newsletter", "newsletters", "email", "emails", "marketing", "campaign", "campaigns", "subscribers", "mailing", "list", "audience"],
    job: "newsletter", best: "Your readers are already in Mailchimp",
    off: "New readers and orders stop going to Mailchimp. Everyone already there stays.",
    lead: "Write your newsletter in Mailchimp. New readers arrive by themselves, and people who leave are left alone everywhere.",
    pitch: "Send your newsletter with Mailchimp",
    flow: [["shopper", "Someone joins your newsletter", "Your shop"], ["app", "They appear in Mailchimp", "Within half an hour"], ["mail", "Your next newsletter reaches them", "Sent by you"]],
    gets: ["Readers who said yes to your newsletter", "What those readers bought, as tags you can send to"],
    never: ["Card details", "Buyers who didn't join your newsletter"],
    cost: `${NOTHING_EXTRA} Mailchimp has its own plans.`,
    connect: "paste", choose: "Which Mailchimp audience should your readers join?",
    steps: [{ text: "Open Mailchimp and sign in. It opens on the right page.", open: { label: "Open Mailchimp", url: "https://admin.mailchimp.com/account/api/" } }, { text: "Press the Create button, give it any name and copy the code" }],
    fields: [{ key: "key", label: "Mailchimp code", placeholder: "Ends in something like -us21", secret: true, hint: "Everyone on your list joins now. If your audience has a welcome email, pause it first. This code opens your whole Mailchimp account, so never share it." }],
  },
  {
    id: "discord", name: "Discord", look: { brand: "discord" }, group: "email", kind: "Team messages", beta: true,
    line: "A message in your channel for each new order",
    words: ["chat", "team", "staff", "alert", "alerts", "notification", "notifications", "new", "order", "message", "messages", "ping"],
    job: "team", best: "Your team already talks in Discord",
    off: "New orders stop showing in your channel. Messages already there stay.",
    lead: "Your team sees every new order the moment it comes in, in the channel you already use.",
    flow: [["shopper", "A shopper buys something", "Your shop"], ["app", "Discord gets a short message", "A minute or so later"], ["chat", "Your team knows what to pack", "Order number, items and total"]],
    gets: ["The order number", "What was bought and the total"],
    never: ["Your customer's name, email or address", "Card details"],
    cost: `${NOTHING_EXTRA} Discord is free.`,
    connect: "paste", test: "Sends a hello to your channel.",
    steps: [{ text: "Open Discord, press the cog beside your channel, then Integrations", open: { label: "Open Discord", url: "https://discord.com/channels/@me" } }, { text: "Press Create in the first box, open the new one and copy its address" }],
    fields: [{ key: "address", label: "Discord channel address", placeholder: "https://discord.com/api/webhooks/…", secret: true }],
  },
  {
    id: "slack", name: "Slack", look: { letter: "S", ink: "apricot" }, group: "email", kind: "Team messages", beta: true,
    line: "A message in your channel for each new order",
    words: ["chat", "team", "staff", "alert", "alerts", "notification", "notifications", "new", "order", "message", "messages", "ping"],
    job: "team", best: "Your team already talks in Slack",
    off: "New orders stop showing in your channel. Messages already there stay.",
    lead: "Your team sees every new order the moment it comes in, in the channel you already use.",
    flow: [["shopper", "A shopper buys something", "Your shop"], ["app", "Slack gets a short message", "A minute or so later"], ["chat", "Your team knows what to pack", "Order number, items and total"]],
    gets: ["The order number", "What was bought and the total"],
    never: ["Your customer's name, email or address", "Card details"],
    cost: `${NOTHING_EXTRA} It works on Slack's free plan.`,
    connect: "paste", test: "Sends a hello to your channel.",
    steps: [{ text: "Open Slack, pick your workspace and press Create. It's already filled in.", open: { label: "Open Slack", url: "https://api.slack.com/apps?new_app=1&manifest_json=%7B%22display_information%22%3A%7B%22name%22%3A%22New%20orders%22%2C%22description%22%3A%22A%20message%20for%20each%20new%20order%20in%20your%20shop%22%7D%2C%22features%22%3A%7B%22bot_user%22%3A%7B%22display_name%22%3A%22New%20orders%22%2C%22always_online%22%3Afalse%7D%7D%2C%22oauth_config%22%3A%7B%22scopes%22%3A%7B%22bot%22%3A%5B%22incoming-webhook%22%5D%7D%7D%7D" } }, { text: "Press Install and pick the channel for your orders" }, { text: "In the menu under Features, open the one that starts with Incoming, and copy the address at the bottom" }],
    fields: [{ key: "address", label: "Slack channel address", placeholder: "https://hooks.slack.com/services/…", secret: true, hint: "Your channel gets a hello as soon as it's connected." }],
  },
  {
    id: "chitchats", name: "Chit Chats", look: { letter: "C", ink: "sky" }, group: "orders", kind: "Shipping in Canada", parcels: true,
    line: "Cheaper Canadian postage, tracking comes back",
    words: ["shipping", "postage", "courier", "parcel", "parcels", "package", "label", "labels", "tracking", "post", "usps", "cheap"],
    job: "labels", only: "CA", best: "You already ship with Chit Chats",
    off: "New orders stop going to Chit Chats and tracking stops coming back. Parcels already there stay.",
    lead: "Paid orders appear in Chit Chats, ready for postage. Once a parcel is on its way, your customer gets their tracking.",
    pitch: "Pay less for postage with Chit Chats",
    flow: [["shopper", "An order is paid", "Your shop"], ["parcel", "You print its label", "In Chit Chats"], ["mail", "Your customer gets tracking", "By itself"]],
    gets: ["Where each paid order ships to", "What's in the parcel and its value"],
    never: ["Card details", "Pickup and digital orders"],
    cost: `${NOTHING_EXTRA} You pay Chit Chats for postage.`,
    connect: "page", steps: [{ text: "Say yes to what it can see" }, { text: "Paste your Chit Chats details" }, { text: "Set your usual parcel" }],
  },
  {
    id: "shippo", name: "Shippo", look: { letter: "S", ink: "sky" }, group: "orders", kind: "Shipping labels and prices", parcels: true, beta: true,
    line: "Carriers' real prices, and labels from your orders",
    words: ["shipping", "postage", "courier", "carrier", "parcel", "parcels", "package", "label", "labels", "tracking", "rates", "live", "rates", "post", "usps", "ups", "fedex", "dhl", "canada", "post"],
    job: "labels", best: "Compare carriers and print on the order's page",
    off: "You can't print labels from your orders or show carriers' prices at checkout. Labels you bought stay.",
    lead: "Compare carriers and print a label right on the order. Your customer gets their tracking.",
    pitch: "Print shipping labels from your orders",
    flow: [["shopper", "An order is paid", "Your shop"], ["parcel", "You pick a carrier and print the label", "On the order's page"], ["mail", "Your customer gets tracking", "When you mark it sent"]],
    gets: ["Where each parcel ships from and to", "Its size and weight, and what's in it for customs", "A shopper's address, for live prices at checkout"],
    never: ["Card details", "Pickup and digital orders"],
    cost: `${NOTHING_EXTRA} You pay Shippo for postage and its own small fees: 30 labels a month are free, then about 7¢ each. Live prices at checkout cost about 1¢ each time.`,
    connect: "paste",
    steps: [{ text: "Open Shippo and sign in. It opens on the right page.", open: { label: "Open Shippo", url: "https://apps.goshippo.com/settings/api" } }, { text: "Under Live, press the button to make a new one and copy it. Shippo shows it once." }],
    fields: [{ key: "token", label: "Shippo live code", placeholder: "shippo_live_…", secret: true, hint: "It can buy postage on your Shippo account, so never share it." }],
  },
  {
    id: "stallion", name: "Stallion Express", look: { letter: "S", ink: "apricot" }, group: "orders", kind: "Shipping in Canada", parcels: true, beta: true,
    line: "Paid orders ready to label, tracking comes back",
    words: ["shipping", "postage", "courier", "parcel", "parcels", "package", "label", "labels", "tracking", "post", "usps", "cheap"],
    job: "labels", only: "CA", best: "You already ship with Stallion",
    off: "New orders stop going to Stallion and tracking stops coming back. Orders already there stay.",
    lead: "Paid orders appear in Stallion, ready for a label. Once you've bought it, your customer gets their tracking.",
    flow: [["shopper", "An order is paid", "Your shop"], ["parcel", "You buy its label", "In Stallion"], ["mail", "Your customer gets tracking", "By itself"]],
    gets: ["Where each paid order ships to", "What's in the parcel and its value"],
    never: ["Card details", "Pickup and digital orders"],
    cost: `${NOTHING_EXTRA} You pay Stallion for postage.`,
    connect: "paste",
    steps: [{ text: "Open Stallion, then Settings and Integrations", open: { label: "Open Stallion", url: "https://ship.stallion.ca/" } }, { text: "Make a token that can read and change orders and read shipments, and copy it" }],
    fields: [{ key: "key", label: "Stallion token", placeholder: "Your token", secret: true }],
  },
  {
    id: "googlesheets", name: "Google Sheets", look: { brand: "googlesheets" }, group: "orders", kind: "Your own spreadsheet", parcels: true,
    line: "Your stock, sales and costs in a spreadsheet",
    words: ["spreadsheet", "excel", "export", "table", "inventory", "stock", "list", "accountant", "bookkeeping"],
    off: "Your sheet stops being updated. The sheet itself stays in your Google Drive.",
    lead: "Your stock, sales and costs in a sheet you own, ready to sort, share or print.",
    pitch: "Keep every sale in your own Google Sheet",
    flow: [["shopper", "You make a sale", "Online or in person"], ["sheet", "It's added to your sheet", "In your own Google Drive"], ["chart", "You sort, share or print it", "However you like"]],
    gets: ["Your stock list", "Your sales and costs"],
    never: ["Card details", "A way to change your stock"],
    cost: `${NOTHING_EXTRA} A Google account is free.`,
    connect: "settings", steps: [{ text: "Sign in with Google once" }, { text: "Switch on Your Google Drive" }, { text: "Press Make my sheet" }],
  },
  {
    id: "tawk", name: "tawk.to", look: { letter: "t", ink: "mint" }, group: "website", kind: "Live chat", beta: true,
    line: "Chat with shoppers while they look around",
    words: ["chat", "live", "chat", "support", "help", "questions", "message", "widget"],
    off: "The chat leaves your website at once. Old chats stay in tawk.to.",
    lead: "Answer a shopper's question while they're still deciding, from your computer or phone.",
    pitch: "Answer shoppers while they browse",
    flow: [["shopper", "A shopper has a question", "On your website"], ["chat", "It pops up on your phone", "In the tawk.to app"], ["app", "You answer in the chat", "They never leave the page"]],
    gets: ["The page a shopper is on", "What they type in the chat"],
    never: ["Shoppers who said no to cookies", "Anything at checkout"],
    cost: `${NOTHING_EXTRA} tawk.to is free.`,
    connect: "paste",
    steps: [{ text: "Open tawk.to, press the cog, then Chat Widget", open: { label: "Open tawk.to", url: "https://dashboard.tawk.to/" } }, { text: "Under Direct Chat Link, press Copy" }],
    fields: [{ key: "link", label: "Direct chat link", placeholder: "https://tawk.to/chat/…", hint: "The chat shows once a shopper says yes to cookies, so keep your cookie banner on." }],
  },
  {
    id: "google", name: "Google", look: { brand: "google" }, group: "website", kind: "Search, Shopping and visitors",
    line: "Search listings and visitor numbers",
    words: ["analytics", "seo", "search", "console", "merchant", "center", "shopping", "visitors", "traffic", "ga4", "listings"],
    off: "Google stops hearing about your shop.",
    lead: "Be found in Google search, list your products for free and see how many people visit.",
    pitch: "Be found on Google",
    flow: [["app", "Google learns about your shop", "One sign-in"], ["shopper", "People find you in search", "And in free Shopping listings"], ["chart", "You see who visited", "On your Overview"]],
    gets: ["Your products, prices and photos", "Visits, from people who agree"],
    never: ["Card details", "Your customers' names or addresses"],
    cost: `${NOTHING_EXTRA} Google's listings and visitor numbers are free.`,
    connect: "settings", steps: [{ text: "Sign in with Google" }, { text: "Say yes to what it can do" }, { text: "Come back here, it does the rest" }],
  },
  {
    id: "clarity", name: "Microsoft Clarity", look: { letter: "C", ink: "sky" }, group: "website", kind: "Visitor recordings",
    line: "Watch where shoppers click and get stuck",
    words: ["heatmap", "heatmaps", "recording", "recordings", "replay", "session", "visitors", "analytics", "where", "people", "click"],
    off: "Visits stop being recorded at once. Recordings so far stay in Clarity.",
    lead: "Replays and heatmaps of real visits, so you can see where people get stuck.",
    flow: [["shopper", "A shopper looks around", "Your website"], ["app", "Clarity records the visit", "Never your checkout"], ["chart", "You see where they got stuck", "About two hours later"]],
    gets: ["Clicks and scrolls, from people who agree"],
    never: ["Checkout, account and order pages"],
    cost: `${NOTHING_EXTRA} Clarity is free.`,
    connect: "paste",
    steps: [{ text: "Open Clarity, choose New project and give your shop's address", open: { label: "Open Clarity", url: "https://clarity.microsoft.com/" } }, { text: "Under Settings, choose Masking, then Strict" }, { text: "Under Settings, choose Overview and copy the project ID" }],
    fields: [{ key: "id", label: "Clarity project ID", placeholder: "abc12def34" }],
  },
  {
    id: "facebook", name: "Facebook and Instagram ads", look: { brand: "facebook" }, group: "ads", kind: "Ad results",
    line: "See which ads led to a sale",
    words: ["meta", "pixel", "instagram", "ad", "advertising", "tracking", "conversions", "sales"],
    off: "Sales stop being counted for your Facebook and Instagram ads at once. What was counted so far stays there.",
    lead: "Find out which Facebook and Instagram ads bring buyers, so you only pay for the ones that work.",
    flow: [["shopper", "Someone taps your ad", "Facebook or Instagram"], ["app", "They buy in your shop", "After saying yes to cookies"], ["chart", "The sale is counted for that ad", "In Meta Ads Manager"]],
    gets: AD_GETS,
    never: AD_NEVER,
    cost: `${NOTHING_EXTRA} You pay Meta only for ads you run.`,
    connect: "paste",
    steps: [{ text: "Open Meta Events Manager and choose your pixel", open: { label: "Open Meta", url: "https://business.facebook.com/events_manager2" } }, { text: "Copy its ID, a long number" }],
    fields: [{ key: "id", label: "Pixel ID", placeholder: "1234567890123456" }],
  },
  {
    id: "pinterest", name: "Pinterest ads", look: { brand: "pinterest" }, group: "ads", kind: "Ad results",
    line: "See which pins led to a sale",
    words: ["pin", "pins", "tag", "pixel", "ad", "advertising", "tracking", "conversions", "sales"],
    off: "Sales stop being counted for your Pinterest ads at once. What was counted so far stays there.",
    lead: "Find out which pins bring buyers, so you only pay for the ones that work.",
    flow: [["shopper", "Someone taps your pin", "Pinterest"], ["app", "They buy in your shop", "After saying yes to cookies"], ["chart", "The sale is counted for that pin", "In Pinterest Ads"]],
    gets: AD_GETS,
    never: AD_NEVER,
    cost: `${NOTHING_EXTRA} You pay Pinterest only for ads you run.`,
    connect: "paste",
    steps: [{ text: "Open Pinterest Ads, then Conversions and Tag manager", open: { label: "Open Pinterest", url: "https://ads.pinterest.com/" } }, { text: "Copy the tag ID, a long number" }],
    fields: [{ key: "id", label: "Tag ID", placeholder: "2612345678901" }],
  },
  {
    id: "tiktok", name: "TikTok ads", look: { brand: "tiktok" }, group: "ads", kind: "Ad results",
    line: "See which videos led to a sale",
    words: ["pixel", "video", "ad", "advertising", "tracking", "conversions", "sales"],
    off: "Sales stop being counted for your TikTok ads at once. What was counted so far stays there.",
    lead: "Find out which videos bring buyers, so you only pay for the ones that work.",
    flow: [["shopper", "Someone taps your video", "TikTok"], ["app", "They buy in your shop", "After saying yes to cookies"], ["chart", "The sale is counted for that video", "In TikTok Ads Manager"]],
    gets: AD_GETS,
    never: AD_NEVER,
    cost: `${NOTHING_EXTRA} You pay TikTok only for ads you run.`,
    connect: "paste",
    steps: [{ text: "Open TikTok Events Manager and choose Web events", open: { label: "Open TikTok", url: "https://ads.tiktok.com/i18n/events_manager" } }, { text: "Copy the pixel ID, capital letters and numbers" }],
    fields: [{ key: "id", label: "Pixel ID", placeholder: "C4ABCD1234EFGH5678IJ" }],
  },
  {
    id: "googleads", name: "Google Ads", look: { brand: "googleads" }, group: "ads", kind: "Ad results", beta: true,
    line: "See which Google ads led to a sale",
    words: ["adwords", "tag", "pixel", "ad", "advertising", "tracking", "conversions", "sales"],
    off: "Sales stop being counted for your Google ads at once. What was counted so far stays there.",
    lead: "Find out which Google ads bring buyers, so you only pay for the ones that work.",
    flow: [["shopper", "Someone taps your ad", "Google"], ["app", "They buy in your shop", "After saying yes to cookies"], ["chart", "The sale is counted for that ad", "In Google Ads"]],
    gets: AD_GETS,
    never: AD_NEVER,
    cost: `${NOTHING_EXTRA} You pay Google only for ads you run.`,
    connect: "paste",
    steps: [{ text: "Open Google Ads, then Goals and Conversions, and open your Purchase goal", open: { label: "Open Google Ads", url: "https://ads.google.com/aw/conversions" } }, { text: "Under Tag setup, choose Use Google Tag Manager, and copy the conversion ID and label" }],
    fields: [{ key: "id", label: "Conversion ID and label", placeholder: "AW-123456789/AbC-D_efG-h12", hint: "Copy both together, or paste the whole snippet." }],
  },
  {
    id: "snapchat", name: "Snapchat ads", look: { brand: "snapchat" }, group: "ads", kind: "Ad results", beta: true,
    line: "See which snaps led to a sale",
    words: ["snap", "pixel", "ad", "advertising", "tracking", "conversions", "sales"],
    off: "Sales stop being counted for your Snapchat ads at once. What was counted so far stays there.",
    lead: "Find out which Snapchat ads bring buyers, so you only pay for the ones that work.",
    flow: [["shopper", "Someone swipes up on your ad", "Snapchat"], ["app", "They buy in your shop", "After saying yes to cookies"], ["chart", "The sale is counted for that ad", "In Snapchat Ads Manager"]],
    gets: AD_GETS,
    never: AD_NEVER,
    cost: `${NOTHING_EXTRA} You pay Snapchat only for ads you run.`,
    connect: "paste",
    steps: [{ text: "Open Snapchat Ads Manager, then Events Manager, and choose your pixel", open: { label: "Open Snapchat", url: "https://ads.snapchat.com/" } }, { text: "Copy the pixel ID, a long code with dashes" }],
    fields: [{ key: "id", label: "Pixel ID", placeholder: "1a2b3c4d-5e6f-7a8b-9c0d-1e2f3a4b5c6d" }],
  },
  {
    id: "reddit", name: "Reddit ads", look: { brand: "reddit" }, group: "ads", kind: "Ad results", beta: true,
    line: "See which Reddit ads led to a sale",
    words: ["pixel", "ad", "advertising", "tracking", "conversions", "sales"],
    off: "Sales stop being counted for your Reddit ads at once. What was counted so far stays there.",
    lead: "Find out which Reddit ads bring buyers, so you only pay for the ones that work.",
    flow: [["shopper", "Someone taps your ad", "Reddit"], ["app", "They buy in your shop", "After saying yes to cookies"], ["chart", "The sale is counted for that ad", "In Reddit Ads Manager"]],
    gets: AD_GETS,
    never: AD_NEVER,
    cost: `${NOTHING_EXTRA} You pay Reddit only for ads you run.`,
    connect: "paste",
    steps: [{ text: "Open Reddit Ads Manager, then Events Manager", open: { label: "Open Reddit", url: "https://ads.reddit.com/" } }, { text: "Copy the pixel ID. It starts with t2_ or a2_." }],
    fields: [{ key: "id", label: "Pixel ID", placeholder: "t2_abc123" }],
  },
  {
    id: "microsoftads", name: "Microsoft ads", look: { brand: "microsoft" }, group: "ads", kind: "Ad results", beta: true,
    line: "See which Bing ads led to a sale",
    words: ["bing", "uet", "tag", "pixel", "ad", "advertising", "tracking", "conversions", "sales"],
    off: "Sales stop being counted for your Microsoft ads at once. What was counted so far stays there.",
    lead: "Find out which ads on Bing and Microsoft bring buyers, so you only pay for the ones that work.",
    flow: [["shopper", "Someone taps your ad", "Bing"], ["app", "They buy in your shop", "After saying yes to cookies"], ["chart", "The sale is counted for that ad", "In Microsoft Advertising"]],
    gets: AD_GETS,
    never: AD_NEVER,
    cost: `${NOTHING_EXTRA} You pay Microsoft only for ads you run.`,
    connect: "paste",
    steps: [{ text: "Open Microsoft Advertising, then Tools and UET tag", open: { label: "Open Microsoft", url: "https://ads.microsoft.com/" } }, { text: "Copy the tag ID, a number" }],
    fields: [{ key: "id", label: "Tag ID", placeholder: "123456789" }],
  },
  {
    id: "make", name: "Make", look: { brand: "make" }, group: "else", kind: "Link your apps together", beta: true,
    line: "New orders start any of your Make scenarios",
    words: ["integromat", "automation", "automate", "workflow", "integration", "integrations", "connect", "webhook"],
    job: "link", best: "You already use Make",
    off: "New orders stop starting your scenarios. The scenarios stay in Make.",
    lead: "When an order is paid, Make can write an invoice, message your printer, or do anything else you've set up.",
    flow: [["shopper", "An order is paid", "Your shop"], ["app", "Make starts your scenario", "A minute or so later"], ["bolt", "It does the rest", "In thousands of apps"]],
    gets: ["Each paid order: what was bought and the total", "Your customer's name, email and address"],
    never: ["Card details", "A way to change your shop"],
    cost: `${NOTHING_EXTRA} Make has its own plans.`,
    connect: "paste", test: "Sends a made-up order, so Make can learn its shape.",
    steps: [{ text: "Open Make and start a new scenario that begins when something is sent to it", open: { label: "Open Make", url: "https://www.make.com/en/login" } }, { text: "Add one and copy its address" }],
    fields: [{ key: "address", label: "Make address", placeholder: "https://hook.eu2.make.com/…", secret: true }],
  },
  {
    id: "zapier", name: "Zapier", look: { brand: "zapier" }, group: "else", kind: "Link your apps together", beta: true,
    line: "New orders start any of your Zaps",
    words: ["zap", "zaps", "automation", "automate", "workflow", "integration", "integrations", "connect", "webhook"],
    job: "link", best: "You already pay for Zapier",
    off: "New orders stop starting your Zaps. The Zaps stay in Zapier.",
    lead: "When an order is paid, Zapier can add it to a list, text you, or do anything else you've set up.",
    flow: [["shopper", "An order is paid", "Your shop"], ["app", "Zapier starts your Zap", "A minute or so later"], ["bolt", "It does the rest", "In thousands of apps"]],
    gets: ["Each paid order: what was bought and the total", "Your customer's name, email and address"],
    never: ["Card details", "A way to change your shop"],
    cost: `${NOTHING_EXTRA} This needs one of Zapier's paid plans, Professional or higher.`,
    connect: "paste", test: "Sends a made-up order, so Zapier can learn its shape.",
    steps: [{ text: "Open Zapier and start a new Zap", open: { label: "Open Zapier", url: "https://zapier.com/app/home" } }, { text: "For what starts it, search for hook, pick Catch Hook and copy the address it shows" }],
    fields: [{ key: "address", label: "Zapier address", placeholder: "https://hooks.zapier.com/hooks/catch/…", secret: true }],
    listed: [{ text: "Make a Zap and pick Colophon" }, { text: "Sign in to connect your shop" }, { text: "Choose what starts it" }],
  },
  {
    id: "quickbooks", name: "QuickBooks", look: { brand: "quickbooks" }, group: "else", kind: "Bookkeeping",
    line: "Sales, refunds and payouts, sent each night",
    words: ["accounting", "accountant", "bookkeeping", "books", "tax", "intuit"],
    off: "Sales stop going to QuickBooks each night. What was sent stays there.",
    lead: "Your sales, refunds and payouts go to QuickBooks each night.",
    flow: [["shopper", "You make sales all day", "Your shop"], ["app", "QuickBooks gets the day's totals", "Each night"], ["chart", "Your books stay up to date", "No typing"]],
    gets: ["Daily sales, refunds, fees and payouts"],
    never: ["Card details"],
    cost: `${NOTHING_EXTRA} QuickBooks has its own plans.`,
    connect: "here", steps: [],
  },
  {
    id: "anyapp", name: "Another app", look: { letter: "+", ink: "black" }, group: "else", kind: "Any app with a web address", beta: true,
    line: "Send orders to any app that gives you an address",
    words: ["webhook", "custom", "api", "integration", "integrations", "connect", "other", "erp", "crm", "printer"],
    job: "link", best: "Your app isn't listed, but gives you a web address",
    off: "New orders stop going to that address.",
    lead: "If an app can give you a web address to send things to, your orders can go there.",
    flow: [["shopper", "An order is paid, sent or refunded", "Your shop"], ["app", "Your app gets the details", "A minute or so later"], ["bolt", "It takes it from there", "However you set it up"]],
    gets: ["Each order when it's paid, sent or refunded", "Your customer's name, email and address"],
    never: ["Card details", "A way to change your shop"],
    cost: NOTHING_EXTRA,
    connect: "paste", test: "Sends a made-up order.",
    steps: [{ text: "In the other app, find where it can receive orders or updates" }, { text: "Copy the web address it gives you" }],
    fields: [{ key: "address", label: "Web address", placeholder: "https://…", secret: true }],
  },
];

/** The other apps that do the same job, for "Which one?" on an app's page. */
export const sameJob = (entry: AppEntry): AppEntry[] => (entry.job ? CATALOG.filter((a) => a.job === entry.job && a.id !== entry.id) : []);
/** One of these is enough: with two, a reader could get the same newsletter twice. */
export const ONE_IS_ENOUGH: ReadonlySet<NonNullable<AppEntry["job"]>> = new Set(["newsletter"]);

export const appEntry = (id: string | undefined): AppEntry | undefined => CATALOG.find((a) => a.id === id);

/** Another maker's app joins the group its store category fits. */
const CATEGORY_GROUP: Record<string, AppGroup> = { marketing: "email", "customer-service": "email", "orders-shipping": "orders", website: "website" };
export const groupOfCategory = (category: string): AppGroup => CATEGORY_GROUP[category] ?? "else";

/** The suggestion tile tries these in order and shows the first that isn't connected. */
export const SUGGEST_ORDER: AppId[] = ["google", "klaviyo", "googlesheets", "mailerlite", "shippo", "chitchats", "tawk"];
