// Every automatic email a shop sends (control room › Emails › From shops, plan of 8 December 2026): to its shoppers and
// to its own team. The control room shows counts only, never a shopper's name or address, and never changes a shop's
// emails: each owner turns theirs on and off in Settings › Notifications.
//
// `template`: the shop's editable email of that name (Settings › Notifications; DEFAULT_WORDS are the shop's own
// defaults, apps/shop/functions/index.js DEFAULT_NOTIFICATIONS, kept equal by shopCatalog.test.js). `alert`: the
// shopAlerts switch of a team email. `kinds`: the names the shop's server logs the email under (its `queue` or `kind`),
// lowercase with dashes, for the sent counts. `offUntilOn`: a template that is off until the owner turns it on.

export const SHOP_SECTIONS = Object.freeze([
  ["orders", "Orders"],
  ["payments", "Payments & gift cards"],
  ["bookings", "Bookings"],
  ["ways", "Ways to sell"],
  ["customers", "Customers & news"],
  ["team", "To the shop's team"],
]);

export const SHOP_TO_WORDS = Object.freeze({ shopper: "Shopper", client: "Client", member: "Customer", stockist: "Stockist", team: "Shop's team" });

/** The shop's own default words for each editable email (English). */
export const DEFAULT_WORDS = Object.freeze({
  "review_request": {
    "subject": "How are you finding your book?",
    "body": "Hi {{customer_name}},\n\nWe hope your books from order {{order_id}} arrived safely. If you have a moment, we'd love to hear what you think — a short review helps other readers find their next book. Each title below opens its page, where the review form is.",
    "buttonText": "Write a review",
    "off": true
  },
  "still_thinking": {
    "subject": "Still on your mind?",
    "body": "You had a look at {{item_title}}. Here it is, whenever you're ready.\n\n{{items_table}}",
    "buttonText": "Look again",
    "off": true
  },
  "price_drop": {
    "subject": "The one you saved is {{price_off}} less",
    "body": "You saved {{item_title}}. It's now {{item_price}}.\n\n{{items_table}}",
    "buttonText": "Get it now",
    "off": true
  },
  "launch_joined": {
    "subject": "You're on the list",
    "body": "{{item_title}} will be on sale {{launch_date}}. We'll write to you then.\n\n{{items_table}}",
    "buttonText": "Have another look"
  },
  "launch_early": {
    "subject": "You're in early",
    "body": "Hi {{customer_name}},\n\n{{item_title}} is yours to buy now. It opens to everyone {{launch_date}}.\n\n{{items_table}}",
    "buttonText": "Buy it now"
  },
  "launch_out": {
    "subject": "On sale now: {{item_title}}",
    "body": "You asked us to tell you, so here it is.\n\n{{items_table}}",
    "buttonText": "Get yours"
  },
  "first_hello": {
    "subject": "Thank you for your first order, {{customer_name}}",
    "body": "It means a lot to have you with us. Here's what you chose, if you'd like another look at it.\n\n{{items_table}}",
    "buttonText": "Take another look",
    "off": true
  },
  "missed_you": {
    "subject": "It's been a while, {{customer_name}}",
    "body": "We'd love to see you again. Here's what's newest in the shop.\n\n{{items_table}}",
    "buttonText": "See what's new",
    "off": true
  },
  "order_confirmation": {
    "subject": "Order confirmed: {{order_id}}",
    "body": "Hi {{customer_name}},\n\nThank you for your purchase! We've received your order and are preparing it for shipment. We will send you another email when it has shipped.",
    "buttonText": "View your order"
  },
  "shipping_confirmation": {
    "subject": "Your order is on the way!",
    "body": "Hi {{customer_name}},\n\nGood news! Your order {{order_id}} has shipped with {{tracking_carrier}} and is on its way.\n\nTracking number: {{tracking_number}}\n\nUse the button below to follow your parcel on the carrier's website.",
    "buttonText": "Track your shipment"
  },
  "abandoned_cart": {
    "subject": "Did you forget something?",
    "body": "Hi {{customer_name}},\n\nWe noticed you left some items in your cart. We've saved them for you, so you can easily complete your purchase whenever you're ready!",
    "buttonText": "Resume purchase"
  },
  "abandoned_cart_step2": {
    "subject": "Still thinking it over?",
    "body": "Write back if you have a question. A real person answers.\n\n{{items_table}}",
    "buttonText": "Go to your cart",
    "off": true
  },
  "abandoned_cart_step3": {
    "subject": "{{offer}}, if you still want it",
    "body": "This is our last note about it.\n\nYour code works once, for three days.\n{{code}}\n\n{{items_table}}",
    "buttonText": "Finish my order",
    "off": true
  },
  "welcome_offer": {
    "subject": "Welcome. Here's your {{offer}}",
    "body": "Thank you for joining us. This code is yours alone, and it works once.\n\n{{code}}\n\n{{expires}}",
    "buttonText": "Start shopping",
    "off": true
  },
  "birthday_treat": {
    "subject": "Happy birthday, {{customer_name}}",
    "body": "Have something on us. Here is {{offer}}, for anything in the shop.\n\n{{code}}\n\nIt works once. {{expires}}",
    "buttonText": "Shop now",
    "off": true
  },
  "order_cancelled": {
    "subject": "Order cancelled: {{order_id}}",
    "body": "Hi {{customer_name}},\n\nYour order has been cancelled and you will not be charged. If you have any questions, please contact us.",
    "buttonText": ""
  },
  "order_pending_payment": {
    "subject": "Order received — payment needed: {{order_id}}",
    "body": "Hi {{customer_name}},\n\nThank you for your order! It is reserved for you, but it is not paid yet. Please pay {{total_price}} by {{payment_method}} using the instructions below. We'll confirm by email as soon as your payment arrives and then prepare your order.",
    "buttonText": "View your order"
  },
  "order_refunded": {
    "subject": "Order refunded: {{order_id}}",
    "body": "Hi {{customer_name}},\n\nWe have successfully refunded {{total_price}} for order {{order_id}}. The funds should return to your original payment method in 5-10 business days.",
    "buttonText": ""
  },
  "customer_welcome": {
    "subject": "Welcome to {{shop_name}}!",
    "body": "Hi {{customer_name}},\n\nThank you for creating an account with {{shop_name}}! You can now log in to view your orders, save shipping addresses, and download digital library books.",
    "buttonText": "Go to your account"
  },
  "contact_reply": {
    "subject": "We got your message",
    "body": "Hi {{customer_name}},\n\nThanks for getting in touch with {{shop_name}}! We've received your message and will reply as soon as we can.",
    "buttonText": ""
  },
  "gift_card": {
    "subject": "You've received a {{amount}} gift card",
    "body": "Hi {{recipient_name}},\n\n{{sender_name}} sent you a {{amount}} gift card for {{shop_name}}.\n\n{{message}}\n\nYour gift card code: {{code}}\n\nEnter it in the Gift card box at checkout. {{expires}}",
    "buttonText": "Shop now"
  },
  "payment_link": {
    "subject": "Your order {{order_id}} from {{shop_name}} is ready to pay",
    "body": "Hi {{customer_name}},\n\nYour order from {{shop_name}} is ready. The total is {{total_price}}, and you can pay by card until {{expires_on}}.\n\n{{note}}",
    "buttonText": "Pay now"
  },
  "payment_link_reminder": {
    "subject": "Reminder: your order {{order_id}} is ready to pay",
    "body": "Hi {{customer_name}},\n\nJust a reminder that your order from {{shop_name}} is waiting for payment. The total is {{total_price}}, and the payment link stays open until {{expires_on}}.",
    "buttonText": "Pay now"
  },
  "part_shipped": {
    "subject": "Part of your order {{order_id}} is on the way",
    "body": "Hi {{customer_name}},\n\nPart of your order {{order_id}} has shipped with {{tracking_carrier}}:\n\n{{items_list}}\n\nTracking number: {{tracking_number}}\n\nThe rest of your order will follow in another parcel, and we'll email you when it ships.",
    "buttonText": "Track this parcel"
  },
  "carrier_delivery_update": {
    "subject": "Your order {{order_id}} is {{status}}",
    "body": "Hi {{customer_name}},\n\nYour order {{order_id}} is {{status}}.\n\nCarrier: {{tracking_carrier}}\nTracking number: {{tracking_number}}",
    "buttonText": "Track your parcel",
    "off": true
  },
  "request_received": {
    "subject": "We got your request for order {{order_id}}",
    "body": "Hi {{customer_name}},\n\nThanks for letting us know. We received your request to {{request}} order {{order_id}}, and we'll reply by email soon with the next steps.",
    "buttonText": "View your order"
  },
  "return_answer": {
    "subject": "About your return, order {{order_id}}",
    "body": "Hi {{customer_name}},\n\nWe've looked at your request to return something from order {{order_id}}.\n\n{{answer}}",
    "buttonText": "View your order"
  },
  "payment_failed": {
    "subject": "Your payment for order {{order_id}} didn't go through",
    "body": "Hi {{customer_name}},\n\nYour bank let us know that the {{total_price}} payment for order {{order_id}} didn't go through, so the order isn't paid yet.\n\nIf you'd still like it, reply to this email and we'll help you pay another way.",
    "buttonText": "View your order"
  },
  "delivery_update": {
    "subject": "Delivery Update: Your order is {{status}}",
    "body": "Hi {{customer_name}},\n\nYour package tracking status has been updated: {{status}}.\n\nCarrier: {{tracking_carrier}}\nTracking: {{tracking_number}}",
    "buttonText": "Track shipment"
  },
  "order_picked_up": {
    "subject": "Thanks for picking up order {{order_id}}",
    "body": "Hi {{customer_name}},\n\nYou've picked up order {{order_id}}. Thank you for shopping with {{shop_name}}! Keep this email as your receipt.",
    "buttonText": "View your order"
  }
});

