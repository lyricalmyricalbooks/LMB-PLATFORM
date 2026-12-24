// Colophon's terms, privacy policy, data agreement and shutdown promise (code plan 8.1), on one page with one version
// id. Plain ES module with no imports, so the page loads it as is and sign-up can store the same id.
//
// Changing any words here means a new `TERMS_VERSION`, so a shop's recorded acceptance always points at the exact
// words they agreed to. Words here are customer-facing: plain words, never a rival's name.

/** The id of these words. Sign-up stores it with the date the press ticked the box. */
export const TERMS_VERSION = "2026-12-24.2";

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
  "Google Cloud and Google Workspace: keep each shop online, store its information, handle sign-in and send your shop's emails and ours. Work from Canada (Montréal). Sign-in, some stockroom records, email and some other services are in the United States.",
  "Google's AI service: runs the Helper and the writing tools, only while AI is on for your shop. It sees the question and what the job needs. Works from Google's data centres around the world.",
  "Stripe: takes card payments for your shop and for your Colophon plan. Works from the United States and Canada.",
  "Twilio: sends booking reminders by text, only for shops and clients who turn them on. It sees the mobile number and the message. Works from the United States.",
  "Shippo and Canada Post: shipping rates and labels, only when you turn them on. They see the address and the parcel. Work from the United States and Canada.",
  "Plaid: brings in your bank transactions for bookkeeping, only if you connect your bank. Works from the United States.",
]);

/**
 * What changed in this version, in a few plain lines, for the email that tells presses already on Colophon
 * (terms/notice.js). Write new lines whenever TERMS_VERSION changes; terms.test.js checks they belong to it.
 */
