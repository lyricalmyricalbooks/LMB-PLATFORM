// Colophon's terms, privacy policy, data agreement and shutdown promise (code plan 8.1), on one page with one version
// id. Plain ES module with no imports, so the page loads it as is and sign-up can store the same id.
//
// Changing any words here means a new `TERMS_VERSION`, so a press's recorded acceptance always points at the exact
// words they agreed to. Words here are customer-facing: plain words, never a rival's name.

/** The id of these words. Sign-up stores it with the date the press ticked the box. */
export const TERMS_VERSION = "2026-12-08.2";

/** These are the final words Julian chose (12 November 2026): no draft notice on the page. */
export const DRAFT = false;

/** The version a new sign-up accepts. */
export const currentTermsVersion = () => TERMS_VERSION;

/** The company's contact address (Julian, 3 November 2026); apps-isolation.test.js allows exactly this line. */
export const OPERATOR_EMAIL = "lyricalmyricalbooks@gmail.com";

/**
 * Who answers privacy questions (plan 8.6). The control room's PLATFORM_PRIVACY_CONTACT (control-room/people.js)
 * defaults to it; terms.test.js keeps the two equal.
 */
export const PRIVACY_CONTACT = OPERATOR_EMAIL;

/** Where anyone reports a shop selling something unlawful or copying someone's work. */
export const REPORT_CONTACT = OPERATOR_EMAIL;

/**
 * The company that runs Colophon, its mailing address and the law that governs the terms (Julian, 3 November 2026).
 * The name is the one place outside shops/ that may name it (apps-isolation.test.js allows exactly this line).
 */
export const OPERATOR_NAME = "Lyricalmyrical Books";
export const OPERATOR_ADDRESS = "456 Montrose Avenue, Toronto, Ontario M6G 3H1, Canada";
export const GOVERNING_LAW = "the province of Ontario and the laws of Canada that apply there";

/** How long each backup of a shop is kept, in days (the shop's nightly backup removes older ones). */
export const BACKUP_KEEP_DAYS = 30;

/** How long a press has between our notice and the end of the service, in days. */
export const SHUTDOWN_NOTICE_DAYS = 90;

/** A paused shop is kept this many days before it closes (services/billing/closing.js PAUSED_DAYS). */
export const PAUSED_DAYS = 60;

/** A closed shop or app can be downloaded this many days before it is deleted (closing.js DOWNLOAD_DAYS). */
export const DOWNLOAD_DAYS = 90;

/** Days of notice before a change to these terms, a price rise or a new helper company. */
export const CHANGE_NOTICE_DAYS = 30;

/**
 * The companies that help run Colophon (the sub-processor list): each line names the company, what it does and where
 * it works. Changing this list is a change to the words, so it gets a new version and presses hear about it
 * CHANGE_NOTICE_DAYS ahead.
 */
export const HELPERS = Object.freeze([
  "Google Cloud and Google Workspace: keep each shop online, store its information, handle sign-in, run the writing helper and send your shop's emails and ours. Work from Canada (Montréal), with some services, including email, in the United States.",
  "Stripe: takes card payments for your shop and for your Colophon plan. Works from the United States and Canada.",
  "Twilio: sends booking reminders by text, only for shops and clients who turn them on. It sees the mobile number and the message. Works from the United States.",
  "Shippo and Canada Post: shipping rates and labels, only when you turn them on. Works from the United States and Canada.",
]);

/**
 * What changed in this version, in a few plain lines, for the email that tells presses already on Colophon
 * (terms/notice.js). Write new lines whenever TERMS_VERSION changes; terms.test.js checks they belong to it.
 */