/** [id, name, section, when it goes, to, { template?, alert?, kinds? }] */
const ROWS = [
  ["order-confirmed", "Order confirmed", "orders", "A shopper pays", "shopper", { template: "order_confirmation", kinds: ["order-confirmed", "orderConfirmedResend_"] }],
  ["order-pending-payment", "Waiting for payment", "orders", "A shopper orders and pays later, by transfer or in person", "shopper", { template: "order_pending_payment", kinds: ["order-pending-payment"] }],
  ["payment-failed", "Payment didn't go through", "orders", "A bank payment fails after checkout", "shopper", { template: "payment_failed", kinds: ["payment-failed"] }],
  ["shipped", "Order shipped", "orders", "The shop marks an order sent", "shopper", { template: "shipping_confirmation", kinds: ["shipped", "shippedResend_"] }],
  ["part-shipped", "Part of the order shipped", "orders", "Part of an order goes in its own parcel", "shopper", { template: "part_shipped", kinds: ["part-shipped", "shippedPart_"] }],
  ["delivery-update", "Delivery update", "orders", "The shop changes a parcel's status", "shopper", { template: "delivery_update", kinds: ["delivery-update", "local_"] }],
  ["carrier-delivery-update", "Delivery updates from the carrier", "orders", "The carrier says a parcel is out or delivered", "shopper", { template: "carrier_delivery_update", kinds: ["carrier-delivery-update", "carrier_"] }],
  ["picked-up", "Picked up", "orders", "The shop marks a pick-up order collected", "shopper", { template: "order_picked_up", kinds: ["picked-up"] }],
  ["cancelled", "Order cancelled", "orders", "The shop cancels an order", "shopper", { template: "order_cancelled", kinds: ["cancelled"] }],
  ["refunded", "Refund", "orders", "The shop refunds an order", "shopper", { template: "order_refunded", kinds: ["refunded", "partialRefund_", "latePaymentRefund_"] }],
  ["request-received", "Return or cancel request received", "orders", "A shopper asks to return or cancel", "shopper", { template: "request_received", kinds: ["request-received", "request_"] }],
  ["return-answer", "Answer to a return", "orders", "The shop agrees to a return, says no or adds the label", "shopper", { template: "return_answer", kinds: ["return-answer", "return_"] }],
  ["order-link", "Secure link to an order", "orders", "A shopper asks for a link to follow their order", "shopper", { kinds: ["order-link"] }],
  ["review-request", "Asking for a review", "orders", "Some days after shipping, once the shop turns it on", "shopper", { template: "review_request", kinds: ["review-request"] }],
  ["till-receipt", "Receipt from the Till", "orders", "The shop emails a buyer a receipt after a sale in person", "shopper", { kinds: ["tillReceipt"] }],
  ["trade-ask", "A shop asked for a trade account", "orders", "A shop asks for trade prices on the website", "team", { kinds: ["trade-ask"] }],
  ["trade-welcome", "Trade account ready", "orders", "The owner approves a shop for trade prices", "stockist", { kinds: ["trade-welcome"] }],
  ["stockist-receipt", "Stockist receipt", "orders", "A stockist's order is recorded", "stockist", { kinds: ["stockist-receipt"] }],

  ["payment-link", "Payment link", "payments", "The shop sends an order to pay by email", "shopper", { template: "payment_link", kinds: ["payment-link"] }],
  ["payment-link-reminder", "Payment link reminder", "payments", "Two days before an unpaid payment link closes", "shopper", { template: "payment_link_reminder", kinds: ["payment-link-reminder"] }],
  ["gift-card", "Gift card", "payments", "Someone buys a gift card, or the shop issues one", "shopper", { template: "gift_card", kinds: ["gift-card"] }],
  ["licence-keys", "Licence keys", "payments", "A shopper buys something that comes with a key", "shopper", { kinds: ["licence-keys"] }],
  ["download-update", "A new version of a download", "payments", "The shop uploads a new version of a digital product", "shopper", { kinds: ["download-update"] }],

  ["booking-reply", "Booking confirmed or changed", "bookings", "A client books, or the shop changes the booking", "client", { kinds: ["booking-reply"] }],
  ["booking-reminder", "Booking reminder", "bookings", "Before the appointment", "client", { kinds: ["booking-reminder"] }],
  ["booking-held", "A place is held for you", "bookings", "A client on the waiting list gets a place", "client", { kinds: ["booking-held"] }],
  ["booking-earlier", "An earlier time is free", "bookings", "An earlier time opens up for a waiting client", "client", { kinds: ["booking-earlier"] }],
  ["booking-held-gone", "Your held place has gone", "bookings", "A held place runs out", "client", { kinds: ["booking-held-gone"] }],
  ["booking-pack", "Your pack of visits", "bookings", "A client buys a pack of visits", "client", { kinds: ["booking-pack"] }],
  ["booking-nudge", "Time for your next visit", "bookings", "Some weeks after a visit, or near a birthday, once the shop turns it on", "client", { kinds: ["booking-nudge"] }],
  ["loyalty-reward", "A reward is ready", "bookings", "A client earns a reward from their points", "client", { kinds: ["loyalty-reward"] }],

  ["event-tickets", "Event tickets", "ways", "Someone buys tickets", "member", { kinds: ["event-tickets"] }],
  ["event-moved", "Event moved", "ways", "The shop moves an event", "member", { kinds: ["event-moved"] }],
  ["event-refund", "Event called off, refund", "ways", "The shop calls off an event or refunds tickets", "member", { kinds: ["event-refund"] }],
  ["owner-message", "A message from the shop", "ways", "The shop writes to people with a ticket, a booking, a rental or a membership", "member", { kinds: ["owner-message"] }],
  ["membership", "Membership welcome and renewals", "ways", "Someone joins, renews or leaves", "member", { kinds: ["membership"] }],
  ["membership-post", "Members' post", "ways", "The shop posts to its members", "member", { kinds: ["membership-post"] }],
  ["repeat-started", "Repeat delivery set up", "ways", "A shopper starts a repeat delivery", "shopper", { kinds: ["repeat-started"] }],
  ["repeat-notice", "Next delivery coming up", "ways", "Three days before a repeat delivery goes out", "shopper", { kinds: ["repeat-notice"] }],
  ["repeat-card", "Card didn't go through", "ways", "The card for a repeat delivery is refused", "shopper", { kinds: ["repeat-card"] }],
  ["repeat-stopped", "Repeat delivery stopped", "ways", "A shopper or the shop stops a repeat delivery", "shopper", { kinds: ["repeat-stopped"] }],
  ["rental", "Rental confirmed or cancelled", "ways", "Someone books or cancels a rental", "member", { kinds: ["rental"] }],
  ["rental-fee", "Rental fee or payment link", "ways", "The shop charges a fee or sends a link for a rental", "member", { kinds: ["rental-fee"] }],
  ["gift-thanks", "Thank you for your gift", "ways", "Someone gives to the shop", "member", { kinds: ["gift-thanks"] }],
  ["gift-refund", "Gift refunded", "ways", "The shop refunds a gift", "member", { kinds: ["gift-refund"] }],
  ["giving-yearly", "Yearly giving summary", "ways", "Each January, for last year's gifts", "member", { kinds: ["giving-yearly-summary"] }],
  ["fundraiser-update", "Fundraiser updates", "ways", "The shop posts an update to a fundraiser's backers", "member", { kinds: ["campaign-fundraiser-update"] }],

  ["sign-in-code", "Code to sign in", "customers", "A shopper signs in to their account with their email", "shopper", { kinds: ["sign-in-code"] }],
  ["welcome", "Welcome to your account", "customers", "A shopper makes an account", "shopper", { template: "customer_welcome", kinds: ["welcome"] }],
  ["contact-reply", "Reply to a contact message", "customers", "A shopper writes through the contact form", "shopper", { template: "contact_reply", kinds: ["contact-reply"] }],
  ["away-reply", "Away reply", "customers", "A shopper writes while the shop is away", "shopper", { kinds: ["away-reply"] }],
  ["newsletter-confirm", "Confirm your newsletter sign-up", "customers", "A shopper signs up for the newsletter", "shopper", { kinds: ["newsletter-confirm"] }],
  ["welcome-offer", "Welcome offer", "customers", "A shopper joins the newsletter and confirms their email, once the shop turns it on", "shopper", { template: "welcome_offer", kinds: ["welcome-offer"] }],
  ["newsletter", "Newsletter", "customers", "The shop sends its newsletter", "shopper", { kinds: ["newsletter"] }],
  ["abandoned-cart", "Left something in your bag", "customers", "A shopper leaves without paying", "shopper", { template: "abandoned_cart", kinds: ["abandoned-cart"] }],
  ["abandoned-cart-second", "Second cart reminder", "customers", "A day after a shopper leaves without paying, once the shop turns it on", "shopper", { template: "abandoned_cart_step2", kinds: ["abandoned-cart-second"] }],
  ["abandoned-cart-last", "Last cart reminder", "customers", "Three days after a shopper leaves without paying, often with a code that works once, once the shop turns it on", "shopper", { template: "abandoned_cart_step3", kinds: ["abandoned-cart-last"] }],
  ["still-thinking", "Still on your mind?", "customers", "A subscriber looks at a product and doesn't buy, once the shop turns it on", "shopper", { template: "still_thinking", kinds: ["still-thinking"] }],
  ["price-drop", "It's cheaper now", "customers", "The shop lowers a price and presses Save and tell, once it turns this on", "shopper", { template: "price_drop", kinds: ["price-drop"] }],
  ["first-hello", "Thank you for your first order", "customers", "A few days after a subscriber's first order, once the shop turns it on", "shopper", { template: "first_hello", kinds: ["first-hello"] }],
  ["missed-you", "We've missed you", "customers", "Once, after a subscriber hasn't ordered for a while, once the shop turns it on", "shopper", { template: "missed_you", kinds: ["missed-you"] }],
  ["birthday-treat", "A birthday treat", "customers", "Once a year, for a customer who added their birthday to their account, once the shop turns it on", "shopper", { template: "birthday_treat", kinds: ["birthday-treat"] }],
  ["launch-joined", "You're on the list", "customers", "A shopper joins the list for something not on sale yet", "shopper", { template: "launch_joined", kinds: ["launch-joined"] }],
  ["launch-early", "You're in early", "customers", "Early access opens for someone the shop chose", "shopper", { template: "launch_early", kinds: ["launch-early"] }],
  ["launch-out", "It's on sale now", "customers", "Something a shopper joined the list for goes on sale", "shopper", { template: "launch_out", kinds: ["launch-out"] }],
  ["back-in-stock", "Back in stock", "customers", "A product a shopper waited for comes back", "shopper", { kinds: ["back-in-stock"] }],

  ["new-order", "New order", "team", "A shopper pays, or orders to pay later", "team", { alert: "newOrder", kinds: ["shop-new-order", "shop-pending-order"] }],
  ["order-shipped-copy", "Order shipped (copy)", "team", "An order is marked sent", "team", { alert: "shipped", kinds: ["shop-shipped"] }],
  ["daily-orders", "Daily orders", "team", "Each morning, yesterday's orders", "team", { alert: "dailyOrderDigest", kinds: ["daily-orders"] }],
  ["weekly-summary", "Weekly summary", "team", "Each week", "team", { alert: "weeklySummary", kinds: ["weekly-summary"] }],
  ["monthly-search", "Last month on Google", "team", "Early each month, once people found the shop on Google", "team", { alert: "monthlySearch", kinds: ["monthly-search"] }],
  ["fair-day", "Fair day summary", "team", "After a day of selling in person", "team", { alert: "fairDaySummary", kinds: ["fair-day"] }],
  ["shop-helper", "Shop helper", "team", "The helper made a change by itself, or something is waiting and the owner asked for email", "team", { kinds: ["helper-routine"] }],
  ["low-stock", "Low stock", "team", "A product drops under its alert", "team", { alert: "lowStock", kinds: ["inventory-alert"] }],
  ["tax-dates", "Tax date coming up", "team", "A week before a sales tax or income tax date, and the day before, unless it is ticked off", "team", { alert: "taxDates", kinds: ["tax-dates"] }],
  ["tax-permit", "Sales tax permit", "team", "Sales in a place pass the point where a tax number is needed", "team", { alert: "salesTaxPermit", kinds: ["tax-permit"] }],
  ["social-post-failed", "A social post didn't go out", "team", "A scheduled post fails", "team", { alert: "socialPostFailed", kinds: ["social-post-failed"] }],
  ["return-request", "Return or cancel request", "team", "A shopper asks to return or cancel an order", "team", { kinds: ["order-request"] }],
  ["paid-twice", "A shopper paid twice", "team", "One order is paid twice", "team", { kinds: ["paid-twice-alert"] }],
  ["refund-failed", "A refund didn't go through", "team", "The bank rejects a refund the shop made", "team", { kinds: ["refund-failed"] }],
  ["bank-question", "A customer's bank asks or decides", "team", "A customer's bank takes a payment back or asks about it, and again when it decides", "team", { kinds: ["bank-question"] }],
  ["paid-orders-missed", "Paid orders the shop missed", "team", "A check every 15 minutes finds payments with no order", "team", { kinds: ["paid-orders-missed"] }],
  ["big-order", "A big order came in", "team", "An order is over the amount in the owner's own rule, when that rule is on", "team", { kinds: ["big-order"] }],
  ["contact-message", "New contact message", "team", "A shopper writes through the contact form", "team", { kinds: ["contact-notify"] }],
  ["new-booking", "New booking", "team", "A client books", "team", { kinds: ["new-booking"] }],
  ["new-pack", "New pack of visits", "team", "A client buys a pack", "team", { kinds: ["new-pack"] }],
  ["bookings-today", "Today's bookings", "team", "Each morning there are bookings, to the owner and each person booked", "team", { kinds: ["bookings-today"] }],
  ["new-review", "New review of a visit", "team", "A client reviews a visit", "team", { kinds: ["new-review"] }],
  ["booking-too-few", "Too few people, class called off", "team", "A class or group visit doesn't reach its smallest number", "team", { kinds: ["booking-too-few"] }],
  ["time-off-request", "Time off to answer", "team", "Someone on the team asks for time off", "team", { kinds: ["time-off-request"] }],
  ["time-off-answer", "Answer about time off", "team", "The owner approves or declines time off", "team", { kinds: ["time-off-answer"] }],
  ["new-tickets", "New tickets", "team", "Someone buys tickets", "team", { kinds: ["new-tickets"] }],
  ["new-member", "New member", "team", "Someone joins a membership", "team", { kinds: ["new-member"] }],
  ["boxes-short", "Not enough stock for the boxes", "team", "A month's membership boxes need more stock than there is", "team", { kinds: ["boxes-short"] }],
  ["new-rental", "New rental", "team", "Someone books a rental", "team", { kinds: ["new-rental"] }],
  ["new-gift", "New gift", "team", "Someone gives to the shop", "team", { kinds: ["new-gift"] }],
  ["privacy-request", "New privacy request", "team", "A shopper asks for a copy or deletion of their data", "team", { kinds: ["privacy-request"] }],
  ["calendar-nudge", "Link your calendar", "team", "A shop takes bookings with no calendar linked", "team", { kinds: ["calendar-nudge"] }],
  ["two-step-changed", "Two-step sign-in changed", "team", "Someone turns two-step sign-in on or off", "team", { kinds: ["two-step-changed"] }],
  ["backup-code-used", "Backup code used", "team", "Someone signs in with a backup code", "team", { kinds: ["two-step-backup-used"] }],
  ["moving", "Bringing your shop over", "team", "While a shop moves in from its old one, and when it's done", "team", { kinds: ["move-reminder", "move-finished"] }],
];

