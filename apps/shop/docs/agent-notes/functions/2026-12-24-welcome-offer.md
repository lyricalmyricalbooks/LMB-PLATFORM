# Welcome offer (24 December 2026)

Newsletter › Welcome offer (`#newsletter/welcome`): whoever joins the list and confirms their email gets a code for a first order.

- **Choices** sit beside the words in `settings/notifications.welcome_offer` (`enabled`, `offer`, `days`; `days: null` is any
  time). All reading goes through `shared/welcomeOffer.ts` on both sides. Off until `enabled: true`.
- **What shoppers may read** is `settings/website.welcomeOffer`, a copy of the offer only (null when off), written by
  `adminApi.setWelcomeOffer` and by saving Settings › Emails, and only when it changed. Every other settings form leaves it alone.
  The website also stays silent until the shop has a postal address, because the email doesn't go without one.
- **Sending** is `functions/welcomeOfferJobs.js` `sendWelcome`, called when the confirm link is opened. One code per mailbox,
  ever (`welcomeOffers/{hash of the mailbox}`, server only; "+anything" is the same mailbox). Nothing for someone who has bought
  before, left the list, or opens a link confirmed over a day ago. If the email fails, the code and the record are taken back.
- **The code** is a `discounts` row for one address marked `madeFor: "welcome"` (prefix HELLO), like the cart reminder's.
  Checkout refuses it once that person has a paid order.
- **At checkout** a code from a link waits for the email: the shopper sees "we'll check it once your email is in" instead of a refusal.
- **Figures** (`action: "welcomeOffer"`) count codes sent and first paid orders in 30 days. Test orders never count.
- The box's own heading is never replaced: the offer is a line under it (`WelcomeLine.tsx`, words in Text & labels › Newsletter).