export const CHANGES = Object.freeze({
  version: TERMS_VERSION,
  en: Object.freeze([
    "Colophon is not a marketplace: each shop sells through its own payment account, and Colophon collects no sales tax for any shop.",
    "Your press answers for everyone it lets into its admin, and covers our costs when a claim comes from its team or from breaking these terms or a law.",
    "Colophon's software, starters and sample photos stay ours, for use only in your own shop. Your shop's words never train AI.",
    "Our total responsibility is what you paid in the last 12 months, or CA$100, whichever is more.",
    "You can opt out of arbitration within 30 days of first agreeing. We may end a plan for another reason with 30 days' notice and a refund of unused months.",
    "New lines on anti-spam laws, accessibility, sanctions, fake reviews and children's details, being 18 or over, and telling us within 60 days if a bill looks wrong.",
  ]),
  fr: Object.freeze([
    "Colophon n'est pas une place de marché : chaque boutique vend avec son propre compte de paiement, et Colophon ne perçoit aucune taxe de vente pour une boutique.",
    "Votre maison répond de toutes les personnes qu'elle laisse entrer dans son administration, et couvre nos frais quand une réclamation vient de son équipe ou d'un manquement à ces conditions ou à une loi.",
    "Le logiciel, les modèles de départ et les photos d'exemple de Colophon restent à nous, pour votre seule boutique. Les textes de votre boutique n'entraînent jamais d'IA.",
    "Notre responsabilité totale est ce que vous nous avez payé dans les 12 derniers mois, ou 100 $ CA, selon le plus élevé.",
    "Vous pouvez refuser l'arbitrage dans les 30 jours suivant votre premier accord. Nous pouvons mettre fin à un forfait pour une autre raison avec 30 jours d'avis et le remboursement des mois non utilisés.",
    "De nouvelles lignes sur les lois anti-pourriel, l'accessibilité, les sanctions, les faux avis et les données d'enfants, l'âge de 18 ans, et le délai de 60 jours pour signaler une facture.",
  ]),
});

/**
 * @typedef {{ id: string, title: string, paragraphs: string[] }} Section
 */