export const SHOP_EMAILS = Object.freeze(ROWS.map(([id, name, section, when, to, extra]) => Object.freeze({
  id, name, section, when, to, template: extra.template ?? null, alert: extra.alert ?? null, kinds: Object.freeze(extra.kinds ?? []),
  offUntilOn: Boolean(extra.template && DEFAULT_WORDS[extra.template]?.off),
})));

/**
 * A logged name as the catalog writes it: orderConfirmed, order_confirmed and order-confirmed are one. A catalog name
 * ending in "_" is the start of names the shop makes unique with a stamp (shippedPart_<parcel>), and is kept as written.
 */
export const kindKey = (kind) => (String(kind ?? "").endsWith("_") ? String(kind)
  : String(kind ?? "").replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, ""));

const EXACT = new Map(SHOP_EMAILS.flatMap((e) => e.kinds.filter((k) => !k.endsWith("_")).map((k) => [kindKey(k), e.id])));
const STARTS = SHOP_EMAILS.flatMap((e) => e.kinds.filter((k) => k.endsWith("_")).map((k) => [k, e.id]));
/** Which catalog email a logged name belongs to, or null. */
export function shopEmailFor(kind) {
  const raw = String(kind ?? "");
  return STARTS.find(([start]) => raw.startsWith(start))?.[1] ?? EXACT.get(kindKey(raw)) ?? null;
}

