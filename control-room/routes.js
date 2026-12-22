// The control room's calls on the platform's one web door (signup/api.js `routes`). Platform admins only.
//
//   GET  /api/control/today    the numbers, monthly income and what needs a person (plan 9.2)
//   POST /api/control/today-snooze { shopId, kind, days }   leave one shop's line off Today for a while (0 wakes it)
//   POST /api/control/shop     { shopId }: one shop's record (9.3)
//   POST /api/control/shop-bills { shopId, after? }: the shop's platform bills, newest first, each with its PDF
//   POST /api/control/fee      { shopId, basisPoints, refunded, reason }: the shop's per-order fee, 30 days' notice (9.6)
//   GET /api/control/tax-watch               plan sales by province against the registration lines (15.20)
//   GET /api/control/google-ready            what is still to do before Connect Google can be switched on (15.4)
//   GET  /api/control/shops    every shop: plan, version, health
//   POST /api/control/act-as   { shopId, reason } -> { url, expiresAt }: logged before the sign-in is made
//   POST /api/control/time-zone { shopId, timeZone, reason }: the shop's own time zone, written into its record
//   POST /api/control/repairs  { status: "open" | "fixed" }: the repair queue
//   POST /api/control/repairs/fixed  { id, note }: a person marks a repair fixed
//   POST /api/control/check    { shopId }: run the self-checks now
//   POST /api/control/close    { shopId, reason }: close a shop's checkout and pages for abuse (plan 8.4)
//   POST /api/control/reopen   { shopId, reason }: open them again
//   POST /api/control/two-step-reset { shopId, email, reason }: two-step sign-in off for one person (plan 22.11)
//   POST /api/control/payments/finish-switch { shopId }: finishes a press's switch between Stripe and Square
//   POST /api/control/payments/finish-switches {}: tries every waiting switch once
//   POST /api/control/payments { shopId | all: true, to: "own" | "square" | "platform", reason }: the emergency
//                              payments switch (plan 8.5)
//   POST /api/control/breaches         the breach register and the privacy contact (plan 8.6)
//   POST /api/control/breaches/record  { foundOn, what, shops, people, reportedToCommissioner, peopleTold }
//   POST /api/control/breaches/update  { id, reportedToCommissioner?, peopleTold?, note? }
//   POST /api/control/newsletter/resume  { shopId, reason }: turn a paused newsletter back on
//   POST /api/control/address-check { shopId, domain }: look at a shop's web address now
//   POST /api/control/address-free  { shopId, domain }: use the shop's free address until its own works again
//   POST /api/control/access-requests    { shopId }: the shop's support-access requests (19.6). "Make changes" is
//                              act-as with mode "edit": without a requestId it asks the press; with an approved one
//                              it makes the 30-minute staff sign-in, once

export function controlRoutes(room) {
  const body = (request) => (request.body && typeof request.body === "object" ? request.body : {});
  return {
    "GET /api/control/today": (claims) => room.today(claims),
    "POST /api/control/today-snooze": (claims, request) => room.snoozeNeed(claims, body(request)),
    "POST /api/control/banned-clear": (claims, request) => room.clearBannedFlag(claims, body(request)),
    "POST /api/control/shop": (claims, request) => room.shop(claims, body(request)),
    "POST /api/control/shop-bills": (claims, request) => room.shopBills(claims, body(request)),
    "POST /api/control/fee": (claims, request) => room.setFee(claims, body(request)),
    "GET /api/control/tax-watch": (claims) => room.taxWatch(claims),
    "GET /api/control/google-ready": (claims) => room.googleReadiness(claims),
    "GET /api/control/shops": (claims) => room.shops(claims),
    "GET /api/control/test-shop": (claims) => room.testShop(claims),
    "POST /api/control/test-shop/reset": (claims, request) => room.resetTestShop(claims, body(request)),
    "POST /api/control/test-shop/open": (claims, request) => room.openTestShop(claims, body(request)),
    "POST /api/control/test-shop/scenario": (claims, request) => room.setTestShopScenario(claims, body(request)),
    "POST /api/control/test-shop/emails": (claims, request) => room.testShopEmails(claims, body(request)),
    "POST /api/control/test-shop/signup-preview": (claims, request) => room.testShopSignupPreview(claims, body(request)),
    "POST /api/control/google-run-again": (claims, request) => room.googleRunAgain(claims, body(request)),
    "POST /api/control/act-as": (claims, request) => room.actAs(claims, body(request)),
    "POST /api/control/time-zone": (claims, request) => room.timeZone(claims, body(request)),
    "POST /api/control/repairs": (claims, request) => room.repairs(claims, body(request)),
    "POST /api/control/repairs/fixed": (claims, request) => room.markFixed(claims, body(request)),
    "POST /api/control/payment-review": (claims, request) => room.paymentReview(claims, body(request)),
    "POST /api/control/check": (claims, request) => room.checkNow(claims, body(request)),
    "POST /api/control/close": (claims, request) => room.closeShop(claims, body(request)),
    "POST /api/control/reopen": (claims, request) => room.reopenShop(claims, body(request)),
    "POST /api/control/two-step-reset": (claims, request) => room.resetTwoStep(claims, body(request)),
    "POST /api/control/payments": (claims, request) => room.movePayments(claims, body(request)),
    "POST /api/control/payments/finish-switch": (claims, request) => room.finishPaymentSwitch(claims, body(request)),
    "POST /api/control/payments/finish-switches": (claims) => room.finishPaymentSwitches(claims),
    "POST /api/control/breaches": (claims) => room.breaches(claims),
    "POST /api/control/breaches/record": (claims, request) => room.recordBreach(claims, body(request)),
    "POST /api/control/breaches/update": (claims, request) => room.updateBreach(claims, body(request)),
    "POST /api/control/newsletter/resume": (claims, request) => room.resumeNewsletter(claims, body(request)),
    "POST /api/control/access-requests": (claims, request) => room.accessRequests(claims, body(request)),
    "GET /api/control/opening-doctor": (claims) => room.openingDoctor(claims),
    "POST /api/control/opening-rescue/force-resume": (claims, request) => room.forceResumeOpening(claims, body(request)),
    "POST /api/control/opening-rescue/resend-welcome": (claims, request) => room.resendOpeningWelcome(claims, body(request)),
    "POST /api/control/domain-diagnostics": (claims, request) => room.domainDiagnostics(claims, body(request)),
    "GET /api/control/fleet": (claims) => room.fleet(claims),
    "POST /api/control/fleet/ring": (claims, request) => room.setReleaseRing(claims, body(request)),
    "GET /api/control/revenue-intel": (claims) => room.revenueIntel(claims),
    "POST /api/control/bulk": (claims, request) => room.bulk(claims, body(request)),
    "GET /api/control/team": (claims) => room.team(claims),
    "GET /api/control/incidents": (claims) => room.incidents(claims),
    "GET /api/control/protection": (claims) => room.protection(claims),
    "POST /api/control/incidents/open": (claims, request) => room.openIncident(claims, body(request)),
    "POST /api/control/incidents/update": (claims, request) => room.updateIncident(claims, body(request)),
    "POST /api/control/address-check": (claims, request) => room.checkAddress(claims, body(request)),
    "POST /api/control/address-free": (claims, request) => room.useFreeAddress(claims, body(request)),
    "GET /api/control/domains-fleet": (claims) => room.domainsFleet(claims),
    "GET /api/control/backups": (claims) => room.backups(claims),
    "GET /api/control/deliverability": (claims) => room.deliverability(claims),
    "GET /api/control/pricing-audit": (claims) => room.pricingAudit(claims),
  };
}