/** @type {readonly Section[]} */
export const SECTIONS = Object.freeze([
  {
    id: "terms",
    title: "Terms of service",
    paragraphs: [
      `These terms are between your press and ${OPERATOR_NAME}, the company that runs Colophon, at ${OPERATOR_ADDRESS}. The person who agrees, at sign-up or in the admin, does so for the press.`,
      "They confirm they are at least 18 and allowed to bind the press, and that its details are true and kept up to date.",
      "Colophon gives your press one plan with everything in it: a website, a stockroom, bookings and every way to sell. It is made for businesses in Canada and the United States, not for people buying for themselves.",
      "Your shop is your own business. Your press is the seller to your shoppers, sets its own prices and policies, and follows the shopping, privacy and tax laws of the places it sells to.",
      "You are responsible for what you sell and for the words and pictures you put in your shop. Don't use Colophon to sell anything that is against the law where you or your buyers are.",
      "A new shop starts with sample words, photos and products, to show how it can look. Change or remove them before you open: whatever stays in your shop is yours to answer for.",
      "Payments from your shoppers go straight into your press's own Stripe or Square account. Colophon never holds your money, and that company's own terms cover your account with it.",
      "Some ways to sell have their own rules: memberships and other repeat charges, bookings, classes and events, rentals and deposits, gifts and donations, and digital downloads. Your press sets those terms, shows them before a buyer pays, and follows the laws that apply.",
      "When you bring customers, orders or a newsletter list over from somewhere else, you confirm you may, and that the people on the list agreed to hear from you.",
      "If your shop sends booking reminders by text, it sends them only to clients who asked for them, and a client can stop them at any time by replying STOP.",
      "Your shop's marketing emails and texts follow the anti-spam laws where your shoppers are: send them only with permission, with a way to stop them. Your press answers for what it sends.",
      "Your products, words and pictures stay yours. You let us copy and show them only to run your shop, and that ends when your shop is deleted.",
      "Colophon's software, starters, sample photos and look stay ours. Use them only for your own shop on Colophon. Don't copy, resell or take the software apart.",
      "What the writing helper writes for you is yours to check and use. We don't use your shop's words to train AI, and the company that runs the helper doesn't either. Ideas you send us, we may use freely.",
      "Keep your sign-in safe, and tell us at once if you think someone else has used it.",
      "Your press answers for everyone it lets into its admin, and for what they do there.",
      "We may close a shop that sells something unlawful, takes payments by fraud, sends unwanted email or puts other shops at risk. We tell you why, in writing, and how to ask us to look again. When it's urgent, we act first and tell you right after.",
      "We may also end any plan for another reason, with 30 days' notice. We then refund any month already paid and not yet used.",
      `If we change these terms, we email you at least ${CHANGE_NOTICE_DAYS} days before, and ask you to agree again. If you don't agree, you can cancel before the change and pay nothing more.`,
    ],
  },
  {
    id: "use",
    title: "What can't be sold on Colophon",
    paragraphs: [
      "Some things can't be sold on Colophon at all, wherever your shop is. Stripe and Square keep their own lists too, and your shop follows those as well.",
      "Not allowed: weapons, ammunition and their parts; illegal drugs and the tools for using them; cannabis, tobacco and vaping products; prescription medicines; and anything recalled or unsafe.",
      "Also not allowed: fakes, or copies of someone else's brand or work; sexual services and explicit adult videos; gambling; and anything that urges hate or violence against people.",
      "Also not allowed: pyramid and get-rich-quick schemes, loans, currency or crypto trading, other people's personal information, and anything against the law where you or your buyers are.",
      "Also not allowed: fake or paid-for reviews, and collecting details from children under 13 without a parent's permission.",
      "Don't use Colophon in, or to sell to, a country, region or person under Canadian or United States sanctions.",
      "Some things need a licence or permit, such as alcohol, food, medical devices or regulated services. Your press holds whatever licence or permit the law asks for before it sells them.",
      "Don't use Colophon to send unwanted email, to collect people's information without telling them, to get into other shops, or to slow the service down for everyone else.",
      "We may hide a product or pause a shop that breaks these rules, and close it if it keeps on. We tell you why, in writing, and how to ask us to look again.",
    ],
  },
  {
    id: "limits",
    title: "What we answer for, and what we don't",
    paragraphs: [
      "Colophon gives your press software and keeps it running. We answer for keeping it running and keeping your data safe, as these terms say. Your press answers for its own business.",
      "Your press is the seller. It answers for what it sells, its prices, words and pictures, its sales tax, refunds, returns, chargebacks, shipping, bookings and deposits, and how it treats its shoppers.",
      "Colophon is not part of the sales between your press and its shoppers. We aren't the seller, maker or shipper of anything your shop sells, and we don't settle disagreements between them.",
      "Colophon is not a marketplace. Each shop sells through its own payment account, and Colophon doesn't collect, file or pay sales tax for any shop.",
      "Colophon's tools help with tax rates, shipping prices, labels, reports, translations and writing. They are helpers, not advice. Your press checks what they give before relying on it.",
      "Colophon is given as it is and as it's available. As far as the law allows, we don't promise it suits your business, brings sales, or never makes a mistake.",
      "Features marked Beta are new. They are given as they are, may change or stop, and your press uses them knowing that.",
      "We work to make the starters easy for everyone to use, including people with disabilities. Your press answers for its own shop, words and pictures, and for the accessibility laws that apply to it.",
      "Stripe, Square, Google, carriers and the other companies your shop uses run their own services under their own terms. We aren't responsible when one of them fails, changes or stops.",
      "We aim to keep Colophon running 99.5% of the time each month. Our status page shows how it is doing and past problems. This is a goal, not a promise of money back.",
      "We aren't responsible for delays or failures caused by things outside our control, such as power or network failures, other companies' outages, natural disasters, war, strikes or government orders.",
      "As far as the law allows, our total responsibility to your press for all claims together is what you paid us in the 12 months before the first one, or CA$100, whichever is more.",
      "As far as the law allows, we are never responsible for lost sales, profits, goodwill or data, or for other indirect losses.",
      "Your press covers our costs, including fair legal costs, when someone makes a claim against us because of what your shop sells, says or does, its tax, or how it treats its shoppers. The same goes for a claim about what its team does, or about the press breaking these terms or a law.",
      "When that happens, we tell your press quickly and let it help handle the claim. We don't settle it in a way that blames your press without asking first.",
      "Your press is its own business, not our partner, agent or employee. Neither of us can make promises for the other.",
    ],
  },
  {
    id: "disputes",
    title: "If we disagree",
    paragraphs: [
      "If something goes wrong between your press and us, write to us first. We each have 30 days to try to settle it in good faith before anything else.",
      "If it isn't settled, one arbitrator decides it in Toronto, under Ontario's arbitration law, in English or French. Either of us can still take a claim to small claims court instead.",
      "You can opt out of arbitration by writing to us within 30 days of first agreeing to these terms. Either of us may still ask a court to stop misuse of Colophon or of someone's work.",
      "Each press brings its own claim. As far as the law allows, claims can't be joined into a group or class action.",
      "As far as the law allows, a claim must be started within one year of the day it arose.",
      `These terms follow the law of ${GOVERNING_LAW}.`,
      "These terms are the whole agreement between your press and us about Colophon. If one part can't be enforced, the rest still applies.",
      "We may hand these terms over to a company that takes over Colophon or that we set up to run it. We email you first, and nothing else in them changes.",
      "Some parts last after your plan ends: what you owe, who covers what, the limits on our responsibility, and how we settle disagreements.",
    ],
  },
  {
    id: "paying",
    title: "Your plan and paying",
    paragraphs: [
      "Your plan starts with a free trial, and we never ask for a card to start it. It lasts the number of days shown on the sign-up page the day you sign up. If the trial ends with no card, your shop pauses and nothing is charged.",
      "Once you add a card, your plan renews every month until you cancel. Each month we charge that card the plan's fee plus what your shop cost to run the month before (storage, web traffic, background jobs and emails), at what it costs us, with nothing added. We work it out from our cloud provider's record of each shop's use, and check it against that provider's bill before we charge. Trial months cost nothing. Your billing page shows the cost so far, and we email you when a month looks set to pass the amount you choose there ($25 unless you change it).",
      "If your shop sends texts, what each text costs us goes on your next bill as its own line, at cost, with nothing added.",
      "A press in the United States pays in US dollars, and a press in Canada pays in Canadian dollars. The running cost is worked out in Canadian dollars, and for a press paying in US dollars we convert it at that day's exchange rate, with nothing added. Prices are shown before tax. We add the sales tax of the place your press is in, its province or its state, worked out by Stripe Tax from your press's address, and your bill shows it. You can download every bill from Settings, under Billing.",
      "A press that already pays a share of its website's sales instead of a monthly price keeps paying that way until it switches. It isn't offered to new presses.",
      "The founding offer gives the first presses a lower platform fee for as long as they keep their plan. It doesn't lower the running cost. If a founding press cancels before its first payment, its place goes to the next press.",
      `If we raise a price or change how it is worked out, we email you at least ${CHANGE_NOTICE_DAYS} days before your first payment at the new price. You can cancel before then and pay nothing more.`,
      "You can cancel at any time from Plan & billing in your account, with no call or email needed. We email you to confirm.",
      "Tell us within 60 days if a bill looks wrong. We don't refund fees already paid, except as these terms say.",
      "When you cancel, your plan runs to the end of the month already paid for, and we don't refund part of a month. You can change your mind until then.",
      `If a payment fails, we tell you and keep your shop open while you fix it. A shop that still can't be paid pauses, and everything in it is kept for ${PAUSED_DAYS} days.`,
      `When a plan ends, or a paused shop reaches ${PAUSED_DAYS} days, the shop closes. You then have ${DOWNLOAD_DAYS} days to download everything in it.`,
      `We email you 30 days and 7 days before a closed shop is deleted. After that it is deleted for good, except records the law makes us keep, such as invoices for your plan.`,
    ],
  },
  {
    id: "privacy",
    title: "Privacy policy",
    paragraphs: [
      "This part is about you, the person who runs a press on Colophon. Your shoppers are covered by your own shop's privacy policy.",
      `${OPERATOR_NAME} is responsible for what we keep about you. Our privacy officer answers for it, at ${PRIVACY_CONTACT}.`,
      "We keep your name, your email address, your press's name, your plan, your answers when you signed up, and any shop design you make before your shop exists. We use them to run your shop, bill your plan and write to you about your account.",
      "Card numbers are held by our payment company. We see only the card's brand, its last four numbers and when it runs out.",
      "If you connect Google Calendar, we use that access only to put your bookings in your calendar. You can disconnect it at any time from your settings.",
      "We also keep a record of sign-ins, new devices and what our team does in your shop, to keep accounts safe.",
      "We use your details because we need them to give you the service you signed up for, because the law makes us keep some records, and to protect Colophon from fraud.",
      "We email you about your account, your plan and your shop. Anything else, such as news about Colophon, only if you ask for it, and each of those emails has a way to stop them.",
      "We never sell your details, and we never show you or your shoppers advertising. Colophon's own pages use no advertising or tracking cookies.",
      "Every shop runs on one shared Colophon system, stored in Canada. Each shop's information sits behind its own wall that no other press can get through. To work out each shop's running cost, we count its use (pages served, files stored, jobs and emails) from our cloud provider's records, and nothing more. Some of the companies listed below work in the United States, where its laws may let officials see it.",
      `Each backup is kept for ${BACKUP_KEEP_DAYS} days, then deleted. If your shop is deleted, its backups are kept ${BACKUP_KEEP_DAYS} days more and then they are gone too.`,
      "Records of what happened in your shop are deleted after two years. Invoices and tax records are kept at least six years, as tax law asks.",
      "You can ask us for a copy of what we hold about you, or ask us to correct it or delete it. Write to us from your account page, and we answer within 30 days. These rights are yours wherever you live, in Canada or the United States.",
      `For any privacy question, write to our privacy contact at ${PRIVACY_CONTACT}. If we can't put it right, you can complain to the privacy commissioner where you live.`,
    ],
  },
  {
    id: "data",
    title: "Your data and your shoppers' data",
    paragraphs: [
      "Your products, services, orders, bookings, customers and newsletter list belong to your press. We look after them for you and use them only to run your shop. You can download all of it at any time from Settings, under Download your shop.",
      "When a shopper buys from you, your press decides what is kept about them. We keep it on your behalf and follow your instructions, given through your settings and your requests.",
      "If a law ever makes us do something else with it, we tell you first, unless that law forbids it.",
      "Everyone on our team who can see your data has promised to keep it private. Our team looks inside your shop only when you ask for help, and only for as long as it takes. Every look is recorded.",
      "We protect your data with two-step sign-in, encryption, a wall between each shop's data, nightly backups and a record of every look.",
      "When a shopper asks to see or delete their details, your shop has the tools to do it, and we help if you ask.",
      `The companies that help us are listed below. We email you at least ${CHANGE_NOTICE_DAYS} days before adding one, and if you object you can leave without paying for the rest of the month.`,
      "If something goes wrong with your data, we tell you as soon as we know, and within 72 hours, in plain words, with what we are doing about it.",
      `When your shop is deleted, after the ${DOWNLOAD_DAYS} days to download it, your shoppers' data is deleted with it.`,
      "If the law where your shoppers live asks for a signed data agreement, ask us and we will sign one based on these words.",
    ],
  },
  {
    id: "helpers",
    title: "Companies that help us",
    paragraphs: [
      ...HELPERS,
      "If your press connects its own Square or PayPal account, your press's own agreement with that company covers it.",
    ],
  },
  {
    id: "reports",
    title: "Reporting a shop",
    paragraphs: [
      `Anyone can report a shop that sells something unlawful or copies someone else's work. Write to ${REPORT_CONTACT}, saying which shop and page, what is wrong, and how to reach you.`,
      "We look at every report and tell the press about it. We take down what is clearly unlawful, and tell both sides what we decided and why.",
      "A report that a shop copies someone's work is passed on to the press, as Canadian copyright law asks. A press reported again and again for copying may have its shop closed.",
      `Notices under United States copyright law go to the same address, ${REPORT_CONTACT}. We take the work down, tell the press, and put it back if the press sends a proper counter-notice.`,
    ],
  },
  {
    id: "shutdown",
    title: "If Colophon ever closes",
    paragraphs: [
      `We will tell you at least ${SHUTDOWN_NOTICE_DAYS} days before Colophon stops, by email and on your account page. Your shop keeps working during those ${SHUTDOWN_NOTICE_DAYS} days.`,
      "You can download your whole shop at any time from Settings, with its products, orders, bookings, customers, pictures and settings, and during those days too.",
      "Your shop's data is kept apart from every other press's. If you want to keep it running, we make a full copy of your shop's data and files and hand that copy over to your press, with its books, orders, customers and settings, at no charge.",
      `The same holds if you leave us: during the ${DOWNLOAD_DAYS} days after your shop closes, you keep your files and you can ask for your own copy.`,
    ],
  },
]);

/**
 * What sign-up stores when a press ticks the box: the version and when. Refuses any version other than the current
 * one, so no shop starts on words the page no longer shows.
 */
export function acceptanceRecord(version, at = new Date()) {
  if (version !== TERMS_VERSION) {
    throw new Error("Please read the terms again: they have changed since this page opened.");
  }
  const when = at instanceof Date ? at : new Date(at);
  if (Number.isNaN(when.getTime())) throw new Error("acceptanceRecord: a real date is needed");
  return { termsVersion: TERMS_VERSION, termsAcceptedAt: when.toISOString() };
}

/** Whether a stored acceptance is for the words shown now (an older one means asking the press again). */
export const acceptedCurrent = (record) => record?.termsVersion === TERMS_VERSION && typeof record?.termsAcceptedAt === "string";