const SAMPLE = {
  customer_name: "Ada", order_id: "#1042", shop_name: "Moth Press", total_price: "$32.00", tracking_carrier: "Canada Post",
  tracking_number: "7023 4410 1192", status: "out for delivery", items_list: "1 × The Night Garden", payment_method: "bank transfer",
  expires_on: "15 December", note: "", amount: "$25", recipient_name: "Sam", sender_name: "Ada", message: "Happy birthday!",
  item_title: "The Night Garden", item_price: "$32.00", code: "GIFT-7KQ2", offer: "10% off", expires: "", request: "return",
};

/** One shop email in the shop's default words, filled with sample words: { subject, body, buttonText } or null. */
export function previewShopEmail(id) {
  const entry = SHOP_EMAILS.find((e) => e.id === id);
  const words = entry?.template ? DEFAULT_WORDS[entry.template] : null;
  if (!words) return null;
  const fill = (text) => String(text ?? "").replace(/\{\{\s*([a-z_]+)\s*\}\}/g, (_, key) => SAMPLE[key] ?? "");
  return { subject: fill(words.subject), body: fill(words.body).replace(/\n{3,}/g, "\n\n").trim(), buttonText: fill(words.buttonText) };
}

/**
 * One shop's Settings › Notifications, read for the control room: which emails it turned off and which it wrote in its
 * own words. Only ids; never the words themselves.
 */
export function shopEmailChoices(notifications) {
  const saved = notifications && typeof notifications === "object" ? notifications : {};
  const off = [];
  const own = [];
  for (const e of SHOP_EMAILS) {
    if (e.template) {
      const t = saved[e.template];
      const on = e.offUntilOn ? t?.enabled === true : t?.enabled !== false;
      if (!on) off.push(e.id);
      const d = DEFAULT_WORDS[e.template];
      if (t && typeof t === "object" && ((typeof t.subject === "string" && t.subject.trim() && t.subject.trim() !== d.subject.trim())
        || (typeof t.body === "string" && t.body.trim() && t.body.trim() !== d.body.trim()))) own.push(e.id);
    } else if (e.alert) {
      const alerts = saved.shopAlerts && typeof saved.shopAlerts === "object" ? saved.shopAlerts : {};
      const legacy = e.alert === "newOrder" && alerts.newOrder === undefined && saved.new_order_admin?.enabled === false;
      if (alerts[e.alert] === false || legacy) off.push(e.id);
    }
  }
  return { off, own };
}