export const CHANGES = Object.freeze({
  version: TERMS_VERSION,
  en: Object.freeze([
    "The terms now speak to every kind of business, not only presses, and card payments go through Stripe only.",
    "We say plainly when we look at your shop: to help you, to check it works, and to check that nothing on it is against the rules. Every visit by a person is recorded, and we change nothing without your yes.",
    "New parts cover the AI Helper, ads and sales channels, inviting other shops, and moving in from an old shop. Some AI work is done outside Canada and the United States.",
    "If we disagree and it goes to an arbitrator, it's held by video or phone, and we share the arbitrator's fee.",
    "If you keep your shop after changed terms start, that means you agree to them. You can always cancel before then.",
  ]),
  fr: Object.freeze([
    "Les conditions s'adressent maintenant à toutes les entreprises, pas seulement aux maisons d'édition, et les paiements par carte passent uniquement par Stripe.",
    "Nous disons clairement quand nous regardons votre boutique : pour vous aider, pour vérifier qu'elle fonctionne et pour vérifier que rien n'y enfreint les règles. Chaque visite d'une personne est consignée, et nous ne changeons rien sans votre accord.",
    "De nouvelles parties couvrent l'Assistant IA, les publicités et les canaux de vente, l'invitation d'autres boutiques et le déménagement d'une ancienne boutique. Une partie du travail de l'IA se fait hors du Canada et des États-Unis.",
    "Si un désaccord va devant un arbitre, cela se passe par vidéo ou par téléphone, et nous partageons ses honoraires.",
    "Si vous gardez votre boutique après l'entrée en vigueur de conditions modifiées, cela veut dire que vous les acceptez. Vous pouvez toujours annuler avant.",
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
      `These terms are between you and ${OPERATOR_NAME}, the company that runs Colophon, at ${OPERATOR_ADDRESS}. “You” means the business the shop belongs to. The person who agrees, at sign-up or in the admin, does so for that business.`,
      "No shop starts on Colophon until its owner agrees to these terms, the privacy policy and the data agreement on this page. We keep a record of who agreed, when, and to which words.",
      "The person who agrees confirms they are at least 18 and allowed to sign for the business. They confirm its details are true, and keep them up to date.",
      "Colophon gives your business one plan with everything in it: a website, a stockroom, bookings and every way to sell. It is made for businesses in Canada and the United States, not for people buying for themselves.",
      "Your shop is your own business. Your business is the seller to your shoppers, sets its own prices and policies, and follows the shopping, privacy and tax laws of the places it sells to.",
      "You are responsible for what you sell and for the words and pictures you put in your shop. Don't use Colophon to sell anything that is against the law where you or your buyers are.",
      "By opening your shop, you confirm that you're allowed to sell what you list. You also confirm that you look after your own sales tax, refunds and shipping.",
      "A new shop starts with sample words, photos and products, to show how it can look. Change or remove them before you open: whatever stays in your shop is yours to answer for.",
      "Card payments from your shoppers go straight into your business's own Stripe account. Colophon never holds your money, and Stripe's own terms cover your account with it.",
      "Some ways to sell have their own rules: memberships and other repeat charges, bookings, classes and events, rentals and deposits, gifts and donations, and digital downloads. Your business sets those terms, shows them before a buyer pays, and follows the laws that apply.",
      "When you bring customers, orders or a newsletter list over from somewhere else, you confirm you may, and that the people on the list agreed to hear from you.",
      "When you ask us to read an old shop or website, or bring its products, words or pictures here, you confirm it's yours or that you have permission.",
      "If your shop sends booking reminders by text, it sends them only to clients who asked for them, and a client can stop them at any time by replying STOP.",
      "Your shop's marketing emails and texts follow the anti-spam laws where your shoppers are: send them only with permission, with a way to stop them. Your business answers for what it sends.",
      "Your products, words and pictures stay yours. You let us copy and show them only to run your shop, and that ends when your shop is deleted.",
      "Colophon's software, starters, sample photos and look stay ours. Use them only for your own shop on Colophon. Don't copy, resell or take the software apart.",
      "The Helper and the writing tools use AI, and AI makes mistakes. Check what they write, suggest or add up before you rely on it. A change you say yes to, or let the Helper make for you, is your change.",
      "We don't use your shop's words to train AI, and the company that runs the AI doesn't either. Ideas you send us, we may use freely.",
      "If you connect an AI assistant of your own, it can see and do what you allow it to. That company's terms cover what it does with your information.",
      "Your ads, posts and sales channels run on your own accounts with those companies, under their rules. You answer for what your ads say, who they reach and what they cost.",
      "If you invite another shop to Colophon, send the invite yourself, only to people you know, and never as unwanted email. The reward is the one shown on your Refer a shop page. We may withhold it for made-up shops or shops you own.",
      "Keep your sign-in safe, and tell us at once if you think someone else has used it.",
      "Your business answers for everyone it lets into its admin, and for what they do there.",
      "We may close a shop that sells something unlawful, takes payments by fraud, sends unwanted email or puts other shops at risk. We tell you why, in writing, and how to ask us to look again. When it's urgent, we act first and tell you right after.",
      "We may also end any plan for another reason, with 30 days' notice. We then refund any month already paid and not yet used.",
      `If we change these terms, we email you at least ${CHANGE_NOTICE_DAYS} days before, saying what changes and when. Keeping your shop after that day means you agree. If you don't agree, you can cancel before that day and pay nothing more.`,
    ],
  },
  {
    id: "use",
    title: "What can't be sold on Colophon",
    paragraphs: [
      "Some things can't be sold on Colophon at all, wherever your shop is. Stripe keeps its own list too, and your shop follows that as well.",
      "Not allowed: weapons, ammunition and their parts; illegal drugs and the tools for using them; cannabis, tobacco and vaping products; prescription medicines; and anything recalled or unsafe.",
      "Also not allowed: fakes, or copies of someone else's brand or work; sexual services and explicit adult videos; gambling; and anything that urges hate or violence against people.",
      "Also not allowed: pyramid and get-rich-quick schemes, loans, currency or crypto trading, other people's personal information, and anything against the law where you or your buyers are.",
      "Also not allowed: fake or paid-for reviews, and collecting details from children under 13 without a parent's permission.",
      "Don't use Colophon in, or to sell to, a country, region or person under Canadian or United States sanctions.",
      "Some things need a licence or permit, such as alcohol, food, medical devices or regulated services. Your business holds whatever licence or permit the law asks for before it sells them.",
      "Don't use Colophon to send unwanted email, to collect people's information without telling them, to get into other shops, or to slow the service down for everyone else.",
      "We may hide a product or pause a shop that breaks these rules, and close it if it keeps on. We tell you why, in writing, and how to ask us to look again.",
    ],
  },
  {
    id: "limits",
    title: "What we answer for, and what we don't",
    paragraphs: [
      "Colophon gives your business software and keeps it running. We answer for keeping it running and keeping your data safe, as these terms say. Your business answers for its own business.",
      "Your business is the seller. It answers for what it sells, its prices, words and pictures, its sales tax, refunds, returns, chargebacks, shipping, bookings and deposits, and how it treats its shoppers.",
      "Colophon is not part of the sales between your business and its shoppers. We aren't the seller, maker or shipper of anything your shop sells, and we don't settle disagreements between them.",
      "Colophon is not a marketplace. Each shop sells through its own payment account, and Colophon doesn't collect, file or pay sales tax for any shop.",
      "Colophon's tools help with tax rates, shipping prices, labels, reports, translations and writing. They are helpers, not advice. Your business checks what they give before relying on it.",
      "Colophon is given as it is and as it's available. As far as the law allows, we don't promise it suits your business, brings sales, or never makes a mistake.",
      "Features marked Beta are new. They are given as they are, may change or stop, and your business uses them knowing that.",
      "We work to make the starters easy for everyone to use, including people with disabilities. Your business answers for its own shop, words and pictures, and for the accessibility laws that apply to it.",
      "Stripe, Google, carriers and the other companies your shop uses run their own services under their own terms. We aren't responsible when one of them fails, changes or stops.",
      "We aim to keep Colophon running 99.5% of the time each month. Our status page shows how it is doing and past problems. This is a goal, not a promise of money back.",
      "We aren't responsible for delays or failures caused by things outside our control, such as power or network failures, other companies' outages, natural disasters, war, strikes or government orders.",
      "As far as the law allows, our total responsibility to your business for all claims together is what you paid us in the 12 months before the first one, or CA$100, whichever is more.",
      "As far as the law allows, we are never responsible for lost sales, profits, goodwill or data, or for other indirect losses.",
      "Nothing in these terms limits what the law doesn't let us limit, such as responsibility for fraud, for gross negligence, or for hurting someone.",
      "Your business covers our costs, including fair legal costs, when someone makes a claim against us because of what your shop sells, says or does, its tax, or how it treats its shoppers. The same goes for a claim about what its team does, or about the business breaking these terms or a law.",
      "When that happens, we tell your business quickly and let it help handle the claim. We don't settle it in a way that blames your business without asking first.",
      "Your business is its own business, not our partner, agent or employee. Neither of us can make promises for the other.",
    ],
  },
  {
    id: "disputes",
    title: "If we disagree",
    paragraphs: [
      "If something goes wrong between you and us, write to us first. We each have 30 days to try to settle it in good faith before anything else.",
      "If it isn't settled, one arbitrator decides it in Toronto, under Ontario's arbitration law, in English or French. Either of us can still take a claim to small claims court instead.",
      "The arbitration is held by video or phone, so nobody has to travel. We each pay half of the arbitrator's fee. The arbitrator can have us pay more of it when half would keep you from making your claim.",
      "You can opt out of arbitration by writing to us within 30 days of first agreeing to these terms. Either of us may still ask a court to stop misuse of Colophon or of someone's work.",
      "Each business brings its own claim. As far as the law allows, claims can't be joined into a group or class action.",
      "As far as the law allows, a claim must be started within one year of the day it arose.",
      `These terms follow the law of ${GOVERNING_LAW}.`,
      "These terms are the whole agreement between you and us about Colophon. If one part can't be enforced, the rest still applies.",
      "If the French and English words ever differ, a business in Quebec may rely on either. The English words count for everyone else.",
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
      "A business in the United States pays in US dollars, and a business in Canada pays in Canadian dollars. The running cost is worked out in Canadian dollars, and for a business paying in US dollars we convert it at that day's exchange rate, with nothing added. Prices are shown before tax. We add the sales tax of the place your business is in, its province or its state, worked out by Stripe Tax from your business's address, and your bill shows it. You can download every bill from Settings, under Billing.",
      "A business that already pays a share of its website's sales instead of a monthly price keeps paying that way until it switches. It isn't offered to new businesses.",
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
      "This part is about you, the person who runs a shop on Colophon or is on its team. Your shoppers are covered by your own shop's privacy policy.",
      `${OPERATOR_NAME} is responsible for what we keep about you. Our privacy officer answers for it, at ${PRIVACY_CONTACT}.`,
      "We keep your name, your email address, your business's name, your plan, your answers when you signed up, and any shop design you make before your shop exists. We use them to run your shop, bill your plan and write to you about your account.",
      "When you agree to these terms, we keep your email address, the time, the version and the network address you agreed from, as proof.",
      "Card numbers are held by our payment company. We see only the card's brand, its last four numbers and when it runs out.",
      "If you connect Google, you choose which parts. We can set up your visitor counts and search listing, send your products to Google, link your ads account, and send your shop's emails from your address.",
      "We can also keep a backup folder in your Google Drive, read a sheet you give us the link to, show your videos, find your business profile, and put your bookings in your calendar. For busy times, we see only that you're busy, never why.",
      "We use your Google information only for the parts you turned on. Colophon's use of information received from Google APIs follows the Google API Services User Data Policy, including the Limited Use requirements.",
      "We never sell it, use it for advertising or use it to train AI. No person reads it unless you ask us to, or for security, or because the law makes us. You can disconnect Google at any time from your settings.",
      "While AI is on for your shop, your question goes to Google's AI service, with what the job needs: a product, a photo, a receipt or a message you want answered. It may be handled outside Canada and the United States. You can turn AI off at any time.",
      "If you open another shop's invite, your device remembers it for 60 days. If you then sign up, that shop sees your shop's name, your trial dates and whether you stay, and nothing else.",
      "We also keep a record of sign-ins, new devices and every visit our team makes to your shop, to keep accounts safe.",
      "We use your details because we need them to give you the service you signed up for, because the law makes us keep some records, and to protect Colophon from fraud.",
      "We email you about your account, your plan and your shop. Anything else, such as news about Colophon, only if you ask for it, and each of those emails has a way to stop them.",
      "We never sell your details, and we never show you or your shoppers advertising. Colophon's own pages use no advertising or tracking cookies. We count visits to our website by day and by where they came from, with no cookie, name or address.",
      "Every shop runs on one shared Colophon system, stored mostly in Canada. Sign-in details and some stockroom records are kept in the United States. Each shop's information sits behind its own wall that no other shop can get through. To work out each shop's running cost, we count its use (pages served, files stored, jobs and emails) from our cloud provider's records, and nothing more. Some of the companies listed below work in the United States or other countries, where the laws may let officials see it.",
      `Each backup is kept for ${BACKUP_KEEP_DAYS} days, then deleted. If your shop is deleted, its backups are kept ${BACKUP_KEEP_DAYS} days more and then they are gone too.`,
      "Records of what happened in your shop are deleted after two years. Invoices and tax records are kept at least six years, as tax law asks.",
      "You can ask us for a copy of what we hold about you, or ask us to correct it or delete it. Write to us from your account page, and we answer within 30 days. These rights are yours wherever you live, in Canada or the United States, and asking never changes how we treat you.",
      "We don't sell or share your details for advertising, so there is nothing to opt out of. The one thing our programs decide by themselves is pausing or closing a shop whose bill isn't paid. You can ask a person to look again.",
      "Colophon is for businesses. We don't knowingly keep details about anyone under 18 as a shop owner or team member.",
      `For any privacy question, write to our privacy contact at ${PRIVACY_CONTACT}. If we can't put it right, you can complain to the privacy commissioner where you live.`,
    ],
  },
  {
    id: "data",
    title: "Your data and your shoppers' data",
    paragraphs: [
      "Your products, services, orders, bookings, customers and newsletter list belong to your business. We look after them for you and use them only to run your shop. You can download all of it at any time from Settings, under Download your shop.",
      "We count how many orders your shop gets and what they come to, so we can see how shops are doing and offer help when one goes quiet. When a card payment goes through we see its amount and the time, and each night we keep two totals for the day. This count never holds who bought or what.",
      "When a shopper buys from you, your business decides what is kept about them. We keep it on your behalf and follow your instructions, given through your settings and your requests.",
      "We never sell your shoppers' details, use them for advertising or mix them with another shop's. Apart from the count above, we use them only to run your shop. That is so in California and every other state and province too.",
      "If a law ever makes us do something else with it, we tell you first, unless that law forbids it.",
      "Everyone on our team who can see your data has promised to keep it private. They may open your shop's admin to help you, to fix a problem, or to check that a shop is safe and follows these terms.",
      "They only look. Changing anything in your admin needs your yes first, except in an emergency or when these terms let us pause or close a shop. Every visit is recorded in your shop's log.",
      "Our programs also check every shop by themselves. They check that pages, payments and backups work, and each week they look at products for things that can't be sold here.",
      "We protect your data with secure sign-in, encryption, a wall between each shop's data, nightly backups and a record of every visit.",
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
      "Some companies you connect yourself, with your own account. They include PayPal, other carriers, newsletter, bookkeeping and chat apps, and the places you sell and advertise. Your own agreement with that company covers it, and it gets only what that connection needs.",
    ],
  },
  {
    id: "reports",
    title: "Reporting a shop",
    paragraphs: [
      `Anyone can report a shop that sells something unlawful or copies someone else's work. Write to ${REPORT_CONTACT}, saying which shop and page, what is wrong, and how to reach you.`,
      "We look at every report and tell the shop about it. We take down what is clearly unlawful, and tell both sides what we decided and why.",
      "A report that a shop copies someone's work is passed on to the business, as Canadian copyright law asks. A business reported again and again for copying may have its shop closed.",
      `Notices under United States copyright law go to the same address, ${REPORT_CONTACT}. We take the work down, tell the business, and put it back if the business sends a proper counter-notice.`,
    ],
  },
  {
    id: "shutdown",
    title: "If Colophon ever closes",
    paragraphs: [
      `We will tell you at least ${SHUTDOWN_NOTICE_DAYS} days before Colophon stops, by email and on your account page. Your shop keeps working during those ${SHUTDOWN_NOTICE_DAYS} days.`,
      "You can download your whole shop at any time from Settings, with its products, orders, bookings, customers, pictures and settings, and during those days too.",
      "Your shop's data is kept apart from every other shop's. If you want to keep it running, we make a full copy of your shop's data and files and hand that copy over to you, with its products, orders, customers and settings, at no charge.",
      `The same holds if you leave us: during the ${DOWNLOAD_DAYS} days after your shop closes, you keep your files and you can ask for your own copy.`,
    ],
  },
]);

/**
 * What sign-up stores when a press ticks the box: the version, when, and who from where when known
 * (the proof the control room shows, agreeing.js agreementProof). Refuses any version other than the current
 * one, so no shop starts on words the page no longer shows.
 */
export function acceptanceRecord(version, at = new Date(), { by = null, from = null } = {}) {
  if (version !== TERMS_VERSION) {
    throw new Error("Please read the terms again: they have changed since this page opened.");
  }
  const when = at instanceof Date ? at : new Date(at);
  if (Number.isNaN(when.getTime())) throw new Error("acceptanceRecord: a real date is needed");
  const proof = { ...(by ? { termsAcceptedBy: String(by).toLowerCase() } : {}), ...(from ? { termsAcceptedFrom: String(from).slice(0, 100) } : {}) };
  return { termsVersion: TERMS_VERSION, termsAcceptedAt: when.toISOString(), ...proof };
}

/** Whether a stored acceptance is for the words shown now (an older one means asking the press again). */
export const acceptedCurrent = (record) => record?.termsVersion === TERMS_VERSION && typeof record?.termsAcceptedAt === "string";
