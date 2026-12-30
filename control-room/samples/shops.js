// Made by make.mjs from the walkthrough: change that, not this.
export default {
"madeAt": "2026-12-28T15:00:00.000Z",
"answers": {
"GET /control/ahead": {
"ok": true,
"items": [
{
"id": "reach/walkreach2",
"kind": "reach",
"on": "2026-12-28",
"title": "Write to Winter Makers’ Market",
"words": "Asked for a table and cards in the bags.",
"go": "reach"
},
{
"id": "privacy/walkprivacy1",
"kind": "privacy",
"on": "2027-01-01",
"title": "Answer a privacy request from Wes Vesper",
"words": "The last of its 30 days.",
"go": "privacy/walkprivacy1"
},
{
"id": "reach/walkreach3",
"kind": "reach",
"on": "2027-01-01",
"title": "Write to Night school pottery class",
"words": "Sent the page, no answer yet.",
"go": "reach"
},
{
"id": "letter/walkgiftcard",
"kind": "letter",
"on": "2027-01-02",
"title": "“Send a gift card by email, on the day” goes out",
"words": "At 9:00 AM, each shop’s own time.",
"go": "messages/walkgiftcard"
},
{
"id": "own/walk-salestax",
"kind": "own",
"on": "2027-01-02",
"title": "File the sales tax return",
"words": "Everything it needs is in Money, Sales tax.",
"own": "walk-salestax"
},
{
"id": "work/2027-01-02T11:00:00.000Z",
"kind": "work",
"at": "2027-01-02T11:00:00.000Z",
"title": "Planned work",
"words": "The shop admin may be slow or closed. Shops’ websites and checkout keep working.",
"go": "runbook"
},
{
"id": "reach/walkreach1",
"kind": "reach",
"on": "2027-01-03",
"title": "Write to Kiln Talk",
"words": "They read out one small shop each week.",
"go": "reach"
},
{
"id": "bank/marchmount_dp_walk1",
"kind": "bank",
"at": "2027-01-08T15:00:00.000Z",
"title": "Marchmount Bread has to answer a bank",
"words": "A shopper asked their bank for the money back.",
"go": "disputes"
},
{
"id": "trial/driftwood",
"kind": "trial",
"at": "2027-01-11T15:00:00.000Z",
"shopId": "driftwood",
"name": "Driftwood Prints",
"website": null,
"title": "Driftwood Prints’ free trial ends",
"words": "It has a card, so its first bill goes out that day.",
"card": true
},
{
"id": "trial/goldhawk",
"kind": "trial",
"at": "2027-01-11T15:00:00.000Z",
"shopId": "goldhawk",
"name": "Goldhawk Upholstery",
"website": {
"starter": "starter-commission",
"style": "cedar"
},
"title": "Goldhawk Upholstery’s free trial ends",
"words": "It has a card, so its first bill goes out that day.",
"card": true
},
{
"id": "trial/lisgar",
"kind": "trial",
"at": "2027-01-11T15:00:00.000Z",
"shopId": "lisgar",
"name": "Lisgar Beauty",
"website": {
"starter": "starter-ritual",
"style": "apricot"
},
"title": "Lisgar Beauty’ free trial ends",
"words": "No card yet. Without one it pauses that day.",
"card": false
},
{
"id": "own/walk-fair",
"kind": "own",
"on": "2027-01-16",
"title": "Makers’ fair, a table for Colophon",
"words": "Bring the QR cards.",
"own": "walk-fair"
},
{
"id": "privacy/walkprivacy2",
"kind": "privacy",
"on": "2027-01-18",
"title": "Answer a privacy request from Marco",
"words": "The last of its 30 days.",
"go": "privacy/walkprivacy2"
},
{
"id": "privacy/walkprivacy4",
"kind": "privacy",
"on": "2027-01-24",
"title": "Answer a privacy request from ana@example.com",
"words": "The last of its 30 days.",
"go": "privacy/walkprivacy4"
},
{
"id": "bill/alder-hair",
"kind": "bill",
"at": "2027-01-27T15:00:00.000Z",
"shopId": "alder-hair",
"name": "Alder Hair Room",
"website": {
"starter": "starter-salon",
"style": "sage"
},
"title": "Alder Hair Room’s bill",
"words": "Goes out by itself."
},
{
"id": "bill/fieldnote",
"kind": "bill",
"at": "2027-01-27T15:00:00.000Z",
"shopId": "fieldnote",
"name": "Fieldnote Goods",
"website": {
"starter": "starter-warehouse",
"style": "signal"
},
"title": "Fieldnote Goods’ bill",
"words": "Goes out by itself."
},
{
"id": "bill/marchmount",
"kind": "bill",
"at": "2027-01-27T15:00:00.000Z",
"shopId": "marchmount",
"name": "Marchmount Bread",
"website": {
"starter": "starter-larder",
"style": "harvest"
},
"title": "Marchmount Bread’ bill",
"words": "Goes out by itself."
},
{
"id": "bill/carlaw",
"kind": "bill",
"at": "2027-01-27T15:00:00.000Z",
"shopId": "carlaw",
"name": "Carlaw Ceramics",
"website": {
"starter": "starter-homeware",
"style": "wine"
},
"title": "Carlaw Ceramics’ bill",
"words": "Goes out by itself."
},
{
"id": "bill/northline",
"kind": "bill",
"at": "2027-01-27T15:00:00.000Z",
"shopId": "northline",
"name": "Northline Outfitters",
"website": {
"starter": "starter-expedition",
"style": "harbour"
},
"title": "Northline Outfitters’ bill",
"words": "Goes out by itself."
},
{
"id": "bill/ridgeway-denim",
"kind": "bill",
"at": "2027-01-27T15:00:00.000Z",
"shopId": "ridgeway-denim",
"name": "Ridgeway Denim",
"website": {
"starter": "starter-wardrobe",
"style": "bone"
},
"title": "Ridgeway Denim’s bill",
"words": "Goes out by itself."
},
{
"id": "bill/small-hours",
"kind": "bill",
"at": "2027-01-27T15:00:00.000Z",
"shopId": "small-hours",
"name": "Small Hours Prints",
"website": {
"starter": "starter-gallery",
"style": "linen"
},
"title": "Small Hours Prints’ bill",
"words": "Goes out by itself."
},
{
"id": "renewal/walk-cost-3",
"kind": "renewal",
"on": "2027-02-01",
"title": "colophon.example, the domain renews",
"words": "CA$24.00, once a year.",
"go": "books"
},
{
"id": "own/walk-insurance",
"kind": "own",
"on": "2027-02-12",
"title": "Renew the business insurance",
"words": "Every year",
"own": "walk-insurance"
},
{
"id": "renewal/walk-cost-4",
"kind": "renewal",
"on": "2027-02-13",
"title": "Business insurance renews",
"words": "CA$185.00, once a year.",
"go": "books"
}
],
"dates": [
{
"id": "walk-any",
"title": "Call the printer about the new boxes",
"note": "",
"on": "",
"every": "",
"savedAt": "2026-12-20T15:00:00.000Z",
"by": "admin@example.com"
},
{
"id": "walk-salestax",
"title": "File the sales tax return",
"note": "Everything it needs is in Money, Sales tax.",
"on": "2027-01-02",
"every": "quarter",
"savedAt": "2026-12-20T15:00:00.000Z",
"by": "admin@example.com"
},
{
"id": "walk-fair",
"title": "Makers’ fair, a table for Colophon",
"note": "Bring the QR cards.",
"on": "2027-01-16",
"every": "",
"savedAt": "2026-12-20T15:00:00.000Z",
"by": "admin@example.com"
},
{
"id": "walk-insurance",
"title": "Renew the business insurance",
"note": "",
"on": "2027-02-12",
"every": "year",
"savedAt": "2026-12-20T15:00:00.000Z",
"by": "admin@example.com"
}
],
"missing": []
},
"GET /control/approvals/waiting": {
"ok": true,
"asks": []
},
"GET /control/apps-closing": {
"ok": true,
"moving": [],
"shops": [],
"closed": [],
"retained": [
{
"shopId": "paper-lantern",
"pressName": "Paper Lantern Toys",
"ownerEmail": "lantern@example.com",
"bounced": null,
"shared": true,
"downloadUntil": "2026-12-18T15:00:00.000Z",
"deleteAfter": "2026-12-18T15:00:00.000Z",
"notices": [
{
"days": 30,
"sent": "2026-11-18T15:00:00.000Z",
"missing": false
},
{
"days": 7,
"sent": "2026-12-11T15:00:00.000Z",
"missing": false
}
],
"action": "Ready to delete for good. Only this shop’s records go",
"attention": true
}
],
"drops": {
"dropped": 0,
"kept": 0,
"closed": 0,
"waiting": 0,
"reasons": {}
},
"reasonWords": {
"not-using": "We weren't using it",
"price": "To pay less",
"other-tool": "We use something else for it",
"too-hard": "It was hard to use",
"other": "Something else"
}
},
"GET /control/at-risk": {
"ok": true,
"presses": [
{
"shopId": "carlaw",
"pressName": "Carlaw Ceramics",
"ownerEmail": "lou@example.com",
"level": "drifting",
"score": 4,
"reasons": [
"no orders in the last 4 weeks (5 the 4 before)",
"no one signed in for 40 days"
],
"checkedInAt": "2026-12-28T15:00:00.000Z",
"monthlyCents": 808,
"currency": "CAD",
"snoozedUntil": null
}
],
"drifting": {
"count": 1,
"monthlyCents": 808
},
"watch": {
"count": 0,
"monthlyCents": 0
},
"currency": "CAD"
},
"GET /control/autopilot": {
"ok": true,
"paused": null,
"jobs": [
{
"id": "repairs-again",
"group": "platform",
"title": "Fix shops that need a repair",
"words": "Checks a shop with an open repair again, the way the nightly checks do, and closes the repair once it passes.",
"touches": null,
"button": "Fix it",
"ask": null,
"icon": "tool",
"on": true,
"startsOn": true,
"changedBy": null,
"changedAt": null,
"number": null,
"every": 60,
"lastLook": "2026-12-28T15:00:00.000Z",
"lookError": null,
"stopped": null,
"waiting": [
{
"key": "carlaw|checks|32753a3c3b9eae3dc03ac7d8ebe863040",
"shopId": "carlaw",
"name": "Carlaw Ceramics",
"title": "Carlaw Ceramics",
"words": "carlawceramics.example stopped pointing at the shop"
},
{
"key": "driftwood|checks|53caa2082add7b6b6f6f4339f4ff38370",
"shopId": "driftwood",
"name": "Driftwood Prints",
"title": "Driftwood Prints",
"words": "The stockroom hasn't synced for two days"
}
],
"more": 0,
"week": 1,
"lastDid": "2026-12-27T12:36:00.000Z"
},
{
"id": "new-shop-parts",
"group": "people",
"title": "Finish what a new shop is missing",
"words": "When a new shop opened without its plan or a feature you rolled out, that part is put there.",
"touches": "It writes a shop’s plan to it, or turns on a feature you rolled out to every shop.",
"button": "Finish it",
"ask": null,
"icon": "gift",
"on": false,
"startsOn": false,
"changedBy": null,
"changedAt": null,
"number": null,
"every": 60,
"lastLook": "2026-12-28T15:00:00.000Z",
"lookError": null,
"stopped": null,
"waiting": [],
"more": 0,
"week": 0,
"lastDid": null
},
{
"id": "jobs-again",
"group": "platform",
"title": "Do a job that stopped again",
"words": "The nightly backups, the self-checks and the other jobs that only look are done again when one stops, instead of waiting for the next night.",
"touches": null,
"button": "Do it again",
"ask": null,
"icon": "run",
"on": true,
"startsOn": true,
"changedBy": null,
"changedAt": null,
"number": null,
"every": 15,
"lastLook": "2026-12-28T15:00:00.000Z",
"lookError": null,
"stopped": null,
"waiting": [],
"more": 0,
"week": 2,
"lastDid": "2026-12-28T10:12:00.000Z"
},
{
"id": "runs-again",
"group": "platform",
"title": "Start a stopped update again, once",
"words": "When putting Colophon itself or your test shops up to date stops part-way, it is started once more. Never an update to real shops.",
"touches": null,
"button": "Start again",
"ask": null,
"icon": "globe",
"on": true,
"startsOn": true,
"changedBy": null,
"changedAt": null,
"number": null,
"every": 15,
"lastLook": "2026-12-28T15:00:00.000Z",
"lookError": null,
"stopped": null,
"waiting": [],
"more": 0,
"week": 1,
"lastDid": "2026-12-26T10:12:00.000Z"
},
{
"id": "errors-tidy",
"group": "platform",
"title": "Clear errors that stopped happening",
"words": "An error nobody has met for a while is marked fixed. It opens again by itself, and comes to Today, if it returns.",
"touches": null,
"button": "Clear",
"ask": null,
"icon": "alert",
"on": true,
"startsOn": true,
"changedBy": null,
"changedAt": null,
"number": {
"start": 14,
"min": 7,
"max": 25,
"words": "days with nothing new",
"now": 14
},
"every": 720,
"lastLook": "2026-12-28T15:00:00.000Z",
"lookError": null,
"stopped": null,
"waiting": [],
"more": 0,
"week": 2,
"lastDid": "2026-12-28T05:24:00.000Z"
},
{
"id": "money-jobs-again",
"group": "money",
"title": "Do a billing or email job that stopped again",
"words": "The nightly jobs that bill shops, close them on their dates or email their owners are done again when one stops. Each is made so nobody is billed or written to twice.",
"touches": "It can bill shops and write to owners, just as the job itself does every night.",
"button": "Do it again",
"ask": null,
"icon": "run",
"on": false,
"startsOn": false,
"changedBy": null,
"changedAt": null,
"number": null,
"every": 30,
"lastLook": "2026-12-28T15:00:00.000Z",
"lookError": null,
"stopped": null,
"waiting": [],
"more": 0,
"week": 0,
"lastDid": null
},
{
"id": "signup-again",
"group": "people",
"title": "Carry on making a new shop that got stuck",
"words": "A new shop that stopped part-way, after its three tries, gets three more. Without this it waits for you, and so does its owner.",
"touches": "The owner gets their welcome email once the shop is ready.",
"button": "Try again",
"ask": null,
"icon": "shops",
"on": false,
"startsOn": false,
"changedBy": null,
"changedAt": null,
"number": null,
"every": 15,
"lastLook": "2026-12-28T15:00:00.000Z",
"lookError": null,
"stopped": null,
"waiting": [],
"more": 0,
"week": 0,
"lastDid": null
},
{
"id": "stuck-emails",
"group": "people",
"title": "Send stuck emails again",
"words": "When a shop’s own emails couldn’t go out, they are sent again after the morning look. One an order has moved past is never sent.",
"touches": "Shoppers get the emails that were due to them.",
"button": "Send again",
"ask": null,
"icon": "mail",
"on": false,
"startsOn": false,
"changedBy": null,
"changedAt": null,
"number": null,
"every": 60,
"lastLook": "2026-12-28T15:00:00.000Z",
"lookError": null,
"stopped": null,
"waiting": [
{
"key": "driftwood|2026-12-28T15:00:00.000Z",
"shopId": "driftwood",
"name": "Driftwood Prints",
"title": "Driftwood Prints",
"words": "3 emails waiting since December 27"
}
],
"more": 0,
"week": 1,
"lastDid": "2026-12-25T12:36:00.000Z"
},
{
"id": "free-address",
"group": "people",
"title": "Lend a shop its free address",
"words": "When a shop’s own web address stops working for two hours, its links move to the free one, and move back by themselves once it works.",
"touches": "It changes the address on the shop’s links and emails until its own works again.",
"button": "Use the free one",
"ask": null,
"icon": "globe",
"on": false,
"startsOn": false,
"changedBy": null,
"changedAt": null,
"number": null,
"every": 30,
"lastLook": "2026-12-28T15:00:00.000Z",
"lookError": null,
"stopped": null,
"waiting": [],
"more": 0,
"week": 0,
"lastDid": null
},
{
"id": "questions-close",
"group": "people",
"title": "Close questions that are settled",
"words": "A question you answered, with nothing more from the owner, leaves the list. Nobody is told, and it opens again if they write.",
"touches": null,
"button": "Close",
"ask": null,
"icon": "chat",
"on": true,
"startsOn": true,
"changedBy": null,
"changedAt": null,
"number": {
"start": 14,
"min": 3,
"max": 60,
"words": "days with no word back",
"now": 14
},
"every": 360,
"lastLook": "2026-12-28T15:00:00.000Z",
"lookError": null,
"stopped": null,
"waiting": [],
"more": 0,
"week": 2,
"lastDid": "2026-12-27T07:48:00.000Z"
},
{
"id": "waitlist-in",
"group": "people",
"title": "Invite people off the waiting list",
"words": "The people who have waited longest are invited, a few each week, in the daytime.",
"touches": "Each person gets the invitation email.",
"button": "Invite",
"ask": null,
"icon": "people",
"on": false,
"startsOn": false,
"changedBy": null,
"changedAt": null,
"number": {
"start": 5,
"min": 1,
"max": 50,
"words": "people a week",
"now": 5
},
"every": 60,
"lastLook": "2026-12-28T15:00:00.000Z",
"lookError": null,
"stopped": null,
"waiting": [
{
"key": "e67416e9015208d2b06b437f74164f89",
"shopId": null,
"name": null,
"title": "Riso Rabbit",
"words": "Waiting since October 20"
},
{
"key": "7454cbbb7989a93dd886b79f0882530f",
"shopId": null,
"name": null,
"title": "Linocut Lane",
"words": "Waiting since October 21"
},
{
"key": "78363be772e86f0d1cab989b04554212",
"shopId": null,
"name": null,
"title": "Small Hours Poetry",
"words": "Waiting since October 23"
},
{
"key": "939f45183c6f9019a9bddc5fdfbde9a2",
"shopId": null,
"name": null,
"title": "Gutter Comics",
"words": "Waiting since October 25"
}
],
"more": 0,
"week": 0,
"lastDid": null
},
{
"id": "payment-reminder",
"group": "money",
"title": "Remind owners whose payment failed",
"words": "The owner is reminded in the daytime, and once more four days later if it still isn’t paid. Never within three days of a reminder you sent.",
"touches": "The owner gets the same reminder email as from the button on their shop.",
"button": "Remind them",
"ask": null,
"icon": "mail",
"on": false,
"startsOn": false,
"changedBy": null,
"changedAt": null,
"number": {
"start": 3,
"min": 1,
"max": 14,
"words": "days after it failed",
"now": 3
},
"every": 60,
"lastLook": "2026-12-28T15:00:00.000Z",
"lookError": null,
"stopped": null,
"waiting": [],
"more": 0,
"week": 0,
"lastDid": null
},
{
"id": "closed-billed",
"group": "money",
"title": "End the plan of a shop you closed",
"words": "A shop you closed is no longer billed: its plan ends a day later. Opening it again within that day changes nothing.",
"touches": "It ends the plan, and the shop’s 90 days to come back begin.",
"button": "End the plan",
"ask": null,
"icon": "file",
"on": false,
"startsOn": false,
"changedBy": null,
"changedAt": null,
"number": null,
"every": 60,
"lastLook": "2026-12-28T15:00:00.000Z",
"lookError": null,
"stopped": null,
"waiting": [],
"more": 0,
"week": 0,
"lastDid": null
},
{
"id": "plan-in-step",
"group": "money",
"title": "Keep each plan in step with Stripe",
"words": "Once a day each plan is compared with Stripe. When Stripe’s news never reached us, our record is put right.",
"touches": "A shop can be paused, or opened again, when Stripe says its plan changed.",
"button": "Take Stripe’s word",
"ask": null,
"icon": "card",
"on": false,
"startsOn": false,
"changedBy": null,
"changedAt": null,
"number": null,
"every": 1440,
"lastLook": "2026-12-28T15:00:00.000Z",
"lookError": null,
"stopped": null,
"waiting": [],
"more": 0,
"week": 0,
"lastDid": null
},
{
"id": "dispute-nudge",
"group": "money",
"title": "Remind a shop to answer its bank",
"words": "A shop that hasn’t answered its shopper’s bank is reminded while there is still time. With no answer, the bank gives the money back to the shopper.",
"touches": "The owner gets a note from you, and can answer it.",
"button": "Remind them",
"ask": null,
"icon": "shield",
"on": false,
"startsOn": false,
"changedBy": null,
"changedAt": null,
"number": {
"start": 5,
"min": 2,
"max": 10,
"words": "days before the last day",
"now": 5
},
"every": 120,
"lastLook": "2026-12-28T15:00:00.000Z",
"lookError": null,
"stopped": null,
"waiting": [],
"more": 0,
"week": 0,
"lastDid": null
},
{
"id": "send-updates",
"group": "updates",
"title": "Send updates to every shop",
"words": "An update that has been fine on your test shops goes to every shop, Monday to Thursday in the daytime, and never in a quiet week.",
"touches": "Every real shop gets the update. The test shops still go first, and a shop that fails its check goes back by itself.",
"button": "Send it",
"ask": null,
"icon": "up",
"on": false,
"startsOn": false,
"changedBy": null,
"changedAt": null,
"number": {
"start": 3,
"min": 1,
"max": 14,
"words": "days fine on the test shops",
"now": 3
},
"every": 60,
"lastLook": "2026-12-28T15:00:00.000Z",
"lookError": null,
"stopped": null,
"waiting": [],
"more": 0,
"week": 0,
"lastDid": null
}
],
"trouble": [
{
"id": "runs-again.000000000000000000000013",
"job": "runs-again",
"key": "walk-13",
"shopId": null,
"name": null,
"title": "Colophon itself",
"words": "",
"state": "gave-up",
"said": "It was started again earlier today and stopped again, so this one is for you.",
"by": "autopilot",
"tries": 1,
"at": "2026-12-28T00:36:00.000Z",
"firstAt": "2026-12-28T00:36:00.000Z",
"startedAt": "2026-12-28T00:36:00.000Z",
"doneAt": null,
"jobTitle": "Start a stopped update again, once"
}
],
"did": [
{
"id": "jobs-again.000000000000000000000001",
"job": "jobs-again",
"key": "walk-1",
"shopId": null,
"name": null,
"title": "Nightly backups of every shop and the stockroom",
"words": "",
"state": "done",
"said": "Done again, and it went well this time.",
"by": "autopilot",
"tries": 1,
"at": "2026-12-28T10:12:00.000Z",
"firstAt": "2026-12-28T10:12:00.000Z",
"startedAt": "2026-12-28T10:12:00.000Z",
"doneAt": "2026-12-28T10:12:00.000Z",
"jobTitle": "Do a job that stopped again"
},
{
"id": "errors-tidy.000000000000000000000002",
"job": "errors-tidy",
"key": "walk-2",
"shopId": null,
"name": null,
"title": "The card company took too long to answer",
"words": "",
"state": "done",
"said": "Marked fixed.",
"by": "autopilot",
"tries": 1,
"at": "2026-12-28T05:24:00.000Z",
"firstAt": "2026-12-28T05:24:00.000Z",
"startedAt": "2026-12-28T05:24:00.000Z",
"doneAt": "2026-12-28T05:24:00.000Z",
"jobTitle": "Clear errors that stopped happening"
},
{
"id": "repairs-again.000000000000000000000003",
"job": "repairs-again",
"key": "walk-3",
"shopId": "marchmount",
"name": null,
"title": "Marchmount Bread",
"words": "",
"state": "done",
"said": "Fixed, and it passes its checks again.",
"by": "autopilot",
"tries": 1,
"at": "2026-12-27T12:36:00.000Z",
"firstAt": "2026-12-27T12:36:00.000Z",
"startedAt": "2026-12-27T12:36:00.000Z",
"doneAt": "2026-12-27T12:36:00.000Z",
"jobTitle": "Fix shops that need a repair"
},
{
"id": "questions-close.000000000000000000000005",
"job": "questions-close",
"key": "walk-5",
"shopId": "carlaw",
"name": null,
"title": "Where do I change my hours?",
"words": "",
"state": "done",
"said": "Closed.",
"by": "autopilot",
"tries": 1,
"at": "2026-12-27T07:48:00.000Z",
"firstAt": "2026-12-27T07:48:00.000Z",
"startedAt": "2026-12-27T07:48:00.000Z",
"doneAt": "2026-12-27T07:48:00.000Z",
"jobTitle": "Close questions that are settled"
},
{
"id": "questions-close.000000000000000000000004",
"job": "questions-close",
"key": "walk-4",
"shopId": "marchmount",
"name": null,
"title": "Can I print my own labels?",
"words": "",
"state": "done",
"said": "Closed.",
"by": "autopilot",
"tries": 1,
"at": "2026-12-27T07:48:00.000Z",
"firstAt": "2026-12-27T07:48:00.000Z",
"startedAt": "2026-12-27T07:48:00.000Z",
"doneAt": "2026-12-27T07:48:00.000Z",
"jobTitle": "Close questions that are settled"
},
{
"id": "runs-again.000000000000000000000006",
"job": "runs-again",
"key": "walk-6",
"shopId": null,
"name": null,
"title": "Your test shops",
"words": "",
"state": "done",
"said": "Started again.",
"by": "autopilot",
"tries": 1,
"at": "2026-12-26T10:12:00.000Z",
"firstAt": "2026-12-26T10:12:00.000Z",
"startedAt": "2026-12-26T10:12:00.000Z",
"doneAt": "2026-12-26T10:12:00.000Z",
"jobTitle": "Start a stopped update again, once"
},
{
"id": "stuck-emails.000000000000000000000007",
"job": "stuck-emails",
"key": "walk-7",
"shopId": "marchmount",
"name": null,
"title": "Marchmount Bread",
"words": "",
"state": "done",
"said": "2 emails on their way.",
"by": "admin@example.com",
"tries": 1,
"at": "2026-12-25T12:36:00.000Z",
"firstAt": "2026-12-25T12:36:00.000Z",
"startedAt": "2026-12-25T12:36:00.000Z",
"doneAt": "2026-12-25T12:36:00.000Z",
"jobTitle": "Send stuck emails again"
},
{
"id": "jobs-again.000000000000000000000008",
"job": "jobs-again",
"key": "walk-8",
"shopId": null,
"name": null,
"title": "See what Google sees",
"words": "",
"state": "done",
"said": "Done again, and it went well this time.",
"by": "autopilot",
"tries": 1,
"at": "2026-12-24T05:24:00.000Z",
"firstAt": "2026-12-24T05:24:00.000Z",
"startedAt": "2026-12-24T05:24:00.000Z",
"doneAt": "2026-12-24T05:24:00.000Z",
"jobTitle": "Do a job that stopped again"
},
{
"id": "errors-tidy.000000000000000000000009",
"job": "errors-tidy",
"key": "walk-9",
"shopId": null,
"name": null,
"title": "A picture was too big to save",
"words": "",
"state": "done",
"said": "Marked fixed.",
"by": "autopilot",
"tries": 1,
"at": "2026-12-22T05:24:00.000Z",
"firstAt": "2026-12-22T05:24:00.000Z",
"startedAt": "2026-12-22T05:24:00.000Z",
"doneAt": "2026-12-22T05:24:00.000Z",
"jobTitle": "Clear errors that stopped happening"
},
{
"id": "questions-close.000000000000000000000010",
"job": "questions-close",
"key": "walk-10",
"shopId": null,
"name": null,
"title": "How do I add a second photo?",
"words": "",
"state": "done",
"said": "Closed.",
"by": "autopilot",
"tries": 1,
"at": "2026-12-20T07:48:00.000Z",
"firstAt": "2026-12-20T07:48:00.000Z",
"startedAt": "2026-12-20T07:48:00.000Z",
"doneAt": "2026-12-20T07:48:00.000Z",
"jobTitle": "Close questions that are settled"
},
{
"id": "repairs-again.000000000000000000000011",
"job": "repairs-again",
"key": "walk-11",
"shopId": "carlaw",
"name": null,
"title": "Carlaw Ceramics",
"words": "",
"state": "done",
"said": "Fixed, and it passes its checks again.",
"by": "autopilot",
"tries": 1,
"at": "2026-12-19T10:12:00.000Z",
"firstAt": "2026-12-19T10:12:00.000Z",
"startedAt": "2026-12-19T10:12:00.000Z",
"doneAt": "2026-12-19T10:12:00.000Z",
"jobTitle": "Fix shops that need a repair"
},
{
"id": "jobs-again.000000000000000000000012",
"job": "jobs-again",
"key": "walk-12",
"shopId": null,
"name": null,
"title": "Time shops on a phone",
"words": "",
"state": "done",
"said": "Done again, and it went well this time.",
"by": "autopilot",
"tries": 1,
"at": "2026-12-17T05:24:00.000Z",
"firstAt": "2026-12-17T05:24:00.000Z",
"startedAt": "2026-12-17T05:24:00.000Z",
"doneAt": "2026-12-17T05:24:00.000Z",
"jobTitle": "Do a job that stopped again"
}
],
"days": [
{
"day": "2026-12-15",
"n": 0
},
{
"day": "2026-12-16",
"n": 0
},
{
"day": "2026-12-17",
"n": 1
},
{
"day": "2026-12-18",
"n": 0
},
{
"day": "2026-12-19",
"n": 1
},
{
"day": "2026-12-20",
"n": 1
},
{
"day": "2026-12-21",
"n": 0
},
{
"day": "2026-12-22",
"n": 1
},
{
"day": "2026-12-23",
"n": 0
},
{
"day": "2026-12-24",
"n": 1
},
{
"day": "2026-12-25",
"n": 1
},
{
"day": "2026-12-26",
"n": 1
},
{
"day": "2026-12-27",
"n": 3
},
{
"day": "2026-12-28",
"n": 2
}
],
"week": 9
},
"GET /control/backups": {
"ok": true,
"lastDrill": {
"shopId": "marchmount",
"pressName": "Marchmount Bread",
"at": "2026-12-08T15:00:00.000Z",
"ok": true,
"folder": "walkthrough",
"detail": null
},
"asOf": "2026-12-28T15:00:00.000Z",
"maxHours": 26,
"counts": {
"needsReview": 1,
"totalLive": 14,
"healthyBackups": 13,
"failingOrStale": 1,
"drilledCount": 1,
"neverDrilled": 13
},
"shops": [
{
"shopId": "driftwood",
"pressName": "Driftwood Prints",
"testShop": false,
"backupOk": false,
"backupStale": true,
"backupAt": "2026-12-26T10:00:00.000Z",
"copies": [
{
"app": "shop",
"at": "2026-12-26T10:00:00.000Z",
"stale": true
},
{
"app": "stockroom",
"at": "2026-12-26T10:00:00.000Z",
"stale": true
}
],
"checkedAt": "2026-12-28T15:00:00.000Z",
"backupAgeHours": 53,
"backupDetail": null,
"drillAt": null,
"drillOk": null,
"drillCounts": {},
"drillDetail": null
},
{
"shopId": "alder-hair",
"pressName": "Alder Hair Room",
"testShop": false,
"backupOk": true,
"backupStale": false,
"backupAt": "2026-12-28T07:00:00.000Z",
"copies": [
{
"app": "shop",
"at": "2026-12-28T07:00:00.000Z",
"stale": false
},
{
"app": "stockroom",
"at": "2026-12-28T07:00:00.000Z",
"stale": false
}
],
"checkedAt": "2026-12-28T07:00:00.000Z",
"backupAgeHours": 8,
"backupDetail": null,
"drillAt": null,
"drillOk": null,
"drillCounts": {},
"drillDetail": null
},
{
"shopId": "fieldnote",
"pressName": "Fieldnote Goods",
"testShop": false,
"backupOk": true,
"backupStale": false,
"backupAt": "2026-12-28T06:00:00.000Z",
"copies": [
{
"app": "shop",
"at": "2026-12-28T06:00:00.000Z",
"stale": false
},
{
"app": "stockroom",
"at": "2026-12-28T06:00:00.000Z",
"stale": false
}
],
"checkedAt": "2026-12-28T15:00:00.000Z",
"backupAgeHours": 9,
"backupDetail": null,
"drillAt": null,
"drillOk": null,
"drillCounts": {},
"drillDetail": null
},
{
"shopId": "goldhawk",
"pressName": "Goldhawk Upholstery",
"testShop": false,
"backupOk": true,
"backupStale": false,
"backupAt": "2026-12-28T07:00:00.000Z",
"copies": [
{
"app": "shop",
"at": "2026-12-28T07:00:00.000Z",
"stale": false
},
{
"app": "stockroom",
"at": "2026-12-28T07:00:00.000Z",
"stale": false
}
],
"checkedAt": "2026-12-28T07:00:00.000Z",
"backupAgeHours": 8,
"backupDetail": null,
"drillAt": null,
"drillOk": null,
"drillCounts": {},
"drillDetail": null
},
{
"shopId": "carlaw",
"pressName": "Carlaw Ceramics",
"testShop": false,
"backupOk": true,
"backupStale": false,
"backupAt": "2026-12-28T06:00:00.000Z",
"copies": [
{
"app": "shop",
"at": "2026-12-28T06:00:00.000Z",
"stale": false
},
{
"app": "stockroom",
"at": "2026-12-28T06:00:00.000Z",
"stale": false
}
],
"checkedAt": "2026-12-28T15:00:00.000Z",
"backupAgeHours": 9,
"backupDetail": null,
"drillAt": null,
"drillOk": null,
"drillCounts": {},
"drillDetail": null
},
{
"shopId": "lisgar",
"pressName": "Lisgar Beauty",
"testShop": false,
"backupOk": true,
"backupStale": false,
"backupAt": "2026-12-28T06:00:00.000Z",
"copies": [
{
"app": "shop",
"at": "2026-12-28T06:00:00.000Z",
"stale": false
},
{
"app": "stockroom",
"at": "2026-12-28T06:00:00.000Z",
"stale": false
}
],
"checkedAt": "2026-12-28T15:00:00.000Z",
"backupAgeHours": 9,
"backupDetail": null,
"drillAt": null,
"drillOk": null,
"drillCounts": {},
"drillDetail": null
},
{
"shopId": "northline",
"pressName": "Northline Outfitters",
"testShop": false,
"backupOk": true,
"backupStale": false,
"backupAt": "2026-12-28T07:00:00.000Z",
"copies": [
{
"app": "shop",
"at": "2026-12-28T07:00:00.000Z",
"stale": false
},
{
"app": "stockroom",
"at": "2026-12-28T07:00:00.000Z",
"stale": false
}
],
"checkedAt": "2026-12-28T07:00:00.000Z",
"backupAgeHours": 8,
"backupDetail": null,
"drillAt": null,
"drillOk": null,
"drillCounts": {},
"drillDetail": null
},
{
"shopId": "paper-lantern",
"pressName": "Paper Lantern Toys",
"testShop": false,
"backupOk": true,
"backupStale": false,
"backupAt": "2026-12-28T06:00:00.000Z",
"copies": [
{
"app": "shop",
"at": "2026-12-28T06:00:00.000Z",
"stale": false
},
{
"app": "stockroom",
"at": "2026-12-28T06:00:00.000Z",
"stale": false
}
],
"checkedAt": "2026-12-28T15:00:00.000Z",
"backupAgeHours": 9,
"backupDetail": null,
"drillAt": null,
"drillOk": null,
"drillCounts": {},
"drillDetail": null
},
{
"shopId": "paper-wasp",
"pressName": "Paper Wasp Goods",
"testShop": false,
"backupOk": true,
"backupStale": false,
"backupAt": "2026-12-28T06:00:00.000Z",
"copies": [
{
"app": "shop",
"at": "2026-12-28T06:00:00.000Z",
"stale": false
},
{
"app": "stockroom",
"at": "2026-12-28T06:00:00.000Z",
"stale": false
}
],
"checkedAt": "2026-12-28T15:00:00.000Z",
"backupAgeHours": 9,
"backupDetail": null,
"drillAt": null,
"drillOk": null,
"drillCounts": {},
"drillDetail": null
},
{
"shopId": "ridgeway-denim",
"pressName": "Ridgeway Denim",
"testShop": false,
"backupOk": true,
"backupStale": false,
"backupAt": "2026-12-28T07:00:00.000Z",
"copies": [
{
"app": "shop",
"at": "2026-12-28T07:00:00.000Z",
"stale": false
},
{
"app": "stockroom",
"at": "2026-12-28T07:00:00.000Z",
"stale": false
}
],
"checkedAt": "2026-12-28T07:00:00.000Z",
"backupAgeHours": 8,
"backupDetail": null,
"drillAt": null,
"drillOk": null,
"drillCounts": {},
"drillDetail": null
},
{
"shopId": "small-hours",
"pressName": "Small Hours Prints",
"testShop": false,
"backupOk": true,
"backupStale": false,
"backupAt": "2026-12-28T07:00:00.000Z",
"copies": [
{
"app": "shop",
"at": "2026-12-28T07:00:00.000Z",
"stale": false
},
{
"app": "stockroom",
"at": "2026-12-28T07:00:00.000Z",
"stale": false
}
],
"checkedAt": "2026-12-28T07:00:00.000Z",
"backupAgeHours": 8,
"backupDetail": null,
"drillAt": null,
"drillOk": null,
"drillCounts": {},
"drillDetail": null
},
{
"shopId": "test-goods",
"pressName": "Test Goods",
"testShop": true,
"backupOk": true,
"backupStale": false,
"backupAt": "2026-12-28T06:00:00.000Z",
"copies": [
{
"app": "shop",
"at": "2026-12-28T06:00:00.000Z",
"stale": false
},
{
"app": "stockroom",
"at": "2026-12-28T06:00:00.000Z",
"stale": false
}
],
"checkedAt": "2026-12-28T15:00:00.000Z",
"backupAgeHours": 9,
"backupDetail": null,
"drillAt": null,
"drillOk": null,
"drillCounts": {},
"drillDetail": null
},
{
"shopId": "lmb-test-shop",
"pressName": "Test Press",
"testShop": true,
"backupOk": true,
"backupStale": false,
"backupAt": "2026-12-28T06:00:00.000Z",
"copies": [
{
"app": "shop",
"at": "2026-12-28T06:00:00.000Z",
"stale": false
},
{
"app": "stockroom",
"at": "2026-12-28T06:00:00.000Z",
"stale": false
}
],
"checkedAt": "2026-12-28T15:00:00.000Z",
"backupAgeHours": 9,
"backupDetail": null,
"drillAt": null,
"drillOk": null,
"drillCounts": {},
"drillDetail": null
},
{
"shopId": "marchmount",
"pressName": "Marchmount Bread",
"testShop": false,
"backupOk": true,
"backupStale": false,
"backupAt": "2026-12-28T06:00:00.000Z",
"copies": [
{
"app": "shop",
"at": "2026-12-28T06:00:00.000Z",
"stale": false
},
{
"app": "stockroom",
"at": "2026-12-28T06:00:00.000Z",
"stale": false
}
],
"checkedAt": "2026-12-28T15:00:00.000Z",
"backupAgeHours": 9,
"backupDetail": null,
"drillAt": "2026-12-08T15:00:00.000Z",
"drillOk": true,
"drillCounts": {
"orders": {
"restored": 212,
"live": 212
},
"books": {
"restored": 48,
"live": 48
}
},
"drillDetail": null
}
]
},
"GET /control/bills": {
"ok": true,
"more": false,
"bills": [
{
"id": "in_10",
"number": "COL-0012",
"date": "2026-12-28T15:00:00.000Z",
"covers": null,
"currency": "CAD",
"totalCents": 1120,
"taxCents": 0,
"refundedCents": 0,
"paidAt": null,
"status": "paid",
"pdfUrl": "https://pay.stripe.example/invoice/in_10/pdf",
"pageUrl": "https://invoice.stripe.example/in_10",
"shopId": "fieldnote",
"name": "Fieldnote Goods",
"website": {
"starter": "starter-warehouse",
"style": "signal"
},
"state": "paid"
},
{
"id": "in_33",
"number": "COL-0034",
"date": "2026-12-28T15:00:00.000Z",
"covers": null,
"currency": "CAD",
"totalCents": 808,
"taxCents": 0,
"refundedCents": 0,
"paidAt": null,
"status": "open",
"pdfUrl": "https://pay.stripe.example/invoice/in_33/pdf",
"pageUrl": "https://invoice.stripe.example/in_33",
"shopId": "carlaw",
"name": "Carlaw Ceramics",
"website": {
"starter": "starter-homeware",
"style": "wine"
},
"state": "unpaid"
},
{
"id": "in_34",
"number": "COL-0035",
"date": "2026-12-24T15:00:00.000Z",
"covers": null,
"currency": "CAD",
"totalCents": 912,
"taxCents": 0,
"refundedCents": 0,
"paidAt": null,
"status": "paid",
"pdfUrl": "https://pay.stripe.example/invoice/in_34/pdf",
"pageUrl": "https://invoice.stripe.example/in_34",
"shopId": "marchmount",
"name": "Marchmount Bread",
"website": {
"starter": "starter-larder",
"style": "harvest"
},
"state": "paid"
},
{
"id": "in_32",
"number": "COL-0033",
"date": "2026-11-27T15:00:00.000Z",
"covers": null,
"currency": "CAD",
"totalCents": 1120,
"taxCents": 0,
"refundedCents": 0,
"paidAt": null,
"status": "paid",
"pdfUrl": "https://pay.stripe.example/invoice/in_32/pdf",
"pageUrl": "https://invoice.stripe.example/in_32",
"shopId": "fieldnote",
"name": "Fieldnote Goods",
"website": {
"starter": "starter-warehouse",
"style": "signal"
},
"state": "paid"
},
{
"id": "in_35",
"number": "COL-0036",
"date": "2026-11-24T15:00:00.000Z",
"covers": null,
"currency": "CAD",
"totalCents": 872,
"taxCents": 0,
"refundedCents": 0,
"paidAt": null,
"status": "paid",
"pdfUrl": "https://pay.stripe.example/invoice/in_35/pdf",
"pageUrl": "https://invoice.stripe.example/in_35",
"shopId": "marchmount",
"name": "Marchmount Bread",
"website": {
"starter": "starter-larder",
"style": "harvest"
},
"state": "paid"
},
{
"id": "in_37",
"number": "COL-0038",
"date": "2026-11-24T15:00:00.000Z",
"covers": null,
"currency": "CAD",
"totalCents": 768,
"taxCents": 0,
"refundedCents": 0,
"paidAt": null,
"status": "paid",
"pdfUrl": "https://pay.stripe.example/invoice/in_37/pdf",
"pageUrl": "https://invoice.stripe.example/in_37",
"shopId": "carlaw",
"name": "Carlaw Ceramics",
"website": {
"starter": "starter-homeware",
"style": "wine"
},
"state": "paid"
},
{
"id": "in_7",
"number": "COL-0011",
"date": "2026-11-18T15:00:00.000Z",
"covers": null,
"currency": "CAD",
"totalCents": 500,
"taxCents": 0,
"refundedCents": 0,
"paidAt": null,
"status": "open",
"pdfUrl": "https://pay.stripe.example/invoice/in_7/pdf",
"pageUrl": "https://invoice.stripe.example/in_7",
"shopId": "paper-wasp",
"name": "Paper Wasp Goods",
"website": {
"starter": "juniper-catalogue",
"style": "acid"
},
"state": "unpaid"
},
{
"id": "in_31",
"number": "COL-0032",
"date": "2026-10-28T15:00:00.000Z",
"covers": null,
"currency": "CAD",
"totalCents": 1040,
"taxCents": 0,
"refundedCents": 0,
"paidAt": null,
"status": "paid",
"pdfUrl": "https://pay.stripe.example/invoice/in_31/pdf",
"pageUrl": "https://invoice.stripe.example/in_31",
"shopId": "fieldnote",
"name": "Fieldnote Goods",
"website": {
"starter": "starter-warehouse",
"style": "signal"
},
"state": "paid"
},
{
"id": "in_36",
"number": "COL-0037",
"date": "2026-10-25T15:00:00.000Z",
"covers": null,
"currency": "CAD",
"totalCents": 832,
"taxCents": 0,
"refundedCents": 0,
"paidAt": null,
"status": "paid",
"pdfUrl": "https://pay.stripe.example/invoice/in_36/pdf",
"pageUrl": "https://invoice.stripe.example/in_36",
"shopId": "marchmount",
"name": "Marchmount Bread",
"website": {
"starter": "starter-larder",
"style": "harvest"
},
"state": "paid"
},
{
"id": "in_38",
"number": "COL-0039",
"date": "2026-10-25T15:00:00.000Z",
"covers": null,
"currency": "CAD",
"totalCents": 728,
"taxCents": 0,
"refundedCents": 0,
"paidAt": null,
"status": "paid",
"pdfUrl": "https://pay.stripe.example/invoice/in_38/pdf",
"pageUrl": "https://invoice.stripe.example/in_38",
"shopId": "carlaw",
"name": "Carlaw Ceramics",
"website": {
"starter": "starter-homeware",
"style": "wine"
},
"state": "paid"
}
]
},
"GET /control/bookings/overview": {
"ok": true,
"month": "2026-12",
"totals": {
"on": 0,
"shops": 14,
"bookings": 0,
"noShows": 0,
"money": {}
},
"needsLook": [],
"testShops": {
"total": 2,
"off": 2
},
"shops": [
{
"shopId": "alder-hair",
"pressName": "Alder Hair Room",
"testShop": false,
"on": false
},
{
"shopId": "driftwood",
"pressName": "Driftwood Prints",
"testShop": false,
"on": false
},
{
"shopId": "fieldnote",
"pressName": "Fieldnote Goods",
"testShop": false,
"on": false
},
{
"shopId": "goldhawk",
"pressName": "Goldhawk Upholstery",
"testShop": false,
"on": false
},
{
"shopId": "marchmount",
"pressName": "Marchmount Bread",
"testShop": false,
"on": false
},
{
"shopId": "carlaw",
"pressName": "Carlaw Ceramics",
"testShop": false,
"on": false
},
{
"shopId": "lisgar",
"pressName": "Lisgar Beauty",
"testShop": false,
"on": false
},
{
"shopId": "northline",
"pressName": "Northline Outfitters",
"testShop": false,
"on": false
},
{
"shopId": "paper-lantern",
"pressName": "Paper Lantern Toys",
"testShop": false,
"on": false
},
{
"shopId": "paper-wasp",
"pressName": "Paper Wasp Goods",
"testShop": false,
"on": false
},
{
"shopId": "ridgeway-denim",
"pressName": "Ridgeway Denim",
"testShop": false,
"on": false
},
{
"shopId": "small-hours",
"pressName": "Small Hours Prints",
"testShop": false,
"on": false
},
{
"shopId": "test-goods",
"pressName": "Test Goods",
"testShop": true,
"on": false
},
{
"shopId": "lmb-test-shop",
"pressName": "Test Press",
"testShop": true,
"on": false
}
]
},
"GET /control/closed-shops": {
"ok": true,
"available": true,
"shops": [
{
"shopId": "paper-lantern",
"pressName": "Paper Lantern Toys",
"ownerEmail": "lantern@example.com",
"closedAt": "2026-09-19T15:00:00.000Z",
"deleteAfter": "2026-12-18T15:00:00.000Z",
"problem": null
}
]
},
"GET /control/connections": {
"ok": true,
"groups": [
{
"id": "colophon",
"items": [
{
"id": "stripe-test",
"state": "on",
"needs": [
{
"kind": "key",
"name": "stripe-platform-test-key",
"there": true
},
{
"kind": "key",
"name": "stripe-connect-webhook-secret-test",
"there": true
},
{
"kind": "key",
"name": "stripe-billing-webhook-secret",
"there": true
}
],
"shops": null,
"stopped": 0
},
{
"id": "stripe-live",
"state": "off",
"needs": [
{
"kind": "key",
"name": "stripe-platform-live-key",
"there": false
},
{
"kind": "key",
"name": "stripe-connect-webhook-secret-live",
"there": false
},
{
"kind": "key",
"name": "stripe-billing-webhook-secret",
"there": true
}
],
"shops": null,
"stopped": 0
},
{
"id": "gmail",
"state": "on",
"needs": [],
"shops": null,
"stopped": 0
},
{
"id": "github",
"state": "off",
"needs": [
{
"kind": "key",
"name": "github-start-key",
"there": false
}
],
"shops": null,
"stopped": 0
},
{
"id": "open-shops",
"state": "on",
"needs": [],
"shops": null,
"stopped": 0
}
]
},
{
"id": "shops",
"items": [
{
"id": "google",
"state": "on",
"needs": [
{
"kind": "key",
"name": "google-client-id",
"there": true
},
{
"kind": "key",
"name": "google-client-secret",
"there": true
},
{
"kind": "key",
"name": "google-token-key",
"there": true
},
{
"kind": "setting",
"name": "GOOGLE_CONNECT_ENABLED=true",
"there": true
}
],
"shops": 3,
"stopped": 1
},
{
"id": "quickbooks",
"state": "part",
"needs": [
{
"kind": "key",
"name": "quickbooks-client-id-live",
"there": true
},
{
"kind": "key",
"name": "quickbooks-client-secret-live",
"there": true
},
{
"kind": "key",
"name": "quickbooks-token-key",
"there": true
},
{
"kind": "setting",
"name": "ACCOUNTING_ENABLED=true",
"there": false
}
],
"shops": 1,
"stopped": 0
},
{
"id": "shippo",
"state": "off",
"needs": [
{
"kind": "key",
"name": "shippo-client-id",
"there": false
},
{
"kind": "key",
"name": "shippo-client-secret",
"there": false
}
],
"shops": null,
"stopped": 0
},
{
"id": "meta",
"state": "part",
"needs": [
{
"kind": "key",
"name": "meta-app-id",
"there": true
},
{
"kind": "key",
"name": "meta-app-secret",
"there": false
},
{
"kind": "key",
"name": "social-token-key",
"there": true
},
{
"kind": "setting",
"name": "SOCIAL_ENABLED=true",
"there": true
}
],
"shops": 0,
"stopped": 0
},
{
"id": "pinterest",
"state": "on",
"needs": [
{
"kind": "key",
"name": "pinterest-app-id",
"there": true
},
{
"kind": "key",
"name": "pinterest-app-secret",
"there": true
},
{
"kind": "key",
"name": "social-token-key",
"there": true
},
{
"kind": "setting",
"name": "SOCIAL_ENABLED=true",
"there": true
}
],
"shops": 1,
"stopped": 0
},
{
"id": "tiktok",
"state": "off",
"needs": [
{
"kind": "key",
"name": "tiktok-client-key",
"there": false
},
{
"kind": "key",
"name": "tiktok-client-secret",
"there": false
},
{
"kind": "key",
"name": "social-token-key",
"there": true
},
{
"kind": "setting",
"name": "SOCIAL_ENABLED=true",
"there": true
}
],
"shops": 0,
"stopped": 0
},
{
"id": "tiktok-ads",
"state": "off",
"needs": [
{
"kind": "key",
"name": "tiktok-ads-app-id",
"there": false
},
{
"kind": "key",
"name": "tiktok-ads-app-secret",
"there": false
},
{
"kind": "key",
"name": "social-token-key",
"there": true
},
{
"kind": "setting",
"name": "SOCIAL_ENABLED=true",
"there": true
}
],
"shops": 0,
"stopped": 0
},
{
"id": "snapchat",
"state": "off",
"needs": [
{
"kind": "key",
"name": "snapchat-client-id",
"there": false
},
{
"kind": "key",
"name": "snapchat-client-secret",
"there": false
},
{
"kind": "key",
"name": "social-token-key",
"there": true
},
{
"kind": "setting",
"name": "SOCIAL_ENABLED=true",
"there": true
}
],
"shops": 0,
"stopped": 0
},
{
"id": "reddit",
"state": "off",
"needs": [
{
"kind": "key",
"name": "reddit-app-id",
"there": false
},
{
"kind": "key",
"name": "reddit-app-secret",
"there": false
},
{
"kind": "key",
"name": "social-token-key",
"there": true
},
{
"kind": "setting",
"name": "SOCIAL_ENABLED=true",
"there": true
}
],
"shops": 0,
"stopped": 0
},
{
"id": "ebay",
"state": "off",
"needs": [
{
"kind": "key",
"name": "ebay-app-id",
"there": false
},
{
"kind": "key",
"name": "ebay-cert-id",
"there": false
},
{
"kind": "key",
"name": "social-token-key",
"there": true
},
{
"kind": "key",
"name": "ebay-notice-token",
"there": false
},
{
"kind": "setting",
"name": "SOCIAL_ENABLED=true",
"there": true
},
{
"kind": "setting",
"name": "MARKETPLACE_PLACES=ebay",
"there": false
},
{
"kind": "setting",
"name": "EBAY_RUNAME",
"there": false
}
],
"shops": 0,
"stopped": 0
},
{
"id": "amazon",
"state": "off",
"needs": [
{
"kind": "key",
"name": "amazon-client-id",
"there": false
},
{
"kind": "key",
"name": "amazon-client-secret",
"there": false
},
{
"kind": "key",
"name": "social-token-key",
"there": true
},
{
"kind": "setting",
"name": "SOCIAL_ENABLED=true",
"there": true
},
{
"kind": "setting",
"name": "MARKETPLACE_PLACES=amazon",
"there": false
},
{
"kind": "setting",
"name": "AMAZON_APP_ID",
"there": false
}
],
"shops": 0,
"stopped": 0
},
{
"id": "klaviyo",
"state": "off",
"needs": [
{
"kind": "key",
"name": "klaviyo-client-id",
"there": false
},
{
"kind": "key",
"name": "klaviyo-client-secret",
"there": false
}
],
"shops": null,
"stopped": 0
},
{
"id": "mailchimp",
"state": "off",
"needs": [
{
"kind": "key",
"name": "mailchimp-client-id",
"there": false
},
{
"kind": "key",
"name": "mailchimp-client-secret",
"there": false
}
],
"shops": null,
"stopped": 0
},
{
"id": "slack",
"state": "off",
"needs": [
{
"kind": "key",
"name": "slack-client-id",
"there": false
},
{
"kind": "key",
"name": "slack-client-secret",
"there": false
}
],
"shops": null,
"stopped": 0
},
{
"id": "discord",
"state": "off",
"needs": [
{
"kind": "key",
"name": "discord-client-id",
"there": false
}
],
"shops": null,
"stopped": 0
}
]
},
{
"id": "extras",
"items": [
{
"id": "plaid",
"state": "off",
"needs": [
{
"kind": "key",
"name": "plaid-client-id",
"there": false
},
{
"kind": "key",
"name": "plaid-secret",
"there": false
},
{
"kind": "key",
"name": "bank-feed-token-key",
"there": false
},
{
"kind": "setting",
"name": "BANK_FEED=on",
"there": false
},
{
"kind": "setting",
"name": "PLAID_ENV=production",
"there": false
}
],
"shops": null,
"stopped": 0
},
{
"id": "twilio",
"state": "off",
"needs": [
{
"kind": "key",
"name": "twilio-account-sid",
"there": false
},
{
"kind": "key",
"name": "twilio-auth-token",
"there": false
},
{
"kind": "setting",
"name": "TEXTS=on",
"there": false
},
{
"kind": "setting",
"name": "TWILIO_FROM",
"there": false
}
],
"shops": null,
"stopped": 0
},
{
"id": "google-wallet",
"state": "off",
"needs": [
{
"kind": "setting",
"name": "GOOGLE_WALLET=on",
"there": false
},
{
"kind": "setting",
"name": "GOOGLE_WALLET_ISSUER",
"there": false
}
],
"shops": null,
"stopped": 0
}
]
}
],
"project": "practice",
"checkedAt": "2026-12-28T15:00:00.000Z"
},
"GET /control/costs": {
"ok": true,
"month": "2026-12",
"configured": false,
"empty": "Costs appear once Google's billing export is switched on.",
"shops": [],
"notShops": [],
"totals": {}
},
"GET /control/deliverability": {
"ok": true,
"limits": {
"complaints": {
"rate": 0.003,
"atLeast": 2
},
"bounces": {
"rate": 0.04,
"atLeast": 5
}
},
"totals": {
"sent": 469,
"bounced": 13,
"complained": 1,
"bounceRatePct": 2.8,
"complaintRatePct": 0.21,
"paymentEventsFailed": 0
},
"pausedCount": 1,
"atRiskCount": 0,
"shops": [
{
"shopId": "marchmount",
"pressName": "Marchmount Bread",
"paused": true,
"atRisk": false,
"sent": 292,
"bounced": 12,
"complained": 1,
"bounceRatePct": 4.1,
"complaintRatePct": 0.34,
"paymentEventsFailed": 0
},
{
"shopId": "fieldnote",
"pressName": "Fieldnote Goods",
"paused": false,
"atRisk": false,
"sent": 148,
"bounced": 1,
"complained": 0,
"bounceRatePct": 0.7,
"complaintRatePct": 0,
"paymentEventsFailed": 0
},
{
"shopId": "carlaw",
"pressName": "Carlaw Ceramics",
"paused": false,
"atRisk": false,
"sent": 23,
"bounced": 0,
"complained": 0,
"bounceRatePct": 0,
"complaintRatePct": 0,
"paymentEventsFailed": 0
},
{
"shopId": "lisgar",
"pressName": "Lisgar Beauty",
"paused": false,
"atRisk": false,
"sent": 6,
"bounced": 0,
"complained": 0,
"bounceRatePct": 0,
"complaintRatePct": 0,
"paymentEventsFailed": 0
},
{
"shopId": "paper-wasp",
"pressName": "Paper Wasp Goods",
"paused": false,
"atRisk": false,
"sent": 0,
"bounced": 0,
"complained": 0,
"bounceRatePct": 0,
"complaintRatePct": 0,
"paymentEventsFailed": 0
},
{
"shopId": "driftwood",
"pressName": "Driftwood Prints",
"paused": false,
"atRisk": false,
"sent": 0,
"bounced": 0,
"complained": 0,
"bounceRatePct": 0,
"complaintRatePct": 0,
"paymentEventsFailed": 0
},
{
"shopId": "paper-lantern",
"pressName": "Paper Lantern Toys",
"paused": false,
"atRisk": false,
"sent": 0,
"bounced": 0,
"complained": 0,
"bounceRatePct": 0,
"complaintRatePct": 0,
"paymentEventsFailed": 0
},
{
"shopId": "northline",
"pressName": "Northline Outfitters",
"paused": false,
"atRisk": false,
"sent": 0,
"bounced": 0,
"complained": 0,
"bounceRatePct": 0,
"complaintRatePct": 0,
"paymentEventsFailed": 0
},
{
"shopId": "alder-hair",
"pressName": "Alder Hair Room",
"paused": false,
"atRisk": false,
"sent": 0,
"bounced": 0,
"complained": 0,
"bounceRatePct": 0,
"complaintRatePct": 0,
"paymentEventsFailed": 0
},
{
"shopId": "ridgeway-denim",
"pressName": "Ridgeway Denim",
"paused": false,
"atRisk": false,
"sent": 0,
"bounced": 0,
"complained": 0,
"bounceRatePct": 0,
"complaintRatePct": 0,
"paymentEventsFailed": 0
},
{
"shopId": "small-hours",
"pressName": "Small Hours Prints",
"paused": false,
"atRisk": false,
"sent": 0,
"bounced": 0,
"complained": 0,
"bounceRatePct": 0,
"complaintRatePct": 0,
"paymentEventsFailed": 0
},
{
"shopId": "goldhawk",
"pressName": "Goldhawk Upholstery",
"paused": false,
"atRisk": false,
"sent": 0,
"bounced": 0,
"complained": 0,
"bounceRatePct": 0,
"complaintRatePct": 0,
"paymentEventsFailed": 0
}
]
},
"GET /control/disputes": {
"ok": true,
"items": [
{
"id": "marchmount_dp_walk1",
"shopId": "marchmount",
"cents": 6400,
"currency": "CAD",
"reason": "product_not_received",
"state": "answer",
"asking": false,
"openedAt": "2026-12-24T15:00:00.000Z",
"dueAt": "2027-01-08T15:00:00.000Z",
"closedAt": null,
"name": "Marchmount Bread",
"website": {
"starter": "starter-larder",
"style": "harvest"
}
},
{
"id": "fieldnote_dp_walk2",
"shopId": "fieldnote",
"cents": 2850,
"currency": "CAD",
"reason": "fraudulent",
"state": "waiting",
"asking": false,
"openedAt": "2026-12-12T15:00:00.000Z",
"dueAt": null,
"closedAt": null,
"name": "Fieldnote Goods",
"website": {
"starter": "starter-warehouse",
"style": "signal"
}
},
{
"id": "marchmount_dp_walk3",
"shopId": "marchmount",
"cents": 3900,
"currency": "CAD",
"reason": "fraudulent",
"state": "lost",
"asking": false,
"openedAt": "2026-10-28T15:00:00.000Z",
"dueAt": null,
"closedAt": "2026-12-06T15:00:00.000Z",
"name": "Marchmount Bread",
"website": {
"starter": "starter-larder",
"style": "harvest"
}
},
{
"id": "fieldnote_dp_walk4",
"shopId": "fieldnote",
"cents": 4200,
"currency": "CAD",
"reason": "product_not_received",
"state": "won",
"asking": false,
"openedAt": "2026-10-15T15:00:00.000Z",
"dueAt": null,
"closedAt": "2026-11-28T15:00:00.000Z",
"name": "Fieldnote Goods",
"website": {
"starter": "starter-warehouse",
"style": "signal"
}
},
{
"id": "carlaw_dp_walk5",
"shopId": "carlaw",
"cents": 1800,
"currency": "CAD",
"reason": "duplicate",
"state": "won",
"asking": false,
"openedAt": "2026-10-07T15:00:00.000Z",
"dueAt": null,
"closedAt": "2026-11-07T15:00:00.000Z",
"name": "Carlaw Ceramics",
"website": {
"starter": "starter-homeware",
"style": "wine"
}
}
],
"open": 2,
"soon": 0,
"heldCents": {
"CAD": 9250
},
"year": {
"won": 2,
"lost": 1
},
"shops": [
{
"shopId": "marchmount",
"name": "Marchmount Bread",
"website": {
"starter": "starter-larder",
"style": "harvest"
},
"count": 2,
"orders": 68,
"often": false
},
{
"shopId": "fieldnote",
"name": "Fieldnote Goods",
"website": {
"starter": "starter-warehouse",
"style": "signal"
},
"count": 2,
"orders": 43,
"often": false
},
{
"shopId": "carlaw",
"name": "Carlaw Ceramics",
"website": {
"starter": "starter-homeware",
"style": "wine"
},
"count": 1,
"orders": 8,
"often": false
}
]
},
"GET /control/domains-fleet": {
"ok": true,
"counts": {
"total": 3,
"live": 1,
"pending": 1,
"stuck": 1,
"down": 1,
"expiringSoon": 0
},
"domains": [
{
"shopId": "carlaw",
"pressName": "Carlaw Ceramics",
"testShop": false,
"domain": "carlawceramics.example",
"state": "down",
"seller": null,
"expiresAt": null,
"daysUntilExpiry": null,
"expiringSoon": false
},
{
"shopId": "marchmount",
"pressName": "Marchmount Bread",
"testShop": false,
"domain": "marchmountbread.example",
"state": "connecting",
"seller": "GoDaddy",
"needs": {
"kind": "lines",
"left": 2
},
"stuckDays": 3,
"remindedAt": "2026-12-26T15:00:00.000Z",
"expiresAt": null,
"daysUntilExpiry": null,
"expiringSoon": false
},
{
"shopId": "carlaw",
"pressName": "Carlaw Ceramics",
"testShop": false,
"domain": "www.carlawceramics.example",
"state": "live",
"seller": null,
"expiresAt": null,
"daysUntilExpiry": null,
"expiringSoon": false
}
],
"externalPipes": {
"payoutsPaused": 0,
"switchingProviders": 0,
"downDomains": 1,
"expiringDomains": 0
}
},
"GET /control/email-setup": {
"ok": true,
"on": true,
"since": "2026-12-28T15:00:00.000Z",
"mailbox": "notifications@platform.example",
"support": "support@platform.example",
"checked": null,
"waiting": [
{
"id": "billing/walk-1",
"kind": "bill-paid",
"name": "Receipt for a paid bill",
"to": "kit@example.com",
"shopId": "marchmount",
"subject": "Your receipt for $7.40",
"since": "2026-12-28T12:36:00.000Z",
"state": "waiting",
"tries": 2,
"nextAt": "2026-12-28T15:15:00.000Z",
"error": "Google refused the email (503 UNAVAILABLE: The service is busy)"
},
{
"id": "billing/walk-2",
"kind": "domain-live",
"name": "Own web address is live",
"to": "lou@example.com",
"shopId": "carlaw",
"subject": "carlaw.example is live",
"since": "2026-12-23T15:00:00.000Z",
"state": "held",
"tries": 9,
"nextAt": "2026-12-28T15:15:00.000Z",
"error": "Google refused the email (503 UNAVAILABLE: The service is busy)"
}
]
},
"GET /control/errors": {
"ok": true,
"items": [
{
"id": "97d4ff42c47a6f0d553f1822",
"source": "server",
"route": "POST /api/shop-billing/invoices",
"message": "The bill list didn’t answer in time",
"where": [
"services/billing/billing.js:412 (recentBills)",
"accounts/shopBillingDoor.js:131 (run)"
],
"provider": "stripe",
"count": 6,
"firstAt": "2026-12-24T12:36:00.000Z",
"lastAt": "2026-12-28T13:48:00.000Z",
"days": [
{
"day": "2026-12-15",
"n": 0
},
{
"day": "2026-12-16",
"n": 0
},
{
"day": "2026-12-17",
"n": 0
},
{
"day": "2026-12-18",
"n": 0
},
{
"day": "2026-12-19",
"n": 0
},
{
"day": "2026-12-20",
"n": 0
},
{
"day": "2026-12-21",
"n": 0
},
{
"day": "2026-12-22",
"n": 0
},
{
"day": "2026-12-23",
"n": 0
},
{
"day": "2026-12-24",
"n": 1
},
{
"day": "2026-12-25",
"n": 1
},
{
"day": "2026-12-26",
"n": 0
},
{
"day": "2026-12-27",
"n": 2
},
{
"day": "2026-12-28",
"n": 2
}
],
"today": 2,
"week": 6,
"shops": [
{
"shopId": "lisgar",
"name": "Lisgar Beauty"
},
{
"shopId": "marchmount",
"name": "Marchmount Bread"
}
],
"codes": [
{
"code": "01059a2b",
"at": "2026-12-28T13:48:00.000Z",
"shop": {
"shopId": "lisgar",
"name": "Lisgar Beauty"
}
},
{
"code": "01049a2b",
"at": "2026-12-28T12:36:00.000Z",
"shop": {
"shopId": "marchmount",
"name": "Marchmount Bread"
}
},
{
"code": "01039a2b",
"at": "2026-12-27T10:12:00.000Z",
"shop": {
"shopId": "lisgar",
"name": "Lisgar Beauty"
}
},
{
"code": "01029a2b",
"at": "2026-12-27T05:24:00.000Z",
"shop": {
"shopId": "marchmount",
"name": "Marchmount Bread"
}
},
{
"code": "01019a2b",
"at": "2026-12-25T15:00:00.000Z",
"shop": {
"shopId": "lisgar",
"name": "Lisgar Beauty"
}
},
{
"code": "01009a2b",
"at": "2026-12-24T12:36:00.000Z",
"shop": {
"shopId": "marchmount",
"name": "Marchmount Bread"
}
}
],
"fixed": false,
"fixedAt": null,
"cameBackAt": null
},
{
"id": "b40f2d4b6bb1981d364765ea",
"source": "server",
"route": "POST /api/signup/address",
"message": "The address check gave no answer",
"where": [
"signup/signup.js:210 (checkWebAddress)",
"signup/api.js:158 (handle)"
],
"provider": null,
"count": 1,
"firstAt": "2026-12-22T15:00:00.000Z",
"lastAt": "2026-12-22T15:00:00.000Z",
"days": [
{
"day": "2026-12-15",
"n": 0
},
{
"day": "2026-12-16",
"n": 0
},
{
"day": "2026-12-17",
"n": 0
},
{
"day": "2026-12-18",
"n": 0
},
{
"day": "2026-12-19",
"n": 0
},
{
"day": "2026-12-20",
"n": 0
},
{
"day": "2026-12-21",
"n": 0
},
{
"day": "2026-12-22",
"n": 1
},
{
"day": "2026-12-23",
"n": 0
},
{
"day": "2026-12-24",
"n": 0
},
{
"day": "2026-12-25",
"n": 0
},
{
"day": "2026-12-26",
"n": 0
},
{
"day": "2026-12-27",
"n": 0
},
{
"day": "2026-12-28",
"n": 0
}
],
"today": 0,
"week": 1,
"shops": [],
"codes": [
{
"code": "02009a2b",
"at": "2026-12-22T15:00:00.000Z",
"shop": null
}
],
"fixed": false,
"fixedAt": null,
"cameBackAt": null
},
{
"id": "518802af3d1c9b98649e7913",
"source": "server",
"route": "GET /api/control/income",
"message": "Cannot read the month of an empty list",
"where": [
"control-room/incomeHistory.js:88 (incomeMonths)",
"control-room/incomeHistory.js:140 (read)"
],
"provider": null,
"count": 3,
"firstAt": "2026-12-20T15:00:00.000Z",
"lastAt": "2026-12-23T15:00:00.000Z",
"days": [
{
"day": "2026-12-15",
"n": 0
},
{
"day": "2026-12-16",
"n": 0
},
{
"day": "2026-12-17",
"n": 0
},
{
"day": "2026-12-18",
"n": 0
},
{
"day": "2026-12-19",
"n": 0
},
{
"day": "2026-12-20",
"n": 1
},
{
"day": "2026-12-21",
"n": 0
},
{
"day": "2026-12-22",
"n": 0
},
{
"day": "2026-12-23",
"n": 2
},
{
"day": "2026-12-24",
"n": 0
},
{
"day": "2026-12-25",
"n": 0
},
{
"day": "2026-12-26",
"n": 0
},
{
"day": "2026-12-27",
"n": 0
},
{
"day": "2026-12-28",
"n": 0
}
],
"today": 0,
"week": 2,
"shops": [],
"codes": [
{
"code": "03029a2b",
"at": "2026-12-23T15:00:00.000Z",
"shop": null
},
{
"code": "03019a2b",
"at": "2026-12-23T10:12:00.000Z",
"shop": null
},
{
"code": "03009a2b",
"at": "2026-12-20T15:00:00.000Z",
"shop": null
}
],
"fixed": true,
"fixedAt": "2026-12-27T15:00:00.000Z",
"cameBackAt": null
}
],
"today": 2,
"week": 9
},
"GET /control/fair-months": {
"ok": true,
"months": [
{
"month": "2026-01",
"sales": 0,
"copies": 0,
"amount": 0,
"presses": 0
},
{
"month": "2026-02",
"sales": 0,
"copies": 0,
"amount": 0,
"presses": 0
},
{
"month": "2026-03",
"sales": 0,
"copies": 0,
"amount": 0,
"presses": 0
},
{
"month": "2026-04",
"sales": 0,
"copies": 0,
"amount": 0,
"presses": 0
},
{
"month": "2026-05",
"sales": 0,
"copies": 0,
"amount": 0,
"presses": 0
},
{
"month": "2026-06",
"sales": 0,
"copies": 0,
"amount": 0,
"presses": 0
},
{
"month": "2026-07",
"sales": 0,
"copies": 0,
"amount": 0,
"presses": 0
},
{
"month": "2026-08",
"sales": 0,
"copies": 0,
"amount": 0,
"presses": 0
},
{
"month": "2026-09",
"sales": 0,
"copies": 0,
"amount": 0,
"presses": 0
},
{
"month": "2026-10",
"sales": 0,
"copies": 0,
"amount": 0,
"presses": 0
},
{
"month": "2026-11",
"sales": 0,
"copies": 0,
"amount": 0,
"presses": 0
},
{
"month": "2026-12",
"sales": 2,
"copies": 3,
"amount": 66,
"presses": 1
}
],
"presses": 11,
"unread": []
},
"GET /control/features/use": {
"ok": true,
"use": {
"domains": [
"carlaw",
"marchmount"
],
"welcome": [
"carlaw"
],
"apps": [
"driftwood",
"marchmount"
],
"collections": [
"marchmount"
],
"filters": [
"marchmount"
],
"launches": [
"marchmount"
],
"blog": [
"marchmount"
],
"discounts": [
"marchmount"
],
"linkpage": [
"marchmount"
],
"campaign": [
"marchmount"
],
"till": [
"marchmount"
]
},
"counts": {},
"unread": [],
"unseen": [
"wishlist",
"searchcheck",
"onesearch",
"searchfind",
"searchsales",
"searchtable",
"sheet",
"writeall",
"insights",
"starterproducts",
"openingday",
"trywebsites",
"newmenus",
"newstart",
"startsite",
"drawings",
"firstweek",
"cardsmail",
"newshipping",
"receiptfinder",
"invoicelinks"
]
},
"GET /control/flags": {
"ok": true,
"features": [
{
"id": "bookings",
"scope": "test",
"except": {
"lmb-test-shop": false,
"test-goods": false
}
},
{
"id": "events",
"scope": "test",
"except": {
"lmb-test-shop": false,
"test-goods": false
}
},
{
"id": "classes",
"scope": "test",
"except": {
"lmb-test-shop": false,
"test-goods": false
}
},
{
"id": "digital",
"scope": "test",
"except": {
"lmb-test-shop": false,
"test-goods": false
}
},
{
"id": "giving",
"scope": "test",
"except": {
"lmb-test-shop": false,
"test-goods": false
}
},
{
"id": "memberships",
"scope": "test",
"except": {
"lmb-test-shop": false,
"test-goods": false
}
},
{
"id": "rentals",
"scope": "test",
"except": {
"lmb-test-shop": false,
"test-goods": false
}
},
{
"id": "repeats",
"scope": "all",
"except": {}
},
{
"id": "trade",
"scope": "all",
"except": {}
},
{
"id": "countries",
"scope": "all",
"except": {}
},
{
"id": "giftcards",
"scope": "all",
"except": {}
},
{
"id": "paylinks",
"scope": "all",
"except": {}
},
{
"id": "invoicelinks",
"scope": "all",
"except": {}
},
{
"id": "till",
"scope": "all",
"except": {}
},
{
"id": "collections",
"scope": "all",
"except": {}
},
{
"id": "filters",
"scope": "all",
"except": {}
},
{
"id": "launches",
"scope": "all",
"except": {}
},
{
"id": "reviews",
"scope": "all",
"except": {}
},
{
"id": "blog",
"scope": "all",
"except": {}
},
{
"id": "accounts",
"scope": "all",
"except": {}
},
{
"id": "questions",
"scope": "all",
"except": {}
},
{
"id": "pickthree",
"scope": "all",
"except": {}
},
{
"id": "trywebsites",
"scope": "off",
"except": {}
},
{
"id": "newmenus",
"scope": "off",
"except": {}
},
{
"id": "newshipping",
"scope": "off",
"except": {}
},
{
"id": "wallview",
"scope": "off",
"except": {}
},
{
"id": "shopcard",
"scope": "off",
"except": {}
},
{
"id": "starterproducts",
"scope": "all",
"except": {}
},
{
"id": "openingday",
"scope": "all",
"except": {}
},
{
"id": "wishlist",
"scope": "all",
"except": {}
},
{
"id": "backinstock",
"scope": "all",
"except": {}
},
{
"id": "nearyou",
"scope": "all",
"except": {}
},
{
"id": "domains",
"scope": "all",
"except": {}
},
{
"id": "languages",
"scope": "all",
"except": {}
},
{
"id": "discounts",
"scope": "all",
"except": {}
},
{
"id": "newsletter",
"scope": "all",
"except": {}
},
{
"id": "writeall",
"scope": "all",
"except": {}
},
{
"id": "friend",
"scope": "all",
"except": {}
},
{
"id": "points",
"scope": "all",
"except": {}
},
{
"id": "bringback",
"scope": "all",
"except": {}
},
{
"id": "welcome",
"scope": "all",
"except": {}
},
{
"id": "linkpage",
"scope": "all",
"except": {}
},
{
"id": "campaign",
"scope": "all",
"except": {}
},
{
"id": "social",
"scope": "all",
"except": {}
},
{
"id": "ads",
"scope": "all",
"except": {}
},
{
"id": "channels",
"scope": "all",
"except": {}
},
{
"id": "searchcheck",
"scope": "all",
"except": {}
},
{
"id": "onesearch",
"scope": "all",
"except": {}
},
{
"id": "searchsales",
"scope": "all",
"except": {}
},
{
"id": "searchtable",
"scope": "all",
"except": {}
},
{
"id": "searchfind",
"scope": "all",
"except": {}
},
{
"id": "stockists",
"scope": "all",
"except": {}
},
{
"id": "invoices",
"scope": "all",
"except": {}
},
{
"id": "suppliers",
"scope": "all",
"except": {}
},
{
"id": "tax",
"scope": "all",
"except": {}
},
{
"id": "reports",
"scope": "all",
"except": {}
},
{
"id": "insights",
"scope": "all",
"except": {}
},
{
"id": "shares",
"scope": "all",
"except": {}
},
{
"id": "receiptmail",
"scope": "test",
"except": {}
},
{
"id": "receiptfinder",
"scope": "off",
"except": {}
},
{
"id": "bank",
"scope": "test",
"except": {}
},
{
"id": "sheet",
"scope": "all",
"except": {}
},
{
"id": "helper",
"scope": "test",
"except": {}
},
{
"id": "rules",
"scope": "all",
"except": {}
},
{
"id": "texts",
"scope": "test",
"except": {}
},
{
"id": "apps",
"scope": "all",
"except": {}
},
{
"id": "google",
"scope": "all",
"except": {}
},
{
"id": "newstart",
"scope": "off",
"except": {}
},
{
"id": "startsite",
"scope": "all",
"except": {}
},
{
"id": "drawings",
"scope": "all",
"except": {}
},
{
"id": "firstweek",
"scope": "all",
"except": {}
},
{
"id": "cardsmail",
"scope": "all",
"except": {}
},
{
"id": "signup",
"on": true
},
{
"id": "services",
"on": true
},
{
"id": "payg",
"on": false
},
{
"id": "refer",
"on": true
},
{
"id": "trialbill",
"on": true
},
{
"id": "helppages",
"on": true
}
],
"shops": [
{
"shopId": "alder-hair",
"name": "Alder Hair Room",
"testShop": false,
"first": true,
"website": true
},
{
"shopId": "driftwood",
"name": "Driftwood Prints",
"testShop": false,
"first": false,
"website": true
},
{
"shopId": "fieldnote",
"name": "Fieldnote Goods",
"testShop": false,
"first": false,
"website": true
},
{
"shopId": "goldhawk",
"name": "Goldhawk Upholstery",
"testShop": false,
"first": false,
"website": true
},
{
"shopId": "marchmount",
"name": "Marchmount Bread",
"testShop": false,
"first": true,
"website": true
},
{
"shopId": "carlaw",
"name": "Carlaw Ceramics",
"testShop": false,
"first": true,
"website": true
},
{
"shopId": "lisgar",
"name": "Lisgar Beauty",
"testShop": false,
"first": false,
"website": true
},
{
"shopId": "northline",
"name": "Northline Outfitters",
"testShop": false,
"first": true,
"website": true
},
{
"shopId": "paper-lantern",
"name": "Paper Lantern Toys",
"testShop": false,
"first": true,
"website": true
},
{
"shopId": "paper-wasp",
"name": "Paper Wasp Goods",
"testShop": false,
"first": false,
"website": true
},
{
"shopId": "ridgeway-denim",
"name": "Ridgeway Denim",
"testShop": false,
"first": false,
"website": true
},
{
"shopId": "small-hours",
"name": "Small Hours Prints",
"testShop": false,
"first": false,
"website": true
},
{
"shopId": "test-goods",
"name": "Test Goods",
"testShop": true,
"first": true,
"website": true
},
{
"shopId": "lmb-test-shop",
"name": "Test Press",
"testShop": true,
"first": true,
"website": true
}
],
"behind": [],
"last": null,
"killSwitches": [
{
"id": "plaid-sync",
"label": "Bank updates",
"summary": "Stops every shop's bank feed from fetching new bank lines. Connected banks stay connected.",
"defaultPaused": false,
"paused": false,
"updatedAt": null,
"updatedBy": null
},
{
"id": "shop-helper-calls",
"label": "AI for every shop",
"summary": "One switch for all AI: every shop's Helper, website chat and background reading, and your own Ask page. Off means nothing is asked and nothing is spent.",
"defaultPaused": false,
"onOff": true,
"paused": false,
"updatedAt": null,
"updatedBy": null
},
{
"id": "bulk-email",
"label": "Bulk emails",
"summary": "Holds newsletters, campaigns, back-in-stock, review requests and bag reminders sent through Colophon. Receipts and order emails keep going.",
"defaultPaused": false,
"paused": false,
"updatedAt": null,
"updatedBy": null
},
{
"id": "shop-provisioning",
"label": "Making new shops",
"summary": "New sign-ups wait in line instead of having their shop made. They carry on by themselves once resumed.",
"defaultPaused": false,
"paused": false,
"updatedAt": null,
"updatedBy": null
}
]
},
"GET /control/fleet": {
"ok": true,
"totalLive": 14,
"latestVersion": "1.2.146-g9ad3f1c02b67",
"laggingCount": 7,
"laggingShops": [
{
"shopId": "lisgar",
"pressName": "Lisgar Beauty",
"version": "1.2.131-g7c0e55b1d3f8"
},
{
"shopId": "paper-wasp",
"pressName": "Paper Wasp Goods",
"version": "1.2.131-g7c0e55b1d3f8"
},
{
"shopId": "fieldnote",
"pressName": "Fieldnote Goods",
"version": "1.2.131-g7c0e55b1d3f8"
},
{
"shopId": "marchmount",
"pressName": "Marchmount Bread",
"version": "1.2.131-g7c0e55b1d3f8"
},
{
"shopId": "carlaw",
"pressName": "Carlaw Ceramics",
"version": "1.2.131-g7c0e55b1d3f8"
},
{
"shopId": "driftwood",
"pressName": "Driftwood Prints",
"version": "1.2.118-g41b7d02e9a51"
},
{
"shopId": "paper-lantern",
"pressName": "Paper Lantern Toys",
"version": "1.2.131-g7c0e55b1d3f8"
}
],
"versions": [
{
"version": "1.2.131-g7c0e55b1d3f8",
"count": 6,
"shopIds": [
"lisgar",
"paper-wasp",
"fieldnote",
"marchmount",
"carlaw",
"paper-lantern"
],
"pct": 43
},
{
"version": "none",
"count": 5,
"shopIds": [
"northline",
"alder-hair",
"ridgeway-denim",
"small-hours",
"goldhawk"
],
"pct": 36
},
{
"version": "1.2.146-g9ad3f1c02b67",
"count": 2,
"shopIds": [
"lmb-test-shop",
"test-goods"
],
"pct": 14
},
{
"version": "1.2.118-g41b7d02e9a51",
"count": 1,
"shopIds": [
"driftwood"
],
"pct": 7
}
],
"ringCounts": {
"test": 2,
"canary": 0,
"general": 12,
"pinned": 0
},
"window": {
"open": true,
"reason": null,
"next": "2027-01-01T20:00:00.000Z",
"closedNow": false
}
},
"GET /control/getting-started": {
"ok": true,
"setup": [
{
"column": "setup",
"shopId": "paper-wasp",
"name": "Paper Wasp Goods",
"website": {
"starter": "juniper-catalogue",
"style": "acid"
},
"step": 3,
"steps": 4,
"next": "Setting up getting paid",
"quiet": 0,
"stuck": false,
"owner": "Wes",
"email": "owner@example.com"
},
{
"column": "setup",
"shopId": null,
"pressId": "press-03a75004dd53",
"name": "Wren & Ash Florals",
"owner": null,
"website": null,
"step": 3,
"steps": 6,
"next": "Bring products over",
"quiet": 0,
"stuck": false,
"email": "wren@example.com"
},
{
"column": "setup",
"shopId": null,
"pressId": "press-11822399afd3",
"name": "No name yet",
"owner": null,
"website": null,
"step": 2,
"steps": 6,
"next": "Shop details",
"quiet": 0,
"stuck": false,
"email": "ivy@example.com"
},
{
"column": "setup",
"shopId": "driftwood",
"name": "Driftwood Prints",
"website": null,
"step": 1,
"steps": 4,
"next": "Hasn’t opened its admin yet",
"quiet": 0,
"stuck": false,
"owner": "Dee",
"email": "dee@example.com"
}
],
"open": [],
"sold": [
{
"column": "sold",
"shopId": "goldhawk",
"name": "Goldhawk Upholstery",
"website": {
"starter": "starter-commission",
"style": "cedar"
},
"soldOn": "2026-12-27T00:00:00.000Z",
"days": 11,
"owner": "Sam",
"email": "goldhawk@example.com"
},
{
"column": "sold",
"shopId": "lisgar",
"name": "Lisgar Beauty",
"website": {
"starter": "starter-ritual",
"style": "apricot"
},
"soldOn": "2026-12-26T00:00:00.000Z",
"days": 7,
"owner": "Ada",
"email": "owner@example.com"
},
{
"column": "sold",
"shopId": "carlaw",
"name": "Carlaw Ceramics",
"website": {
"starter": "starter-homeware",
"style": "wine"
},
"soldOn": "2026-11-21T00:00:00.000Z",
"days": 37,
"owner": "Lou",
"email": "lou@example.com"
},
{
"column": "sold",
"shopId": "small-hours",
"name": "Small Hours Prints",
"website": {
"starter": "starter-gallery",
"style": "linen"
},
"soldOn": "2026-11-16T00:00:00.000Z",
"days": 2,
"owner": "Mina",
"email": "small-hours@example.com"
},
{
"column": "sold",
"shopId": "fieldnote",
"name": "Fieldnote Goods",
"website": {
"starter": "starter-warehouse",
"style": "signal"
},
"soldOn": "2026-11-15T00:00:00.000Z",
"days": 13,
"owner": "Ada",
"email": "owner@example.com"
}
],
"unread": []
},
"GET /control/google-ready": {
"ok": true,
"ready": false,
"items": [
{
"id": "signInApproved",
"done": false,
"title": "Get Google to approve the sign-in screen",
"words": "Until Google says yes, only 100 people can ever connect Google.",
"setting": "GOOGLE_SIGNIN_APPROVED: \"yes\"",
"href": "https://console.cloud.google.com/auth/verification",
"hrefWords": "Open Google Cloud"
},
{
"id": "merchantRegistered",
"done": false,
"title": "Set up Google Shopping for Colophon",
"words": "Make Colophon's own Merchant Center account, verify the home page and register it with Google once.",
"setting": "GOOGLE_MERCHANT_REGISTERED: \"yes\" and GOOGLE_MERCHANT_PROVIDER_ID: \"<the account number>\"",
"href": "https://merchants.google.com/",
"hrefWords": "Open Merchant Center"
},
{
"id": "versionsChecked",
"done": true,
"title": "Check Google's service versions",
"words": "Checked 60 days ago. Nothing to do.",
"setting": null
},
{
"id": "testProject",
"done": false,
"title": "Make a separate Google project for tests",
"words": "Test sign-ins from a project still in testing stop after 7 days, so tests need their own.",
"setting": "GOOGLE_TEST_CLIENT_ID: \"<its sign-in ID>\"",
"href": "https://console.cloud.google.com/projectcreate",
"hrefWords": "Open Google Cloud"
}
]
},
"GET /control/help-pages": {
"ok": true,
"on": true,
"places": [
{
"id": "catalog",
"words": "Products"
},
{
"id": "orders",
"words": "Orders"
},
{
"id": "design",
"words": "Online store"
},
{
"id": "customers",
"words": "Customers"
},
{
"id": "bookings",
"words": "Bookings"
},
{
"id": "giftCards",
"words": "Gift cards"
},
{
"id": "discounts",
"words": "Discounts"
},
{
"id": "newsletter",
"words": "Newsletter"
},
{
"id": "searchCheck",
"words": "SEO"
},
{
"id": "collections",
"words": "Collections"
},
{
"id": "reviews",
"words": "Reviews"
},
{
"id": "analytics",
"words": "Analytics"
},
{
"id": "helper",
"words": "Helper"
},
{
"id": "settings/general",
"words": "Settings, Your shop"
},
{
"id": "settings/shipping",
"words": "Settings, Shipping"
},
{
"id": "settings/payments",
"words": "Settings, Payments"
},
{
"id": "settings/taxes",
"words": "Settings, Sales tax"
},
{
"id": "settings/notifications",
"words": "Settings, Emails"
},
{
"id": "settings/team",
"words": "Settings, Team"
}
],
"looks": [
{
"id": "walk-look-1",
"words": "gift wrap",
"shops": 4,
"reach": 4,
"names": [
"Marchmount Bread",
"Fieldnote Goods",
"Lisgar Beauty",
"Carlaw Ceramics"
],
"wrote": 0,
"lastAt": "2026-12-27T15:00:00.000Z"
},
{
"id": "walk-look-2",
"words": "change my email",
"shops": 2,
"reach": 2,
"names": [
"Driftwood Prints",
"Fieldnote Goods"
],
"wrote": 0,
"lastAt": "2026-12-25T15:00:00.000Z"
},
{
"id": "walk-look-3",
"words": "afterpay",
"shops": 1,
"reach": 1,
"names": [
"Lisgar Beauty"
],
"wrote": 0,
"lastAt": "2026-12-19T15:00:00.000Z"
}
],
"unhelpful": [
{
"id": "own-address",
"title": "Can my shop use my own web address?",
"no": 3,
"of": 9,
"pageId": null
}
],
"pages": [
{
"id": "walk-1",
"about": null,
"question": "Can I print a price list for a fair?",
"answer": [
"Yes. It prints on one page, with a code people can scan to pay."
],
"questionFr": "",
"answerFr": "",
"place": "catalog",
"also": [
"price list"
],
"on": true,
"at": "2026-12-07T15:00:00.000Z",
"by": "admin@example.com",
"changedAt": "2026-12-07T15:00:00.000Z",
"aboutTitle": null,
"steps": [
"Open Products and press More.",
"Pick Print a price list."
],
"text": "Yes. It prints on one page, with a code people can scan to pay.\n\n1. Open Products and press More.\n2. Pick Print a price list.",
"helped": 7,
"votes": 8,
"toTell": []
}
]
},
"GET /control/helper-health": {
"ok": true,
"connected": true,
"month": "2026-12",
"calls": 412,
"failed": 6,
"seconds": 23,
"misses": 2,
"models": [
{
"model": "deepseek-ai/deepseek-v4.1-flash-maas",
"right": 345,
"of": 350,
"forbidden": 0,
"on": "2026-12-22",
"proven": true
},
{
"model": "gemini-3.1-flash-lite",
"right": 290,
"of": 290,
"forbidden": 0,
"on": "2026-12-22",
"proven": true
}
],
"open": [
{
"id": "miss-1",
"asked": "Mark the winter mugs down a bit",
"said": "Raise the price of the Winter mug to $26",
"want": "A lower price, about 10% off",
"at": "2026-12-21T16:20:00Z"
},
{
"id": "miss-2",
"asked": "How many candles did [name] buy?",
"said": "I can't see that.",
"want": "Point me to the order",
"at": "2026-12-20T11:05:00Z"
}
]
},
"GET /control/ideas": {
"ok": true,
"items": [
{
"id": "walk-idea-1",
"title": "Gift wrapping at checkout",
"note": "A tick box with a price, and a line for the card.",
"state": "next",
"at": "2026-10-14T15:00:00.000Z",
"by": "admin@example.com",
"stateAt": "2026-12-22T15:00:00.000Z",
"asks": [
{
"who": "marchmount",
"shopId": "marchmount",
"ticketId": null,
"at": "2026-11-18T15:00:00.000Z",
"toldAt": null,
"name": "Marchmount Bread",
"website": {
"starter": "starter-larder",
"style": "harvest"
},
"gone": false,
"test": false,
"french": false
},
{
"who": "fieldnote",
"shopId": "fieldnote",
"ticketId": null,
"at": "2026-11-21T15:00:00.000Z",
"toldAt": null,
"name": "Fieldnote Goods",
"website": {
"starter": "starter-warehouse",
"style": "signal"
},
"gone": false,
"test": false,
"french": false
},
{
"who": "lisgar",
"shopId": "lisgar",
"ticketId": null,
"at": "2026-11-24T15:00:00.000Z",
"toldAt": null,
"name": "Lisgar Beauty",
"website": {
"starter": "starter-ritual",
"style": "apricot"
},
"gone": false,
"test": false,
"french": false
},
{
"who": "carlaw",
"shopId": "carlaw",
"ticketId": null,
"at": "2026-11-27T15:00:00.000Z",
"toldAt": null,
"name": "Carlaw Ceramics",
"website": {
"starter": "starter-homeware",
"style": "wine"
},
"gone": false,
"test": false,
"french": false
}
],
"toTell": 4
},
{
"id": "walk-idea-4",
"title": "Sell gift cards",
"note": "",
"state": "here",
"at": "2026-10-17T15:00:00.000Z",
"by": "admin@example.com",
"stateAt": "2026-12-22T15:00:00.000Z",
"asks": [
{
"who": "marchmount",
"shopId": "marchmount",
"ticketId": null,
"at": "2026-10-19T15:00:00.000Z",
"toldAt": null,
"name": "Marchmount Bread",
"website": {
"starter": "starter-larder",
"style": "harvest"
},
"gone": false,
"test": false,
"french": false
},
{
"who": "driftwood",
"shopId": "driftwood",
"ticketId": null,
"at": "2026-10-22T15:00:00.000Z",
"toldAt": null,
"name": "Driftwood Prints",
"website": null,
"gone": false,
"test": false,
"french": false
},
{
"who": "fieldnote",
"shopId": "fieldnote",
"ticketId": null,
"at": "2026-10-25T15:00:00.000Z",
"toldAt": null,
"name": "Fieldnote Goods",
"website": {
"starter": "starter-warehouse",
"style": "signal"
},
"gone": false,
"test": false,
"french": false
}
],
"toTell": 3
},
{
"id": "walk-idea-2",
"title": "Print price tags for a fair",
"note": "",
"state": "thinking",
"at": "2026-10-15T15:00:00.000Z",
"by": "admin@example.com",
"stateAt": "2026-12-22T15:00:00.000Z",
"asks": [
{
"who": "lisgar",
"shopId": "lisgar",
"ticketId": null,
"at": "2026-12-06T15:00:00.000Z",
"toldAt": null,
"name": "Lisgar Beauty",
"website": {
"starter": "starter-ritual",
"style": "apricot"
},
"gone": false,
"test": false,
"french": false
},
{
"who": "driftwood",
"shopId": "driftwood",
"ticketId": null,
"at": "2026-12-09T15:00:00.000Z",
"toldAt": null,
"name": "Driftwood Prints",
"website": null,
"gone": false,
"test": false,
"french": false
}
],
"toTell": 2
},
{
"id": "walk-idea-5",
"title": "A phone app for the stockroom",
"note": "The website already works like one on a phone.",
"state": "no",
"at": "2026-10-18T15:00:00.000Z",
"by": "admin@example.com",
"stateAt": "2026-12-22T15:00:00.000Z",
"asks": [
{
"who": "carlaw",
"shopId": "carlaw",
"ticketId": null,
"at": "2026-11-03T15:00:00.000Z",
"toldAt": null,
"name": "Carlaw Ceramics",
"website": {
"starter": "starter-homeware",
"style": "wine"
},
"gone": false,
"test": false,
"french": false
}
],
"toTell": 1
},
{
"id": "walk-idea-3",
"title": "Let shoppers save a wish list",
"note": "",
"state": "thinking",
"at": "2026-10-16T15:00:00.000Z",
"by": "admin@example.com",
"stateAt": "2026-12-22T15:00:00.000Z",
"asks": [
{
"who": "fieldnote",
"shopId": "fieldnote",
"ticketId": null,
"at": "2026-12-16T15:00:00.000Z",
"toldAt": null,
"name": "Fieldnote Goods",
"website": {
"starter": "starter-warehouse",
"style": "signal"
},
"gone": false,
"test": false,
"french": false
}
],
"toTell": 1
}
],
"shops": [
{
"shopId": "alder-hair",
"name": "Alder Hair Room"
},
{
"shopId": "driftwood",
"name": "Driftwood Prints"
},
{
"shopId": "fieldnote",
"name": "Fieldnote Goods"
},
{
"shopId": "goldhawk",
"name": "Goldhawk Upholstery"
},
{
"shopId": "marchmount",
"name": "Marchmount Bread"
},
{
"shopId": "carlaw",
"name": "Carlaw Ceramics"
},
{
"shopId": "lisgar",
"name": "Lisgar Beauty"
},
{
"shopId": "northline",
"name": "Northline Outfitters"
},
{
"shopId": "paper-lantern",
"name": "Paper Lantern Toys"
},
{
"shopId": "paper-wasp",
"name": "Paper Wasp Goods"
},
{
"shopId": "ridgeway-denim",
"name": "Ridgeway Denim"
},
{
"shopId": "small-hours",
"name": "Small Hours Prints"
}
]
},
"GET /control/incidents": {
"ok": true,
"active": [],
"history": [
{
"id": "walk-incident-1",
"title": "Checkout was slow for some shops",
"severity": "minor",
"area": "Checkout",
"state": "resolved",
"tell": "trouble",
"told": [
"marchmount"
],
"openedAt": "2026-12-22T15:00:00.000Z",
"openedBy": "admin@example.com",
"resolvedAt": "2026-12-22T15:50:00.000Z",
"timeline": [
{
"state": "investigating",
"note": "Incident opened.",
"by": "admin@example.com",
"at": "2026-12-22T15:00:00.000Z"
},
{
"state": "resolved",
"note": "A card company answered slowly for 50 minutes. Every order went through, and nothing was charged twice.",
"by": "admin@example.com",
"at": "2026-12-22T15:50:00.000Z"
}
]
}
]
},
"GET /control/income": {
"ok": true,
"currency": "CAD",
"months": [
{
"month": "2025-12",
"day": null,
"incomeCents": null,
"paying": null,
"trial": null,
"paused": null,
"closed": null,
"atRisk": null
},
{
"month": "2026-01",
"day": null,
"incomeCents": null,
"paying": null,
"trial": null,
"paused": null,
"closed": null,
"atRisk": null
},
{
"month": "2026-02",
"day": null,
"incomeCents": null,
"paying": null,
"trial": null,
"paused": null,
"closed": null,
"atRisk": null
},
{
"month": "2026-03",
"day": null,
"incomeCents": null,
"paying": null,
"trial": null,
"paused": null,
"closed": null,
"atRisk": null
},
{
"month": "2026-04",
"day": null,
"incomeCents": null,
"paying": null,
"trial": null,
"paused": null,
"closed": null,
"atRisk": null
},
{
"month": "2026-05",
"day": null,
"incomeCents": null,
"paying": null,
"trial": null,
"paused": null,
"closed": null,
"atRisk": null
},
{
"month": "2026-06",
"day": null,
"incomeCents": null,
"paying": null,
"trial": null,
"paused": null,
"closed": null,
"atRisk": null
},
{
"month": "2026-07",
"day": "2026-07-31",
"incomeCents": 500,
"paying": 1,
"trial": 1,
"paused": 0,
"closed": 0,
"atRisk": null
},
{
"month": "2026-08",
"day": "2026-08-31",
"incomeCents": 560,
"paying": 1,
"trial": 1,
"paused": 0,
"closed": 0,
"atRisk": null
},
{
"month": "2026-09",
"day": "2026-09-30",
"incomeCents": 1240,
"paying": 2,
"trial": 1,
"paused": 0,
"closed": 0,
"atRisk": null
},
{
"month": "2026-10",
"day": "2026-10-31",
"incomeCents": 1310,
"paying": 2,
"trial": 1,
"paused": 0,
"closed": 0,
"atRisk": null
},
{
"month": "2026-11",
"day": "2026-11-30",
"incomeCents": 2190,
"paying": 3,
"trial": 1,
"paused": 0,
"closed": 0,
"atRisk": null
},
{
"month": "2026-12",
"day": "2026-12-28",
"incomeCents": 2840,
"paying": 3,
"trial": 2,
"paused": 1,
"closed": 1,
"atRisk": {
"count": 1,
"cents": 808
}
}
],
"started": true,
"kept": {
"cents": 0,
"newPaying": 0,
"upgrades": 0
},
"lost": {
"cents": 0,
"downgrades": 0,
"lost": 0
},
"trials": {
"ended": 0,
"converted": 0,
"rate": null,
"days": 90
}
},
"GET /control/jobs": {
"ok": true,
"jobs": [
{
"name": "health-checks",
"words": "Health checks of every shop, and the status page",
"every": 15,
"lastRun": {
"startedAt": "2026-12-28T14:56:00.000Z",
"finishedAt": "2026-12-28T14:56:00.000Z",
"ms": 900,
"ok": true,
"error": null,
"summary": ""
},
"lastSuccessAt": "2026-12-28T14:56:00.000Z",
"late": false,
"waitsOn": null,
"pausedAt": null,
"pausedBy": null,
"never": false,
"runs": 1,
"canRun": false,
"canPause": false
},
{
"name": "shop-maker",
"words": "Make the shops waiting in the sign-up line",
"every": 5,
"lastRun": null,
"lastSuccessAt": null,
"late": false,
"waitsOn": null,
"pausedAt": null,
"pausedBy": null,
"never": true,
"runs": 0,
"canRun": true,
"canPause": false
},
{
"name": "shop-pages",
"words": "Draw a shop's pages again minutes after its products, pages or services change, so search engines read what is there now",
"every": 5,
"lastRun": null,
"lastSuccessAt": null,
"late": false,
"waitsOn": null,
"pausedAt": null,
"pausedBy": null,
"never": true,
"runs": 0,
"canRun": false,
"canPause": true
},
{
"name": "web-addresses",
"words": "Check web addresses: new ones until they work, and each one once a day (still working, and when it runs out)",
"every": 10,
"lastRun": {
"startedAt": "2026-12-28T14:53:00.000Z",
"finishedAt": "2026-12-28T14:53:00.000Z",
"ms": 1300,
"ok": true,
"error": null,
"summary": ""
},
"lastSuccessAt": "2026-12-28T14:53:00.000Z",
"late": false,
"waitsOn": null,
"pausedAt": null,
"pausedBy": null,
"never": false,
"runs": 1,
"canRun": false,
"canPause": false
},
{
"name": "nightly-backups",
"words": "Nightly backups of every shop and the stockroom",
"every": 1440,
"lastRun": {
"startedAt": "2026-12-28T14:50:00.000Z",
"finishedAt": "2026-12-28T14:50:00.000Z",
"ms": 1700,
"ok": true,
"error": null,
"summary": ""
},
"lastSuccessAt": "2026-12-28T14:50:00.000Z",
"late": false,
"waitsOn": null,
"pausedAt": null,
"pausedBy": null,
"never": false,
"runs": 1,
"canRun": false,
"canPause": false
},
{
"name": "bot-check",
"words": "Watch for sudden bot traffic on live shops",
"every": 1440,
"lastRun": null,
"lastSuccessAt": null,
"late": false,
"waitsOn": null,
"pausedAt": null,
"pausedBy": null,
"never": true,
"runs": 0,
"canRun": false,
"canPause": true
},
{
"name": "keep-times",
"words": "Remove records past the time they are kept",
"every": 1440,
"lastRun": {
"startedAt": "2026-12-28T14:26:00.000Z",
"finishedAt": "2026-12-28T14:26:00.000Z",
"ms": 4900,
"ok": true,
"error": null,
"summary": ""
},
"lastSuccessAt": "2026-12-28T14:26:00.000Z",
"late": false,
"waitsOn": null,
"pausedAt": null,
"pausedBy": null,
"never": false,
"runs": 1,
"canRun": false,
"canPause": false
},
{
"name": "self-checks",
"words": "Self-checks of every live shop",
"every": 1440,
"lastRun": {
"startedAt": "2026-12-28T14:47:00.000Z",
"finishedAt": "2026-12-28T14:47:00.000Z",
"ms": 2100,
"ok": true,
"error": null,
"summary": ""
},
"lastSuccessAt": "2026-12-28T14:47:00.000Z",
"late": false,
"waitsOn": null,
"pausedAt": null,
"pausedBy": null,
"never": false,
"runs": 1,
"canRun": false,
"canPause": true
},
{
"name": "closing",
"words": "Close unpaid or ended shops on their dates",
"every": 1440,
"lastRun": {
"startedAt": "2026-12-28T14:44:00.000Z",
"finishedAt": "2026-12-28T14:44:00.000Z",
"ms": 2500,
"ok": true,
"error": null,
"summary": ""
},
"lastSuccessAt": "2026-12-28T14:44:00.000Z",
"late": false,
"waitsOn": null,
"pausedAt": null,
"pausedBy": null,
"never": false,
"runs": 1,
"canRun": false,
"canPause": false
},
{
"name": "terms-notice",
"words": "Email presses on older terms what changed, 30 days before the new words apply",
"every": 1440,
"lastRun": null,
"lastSuccessAt": null,
"late": false,
"waitsOn": null,
"pausedAt": null,
"pausedBy": null,
"never": true,
"runs": 0,
"canRun": false,
"canPause": false
},
{
"name": "every-app",
"words": "Give a shop still on the shop or stockroom plan both apps, at the same fee",
"every": 1440,
"lastRun": null,
"lastSuccessAt": null,
"late": false,
"waitsOn": null,
"pausedAt": null,
"pausedBy": null,
"never": true,
"runs": 0,
"canRun": true,
"canPause": true
},
{
"name": "dropped-apps",
"words": "Close an app a plan dropped once its month ends",
"every": 1440,
"lastRun": null,
"lastSuccessAt": null,
"late": false,
"waitsOn": null,
"pausedAt": null,
"pausedBy": null,
"never": true,
"runs": 0,
"canRun": true,
"canPause": true
},
{
"name": "drift-watch",
"words": "Spot paying presses whose shop has gone quiet (and send one gentle check-in), moves from an old shop left part-way, and newsletters that stopped",
"every": 1440,
"lastRun": {
"startedAt": "2026-12-28T14:41:00.000Z",
"finishedAt": "2026-12-28T14:41:00.000Z",
"ms": 2900,
"ok": true,
"error": null,
"summary": ""
},
"lastSuccessAt": "2026-12-28T14:41:00.000Z",
"late": false,
"waitsOn": null,
"pausedAt": null,
"pausedBy": null,
"never": false,
"runs": 1,
"canRun": true,
"canPause": true
},
{
"name": "setup-clock",
"words": "Warn presses whose setup hasn't been visited, then clear it after 60 days",
"every": 1440,
"lastRun": null,
"lastSuccessAt": null,
"late": false,
"waitsOn": null,
"pausedAt": null,
"pausedBy": null,
"never": true,
"runs": 0,
"canRun": false,
"canPause": true
},
{
"name": "trial-tips",
"words": "Setup tips during the free trial",
"every": 1440,
"lastRun": null,
"lastSuccessAt": null,
"late": false,
"waitsOn": null,
"pausedAt": null,
"pausedBy": null,
"never": true,
"runs": 0,
"canRun": false,
"canPause": true
},
{
"name": "shop-checkup",
"words": "The monthly check-up email to each live shop (it runs daily and sends each shop one a month)",
"every": 1440,
"lastRun": {
"startedAt": "2026-12-28T14:23:00.000Z",
"finishedAt": "2026-12-28T14:23:00.000Z",
"ms": 5300,
"ok": true,
"error": null,
"summary": ""
},
"lastSuccessAt": "2026-12-28T14:23:00.000Z",
"late": false,
"waitsOn": null,
"pausedAt": null,
"pausedBy": null,
"never": false,
"runs": 1,
"canRun": false,
"canPause": true
},
{
"name": "connection-check",
"words": "Check each shop's Google, QuickBooks and social connections still work, and list the ones that stopped",
"every": 1440,
"lastRun": null,
"lastSuccessAt": null,
"late": false,
"waitsOn": null,
"pausedAt": null,
"pausedBy": null,
"never": true,
"runs": 0,
"canRun": false,
"canPause": true
},
{
"name": "bookkeeping",
"words": "Send the day's sales to each press's bookkeeping",
"every": 1440,
"lastRun": null,
"lastSuccessAt": null,
"late": false,
"waitsOn": null,
"pausedAt": null,
"pausedBy": null,
"never": true,
"runs": 0,
"canRun": false,
"canPause": true
},
{
"name": "usage-meters",
"words": "Count each shop's use in the shared system, and split last month's Google bill by it",
"every": 1440,
"lastRun": {
"startedAt": "2026-12-28T14:38:00.000Z",
"finishedAt": "2026-12-28T14:38:00.000Z",
"ms": 3300,
"ok": true,
"error": null,
"summary": ""
},
"lastSuccessAt": "2026-12-28T14:38:00.000Z",
"late": false,
"waitsOn": null,
"pausedAt": null,
"pausedBy": null,
"never": false,
"runs": 1,
"canRun": false,
"canPause": false
},
{
"name": "running-costs",
"words": "Put last month's running cost on each shop's next bill (from the 3rd), and email presses whose month looks set to pass their amount",
"every": 1440,
"lastRun": {
"startedAt": "2026-12-28T14:35:00.000Z",
"finishedAt": "2026-12-28T14:35:00.000Z",
"ms": 3700,
"ok": true,
"error": null,
"summary": ""
},
"lastSuccessAt": "2026-12-28T14:35:00.000Z",
"late": false,
"waitsOn": null,
"pausedAt": null,
"pausedBy": null,
"never": false,
"runs": 1,
"canRun": false,
"canPause": false
},
{
"name": "bank-feed",
"words": "Disconnect the banks of paused and closed shops, and put last month's bank feed add-on on each shop's next bill",
"every": 1440,
"lastRun": null,
"lastSuccessAt": null,
"late": false,
"waitsOn": null,
"pausedAt": null,
"pausedBy": null,
"never": true,
"runs": 0,
"canRun": false,
"canPause": false
},
{
"name": "texts",
"words": "Put last month's text-message reminders on each shop's next bill, at cost",
"every": 1440,
"lastRun": null,
"lastSuccessAt": null,
"late": false,
"waitsOn": null,
"pausedAt": null,
"pausedBy": null,
"never": true,
"runs": 0,
"canRun": false,
"canPause": false
},
{
"name": "helper",
"words": "Put last month's shop helper use on each shop's next bill, at cost",
"every": 1440,
"lastRun": null,
"lastSuccessAt": null,
"late": false,
"waitsOn": null,
"pausedAt": null,
"pausedBy": null,
"never": true,
"runs": 0,
"canRun": false,
"canPause": false
},
{
"name": "income-record",
"words": "Write down the night's income, and remind presses a month before their card runs out",
"every": 1440,
"lastRun": {
"startedAt": "2026-12-28T14:32:00.000Z",
"finishedAt": "2026-12-28T14:32:00.000Z",
"ms": 4100,
"ok": true,
"error": null,
"summary": ""
},
"lastSuccessAt": "2026-12-28T14:32:00.000Z",
"late": false,
"waitsOn": null,
"pausedAt": null,
"pausedBy": null,
"never": false,
"runs": 1,
"canRun": true,
"canPause": false
},
{
"name": "app-alerts",
"words": "Tell installed apps about new orders, sent orders, refunds, product and stock changes",
"every": 5,
"lastRun": null,
"lastSuccessAt": null,
"late": false,
"waitsOn": null,
"pausedAt": null,
"pausedBy": null,
"never": true,
"runs": 0,
"canRun": false,
"canPause": true
},
{
"name": "chitchats-tracking",
"words": "Mark orders sent once Chit Chats has their tracking numbers",
"every": 10,
"lastRun": null,
"lastSuccessAt": null,
"late": false,
"waitsOn": null,
"pausedAt": null,
"pausedBy": null,
"never": true,
"runs": 0,
"canRun": false,
"canPause": true
},
{
"name": "ads",
"words": "Look after every shop's running ads: what they spent, products that sold out, last days, and any pause a company didn't take",
"every": 60,
"lastRun": null,
"lastSuccessAt": null,
"late": false,
"waitsOn": null,
"pausedAt": null,
"pausedBy": null,
"never": true,
"runs": 0,
"canRun": false,
"canPause": true
},
{
"name": "connectors",
"words": "Keep the apps shops connected in step: newsletter readers in Klaviyo, MailerLite and Mailchimp, orders to send again, and Stallion tracking",
"every": 10,
"lastRun": null,
"lastSuccessAt": null,
"late": false,
"waitsOn": null,
"pausedAt": null,
"pausedBy": null,
"never": true,
"runs": 0,
"canRun": false,
"canPause": true
},
{
"name": "press-messages",
"words": "Take ended messages off shop admins, and reach shops opened since",
"every": 60,
"lastRun": null,
"lastSuccessAt": null,
"late": false,
"waitsOn": null,
"pausedAt": null,
"pausedBy": null,
"never": true,
"runs": 0,
"canRun": true,
"canPause": true
},
{
"name": "letters",
"words": "Send the messages you just approved in Messages, once their five minutes to stop have passed, and try again the emails that couldn't go out",
"every": 5,
"lastRun": null,
"lastSuccessAt": null,
"late": false,
"waitsOn": null,
"pausedAt": null,
"pausedBy": null,
"never": true,
"runs": 0,
"canRun": true,
"canPause": true
},
{
"name": "chitchats-note",
"words": "Morning note to the platform owner (and each press) naming orders that went late or hit a problem in Chit Chats, and shops whose Chit Chats details stopped working",
"every": 1440,
"lastRun": null,
"lastSuccessAt": null,
"late": false,
"waitsOn": null,
"pausedAt": null,
"pausedBy": null,
"never": true,
"runs": 0,
"canRun": false,
"canPause": true
},
{
"name": "switch-note",
"words": "Morning note to the platform owner naming card switches between Stripe and Square left waiting two days, and presses whose Stripe payouts have been paused two days",
"every": 1440,
"lastRun": null,
"lastSuccessAt": null,
"late": false,
"waitsOn": null,
"pausedAt": null,
"pausedBy": null,
"never": true,
"runs": 0,
"canRun": false,
"canPause": true
},
{
"name": "weekly-summary",
"words": "Monday email to the platform owner: income, new shops, shops leaving and what is waiting",
"every": 10080,
"lastRun": null,
"lastSuccessAt": null,
"late": false,
"waitsOn": null,
"pausedAt": null,
"pausedBy": null,
"never": true,
"runs": 0,
"canRun": true,
"canPause": true
},
{
"name": "paid-no-order",
"words": "Daily look for cards the card company says were paid while the shop's order is still unpaid, with a note to the platform owner",
"every": 1440,
"lastRun": null,
"lastSuccessAt": null,
"late": false,
"waitsOn": null,
"pausedAt": null,
"pausedBy": null,
"never": true,
"runs": 0,
"canRun": false,
"canPause": true
},
{
"name": "starter-scores",
"words": "Weekly speed and accessibility test of every starter website's sample shop (Google PageSpeed Insights, free), shown on Websites › Starter websites",
"every": 10080,
"lastRun": null,
"lastSuccessAt": null,
"late": false,
"waitsOn": null,
"pausedAt": null,
"pausedBy": null,
"never": true,
"runs": 0,
"canRun": false,
"canPause": true
},
{
"name": "search-watch",
"words": "Nightly read of what Google reads on every live shop's website (robots file, sitemap, home page, three product pages), shown on Websites › Search",
"every": 1440,
"lastRun": {
"startedAt": "2026-12-28T14:29:00.000Z",
"finishedAt": "2026-12-28T14:29:00.000Z",
"ms": 4500,
"ok": true,
"error": null,
"summary": ""
},
"lastSuccessAt": "2026-12-28T14:29:00.000Z",
"late": false,
"waitsOn": null,
"pausedAt": null,
"pausedBy": null,
"never": false,
"runs": 1,
"canRun": false,
"canPause": true
},
{
"name": "phone-speed",
"words": "Nightly test of how fast shops' home pages open on a phone (Google PageSpeed Insights, free): each shop once a week, a slow one every night, shown on Websites › Speed on phones",
"every": 1440,
"lastRun": null,
"lastSuccessAt": null,
"late": false,
"waitsOn": null,
"pausedAt": null,
"pausedBy": null,
"never": true,
"runs": 0,
"canRun": false,
"canPause": true
},
{
"name": "morning-look",
"words": "Early look at every open shop: its last sale, last email, emails that are stuck and its last backup, shown on Shops › This morning",
"every": 1440,
"lastRun": null,
"lastSuccessAt": null,
"late": false,
"waitsOn": null,
"pausedAt": null,
"pausedBy": null,
"never": true,
"runs": 0,
"canRun": false,
"canPause": true
},
{
"name": "morning-note",
"words": "Morning email to the platform owner: what needs them today, and what Autopilot did since yesterday",
"every": 1440,
"lastRun": null,
"lastSuccessAt": null,
"late": false,
"waitsOn": null,
"pausedAt": null,
"pausedBy": null,
"never": true,
"runs": 0,
"canRun": true,
"canPause": true
},
{
"name": "autopilot",
"words": "What the control room does by itself: finds what needs doing, and does the parts that are switched on",
"every": 15,
"lastRun": null,
"lastSuccessAt": null,
"late": false,
"waitsOn": null,
"pausedAt": null,
"pausedBy": null,
"never": true,
"runs": 0,
"canRun": true,
"canPause": false
},
{
"name": "banned-scan",
"words": "Weekly look through live shops' products for things that can't be sold on Colophon, with a note to the platform owner",
"every": 10080,
"lastRun": null,
"lastSuccessAt": null,
"late": false,
"waitsOn": null,
"pausedAt": null,
"pausedBy": null,
"never": true,
"runs": 0,
"canRun": false,
"canPause": true
},
{
"name": "deletion-note",
"words": "Weekly note to the platform owner listing closed apps about to be deleted",
"every": 10080,
"lastRun": null,
"lastSuccessAt": null,
"late": false,
"waitsOn": null,
"pausedAt": null,
"pausedBy": null,
"never": true,
"runs": 0,
"canRun": false,
"canPause": true
},
{
"name": "restore-drill",
"words": "Monthly test that a backup can be restored",
"every": 43200,
"lastRun": null,
"lastSuccessAt": null,
"late": false,
"waitsOn": null,
"pausedAt": null,
"pausedBy": null,
"never": true,
"runs": 0,
"canRun": true,
"canPause": true
}
]
},
"GET /control/launch": {
"ok": true,
"project": null,
"platformUrl": "https://platform.example",
"checkedAt": "2026-12-28T15:00:00.000Z",
"mode": "test",
"revision": null,
"reviews": {},
"journeys": {},
"signedBefore": false,
"servicesOpen": true,
"countries": [
"CA",
"US"
],
"livePayments": false,
"signupOpen": true,
"invites": true,
"shopMaking": true,
"keys": [
{
"id": "stripe",
"label": "Stripe test key",
"gives": "Plans, cards on file and presses connecting Stripe.",
"secret": "stripe-platform-test-key",
"ready": true,
"getIt": "https://dashboard.stripe.com/test/apikeys",
"events": null
},
{
"id": "connect-events",
"label": "Stripe events secret (presses' payments)",
"gives": "Tells the platform when a press's Stripe account or payment changes.",
"secret": "stripe-connect-webhook-secret-test",
"ready": true,
"getIt": null,
"events": "https://platform.example/api/payments/stripe/events"
},
{
"id": "billing-events",
"label": "Stripe events secret (plans)",
"gives": "Tells the platform when a plan is paid, fails or ends.",
"secret": "stripe-billing-webhook-secret",
"ready": true,
"getIt": null,
"events": "https://platform.example/api/billing/events"
},
{
"id": "email",
"label": "Email through Google",
"gives": "Sign-in codes, receipts and every email to presses, from your Google Workspace mailbox.",
"secret": null,
"setting": "GMAIL_SENDING: \"on\"",
"ready": true,
"getIt": "https://admin.google.com/ac/owl/domainwidedelegation",
"events": null
},
{
"id": "receipt-mail",
"label": "Receipts by email (beta)",
"gives": "Shops forward receipts to their own address and check them in Bookkeeping. Optional: shops see \"Opening soon\" until it is on.",
"optional": true,
"secret": null,
"setting": "RECEIPT_MAIL: \"on\"",
"ready": false,
"getIt": "https://admin.google.com/ac/owl/domainwidedelegation",
"events": null
},
{
"id": "bank-feed",
"label": "Bank feed add-on (beta)",
"gives": "Shops add the bank feed to their plan and connect their bank through Plaid. Optional: shops see \"Opening soon\" until it is on.",
"optional": true,
"secret": null,
"setting": "BANK_FEED: \"on\"",
"ready": false,
"getIt": "https://dashboard.plaid.com/developers/keys",
"events": null
},
{
"id": "texts",
"label": "Text-message reminders",
"gives": "Services shops send booking reminders by text, billed to each shop at cost. Optional: shops see \"Opening soon\" until it is on.",
"optional": true,
"secret": null,
"setting": "TEXTS: \"on\"",
"ready": false,
"getIt": "https://console.twilio.com/",
"events": null
},
{
"id": "google-wallet",
"label": "Shop cards in Google Wallet",
"gives": "Customers add a shop's card to Google Wallet on their Android phone. Optional: until it is on, the card opens in their account.",
"optional": true,
"secret": null,
"setting": "GOOGLE_WALLET: \"on\"",
"ready": false,
"getIt": "https://pay.google.com/business/console",
"events": null
},
{
"id": "start-now",
"label": "Start updates at once",
"gives": "The buttons on Updates start in seconds. Without it GitHub picks them up a few times a day.",
"optional": true,
"secret": "github-start-key",
"ready": false,
"getIt": "https://github.com/settings/personal-access-tokens/new",
"events": null
},
{
"id": "open-shops",
"label": "Open a shop's admin from here",
"optional": true,
"secret": null,
"ready": true,
"project": "lmb-test-shop",
"getIt": null,
"events": null,
"gives": "Look inside a shop's admin to help, or change it once its owner says yes."
}
]
},
"GET /control/leaving": {
"ok": true,
"reasons": [
{
"id": "price",
"label": "The price"
},
{
"id": "missing-feature",
"label": "Something missing"
},
{
"id": "closed-press",
"label": "The press is closing"
},
{
"id": "moving",
"label": "Moving to something else"
},
{
"id": "other",
"label": "Something else"
}
],
"months": [],
"thisMonth": {
"price": 0,
"missing-feature": 0,
"closed-press": 0,
"moving": 0,
"other": 0
},
"lastSixMonths": {
"price": 0,
"missing-feature": 0,
"closed-press": 0,
"moving": 0,
"other": 0
},
"stayedThisMonth": 0,
"stayedLastSixMonths": 0,
"latest": [],
"saveList": [
{
"shopId": "paper-wasp",
"pressName": "Paper Wasp Goods",
"ownerEmail": "owner@example.com",
"plan": "both",
"why": "no-card",
"endsAt": "2027-02-26T15:00:00.000Z",
"daysLeft": 60,
"reason": null,
"label": null,
"words": ""
}
]
},
"GET /control/letters": {
"ok": true,
"letters": [
{
"undoUntil": null,
"id": "walkgiftcard",
"line": "New in your shop, and it takes a minute to try.",
"fr": null,
"who": {
"groups": [
"every"
],
"shopIds": []
},
"when": {
"day": "2027-01-02",
"time": "09:00"
},
"byEmail": true,
"onHome": true,
"list": [
"lisgar",
"paper-wasp",
"fieldnote",
"marchmount",
"carlaw",
"driftwood",
"paper-lantern"
],
"usedBefore": [],
"pressed": {},
"by": "admin@example.com",
"createdAt": "2026-12-25T15:00:00.000Z",
"savedAt": "2026-12-27T15:00:00.000Z",
"start": "new",
"subject": "Send a gift card by email, on the day",
"blocks": [
{
"id": "top",
"kind": "tile",
"title": "Send a gift card by email",
"art": "gift",
"tint": "sky"
},
{
"id": "words",
"kind": "words",
"text": "Hello {name},\n\nYour customers can now pick the day a gift card arrives. They write a note, and it lands in the inbox that morning."
},
{
"id": "go",
"kind": "button",
"words": "Try it in your shop",
"to": "giftCards"
},
{
"id": "own",
"kind": "numbers",
"month": "last"
}
],
"state": "waiting",
"approvedAt": "2026-12-28T10:12:00.000Z",
"got": 0,
"skippedCount": 0,
"failed": 0,
"left": 7,
"firstAt": null,
"pressedCount": 0,
"answerCount": 0,
"startedCount": 0
},
{
"undoUntil": null,
"id": "walkthanks01",
"line": "",
"fr": null,
"who": {
"groups": [
"waiting"
],
"shopIds": []
},
"when": {
"now": true
},
"byEmail": true,
"onHome": false,
"list": [],
"usedBefore": [],
"pressed": {},
"by": "admin@example.com",
"createdAt": "2026-12-25T15:00:00.000Z",
"savedAt": "2026-12-27T15:00:00.000Z",
"start": "new",
"subject": "Thank you for waiting",
"auto": {
"when": "waiting",
"days": 2
},
"blocks": [
{
"id": "top",
"kind": "tile",
"title": "You’re in line",
"art": "letter",
"tint": "sky"
},
{
"id": "words",
"kind": "words",
"text": "Hello,\n\nThank you for asking about Colophon. We write to you the moment your place comes up."
}
],
"state": "draft",
"got": 0,
"skippedCount": 0,
"failed": 0,
"left": 0,
"firstAt": null,
"pressedCount": 0,
"answerCount": 0
},
{
"undoUntil": null,
"id": "walkbusyweek",
"line": "",
"fr": null,
"who": {
"groups": [
"every"
],
"shopIds": []
},
"when": {
"now": true
},
"byEmail": true,
"onHome": true,
"list": [],
"usedBefore": [],
"pressed": {},
"by": "admin@example.com",
"createdAt": "2026-12-25T15:00:00.000Z",
"savedAt": "2026-12-27T12:36:00.000Z",
"start": "tip",
"subject": "Ready for a busy week?",
"blocks": [
{
"id": "top",
"kind": "tile",
"title": "Ready for a busy week?",
"art": "calendar",
"tint": "lilac"
},
{
"id": "words",
"kind": "words",
"text": "Hello {name},\n\nThree small things to do before the rush."
}
],
"state": "draft",
"got": 0,
"skippedCount": 0,
"failed": 0,
"left": 0,
"firstAt": null,
"pressedCount": 0,
"answerCount": 0
},
{
"undoUntil": null,
"id": "walkquestion",
"line": "",
"fr": null,
"who": {
"groups": [
"every"
],
"shopIds": []
},
"when": {
"now": true
},
"byEmail": true,
"onHome": false,
"list": [
"lisgar",
"paper-wasp",
"fieldnote",
"marchmount",
"carlaw",
"driftwood"
],
"usedBefore": [],
"pressed": {
"lisgar": "2026-12-24T15:28:48.000Z",
"paper-wasp": "2026-12-24T15:34:33.600Z",
"fieldnote": "2026-12-24T15:40:19.200Z",
"marchmount": "2026-12-25T22:29:16.800Z"
},
"by": "admin@example.com",
"createdAt": "2026-12-25T15:00:00.000Z",
"savedAt": "2026-12-27T15:00:00.000Z",
"start": "new",
"subject": "One quick question",
"blocks": [
{
"id": "top",
"kind": "tile",
"title": "What should we build next?",
"art": "chat",
"tint": "lilac"
},
{
"id": "words",
"kind": "words",
"text": "Hello {name},\n\nYou know best what would help {shop}."
},
{
"id": "ask",
"kind": "ask",
"text": "What would help you most?",
"answers": [
"Selling in person",
"Better emails",
"Quicker posting"
]
}
],
"state": "sent",
"approvedAt": "2026-12-24T15:00:00.000Z",
"finishedAt": "2026-12-24T15:00:00.000Z",
"answers": {
"lisgar": {
"ask": {
"i": 0,
"words": "We do four fairs a year, and the till is the hard part.",
"at": "2026-12-24T19:48:00.000Z"
}
},
"paper-wasp": {
"ask": {
"i": 0,
"words": "",
"at": "2026-12-24T19:48:00.000Z"
}
},
"fieldnote": {
"ask": {
"i": 2,
"words": "Labels take me an hour every Friday.",
"at": "2026-12-24T19:48:00.000Z"
}
},
"marchmount": {
"ask": {
"i": 0,
"words": "",
"at": "2026-12-24T19:48:00.000Z"
}
}
},
"got": 6,
"skippedCount": 0,
"failed": 0,
"left": 0,
"firstAt": "2026-12-24T15:00:00.000Z",
"pressedCount": 4,
"answerCount": 4
},
{
"undoUntil": null,
"id": "walkhello001",
"line": "",
"fr": null,
"who": {
"groups": [
"every"
],
"shopIds": []
},
"when": {
"now": true
},
"byEmail": true,
"onHome": false,
"list": [
"fieldnote",
"marchmount"
],
"usedBefore": [],
"pressed": {},
"by": "admin@example.com",
"createdAt": "2026-12-25T15:00:00.000Z",
"savedAt": "2026-12-27T15:00:00.000Z",
"start": "new",
"subject": "How are your first weeks going?",
"auto": {
"when": "opened",
"days": 14,
"since": "2026-11-28T15:00:00.000Z"
},
"blocks": [
{
"id": "top",
"kind": "tile",
"title": "Two weeks open",
"art": "store",
"tint": "mint"
},
{
"id": "words",
"kind": "words",
"text": "Hello {name},\n\n{shop} has been open for two weeks. How is it going? Press reply, it comes to me."
}
],
"state": "auto",
"approvedAt": "2026-12-23T15:00:00.000Z",
"finishedAt": null,
"got": 2,
"skippedCount": 0,
"failed": 0,
"left": 0,
"firstAt": "2026-12-23T15:00:00.000Z",
"pressedCount": 0,
"answerCount": 0
},
{
"undoUntil": null,
"id": "walkdeposits",
"line": "",
"fr": null,
"who": {
"groups": [
"every"
],
"shopIds": []
},
"when": {
"now": true
},
"byEmail": true,
"onHome": true,
"list": [
"lisgar",
"paper-wasp",
"fieldnote",
"marchmount",
"carlaw"
],
"usedBefore": [],
"pressed": {
"lisgar": "2026-12-22T15:28:48.000Z",
"paper-wasp": "2026-12-22T15:34:33.600Z",
"fieldnote": "2026-12-23T22:23:31.200Z"
},
"by": "admin@example.com",
"createdAt": "2026-12-25T15:00:00.000Z",
"savedAt": "2026-12-27T15:00:00.000Z",
"start": "new",
"subject": "Ask for part of the price when someone books",
"blocks": [
{
"id": "top",
"kind": "tile",
"title": "Bookings can take a deposit",
"art": "calendar",
"tint": "sky"
},
{
"id": "words",
"kind": "words",
"text": "Hello {name},\n\nAsk for part of the price when someone books. It’s in Bookings, under each service."
},
{
"id": "go",
"kind": "button",
"words": "Try it",
"to": "discounts"
}
],
"state": "sent",
"approvedAt": "2026-12-22T15:00:00.000Z",
"finishedAt": "2026-12-22T15:00:00.000Z",
"got": 5,
"skippedCount": 0,
"failed": 0,
"left": 0,
"firstAt": "2026-12-22T15:00:00.000Z",
"pressedCount": 3,
"answerCount": 0,
"startedCount": 1
},
{
"undoUntil": null,
"id": "walkmonthago",
"line": "",
"fr": null,
"who": {
"groups": [
"every"
],
"shopIds": []
},
"when": {
"now": true
},
"byEmail": true,
"onHome": false,
"list": [
"lisgar",
"paper-wasp",
"fieldnote",
"marchmount",
"carlaw",
"driftwood",
"paper-lantern"
],
"usedBefore": [],
"pressed": {
"lisgar": "2026-12-05T15:28:48.000Z",
"paper-wasp": "2026-12-05T15:34:33.600Z",
"fieldnote": "2026-12-05T15:40:19.200Z",
"marchmount": "2026-12-05T15:46:04.800Z",
"carlaw": "2026-12-06T22:35:02.400Z"
},
"by": "admin@example.com",
"createdAt": "2026-12-25T15:00:00.000Z",
"savedAt": "2026-12-27T15:00:00.000Z",
"start": "month",
"subject": "Your month",
"month": "2026-11",
"blocks": [
{
"id": "numbers",
"kind": "numbers",
"month": "last"
},
{
"id": "words",
"kind": "words",
"text": "Hello {name},\n\nTwo things are new in your shop this month."
},
{
"id": "go",
"kind": "button",
"words": "See your month",
"to": "analytics"
}
],
"state": "sent",
"approvedAt": "2026-12-05T15:00:00.000Z",
"finishedAt": "2026-12-05T15:00:00.000Z",
"got": 7,
"skippedCount": 0,
"failed": 0,
"left": 0,
"firstAt": "2026-12-05T15:00:00.000Z",
"pressedCount": 5,
"answerCount": 0
}
],
"shops": [
{
"shopId": "lisgar",
"name": "Lisgar Beauty",
"owner": "Ada",
"test": false,
"ended": false,
"groups": [
"every",
"products",
"trial",
"newcomer",
"canada",
"asked"
],
"language": "en",
"home": true,
"zone": "America/Toronto",
"stopped": null,
"asked": true,
"askedAt": "2026-12-08T15:00:00.000Z",
"picture": null,
"site": "https://lisgar.example",
"website": {
"starter": "starter-ritual",
"style": "apricot"
},
"joinedAt": "2026-12-19T15:00:00.000Z",
"open": true,
"sold": true,
"firstOrderAt": "2026-12-26T12:00:00Z",
"lastOrderOn": "2026-12-26",
"months": {
"2026-12": {
"orders": 1,
"first": true,
"best": false
},
"2026-11": {
"orders": 0,
"first": false,
"best": false
},
"2026-10": {
"orders": 0,
"first": false,
"best": false
}
},
"email": true,
"canEmail": true
},
{
"shopId": "paper-wasp",
"name": "Paper Wasp Goods",
"owner": "Wes",
"test": false,
"ended": false,
"groups": [
"every",
"products",
"closed",
"newcomer",
"canada",
"asked"
],
"language": "en",
"home": true,
"zone": "America/Toronto",
"stopped": null,
"asked": true,
"askedAt": "2026-12-12T15:00:00.000Z",
"picture": null,
"site": "https://paper-wasp.example",
"website": {
"starter": "juniper-catalogue",
"style": "acid"
},
"joinedAt": "2026-12-17T15:00:00.000Z",
"open": false,
"sold": false,
"firstOrderAt": null,
"lastOrderOn": null,
"months": {
"2026-12": {
"orders": 0,
"first": false,
"best": false
},
"2026-11": {
"orders": 0,
"first": false,
"best": false
},
"2026-10": {
"orders": 0,
"first": false,
"best": false
}
},
"email": true,
"canEmail": true
},
{
"shopId": "fieldnote",
"name": "Fieldnote Goods",
"owner": "Ada",
"test": false,
"ended": false,
"groups": [
"every",
"products",
"paying",
"canada",
"asked"
],
"language": "en",
"home": true,
"zone": "America/Toronto",
"stopped": null,
"asked": true,
"askedAt": "2026-12-16T15:00:00.000Z",
"picture": "20261216150000",
"site": "https://fieldnote.example",
"website": {
"starter": "starter-warehouse",
"style": "signal"
},
"joinedAt": "2026-11-02T15:00:00.000Z",
"open": false,
"sold": true,
"firstOrderAt": "2026-11-15T12:00:00Z",
"lastOrderOn": "2026-12-28",
"months": {
"2026-12": {
"orders": 32,
"first": false,
"best": false
},
"2026-11": {
"orders": 11,
"first": true,
"best": false
},
"2026-10": {
"orders": 0,
"first": false,
"best": false
}
},
"email": true,
"canEmail": true
},
{
"shopId": "lmb-test-shop",
"name": "Test Press",
"owner": null,
"test": true,
"ended": false,
"groups": [
"tests"
],
"language": "en",
"home": true,
"zone": "America/Toronto",
"stopped": null,
"asked": true,
"askedAt": null,
"picture": null,
"site": null,
"website": null,
"joinedAt": "2026-12-28T15:00:00.000Z",
"open": false,
"sold": false,
"firstOrderAt": null,
"lastOrderOn": null,
"months": {
"2026-12": {
"orders": 0,
"first": false,
"best": false
},
"2026-11": {
"orders": 0,
"first": false,
"best": false
},
"2026-10": {
"orders": 0,
"first": false,
"best": false
}
},
"email": true,
"canEmail": true
},
{
"shopId": "test-goods",
"name": "Test Goods",
"owner": null,
"test": true,
"ended": false,
"groups": [
"tests"
],
"language": "en",
"home": true,
"zone": "America/Toronto",
"stopped": null,
"asked": true,
"askedAt": null,
"picture": null,
"site": "https://lmb-test-goods.example",
"website": {
"starter": "starter-larder",
"style": "harvest"
},
"joinedAt": "2026-12-28T15:00:00.000Z",
"open": false,
"sold": false,
"firstOrderAt": null,
"lastOrderOn": null,
"months": {
"2026-12": {
"orders": 0,
"first": false,
"best": false
},
"2026-11": {
"orders": 0,
"first": false,
"best": false
},
"2026-10": {
"orders": 0,
"first": false,
"best": false
}
},
"email": true,
"canEmail": true
},
{
"shopId": "marchmount",
"name": "Marchmount Bread",
"owner": "Kit",
"test": false,
"ended": false,
"groups": [
"every",
"products",
"paying",
"canada"
],
"language": "en",
"home": true,
"zone": "America/Toronto",
"stopped": null,
"asked": false,
"askedAt": null,
"picture": "20261226150000",
"site": "https://marchmount.example",
"website": {
"starter": "starter-larder",
"style": "harvest"
},
"joinedAt": "2026-10-06T15:00:00.000Z",
"open": false,
"sold": true,
"firstOrderAt": "2026-10-12T12:00:00Z",
"lastOrderOn": "2026-12-28",
"months": {
"2026-12": {
"orders": 41,
"first": false,
"best": true
},
"2026-11": {
"orders": 21,
"first": false,
"best": true
},
"2026-10": {
"orders": 6,
"first": true,
"best": false
}
},
"email": true,
"canEmail": true
},
{
"shopId": "carlaw",
"name": "Carlaw Ceramics",
"owner": "Lou",
"test": false,
"ended": false,
"groups": [
"every",
"products",
"canada"
],
"language": "en",
"home": true,
"zone": "America/Toronto",
"stopped": "2026-12-19T15:00:00.000Z",
"asked": false,
"askedAt": null,
"picture": null,
"site": "https://carlaw.example",
"website": {
"starter": "starter-homeware",
"style": "wine"
},
"joinedAt": "2026-10-15T15:00:00.000Z",
"open": false,
"sold": true,
"firstOrderAt": "2026-11-21T12:00:00Z",
"lastOrderOn": "2026-12-19",
"months": {
"2026-12": {
"orders": 8,
"first": false,
"best": false
},
"2026-11": {
"orders": 0,
"first": false,
"best": false
},
"2026-10": {
"orders": 0,
"first": false,
"best": false
}
},
"email": true,
"canEmail": true
},
{
"shopId": "driftwood",
"name": "Driftwood Prints",
"owner": "Dee",
"test": false,
"ended": false,
"groups": [
"every",
"products",
"bookings",
"trial",
"closed",
"newcomer",
"canada"
],
"language": "en",
"home": true,
"zone": "America/Toronto",
"stopped": null,
"asked": false,
"askedAt": null,
"picture": null,
"site": "https://driftwood.example",
"website": null,
"joinedAt": "2026-12-28T15:00:00.000Z",
"open": false,
"sold": false,
"firstOrderAt": null,
"lastOrderOn": null,
"months": {
"2026-12": {
"orders": 0,
"first": false,
"best": false
},
"2026-11": {
"orders": 0,
"first": false,
"best": false
},
"2026-10": {
"orders": 0,
"first": false,
"best": false
}
},
"email": true,
"canEmail": true
},
{
"shopId": "paper-lantern",
"name": "Paper Lantern Toys",
"owner": null,
"test": false,
"ended": true,
"groups": [
"every",
"products",
"closed",
"canada"
],
"language": "en",
"home": true,
"zone": "America/Toronto",
"stopped": null,
"asked": false,
"askedAt": null,
"picture": null,
"site": null,
"website": {
"starter": "starter-gallery",
"style": "linen"
},
"joinedAt": "2025-11-03T15:00:00.000Z",
"open": false,
"sold": false,
"firstOrderAt": null,
"lastOrderOn": null,
"months": {
"2026-12": null,
"2026-11": null,
"2026-10": null
},
"email": true,
"canEmail": true
},
{
"shopId": "northline",
"name": "Northline Outfitters",
"owner": "Noor",
"test": false,
"ended": false,
"groups": [
"every",
"products",
"paying",
"canada"
],
"language": "en",
"home": true,
"zone": "America/Toronto",
"stopped": null,
"asked": false,
"askedAt": null,
"picture": null,
"site": "https://northline.example",
"website": {
"starter": "starter-expedition",
"style": "harbour"
},
"joinedAt": "2026-08-19T15:00:00.000Z",
"open": false,
"sold": true,
"firstOrderAt": "2026-10-07T12:00:00Z",
"lastOrderOn": "2026-12-28",
"months": {
"2026-12": {
"orders": 100,
"first": false,
"best": false
},
"2026-11": {
"orders": 71,
"first": false,
"best": false
},
"2026-10": {
"orders": 38,
"first": true,
"best": false
}
},
"email": true,
"canEmail": true
},
{
"shopId": "alder-hair",
"name": "Alder Hair Room",
"owner": "Ines",
"test": false,
"ended": false,
"groups": [
"every",
"products",
"paying",
"canada"
],
"language": "en",
"home": true,
"zone": "America/Toronto",
"stopped": null,
"asked": false,
"askedAt": null,
"picture": null,
"site": "https://alder-hair.example",
"website": {
"starter": "starter-salon",
"style": "sage"
},
"joinedAt": "2026-09-23T15:00:00.000Z",
"open": false,
"sold": true,
"firstOrderAt": "2026-10-07T12:00:00Z",
"lastOrderOn": "2026-12-28",
"months": {
"2026-12": {
"orders": 59,
"first": false,
"best": false
},
"2026-11": {
"orders": 50,
"first": false,
"best": false
},
"2026-10": {
"orders": 28,
"first": true,
"best": false
}
},
"email": true,
"canEmail": true
},
{
"shopId": "ridgeway-denim",
"name": "Ridgeway Denim",
"owner": "Theo",
"test": false,
"ended": false,
"groups": [
"every",
"products",
"paying",
"canada"
],
"language": "en",
"home": true,
"zone": "America/Toronto",
"stopped": null,
"asked": false,
"askedAt": null,
"picture": null,
"site": "https://ridgeway-denim.example",
"website": {
"starter": "starter-wardrobe",
"style": "bone"
},
"joinedAt": "2026-10-21T15:00:00.000Z",
"open": false,
"sold": true,
"firstOrderAt": "2026-10-26T12:00:00Z",
"lastOrderOn": "2026-12-28",
"months": {
"2026-12": {
"orders": 44,
"first": false,
"best": true
},
"2026-11": {
"orders": 25,
"first": false,
"best": true
},
"2026-10": {
"orders": 2,
"first": true,
"best": false
}
},
"email": true,
"canEmail": true
},
{
"shopId": "small-hours",
"name": "Small Hours Prints",
"owner": "Mina",
"test": false,
"ended": false,
"groups": [
"every",
"products",
"paying",
"canada"
],
"language": "en",
"home": true,
"zone": "America/Toronto",
"stopped": null,
"asked": false,
"askedAt": null,
"picture": null,
"site": "https://small-hours.example",
"website": {
"starter": "starter-gallery",
"style": "linen"
},
"joinedAt": "2026-11-14T15:00:00.000Z",
"open": false,
"sold": true,
"firstOrderAt": "2026-11-16T12:00:00Z",
"lastOrderOn": "2026-12-28",
"months": {
"2026-12": {
"orders": 26,
"first": false,
"best": true
},
"2026-11": {
"orders": 8,
"first": true,
"best": false
},
"2026-10": {
"orders": 0,
"first": false,
"best": false
}
},
"email": true,
"canEmail": true
},
{
"shopId": "goldhawk",
"name": "Goldhawk Upholstery",
"owner": "Sam",
"test": false,
"ended": false,
"groups": [
"every",
"products",
"trial",
"newcomer",
"canada"
],
"language": "en",
"home": true,
"zone": "America/Toronto",
"stopped": null,
"asked": false,
"askedAt": null,
"picture": null,
"site": "https://goldhawk.example",
"website": {
"starter": "starter-commission",
"style": "cedar"
},
"joinedAt": "2026-12-16T15:00:00.000Z",
"open": false,
"sold": true,
"firstOrderAt": "2026-12-27T12:00:00Z",
"lastOrderOn": "2026-12-27",
"months": {
"2026-12": {
"orders": 1,
"first": true,
"best": false
},
"2026-11": {
"orders": 0,
"first": false,
"best": false
},
"2026-10": {
"orders": 0,
"first": false,
"best": false
}
},
"email": true,
"canEmail": true
}
],
"people": [
{
"shopId": "w-e67416e9015208d2b06b437f74164f89",
"person": true,
"name": "Riso Rabbit",
"owner": "Rae",
"test": false,
"groups": [
"waiting"
],
"language": "en",
"home": false,
"zone": "America/Toronto",
"stopped": null,
"asked": true,
"askedAt": "2026-10-20T15:00:00Z",
"picture": null,
"site": null,
"website": null,
"joinedAt": "2026-10-20T15:00:00Z",
"open": false,
"sold": false,
"firstOrderAt": null,
"lastOrderOn": null,
"months": {},
"email": true,
"canEmail": true
},
{
"shopId": "w-819503df5a784324c94938dcea36dca4",
"person": true,
"name": "stickers@example.com",
"owner": null,
"test": false,
"groups": [
"waiting"
],
"language": "en",
"home": false,
"zone": "America/Toronto",
"stopped": null,
"asked": true,
"askedAt": "2026-10-28T08:10:00Z",
"picture": null,
"site": null,
"website": null,
"joinedAt": "2026-10-28T08:10:00Z",
"open": false,
"sold": false,
"firstOrderAt": null,
"lastOrderOn": null,
"months": {},
"email": true,
"canEmail": true
},
{
"shopId": "w-7454cbbb7989a93dd886b79f0882530f",
"person": true,
"name": "Linocut Lane",
"owner": "Lou",
"test": false,
"groups": [
"waiting"
],
"language": "en",
"home": false,
"zone": "America/Toronto",
"stopped": null,
"asked": true,
"askedAt": "2026-10-21T11:20:00Z",
"picture": null,
"site": null,
"website": null,
"joinedAt": "2026-10-21T11:20:00Z",
"open": false,
"sold": false,
"firstOrderAt": null,
"lastOrderOn": null,
"months": {},
"email": true,
"canEmail": true
},
{
"shopId": "w-78363be772e86f0d1cab989b04554212",
"person": true,
"name": "Small Hours Poetry",
"owner": "Priya",
"test": false,
"groups": [
"waiting"
],
"language": "en",
"home": false,
"zone": "America/Toronto",
"stopped": null,
"asked": true,
"askedAt": "2026-10-23T16:45:00Z",
"picture": null,
"site": null,
"website": null,
"joinedAt": "2026-10-23T16:45:00Z",
"open": false,
"sold": false,
"firstOrderAt": null,
"lastOrderOn": null,
"months": {},
"email": true,
"canEmail": true
},
{
"shopId": "w-939f45183c6f9019a9bddc5fdfbde9a2",
"person": true,
"name": "Gutter Comics",
"owner": "Marco",
"test": false,
"groups": [
"waiting"
],
"language": "en",
"home": false,
"zone": "America/Toronto",
"stopped": null,
"asked": true,
"askedAt": "2026-10-25T10:05:00Z",
"picture": null,
"site": null,
"website": null,
"joinedAt": "2026-10-25T10:05:00Z",
"open": false,
"sold": false,
"firstOrderAt": null,
"lastOrderOn": null,
"months": {},
"email": true,
"canEmail": true
},
{
"shopId": "w-8f08913815634ce5d4f91c67d8f5acf2",
"person": true,
"name": "Ink & Thread",
"owner": "Jo",
"test": false,
"groups": [
"waiting"
],
"language": "en",
"home": false,
"zone": "America/Toronto",
"stopped": null,
"asked": true,
"askedAt": "2026-10-27T19:30:00Z",
"picture": null,
"site": null,
"website": null,
"joinedAt": "2026-10-27T19:30:00Z",
"open": false,
"sold": false,
"firstOrderAt": null,
"lastOrderOn": null,
"months": {},
"email": true,
"canEmail": true
}
],
"peopleUnread": false,
"paused": null,
"weekMost": 2,
"undoMinutes": 5,
"groups": [
{
"id": "every",
"words": "Every shop"
},
{
"id": "products",
"words": "Sells products"
},
{
"id": "bookings",
"words": "Takes bookings"
},
{
"id": "trial",
"words": "On trial"
},
{
"id": "paying",
"words": "Paying"
},
{
"id": "nosale",
"words": "Open, but no sale yet"
},
{
"id": "closed",
"words": "Not open yet"
},
{
"id": "canada",
"words": "In Canada"
},
{
"id": "us",
"words": "In the United States"
},
{
"id": "newcomer",
"words": "New in the last 30 days"
},
{
"id": "gonequiet",
"words": "No order in 30 days"
},
{
"id": "asked",
"words": "Asked for news by email"
},
{
"id": "french",
"words": "Reads French"
},
{
"id": "fresh",
"words": "Hasn’t tried this yet"
},
{
"id": "waiting",
"words": "The waiting list"
},
{
"id": "tests",
"words": "Your test shops"
}
],
"places": [
{
"id": "catalog",
"words": "Products"
},
{
"id": "orders",
"words": "Orders"
},
{
"id": "design",
"words": "Online store"
},
{
"id": "customers",
"words": "Customers"
},
{
"id": "bookings",
"words": "Bookings"
},
{
"id": "giftCards",
"words": "Gift cards"
},
{
"id": "discounts",
"words": "Discounts"
},
{
"id": "newsletter",
"words": "Newsletter"
},
{
"id": "searchCheck",
"words": "SEO"
},
{
"id": "collections",
"words": "Collections"
},
{
"id": "reviews",
"words": "Reviews"
},
{
"id": "analytics",
"words": "Analytics"
},
{
"id": "helper",
"words": "Helper"
},
{
"id": "help",
"words": "Help"
}
],
"canTell": [
"catalog",
"orders",
"customers",
"bookings",
"giftCards",
"discounts",
"newsletter",
"reviews"
],
"noticeDays": 30,
"noticeKinds": {
"price-rise": "a price rise",
"new-helper": "a new helper company",
"terms-change": "a change to the terms"
},
"askAddress": false,
"canSend": true,
"dayMost": 800
},
"GET /control/live-looks": {
"ok": true,
"looks": [
{
"id": "mix-your-own",
"name": "Mix your own",
"count": 3,
"versions": {
"1": 3
}
},
{
"id": "aurel-editorial",
"name": "Aurel Pink",
"count": 1,
"versions": {
"1": 1
}
},
{
"id": "marquee",
"name": "Marquee",
"count": 1,
"versions": {
"1": 1
}
},
{
"id": "",
"name": "",
"count": 7,
"versions": {}
}
],
"mixes": {
"count": 3,
"feel": [
{
"id": "calm",
"count": 2
},
{
"id": "bold",
"count": 1
}
],
"colour": [
{
"id": "forest",
"count": 2
},
{
"id": "clay",
"count": 1
}
],
"opening": [
{
"id": "photo",
"count": 2
},
{
"id": "beside",
"count": 1
}
]
},
"templates": [
{
"id": "aurel",
"count": 1
},
{
"id": "marquee",
"count": 1
},
{
"id": "",
"count": 10
}
],
"shops": 12,
"waiting": 0,
"withSamples": 1,
"welcome": {
"picked": 0,
"skipped": 0
},
"wearers": [
{
"shopId": "marchmount",
"pressName": "Marchmount Bread",
"starter": "marquee",
"version": 1,
"samples": 0
},
{
"shopId": "carlaw",
"pressName": "Carlaw Ceramics",
"starter": "aurel-editorial",
"version": 1,
"samples": 1
}
],
"unread": []
},
"GET /control/marketing": {
"ok": true,
"growth": {
"days": 90,
"countedSince": "2026-10-09",
"steps": [
{
"id": "saw",
"words": "Saw the website",
"count": 1486
},
{
"id": "asked",
"words": "Asked to join",
"count": 19
},
{
"id": "made",
"words": "Made a shop",
"count": 9
},
{
"id": "open",
"words": "Opened",
"count": 7
},
{
"id": "sold",
"words": "First sale",
"count": 6
}
],
"found": [
{
"id": "campaign",
"words": "One of your campaigns",
"visits": 306,
"people": 5,
"shops": 2
},
{
"id": "invite",
"words": "Another shop’s invite",
"visits": 119,
"people": 2,
"shops": 2
},
{
"id": "google",
"words": "Google",
"visits": 354,
"people": 0,
"shops": 0
},
{
"id": "typed",
"words": "Typed the address",
"visits": 238,
"people": 0,
"shops": 0
},
{
"id": "instagram",
"words": "Instagram",
"visits": 234,
"people": 0,
"shops": 0
},
{
"id": "link",
"words": "A link on another website",
"visits": 118,
"people": 0,
"shops": 0
},
{
"id": "search",
"words": "Another search page",
"visits": 117,
"people": 0,
"shops": 0
}
],
"joined": [
"2025-11-03T15:00:00.000Z",
"2026-08-19T15:00:00.000Z",
"2026-09-23T15:00:00.000Z",
"2026-10-06T15:00:00.000Z",
"2026-10-15T15:00:00.000Z",
"2026-10-21T15:00:00.000Z",
"2026-11-02T15:00:00.000Z",
"2026-11-14T15:00:00.000Z",
"2026-12-16T15:00:00.000Z",
"2026-12-17T15:00:00.000Z",
"2026-12-19T15:00:00.000Z",
"2026-12-28T15:00:00.000Z"
],
"goal": 50,
"currency": "CAD",
"feeCents": 500,
"unread": []
},
"site": "https://platform.example",
"campaigns": [
{
"id": "newsletter",
"line": "Pick a website, add what you sell and open. Free for 14 days, no card needed.",
"until": null,
"limitCents": 0,
"spent": [
{
"id": "letter",
"cents": 6000,
"on": "2026-12-19"
}
],
"perDayCents": 0,
"perDaySince": null,
"state": "running",
"toldAt": null,
"placeOther": "",
"createdAt": "2026-12-19T15:00:00.000Z",
"by": "admin@example.com",
"title": "The Tuesday craft newsletter",
"place": "newsletter",
"audience": "art",
"starter": "starter-gallery",
"style": "linen",
"headline": "A shop for your prints, open today",
"link": "https://platform.example/go/newsletter",
"running": true,
"pressed": 51,
"days": {
"2026-12-19": 31,
"2026-12-20": 12,
"2026-12-21": 5,
"2026-12-22": 2,
"2026-12-23": 1
},
"asked": 1,
"shops": 0,
"opened": 0,
"waiting": [],
"spentCents": 6000
},
{
"id": "potters",
"line": "Pick a website, add what you sell and open. Free for 14 days, no card needed.",
"until": null,
"limitCents": 15000,
"spent": [],
"perDayCents": 500,
"perDaySince": "2026-12-10",
"state": "running",
"toldAt": null,
"placeOther": "",
"createdAt": "2026-12-10T15:00:00.000Z",
"by": "admin@example.com",
"title": "Potters on Instagram",
"place": "instagram",
"audience": "makers",
"starter": "juniper-slow-season",
"style": "sage",
"headline": "A shop for what you make, open today",
"link": "https://platform.example/go/potters",
"running": true,
"pressed": 181,
"days": {
"2026-12-10": 4,
"2026-12-11": 9,
"2026-12-12": 14,
"2026-12-13": 11,
"2026-12-14": 8,
"2026-12-15": 12,
"2026-12-16": 16,
"2026-12-17": 10,
"2026-12-18": 7,
"2026-12-19": 9,
"2026-12-20": 13,
"2026-12-21": 11,
"2026-12-22": 8,
"2026-12-23": 6,
"2026-12-24": 9,
"2026-12-25": 12,
"2026-12-26": 10,
"2026-12-27": 7,
"2026-12-28": 5
},
"asked": 2,
"shops": 0,
"opened": 0,
"waiting": [],
"spentCents": 9500
},
{
"id": "market",
"line": "Pick a website, add what you sell and open. Free for 14 days, no card needed.",
"until": null,
"limitCents": 0,
"spent": [
{
"id": "flyers",
"cents": 3800,
"on": "2026-12-01"
}
],
"perDayCents": 0,
"perDaySince": null,
"state": "running",
"toldAt": null,
"placeOther": "",
"createdAt": "2026-12-02T15:00:00.000Z",
"by": "admin@example.com",
"title": "The makers’ market flyer",
"place": "flyer",
"audience": "home",
"starter": "starter-commission",
"style": "walnut",
"headline": "Sell between markets, too",
"trialDays": 60,
"link": "https://platform.example/go/market",
"running": true,
"pressed": 59,
"days": {
"2026-12-02": 21,
"2026-12-03": 13,
"2026-12-04": 4,
"2026-12-05": 2,
"2026-12-06": 0,
"2026-12-07": 1,
"2026-12-08": 6,
"2026-12-09": 9,
"2026-12-10": 3
},
"asked": 2,
"shops": 2,
"opened": 0,
"waiting": [
"paper-wasp",
"marchmount"
],
"spentCents": 3800
},
{
"id": "summer-fair",
"line": "Pick a website, add what you sell and open. Free for 14 days, no card needed.",
"until": null,
"limitCents": 0,
"spent": [
{
"id": "cards",
"cents": 2400,
"on": "2026-10-11"
}
],
"perDayCents": 0,
"perDaySince": null,
"state": "stopped",
"toldAt": null,
"placeOther": "",
"createdAt": "2026-10-11T15:00:00.000Z",
"by": "admin@example.com",
"title": "Summer fair cards",
"place": "market",
"audience": "clothes",
"starter": "aurel-editorial",
"style": "sand",
"headline": "A shop for your clothes, open today",
"link": "https://platform.example/go/summer-fair",
"running": false,
"pressed": 15,
"days": {
"2026-10-11": 8,
"2026-10-12": 5,
"2026-10-13": 2
},
"asked": 0,
"shops": 0,
"opened": 0,
"waiting": [],
"spentCents": 2400
}
],
"spentLately": 21700,
"starters": [
{
"id": "juniper-slow-season",
"name": "Slow Season",
"styles": [
{
"id": "terracotta",
"name": "Turquoise"
},
{
"id": "sage",
"name": "Pink"
},
{
"id": "night",
"name": "Dark"
},
{
"id": "ochre",
"name": "Orange"
}
]
},
{
"id": "juniper-catalogue",
"name": "Catalogue",
"styles": [
{
"id": "acid",
"name": "Orange"
},
{
"id": "blueprint",
"name": "Blue"
},
{
"id": "night",
"name": "Navy"
},
{
"id": "crimson",
"name": "Red"
}
]
},
{
"id": "aurel-editorial",
"name": "Aurel",
"styles": [
{
"id": "cobalt",
"name": "Amber"
},
{
"id": "sand",
"name": "Pink"
},
{
"id": "night",
"name": "Black"
},
{
"id": "oxblood",
"name": "Blue"
}
]
},
{
"id": "starter-gallery",
"name": "Gallery",
"styles": [
{
"id": "linen",
"name": "White"
},
{
"id": "stone",
"name": "Grey"
},
{
"id": "night",
"name": "Black"
},
{
"id": "slate",
"name": "Moss"
}
]
},
{
"id": "starter-warehouse",
"name": "Warehouse",
"styles": [
{
"id": "signal",
"name": "Brick"
},
{
"id": "cobalt",
"name": "Blue"
},
{
"id": "night",
"name": "Black"
},
{
"id": "olive",
"name": "Olive"
}
]
},
{
"id": "starter-larder",
"name": "Larder",
"styles": [
{
"id": "berry",
"name": "Red"
},
{
"id": "harvest",
"name": "Yellow"
},
{
"id": "olive",
"name": "Green"
},
{
"id": "night",
"name": "Black"
}
]
},
{
"id": "starter-salon",
"name": "Salon",
"styles": [
{
"id": "sage",
"name": "Blue"
},
{
"id": "blush",
"name": "Coral"
},
{
"id": "night",
"name": "Black"
},
{
"id": "dusk",
"name": "Green"
}
]
},
{
"id": "starter-workshop",
"name": "Workshop",
"styles": [
{
"id": "sunny",
"name": "Yellow"
},
{
"id": "mint",
"name": "Blue"
},
{
"id": "night",
"name": "Blackboard"
},
{
"id": "cobalt",
"name": "Red clay"
}
]
},
{
"id": "starter-commission",
"name": "Commission",
"styles": [
{
"id": "walnut",
"name": "Green"
},
{
"id": "espresso",
"name": "Charcoal"
},
{
"id": "chalk",
"name": "White"
},
{
"id": "cedar",
"name": "Rust"
}
]
}
],
"trialDays": 14,
"stories": [
{
"shopId": "fieldnote",
"name": "Fieldnote Goods",
"website": {
"starter": "starter-warehouse",
"style": "signal"
},
"picture": "/n/site?s=fieldnote&p=20261216150000",
"state": "asked",
"words": "",
"person": "",
"place": "",
"askedAt": "2026-12-25T15:00:00.000Z",
"answeredAt": null,
"onSite": false
},
{
"shopId": "marchmount",
"name": "Marchmount Bread",
"website": {
"starter": "starter-larder",
"style": "harvest"
},
"picture": "/n/site?s=marchmount&p=20261226150000",
"state": "yes",
"words": "I opened on a Sunday and sold out of the first batch by Wednesday.",
"person": "Kit",
"place": "Halifax",
"askedAt": "2026-12-16T15:00:00.000Z",
"answeredAt": "2026-12-19T15:00:00.000Z",
"onSite": true
}
],
"worthAsking": [
{
"shopId": "northline",
"name": "Northline Outfitters",
"website": {
"starter": "starter-expedition",
"style": "harbour"
},
"owner": "Noor",
"orders": 249,
"first": "2026-10-07"
},
{
"shopId": "alder-hair",
"name": "Alder Hair Room",
"website": {
"starter": "starter-salon",
"style": "sage"
},
"owner": "Ines",
"orders": 177,
"first": "2026-10-07"
},
{
"shopId": "ridgeway-denim",
"name": "Ridgeway Denim",
"website": {
"starter": "starter-wardrobe",
"style": "bone"
},
"owner": "Theo",
"orders": 71,
"first": "2026-10-26"
},
{
"shopId": "small-hours",
"name": "Small Hours Prints",
"website": {
"starter": "starter-gallery",
"style": "linen"
},
"owner": "Mina",
"orders": 34,
"first": "2026-11-16"
},
{
"shopId": "carlaw",
"name": "Carlaw Ceramics",
"website": {
"starter": "starter-homeware",
"style": "wine"
},
"owner": "Lou",
"orders": 8,
"first": "2026-11-21"
},
{
"shopId": "lisgar",
"name": "Lisgar Beauty",
"website": {
"starter": "starter-ritual",
"style": "apricot"
},
"owner": "Ada",
"orders": 1,
"first": "2026-12-26"
},
{
"shopId": "goldhawk",
"name": "Goldhawk Upholstery",
"website": {
"starter": "starter-commission",
"style": "cedar"
},
"owner": "Sam",
"orders": 1,
"first": "2026-12-27"
}
],
"people": [
{
"id": "walkreach0",
"kind": "newsletter",
"kindOther": "",
"name": "The Studio Letter",
"note": "Goes to 4,000 makers on Fridays. Ask what a line costs.",
"step": "write",
"remindOn": null,
"campaign": null,
"savedAt": "2026-12-27T15:00:00.000Z",
"by": "admin@example.com"
},
{
"id": "walkreach1",
"kind": "podcast",
"kindOther": "",
"name": "Kiln Talk",
"note": "They read out one small shop each week.",
"step": "write",
"remindOn": "2027-01-03",
"campaign": null,
"savedAt": "2026-12-26T15:00:00.000Z",
"by": "admin@example.com"
},
{
"id": "walkreach2",
"kind": "market",
"kindOther": "",
"name": "Winter Makers’ Market",
"note": "Asked for a table and cards in the bags.",
"step": "written",
"remindOn": "2026-12-28",
"campaign": null,
"savedAt": "2026-12-25T15:00:00.000Z",
"by": "admin@example.com"
},
{
"id": "walkreach3",
"kind": "teacher",
"kindOther": "",
"name": "Night school pottery class",
"note": "Sent the page, no answer yet.",
"step": "written",
"remindOn": "2027-01-01",
"campaign": null,
"savedAt": "2026-12-24T15:00:00.000Z",
"by": "admin@example.com"
},
{
"id": "walkreach4",
"kind": "creator",
"kindOther": "",
"name": "A weaver with a following",
"note": "Will show how she set up her shop.",
"step": "yes",
"remindOn": null,
"campaign": "potters",
"savedAt": "2026-12-23T15:00:00.000Z",
"by": "admin@example.com"
},
{
"id": "walkreach5",
"kind": "market",
"kindOther": "",
"name": "The makers’ market",
"note": "Has flyers by the till.",
"step": "brought",
"remindOn": null,
"campaign": "market",
"savedAt": "2026-12-22T15:00:00.000Z",
"by": "admin@example.com"
}
],
"canEmail": true
},
"GET /control/marketing-features": {
"ok": true,
"shops": 14,
"tools": {
"groups": [
"Marchmount Bread"
],
"reminders": [
"Marchmount Bread"
],
"welcome": [
"Carlaw Ceramics"
],
"links": [
"Marchmount Bread"
],
"linkpage": [
"Marchmount Bread"
]
},
"channels": [
{
"name": "Google",
"added": [],
"ads": 0
},
{
"name": "Facebook & Instagram",
"added": [],
"ads": 0
},
{
"name": "Pinterest",
"added": [],
"ads": 0
},
{
"name": "TikTok",
"added": [],
"ads": 0
},
{
"name": "Snapchat",
"added": [],
"ads": 0
},
{
"name": "Reddit",
"added": [],
"ads": 0
},
{
"name": "Microsoft Bing",
"added": [],
"ads": 0
}
],
"unread": [],
"ads": [
{
"shopId": "carlaw",
"placeName": "Pinterest",
"adId": "walklanternads",
"place": "pinterest",
"name": "New arrivals",
"products": [
{
"id": "p1",
"title": "A book"
}
],
"words": "",
"audience": "new",
"country": "CA",
"daily": 10,
"total": 56,
"currency": "CAD",
"start": "2026-12-19",
"end": "2027-01-02",
"status": "on",
"pausedBy": null,
"daysLeft": 6,
"problem": "lost",
"stillRunning": false,
"days": {
"2026-12-23": {
"spent": 7.5,
"clicks": 6,
"shown": 700
}
},
"spent": 7.5,
"clicks": 6,
"shown": 700,
"figuresAt": "2026-12-28T15:00:00.000Z",
"atHome": "https://ads.pinterest.com",
"createdAt": "2026-12-19T15:00:00.000Z",
"pressName": "Carlaw Ceramics"
},
{
"shopId": "marchmount",
"placeName": "Pinterest",
"adId": "walkgiftsads",
"place": "pinterest",
"name": "Gifts under 40",
"products": [
{
"id": "p1",
"title": "A book"
}
],
"words": "",
"audience": "new",
"country": "CA",
"daily": 10,
"total": 70,
"currency": "CAD",
"start": "2026-12-19",
"end": "2027-01-02",
"status": "paused",
"pausedBy": "soldout",
"daysLeft": 6,
"problem": null,
"stillRunning": false,
"days": {
"2026-12-24": {
"spent": 12.4,
"clicks": 9,
"shown": 1240
}
},
"spent": 12.4,
"clicks": 9,
"shown": 1240,
"figuresAt": "2026-12-28T15:00:00.000Z",
"atHome": "https://ads.pinterest.com",
"createdAt": "2026-12-19T15:00:00.000Z",
"pressName": "Marchmount Bread"
},
{
"shopId": "marchmount",
"placeName": "Google",
"adId": "walkwinterads",
"place": "google",
"name": "Winter picks",
"products": [
{
"id": "p1",
"title": "A book"
}
],
"words": "",
"audience": "looking",
"country": "CA",
"daily": 10,
"total": 140,
"currency": "CAD",
"start": "2026-12-19",
"end": "2027-01-02",
"status": "on",
"pausedBy": null,
"daysLeft": 6,
"problem": null,
"stillRunning": false,
"days": {
"2026-12-25": {
"spent": 9.8,
"clicks": 21,
"shown": 830
},
"2026-12-26": {
"spent": 10,
"clicks": 24,
"shown": 910
}
},
"spent": 19.8,
"clicks": 45,
"shown": 1740,
"figuresAt": "2026-12-28T15:00:00.000Z",
"atHome": "https://ads.google.com",
"createdAt": "2026-12-19T15:00:00.000Z",
"pressName": "Marchmount Bread"
}
]
},
"GET /control/messages": {
"ok": true,
"reach": {
"all": 14,
"products": 14,
"services": 1,
"tests": 2
},
"messages": [
{
"id": "msg-walk-deposits",
"words": "Ask for part of the price when someone books. It’s in Bookings, under each service.",
"level": "info",
"audience": {
"all": true
},
"startsAt": "2026-12-19T15:00:00.000Z",
"endsAt": "2026-12-26T15:00:00.000Z",
"by": "admin@example.com",
"reason": "",
"createdAt": "2026-12-19T15:00:00.000Z",
"endedAt": null,
"emailed": {},
"card": {
"kind": "news",
"title": "Bookings can take a deposit",
"picture": "data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20160%20120%22%20width%3D%22160%22%20height%3D%22120%22%3E%3Cg%20transform%3D%22translate(10%2010)%22%3E%3Crect%20fill%3D%22%23ffffff%22%20x%3D%220%22%20y%3D%220%22%20width%3D%2231%22%20height%3D%2230%22%20rx%3D%229%22%2F%3E%3Crect%20fill%3D%22%23ffffff%22%20x%3D%2236%22%20y%3D%220%22%20width%3D%2231%22%20height%3D%2230%22%20rx%3D%229%22%2F%3E%3Crect%20fill%3D%22%23ffffff%22%20x%3D%2272%22%20y%3D%220%22%20width%3D%2231%22%20height%3D%2230%22%20rx%3D%229%22%2F%3E%3Crect%20fill%3D%22%23ffcca2%22%20x%3D%22108%22%20y%3D%220%22%20width%3D%2231%22%20height%3D%2230%22%20rx%3D%229%22%2F%3E%3Crect%20fill%3D%22%23ffffff%22%20x%3D%220%22%20y%3D%2235%22%20width%3D%2231%22%20height%3D%2230%22%20rx%3D%229%22%2F%3E%3Crect%20fill%3D%22%23ffffff%22%20x%3D%2236%22%20y%3D%2235%22%20width%3D%2231%22%20height%3D%2230%22%20rx%3D%229%22%2F%3E%3Crect%20fill%3D%22%231f1e1b%22%20x%3D%2272%22%20y%3D%2235%22%20width%3D%2231%22%20height%3D%2230%22%20rx%3D%229%22%2F%3E%3Crect%20fill%3D%22%23ffffff%22%20x%3D%22108%22%20y%3D%2235%22%20width%3D%2231%22%20height%3D%2230%22%20rx%3D%229%22%2F%3E%3Crect%20fill%3D%22%23ffffff%22%20x%3D%220%22%20y%3D%2270%22%20width%3D%2231%22%20height%3D%2230%22%20rx%3D%229%22%2F%3E%3Crect%20fill%3D%22%23ffcca2%22%20x%3D%2236%22%20y%3D%2270%22%20width%3D%2231%22%20height%3D%2230%22%20rx%3D%229%22%2F%3E%3Crect%20fill%3D%22%23ffffff%22%20x%3D%2272%22%20y%3D%2270%22%20width%3D%2231%22%20height%3D%2230%22%20rx%3D%229%22%2F%3E%3Crect%20fill%3D%22%23ffffff%22%20x%3D%22108%22%20y%3D%2270%22%20width%3D%2231%22%20height%3D%2230%22%20rx%3D%229%22%2F%3E%3Cpath%20fill%3D%22none%22%20stroke%3D%22%23f0c7f9%22%20stroke-width%3D%225%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20d%3D%22M80%2050l5%205%209-10%22%2F%3E%3C%2Fg%3E%3C%2Fsvg%3E",
"tint": "lilac",
"button": {
"words": "Try it",
"tab": "bookings"
}
},
"state": "ended",
"reaches": 14,
"seen": 4,
"pressed": 2,
"closed": 0
},
{
"id": "msg-walk-emails",
"words": "Parcels that go out together now send one email, not one each.",
"level": "info",
"audience": {
"all": true
},
"startsAt": "2026-12-07T15:00:00.000Z",
"endsAt": "2026-12-14T15:00:00.000Z",
"by": "admin@example.com",
"reason": "",
"createdAt": "2026-12-07T15:00:00.000Z",
"endedAt": null,
"emailed": {},
"card": {
"kind": "news",
"title": "Quieter emails to shoppers",
"picture": "data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20160%20120%22%20width%3D%22160%22%20height%3D%22120%22%3E%3Cg%20transform%3D%22translate(10%2010)%22%3E%3Crect%20fill%3D%22%23ffffff%22%20x%3D%220%22%20y%3D%2216%22%20width%3D%2284%22%20height%3D%2284%22%20rx%3D%2214%22%2F%3E%3Crect%20fill%3D%22%231f1e1b%22%20x%3D%2234%22%20y%3D%2216%22%20width%3D%2216%22%20height%3D%2240%22%20rx%3D%220%22%2F%3E%3Crect%20fill%3D%22%231f1e1b%22%20x%3D%2212%22%20y%3D%2280%22%20width%3D%2224%22%20height%3D%227%22%20rx%3D%223.5%22%2F%3E%3Crect%20fill%3D%22%23f0c7f9%22%20x%3D%2290%22%20y%3D%2250%22%20width%3D%2250%22%20height%3D%2250%22%20rx%3D%2212%22%2F%3E%3Crect%20fill%3D%22%231f1e1b%22%20x%3D%22110%22%20y%3D%2250%22%20width%3D%2210%22%20height%3D%2223%22%20rx%3D%220%22%2F%3E%3Crect%20fill%3D%22%231f1e1b%22%20x%3D%2290%22%20y%3D%220%22%20width%3D%2250%22%20height%3D%2244%22%20rx%3D%2212%22%2F%3E%3Cpath%20fill%3D%22none%22%20stroke%3D%22%23ffcca2%22%20stroke-width%3D%225%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20d%3D%22M105%2022l7%207%2013-14%22%2F%3E%3C%2Fg%3E%3C%2Fsvg%3E",
"tint": "apricot"
},
"state": "ended",
"reaches": 14,
"seen": 3,
"pressed": 0,
"closed": 0
}
],
"places": [
{
"id": "catalog",
"words": "Products"
},
{
"id": "orders",
"words": "Orders"
},
{
"id": "design",
"words": "Online store"
},
{
"id": "customers",
"words": "Customers"
},
{
"id": "bookings",
"words": "Bookings"
},
{
"id": "giftCards",
"words": "Gift cards"
},
{
"id": "discounts",
"words": "Discounts"
},
{
"id": "newsletter",
"words": "Newsletter"
},
{
"id": "searchCheck",
"words": "SEO"
},
{
"id": "collections",
"words": "Collections"
},
{
"id": "reviews",
"words": "Reviews"
},
{
"id": "analytics",
"words": "Analytics"
},
{
"id": "helper",
"words": "Helper"
},
{
"id": "help",
"words": "Help"
}
],
"notices": [],
"maxWords": 400,
"maxDays": 60
},
"GET /control/money-month": {
"ok": true,
"currency": "CAD",
"billed": 4840,
"running": 1340,
"kept": 3500,
"unpaid": 808,
"shops": [
{
"shopId": "fieldnote",
"name": "Fieldnote Goods",
"website": {
"starter": "starter-warehouse",
"style": "signal"
},
"currency": "CAD",
"pays": 1120,
"costs": 620,
"keeps": 500,
"unpaid": false
},
{
"shopId": "marchmount",
"name": "Marchmount Bread",
"website": {
"starter": "starter-larder",
"style": "harvest"
},
"currency": "CAD",
"pays": 912,
"costs": 412,
"keeps": 500,
"unpaid": false
},
{
"shopId": "carlaw",
"name": "Carlaw Ceramics",
"website": {
"starter": "starter-homeware",
"style": "wine"
},
"currency": "CAD",
"pays": 808,
"costs": 308,
"keeps": 500,
"unpaid": true
},
{
"shopId": "alder-hair",
"name": "Alder Hair Room",
"website": {
"starter": "starter-salon",
"style": "sage"
},
"currency": "CAD",
"pays": 500,
"costs": 0,
"keeps": 500,
"unpaid": false
},
{
"shopId": "northline",
"name": "Northline Outfitters",
"website": {
"starter": "starter-expedition",
"style": "harbour"
},
"currency": "CAD",
"pays": 500,
"costs": 0,
"keeps": 500,
"unpaid": false
},
{
"shopId": "ridgeway-denim",
"name": "Ridgeway Denim",
"website": {
"starter": "starter-wardrobe",
"style": "bone"
},
"currency": "CAD",
"pays": 500,
"costs": 0,
"keeps": 500,
"unpaid": false
},
{
"shopId": "small-hours",
"name": "Small Hours Prints",
"website": {
"starter": "starter-gallery",
"style": "linen"
},
"currency": "CAD",
"pays": 500,
"costs": 0,
"keeps": 500,
"unpaid": false
}
],
"others": {},
"trials": 3
},
"GET /control/morning": {
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"troubles": [
{
"kind": "emails",
"shopId": "driftwood"
},
{
"kind": "quiet",
"shopId": "carlaw"
},
{
"kind": "slow",
"shopId": "marchmount"
}
],
"shops": [
{
"shopId": "driftwood",
"name": "Driftwood Prints",
"testShop": false,
"paused": false,
"lastSale": "2026-12-27T10:12:00.000Z",
"usual": null,
"lastEmail": "2026-12-27T10:12:00.000Z",
"stuck": {
"n": 3,
"since": "2026-12-27T22:12:00.000Z",
"kinds": {
"orderConfirmed": 2,
"shipped": 1
},
"gaveUp": 2
},
"backupAt": "2026-12-28T08:08:09.600Z",
"backupLate": false,
"quiet": false,
"speed": 2.4,
"slow": false
},
{
"shopId": "carlaw",
"name": "Carlaw Ceramics",
"testShop": false,
"paused": false,
"lastSale": "2026-12-19T15:00:00.000Z",
"usual": 1.6,
"lastEmail": "2026-12-19T15:00:00.000Z",
"stuck": null,
"backupAt": "2026-12-28T08:05:16.800Z",
"backupLate": false,
"quiet": true,
"speed": 2.1,
"slow": false
},
{
"shopId": "marchmount",
"name": "Marchmount Bread",
"testShop": false,
"paused": false,
"lastSale": "2026-12-28T14:31:12.000Z",
"usual": 1.6,
"lastEmail": "2026-12-28T14:31:12.000Z",
"stuck": null,
"backupAt": "2026-12-28T08:02:24.000Z",
"backupLate": false,
"quiet": false,
"speed": 5.8,
"slow": true
},
{
"shopId": "lisgar",
"name": "Lisgar Beauty",
"testShop": false,
"paused": false,
"lastSale": "2026-12-28T07:48:00.000Z",
"usual": null,
"lastEmail": "2026-12-28T07:48:00.000Z",
"stuck": null,
"backupAt": "2026-12-28T07:48:00.000Z",
"backupLate": false,
"quiet": false,
"speed": 3.1,
"slow": false
},
{
"shopId": "fieldnote",
"name": "Fieldnote Goods",
"testShop": false,
"paused": true,
"lastSale": "2026-12-28T03:00:00.000Z",
"usual": 1.3,
"lastEmail": "2026-12-27T15:00:00.000Z",
"stuck": null,
"backupAt": "2026-12-28T07:53:45.600Z",
"backupLate": false,
"quiet": false,
"speed": 2.2,
"slow": false
},
{
"shopId": "paper-wasp",
"name": "Paper Wasp Goods",
"testShop": false,
"paused": true,
"lastSale": null,
"usual": null,
"lastEmail": null,
"stuck": null,
"backupAt": "2026-12-28T07:50:52.800Z",
"backupLate": false,
"quiet": false,
"speed": null,
"slow": false
},
{
"shopId": "test-goods",
"name": "Test Goods",
"testShop": true,
"paused": false,
"lastSale": null,
"usual": null,
"lastEmail": null,
"stuck": null,
"backupAt": "2026-12-28T07:59:31.200Z",
"backupLate": false,
"quiet": false,
"speed": null,
"slow": false
},
{
"shopId": "lmb-test-shop",
"name": "Test Press",
"testShop": true,
"paused": false,
"lastSale": null,
"usual": null,
"lastEmail": null,
"stuck": null,
"backupAt": "2026-12-28T07:56:38.400Z",
"backupLate": false,
"quiet": false,
"speed": null,
"slow": false
}
]
},
"GET /control/neighbours": {
"ok": true,
"checkedAt": "2026-12-28T15:00:00.000Z",
"services": [
{
"id": "stripe",
"name": "Stripe",
"page": "https://www.stripestatus.com",
"level": "warn",
"says": "Slow card payments in North America",
"since": "2026-12-28T14:12:00.000Z"
},
{
"id": "google",
"name": "Google",
"page": "https://status.cloud.google.com",
"level": "good",
"says": null,
"since": null
},
{
"id": "github",
"name": "GitHub",
"page": "https://www.githubstatus.com",
"level": "good",
"says": null,
"since": null
}
]
},
"GET /control/next-update": {
"ok": true,
"atOnce": false,
"test": {
"version": "1.2.146-g9ad3f1c02b67",
"at": "2026-12-28T05:50:00.000Z",
"passed": true,
"waiting": null,
"error": null
},
"live": {
"version": "1.2.131-g7c0e55b1d3f8",
"at": "2026-12-19T15:26:00.000Z"
},
"fresh": true,
"behind": false,
"notes": [
{
"id": "home-list",
"date": "2026-12-28",
"title": "Home opens on one list of what to do"
},
{
"id": "ask-helper",
"date": "2026-12-27",
"title": "Ask for something in your own words"
},
{
"id": "faster-photos",
"date": "2026-12-26",
"title": "Product photos load faster"
},
{
"id": "tax-spacing",
"date": "2026-12-25",
"title": "Sales tax cards are evenly spaced"
}
],
"notesKnown": true,
"testShops": 2,
"shops": 12,
"askedBefore": false,
"requestId": null,
"sending": null,
"canSend": true,
"why": null,
"before": {
"version": "1.2.118-g41b7d02e9a51",
"at": "2026-12-12T15:26:00.000Z"
},
"canGoBack": true,
"paused": null,
"quiet": null
},
"GET /control/opening-doctor": {
"ok": true,
"healthy": false,
"checks": [
{
"id": "shared-project",
"ok": false,
"severity": "block",
"summary": "New shops can't be made yet: the server hasn't been told where to put them.",
"fix": "Switch shop making on (ask Claude to do it)."
},
{
"id": "shared-domain",
"ok": false,
"severity": "block",
"summary": "New shops can't get a free web address yet: no address has been picked for them.",
"fix": "Pick the address new shops start on (ask Claude to set it)."
},
{
"id": "jobs-nudge",
"ok": false,
"severity": "warn",
"summary": "Whether a new shop starts right away has not been checked yet.",
"fix": "Ask Claude to check why new shops don't start right away."
},
{
"id": "platform-email",
"ok": true,
"severity": "ok",
"summary": "Colophon's email is set up.",
"fix": "Set the address Colophon sends from (ask Claude to do it)."
},
{
"id": "stuck-signups",
"ok": true,
"severity": "ok",
"summary": "No sign-up is stuck.",
"fix": "Try it again from the list below."
},
{
"id": "stale-locks",
"ok": true,
"severity": "ok",
"summary": "No shop setup was left half-finished.",
"fix": "Try it again from the list below."
}
],
"stuckSignups": [],
"expiredLocks": []
},
"GET /control/payment-trouble": {
"ok": true,
"shops": [
{
"shopId": "paper-wasp",
"pressName": "Paper Wasp Goods",
"ownerEmail": "owner@example.com",
"status": "incomplete",
"state": "Waiting for a first payment",
"open": false,
"since": "2026-12-28T15:00:00.000Z",
"daysSince": 0,
"closesAt": "2027-02-26T15:00:00.000Z",
"daysLeft": 60,
"downloadUntil": "2027-05-27T15:00:00.000Z",
"canRemind": false,
"remindedAt": null,
"noBillingEmail": false
},
{
"shopId": "carlaw",
"pressName": "Carlaw Ceramics",
"ownerEmail": "lou@example.com",
"status": "past_due",
"state": "Payment failing",
"open": true,
"since": "2026-12-28T15:00:00.000Z",
"daysSince": 0,
"closesAt": null,
"daysLeft": null,
"downloadUntil": null,
"canRemind": true,
"remindedAt": null,
"noBillingEmail": false
}
]
},
"GET /control/people": {
"ok": true,
"people": [
{
"email": "owner@example.com",
"name": "Ada Owner",
"since": "2026-11-02T15:00:00.000Z",
"lastAt": "2026-12-28T15:00:00.000Z",
"shops": [
{
"shopId": "lisgar",
"name": "Lisgar Beauty",
"website": {
"starter": "starter-ritual",
"style": "apricot"
},
"role": "owner",
"open": true
},
{
"shopId": "paper-wasp",
"name": "Paper Wasp Goods",
"website": {
"starter": "juniper-catalogue",
"style": "acid"
},
"role": "owner",
"open": true
},
{
"shopId": "fieldnote",
"name": "Fieldnote Goods",
"website": {
"starter": "starter-warehouse",
"style": "signal"
},
"role": "owner",
"open": true
}
],
"is": [
"owner"
]
},
{
"email": "admin@example.com",
"name": "",
"since": "2026-12-28T15:00:00.000Z",
"lastAt": "2026-12-28T15:00:00.000Z",
"shops": [
{
"shopId": "lmb-test-shop",
"name": "Test Press",
"website": null,
"role": "owner",
"open": true,
"test": true
},
{
"shopId": "test-goods",
"name": "Test Goods",
"website": {
"starter": "starter-larder",
"style": "harvest"
},
"role": "owner",
"open": true,
"test": true
}
],
"is": [
"owner"
]
},
{
"email": "kit@example.com",
"name": "Kit Marchmount",
"since": "2026-10-06T15:00:00.000Z",
"lastAt": "2026-12-28T15:00:00.000Z",
"shops": [
{
"shopId": "marchmount",
"name": "Marchmount Bread",
"website": {
"starter": "starter-larder",
"style": "harvest"
},
"role": "owner",
"open": true
}
],
"is": [
"owner"
]
},
{
"email": "lou@example.com",
"name": "Lou Carlaw",
"since": "2026-10-15T15:00:00.000Z",
"lastAt": "2026-12-28T15:00:00.000Z",
"shops": [
{
"shopId": "carlaw",
"name": "Carlaw Ceramics",
"website": {
"starter": "starter-homeware",
"style": "wine"
},
"role": "owner",
"open": true
}
],
"is": [
"owner"
]
},
{
"email": "dee@example.com",
"name": "Dee Lindqvist",
"since": "2026-12-28T15:00:00.000Z",
"lastAt": "2026-12-28T15:00:00.000Z",
"shops": [
{
"shopId": "driftwood",
"name": "Driftwood Prints",
"website": null,
"role": "owner",
"open": true
}
],
"is": [
"owner"
]
},
{
"email": "northline@example.com",
"name": "Noor Haddad",
"since": "2026-08-19T15:00:00.000Z",
"lastAt": "2026-12-28T15:00:00.000Z",
"shops": [
{
"shopId": "northline",
"name": "Northline Outfitters",
"website": {
"starter": "starter-expedition",
"style": "harbour"
},
"role": "owner",
"open": true
}
],
"is": [
"owner"
]
},
{
"email": "alder-hair@example.com",
"name": "Ines Alder",
"since": "2026-09-23T15:00:00.000Z",
"lastAt": "2026-12-28T15:00:00.000Z",
"shops": [
{
"shopId": "alder-hair",
"name": "Alder Hair Room",
"website": {
"starter": "starter-salon",
"style": "sage"
},
"role": "owner",
"open": true
}
],
"is": [
"owner"
]
},
{
"email": "ridgeway-denim@example.com",
"name": "Theo Ridge",
"since": "2026-10-21T15:00:00.000Z",
"lastAt": "2026-12-28T15:00:00.000Z",
"shops": [
{
"shopId": "ridgeway-denim",
"name": "Ridgeway Denim",
"website": {
"starter": "starter-wardrobe",
"style": "bone"
},
"role": "owner",
"open": true
}
],
"is": [
"owner"
]
},
{
"email": "small-hours@example.com",
"name": "Mina Okafor",
"since": "2026-11-14T15:00:00.000Z",
"lastAt": "2026-12-28T15:00:00.000Z",
"shops": [
{
"shopId": "small-hours",
"name": "Small Hours Prints",
"website": {
"starter": "starter-gallery",
"style": "linen"
},
"role": "owner",
"open": true
}
],
"is": [
"owner"
]
},
{
"email": "goldhawk@example.com",
"name": "Sam Goldhawk",
"since": "2026-12-16T15:00:00.000Z",
"lastAt": "2026-12-28T15:00:00.000Z",
"shops": [
{
"shopId": "goldhawk",
"name": "Goldhawk Upholstery",
"website": {
"starter": "starter-commission",
"style": "cedar"
},
"role": "owner",
"open": true
}
],
"is": [
"owner"
]
},
{
"email": "wes@example.com",
"name": "Wes Vesper",
"since": "2026-12-28T15:00:00.000Z",
"lastAt": "2026-12-28T15:00:00.000Z",
"shops": [],
"is": []
},
{
"email": "wren@example.com",
"name": "",
"since": "2026-12-28T15:00:00.000Z",
"lastAt": "2026-12-28T15:00:00.000Z",
"shops": [],
"is": [
"setting-up"
]
},
{
"email": "ivy@example.com",
"name": "",
"since": "2026-12-28T15:00:00.000Z",
"lastAt": "2026-12-28T15:00:00.000Z",
"shops": [],
"is": [
"setting-up"
]
},
{
"email": "stickers@example.com",
"name": "",
"since": "2026-10-28T08:10:00Z",
"lastAt": "2026-10-28T08:10:00Z",
"shops": [],
"is": [
"waiting"
]
},
{
"email": "tees@example.com",
"name": "Jo",
"since": "2026-10-27T19:30:00Z",
"lastAt": "2026-10-27T19:30:00Z",
"shops": [],
"is": [
"waiting"
]
},
{
"email": "chapbooks@example.com",
"name": "Cy",
"since": "2026-10-26T09:30:00Z",
"lastAt": "2026-10-26T09:30:00Z",
"shops": [],
"is": [
"waiting"
]
},
{
"email": "comics@example.com",
"name": "Marco",
"since": "2026-10-25T10:05:00Z",
"lastAt": "2026-10-25T10:05:00Z",
"shops": [],
"is": [
"waiting"
]
},
{
"email": "poems@example.com",
"name": "Priya",
"since": "2026-10-23T16:45:00Z",
"lastAt": "2026-10-23T16:45:00Z",
"shops": [],
"is": [
"waiting"
]
},
{
"email": "linocut@example.com",
"name": "Lou",
"since": "2026-10-21T11:20:00Z",
"lastAt": "2026-10-21T11:20:00Z",
"shops": [],
"is": [
"waiting"
]
},
{
"email": "riso@example.com",
"name": "Rae",
"since": "2026-10-20T15:00:00Z",
"lastAt": "2026-10-20T15:00:00Z",
"shops": [],
"is": [
"waiting"
]
},
{
"email": "lantern@example.com",
"name": "",
"since": "2025-11-03T15:00:00.000Z",
"lastAt": "2025-11-03T15:00:00.000Z",
"shops": [
{
"shopId": "paper-lantern",
"name": "Paper Lantern Toys",
"website": {
"starter": "starter-gallery",
"style": "linen"
},
"role": "owner",
"open": false
}
],
"is": [
"left"
]
}
],
"blocked": []
},
"GET /control/phone-alerts": {
"ok": true,
"publicKey": "sample",
"kinds": {
"checkout": true,
"website": true,
"emails": true,
"update": true,
"people": true,
"autopilot": true,
"backup": false,
"fixed": true
},
"quiet": true,
"phones": [
{
"id": "walk-phone",
"label": "iPhone",
"addedAt": "2026-12-16T15:00:00.000Z"
}
],
"open": [],
"past": [
{
"kind": "website",
"name": "Marchmount Bread",
"at": "2026-12-27T15:00:00.000Z",
"minutes": 24
},
{
"kind": "checkout",
"name": "Lisgar Beauty",
"at": "2026-12-22T15:00:00.000Z",
"minutes": 16
}
]
},
"GET /control/phone-speed": {
"ok": true,
"at": "2026-12-28T10:12:00.000Z",
"fast": 2.5,
"slow": 4,
"shops": [
{
"shopId": "marchmount",
"name": "Marchmount Bread",
"testShop": false,
"site": "https://marchmount.example",
"at": "2026-12-28T10:12:00.000Z",
"seconds": 5.8,
"weight": 2100000,
"photos": [
{
"title": "Rye and seeds",
"bytes": 8200000,
"url": "data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2044%2062%22%3E%3Crect%20width%3D%2244%22%20height%3D%2262%22%20fill%3D%22%23e86a4f%22%2F%3E%3C%2Fsvg%3E"
},
{
"title": "Cinnamon knots",
"bytes": 6400000,
"url": "data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2044%2062%22%3E%3Crect%20width%3D%2244%22%20height%3D%2262%22%20fill%3D%22%2323222b%22%2F%3E%3C%2Fsvg%3E"
},
{
"title": "Plum tart",
"bytes": 5900000,
"url": "data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2044%2062%22%3E%3Crect%20width%3D%2244%22%20height%3D%2262%22%20fill%3D%22%23d9a441%22%2F%3E%3C%2Fsvg%3E"
}
]
},
{
"shopId": "lisgar",
"name": "Lisgar Beauty",
"testShop": false,
"site": "https://lisgar.example",
"at": "2026-12-28T10:12:00.000Z",
"seconds": 3.1,
"weight": 2100000,
"photos": []
},
{
"shopId": "driftwood",
"name": "Driftwood Prints",
"testShop": false,
"site": "https://driftwood.example",
"at": "2026-12-28T10:12:00.000Z",
"seconds": 2.4,
"weight": 2100000,
"photos": []
},
{
"shopId": "fieldnote",
"name": "Fieldnote Goods",
"testShop": false,
"site": "https://fieldnote.example",
"at": "2026-12-28T10:12:00.000Z",
"seconds": 2.2,
"weight": 2100000,
"photos": []
},
{
"shopId": "carlaw",
"name": "Carlaw Ceramics",
"testShop": false,
"site": "https://carlaw.example",
"at": "2026-12-28T10:12:00.000Z",
"seconds": 2.1,
"weight": 2100000,
"photos": []
},
{
"shopId": "alder-hair",
"name": "Alder Hair Room",
"testShop": false
},
{
"shopId": "goldhawk",
"name": "Goldhawk Upholstery",
"testShop": false
},
{
"shopId": "northline",
"name": "Northline Outfitters",
"testShop": false
},
{
"shopId": "ridgeway-denim",
"name": "Ridgeway Denim",
"testShop": false
},
{
"shopId": "small-hours",
"name": "Small Hours Prints",
"testShop": false
},
{
"shopId": "test-goods",
"name": "Test Goods",
"testShop": true
},
{
"shopId": "lmb-test-shop",
"name": "Test Press",
"testShop": true
}
],
"paused": [
"Paper Wasp Goods"
]
},
"GET /control/planned-work": {
"ok": true,
"items": [
{
"id": "4b79e779d7de",
"what": "admin",
"words": "The shop admin may be slow or closed. Shops’ websites and checkout keep working.",
"wordsFr": "L’administration peut être lente ou fermée. Les sites et la caisse des boutiques continuent de fonctionner.",
"note": "",
"startsAt": "2027-01-02T11:00:00.000Z",
"endsAt": "2027-01-02T12:00:00.000Z",
"by": "admin@example.com",
"savedAt": "2026-12-28T15:00:00.000Z",
"told": []
}
],
"shops": 11
},
"GET /control/platform-runs": {
"ok": true,
"atOnce": false,
"keyRanOut": false,
"paused": false,
"versions": [
{
"version": "1.2.131-g7c0e55b1d3f8",
"at": "2026-12-19T15:26:00.000Z",
"title": "Shoppers can add a gift note"
},
{
"version": "1.2.118-g41b7d02e9a51",
"at": "2026-12-12T15:26:00.000Z",
"title": "Fair mode works with no signal"
}
],
"runs": [
{
"id": "platform",
"known": true,
"state": "worked",
"request": null,
"running": null,
"last": {
"id": 1,
"number": 100,
"title": "Merge pull request #1766: speed up the test shops’ update",
"url": "https://github.com/",
"startedAt": "2026-12-28T14:00:00.000Z",
"finishedAt": "2026-12-28T14:06:00.000Z",
"state": "worked"
},
"lastWorked": null
},
{
"id": "test-shops",
"known": true,
"state": "worked",
"request": null,
"running": null,
"last": {
"id": 1,
"number": 100,
"title": "Merge pull request #1766: speed up the test shops’ update",
"url": "https://github.com/",
"startedAt": "2026-12-28T14:00:00.000Z",
"finishedAt": "2026-12-28T14:06:00.000Z",
"state": "worked"
},
"lastWorked": null
},
{
"id": "make-test-shops",
"known": true,
"state": "stopped",
"request": null,
"running": null,
"last": {
"id": 1,
"number": 100,
"title": "Make the test shop",
"url": "https://github.com/",
"startedAt": "2026-12-23T15:00:00.000Z",
"finishedAt": "2026-12-23T15:06:00.000Z",
"state": "stopped"
},
"lastWorked": {
"id": 2,
"number": 99,
"title": "Make the test shop",
"url": "https://github.com/",
"startedAt": "2026-12-16T03:00:00.000Z",
"finishedAt": "2026-12-16T03:06:00.000Z",
"state": "worked"
}
}
]
},
"GET /control/presses": {
"ok": true,
"counts": {
"inSetup": 2,
"readyToOpen": 1,
"signedUpThisWeek": 2,
"opening": 0,
"opened": 0,
"making": 0,
"notOpenYet": 0,
"openToShoppers": 0,
"stuck": 0,
"goingSoon": 0,
"bringingShopOver": 1,
"withProductFile": 0,
"designed": 0
},
"looks": {
"website": [
{
"id": "index",
"count": 1
},
{
"id": "market-stall",
"count": 1
}
],
"admin": [
{
"id": "desk",
"count": 1
},
{
"id": "",
"count": 1
}
]
},
"presses": [
{
"pressId": "press-03a75004dd53",
"pressName": "Wren & Ash Florals",
"ownerEmail": "wren@example.com",
"status": "setup",
"stage": "setup",
"plan": "both",
"sells": "Books",
"country": "CA",
"look": "market-stall",
"adminLook": "desk",
"design": null,
"moving": "yes",
"language": "",
"import": null,
"stillToDo": [],
"guide": {
"done": 3,
"total": 6,
"next": "Bring products over",
"steps": [
{
"id": "plan",
"done": true
},
{
"id": "details",
"done": true
},
{
"id": "books",
"done": false
},
{
"id": "look",
"done": true
},
{
"id": "domain",
"done": false
},
{
"id": "open",
"done": false
}
]
},
"webAddress": null,
"createdAt": "2026-12-28T15:00:00.000Z",
"lastSeenAt": "2026-12-28T15:00:00.000Z",
"idleDays": 0,
"removesOn": "2027-02-26T15:00:00.000Z",
"openedAt": null,
"shopId": null,
"shopStatus": null,
"shopMessage": "",
"warned": {},
"expiredAt": null,
"flag": null
},
{
"pressId": "press-11822399afd3",
"pressName": "",
"ownerEmail": "ivy@example.com",
"status": "setup",
"stage": "setup",
"plan": "both",
"sells": "",
"country": "",
"look": "index",
"adminLook": "",
"design": null,
"moving": "",
"language": "",
"import": null,
"stillToDo": [
"press name",
"country"
],
"guide": {
"done": 2,
"total": 6,
"next": "Shop details",
"steps": [
{
"id": "plan",
"done": true
},
{
"id": "details",
"done": false
},
{
"id": "books",
"done": false
},
{
"id": "look",
"done": true
},
{
"id": "domain",
"done": false
},
{
"id": "open",
"done": false
}
]
},
"webAddress": null,
"createdAt": "2026-12-28T15:00:00.000Z",
"lastSeenAt": "2026-12-28T15:00:00.000Z",
"idleDays": 0,
"removesOn": "2027-02-26T15:00:00.000Z",
"openedAt": null,
"shopId": null,
"shopStatus": null,
"shopMessage": "",
"warned": {},
"expiredAt": null,
"flag": null
}
]
},
"GET /control/pricing-audit": {
"ok": true,
"customFees": [
{
"shopId": "carlaw",
"pressName": "Carlaw Ceramics",
"basisPoints": 0,
"refunded": true,
"next": {
"basisPoints": 50,
"refunded": true,
"from": "2027-01-27T15:00:00.000Z",
"by": "admin@example.com",
"reason": "Carlaw Ceramics sells mostly at markets; half a percent online."
}
}
],
"defaultFee": {
"basisPoints": 0,
"refunded": true
}
},
"GET /control/privacy-requests": {
"ok": true,
"items": [
{
"other": "",
"note": "Could you send me everything you have on me? I’m tidying up my accounts.",
"shopId": null,
"state": "open",
"copiedAt": null,
"erased": null,
"answer": null,
"history": [
{
"at": "2026-12-02T15:00:00.000Z",
"by": "admin@example.com",
"what": "came"
}
],
"id": "walkprivacy1",
"email": "wes@example.com",
"name": "Wes Vesper",
"what": "copy",
"how": "account",
"askedOn": "2026-12-02",
"dueOn": "2027-01-01",
"savedAt": "2026-12-02T15:00:00.000Z",
"shopName": null,
"left": 4
},
{
"other": "",
"note": "Please take me off your list and delete my details.",
"shopId": null,
"state": "open",
"copiedAt": null,
"erased": null,
"answer": null,
"history": [
{
"at": "2026-12-19T15:00:00.000Z",
"by": "admin@example.com",
"what": "came"
}
],
"id": "walkprivacy2",
"email": "comics@example.com",
"name": "Marco",
"what": "delete",
"how": "email",
"askedOn": "2026-12-19",
"dueOn": "2027-01-18",
"savedAt": "2026-12-19T15:00:00.000Z",
"shopName": null,
"left": 21
},
{
"other": "",
"note": "",
"shopId": null,
"state": "open",
"copiedAt": null,
"erased": null,
"answer": null,
"history": [
{
"at": "2026-12-25T15:00:00.000Z",
"by": "admin@example.com",
"what": "came"
}
],
"id": "walkprivacy4",
"email": "ana@example.com",
"name": "",
"what": "stop",
"how": "email",
"askedOn": "2026-12-25",
"dueOn": "2027-01-24",
"savedAt": "2026-12-25T15:00:00.000Z",
"shopName": null,
"left": 27
},
{
"other": "",
"note": "",
"shopId": "lisgar",
"state": "done",
"copiedAt": null,
"erased": null,
"answer": {
"at": "2026-10-23T15:00:00.000Z",
"by": "admin@example.com",
"words": "You bought from Lisgar Beauty, and it decides what is kept about its shoppers. We’ve passed your request on to it.",
"told": true
},
"history": [
{
"at": "2026-10-19T15:00:00.000Z",
"by": "admin@example.com",
"what": "came"
}
],
"id": "walkprivacy3",
"email": "theo@example.com",
"name": "Theo",
"what": "shopper",
"how": "email",
"askedOn": "2026-10-19",
"dueOn": "2026-11-18",
"savedAt": "2026-10-19T15:00:00.000Z",
"shopName": "Lisgar Beauty",
"left": null
}
],
"shops": [
{
"shopId": "alder-hair",
"name": "Alder Hair Room"
},
{
"shopId": "driftwood",
"name": "Driftwood Prints"
},
{
"shopId": "fieldnote",
"name": "Fieldnote Goods"
},
{
"shopId": "goldhawk",
"name": "Goldhawk Upholstery"
},
{
"shopId": "marchmount",
"name": "Marchmount Bread"
},
{
"shopId": "carlaw",
"name": "Carlaw Ceramics"
},
{
"shopId": "lisgar",
"name": "Lisgar Beauty"
},
{
"shopId": "northline",
"name": "Northline Outfitters"
},
{
"shopId": "paper-lantern",
"name": "Paper Lantern Toys"
},
{
"shopId": "paper-wasp",
"name": "Paper Wasp Goods"
},
{
"shopId": "ridgeway-denim",
"name": "Ridgeway Denim"
},
{
"shopId": "small-hours",
"name": "Small Hours Prints"
},
{
"shopId": "test-goods",
"name": "Test Goods"
},
{
"shopId": "lmb-test-shop",
"name": "Test Press"
}
],
"today": "2026-12-28",
"waiting": 3
},
"GET /control/product-features": {
"ok": true,
"totals": {
"shops": 14,
"products": 5,
"withKind": 2,
"collections": 1,
"launches": 1,
"early": 1,
"limits": 1,
"table": 1,
"tags": 1,
"accounts": 0,
"repeats": 0,
"questions": 0,
"trade": 0,
"points": 0,
"countries": 0,
"languages": 0,
"reports": 0,
"birthday": 0,
"till": 0,
"rules": 0,
"banks": 0,
"filters": 1,
"filtersChanged": 1
},
"unread": [],
"filterShops": [
"Marchmount Bread"
]
},
"GET /control/products-for-google": {
"ok": true,
"totals": {
"shops": 14,
"live": 4,
"ready": 0,
"noPhoto": 4,
"photosNotDescribed": 0,
"missingWords": 4,
"keptOff": 0,
"aiAway": 0
},
"unread": []
},
"GET /control/protection": {
"ok": true,
"olderTerms": [],
"sellerMissing": [
{
"shopId": "carlaw",
"pressName": "Carlaw Ceramics",
"missing": [
"address",
"contact"
],
"words": "street address and email or phone",
"at": "2026-12-27T15:00:00.000Z"
}
],
"products": [
{
"shopId": "marchmount",
"pressName": "Marchmount Bread",
"count": 1,
"titles": [
"Replica enamel mug"
]
}
],
"problems": [],
"productCount": 1
},
"GET /control/referrals": {
"ok": true,
"offer": {
"months": 1,
"cents": 0,
"yearlyCap": 12
},
"pairs": [
{
"shopId": "carlaw",
"name": "Carlaw Ceramics",
"fromId": "marchmount",
"from": "Marchmount Bread",
"at": "2026-12-28T15:00:00.000Z",
"state": "paying",
"trialEnd": null,
"payingSince": "2026-12-28T15:00:00.000Z",
"costs": {
"CAD": 1000
},
"paid": {
"CAD": 0
}
},
{
"shopId": "driftwood",
"name": "Driftwood Prints",
"fromId": "marchmount",
"from": "Marchmount Bread",
"at": "2026-12-28T15:00:00.000Z",
"state": "trial",
"trialEnd": "2027-01-11T15:00:00.000Z",
"payingSince": null,
"costs": {},
"paid": {
"CAD": 0
}
}
],
"totals": {
"paying": 1,
"costs": {
"CAD": 1000
},
"paid": {}
}
},
"GET /control/reports": {
"ok": true,
"items": [
{
"other": "",
"page": "https://marchmountbread.example/books/tide-tables",
"name": "Noor Haddad",
"lang": "en",
"decision": "",
"decided": null,
"history": [
{
"at": "2026-12-28T00:36:00.000Z",
"by": "admin@example.com",
"what": "asked"
}
],
"id": "walk-copied",
"kind": "copied",
"shop": "marchmountbread.example",
"shopId": "marchmount",
"words": "The cover of Tide Tables is my linocut. I made it in 2023 and nobody asked me. It's on my own website with the date.",
"email": "noor@example.com",
"at": "2026-12-27T15:00:00.000Z",
"state": "asked",
"shopName": "Marchmount Bread",
"website": {
"starter": "starter-larder",
"style": "harvest"
},
"shopClosed": false,
"before": 0
},
{
"other": "",
"page": "",
"name": "Theo",
"lang": "en",
"decision": "fixed",
"decided": {
"at": "2026-11-14T15:00:00.000Z",
"by": "admin@example.com",
"words": "We spoke to Lisgar Beauty, and it has sent your notebooks again.",
"told": true
},
"history": [],
"id": "walk-order",
"kind": "order",
"shop": "lisgar.example",
"shopId": "lisgar",
"words": "I paid for two notebooks five weeks ago and nothing came. I wrote to them twice. Order 1042.",
"email": "theo@example.com",
"at": "2026-11-10T15:00:00.000Z",
"state": "closed",
"shopName": "Lisgar Beauty",
"website": {
"starter": "starter-ritual",
"style": "apricot"
},
"shopClosed": false,
"before": 0
}
],
"shops": [],
"waiting": 0
},
"GET /control/revenue-intel": {
"ok": true,
"currency": "CAD",
"mrrCents": 4840,
"payingCount": 7,
"trialCount": 3,
"liveCount": 12,
"arpuCents": 691,
"newPaid30d": 0,
"churned30d": 0,
"trialConversionPct": 70,
"totalCostCents": 0,
"grossMarginPct": 100,
"lowMarginShops": [],
"weeklyDigest": {
"income": 4840,
"currency": "CAD",
"live": 12,
"started": [
"Driftwood Prints"
],
"leaving": [],
"waiting": 18,
"lines": [
"Lisgar Beauty: live but has no saved profile",
"Paper Wasp Goods: live but has no saved profile",
"Fieldnote Goods: live but has no saved profile",
"Marchmount Bread: live but has no saved profile",
"Carlaw Ceramics: live but has no saved profile",
"Driftwood Prints: live but has no saved profile",
"Northline Outfitters: live but has no saved profile",
"Alder Hair Room: live but has no saved profile"
]
}
},
"GET /control/running": {
"ok": true,
"checkedAt": "2026-12-28T15:00:00.000Z",
"strips": [
{
"id": "websites",
"name": "Shops’ websites",
"go": "shop/carlaw",
"level": "bad",
"words": "Carlaw Ceramics is down",
"days": [
{
"day": "2026-11-29",
"state": "none"
},
{
"day": "2026-11-30",
"state": "none"
},
{
"day": "2026-12-01",
"state": "good"
},
{
"day": "2026-12-02",
"state": "good"
},
{
"day": "2026-12-03",
"state": "good"
},
{
"day": "2026-12-04",
"state": "good"
},
{
"day": "2026-12-05",
"state": "good"
},
{
"day": "2026-12-06",
"state": "good"
},
{
"day": "2026-12-07",
"state": "good"
},
{
"day": "2026-12-08",
"state": "good"
},
{
"day": "2026-12-09",
"state": "good"
},
{
"day": "2026-12-10",
"state": "good"
},
{
"day": "2026-12-11",
"state": "good"
},
{
"day": "2026-12-12",
"state": "good"
},
{
"day": "2026-12-13",
"state": "good"
},
{
"day": "2026-12-14",
"state": "good"
},
{
"day": "2026-12-15",
"state": "bad",
"who": "Fieldnote Goods"
},
{
"day": "2026-12-16",
"state": "good"
},
{
"day": "2026-12-17",
"state": "good"
},
{
"day": "2026-12-18",
"state": "good"
},
{
"day": "2026-12-19",
"state": "good"
},
{
"day": "2026-12-20",
"state": "good"
},
{
"day": "2026-12-21",
"state": "good"
},
{
"day": "2026-12-22",
"state": "good"
},
{
"day": "2026-12-23",
"state": "good"
},
{
"day": "2026-12-24",
"state": "good"
},
{
"day": "2026-12-25",
"state": "good"
},
{
"day": "2026-12-26",
"state": "good"
},
{
"day": "2026-12-27",
"state": "good"
},
{
"day": "2026-12-28",
"state": "bad",
"who": "Carlaw Ceramics"
}
]
},
{
"id": "checkout",
"name": "Checkout",
"go": "shops",
"level": "good",
"words": "Open right now",
"days": [
{
"day": "2026-11-29",
"state": "none"
},
{
"day": "2026-11-30",
"state": "none"
},
{
"day": "2026-12-01",
"state": "good"
},
{
"day": "2026-12-02",
"state": "good"
},
{
"day": "2026-12-03",
"state": "good"
},
{
"day": "2026-12-04",
"state": "good"
},
{
"day": "2026-12-05",
"state": "good"
},
{
"day": "2026-12-06",
"state": "good"
},
{
"day": "2026-12-07",
"state": "good"
},
{
"day": "2026-12-08",
"state": "good"
},
{
"day": "2026-12-09",
"state": "good"
},
{
"day": "2026-12-10",
"state": "good"
},
{
"day": "2026-12-11",
"state": "good"
},
{
"day": "2026-12-12",
"state": "good"
},
{
"day": "2026-12-13",
"state": "good"
},
{
"day": "2026-12-14",
"state": "good"
},
{
"day": "2026-12-15",
"state": "good"
},
{
"day": "2026-12-16",
"state": "good"
},
{
"day": "2026-12-17",
"state": "good"
},
{
"day": "2026-12-18",
"state": "good"
},
{
"day": "2026-12-19",
"state": "good"
},
{
"day": "2026-12-20",
"state": "good"
},
{
"day": "2026-12-21",
"state": "good"
},
{
"day": "2026-12-22",
"state": "bad",
"who": "Marchmount Bread"
},
{
"day": "2026-12-23",
"state": "good"
},
{
"day": "2026-12-24",
"state": "good"
},
{
"day": "2026-12-25",
"state": "good"
},
{
"day": "2026-12-26",
"state": "good"
},
{
"day": "2026-12-27",
"state": "good"
},
{
"day": "2026-12-28",
"state": "good"
}
]
},
{
"id": "emails",
"name": "Emails",
"go": "deliverability",
"level": "bad",
"words": "Marchmount Bread: newsletter stopped",
"days": [
{
"day": "2026-11-29",
"state": "none"
},
{
"day": "2026-11-30",
"state": "none"
},
{
"day": "2026-12-01",
"state": "good"
},
{
"day": "2026-12-02",
"state": "good"
},
{
"day": "2026-12-03",
"state": "good"
},
{
"day": "2026-12-04",
"state": "good"
},
{
"day": "2026-12-05",
"state": "good"
},
{
"day": "2026-12-06",
"state": "good"
},
{
"day": "2026-12-07",
"state": "good"
},
{
"day": "2026-12-08",
"state": "good"
},
{
"day": "2026-12-09",
"state": "good"
},
{
"day": "2026-12-10",
"state": "good"
},
{
"day": "2026-12-11",
"state": "good"
},
{
"day": "2026-12-12",
"state": "good"
},
{
"day": "2026-12-13",
"state": "good"
},
{
"day": "2026-12-14",
"state": "good"
},
{
"day": "2026-12-15",
"state": "good"
},
{
"day": "2026-12-16",
"state": "good"
},
{
"day": "2026-12-17",
"state": "good"
},
{
"day": "2026-12-18",
"state": "good"
},
{
"day": "2026-12-19",
"state": "good"
},
{
"day": "2026-12-20",
"state": "good"
},
{
"day": "2026-12-21",
"state": "good"
},
{
"day": "2026-12-22",
"state": "good"
},
{
"day": "2026-12-23",
"state": "good"
},
{
"day": "2026-12-24",
"state": "good"
},
{
"day": "2026-12-25",
"state": "good"
},
{
"day": "2026-12-26",
"state": "good"
},
{
"day": "2026-12-27",
"state": "bad",
"who": "Marchmount Bread"
},
{
"day": "2026-12-28",
"state": "bad",
"who": "Marchmount Bread"
}
]
},
{
"id": "backups",
"name": "Backups",
"go": "backups",
"level": "bad",
"words": "Driftwood Prints has no fresh copy",
"days": [
{
"day": "2026-11-29",
"state": "none"
},
{
"day": "2026-11-30",
"state": "none"
},
{
"day": "2026-12-01",
"state": "good"
},
{
"day": "2026-12-02",
"state": "good"
},
{
"day": "2026-12-03",
"state": "good"
},
{
"day": "2026-12-04",
"state": "good"
},
{
"day": "2026-12-05",
"state": "good"
},
{
"day": "2026-12-06",
"state": "good"
},
{
"day": "2026-12-07",
"state": "good"
},
{
"day": "2026-12-08",
"state": "good"
},
{
"day": "2026-12-09",
"state": "bad",
"who": "Driftwood Prints"
},
{
"day": "2026-12-10",
"state": "good"
},
{
"day": "2026-12-11",
"state": "good"
},
{
"day": "2026-12-12",
"state": "good"
},
{
"day": "2026-12-13",
"state": "good"
},
{
"day": "2026-12-14",
"state": "good"
},
{
"day": "2026-12-15",
"state": "good"
},
{
"day": "2026-12-16",
"state": "good"
},
{
"day": "2026-12-17",
"state": "good"
},
{
"day": "2026-12-18",
"state": "good"
},
{
"day": "2026-12-19",
"state": "good"
},
{
"day": "2026-12-20",
"state": "good"
},
{
"day": "2026-12-21",
"state": "good"
},
{
"day": "2026-12-22",
"state": "good"
},
{
"day": "2026-12-23",
"state": "good"
},
{
"day": "2026-12-24",
"state": "good"
},
{
"day": "2026-12-25",
"state": "good"
},
{
"day": "2026-12-26",
"state": "good"
},
{
"day": "2026-12-27",
"state": "good"
},
{
"day": "2026-12-28",
"state": "bad",
"who": "Driftwood Prints"
}
]
},
{
"id": "jobs",
"name": "Daily jobs",
"go": "automatic",
"level": "good",
"words": "12 ran on time",
"days": [
{
"day": "2026-11-29",
"state": "none"
},
{
"day": "2026-11-30",
"state": "none"
},
{
"day": "2026-12-01",
"state": "good"
},
{
"day": "2026-12-02",
"state": "good"
},
{
"day": "2026-12-03",
"state": "good"
},
{
"day": "2026-12-04",
"state": "bad",
"who": "1 job"
},
{
"day": "2026-12-05",
"state": "good"
},
{
"day": "2026-12-06",
"state": "good"
},
{
"day": "2026-12-07",
"state": "good"
},
{
"day": "2026-12-08",
"state": "good"
},
{
"day": "2026-12-09",
"state": "bad",
"who": "1 job"
},
{
"day": "2026-12-10",
"state": "good"
},
{
"day": "2026-12-11",
"state": "good"
},
{
"day": "2026-12-12",
"state": "good"
},
{
"day": "2026-12-13",
"state": "good"
},
{
"day": "2026-12-14",
"state": "good"
},
{
"day": "2026-12-15",
"state": "good"
},
{
"day": "2026-12-16",
"state": "good"
},
{
"day": "2026-12-17",
"state": "good"
},
{
"day": "2026-12-18",
"state": "good"
},
{
"day": "2026-12-19",
"state": "good"
},
{
"day": "2026-12-20",
"state": "good"
},
{
"day": "2026-12-21",
"state": "good"
},
{
"day": "2026-12-22",
"state": "good"
},
{
"day": "2026-12-23",
"state": "good"
},
{
"day": "2026-12-24",
"state": "good"
},
{
"day": "2026-12-25",
"state": "good"
},
{
"day": "2026-12-26",
"state": "good"
},
{
"day": "2026-12-27",
"state": "good"
},
{
"day": "2026-12-28",
"state": "good"
}
]
},
{
"id": "addresses",
"name": "Web addresses",
"go": "domains-watch",
"level": "warn",
"words": "All but one open",
"days": [
{
"day": "2026-11-29",
"state": "none"
},
{
"day": "2026-11-30",
"state": "none"
},
{
"day": "2026-12-01",
"state": "good"
},
{
"day": "2026-12-02",
"state": "good"
},
{
"day": "2026-12-03",
"state": "good"
},
{
"day": "2026-12-04",
"state": "good"
},
{
"day": "2026-12-05",
"state": "good"
},
{
"day": "2026-12-06",
"state": "good"
},
{
"day": "2026-12-07",
"state": "good"
},
{
"day": "2026-12-08",
"state": "good"
},
{
"day": "2026-12-09",
"state": "good"
},
{
"day": "2026-12-10",
"state": "good"
},
{
"day": "2026-12-11",
"state": "good"
},
{
"day": "2026-12-12",
"state": "good"
},
{
"day": "2026-12-13",
"state": "good"
},
{
"day": "2026-12-14",
"state": "good"
},
{
"day": "2026-12-15",
"state": "bad",
"who": "Fieldnote Goods"
},
{
"day": "2026-12-16",
"state": "good"
},
{
"day": "2026-12-17",
"state": "good"
},
{
"day": "2026-12-18",
"state": "good"
},
{
"day": "2026-12-19",
"state": "good"
},
{
"day": "2026-12-20",
"state": "good"
},
{
"day": "2026-12-21",
"state": "good"
},
{
"day": "2026-12-22",
"state": "good"
},
{
"day": "2026-12-23",
"state": "good"
},
{
"day": "2026-12-24",
"state": "good"
},
{
"day": "2026-12-25",
"state": "good"
},
{
"day": "2026-12-26",
"state": "good"
},
{
"day": "2026-12-27",
"state": "good"
},
{
"day": "2026-12-28",
"state": "bad",
"who": "Carlaw Ceramics"
}
]
},
{
"id": "errors",
"name": "Errors",
"go": "errors",
"level": "good",
"words": "2 today, all small",
"days": [
{
"day": "2026-11-29",
"state": "none"
},
{
"day": "2026-11-30",
"state": "none"
},
{
"day": "2026-12-01",
"state": "none"
},
{
"day": "2026-12-02",
"state": "none"
},
{
"day": "2026-12-03",
"state": "none"
},
{
"day": "2026-12-04",
"state": "none"
},
{
"day": "2026-12-05",
"state": "none"
},
{
"day": "2026-12-06",
"state": "none"
},
{
"day": "2026-12-07",
"state": "none"
},
{
"day": "2026-12-08",
"state": "none"
},
{
"day": "2026-12-09",
"state": "none"
},
{
"day": "2026-12-10",
"state": "none"
},
{
"day": "2026-12-11",
"state": "none"
},
{
"day": "2026-12-12",
"state": "none"
},
{
"day": "2026-12-13",
"state": "none"
},
{
"day": "2026-12-14",
"state": "none"
},
{
"day": "2026-12-15",
"state": "none"
},
{
"day": "2026-12-16",
"state": "none"
},
{
"day": "2026-12-17",
"state": "none"
},
{
"day": "2026-12-18",
"state": "none"
},
{
"day": "2026-12-19",
"state": "none"
},
{
"day": "2026-12-20",
"state": "good"
},
{
"day": "2026-12-21",
"state": "good"
},
{
"day": "2026-12-22",
"state": "good"
},
{
"day": "2026-12-23",
"state": "good"
},
{
"day": "2026-12-24",
"state": "good"
},
{
"day": "2026-12-25",
"state": "good"
},
{
"day": "2026-12-26",
"state": "good"
},
{
"day": "2026-12-27",
"state": "good"
},
{
"day": "2026-12-28",
"state": "good"
}
]
},
{
"id": "making",
"name": "New shops",
"go": "signups",
"level": "none",
"words": "Not switched on yet",
"days": [
{
"day": "2026-11-29",
"state": "none"
},
{
"day": "2026-11-30",
"state": "none"
},
{
"day": "2026-12-01",
"state": "good"
},
{
"day": "2026-12-02",
"state": "good"
},
{
"day": "2026-12-03",
"state": "good"
},
{
"day": "2026-12-04",
"state": "good"
},
{
"day": "2026-12-05",
"state": "good"
},
{
"day": "2026-12-06",
"state": "good"
},
{
"day": "2026-12-07",
"state": "good"
},
{
"day": "2026-12-08",
"state": "good"
},
{
"day": "2026-12-09",
"state": "good"
},
{
"day": "2026-12-10",
"state": "good"
},
{
"day": "2026-12-11",
"state": "good"
},
{
"day": "2026-12-12",
"state": "good"
},
{
"day": "2026-12-13",
"state": "good"
},
{
"day": "2026-12-14",
"state": "good"
},
{
"day": "2026-12-15",
"state": "good"
},
{
"day": "2026-12-16",
"state": "good"
},
{
"day": "2026-12-17",
"state": "good"
},
{
"day": "2026-12-18",
"state": "good"
},
{
"day": "2026-12-19",
"state": "good"
},
{
"day": "2026-12-20",
"state": "good"
},
{
"day": "2026-12-21",
"state": "good"
},
{
"day": "2026-12-22",
"state": "good"
},
{
"day": "2026-12-23",
"state": "good"
},
{
"day": "2026-12-24",
"state": "good"
},
{
"day": "2026-12-25",
"state": "good"
},
{
"day": "2026-12-26",
"state": "good"
},
{
"day": "2026-12-27",
"state": "good"
},
{
"day": "2026-12-28",
"state": "good"
}
]
}
],
"line": "3 things need a look. The rest is running."
},
"GET /control/saved-replies": {
"ok": true,
"replies": []
},
"GET /control/search-watch": {
"ok": true,
"at": "2026-12-28T07:48:00.000Z",
"shops": [
{
"shopId": "lisgar",
"pressName": "Lisgar Beauty",
"testShop": false,
"own": false,
"site": "https://lisgar.example",
"at": "2026-12-28T07:48:00.000Z",
"pages": 14,
"products": {
"checked": 3,
"open": 3,
"ready": 3
},
"problems": [
{
"key": "noindex",
"level": "error",
"words": "The home page tells Google to leave it out.",
"since": "2026-12-25T15:00:00.000Z"
},
{
"key": "description",
"level": "warning",
"words": "The home page has no description of its own, so Google writes its own.",
"since": "2026-12-25T15:00:00.000Z"
}
],
"searchConsole": {
"connected": true,
"site": "sc-domain:lisgar.example",
"clicks": 3,
"shown": 210
},
"speed": {
"few": true
}
},
{
"shopId": "fieldnote",
"pressName": "Fieldnote Goods",
"testShop": false,
"own": false,
"site": "https://fieldnote.example",
"at": "2026-12-28T07:48:00.000Z",
"pages": 32,
"products": {
"checked": 3,
"open": 3,
"ready": 3
},
"problems": [
{
"key": "first-words",
"level": "warning",
"words": "The home page still has its starting words on Google.",
"since": "2026-12-08T15:00:00.000Z"
}
],
"searchConsole": {
"connected": false
},
"speed": {
"few": true
}
},
{
"shopId": "paper-wasp",
"pressName": "Paper Wasp Goods",
"testShop": false,
"own": false,
"site": "https://paper-wasp.example",
"at": "2026-12-28T07:48:00.000Z",
"pages": 23,
"products": {
"checked": 3,
"open": 3,
"ready": 0
},
"problems": [
{
"key": "products-thin",
"level": "warning",
"words": "3 of 3 product pages show Google only the shop's name until they load.",
"since": "2026-12-19T15:00:00.000Z"
}
],
"searchConsole": {
"connected": true,
"site": "sc-domain:paper-wasp.example",
"clicks": 18,
"shown": 940
},
"speed": {
"few": true
}
},
{
"shopId": "test-goods",
"pressName": "Test Goods",
"testShop": true,
"own": false,
"site": "https://test-goods.example",
"at": "2026-12-28T07:48:00.000Z",
"pages": 50,
"products": {
"checked": 3,
"open": 3,
"ready": 3
},
"problems": [
{
"key": "visits",
"level": "warning",
"words": "Google brought 64 visits in 28 days, 118 in the 28 before.",
"since": "2026-12-26T15:00:00.000Z"
}
],
"searchConsole": {
"connected": true,
"site": "sc-domain:test-goods.example",
"clicks": 64,
"shown": 3120
},
"speed": {
"rating": "fast",
"lcp": 1800,
"inp": 120,
"cls": 0.02
}
},
{
"shopId": "driftwood",
"pressName": "Driftwood Prints",
"testShop": false,
"own": false,
"site": "https://driftwood.example",
"at": "2026-12-28T07:48:00.000Z",
"pages": 77,
"products": {
"checked": 3,
"open": 3,
"ready": 3
},
"problems": [],
"searchConsole": {
"connected": true,
"site": "sc-domain:driftwood.example",
"clicks": 41,
"shown": 2210
},
"speed": {
"few": true
}
},
{
"shopId": "marchmount",
"pressName": "Marchmount Bread",
"testShop": false,
"own": false,
"site": "https://marchmount.example",
"at": "2026-12-28T07:48:00.000Z",
"pages": 59,
"products": {
"checked": 3,
"open": 3,
"ready": 3
},
"problems": [],
"searchConsole": {
"connected": true,
"site": "sc-domain:marchmount.example",
"clicks": 27,
"shown": 1480
},
"speed": {
"rating": "fair",
"lcp": 3100,
"inp": 180,
"cls": 0.06
}
},
{
"shopId": "carlaw",
"pressName": "Carlaw Ceramics",
"testShop": false,
"own": false,
"site": "https://carlaw.example",
"at": "2026-12-28T07:48:00.000Z",
"pages": 68,
"products": {
"checked": 3,
"open": 3,
"ready": 3
},
"problems": [],
"searchConsole": {
"connected": true,
"site": "sc-domain:carlaw.example",
"clicks": 9,
"shown": 620
},
"speed": {
"few": true
}
},
{
"shopId": "paper-lantern",
"pressName": "Paper Lantern Toys",
"testShop": false,
"own": false,
"site": "https://paper-lantern.example",
"at": "2026-12-28T07:48:00.000Z",
"pages": 86,
"products": {
"checked": 3,
"open": 3,
"ready": 3
},
"problems": [],
"searchConsole": {
"connected": true,
"site": "sc-domain:paper-lantern.example",
"clicks": 3,
"shown": 210
},
"speed": {
"few": true
}
},
{
"shopId": "lmb-test-shop",
"pressName": "Test Press",
"testShop": true,
"own": false,
"site": "https://lmb-test-shop.example",
"at": "2026-12-28T07:48:00.000Z",
"pages": 41,
"products": {
"checked": 3,
"open": 3,
"ready": 3
},
"problems": [],
"searchConsole": {
"connected": true,
"site": "https://lmb-test-shop.example/",
"reconnect": true
},
"speed": {
"few": true
}
},
{
"shopId": "colophon",
"pressName": "Colophon",
"own": true,
"testShop": false,
"site": "https://colophon.example",
"at": "2026-12-28T07:48:00.000Z",
"pages": 12,
"products": {
"checked": 0,
"open": 0,
"ready": 0
},
"problems": [],
"searchConsole": null,
"speed": {
"rating": "fast",
"lcp": 1400,
"inp": 90,
"cls": 0.01
}
}
],
"totals": {
"shops": 9,
"fine": 5,
"errors": 1,
"warnings": 3,
"unreachable": 0,
"onConsole": 8,
"notConnected": 1,
"firstWords": 1,
"losing": 1,
"clicks": 165
}
},
"GET /control/settings": {
"ok": true,
"fields": [
{
"path": "signupOpen",
"kind": "yesNo",
"label": "Anyone can sign up (off: waitlist invites only)"
},
{
"path": "servicesShops",
"kind": "yesNo",
"label": "Services shops can sign up (salons, studios, lessons; off: the Services card is hidden)",
"reach": "Changes sign-ups from now on. A services shop already made stays as it is."
},
{
"path": "signupDailyCap",
"kind": "whole",
"min": 0,
"max": 1000,
"label": "New shops a day (an invite skips the line)"
},
{
"path": "prices.both",
"kind": "cents",
"min": 1,
"max": 1000000,
"label": "Platform fee, a month, Canadian presses (CAD; running cost comes on top)",
"reach": "Changes plans started from now on. A shop already on a plan keeps the fee it started with."
},
{
"path": "usdPrices.both",
"kind": "cents",
"min": 1,
"max": 1000000,
"label": "Platform fee, a month, US presses (USD; running cost comes on top)",
"reach": "Changes plans started from now on. A shop already on a plan keeps the fee it started with."
},
{
"path": "trialDays",
"kind": "whole",
"min": 0,
"max": 730,
"label": "Free trial days",
"reach": "Changes shops that sign up from now on. A trial already running keeps its length."
},
{
"path": "payAsYouSell.on",
"kind": "yesNo",
"label": "Shops can choose pay as you sell",
"reach": "Off: no shop sees it. A shop already paying this way keeps it until it switches to monthly."
},
{
"path": "payAsYouSell.basisPoints",
"kind": "basisPoints",
"min": 0,
"max": 2000,
"label": "Pay as you sell: share of each website sale"
}
],
"values": {
"signupOpen": true,
"servicesShops": true,
"signupDailyCap": 100,
"prices.both": 500,
"usdPrices.both": 500,
"prices.shop": 500,
"prices.stockroom": 500,
"trialDays": 14,
"payAsYouSell.on": false,
"payAsYouSell.basisPoints": 200,
"trialEstimate": true,
"helpPages": true,
"referrals.on": true,
"referrals.months": 1,
"referrals.cents": 0,
"referrals.yearlyCap": 12
},
"defaults": {
"signupOpen": true,
"servicesShops": true,
"signupDailyCap": 100,
"prices.both": 500,
"usdPrices.both": 500,
"prices.shop": 500,
"prices.stockroom": 500,
"trialDays": 14,
"payAsYouSell.on": false,
"payAsYouSell.basisPoints": 200,
"trialEstimate": true,
"helpPages": true,
"referrals.on": true,
"referrals.months": 1,
"referrals.cents": 0,
"referrals.yearlyCap": 12
},
"changed": [],
"updatedAt": null,
"updatedBy": null
},
"GET /control/shared-releases": {
"ok": true,
"runs": [
{
"kind": "shared-release",
"version": "1.2.146-g9ad3f1c02b67",
"runId": "walk-run-2",
"startedAt": "2026-12-28T05:24:00.000Z",
"finishedAt": "2026-12-28T05:50:00.000Z",
"ok": true,
"error": null,
"notes": [
{
"id": "home-list",
"title": "Home opens on one list of what to do",
"date": "2026-12-28"
},
{
"id": "ask-helper",
"title": "Ask for something in your own words",
"date": "2026-12-27"
},
{
"id": "faster-photos",
"title": "Product photos load faster",
"date": "2026-12-26"
},
{
"id": "tax-spacing",
"title": "Sales tax cards are evenly spaced",
"date": "2026-12-25"
},
{
"id": "gift-notes",
"title": "Shoppers can add a gift note",
"date": "2026-12-24"
},
{
"id": "fair-mode",
"title": "Fair mode works with no signal",
"date": "2026-12-23"
}
],
"projects": [
{
"projectId": "lmb-test-shop",
"status": "shipped",
"error": null,
"pagesDone": 2,
"pagesFailed": []
}
]
},
{
"kind": "shared-release",
"version": "1.2.131-g7c0e55b1d3f8",
"runId": "walk-run-1",
"startedAt": "2026-12-19T15:00:00.000Z",
"finishedAt": "2026-12-19T15:26:00.000Z",
"ok": true,
"error": null,
"notes": [
{
"id": "gift-notes",
"title": "Shoppers can add a gift note",
"date": "2026-12-19"
},
{
"id": "fair-mode",
"title": "Fair mode works with no signal",
"date": "2026-12-18"
}
],
"projects": [
{
"projectId": "lmb-test-shop",
"status": "shipped",
"error": null,
"pagesDone": 2,
"pagesFailed": []
},
{
"projectId": "demo-shops",
"status": "shipped",
"error": null,
"pagesDone": 3,
"pagesFailed": []
}
]
},
{
"kind": "shared-release",
"version": "1.2.118-g41b7d02e9a51",
"runId": "walk-run-0",
"startedAt": "2026-12-12T15:00:00.000Z",
"finishedAt": "2026-12-12T15:26:00.000Z",
"ok": true,
"error": null,
"notes": [
{
"id": "fair-mode",
"title": "Fair mode works with no signal",
"date": "2026-12-12"
}
],
"projects": [
{
"projectId": "lmb-test-shop",
"status": "shipped",
"error": null,
"pagesDone": 2,
"pagesFailed": []
},
{
"projectId": "demo-shops",
"status": "shipped",
"error": null,
"pagesDone": 3,
"pagesFailed": []
}
]
}
]
},
"GET /control/shop-sales": {
"ok": true,
"month": "2026-12",
"today": "2026-12-28",
"currencies": [
{
"currency": "CAD",
"months": [
{
"month": "2026-01",
"orders": 13,
"cents": 50300,
"shops": 2
},
{
"month": "2026-02",
"orders": 21,
"cents": 79100,
"shops": 2
},
{
"month": "2026-03",
"orders": 28,
"cents": 105000,
"shops": 2
},
{
"month": "2026-04",
"orders": 24,
"cents": 90600,
"shops": 2
},
{
"month": "2026-05",
"orders": 31,
"cents": 116500,
"shops": 2
},
{
"month": "2026-06",
"orders": 40,
"cents": 149600,
"shops": 2
},
{
"month": "2026-07",
"orders": 36,
"cents": 135200,
"shops": 2
},
{
"month": "2026-08",
"orders": 43,
"cents": 161100,
"shops": 2
},
{
"month": "2026-09",
"orders": 51,
"cents": 189900,
"shops": 2
},
{
"month": "2026-10",
"orders": 34,
"cents": 137200,
"shops": 2
},
{
"month": "2026-11",
"orders": 37,
"cents": 113200,
"shops": 3
},
{
"month": "2026-12",
"orders": 73,
"cents": 264050,
"shops": 2
}
],
"before": {
"orders": 28,
"cents": 93600
},
"shops": [
{
"shopId": "fieldnote",
"name": "Fieldnote Goods",
"website": {
"starter": "starter-warehouse",
"style": "signal"
},
"closed": false,
"now": {
"orders": 32,
"cents": 139000
},
"last": {
"orders": 11,
"cents": 46600
},
"before": {
"orders": 9,
"cents": 38400
},
"months": {
"2026-01": {
"orders": 9,
"cents": 38700
},
"2026-02": {
"orders": 13,
"cents": 55900
},
"2026-03": {
"orders": 17,
"cents": 73100
},
"2026-04": {
"orders": 15,
"cents": 64500
},
"2026-05": {
"orders": 19,
"cents": 81700
},
"2026-06": {
"orders": 24,
"cents": 103200
},
"2026-07": {
"orders": 22,
"cents": 94600
},
"2026-08": {
"orders": 26,
"cents": 111800
},
"2026-09": {
"orders": 30,
"cents": 129000
},
"2026-10": {
"orders": 28,
"cents": 120400
},
"2026-11": {
"orders": 11,
"cents": 46600
},
"2026-12": {
"orders": 32,
"cents": 139000
}
},
"from": "2026-01"
},
{
"shopId": "marchmount",
"name": "Marchmount Bread",
"website": {
"starter": "starter-larder",
"style": "harvest"
},
"closed": false,
"now": {
"orders": 41,
"cents": 125050
},
"last": {
"orders": 21,
"cents": 60600
},
"before": {
"orders": 19,
"cents": 55200
},
"months": {
"2026-01": {
"orders": 4,
"cents": 11600
},
"2026-02": {
"orders": 8,
"cents": 23200
},
"2026-03": {
"orders": 11,
"cents": 31900
},
"2026-04": {
"orders": 9,
"cents": 26100
},
"2026-05": {
"orders": 12,
"cents": 34800
},
"2026-06": {
"orders": 16,
"cents": 46400
},
"2026-07": {
"orders": 14,
"cents": 40600
},
"2026-08": {
"orders": 17,
"cents": 49300
},
"2026-09": {
"orders": 21,
"cents": 60900
},
"2026-10": {
"orders": 6,
"cents": 16800
},
"2026-11": {
"orders": 21,
"cents": 60600
},
"2026-12": {
"orders": 41,
"cents": 125050
}
},
"from": "2026-01"
},
{
"shopId": "carlaw",
"name": "Carlaw Ceramics",
"website": {
"starter": "starter-homeware",
"style": "wine"
},
"closed": false,
"now": {
"orders": 0,
"cents": 0
},
"last": {
"orders": 5,
"cents": 6000
},
"before": {
"orders": 0,
"cents": 0
},
"months": {
"2026-10": {
"orders": 0,
"cents": 0
},
"2026-11": {
"orders": 5,
"cents": 6000
},
"2026-12": {
"orders": 0,
"cents": 0
}
},
"from": "2026-10"
},
{
"shopId": "driftwood",
"name": "Driftwood Prints",
"website": null,
"closed": false,
"now": {
"orders": 0,
"cents": 0
},
"last": {
"orders": 0,
"cents": 0
},
"before": {
"orders": 0,
"cents": 0
},
"months": {
"2026-12": {
"orders": 0,
"cents": 0
}
},
"from": "2026-12"
},
{
"shopId": "lisgar",
"name": "Lisgar Beauty",
"website": {
"starter": "starter-ritual",
"style": "apricot"
},
"closed": false,
"now": {
"orders": 0,
"cents": 0
},
"last": {
"orders": 0,
"cents": 0
},
"before": {
"orders": 0,
"cents": 0
},
"months": {
"2026-12": {
"orders": 0,
"cents": 0
}
},
"from": "2026-12"
},
{
"shopId": "paper-wasp",
"name": "Paper Wasp Goods",
"website": {
"starter": "juniper-catalogue",
"style": "acid"
},
"closed": false,
"now": {
"orders": 0,
"cents": 0
},
"last": {
"orders": 0,
"cents": 0
},
"before": {
"orders": 0,
"cents": 0
},
"months": {
"2026-12": {
"orders": 0,
"cents": 0
}
},
"from": "2026-12"
}
]
}
],
"waiting": 5,
"countedAt": "2026-12-28T15:00:00.000Z"
},
"GET /control/shop-types": {
"ok": true,
"totals": {
"shops": 14,
"products": 13,
"services": 0,
"both": 1,
"books": 7,
"changed": 2,
"switchedBack": 1,
"unread": 0
},
"changes": [
{
"shopId": "carlaw",
"pressName": "Carlaw Ceramics",
"testShop": false,
"at": "2026-12-25T15:00:00.000Z",
"from": "products",
"to": "services",
"website": "website left for later",
"undoneAt": "2026-12-26T15:00:00.000Z",
"line": "Product shop → Services · website left for later · switched back Dec 26"
},
{
"shopId": "driftwood",
"pressName": "Driftwood Prints",
"testShop": false,
"at": "2026-12-21T15:00:00.000Z",
"from": "products",
"to": "both",
"website": "website followed",
"undoneAt": null,
"line": "Product shop → Products and services · website followed"
}
],
"shops": [
{
"shopId": "alder-hair",
"pressName": "Alder Hair Room",
"testShop": false,
"type": "products",
"books": false,
"change": null
},
{
"shopId": "fieldnote",
"pressName": "Fieldnote Goods",
"testShop": false,
"type": "products",
"books": true,
"change": null
},
{
"shopId": "goldhawk",
"pressName": "Goldhawk Upholstery",
"testShop": false,
"type": "products",
"books": false,
"change": null
},
{
"shopId": "marchmount",
"pressName": "Marchmount Bread",
"testShop": false,
"type": "products",
"books": true,
"change": null
},
{
"shopId": "carlaw",
"pressName": "Carlaw Ceramics",
"testShop": false,
"type": "products",
"books": true,
"change": {
"at": "2026-12-25T15:00:00.000Z",
"from": "products",
"to": "services",
"website": "website left for later",
"undoneAt": "2026-12-26T15:00:00.000Z"
}
},
{
"shopId": "lisgar",
"pressName": "Lisgar Beauty",
"testShop": false,
"type": "products",
"books": true,
"change": null
},
{
"shopId": "northline",
"pressName": "Northline Outfitters",
"testShop": false,
"type": "products",
"books": false,
"change": null
},
{
"shopId": "paper-lantern",
"pressName": "Paper Lantern Toys",
"testShop": false,
"type": "products",
"books": true,
"change": null
},
{
"shopId": "paper-wasp",
"pressName": "Paper Wasp Goods",
"testShop": false,
"type": "products",
"books": true,
"change": null
},
{
"shopId": "ridgeway-denim",
"pressName": "Ridgeway Denim",
"testShop": false,
"type": "products",
"books": false,
"change": null
},
{
"shopId": "small-hours",
"pressName": "Small Hours Prints",
"testShop": false,
"type": "products",
"books": false,
"change": null
},
{
"shopId": "test-goods",
"pressName": "Test Goods",
"testShop": true,
"type": "products",
"books": false,
"change": null
},
{
"shopId": "lmb-test-shop",
"pressName": "Test Press",
"testShop": true,
"type": "products",
"books": true,
"change": null
},
{
"shopId": "driftwood",
"pressName": "Driftwood Prints",
"testShop": false,
"type": "both",
"books": false,
"change": {
"at": "2026-12-21T15:00:00.000Z",
"from": "products",
"to": "both",
"website": "website followed",
"undoneAt": null
}
}
]
},
"GET /control/shops": {
"ok": true,
"shops": [
{
"shopId": "driftwood",
"pressName": "Driftwood Prints",
"plan": "both",
"status": "live",
"testShop": false,
"accessActions": {
"visit": true,
"reset": true,
"safety": true
},
"version": "1.2.118-g41b7d02e9a51",
"ring": "general",
"access": "open",
"lastCheck": null,
"health": {
"level": "problem",
"reasons": [
"in the repair queue: The stockroom hasn't synced for two days",
"the backup check is failing"
]
},
"siteUrl": "https://driftwood.example",
"ownerEmail": "dee@example.com",
"ownerName": "Dee Lindqvist",
"reminder": null,
"billingStatus": "trialing",
"emailLanguage": "en",
"createdAt": "2026-12-28T15:00:00.000Z",
"closed": null,
"leaving": null,
"costThisMonth": null,
"paymentsMoved": null,
"paymentsSwitch": null,
"cardProvider": "stripe",
"earlierPayments": [],
"drift": null,
"moveStuck": null,
"website": null,
"sales": {
"weeks": [
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
}
],
"thisWeek": {
"orders": 0,
"cents": 0
},
"best": false,
"firstOrderOn": null,
"currency": "CAD",
"at": "2026-12-28T15:00:00.000Z"
},
"trialEnd": "2027-01-11T15:00:00.000Z",
"sells": {
"answer": null,
"words": "Not answered (treated as books)",
"books": true,
"services": false,
"expected": "5942",
"stripe": null,
"mismatch": false
},
"cards": "stripe",
"payoutsPaused": false,
"addresses": [],
"healthScore": {
"score": 65,
"grade": "watch",
"deductions": [
{
"points": 35,
"reason": "in the repair queue: The stockroom hasn't synced for two days"
}
]
}
},
{
"shopId": "carlaw",
"pressName": "Carlaw Ceramics",
"plan": "both",
"status": "live",
"testShop": false,
"accessActions": {
"visit": true,
"reset": true,
"safety": true
},
"version": "1.2.131-g7c0e55b1d3f8",
"ring": "general",
"access": "open",
"lastCheck": null,
"health": {
"level": "problem",
"reasons": [
"in the repair queue: carlawceramics.example stopped pointing at the shop"
]
},
"siteUrl": "https://carlaw.example",
"ownerEmail": "lou@example.com",
"ownerName": "Lou Carlaw",
"reminder": null,
"billingStatus": "past_due",
"emailLanguage": "en",
"createdAt": "2026-10-15T15:00:00.000Z",
"closed": null,
"leaving": null,
"costThisMonth": null,
"paymentsMoved": null,
"paymentsSwitch": null,
"cardProvider": "stripe",
"earlierPayments": [],
"drift": {
"level": "drifting",
"reasons": [
"no orders in the last 4 weeks (5 the 4 before)",
"no one signed in for 40 days"
],
"at": "2026-12-28T15:00:00.000Z",
"checkedInAt": "2026-12-28T15:00:00.000Z",
"snoozedUntil": null,
"snoozedBy": null
},
"moveStuck": null,
"website": {
"starter": "starter-homeware",
"style": "wine"
},
"sales": {
"weeks": [
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 4,
"cents": 9600
},
{
"orders": 4,
"cents": 9600
},
{
"orders": 0,
"cents": 0
}
],
"thisWeek": {
"orders": 0,
"cents": 0
},
"best": false,
"firstOrderOn": "2026-11-21",
"currency": "CAD",
"at": "2026-12-28T15:00:00.000Z"
},
"trialEnd": null,
"sells": {
"answer": null,
"words": "Not answered (treated as books)",
"books": true,
"services": false,
"expected": "5942",
"stripe": null,
"mismatch": false
},
"cards": "stripe",
"payoutsPaused": false,
"addresses": [
"carlaw.shops.example",
"carlaw.shops.example",
"carlawceramics.example",
"www.carlawceramics.example"
],
"healthScore": {
"score": 25,
"grade": "critical",
"deductions": [
{
"points": 35,
"reason": "in the repair queue: carlawceramics.example stopped pointing at the shop"
},
{
"points": 25,
"reason": "Plan payment failing"
},
{
"points": 15,
"reason": "Orders or sign-ins drifting"
}
]
}
},
{
"shopId": "paper-lantern",
"pressName": "Paper Lantern Toys",
"plan": "both",
"status": "live",
"testShop": false,
"accessActions": {
"visit": true,
"reset": true,
"safety": true
},
"version": "1.2.131-g7c0e55b1d3f8",
"ring": "general",
"access": "closed",
"lastCheck": null,
"health": {
"level": "watch",
"reasons": [
"the plan has ended"
]
},
"siteUrl": null,
"ownerEmail": "lantern@example.com",
"ownerName": null,
"reminder": null,
"billingStatus": null,
"emailLanguage": "en",
"createdAt": "2025-11-03T15:00:00.000Z",
"closed": null,
"leaving": {
"stage": "closed",
"at": "2026-09-19T15:00:00.000Z",
"deleteAfter": "2026-12-18T15:00:00.000Z",
"deletedAt": null
},
"costThisMonth": null,
"paymentsMoved": null,
"paymentsSwitch": null,
"cardProvider": null,
"earlierPayments": [],
"drift": null,
"moveStuck": null,
"website": {
"starter": "starter-gallery",
"style": "linen"
},
"sales": null,
"trialEnd": null,
"sells": {
"answer": null,
"words": "Not answered (treated as books)",
"books": true,
"services": false,
"expected": "5942",
"stripe": null,
"mismatch": false
},
"cards": null,
"payoutsPaused": false,
"addresses": [
"paper-lantern.shops.example"
],
"healthScore": {
"score": 85,
"grade": "healthy",
"deductions": [
{
"points": 15,
"reason": "the plan has ended"
}
]
}
},
{
"shopId": "paper-wasp",
"pressName": "Paper Wasp Goods",
"plan": "both",
"status": "live",
"testShop": false,
"accessActions": {
"visit": true,
"reset": true,
"safety": true
},
"version": "1.2.131-g7c0e55b1d3f8",
"ring": "general",
"access": "paused",
"lastCheck": null,
"health": {
"level": "watch",
"reasons": [
"the plan is paused until a card is added"
]
},
"siteUrl": "https://paper-wasp.example",
"ownerEmail": "owner@example.com",
"ownerName": "Wes Vesper",
"reminder": null,
"billingStatus": "incomplete",
"emailLanguage": "en",
"createdAt": "2026-12-17T15:00:00.000Z",
"closed": null,
"leaving": null,
"costThisMonth": null,
"paymentsMoved": null,
"paymentsSwitch": null,
"cardProvider": "stripe",
"earlierPayments": [],
"drift": null,
"moveStuck": null,
"website": {
"starter": "juniper-catalogue",
"style": "acid"
},
"sales": {
"weeks": [
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
}
],
"thisWeek": {
"orders": 0,
"cents": 0
},
"best": false,
"firstOrderOn": null,
"currency": "CAD",
"at": "2026-12-28T15:00:00.000Z"
},
"trialEnd": null,
"sells": {
"answer": null,
"words": "Not answered (treated as books)",
"books": true,
"services": false,
"expected": "5942",
"stripe": null,
"mismatch": false
},
"cards": "stripe",
"payoutsPaused": false,
"addresses": [],
"healthScore": {
"score": 85,
"grade": "healthy",
"deductions": [
{
"points": 15,
"reason": "the plan is paused until a card is added"
}
]
}
},
{
"shopId": "alder-hair",
"pressName": "Alder Hair Room",
"plan": "both",
"status": "live",
"testShop": false,
"accessActions": {
"visit": true,
"reset": true,
"safety": true
},
"version": null,
"ring": "general",
"access": "open",
"lastCheck": null,
"health": {
"level": "ok",
"reasons": []
},
"siteUrl": "https://alder-hair.example",
"ownerEmail": "alder-hair@example.com",
"ownerName": "Ines Alder",
"reminder": null,
"billingStatus": "active",
"emailLanguage": "en",
"createdAt": "2026-09-23T15:00:00.000Z",
"closed": null,
"leaving": null,
"costThisMonth": null,
"paymentsMoved": null,
"paymentsSwitch": null,
"cardProvider": "stripe",
"earlierPayments": [],
"drift": null,
"moveStuck": null,
"website": {
"starter": "starter-salon",
"style": "sage"
},
"sales": {
"weeks": [
{
"orders": 6,
"cents": 44400
},
{
"orders": 8,
"cents": 58000
},
{
"orders": 9,
"cents": 66600
},
{
"orders": 9,
"cents": 66600
},
{
"orders": 11,
"cents": 80200
},
{
"orders": 10,
"cents": 72800
},
{
"orders": 12,
"cents": 88800
},
{
"orders": 13,
"cents": 95000
},
{
"orders": 12,
"cents": 88800
},
{
"orders": 14,
"cents": 102400
},
{
"orders": 15,
"cents": 111000
},
{
"orders": 18,
"cents": 133200
}
],
"thisWeek": {
"orders": 18,
"cents": 133200
},
"best": true,
"firstOrderOn": "2026-10-07",
"currency": "CAD",
"at": "2026-12-28T07:00:00.000Z"
},
"trialEnd": null,
"sells": {
"answer": null,
"words": "Not answered (treated as books)",
"books": true,
"services": false,
"expected": "5942",
"stripe": null,
"mismatch": false
},
"cards": "stripe",
"payoutsPaused": false,
"addresses": [],
"healthScore": {
"score": 100,
"grade": "healthy",
"deductions": []
}
},
{
"shopId": "fieldnote",
"pressName": "Fieldnote Goods",
"plan": "both",
"status": "live",
"testShop": false,
"accessActions": {
"visit": true,
"reset": true,
"safety": true
},
"version": "1.2.131-g7c0e55b1d3f8",
"ring": "general",
"access": "open",
"lastCheck": null,
"health": {
"level": "ok",
"reasons": []
},
"siteUrl": "https://fieldnote.example",
"ownerEmail": "owner@example.com",
"ownerName": "Ada Owner",
"reminder": null,
"billingStatus": "active",
"emailLanguage": "en",
"createdAt": "2026-11-02T15:00:00.000Z",
"closed": null,
"leaving": null,
"costThisMonth": null,
"paymentsMoved": null,
"paymentsSwitch": null,
"cardProvider": "stripe",
"earlierPayments": [],
"drift": null,
"moveStuck": null,
"website": {
"starter": "starter-warehouse",
"style": "signal"
},
"sales": {
"weeks": [
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 2,
"cents": 8200
},
{
"orders": 5,
"cents": 21400
},
{
"orders": 4,
"cents": 17000
},
{
"orders": 7,
"cents": 30200
},
{
"orders": 6,
"cents": 26400
},
{
"orders": 8,
"cents": 34600
},
{
"orders": 11,
"cents": 47800
}
],
"thisWeek": {
"orders": 11,
"cents": 47800
},
"best": true,
"firstOrderOn": "2026-11-15",
"currency": "CAD",
"at": "2026-12-28T15:00:00.000Z"
},
"trialEnd": null,
"sells": {
"answer": null,
"words": "Not answered (treated as books)",
"books": true,
"services": false,
"expected": "5942",
"stripe": null,
"mismatch": false
},
"cards": "stripe",
"payoutsPaused": false,
"addresses": [],
"healthScore": {
"score": 100,
"grade": "healthy",
"deductions": []
}
},
{
"shopId": "goldhawk",
"pressName": "Goldhawk Upholstery",
"plan": "both",
"status": "live",
"testShop": false,
"accessActions": {
"visit": true,
"reset": true,
"safety": true
},
"version": null,
"ring": "general",
"access": "open",
"lastCheck": null,
"health": {
"level": "ok",
"reasons": []
},
"siteUrl": "https://goldhawk.example",
"ownerEmail": "goldhawk@example.com",
"ownerName": "Sam Goldhawk",
"reminder": null,
"billingStatus": "trialing",
"emailLanguage": "en",
"createdAt": "2026-12-16T15:00:00.000Z",
"closed": null,
"leaving": null,
"costThisMonth": null,
"paymentsMoved": null,
"paymentsSwitch": null,
"cardProvider": "stripe",
"earlierPayments": [],
"drift": null,
"moveStuck": null,
"website": {
"starter": "starter-commission",
"style": "cedar"
},
"sales": {
"weeks": [
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 1,
"cents": 64000
}
],
"thisWeek": {
"orders": 1,
"cents": 64000
},
"best": false,
"firstOrderOn": "2026-12-27",
"currency": "CAD",
"at": "2026-12-28T07:00:00.000Z"
},
"trialEnd": "2027-01-11T15:00:00.000Z",
"sells": {
"answer": null,
"words": "Not answered (treated as books)",
"books": true,
"services": false,
"expected": "5942",
"stripe": null,
"mismatch": false
},
"cards": "stripe",
"payoutsPaused": false,
"addresses": [],
"healthScore": {
"score": 100,
"grade": "healthy",
"deductions": []
}
},
{
"shopId": "marchmount",
"pressName": "Marchmount Bread",
"plan": "both",
"status": "live",
"testShop": false,
"accessActions": {
"visit": true,
"reset": true,
"safety": true
},
"version": "1.2.131-g7c0e55b1d3f8",
"ring": "general",
"access": "open",
"lastCheck": null,
"health": {
"level": "ok",
"reasons": []
},
"siteUrl": "https://marchmount.example",
"ownerEmail": "kit@example.com",
"ownerName": "Kit Marchmount",
"reminder": null,
"billingStatus": "active",
"emailLanguage": "en",
"createdAt": "2026-10-06T15:00:00.000Z",
"closed": null,
"leaving": null,
"costThisMonth": null,
"paymentsMoved": null,
"paymentsSwitch": null,
"cardProvider": "stripe",
"earlierPayments": [],
"drift": {
"level": "fine",
"reasons": [],
"at": "2026-12-28T15:00:00.000Z",
"checkedInAt": null,
"snoozedUntil": null,
"snoozedBy": null
},
"moveStuck": {
"done": 4,
"of": 5,
"left": [
"Pages and old links"
],
"lastDay": "2026-12-18",
"days": 10,
"remindedAt": "2026-12-25T15:00:00.000Z"
},
"website": {
"starter": "starter-larder",
"style": "harvest"
},
"sales": {
"weeks": [
{
"orders": 1,
"cents": 2400
},
{
"orders": 2,
"cents": 5400
},
{
"orders": 2,
"cents": 5400
},
{
"orders": 3,
"cents": 9000
},
{
"orders": 4,
"cents": 12000
},
{
"orders": 4,
"cents": 11400
},
{
"orders": 5,
"cents": 14400
},
{
"orders": 6,
"cents": 17400
},
{
"orders": 6,
"cents": 18000
},
{
"orders": 6,
"cents": 17400
},
{
"orders": 11,
"cents": 35200
},
{
"orders": 18,
"cents": 54450
}
],
"thisWeek": {
"orders": 18,
"cents": 54450
},
"best": true,
"firstOrderOn": "2026-10-12",
"currency": "CAD",
"at": "2026-12-28T15:00:00.000Z"
},
"trialEnd": null,
"sells": {
"answer": null,
"words": "Not answered (treated as books)",
"books": true,
"services": false,
"expected": "5942",
"stripe": null,
"mismatch": false
},
"cards": "stripe",
"payoutsPaused": false,
"addresses": [
"marchmountbread.example"
],
"healthScore": {
"score": 90,
"grade": "healthy",
"deductions": [
{
"points": 10,
"reason": "Store move left part-way"
}
]
}
},
{
"shopId": "lisgar",
"pressName": "Lisgar Beauty",
"plan": "both",
"status": "live",
"testShop": false,
"accessActions": {
"visit": true,
"reset": true,
"safety": true
},
"version": "1.2.131-g7c0e55b1d3f8",
"ring": "general",
"access": "open",
"lastCheck": null,
"health": {
"level": "ok",
"reasons": []
},
"siteUrl": "https://lisgar.example",
"ownerEmail": "owner@example.com",
"ownerName": "Ada Owner",
"reminder": null,
"billingStatus": "trialing",
"emailLanguage": "en",
"createdAt": "2026-12-19T15:00:00.000Z",
"closed": null,
"leaving": null,
"costThisMonth": null,
"paymentsMoved": null,
"paymentsSwitch": null,
"cardProvider": "stripe",
"earlierPayments": [],
"drift": null,
"moveStuck": null,
"website": {
"starter": "starter-ritual",
"style": "apricot"
},
"sales": {
"weeks": [
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 1,
"cents": 4200
}
],
"thisWeek": {
"orders": 1,
"cents": 4200
},
"best": false,
"firstOrderOn": "2026-12-26",
"currency": "CAD",
"at": "2026-12-28T15:00:00.000Z"
},
"trialEnd": "2027-01-11T15:00:00.000Z",
"sells": {
"answer": null,
"words": "Not answered (treated as books)",
"books": true,
"services": false,
"expected": "5942",
"stripe": null,
"mismatch": false
},
"cards": "stripe",
"payoutsPaused": false,
"addresses": [],
"healthScore": {
"score": 100,
"grade": "healthy",
"deductions": []
}
},
{
"shopId": "northline",
"pressName": "Northline Outfitters",
"plan": "both",
"status": "live",
"testShop": false,
"accessActions": {
"visit": true,
"reset": true,
"safety": true
},
"version": null,
"ring": "general",
"access": "open",
"lastCheck": null,
"health": {
"level": "ok",
"reasons": []
},
"siteUrl": "https://northline.example",
"ownerEmail": "northline@example.com",
"ownerName": "Noor Haddad",
"reminder": null,
"billingStatus": "active",
"emailLanguage": "en",
"createdAt": "2026-08-19T15:00:00.000Z",
"closed": null,
"leaving": null,
"costThisMonth": null,
"paymentsMoved": null,
"paymentsSwitch": null,
"cardProvider": "stripe",
"earlierPayments": [],
"drift": null,
"moveStuck": null,
"website": {
"starter": "starter-expedition",
"style": "harbour"
},
"sales": {
"weeks": [
{
"orders": 9,
"cents": 90900
},
{
"orders": 11,
"cents": 109400
},
{
"orders": 10,
"cents": 99300
},
{
"orders": 14,
"cents": 139700
},
{
"orders": 13,
"cents": 129600
},
{
"orders": 17,
"cents": 170000
},
{
"orders": 16,
"cents": 159900
},
{
"orders": 19,
"cents": 190200
},
{
"orders": 22,
"cents": 220500
},
{
"orders": 21,
"cents": 212100
},
{
"orders": 26,
"cents": 260900
},
{
"orders": 31,
"cents": 311400
}
],
"thisWeek": {
"orders": 31,
"cents": 311400
},
"best": true,
"firstOrderOn": "2026-10-07",
"currency": "CAD",
"at": "2026-12-28T07:00:00.000Z"
},
"trialEnd": null,
"sells": {
"answer": null,
"words": "Not answered (treated as books)",
"books": true,
"services": false,
"expected": "5942",
"stripe": null,
"mismatch": false
},
"cards": "stripe",
"payoutsPaused": false,
"addresses": [],
"healthScore": {
"score": 100,
"grade": "healthy",
"deductions": []
}
},
{
"shopId": "ridgeway-denim",
"pressName": "Ridgeway Denim",
"plan": "both",
"status": "live",
"testShop": false,
"accessActions": {
"visit": true,
"reset": true,
"safety": true
},
"version": null,
"ring": "general",
"access": "open",
"lastCheck": null,
"health": {
"level": "ok",
"reasons": []
},
"siteUrl": "https://ridgeway-denim.example",
"ownerEmail": "ridgeway-denim@example.com",
"ownerName": "Theo Ridge",
"reminder": null,
"billingStatus": "active",
"emailLanguage": "en",
"createdAt": "2026-10-21T15:00:00.000Z",
"closed": null,
"leaving": null,
"costThisMonth": null,
"paymentsMoved": null,
"paymentsSwitch": null,
"cardProvider": "stripe",
"earlierPayments": [],
"drift": null,
"moveStuck": null,
"website": {
"starter": "starter-wardrobe",
"style": "bone"
},
"sales": {
"weeks": [
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 1,
"cents": 11800
},
{
"orders": 3,
"cents": 42600
},
{
"orders": 4,
"cents": 54400
},
{
"orders": 6,
"cents": 85200
},
{
"orders": 5,
"cents": 68600
},
{
"orders": 8,
"cents": 111200
},
{
"orders": 9,
"cents": 127800
},
{
"orders": 9,
"cents": 127800
},
{
"orders": 12,
"cents": 170400
},
{
"orders": 14,
"cents": 196400
}
],
"thisWeek": {
"orders": 14,
"cents": 196400
},
"best": true,
"firstOrderOn": "2026-10-26",
"currency": "CAD",
"at": "2026-12-28T07:00:00.000Z"
},
"trialEnd": null,
"sells": {
"answer": null,
"words": "Not answered (treated as books)",
"books": true,
"services": false,
"expected": "5942",
"stripe": null,
"mismatch": false
},
"cards": "stripe",
"payoutsPaused": false,
"addresses": [],
"healthScore": {
"score": 100,
"grade": "healthy",
"deductions": []
}
},
{
"shopId": "small-hours",
"pressName": "Small Hours Prints",
"plan": "both",
"status": "live",
"testShop": false,
"accessActions": {
"visit": true,
"reset": true,
"safety": true
},
"version": null,
"ring": "general",
"access": "open",
"lastCheck": null,
"health": {
"level": "ok",
"reasons": []
},
"siteUrl": "https://small-hours.example",
"ownerEmail": "small-hours@example.com",
"ownerName": "Mina Okafor",
"reminder": null,
"billingStatus": "active",
"emailLanguage": "en",
"createdAt": "2026-11-14T15:00:00.000Z",
"closed": null,
"leaving": null,
"costThisMonth": null,
"paymentsMoved": null,
"paymentsSwitch": null,
"cardProvider": "stripe",
"earlierPayments": [],
"drift": null,
"moveStuck": null,
"website": {
"starter": "starter-gallery",
"style": "linen"
},
"sales": {
"weeks": [
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 1,
"cents": 2700
},
{
"orders": 3,
"cents": 9600
},
{
"orders": 4,
"cents": 12300
},
{
"orders": 4,
"cents": 12300
},
{
"orders": 6,
"cents": 19200
},
{
"orders": 7,
"cents": 21900
},
{
"orders": 9,
"cents": 28800
}
],
"thisWeek": {
"orders": 9,
"cents": 28800
},
"best": true,
"firstOrderOn": "2026-11-16",
"currency": "CAD",
"at": "2026-12-28T07:00:00.000Z"
},
"trialEnd": null,
"sells": {
"answer": null,
"words": "Not answered (treated as books)",
"books": true,
"services": false,
"expected": "5942",
"stripe": null,
"mismatch": false
},
"cards": "stripe",
"payoutsPaused": false,
"addresses": [],
"healthScore": {
"score": 100,
"grade": "healthy",
"deductions": []
}
},
{
"shopId": "test-goods",
"pressName": "Test Goods",
"plan": "both",
"status": "live",
"testShop": true,
"accessActions": {
"visit": true,
"reset": true,
"safety": true
},
"version": "1.2.146-g9ad3f1c02b67",
"ring": "test",
"access": null,
"lastCheck": {
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"version": "demo"
},
"health": {
"level": "ok",
"reasons": []
},
"siteUrl": "https://lmb-test-goods.example",
"ownerEmail": "admin@example.com",
"ownerName": null,
"reminder": null,
"billingStatus": null,
"emailLanguage": "en",
"createdAt": "2026-12-28T15:00:00.000Z",
"closed": null,
"leaving": null,
"costThisMonth": null,
"paymentsMoved": null,
"paymentsSwitch": null,
"cardProvider": null,
"earlierPayments": [],
"drift": null,
"moveStuck": null,
"website": {
"starter": "starter-larder",
"style": "harvest"
},
"sales": {
"weeks": [
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
}
],
"thisWeek": {
"orders": 0,
"cents": 0
},
"best": false,
"firstOrderOn": null,
"currency": "CAD",
"at": "2026-12-28T15:00:00.000Z"
},
"trialEnd": null,
"sells": {
"answer": "other",
"words": "Something else",
"books": false,
"services": false,
"expected": "5999",
"stripe": null,
"mismatch": false
},
"cards": null,
"payoutsPaused": false,
"addresses": [],
"healthScore": {
"score": 100,
"grade": "healthy",
"deductions": []
}
},
{
"shopId": "lmb-test-shop",
"pressName": "Test Press",
"plan": "both",
"status": "live",
"testShop": true,
"accessActions": {
"visit": true,
"reset": true,
"safety": true
},
"version": "1.2.146-g9ad3f1c02b67",
"ring": "test",
"access": null,
"lastCheck": {
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"version": "demo"
},
"health": {
"level": "ok",
"reasons": []
},
"siteUrl": "http://127.0.0.1:5173",
"ownerEmail": "admin@example.com",
"ownerName": null,
"reminder": null,
"billingStatus": null,
"emailLanguage": "en",
"createdAt": "2026-12-28T15:00:00.000Z",
"closed": null,
"leaving": null,
"costThisMonth": null,
"paymentsMoved": null,
"paymentsSwitch": null,
"cardProvider": null,
"earlierPayments": [],
"drift": null,
"moveStuck": null,
"website": null,
"sales": {
"weeks": [
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
}
],
"thisWeek": {
"orders": 0,
"cents": 0
},
"best": false,
"firstOrderOn": null,
"currency": "CAD",
"at": "2026-12-28T15:00:00.000Z"
},
"trialEnd": null,
"sells": {
"answer": null,
"words": "Not answered (treated as books)",
"books": true,
"services": false,
"expected": "5942",
"stripe": null,
"mismatch": false
},
"cards": null,
"payoutsPaused": false,
"addresses": [],
"healthScore": {
"score": 100,
"grade": "healthy",
"deductions": []
}
}
]
},
"GET /control/signup-funnel": {
"ok": true,
"days": 90,
"shops": 9,
"stages": [
{
"id": "signedUp",
"words": "Signed up",
"count": 9,
"percent": 100
},
{
"id": "reachedHome",
"words": "Reached Home",
"count": 3,
"percent": 33
},
{
"id": "firstProduct",
"words": "Added a first product or service",
"count": 3,
"percent": 33
},
{
"id": "paid",
"words": "Set up getting paid",
"count": 1,
"percent": 11
},
{
"id": "open",
"words": "Opened the shop",
"count": 1,
"percent": 11
},
{
"id": "firstOrder",
"words": "Got a first order",
"count": 0,
"percent": 0
}
],
"stopped": [
{
"shopId": "lisgar",
"pressName": "Lisgar Beauty",
"stage": "open",
"live": true
},
{
"shopId": "paper-wasp",
"pressName": "Paper Wasp Goods",
"stage": "firstProduct",
"live": true
},
{
"shopId": "fieldnote",
"pressName": "Fieldnote Goods",
"stage": "signedUp",
"live": true
},
{
"shopId": "marchmount",
"pressName": "Marchmount Bread",
"stage": "firstProduct",
"live": true
},
{
"shopId": "carlaw",
"pressName": "Carlaw Ceramics",
"stage": "signedUp",
"live": true
},
{
"shopId": "driftwood",
"pressName": "Driftwood Prints",
"stage": "signedUp",
"live": true
},
{
"shopId": "ridgeway-denim",
"pressName": "Ridgeway Denim",
"stage": "signedUp",
"live": true
},
{
"shopId": "small-hours",
"pressName": "Small Hours Prints",
"stage": "signedUp",
"live": true
},
{
"shopId": "goldhawk",
"pressName": "Goldhawk Upholstery",
"stage": "signedUp",
"live": true
}
],
"unread": []
},
"GET /control/slo": {
"ok": true,
"windowMinutes": 60,
"capturedAt": "2026-12-28T15:00:00.000Z",
"total": 0,
"errors4xx": 0,
"errors5xx": 0,
"availabilityPct": 100,
"p50Ms": 0,
"p95Ms": 0,
"p99Ms": 0,
"routes": []
},
"GET /control/starter-scores": {
"ok": true,
"bar": {
"speed": 60,
"access": 90
},
"at": "2026-12-26T15:00:00.000Z",
"starters": {
"juniper-slow-season": {
"speed": 81,
"access": 97,
"below": [],
"pages": [
{
"page": "home",
"device": "mobile",
"speed": 71,
"access": 96
},
{
"page": "home",
"device": "desktop",
"speed": 93,
"access": 97
},
{
"page": "shop",
"device": "mobile",
"speed": 68,
"access": 96
},
{
"page": "shop",
"device": "desktop",
"speed": 90,
"access": 97
}
]
},
"juniper-catalogue": {
"speed": 88,
"access": 98,
"below": [],
"pages": [
{
"page": "home",
"device": "mobile",
"speed": 78,
"access": 97
},
{
"page": "home",
"device": "desktop",
"speed": 100,
"access": 98
},
{
"page": "shop",
"device": "mobile",
"speed": 75,
"access": 97
},
{
"page": "shop",
"device": "desktop",
"speed": 97,
"access": 98
}
]
},
"aurel-editorial": {
"speed": 84,
"access": 95,
"below": [],
"pages": [
{
"page": "home",
"device": "mobile",
"speed": 74,
"access": 94
},
{
"page": "home",
"device": "desktop",
"speed": 96,
"access": 95
},
{
"page": "shop",
"device": "mobile",
"speed": 71,
"access": 94
},
{
"page": "shop",
"device": "desktop",
"speed": 93,
"access": 95
}
]
},
"starter-gallery": {
"speed": 79,
"access": 96,
"below": [],
"pages": [
{
"page": "home",
"device": "mobile",
"speed": 69,
"access": 95
},
{
"page": "home",
"device": "desktop",
"speed": 91,
"access": 96
},
{
"page": "shop",
"device": "mobile",
"speed": 66,
"access": 95
},
{
"page": "shop",
"device": "desktop",
"speed": 88,
"access": 96
}
]
},
"starter-warehouse": {
"speed": 76,
"access": 93,
"below": [],
"pages": [
{
"page": "home",
"device": "mobile",
"speed": 66,
"access": 92
},
{
"page": "home",
"device": "desktop",
"speed": 88,
"access": 93
},
{
"page": "shop",
"device": "mobile",
"speed": 63,
"access": 92
},
{
"page": "shop",
"device": "desktop",
"speed": 85,
"access": 93
}
]
},
"starter-larder": {
"speed": 51,
"access": 94,
"below": [
"speed"
],
"pages": [
{
"page": "home",
"device": "mobile",
"speed": 41,
"access": 93
},
{
"page": "home",
"device": "desktop",
"speed": 63,
"access": 94
},
{
"page": "shop",
"device": "mobile",
"speed": 38,
"access": 93
},
{
"page": "shop",
"device": "desktop",
"speed": 60,
"access": 94
}
]
},
"starter-salon": {
"speed": 82,
"access": 97,
"below": [],
"pages": [
{
"page": "home",
"device": "mobile",
"speed": 72,
"access": 96
},
{
"page": "home",
"device": "desktop",
"speed": 94,
"access": 97
},
{
"page": "shop",
"device": "mobile",
"speed": 69,
"access": 96
},
{
"page": "shop",
"device": "desktop",
"speed": 91,
"access": 97
}
]
},
"starter-workshop": {
"speed": 80,
"access": 96,
"below": [],
"pages": [
{
"page": "home",
"device": "mobile",
"speed": 70,
"access": 95
},
{
"page": "home",
"device": "desktop",
"speed": 92,
"access": 96
},
{
"page": "shop",
"device": "mobile",
"speed": 67,
"access": 95
},
{
"page": "shop",
"device": "desktop",
"speed": 89,
"access": 96
}
]
},
"starter-commission": {
"speed": 78,
"access": 92,
"below": [],
"pages": [
{
"page": "home",
"device": "mobile",
"speed": 68,
"access": 91
},
{
"page": "home",
"device": "desktop",
"speed": 90,
"access": 92
},
{
"page": "shop",
"device": "mobile",
"speed": 65,
"access": 91
},
{
"page": "shop",
"device": "desktop",
"speed": 87,
"access": 92
}
]
}
},
"pages": [
{
"id": "home",
"words": "Home"
},
{
"id": "shop",
"words": "Shop page"
}
],
"devices": [
{
"id": "mobile",
"words": "Phone"
},
{
"id": "desktop",
"words": "Computer"
}
]
},
"GET /control/staying": {
"ok": true,
"shops": 12,
"after": {
"months": 3,
"stayed": 3,
"of": 3,
"firstOn": null
},
"sold": {
"of": 1,
"stayed": 1
},
"went": {
"of": 0,
"neverSold": 0
},
"leaving": {
"month": 1,
"count": 1,
"of": 2,
"trial": false
},
"ending": [
"lisgar",
"driftwood",
"goldhawk"
],
"months": [
{
"month": "2026-08",
"joined": 1,
"here": [
1,
1,
1,
1
]
},
{
"month": "2026-09",
"joined": 1,
"here": [
1,
1,
1
]
},
{
"month": "2026-10",
"joined": 3,
"here": [
3,
3
]
},
{
"month": "2026-11",
"joined": 2,
"here": [
2
]
},
{
"month": "2026-12",
"joined": 4,
"here": []
}
]
},
"GET /control/support/speed": {
"ok": true,
"speed": {
"minutes": 0,
"answered": 1
}
},
"GET /control/take-downs": {
"ok": true,
"items": [
{
"id": "marchmount_d6904daad547b6f2",
"address": null,
"photo": null,
"was": "published",
"state": "down",
"by": "admin@example.com",
"turn": 1,
"ticketId": null,
"reportId": null,
"again": null,
"back": null,
"shopId": "marchmount",
"productId": "walk-knife",
"title": "Bookbinder’s switchblade",
"reason": "banned",
"why": "Switchblades can’t be sold on Colophon. Our terms list what can’t.",
"at": "2026-12-26T15:00:00.000Z",
"history": [
{
"at": "2026-12-26T15:00:00.000Z",
"by": "admin@example.com",
"what": "down"
}
],
"onSale": false,
"gone": false,
"answered": false,
"shopName": "Marchmount Bread",
"website": {
"starter": "starter-larder",
"style": "harvest"
},
"testShop": false,
"french": false
},
{
"id": "fieldnote_fab714a04a64a2b2",
"address": null,
"photo": null,
"was": "published",
"state": "back",
"by": "admin@example.com",
"turn": 1,
"ticketId": null,
"reportId": null,
"again": null,
"back": {
"at": "2026-12-01T15:00:00.000Z",
"by": "admin@example.com",
"onSale": true
},
"shopId": "fieldnote",
"productId": "walk-map",
"title": "Hand-drawn city map",
"reason": "copied",
"why": "Somebody told us this is their work, and that you don’t have their permission to sell it.",
"at": "2026-11-27T15:00:00.000Z",
"history": [
{
"at": "2026-11-27T15:00:00.000Z",
"by": "admin@example.com",
"what": "down"
},
{
"at": "2026-12-01T15:00:00.000Z",
"by": "admin@example.com",
"what": "back"
}
],
"onSale": null,
"gone": false,
"answered": false,
"shopName": "Fieldnote Goods",
"website": {
"starter": "starter-warehouse",
"style": "signal"
},
"testShop": false,
"french": false
}
],
"look": [
{
"key": "walk-replica:replica",
"shopId": "marchmount",
"shopName": "Marchmount Bread",
"website": {
"starter": "starter-larder",
"style": "harvest"
},
"productId": "walk-replica",
"title": "Replica enamel mug",
"at": "2026-12-27T15:00:00.000Z",
"found": "Fakes: replica"
}
],
"waiting": 1
},
"GET /control/tax-watch": {
"ok": true,
"since": "2025-12-28T15:00:00.000Z",
"lines": [
{
"id": "gst",
"label": "GST/HST, all of Canada",
"total": 0,
"limit": 3000000,
"percent": 0,
"state": "ok",
"words": "$0 of $30,000 over the last 12 months."
},
{
"id": "qc",
"label": "Quebec sales tax (QST), sales to Quebec",
"total": 0,
"limit": 3000000,
"percent": 0,
"state": "ok",
"words": "$0 of $30,000 over the last 12 months."
},
{
"id": "bc",
"label": "British Columbia PST, sales to British Columbia",
"total": 0,
"limit": 1000000,
"percent": 0,
"state": "ok",
"words": "$0 of $10,000 over the last 12 months."
}
],
"byProvince": {},
"states": [],
"attention": false
},
"GET /control/team": {
"ok": true,
"you": "admin@example.com",
"canChange": true,
"members": [
{
"email": "admin@example.com",
"job": "owner",
"fixed": true,
"lastDidAt": "2026-12-28T15:00:00.000Z"
}
]
},
"GET /control/test-shop": {
"ok": true,
"testShop": {
"shopId": "lmb-test-shop",
"pressName": "Test Press",
"kind": "books",
"services": false,
"kindWords": "Book test shop",
"status": "live",
"version": "1.2.146-g9ad3f1c02b67",
"updatedAt": "2026-12-28T06:00:00.000Z",
"storefrontUrl": "http://127.0.0.1:5173",
"adminUrl": "http://127.0.0.1:5173/admin/",
"lastUpdate": {
"ok": true,
"version": "1.2.146-g9ad3f1c02b67",
"at": "2026-12-28T05:50:00.000Z",
"error": null
},
"checkout": {
"ready": false,
"action": "Connect test checkout. the test shop has no payments connected yet (setup step 7)."
},
"cardKey": true,
"lastCheck": {
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"version": "demo",
"failedCheck": null
},
"health": {
"level": "ok",
"reasons": []
},
"scenario": "live-paying",
"samplePaymentsState": "live",
"requireTwoStep": false,
"sampleDomains": []
},
"testShops": [
{
"shopId": "lmb-test-shop",
"pressName": "Test Press",
"kind": "books",
"services": false,
"kindWords": "Book test shop",
"status": "live",
"version": "1.2.146-g9ad3f1c02b67",
"updatedAt": "2026-12-28T06:00:00.000Z",
"storefrontUrl": "http://127.0.0.1:5173",
"adminUrl": "http://127.0.0.1:5173/admin/",
"lastUpdate": {
"ok": true,
"version": "1.2.146-g9ad3f1c02b67",
"at": "2026-12-28T05:50:00.000Z",
"error": null
},
"checkout": {
"ready": false,
"action": "Connect test checkout. the test shop has no payments connected yet (setup step 7)."
},
"cardKey": true,
"lastCheck": {
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"version": "demo",
"failedCheck": null
},
"health": {
"level": "ok",
"reasons": []
},
"scenario": "live-paying",
"samplePaymentsState": "live",
"requireTwoStep": false,
"sampleDomains": []
},
{
"shopId": "test-goods",
"pressName": "Test Goods",
"kind": "general",
"services": false,
"kindWords": "General test shop",
"status": "live",
"version": "1.2.146-g9ad3f1c02b67",
"updatedAt": "2026-12-28T06:00:00.000Z",
"storefrontUrl": "https://lmb-test-goods.example",
"adminUrl": "https://lmb-test-goods.example/admin/",
"lastUpdate": {
"ok": true,
"version": "1.2.146-g9ad3f1c02b67",
"at": "2026-12-28T05:50:00.000Z",
"error": null
},
"checkout": {
"ready": false,
"action": "Connect test checkout. the test shop has no payments connected yet (setup step 7)."
},
"cardKey": true,
"lastCheck": {
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"version": "demo",
"failedCheck": null
},
"health": {
"level": "ok",
"reasons": []
},
"scenario": "live-paying",
"samplePaymentsState": "live",
"requireTwoStep": false,
"sampleDomains": []
}
],
"scenarios": [
{
"id": "day-1",
"label": "Day-1 new shop",
"summary": "Private wall on, Day-1 onboarding wizard at step 1, 14-day free trial, no card.",
"billingPreset": "fresh-trial",
"privateWall": true,
"onboardingMode": "day-1",
"releaseCheckReady": false
},
{
"id": "mid-setup",
"label": "Mid-setup shop",
"summary": "Private wall on, half-finished setup guide ready to practise orders and open.",
"billingPreset": "fresh-trial",
"privateWall": true,
"onboardingMode": "mid-setup",
"releaseCheckReady": false
},
{
"id": "trial-ending",
"label": "Trial ending soon",
"summary": "Open shop on day 12 of 14 free trial, amber trial banner, no card yet.",
"billingPreset": "trial-ending",
"privateWall": false,
"onboardingMode": "keep",
"releaseCheckReady": true
},
{
"id": "live-paying",
"label": "Live paying shop",
"summary": "Open shop, active paid plan, Visa 4242, 3 past invoices, full sample data (release-check ready).",
"billingPreset": "active-paid",
"privateWall": false,
"onboardingMode": "restore-open",
"releaseCheckReady": true
},
{
"id": "payment-declined",
"label": "Payment declined",
"summary": "Open shop, red declined-payment banner with Pay now, expiring card, and usage heads-up.",
"billingPreset": "payment-declined",
"privateWall": false,
"onboardingMode": "keep",
"releaseCheckReady": true
},
{
"id": "paused",
"label": "Paused shop",
"summary": "Admin locked to Plan & billing; storefront shows the short-break page.",
"billingPreset": "paused",
"privateWall": false,
"onboardingMode": "keep",
"releaseCheckReady": false
},
{
"id": "closed",
"label": "Closed shop",
"summary": "Admin locked to Plan & billing with 90-day download; storefront shows the closed page.",
"billingPreset": "closed",
"privateWall": false,
"onboardingMode": "keep",
"releaseCheckReady": false
}
]
},
"GET /control/today": {
"ok": true,
"counts": {
"shops": 12,
"live": 12,
"trial": 3,
"paying": 7,
"paused": 1,
"closed": 1,
"signupsThisWeek": 1,
"failedPayments": 2
},
"monthlyIncome": 4840,
"currency": "CAD",
"otherIncome": {},
"needs": [
{
"kind": "shop",
"shopId": "carlaw",
"words": "Carlaw Ceramics: in the repair queue: carlawceramics.example stopped pointing at the shop",
"go": "#shops",
"problems": [
{
"what": "repair",
"check": "web-address",
"repairId": "32753a3c3b9eae3dc03ac7d8ebe86304",
"at": "2026-12-28T15:00:00.000Z",
"problem": "carlawceramics.example stopped pointing at the shop",
"detail": "The address's records changed at the press's domain company on Monday. The shop still answers on its own .web.app address.",
"words": "in the repair queue: carlawceramics.example stopped pointing at the shop"
}
]
},
{
"kind": "shop",
"shopId": "driftwood",
"words": "Driftwood Prints: in the repair queue: The stockroom hasn't synced for two days",
"go": "#shops",
"problems": [
{
"what": "repair",
"check": "stockroom-sync",
"repairId": "53caa2082add7b6b6f6f4339f4ff3837",
"at": "2026-12-28T15:00:00.000Z",
"problem": "The stockroom hasn't synced for two days",
"detail": "The last sync was from a phone that has been offline since the weekend fair.",
"words": "in the repair queue: The stockroom hasn't synced for two days"
},
{
"what": "backup",
"at": "2026-12-28T15:00:00.000Z",
"detail": null,
"words": "the backup check is failing"
}
]
},
{
"kind": "payment",
"shopId": "paper-wasp",
"words": "Paper Wasp Goods: their plan payment failed",
"go": "#shops",
"canRemind": false,
"remindedAt": null,
"noBillingEmail": false,
"since": "2026-12-28T15:00:00.000Z",
"access": "paused"
},
{
"kind": "payment",
"shopId": "carlaw",
"words": "Carlaw Ceramics: their plan payment failed",
"go": "#shops",
"canRemind": true,
"remindedAt": null,
"noBillingEmail": false,
"since": "2026-12-28T15:00:00.000Z",
"access": "open"
},
{
"kind": "drift",
"shopId": "carlaw",
"words": "Carlaw Ceramics may be drifting away: no orders in the last 4 weeks (5 the 4 before); no one signed in for 40 days (check-in email sent)",
"go": "#shops",
"reasons": [
"no orders in the last 4 weeks (5 the 4 before)",
"no one signed in for 40 days"
],
"checkedInAt": "2026-12-28T15:00:00.000Z"
},
{
"kind": "move",
"shopId": "marchmount",
"words": "Marchmount Bread is part-way through moving from their old shop: 4 of 5 parts done, still to do pages and old links (last part done 10 days ago; the shop emailed them a reminder 2026-12-25)",
"go": "#shops",
"done": 4,
"of": 5,
"left": [
"Pages and old links"
],
"days": 10
},
{
"kind": "newsletter",
"shopId": "marchmount",
"words": "Marchmount Bread’ newsletter \"Fair weekend\" stopped part-way: Too many emails bounced, so sending stopped.",
"go": "#shops",
"subject": "Fair weekend",
"why": "Too many emails bounced, so sending stopped."
},
{
"kind": "search",
"shopId": "lisgar",
"words": "Lisgar Beauty’ website is hidden from Google: the home page tells Google to leave it out.",
"go": "#search"
},
{
"kind": "domain",
"shopId": "carlaw",
"words": "Carlaw Ceramics: carlawceramics.example stopped opening the shop",
"go": "#shops",
"domain": "carlawceramics.example",
"brokeAt": "2026-12-28T15:00:00.000Z",
"emailedAt": null,
"checkedAt": null,
"expiresAt": null,
"main": true,
"own": "carlaw.shops.example",
"standIn": false
},
{
"kind": "parcels",
"shopId": "marchmount",
"words": "Marchmount Bread: 1 Chit Chats order with a problem, and 1 order waiting over 3 days for tracking",
"go": "#apps",
"refused": false,
"problems": 1,
"late": true
},
{
"kind": "date",
"pressId": "walk-any",
"words": "Call the printer about the new boxes",
"note": "",
"on": "",
"go": "#ahead/walk-any"
},
{
"kind": "privacy",
"pressId": "walkprivacy1",
"words": "A privacy request is due 2027-01-01",
"what": "copy",
"left": 4,
"at": "2027-01-01T12:00:00.000Z",
"go": "#privacy/walkprivacy1"
},
{
"kind": "autopilot",
"pressId": "left:",
"what": "left",
"title": "Colophon itself",
"why": null,
"count": 1,
"at": "2026-12-28T00:36:00.000Z",
"go": "#autopilot",
"words": "Autopilot left something for you"
},
{
"kind": "reach",
"pressId": "walkreach2",
"words": "Write to Winter Makers’ Market again",
"name": "Winter Makers’ Market",
"note": "Asked for a table and cards in the bags.",
"first": false,
"go": "#reach"
},
{
"kind": "repairs",
"count": 2,
"words": "2 items in the repair queue",
"go": "#repairs"
},
{
"kind": "support",
"count": 3,
"words": "3 support requests waiting",
"go": "#tickets",
"tickets": [
{
"id": "7d8fbdcbf23c",
"shopId": "carlaw",
"pressName": "Carlaw Ceramics",
"email": "lou@example.com",
"subject": "My web address stopped working",
"at": "2026-12-28T15:00:00.000Z"
},
{
"id": "e31ae8f62b6f",
"shopId": "driftwood",
"pressName": "Driftwood Prints",
"email": "dee@example.com",
"subject": "Can I sell prints in two sizes?",
"at": "2026-12-28T15:00:00.000Z"
},
{
"id": "1fdfc99aa263",
"shopId": "lisgar",
"pressName": "Lisgar Beauty",
"email": "owner@example.com",
"subject": "Can I sell one hand cream in two sizes?",
"at": "2026-12-28T15:00:00.000Z"
}
]
},
{
"kind": "recovery",
"count": 1,
"words": "1 account recovery to check",
"go": "#recoveries"
}
],
"snoozed": [],
"owners": {
"lisgar": "Ada",
"paper-wasp": "Wes",
"fieldnote": "Ada",
"marchmount": "Kit",
"carlaw": "Lou",
"driftwood": "Dee",
"northline": "Noor",
"alder-hair": "Ines",
"ridgeway-denim": "Theo",
"small-hours": "Mina",
"goldhawk": "Sam"
},
"faces": [
{
"shopId": "lisgar",
"name": "Lisgar Beauty",
"website": {
"starter": "starter-ritual",
"style": "apricot"
},
"live": true,
"health": "ok",
"createdAt": "2026-12-19T15:00:00.000Z",
"week": 1,
"firstOrderOn": "2026-12-26"
},
{
"shopId": "paper-wasp",
"name": "Paper Wasp Goods",
"website": {
"starter": "juniper-catalogue",
"style": "acid"
},
"live": true,
"health": "watch",
"createdAt": "2026-12-17T15:00:00.000Z",
"week": 0,
"firstOrderOn": null
},
{
"shopId": "fieldnote",
"name": "Fieldnote Goods",
"website": {
"starter": "starter-warehouse",
"style": "signal"
},
"live": true,
"health": "ok",
"createdAt": "2026-11-02T15:00:00.000Z",
"week": 11,
"firstOrderOn": "2026-11-15"
},
{
"shopId": "marchmount",
"name": "Marchmount Bread",
"website": {
"starter": "starter-larder",
"style": "harvest"
},
"live": true,
"health": "ok",
"createdAt": "2026-10-06T15:00:00.000Z",
"week": 18,
"firstOrderOn": "2026-10-12"
},
{
"shopId": "carlaw",
"name": "Carlaw Ceramics",
"website": {
"starter": "starter-homeware",
"style": "wine"
},
"live": true,
"health": "problem",
"createdAt": "2026-10-15T15:00:00.000Z",
"week": 0,
"firstOrderOn": "2026-11-21"
},
{
"shopId": "driftwood",
"name": "Driftwood Prints",
"website": null,
"live": true,
"health": "problem",
"createdAt": "2026-12-28T15:00:00.000Z",
"week": 0,
"firstOrderOn": null
},
{
"shopId": "northline",
"name": "Northline Outfitters",
"website": {
"starter": "starter-expedition",
"style": "harbour"
},
"live": true,
"health": "ok",
"createdAt": "2026-08-19T15:00:00.000Z",
"week": 31,
"firstOrderOn": "2026-10-07"
},
{
"shopId": "alder-hair",
"name": "Alder Hair Room",
"website": {
"starter": "starter-salon",
"style": "sage"
},
"live": true,
"health": "ok",
"createdAt": "2026-09-23T15:00:00.000Z",
"week": 18,
"firstOrderOn": "2026-10-07"
},
{
"shopId": "ridgeway-denim",
"name": "Ridgeway Denim",
"website": {
"starter": "starter-wardrobe",
"style": "bone"
},
"live": true,
"health": "ok",
"createdAt": "2026-10-21T15:00:00.000Z",
"week": 14,
"firstOrderOn": "2026-10-26"
},
{
"shopId": "small-hours",
"name": "Small Hours Prints",
"website": {
"starter": "starter-gallery",
"style": "linen"
},
"live": true,
"health": "ok",
"createdAt": "2026-11-14T15:00:00.000Z",
"week": 9,
"firstOrderOn": "2026-11-16"
},
{
"shopId": "goldhawk",
"name": "Goldhawk Upholstery",
"website": {
"starter": "starter-commission",
"style": "cedar"
},
"live": true,
"health": "ok",
"createdAt": "2026-12-16T15:00:00.000Z",
"week": 1,
"firstOrderOn": "2026-12-27"
}
],
"role": "super-admin",
"unread": []
},
"GET /control/today-notes": {
"ok": true,
"notes": {}
},
"GET /control/waitlist": {
"ok": true,
"waiting": 6,
"people": [
{
"email": "stickers@example.com",
"name": "",
"press": "",
"plan": "stockroom",
"joinedAt": "2026-10-28T08:10:00Z",
"invited": false
},
{
"email": "tees@example.com",
"name": "Jo",
"press": "Ink & Thread",
"plan": "shop",
"joinedAt": "2026-10-27T19:30:00Z",
"invited": false
},
{
"email": "chapbooks@example.com",
"name": "Cy",
"press": "Clover Records",
"plan": "both",
"joinedAt": "2026-10-26T09:30:00Z",
"invited": true
},
{
"email": "comics@example.com",
"name": "Marco",
"press": "Gutter Comics",
"plan": "both",
"joinedAt": "2026-10-25T10:05:00Z",
"invited": false
},
{
"email": "poems@example.com",
"name": "Priya",
"press": "Small Hours Poetry",
"plan": "shop",
"joinedAt": "2026-10-23T16:45:00Z",
"invited": false
},
{
"email": "linocut@example.com",
"name": "Lou",
"press": "Linocut Lane",
"plan": "both",
"joinedAt": "2026-10-21T11:20:00Z",
"invited": false
},
{
"email": "riso@example.com",
"name": "Rae",
"press": "Riso Rabbit",
"plan": "shop",
"joinedAt": "2026-10-20T15:00:00Z",
"invited": false
}
],
"inTheMaking": []
},
"POST /control/access-requests {\"shopId\":\"alder-hair\"}": {
"ok": true,
"requests": []
},
"POST /control/access-requests {\"shopId\":\"driftwood\"}": {
"ok": true,
"requests": []
},
"POST /control/access-requests {\"shopId\":\"fieldnote\"}": {
"ok": true,
"requests": []
},
"POST /control/access-requests {\"shopId\":\"goldhawk\"}": {
"ok": true,
"requests": []
},
"POST /control/access-requests {\"shopId\":\"marchmount\"}": {
"ok": true,
"requests": []
},
"POST /control/access-requests {\"shopId\":\"carlaw\"}": {
"ok": true,
"requests": []
},
"POST /control/access-requests {\"shopId\":\"lmb-test-shop\"}": {
"ok": true,
"requests": []
},
"POST /control/access-requests {\"shopId\":\"lisgar\"}": {
"ok": true,
"requests": []
},
"POST /control/access-requests {\"shopId\":\"northline\"}": {
"ok": true,
"requests": []
},
"POST /control/access-requests {\"shopId\":\"paper-lantern\"}": {
"ok": true,
"requests": []
},
"POST /control/access-requests {\"shopId\":\"paper-wasp\"}": {
"ok": true,
"requests": []
},
"POST /control/access-requests {\"shopId\":\"ridgeway-denim\"}": {
"ok": true,
"requests": []
},
"POST /control/access-requests {\"shopId\":\"small-hours\"}": {
"ok": true,
"requests": []
},
"POST /control/access-requests {\"shopId\":\"test-goods\"}": {
"ok": true,
"requests": []
},
"POST /control/activity": {
"ok": true,
"entries": [
{
"id": "2026-12-28T15:00:00.000Z-waitlist-invite-5e84020b4f",
"at": "2026-12-28T15:00:00.000Z",
"by": "admin@example.com",
"what": "waitlist-invite",
"shopId": null,
"detail": {
"email": "chapbooks@example.com"
},
"keepUntil": "2027-12-28T15:00:00.000Z"
},
{
"id": "2026-12-28T15:00:00.000Z-fee-change-scheduled-5b2eaeb9bb",
"at": "2026-12-28T15:00:00.000Z",
"by": "admin@example.com",
"what": "fee-change-scheduled",
"shopId": "carlaw",
"detail": {
"by": "admin@example.com",
"reason": "Carlaw Ceramics sells mostly at markets; half a percent online.",
"from": {
"basisPoints": 0,
"refunded": true
},
"to": {
"basisPoints": 50,
"refunded": true
},
"startsAt": "2027-01-27T15:00:00.000Z"
},
"keepUntil": "2027-12-28T15:00:00.000Z"
},
{
"id": "2026-12-28T15:00:00.000Z-work-planned-a6c2d9eb36",
"at": "2026-12-28T15:00:00.000Z",
"by": "admin@example.com",
"what": "work-planned",
"shopId": null,
"detail": {
"words": "The shop admin may be slow or closed. Shops’ websites and checkout keep working.",
"on": "2027-01-02T11:00:00.000Z"
},
"keepUntil": "2027-12-28T15:00:00.000Z"
},
{
"id": "2026-12-28T15:00:00.000Z-autopilot-cc043c8ccf",
"at": "2026-12-28T15:00:00.000Z",
"by": "autopilot",
"what": "autopilot",
"shopId": "carlaw",
"detail": {
"job": "repairs-again",
"title": "Fix shops that need a repair",
"words": "Still there: carlawceramics.example stopped pointing at the shop",
"thing": "Carlaw Ceramics"
},
"keepUntil": "2027-12-28T15:00:00.000Z"
},
{
"id": "2026-12-28T15:00:00.000Z-autopilot-50eeb06898",
"at": "2026-12-28T15:00:00.000Z",
"by": "autopilot",
"what": "autopilot",
"shopId": "driftwood",
"detail": {
"job": "repairs-again",
"title": "Fix shops that need a repair",
"words": "Still there: The stockroom hasn't synced for two days",
"thing": "Driftwood Prints"
},
"keepUntil": "2027-12-28T15:00:00.000Z"
}
]
},
"POST /control/app-use": {
"ok": true,
"byApp": {
"app_5a4bf71437ef6a0b": {
"shops": 2,
"recent": 2,
"testing": 0
}
},
"failing": [
{
"appId": "app_5a4bf71437ef6a0b",
"alerts": 3,
"lastError": "answered 502",
"lastFailedAt": "2026-12-28T15:00:00.000Z",
"shops": 2,
"appName": "Stock Counter"
}
],
"failingDays": 7
},
"POST /control/approvals {\"shopId\":\"alder-hair\"}": {
"ok": true,
"shopId": "alder-hair",
"types": [
{
"typeId": "supplements",
"name": "Supplements",
"why": "Health products have rules about what they may claim, and card companies ask us to check them before they go on sale.",
"state": "not-asked",
"reason": "",
"answeredAt": null,
"answeredBy": null,
"note": "",
"askedAt": null
},
{
"typeId": "cbd",
"name": "CBD and hemp",
"why": "Card companies allow CBD and hemp only in some places and with some licences, so we check before it goes on sale.",
"state": "not-asked",
"reason": "",
"answeredAt": null,
"answeredBy": null,
"note": "",
"askedAt": null
},
{
"typeId": "alcohol",
"name": "Wine, beer and spirits",
"why": "Selling alcohol needs a licence where you are, and card companies ask us to check it before it goes on sale.",
"state": "not-asked",
"reason": "",
"answeredAt": null,
"answeredBy": null,
"note": "",
"askedAt": null
}
]
},
"POST /control/approvals {\"shopId\":\"driftwood\"}": {
"ok": true,
"shopId": "driftwood",
"types": [
{
"typeId": "supplements",
"name": "Supplements",
"why": "Health products have rules about what they may claim, and card companies ask us to check them before they go on sale.",
"state": "not-asked",
"reason": "",
"answeredAt": null,
"answeredBy": null,
"note": "",
"askedAt": null
},
{
"typeId": "cbd",
"name": "CBD and hemp",
"why": "Card companies allow CBD and hemp only in some places and with some licences, so we check before it goes on sale.",
"state": "not-asked",
"reason": "",
"answeredAt": null,
"answeredBy": null,
"note": "",
"askedAt": null
},
{
"typeId": "alcohol",
"name": "Wine, beer and spirits",
"why": "Selling alcohol needs a licence where you are, and card companies ask us to check it before it goes on sale.",
"state": "not-asked",
"reason": "",
"answeredAt": null,
"answeredBy": null,
"note": "",
"askedAt": null
}
]
},
"POST /control/approvals {\"shopId\":\"fieldnote\"}": {
"ok": true,
"shopId": "fieldnote",
"types": [
{
"typeId": "supplements",
"name": "Supplements",
"why": "Health products have rules about what they may claim, and card companies ask us to check them before they go on sale.",
"state": "not-asked",
"reason": "",
"answeredAt": null,
"answeredBy": null,
"note": "",
"askedAt": null
},
{
"typeId": "cbd",
"name": "CBD and hemp",
"why": "Card companies allow CBD and hemp only in some places and with some licences, so we check before it goes on sale.",
"state": "not-asked",
"reason": "",
"answeredAt": null,
"answeredBy": null,
"note": "",
"askedAt": null
},
{
"typeId": "alcohol",
"name": "Wine, beer and spirits",
"why": "Selling alcohol needs a licence where you are, and card companies ask us to check it before it goes on sale.",
"state": "not-asked",
"reason": "",
"answeredAt": null,
"answeredBy": null,
"note": "",
"askedAt": null
}
]
},
"POST /control/approvals {\"shopId\":\"goldhawk\"}": {
"ok": true,
"shopId": "goldhawk",
"types": [
{
"typeId": "supplements",
"name": "Supplements",
"why": "Health products have rules about what they may claim, and card companies ask us to check them before they go on sale.",
"state": "not-asked",
"reason": "",
"answeredAt": null,
"answeredBy": null,
"note": "",
"askedAt": null
},
{
"typeId": "cbd",
"name": "CBD and hemp",
"why": "Card companies allow CBD and hemp only in some places and with some licences, so we check before it goes on sale.",
"state": "not-asked",
"reason": "",
"answeredAt": null,
"answeredBy": null,
"note": "",
"askedAt": null
},
{
"typeId": "alcohol",
"name": "Wine, beer and spirits",
"why": "Selling alcohol needs a licence where you are, and card companies ask us to check it before it goes on sale.",
"state": "not-asked",
"reason": "",
"answeredAt": null,
"answeredBy": null,
"note": "",
"askedAt": null
}
]
},
"POST /control/approvals {\"shopId\":\"marchmount\"}": {
"ok": true,
"shopId": "marchmount",
"types": [
{
"typeId": "supplements",
"name": "Supplements",
"why": "Health products have rules about what they may claim, and card companies ask us to check them before they go on sale.",
"state": "not-asked",
"reason": "",
"answeredAt": null,
"answeredBy": null,
"note": "",
"askedAt": null
},
{
"typeId": "cbd",
"name": "CBD and hemp",
"why": "Card companies allow CBD and hemp only in some places and with some licences, so we check before it goes on sale.",
"state": "not-asked",
"reason": "",
"answeredAt": null,
"answeredBy": null,
"note": "",
"askedAt": null
},
{
"typeId": "alcohol",
"name": "Wine, beer and spirits",
"why": "Selling alcohol needs a licence where you are, and card companies ask us to check it before it goes on sale.",
"state": "not-asked",
"reason": "",
"answeredAt": null,
"answeredBy": null,
"note": "",
"askedAt": null
}
]
},
"POST /control/approvals {\"shopId\":\"carlaw\"}": {
"ok": true,
"shopId": "carlaw",
"types": [
{
"typeId": "supplements",
"name": "Supplements",
"why": "Health products have rules about what they may claim, and card companies ask us to check them before they go on sale.",
"state": "not-asked",
"reason": "",
"answeredAt": null,
"answeredBy": null,
"note": "",
"askedAt": null
},
{
"typeId": "cbd",
"name": "CBD and hemp",
"why": "Card companies allow CBD and hemp only in some places and with some licences, so we check before it goes on sale.",
"state": "not-asked",
"reason": "",
"answeredAt": null,
"answeredBy": null,
"note": "",
"askedAt": null
},
{
"typeId": "alcohol",
"name": "Wine, beer and spirits",
"why": "Selling alcohol needs a licence where you are, and card companies ask us to check it before it goes on sale.",
"state": "not-asked",
"reason": "",
"answeredAt": null,
"answeredBy": null,
"note": "",
"askedAt": null
}
]
},
"POST /control/approvals {\"shopId\":\"lmb-test-shop\"}": {
"ok": true,
"shopId": "lmb-test-shop",
"types": [
{
"typeId": "supplements",
"name": "Supplements",
"why": "Health products have rules about what they may claim, and card companies ask us to check them before they go on sale.",
"state": "not-asked",
"reason": "",
"answeredAt": null,
"answeredBy": null,
"note": "",
"askedAt": null
},
{
"typeId": "cbd",
"name": "CBD and hemp",
"why": "Card companies allow CBD and hemp only in some places and with some licences, so we check before it goes on sale.",
"state": "not-asked",
"reason": "",
"answeredAt": null,
"answeredBy": null,
"note": "",
"askedAt": null
},
{
"typeId": "alcohol",
"name": "Wine, beer and spirits",
"why": "Selling alcohol needs a licence where you are, and card companies ask us to check it before it goes on sale.",
"state": "not-asked",
"reason": "",
"answeredAt": null,
"answeredBy": null,
"note": "",
"askedAt": null
}
]
},
"POST /control/approvals {\"shopId\":\"lisgar\"}": {
"ok": true,
"shopId": "lisgar",
"types": [
{
"typeId": "supplements",
"name": "Supplements",
"why": "Health products have rules about what they may claim, and card companies ask us to check them before they go on sale.",
"state": "not-asked",
"reason": "",
"answeredAt": null,
"answeredBy": null,
"note": "",
"askedAt": null
},
{
"typeId": "cbd",
"name": "CBD and hemp",
"why": "Card companies allow CBD and hemp only in some places and with some licences, so we check before it goes on sale.",
"state": "not-asked",
"reason": "",
"answeredAt": null,
"answeredBy": null,
"note": "",
"askedAt": null
},
{
"typeId": "alcohol",
"name": "Wine, beer and spirits",
"why": "Selling alcohol needs a licence where you are, and card companies ask us to check it before it goes on sale.",
"state": "not-asked",
"reason": "",
"answeredAt": null,
"answeredBy": null,
"note": "",
"askedAt": null
}
]
},
"POST /control/approvals {\"shopId\":\"northline\"}": {
"ok": true,
"shopId": "northline",
"types": [
{
"typeId": "supplements",
"name": "Supplements",
"why": "Health products have rules about what they may claim, and card companies ask us to check them before they go on sale.",
"state": "not-asked",
"reason": "",
"answeredAt": null,
"answeredBy": null,
"note": "",
"askedAt": null
},
{
"typeId": "cbd",
"name": "CBD and hemp",
"why": "Card companies allow CBD and hemp only in some places and with some licences, so we check before it goes on sale.",
"state": "not-asked",
"reason": "",
"answeredAt": null,
"answeredBy": null,
"note": "",
"askedAt": null
},
{
"typeId": "alcohol",
"name": "Wine, beer and spirits",
"why": "Selling alcohol needs a licence where you are, and card companies ask us to check it before it goes on sale.",
"state": "not-asked",
"reason": "",
"answeredAt": null,
"answeredBy": null,
"note": "",
"askedAt": null
}
]
},
"POST /control/approvals {\"shopId\":\"paper-lantern\"}": {
"ok": true,
"shopId": "paper-lantern",
"types": [
{
"typeId": "supplements",
"name": "Supplements",
"why": "Health products have rules about what they may claim, and card companies ask us to check them before they go on sale.",
"state": "not-asked",
"reason": "",
"answeredAt": null,
"answeredBy": null,
"note": "",
"askedAt": null
},
{
"typeId": "cbd",
"name": "CBD and hemp",
"why": "Card companies allow CBD and hemp only in some places and with some licences, so we check before it goes on sale.",
"state": "not-asked",
"reason": "",
"answeredAt": null,
"answeredBy": null,
"note": "",
"askedAt": null
},
{
"typeId": "alcohol",
"name": "Wine, beer and spirits",
"why": "Selling alcohol needs a licence where you are, and card companies ask us to check it before it goes on sale.",
"state": "not-asked",
"reason": "",
"answeredAt": null,
"answeredBy": null,
"note": "",
"askedAt": null
}
]
},
"POST /control/approvals {\"shopId\":\"paper-wasp\"}": {
"ok": true,
"shopId": "paper-wasp",
"types": [
{
"typeId": "supplements",
"name": "Supplements",
"why": "Health products have rules about what they may claim, and card companies ask us to check them before they go on sale.",
"state": "not-asked",
"reason": "",
"answeredAt": null,
"answeredBy": null,
"note": "",
"askedAt": null
},
{
"typeId": "cbd",
"name": "CBD and hemp",
"why": "Card companies allow CBD and hemp only in some places and with some licences, so we check before it goes on sale.",
"state": "not-asked",
"reason": "",
"answeredAt": null,
"answeredBy": null,
"note": "",
"askedAt": null
},
{
"typeId": "alcohol",
"name": "Wine, beer and spirits",
"why": "Selling alcohol needs a licence where you are, and card companies ask us to check it before it goes on sale.",
"state": "not-asked",
"reason": "",
"answeredAt": null,
"answeredBy": null,
"note": "",
"askedAt": null
}
]
},
"POST /control/approvals {\"shopId\":\"ridgeway-denim\"}": {
"ok": true,
"shopId": "ridgeway-denim",
"types": [
{
"typeId": "supplements",
"name": "Supplements",
"why": "Health products have rules about what they may claim, and card companies ask us to check them before they go on sale.",
"state": "not-asked",
"reason": "",
"answeredAt": null,
"answeredBy": null,
"note": "",
"askedAt": null
},
{
"typeId": "cbd",
"name": "CBD and hemp",
"why": "Card companies allow CBD and hemp only in some places and with some licences, so we check before it goes on sale.",
"state": "not-asked",
"reason": "",
"answeredAt": null,
"answeredBy": null,
"note": "",
"askedAt": null
},
{
"typeId": "alcohol",
"name": "Wine, beer and spirits",
"why": "Selling alcohol needs a licence where you are, and card companies ask us to check it before it goes on sale.",
"state": "not-asked",
"reason": "",
"answeredAt": null,
"answeredBy": null,
"note": "",
"askedAt": null
}
]
},
"POST /control/approvals {\"shopId\":\"small-hours\"}": {
"ok": true,
"shopId": "small-hours",
"types": [
{
"typeId": "supplements",
"name": "Supplements",
"why": "Health products have rules about what they may claim, and card companies ask us to check them before they go on sale.",
"state": "not-asked",
"reason": "",
"answeredAt": null,
"answeredBy": null,
"note": "",
"askedAt": null
},
{
"typeId": "cbd",
"name": "CBD and hemp",
"why": "Card companies allow CBD and hemp only in some places and with some licences, so we check before it goes on sale.",
"state": "not-asked",
"reason": "",
"answeredAt": null,
"answeredBy": null,
"note": "",
"askedAt": null
},
{
"typeId": "alcohol",
"name": "Wine, beer and spirits",
"why": "Selling alcohol needs a licence where you are, and card companies ask us to check it before it goes on sale.",
"state": "not-asked",
"reason": "",
"answeredAt": null,
"answeredBy": null,
"note": "",
"askedAt": null
}
]
},
"POST /control/approvals {\"shopId\":\"test-goods\"}": {
"ok": true,
"shopId": "test-goods",
"types": [
{
"typeId": "supplements",
"name": "Supplements",
"why": "Health products have rules about what they may claim, and card companies ask us to check them before they go on sale.",
"state": "not-asked",
"reason": "",
"answeredAt": null,
"answeredBy": null,
"note": "",
"askedAt": null
},
{
"typeId": "cbd",
"name": "CBD and hemp",
"why": "Card companies allow CBD and hemp only in some places and with some licences, so we check before it goes on sale.",
"state": "not-asked",
"reason": "",
"answeredAt": null,
"answeredBy": null,
"note": "",
"askedAt": null
},
{
"typeId": "alcohol",
"name": "Wine, beer and spirits",
"why": "Selling alcohol needs a licence where you are, and card companies ask us to check it before it goes on sale.",
"state": "not-asked",
"reason": "",
"answeredAt": null,
"answeredBy": null,
"note": "",
"askedAt": null
}
]
},
"POST /control/apps {\"status\":\"in-review\"}": {
"ok": true,
"apps": [
{
"appId": "app_0498e9c127655fa3",
"makerEmail": "ana@apps.example",
"makerAccountId": "uid-ana",
"makerName": "Ana Maker",
"status": "in-review",
"onStore": false,
"draft": {
"name": "Parcel Labels",
"tagline": "Print shipping labels for your orders",
"description": "Parcel Labels for small shops.",
"category": "other",
"supportEmail": "help@apps.example",
"website": "https://apps.example/",
"installAddress": "",
"alertsAddress": "",
"alertTopics": [],
"returnAddresses": [
"https://apps.example/done"
],
"scopes": [
"write_orders"
]
},
"listing": null,
"review": {
"submittedAt": "2026-12-28T15:00:00.000Z",
"sentBack": null
},
"secretSetAt": "2026-12-28T15:00:00.000Z",
"createdAt": "2026-12-28T15:00:00.000Z",
"updatedAt": "2026-12-28T15:00:00.000Z",
"hasSecret": true,
"draftDiffers": false,
"ours": false,
"history": [
{
"at": "2026-12-28T15:00:00.000Z",
"by": "ana@apps.example",
"what": "registered"
},
{
"at": "2026-12-28T15:00:00.000Z",
"by": "ana@apps.example",
"what": "sent for review"
}
]
}
]
},
"POST /control/bill-care {\"shopId\":\"alder-hair\"}": {
"ok": true,
"shopId": "alder-hair",
"plan": true,
"trialEnd": null,
"daysLeft": null,
"canTrial": false,
"canMonths": true,
"canKeep": false,
"leavesOn": null,
"canEnd": true,
"canEndToday": true,
"closedByUs": false,
"endsByUs": false,
"planOver": false,
"card": true,
"backup": false,
"paidUntil": "2027-01-27T15:00:00.000Z",
"freeCents": 0,
"currency": "CAD",
"given": 0
},
"POST /control/bill-care {\"shopId\":\"driftwood\"}": {
"ok": true,
"shopId": "driftwood",
"plan": true,
"trialEnd": "2027-01-11T15:00:00.000Z",
"daysLeft": 14,
"canTrial": true,
"canMonths": true,
"canKeep": false,
"leavesOn": null,
"canEnd": true,
"canEndToday": true,
"closedByUs": false,
"endsByUs": false,
"planOver": false,
"card": true,
"backup": false,
"paidUntil": "2027-01-11T15:00:00.000Z",
"freeCents": 0,
"currency": "CAD",
"given": 0
},
"POST /control/bill-care {\"shopId\":\"fieldnote\"}": {
"ok": true,
"shopId": "fieldnote",
"plan": true,
"trialEnd": null,
"daysLeft": null,
"canTrial": false,
"canMonths": true,
"canKeep": false,
"leavesOn": null,
"canEnd": true,
"canEndToday": true,
"closedByUs": false,
"endsByUs": false,
"planOver": false,
"card": true,
"backup": false,
"paidUntil": "2027-01-27T15:00:00.000Z",
"freeCents": 0,
"currency": "CAD",
"given": 0
},
"POST /control/bill-care {\"shopId\":\"goldhawk\"}": {
"ok": true,
"shopId": "goldhawk",
"plan": true,
"trialEnd": "2027-01-11T15:00:00.000Z",
"daysLeft": 14,
"canTrial": true,
"canMonths": true,
"canKeep": false,
"leavesOn": null,
"canEnd": true,
"canEndToday": true,
"closedByUs": false,
"endsByUs": false,
"planOver": false,
"card": true,
"backup": false,
"paidUntil": "2027-01-11T15:00:00.000Z",
"freeCents": 0,
"currency": "CAD",
"given": 0
},
"POST /control/bill-care {\"shopId\":\"marchmount\"}": {
"ok": true,
"shopId": "marchmount",
"plan": true,
"trialEnd": null,
"daysLeft": null,
"canTrial": false,
"canMonths": true,
"canKeep": false,
"leavesOn": null,
"canEnd": true,
"canEndToday": true,
"closedByUs": false,
"endsByUs": false,
"planOver": false,
"card": true,
"backup": false,
"paidUntil": "2027-01-27T15:00:00.000Z",
"freeCents": 0,
"currency": "CAD",
"given": 0
},
"POST /control/bill-care {\"shopId\":\"carlaw\"}": {
"ok": true,
"shopId": "carlaw",
"plan": true,
"trialEnd": null,
"daysLeft": null,
"canTrial": false,
"canMonths": true,
"canKeep": false,
"leavesOn": null,
"canEnd": false,
"canEndToday": true,
"closedByUs": false,
"endsByUs": false,
"planOver": false,
"card": true,
"backup": false,
"paidUntil": "2027-01-27T15:00:00.000Z",
"freeCents": 0,
"currency": "CAD",
"given": 0
},
"POST /control/bill-care {\"shopId\":\"lisgar\"}": {
"ok": true,
"shopId": "lisgar",
"plan": true,
"trialEnd": "2027-01-11T15:00:00.000Z",
"daysLeft": 14,
"canTrial": true,
"canMonths": true,
"canKeep": false,
"leavesOn": null,
"canEnd": true,
"canEndToday": true,
"closedByUs": false,
"endsByUs": false,
"planOver": false,
"card": false,
"backup": false,
"paidUntil": "2027-01-11T15:00:00.000Z",
"freeCents": 0,
"currency": "CAD",
"given": 0
},
"POST /control/bill-care {\"shopId\":\"northline\"}": {
"ok": true,
"shopId": "northline",
"plan": true,
"trialEnd": null,
"daysLeft": null,
"canTrial": false,
"canMonths": true,
"canKeep": false,
"leavesOn": null,
"canEnd": true,
"canEndToday": true,
"closedByUs": false,
"endsByUs": false,
"planOver": false,
"card": true,
"backup": false,
"paidUntil": "2027-01-27T15:00:00.000Z",
"freeCents": 0,
"currency": "CAD",
"given": 0
},
"POST /control/bill-care {\"shopId\":\"paper-lantern\"}": {
"ok": true,
"shopId": "paper-lantern",
"plan": false
},
"POST /control/bill-care {\"shopId\":\"paper-wasp\"}": {
"ok": true,
"shopId": "paper-wasp",
"plan": true,
"trialEnd": null,
"daysLeft": null,
"canTrial": false,
"canMonths": false,
"canKeep": false,
"leavesOn": null,
"canEnd": false,
"canEndToday": true,
"closedByUs": false,
"endsByUs": false,
"planOver": false,
"card": false,
"backup": false,
"paidUntil": "2027-01-27T15:00:00.000Z",
"freeCents": 0,
"currency": "CAD",
"given": 0
},
"POST /control/bill-care {\"shopId\":\"ridgeway-denim\"}": {
"ok": true,
"shopId": "ridgeway-denim",
"plan": true,
"trialEnd": null,
"daysLeft": null,
"canTrial": false,
"canMonths": true,
"canKeep": false,
"leavesOn": null,
"canEnd": true,
"canEndToday": true,
"closedByUs": false,
"endsByUs": false,
"planOver": false,
"card": true,
"backup": false,
"paidUntil": "2027-01-27T15:00:00.000Z",
"freeCents": 0,
"currency": "CAD",
"given": 0
},
"POST /control/bill-care {\"shopId\":\"small-hours\"}": {
"ok": true,
"shopId": "small-hours",
"plan": true,
"trialEnd": null,
"daysLeft": null,
"canTrial": false,
"canMonths": true,
"canKeep": false,
"leavesOn": null,
"canEnd": true,
"canEndToday": true,
"closedByUs": false,
"endsByUs": false,
"planOver": false,
"card": true,
"backup": false,
"paidUntil": "2027-01-27T15:00:00.000Z",
"freeCents": 0,
"currency": "CAD",
"given": 0
},
"POST /control/bookings {\"shopId\":\"alder-hair\"}": {
"ok": true,
"shopId": "alder-hair",
"bookings": {
"on": false,
"changedAt": null,
"changedBy": null,
"use": {
"services": 0,
"hiddenServices": 0,
"lastDays": 0,
"nextDays": 0,
"cancelled": 0,
"paid": 0,
"fromWebsite": 0
},
"texts": null
}
},
"POST /control/bookings {\"shopId\":\"driftwood\"}": {
"ok": true,
"shopId": "driftwood",
"bookings": {
"on": false,
"changedAt": null,
"changedBy": null,
"use": {
"services": 0,
"hiddenServices": 0,
"lastDays": 0,
"nextDays": 0,
"cancelled": 0,
"paid": 0,
"fromWebsite": 0
},
"texts": null
}
},
"POST /control/bookings {\"shopId\":\"fieldnote\"}": {
"ok": true,
"shopId": "fieldnote",
"bookings": {
"on": false,
"changedAt": null,
"changedBy": null,
"use": {
"services": 0,
"hiddenServices": 0,
"lastDays": 0,
"nextDays": 0,
"cancelled": 0,
"paid": 0,
"fromWebsite": 0
},
"texts": null
}
},
"POST /control/bookings {\"shopId\":\"goldhawk\"}": {
"ok": true,
"shopId": "goldhawk",
"bookings": {
"on": false,
"changedAt": null,
"changedBy": null,
"use": {
"services": 0,
"hiddenServices": 0,
"lastDays": 0,
"nextDays": 0,
"cancelled": 0,
"paid": 0,
"fromWebsite": 0
},
"texts": null
}
},
"POST /control/bookings {\"shopId\":\"marchmount\"}": {
"ok": true,
"shopId": "marchmount",
"bookings": {
"on": false,
"changedAt": null,
"changedBy": null,
"use": {
"services": 0,
"hiddenServices": 0,
"lastDays": 0,
"nextDays": 0,
"cancelled": 0,
"paid": 0,
"fromWebsite": 0
},
"texts": null
}
},
"POST /control/bookings {\"shopId\":\"carlaw\"}": {
"ok": true,
"shopId": "carlaw",
"bookings": {
"on": false,
"changedAt": null,
"changedBy": null,
"use": {
"services": 0,
"hiddenServices": 0,
"lastDays": 0,
"nextDays": 0,
"cancelled": 0,
"paid": 0,
"fromWebsite": 0
},
"texts": null
}
},
"POST /control/bookings {\"shopId\":\"lmb-test-shop\"}": {
"ok": true,
"shopId": "lmb-test-shop",
"bookings": {
"on": false,
"changedAt": null,
"changedBy": null,
"use": {
"services": 0,
"hiddenServices": 0,
"lastDays": 0,
"nextDays": 0,
"cancelled": 0,
"paid": 0,
"fromWebsite": 0
},
"texts": null
}
},
"POST /control/bookings {\"shopId\":\"lisgar\"}": {
"ok": true,
"shopId": "lisgar",
"bookings": {
"on": false,
"changedAt": null,
"changedBy": null,
"use": {
"services": 0,
"hiddenServices": 0,
"lastDays": 0,
"nextDays": 0,
"cancelled": 0,
"paid": 0,
"fromWebsite": 0
},
"texts": null
}
},
"POST /control/bookings {\"shopId\":\"northline\"}": {
"ok": true,
"shopId": "northline",
"bookings": {
"on": false,
"changedAt": null,
"changedBy": null,
"use": {
"services": 0,
"hiddenServices": 0,
"lastDays": 0,
"nextDays": 0,
"cancelled": 0,
"paid": 0,
"fromWebsite": 0
},
"texts": null
}
},
"POST /control/bookings {\"shopId\":\"paper-lantern\"}": {
"ok": true,
"shopId": "paper-lantern",
"bookings": {
"on": false,
"changedAt": null,
"changedBy": null,
"use": {
"services": 0,
"hiddenServices": 0,
"lastDays": 0,
"nextDays": 0,
"cancelled": 0,
"paid": 0,
"fromWebsite": 0
},
"texts": null
}
},
"POST /control/bookings {\"shopId\":\"paper-wasp\"}": {
"ok": true,
"shopId": "paper-wasp",
"bookings": {
"on": false,
"changedAt": null,
"changedBy": null,
"use": {
"services": 0,
"hiddenServices": 0,
"lastDays": 0,
"nextDays": 0,
"cancelled": 0,
"paid": 0,
"fromWebsite": 0
},
"texts": null
}
},
"POST /control/bookings {\"shopId\":\"ridgeway-denim\"}": {
"ok": true,
"shopId": "ridgeway-denim",
"bookings": {
"on": false,
"changedAt": null,
"changedBy": null,
"use": {
"services": 0,
"hiddenServices": 0,
"lastDays": 0,
"nextDays": 0,
"cancelled": 0,
"paid": 0,
"fromWebsite": 0
},
"texts": null
}
},
"POST /control/bookings {\"shopId\":\"small-hours\"}": {
"ok": true,
"shopId": "small-hours",
"bookings": {
"on": false,
"changedAt": null,
"changedBy": null,
"use": {
"services": 0,
"hiddenServices": 0,
"lastDays": 0,
"nextDays": 0,
"cancelled": 0,
"paid": 0,
"fromWebsite": 0
},
"texts": null
}
},
"POST /control/bookings {\"shopId\":\"test-goods\"}": {
"ok": true,
"shopId": "test-goods",
"bookings": {
"on": false,
"changedAt": null,
"changedBy": null,
"use": {
"services": 0,
"hiddenServices": 0,
"lastDays": 0,
"nextDays": 0,
"cancelled": 0,
"paid": 0,
"fromWebsite": 0
},
"texts": null
}
},
"POST /control/books": {
"ok": true,
"year": 2026,
"currency": "CAD",
"in": 7392,
"out": 85612,
"left": -78220,
"tax": 0,
"others": {},
"months": [
{
"month": "2026-01",
"in": 0,
"out": 0,
"ahead": false
},
{
"month": "2026-02",
"in": 0,
"out": 20900,
"ahead": false
},
{
"month": "2026-03",
"in": 0,
"out": 0,
"ahead": false
},
{
"month": "2026-04",
"in": 0,
"out": 0,
"ahead": false
},
{
"month": "2026-05",
"in": 0,
"out": 0,
"ahead": false
},
{
"month": "2026-06",
"in": 0,
"out": 6000,
"ahead": false
},
{
"month": "2026-07",
"in": 0,
"out": 2510,
"ahead": false
},
{
"month": "2026-08",
"in": 0,
"out": 5310,
"ahead": false
},
{
"month": "2026-09",
"in": 0,
"out": 5310,
"ahead": false
},
{
"month": "2026-10",
"in": 2600,
"out": 18375,
"ahead": false
},
{
"month": "2026-11",
"in": 2760,
"out": 3979,
"ahead": false
},
{
"month": "2026-12",
"in": 2032,
"out": 23228,
"ahead": false
}
],
"kinds": [
{
"kind": "tools",
"cents": 24560
},
{
"kind": "papers",
"cents": 24500
},
{
"kind": "ads",
"cents": 21700
},
{
"kind": "people",
"cents": 12000
},
{
"kind": "hosting",
"cents": 2400
},
{
"kind": "fees",
"cents": 452
}
],
"costs": [
{
"id": "walk-cost-4",
"what": "Business insurance",
"kind": "papers",
"other": "",
"cents": 18500,
"on": "2026-02-13",
"every": "year",
"until": null,
"note": "",
"at": "2026-02-13T15:00:00.000Z",
"by": "admin@example.com",
"total": 18500,
"times": 1,
"next": "2027-02-13"
},
{
"id": "walk-cost-2",
"what": "Claude",
"kind": "tools",
"other": "",
"cents": 2800,
"on": "2026-08-22",
"every": "month",
"until": null,
"note": "",
"at": "2026-08-22T15:00:00.000Z",
"by": "admin@example.com",
"total": 14000,
"times": 5,
"next": "2027-01-22"
},
{
"id": "walk-cost-6",
"what": "A drawing for the home page",
"kind": "people",
"other": "",
"cents": 12000,
"on": "2026-10-15",
"every": null,
"until": null,
"note": "",
"at": "2026-10-15T15:00:00.000Z",
"by": "admin@example.com",
"total": 12000,
"times": 1,
"next": null
},
{
"id": "walk-cost-1",
"what": "Google Workspace",
"kind": "tools",
"other": "",
"cents": 1010,
"on": "2026-07-21",
"every": "month",
"until": null,
"note": "",
"at": "2026-07-21T15:00:00.000Z",
"by": "admin@example.com",
"total": 6060,
"times": 6,
"next": "2027-01-21"
},
{
"id": "walk-cost-5",
"what": "Registering the business name",
"kind": "papers",
"other": "",
"cents": 6000,
"on": "2026-06-21",
"every": null,
"until": null,
"note": "",
"at": "2026-06-21T15:00:00.000Z",
"by": "admin@example.com",
"total": 6000,
"times": 1,
"next": null
},
{
"id": "walk-cost-7",
"what": "A spare design tool",
"kind": "tools",
"other": "",
"cents": 1500,
"on": "2026-07-31",
"every": "month",
"until": "2026-10-29",
"note": "",
"at": "2026-07-31T15:00:00.000Z",
"by": "admin@example.com",
"total": 4500,
"times": 3,
"next": null
},
{
"id": "walk-cost-3",
"what": "colophon.example, the domain",
"kind": "hosting",
"other": "",
"cents": 2400,
"on": "2026-02-01",
"every": "year",
"until": null,
"note": "",
"at": "2026-02-01T15:00:00.000Z",
"by": "admin@example.com",
"total": 2400,
"times": 1,
"next": "2027-02-01"
}
],
"fees": 452,
"ads": 21700,
"lines": [
{
"on": "2026-02-01",
"what": "colophon.example, the domain",
"kind": "hosting",
"out": 2400
},
{
"on": "2026-02-13",
"what": "Business insurance",
"kind": "papers",
"out": 18500
},
{
"on": "2026-06-21",
"what": "Registering the business name",
"kind": "papers",
"out": 6000
},
{
"on": "2026-07-21",
"what": "Google Workspace",
"kind": "tools",
"out": 1010
},
{
"on": "2026-07-31",
"what": "A spare design tool",
"kind": "tools",
"out": 1500
},
{
"on": "2026-08-21",
"what": "Google Workspace",
"kind": "tools",
"out": 1010
},
{
"on": "2026-08-22",
"what": "Claude",
"kind": "tools",
"out": 2800
},
{
"on": "2026-08-31",
"what": "A spare design tool",
"kind": "tools",
"out": 1500
},
{
"on": "2026-09-21",
"what": "Google Workspace",
"kind": "tools",
"out": 1010
},
{
"on": "2026-09-22",
"what": "Claude",
"kind": "tools",
"out": 2800
},
{
"on": "2026-09-30",
"what": "A spare design tool",
"kind": "tools",
"out": 1500
},
{
"on": "2026-10-11",
"what": "Summer fair cards",
"kind": "ads",
"out": 2400
},
{
"on": "2026-10-15",
"what": "A drawing for the home page",
"kind": "people",
"out": 12000
},
{
"on": "2026-10-21",
"what": "Google Workspace",
"kind": "tools",
"out": 1010
},
{
"on": "2026-10-22",
"what": "Claude",
"kind": "tools",
"out": 2800
},
{
"on": "2026-10-25",
"what": "Marchmount Bread, bill COL-0037",
"kind": "bill",
"in": 832
},
{
"on": "2026-10-25",
"what": "Carlaw Ceramics, bill COL-0039",
"kind": "bill",
"in": 728
},
{
"on": "2026-10-25",
"what": "Stripe’s card fees",
"kind": "fees",
"out": 54
},
{
"on": "2026-10-25",
"what": "Stripe’s card fees",
"kind": "fees",
"out": 51
},
{
"on": "2026-10-28",
"what": "Fieldnote Goods, bill COL-0032",
"kind": "bill",
"in": 1040
},
{
"on": "2026-10-28",
"what": "Stripe’s card fees",
"kind": "fees",
"out": 60
},
{
"on": "2026-11-21",
"what": "Google Workspace",
"kind": "tools",
"out": 1010
},
{
"on": "2026-11-22",
"what": "Claude",
"kind": "tools",
"out": 2800
},
{
"on": "2026-11-24",
"what": "Marchmount Bread, bill COL-0036",
"kind": "bill",
"in": 872
},
{
"on": "2026-11-24",
"what": "Carlaw Ceramics, bill COL-0038",
"kind": "bill",
"in": 768
},
{
"on": "2026-11-24",
"what": "Stripe’s card fees",
"kind": "fees",
"out": 55
},
{
"on": "2026-11-24",
"what": "Stripe’s card fees",
"kind": "fees",
"out": 52
},
{
"on": "2026-11-27",
"what": "Fieldnote Goods, bill COL-0033",
"kind": "bill",
"in": 1120
},
{
"on": "2026-11-27",
"what": "Stripe’s card fees",
"kind": "fees",
"out": 62
},
{
"on": "2026-12-01",
"what": "The makers’ market flyer",
"kind": "ads",
"out": 3800
},
{
"on": "2026-12-19",
"what": "The Tuesday craft newsletter",
"kind": "ads",
"out": 6000
},
{
"on": "2026-12-21",
"what": "Google Workspace",
"kind": "tools",
"out": 1010
},
{
"on": "2026-12-22",
"what": "Claude",
"kind": "tools",
"out": 2800
},
{
"on": "2026-12-24",
"what": "Marchmount Bread, bill COL-0035",
"kind": "bill",
"in": 912
},
{
"on": "2026-12-24",
"what": "Stripe’s card fees",
"kind": "fees",
"out": 56
},
{
"on": "2026-12-28",
"what": "Fieldnote Goods, bill COL-0012",
"kind": "bill",
"in": 1120
},
{
"on": "2026-12-28",
"what": "Stripe’s card fees",
"kind": "fees",
"out": 62
},
{
"on": "2026-12-28",
"what": "Potters on Instagram",
"kind": "ads",
"out": 9500
}
],
"years": [
2026,
2025
],
"missing": [],
"partly": false
},
"POST /control/breaches": {
"ok": true,
"breaches": [
{
"id": "d99b854e9d39",
"foundOn": "2026-12-28",
"what": "A shipping confirmation for one order went to the wrong customer because of a typo in the address book.",
"shops": [
"marchmount"
],
"people": "One customer; their name and what they ordered.",
"reportedToCommissioner": false,
"peopleTold": true,
"toldAt": "2026-12-28T15:00:00.000Z",
"recordedBy": "admin@example.com",
"recordedAt": "2026-12-28T15:00:00.000Z",
"keepUntil": "2031-12-28",
"notificationDeadlineAt": "2026-12-31T00:00:00.000Z",
"history": [
{
"at": "2026-12-28T15:00:00.000Z",
"by": "admin@example.com",
"what": "recorded"
},
{
"at": "2026-12-28T15:00:00.000Z",
"by": "admin@example.com",
"what": "note",
"note": "Low risk: no payment details or address were in the email. Not reportable."
}
],
"deadlineAt": "2026-12-31T00:00:00.000Z",
"overdue": false
}
],
"privacyContact": "owner@example.com"
},
"POST /control/brought-over {\"shopId\":\"alder-hair\"}": {
"ok": true,
"shopId": "alder-hair",
"brought": {
"orders": null,
"giftCards": null,
"customers": null,
"links": null,
"codes": null,
"photos": null,
"move": null
},
"scans": null,
"nothing": true
},
"POST /control/brought-over {\"shopId\":\"driftwood\"}": {
"ok": true,
"shopId": "driftwood",
"brought": {
"orders": null,
"giftCards": null,
"customers": null,
"links": null,
"codes": null,
"photos": null,
"move": null
},
"scans": null,
"nothing": true
},
"POST /control/brought-over {\"shopId\":\"fieldnote\"}": {
"ok": true,
"shopId": "fieldnote",
"brought": {
"orders": null,
"giftCards": null,
"customers": null,
"links": null,
"codes": null,
"photos": null,
"move": null
},
"scans": null,
"nothing": true
},
"POST /control/brought-over {\"shopId\":\"goldhawk\"}": {
"ok": true,
"shopId": "goldhawk",
"brought": {
"orders": null,
"giftCards": null,
"customers": null,
"links": null,
"codes": null,
"photos": null,
"move": null
},
"scans": null,
"nothing": true
},
"POST /control/brought-over {\"shopId\":\"marchmount\"}": {
"ok": true,
"shopId": "marchmount",
"brought": {
"orders": {
"count": 212,
"amount": 6480.25,
"runs": 1,
"lastAt": "2026-12-28T15:00:00.000Z",
"rerated": 1,
"files": [
{
"file": "orders-2024.csv",
"orders": 1
},
{
"file": "orders-2025.csv",
"orders": 1
}
]
},
"giftCards": {
"count": 6,
"amount": 145,
"runs": 1,
"lastAt": "2026-12-28T15:00:00.000Z"
},
"customers": {
"count": 340,
"amount": 0,
"runs": 1,
"lastAt": "2026-12-28T15:00:00.000Z",
"newsletter": 190
},
"links": {
"count": 48,
"amount": 0,
"runs": 1,
"lastAt": "2026-12-28T15:00:00.000Z"
},
"codes": {
"count": 2,
"active": 1
},
"photos": {
"copied": 57,
"waiting": 3,
"unreadable": 0,
"lastRunAt": "2026-12-28T15:00:00.000Z"
},
"move": {
"steps": [
{
"id": "move-books",
"title": "Books",
"done": true
},
{
"id": "move-customers",
"title": "Customers",
"done": true
},
{
"id": "move-giftcards",
"title": "Gift cards",
"done": true
},
{
"id": "move-orders",
"title": "Past orders",
"done": true
},
{
"id": "move-links",
"title": "Pages and old links",
"done": false
}
],
"done": 4,
"of": 5,
"putAway": false
}
},
"scans": null,
"nothing": false
},
"POST /control/brought-over {\"shopId\":\"carlaw\"}": {
"ok": true,
"shopId": "carlaw",
"brought": {
"orders": null,
"giftCards": null,
"customers": null,
"links": null,
"codes": null,
"photos": null,
"move": null
},
"scans": null,
"nothing": true
},
"POST /control/brought-over {\"shopId\":\"lmb-test-shop\"}": {
"ok": true,
"shopId": "lmb-test-shop",
"brought": {
"orders": null,
"giftCards": null,
"customers": null,
"links": null,
"codes": null,
"photos": null,
"move": null
},
"scans": null,
"nothing": true
},
"POST /control/brought-over {\"shopId\":\"lisgar\"}": {
"ok": true,
"shopId": "lisgar",
"brought": {
"orders": null,
"giftCards": null,
"customers": null,
"links": null,
"codes": null,
"photos": null,
"move": {
"steps": [
{
"id": "move-books",
"title": "Books",
"done": true
},
{
"id": "move-customers",
"title": "Customers",
"done": false
},
{
"id": "move-giftcards",
"title": "Gift cards",
"done": false
},
{
"id": "move-orders",
"title": "Past orders",
"done": false
},
{
"id": "move-links",
"title": "Pages and old links",
"done": false
}
],
"done": 1,
"of": 5,
"putAway": false
}
},
"scans": null,
"nothing": false
},
"POST /control/brought-over {\"shopId\":\"northline\"}": {
"ok": true,
"shopId": "northline",
"brought": {
"orders": null,
"giftCards": null,
"customers": null,
"links": null,
"codes": null,
"photos": null,
"move": null
},
"scans": null,
"nothing": true
},
"POST /control/brought-over {\"shopId\":\"paper-lantern\"}": {
"ok": true,
"shopId": "paper-lantern",
"brought": {
"orders": null,
"giftCards": null,
"customers": null,
"links": null,
"codes": null,
"photos": null,
"move": null
},
"scans": null,
"nothing": true
},
"POST /control/brought-over {\"shopId\":\"paper-wasp\"}": {
"ok": true,
"shopId": "paper-wasp",
"brought": {
"orders": null,
"giftCards": null,
"customers": null,
"links": null,
"codes": null,
"photos": null,
"move": {
"steps": [
{
"id": "move-books",
"title": "Books",
"done": true
},
{
"id": "move-customers",
"title": "Customers",
"done": false
},
{
"id": "move-giftcards",
"title": "Gift cards",
"done": false
},
{
"id": "move-orders",
"title": "Past orders",
"done": false
},
{
"id": "move-links",
"title": "Pages and old links",
"done": false
}
],
"done": 1,
"of": 5,
"putAway": false
}
},
"scans": null,
"nothing": false
},
"POST /control/brought-over {\"shopId\":\"ridgeway-denim\"}": {
"ok": true,
"shopId": "ridgeway-denim",
"brought": {
"orders": null,
"giftCards": null,
"customers": null,
"links": null,
"codes": null,
"photos": null,
"move": null
},
"scans": null,
"nothing": true
},
"POST /control/brought-over {\"shopId\":\"small-hours\"}": {
"ok": true,
"shopId": "small-hours",
"brought": {
"orders": null,
"giftCards": null,
"customers": null,
"links": null,
"codes": null,
"photos": null,
"move": null
},
"scans": null,
"nothing": true
},
"POST /control/brought-over {\"shopId\":\"test-goods\"}": {
"ok": true,
"shopId": "test-goods",
"brought": {
"orders": null,
"giftCards": null,
"customers": null,
"links": null,
"codes": null,
"photos": null,
"move": null
},
"scans": null,
"nothing": true
},
"POST /control/chitchats": {
"ok": true,
"ready": false,
"shops": [
{
"shopId": "marchmount",
"pressName": "Marchmount Bread",
"connectedAt": "2026-12-08T15:00:00.000Z",
"waiting": 2,
"oldestWaitingAt": "2026-12-24T15:00:00.000Z",
"late": true,
"lateCount": 1,
"problems": 1,
"problemOrders": [
{
"orderNumber": "1044",
"words": "The order has no full shipping address.",
"at": "2026-12-26T15:00:00.000Z"
}
],
"lastProblem": null,
"emailsOff": false
}
],
"waitingDays": 3
},
"POST /control/closed-shops/holds {\"shopId\":\"paper-lantern\"}": {
"ok": true,
"shopId": "paper-lantern",
"holds": {
"records": 1284,
"files": 212,
"bytes": 340500000,
"backups": 8,
"addresses": [
"paper-lantern.shops.example"
]
}
},
"POST /control/connections-stopped": {
"ok": true,
"stopped": []
},
"POST /control/email-setup/check": {
"ok": true,
"on": true,
"since": "2026-12-28T15:00:00.000Z",
"mailbox": "notifications@platform.example",
"support": "support@platform.example",
"checked": {
"mailbox": "notifications@platform.example",
"domain": "platform.example",
"account": "platform-mail@practice.example",
"number": "104815162342108151623",
"scope": "https://www.googleapis.com/auth/gmail.send",
"permission": {
"state": "good"
},
"lines": [
{
"id": "mail",
"type": "MX",
"name": "platform.example",
"state": "good"
},
{
"id": "spf",
"type": "TXT",
"name": "platform.example",
"state": "good",
"value": "v=spf1 include:_spf.google.com ~all"
},
{
"id": "dkim",
"type": "TXT",
"name": "google._domainkey.platform.example",
"state": "good"
},
{
"id": "dmarc",
"type": "TXT",
"name": "_dmarc.platform.example",
"state": "missing",
"value": "v=DMARC1; p=none; rua=mailto:support@platform.example"
}
],
"at": "2026-12-28T15:00:00.000Z"
},
"waiting": [
{
"id": "billing/walk-1",
"kind": "bill-paid",
"name": "Receipt for a paid bill",
"to": "kit@example.com",
"shopId": "marchmount",
"subject": "Your receipt for $7.40",
"since": "2026-12-28T12:36:00.000Z",
"state": "waiting",
"tries": 2,
"nextAt": "2026-12-28T15:15:00.000Z",
"error": "Google refused the email (503 UNAVAILABLE: The service is busy)"
},
{
"id": "billing/walk-2",
"kind": "domain-live",
"name": "Own web address is live",
"to": "lou@example.com",
"shopId": "carlaw",
"subject": "carlaw.example is live",
"since": "2026-12-23T15:00:00.000Z",
"state": "held",
"tries": 9,
"nextAt": "2026-12-28T15:15:00.000Z",
"error": "Google refused the email (503 UNAVAILABLE: The service is busy)"
}
]
},
"POST /control/live": {
"ok": true,
"now": "2026-12-28T15:00:00.000Z",
"sales": [],
"lastWeek": 10,
"shops": [
{
"shopId": "lisgar",
"name": "Lisgar Beauty",
"website": {
"starter": "starter-ritual",
"style": "apricot"
},
"live": true,
"down": false,
"testShop": false
},
{
"shopId": "paper-wasp",
"name": "Paper Wasp Goods",
"website": {
"starter": "juniper-catalogue",
"style": "acid"
},
"live": true,
"down": false,
"testShop": false
},
{
"shopId": "fieldnote",
"name": "Fieldnote Goods",
"website": {
"starter": "starter-warehouse",
"style": "signal"
},
"live": true,
"down": false,
"testShop": false
},
{
"shopId": "lmb-test-shop",
"name": "Test Press",
"website": null,
"live": true,
"down": false,
"testShop": true
},
{
"shopId": "test-goods",
"name": "Test Goods",
"website": {
"starter": "starter-larder",
"style": "harvest"
},
"live": true,
"down": false,
"testShop": true
},
{
"shopId": "marchmount",
"name": "Marchmount Bread",
"website": {
"starter": "starter-larder",
"style": "harvest"
},
"live": true,
"down": false,
"testShop": false
},
{
"shopId": "carlaw",
"name": "Carlaw Ceramics",
"website": {
"starter": "starter-homeware",
"style": "wine"
},
"live": true,
"down": true,
"testShop": false
},
{
"shopId": "driftwood",
"name": "Driftwood Prints",
"website": null,
"live": true,
"down": false,
"testShop": false
},
{
"shopId": "paper-lantern",
"name": "Paper Lantern Toys",
"website": {
"starter": "starter-gallery",
"style": "linen"
},
"live": true,
"down": false,
"testShop": false
},
{
"shopId": "northline",
"name": "Northline Outfitters",
"website": {
"starter": "starter-expedition",
"style": "harbour"
},
"live": true,
"down": false,
"testShop": false
},
{
"shopId": "alder-hair",
"name": "Alder Hair Room",
"website": {
"starter": "starter-salon",
"style": "sage"
},
"live": true,
"down": false,
"testShop": false
},
{
"shopId": "ridgeway-denim",
"name": "Ridgeway Denim",
"website": {
"starter": "starter-wardrobe",
"style": "bone"
},
"live": true,
"down": false,
"testShop": false
},
{
"shopId": "small-hours",
"name": "Small Hours Prints",
"website": {
"starter": "starter-gallery",
"style": "linen"
},
"live": true,
"down": false,
"testShop": false
},
{
"shopId": "goldhawk",
"name": "Goldhawk Upholstery",
"website": {
"starter": "starter-commission",
"style": "cedar"
},
"live": true,
"down": false,
"testShop": false
}
]
},
"POST /control/not-selling": {
"ok": true,
"shops": [
{
"shopId": "northline",
"pressName": "Northline Outfitters",
"ownerEmail": "northline@example.com",
"days": 131,
"tipsSentAt": null
},
{
"shopId": "alder-hair",
"pressName": "Alder Hair Room",
"ownerEmail": "alder-hair@example.com",
"days": 96,
"tipsSentAt": null
},
{
"shopId": "ridgeway-denim",
"pressName": "Ridgeway Denim",
"ownerEmail": "ridgeway-denim@example.com",
"days": 68,
"tipsSentAt": null
},
{
"shopId": "small-hours",
"pressName": "Small Hours Prints",
"ownerEmail": "small-hours@example.com",
"days": 44,
"tipsSentAt": null
}
],
"unread": []
},
"POST /control/notes": {
"ok": true,
"tagsByShop": {}
},
"POST /control/notes {\"shopId\":\"alder-hair\"}": {
"ok": true,
"shopId": "alder-hair",
"notes": [],
"tags": []
},
"POST /control/notes {\"shopId\":\"driftwood\"}": {
"ok": true,
"shopId": "driftwood",
"notes": [],
"tags": []
},
"POST /control/notes {\"shopId\":\"fieldnote\"}": {
"ok": true,
"shopId": "fieldnote",
"notes": [],
"tags": []
},
"POST /control/notes {\"shopId\":\"goldhawk\"}": {
"ok": true,
"shopId": "goldhawk",
"notes": [],
"tags": []
},
"POST /control/notes {\"shopId\":\"marchmount\"}": {
"ok": true,
"shopId": "marchmount",
"notes": [],
"tags": []
},
"POST /control/notes {\"shopId\":\"carlaw\"}": {
"ok": true,
"shopId": "carlaw",
"notes": [],
"tags": []
},
"POST /control/notes {\"shopId\":\"lmb-test-shop\"}": {
"ok": true,
"shopId": "lmb-test-shop",
"notes": [],
"tags": []
},
"POST /control/notes {\"shopId\":\"lisgar\"}": {
"ok": true,
"shopId": "lisgar",
"notes": [],
"tags": []
},
"POST /control/notes {\"shopId\":\"northline\"}": {
"ok": true,
"shopId": "northline",
"notes": [],
"tags": []
},
"POST /control/notes {\"shopId\":\"paper-lantern\"}": {
"ok": true,
"shopId": "paper-lantern",
"notes": [],
"tags": []
},
"POST /control/notes {\"shopId\":\"paper-wasp\"}": {
"ok": true,
"shopId": "paper-wasp",
"notes": [],
"tags": []
},
"POST /control/notes {\"shopId\":\"ridgeway-denim\"}": {
"ok": true,
"shopId": "ridgeway-denim",
"notes": [],
"tags": []
},
"POST /control/notes {\"shopId\":\"small-hours\"}": {
"ok": true,
"shopId": "small-hours",
"notes": [],
"tags": []
},
"POST /control/notes {\"shopId\":\"test-goods\"}": {
"ok": true,
"shopId": "test-goods",
"notes": [],
"tags": []
},
"POST /control/own-apps": {
"ok": true,
"apps": [
{
"name": "chitchats",
"title": "Chit Chats",
"appId": "app_9e75f13508c9a0ec",
"onStore": false,
"takenOff": false,
"builtIn": false,
"needs": "secret"
},
{
"name": "zapier",
"title": "Zapier",
"appId": "app_ee22b85f79c50177",
"onStore": false,
"takenOff": false,
"builtIn": false,
"needs": "secret"
},
{
"name": "klaviyo",
"title": "Klaviyo",
"appId": "app_a368ade69edd1714",
"onStore": false,
"takenOff": false,
"builtIn": false,
"needs": "secret"
},
{
"name": "mailerlite",
"title": "MailerLite",
"appId": "app_5b82efea864c97ae",
"onStore": false,
"takenOff": false,
"builtIn": false,
"needs": "secret"
},
{
"name": "mailchimp",
"title": "Mailchimp",
"appId": "app_3aa9d45829d1ca42",
"onStore": false,
"takenOff": false,
"builtIn": false,
"needs": "secret"
},
{
"name": "discord",
"title": "Discord",
"appId": "app_6b56baf0043d83c4",
"onStore": false,
"takenOff": false,
"builtIn": false,
"needs": "secret"
},
{
"name": "slack",
"title": "Slack",
"appId": "app_9bda126d095ace45",
"onStore": false,
"takenOff": false,
"builtIn": false,
"needs": "secret"
},
{
"name": "make",
"title": "Make",
"appId": "app_852afd7cd97112ab",
"onStore": false,
"takenOff": false,
"builtIn": false,
"needs": "secret"
},
{
"name": "zaps",
"title": "Zapier by address",
"appId": "app_857fa9774cc5465a",
"onStore": false,
"takenOff": false,
"builtIn": false,
"needs": "secret"
},
{
"name": "anyapp",
"title": "Another app",
"appId": "app_b0332f8f5445bda4",
"onStore": false,
"takenOff": false,
"builtIn": false,
"needs": "secret"
},
{
"name": "stallion",
"title": "Stallion Express",
"appId": "app_a0b88b5bec70a2bc",
"onStore": false,
"takenOff": false,
"builtIn": false,
"needs": "secret"
}
],
"connected": {}
},
"POST /control/quickbooks": {
"ok": true,
"switchedOn": "off",
"shops": [],
"counts": {
"connected": 0,
"lost": 0,
"behind": 0
}
},
"POST /control/recovery {\"status\":\"waiting\"}": {
"ok": true,
"requests": [
{
"id": "597339af3a72",
"requesterEmail": "kit.marchmount@example.com",
"requesterUid": "uid-kit-new",
"oldEmail": "kit@example.com",
"details": "I lost the password to my old email when I left my day job. My shop is Marchmount Bread; my last order was a box of 20 seeded ryes to the winter market.",
"accountId": "uid-kit",
"shops": [
"marchmount"
],
"status": "waiting",
"askedAt": "2026-12-28T15:00:00.000Z",
"history": [
{
"at": "2026-12-28T15:00:00.000Z",
"what": "asked"
}
]
}
]
},
"POST /control/repairs {\"status\":\"open\"}": {
"ok": true,
"repairs": [
{
"id": "32753a3c3b9eae3dc03ac7d8ebe86304",
"shopId": "carlaw",
"check": "web-address",
"problem": "carlawceramics.example stopped pointing at the shop",
"detail": "The address's records changed at the press's domain company on Monday. The shop still answers on its own .web.app address.",
"status": "open",
"count": 1,
"firstSeenAt": "2026-12-28T15:00:00.000Z",
"lastSeenAt": "2026-12-28T15:00:00.000Z"
},
{
"id": "53caa2082add7b6b6f6f4339f4ff3837",
"shopId": "driftwood",
"check": "stockroom-sync",
"problem": "The stockroom hasn't synced for two days",
"detail": "The last sync was from a phone that has been offline since the weekend fair.",
"status": "open",
"count": 1,
"firstSeenAt": "2026-12-28T15:00:00.000Z",
"lastSeenAt": "2026-12-28T15:00:00.000Z"
}
]
},
"POST /control/sales-channels {\"shopId\":\"alder-hair\"}": {
"ok": true,
"shopId": "alder-hair",
"channels": {
"links": null,
"fair": null,
"hasShop": true,
"hasStockroom": true,
"stockroom": "read"
}
},
"POST /control/sales-channels {\"shopId\":\"driftwood\"}": {
"ok": true,
"shopId": "driftwood",
"channels": {
"links": null,
"fair": null,
"hasShop": true,
"hasStockroom": true,
"stockroom": "read"
}
},
"POST /control/sales-channels {\"shopId\":\"fieldnote\"}": {
"ok": true,
"shopId": "fieldnote",
"channels": {
"links": null,
"fair": null,
"hasShop": true,
"hasStockroom": true,
"stockroom": "read"
}
},
"POST /control/sales-channels {\"shopId\":\"goldhawk\"}": {
"ok": true,
"shopId": "goldhawk",
"channels": {
"links": null,
"fair": null,
"hasShop": true,
"hasStockroom": true,
"stockroom": "read"
}
},
"POST /control/sales-channels {\"shopId\":\"marchmount\"}": {
"ok": true,
"shopId": "marchmount",
"channels": {
"links": {
"made": 4,
"paid": 3,
"amount": 91.5,
"waiting": 1,
"recent": 3,
"lastPaidAt": "2026-12-22T15:00:00.000Z",
"lastMadeAt": "2026-12-23T15:00:00.000Z",
"unpaid": {
"count": 1,
"amount": 60,
"oldestDays": 5,
"expired": 0,
"reminded": 0
}
},
"fair": {
"sales": 2,
"copies": 3,
"amount": 66,
"days": 1,
"recent": 2,
"lastDay": "2026-12-16",
"helpers": {
"sales": 1,
"people": 1,
"lastAt": "2026-12-16T15:00:00.000Z"
}
},
"hasShop": true,
"hasStockroom": true,
"stockroom": "read"
}
},
"POST /control/sales-channels {\"shopId\":\"carlaw\"}": {
"ok": true,
"shopId": "carlaw",
"channels": {
"links": null,
"fair": null,
"hasShop": true,
"hasStockroom": true,
"stockroom": "read"
}
},
"POST /control/sales-channels {\"shopId\":\"lmb-test-shop\"}": {
"ok": true,
"shopId": "lmb-test-shop",
"channels": {
"links": null,
"fair": null,
"hasShop": true,
"hasStockroom": true,
"stockroom": "not made yet"
}
},
"POST /control/sales-channels {\"shopId\":\"lisgar\"}": {
"ok": true,
"shopId": "lisgar",
"channels": {
"links": null,
"fair": null,
"hasShop": true,
"hasStockroom": true,
"stockroom": "read"
}
},
"POST /control/sales-channels {\"shopId\":\"northline\"}": {
"ok": true,
"shopId": "northline",
"channels": {
"links": null,
"fair": null,
"hasShop": true,
"hasStockroom": true,
"stockroom": "read"
}
},
"POST /control/sales-channels {\"shopId\":\"paper-lantern\"}": {
"ok": true,
"shopId": "paper-lantern",
"channels": {
"links": null,
"fair": null,
"hasShop": true,
"hasStockroom": true,
"stockroom": "not made yet"
}
},
"POST /control/sales-channels {\"shopId\":\"paper-wasp\"}": {
"ok": true,
"shopId": "paper-wasp",
"channels": {
"links": null,
"fair": null,
"hasShop": true,
"hasStockroom": true,
"stockroom": "read"
}
},
"POST /control/sales-channels {\"shopId\":\"ridgeway-denim\"}": {
"ok": true,
"shopId": "ridgeway-denim",
"channels": {
"links": null,
"fair": null,
"hasShop": true,
"hasStockroom": true,
"stockroom": "read"
}
},
"POST /control/sales-channels {\"shopId\":\"small-hours\"}": {
"ok": true,
"shopId": "small-hours",
"channels": {
"links": null,
"fair": null,
"hasShop": true,
"hasStockroom": true,
"stockroom": "read"
}
},
"POST /control/sales-channels {\"shopId\":\"test-goods\"}": {
"ok": true,
"shopId": "test-goods",
"channels": {
"links": null,
"fair": null,
"hasShop": true,
"hasStockroom": true,
"stockroom": "not made yet"
}
},
"POST /control/sell-gaps": {
"ok": true,
"gaps": [
{
"shopId": "alder-hair",
"pressName": "Alder Hair Room",
"tax": "none",
"rates": 0,
"setup": null,
"missingPolicies": [
"Shipping",
"Returns",
"Privacy",
"Terms"
]
},
{
"shopId": "driftwood",
"pressName": "Driftwood Prints",
"tax": "none",
"rates": 0,
"setup": null,
"missingPolicies": [
"Shipping",
"Returns",
"Privacy",
"Terms"
]
},
{
"shopId": "goldhawk",
"pressName": "Goldhawk Upholstery",
"tax": "none",
"rates": 0,
"setup": null,
"missingPolicies": [
"Shipping",
"Returns",
"Privacy",
"Terms"
]
},
{
"shopId": "northline",
"pressName": "Northline Outfitters",
"tax": "none",
"rates": 0,
"setup": null,
"missingPolicies": [
"Shipping",
"Returns",
"Privacy",
"Terms"
]
},
{
"shopId": "paper-lantern",
"pressName": "Paper Lantern Toys",
"tax": "none",
"rates": 0,
"setup": null,
"missingPolicies": [
"Shipping",
"Returns",
"Privacy",
"Terms"
]
},
{
"shopId": "ridgeway-denim",
"pressName": "Ridgeway Denim",
"tax": "none",
"rates": 0,
"setup": null,
"missingPolicies": [
"Shipping",
"Returns",
"Privacy",
"Terms"
]
},
{
"shopId": "small-hours",
"pressName": "Small Hours Prints",
"tax": "none",
"rates": 0,
"setup": null,
"missingPolicies": [
"Shipping",
"Returns",
"Privacy",
"Terms"
]
},
{
"shopId": "carlaw",
"pressName": "Carlaw Ceramics",
"tax": "rates",
"rates": 1,
"setup": null,
"missingPolicies": [
"Returns",
"Terms"
]
},
{
"shopId": "paper-wasp",
"pressName": "Paper Wasp Goods",
"tax": "none",
"rates": 0,
"setup": null,
"missingPolicies": []
}
],
"checked": 12,
"unread": []
},
"POST /control/sell-ready {\"shopId\":\"alder-hair\"}": {
"ok": true,
"shopId": "alder-hair",
"ready": {
"tax": "none",
"rates": 0,
"setup": null,
"missingPolicies": [
"Shipping",
"Returns",
"Privacy",
"Terms"
],
"unfiled": [],
"rateFiles": null
}
},
"POST /control/sell-ready {\"shopId\":\"driftwood\"}": {
"ok": true,
"shopId": "driftwood",
"ready": {
"tax": "none",
"rates": 0,
"setup": null,
"missingPolicies": [
"Shipping",
"Returns",
"Privacy",
"Terms"
],
"unfiled": [],
"rateFiles": null
}
},
"POST /control/sell-ready {\"shopId\":\"fieldnote\"}": {
"ok": true,
"shopId": "fieldnote",
"ready": {
"tax": "rates",
"rates": 1,
"setup": null,
"missingPolicies": [],
"unfiled": [],
"rateFiles": null
}
},
"POST /control/sell-ready {\"shopId\":\"goldhawk\"}": {
"ok": true,
"shopId": "goldhawk",
"ready": {
"tax": "none",
"rates": 0,
"setup": null,
"missingPolicies": [
"Shipping",
"Returns",
"Privacy",
"Terms"
],
"unfiled": [],
"rateFiles": null
}
},
"POST /control/sell-ready {\"shopId\":\"marchmount\"}": {
"ok": true,
"shopId": "marchmount",
"ready": {
"tax": "rates",
"rates": 1,
"setup": null,
"missingPolicies": [],
"unfiled": [],
"rateFiles": null
}
},
"POST /control/sell-ready {\"shopId\":\"carlaw\"}": {
"ok": true,
"shopId": "carlaw",
"ready": {
"tax": "rates",
"rates": 1,
"setup": null,
"missingPolicies": [
"Returns",
"Terms"
],
"unfiled": [],
"rateFiles": null
}
},
"POST /control/sell-ready {\"shopId\":\"lmb-test-shop\"}": {
"ok": true,
"shopId": "lmb-test-shop",
"ready": {
"tax": "none",
"rates": 0,
"setup": null,
"missingPolicies": [
"Shipping",
"Returns",
"Privacy",
"Terms"
],
"unfiled": [],
"rateFiles": null
}
},
"POST /control/sell-ready {\"shopId\":\"lisgar\"}": {
"ok": true,
"shopId": "lisgar",
"ready": {
"tax": "rates",
"rates": 1,
"setup": null,
"missingPolicies": [],
"unfiled": [],
"rateFiles": null
}
},
"POST /control/sell-ready {\"shopId\":\"northline\"}": {
"ok": true,
"shopId": "northline",
"ready": {
"tax": "none",
"rates": 0,
"setup": null,
"missingPolicies": [
"Shipping",
"Returns",
"Privacy",
"Terms"
],
"unfiled": [],
"rateFiles": null
}
},
"POST /control/sell-ready {\"shopId\":\"paper-lantern\"}": {
"ok": true,
"shopId": "paper-lantern",
"ready": {
"tax": "none",
"rates": 0,
"setup": null,
"missingPolicies": [
"Shipping",
"Returns",
"Privacy",
"Terms"
],
"unfiled": [],
"rateFiles": null
}
},
"POST /control/sell-ready {\"shopId\":\"paper-wasp\"}": {
"ok": true,
"shopId": "paper-wasp",
"ready": {
"tax": "none",
"rates": 0,
"setup": null,
"missingPolicies": [],
"unfiled": [],
"rateFiles": null
}
},
"POST /control/sell-ready {\"shopId\":\"ridgeway-denim\"}": {
"ok": true,
"shopId": "ridgeway-denim",
"ready": {
"tax": "none",
"rates": 0,
"setup": null,
"missingPolicies": [
"Shipping",
"Returns",
"Privacy",
"Terms"
],
"unfiled": [],
"rateFiles": null
}
},
"POST /control/sell-ready {\"shopId\":\"small-hours\"}": {
"ok": true,
"shopId": "small-hours",
"ready": {
"tax": "none",
"rates": 0,
"setup": null,
"missingPolicies": [
"Shipping",
"Returns",
"Privacy",
"Terms"
],
"unfiled": [],
"rateFiles": null
}
},
"POST /control/sell-ready {\"shopId\":\"test-goods\"}": {
"ok": true,
"shopId": "test-goods",
"ready": {
"tax": "none",
"rates": 0,
"setup": null,
"missingPolicies": [
"Shipping",
"Returns",
"Privacy",
"Terms"
],
"unfiled": [],
"rateFiles": null
}
},
"POST /control/shop {\"shopId\":\"alder-hair\"}": {
"ok": true,
"shopId": "alder-hair",
"pressName": "Alder Hair Room",
"ownerEmail": "alder-hair@example.com",
"plan": "both",
"status": "live",
"testShop": false,
"accessActions": {
"visit": true,
"reset": true,
"safety": true
},
"createdAt": "2026-09-23T15:00:00.000Z",
"siteUrl": "https://alder-hair.example",
"region": {
"country": "CA",
"currency": "CAD",
"warnings": [
"Time zone missing or invalid. Reports may use Eastern time. Confirm the shop’s local time below.",
"Server settings unavailable. Verify currency and time zone before taking orders.",
"No tax rates configured. Review Sales tax with the owner if collection is required.",
"Shipping settings unavailable. Review domestic delivery in Shipping.",
"Stockroom settings unavailable. Verify the ledger currency before reporting."
]
},
"version": null,
"billing": {
"plan": "both",
"status": "active",
"access": "open",
"trialEnd": null,
"trialStart": "2026-12-28T15:00:00.000Z",
"currentPeriodEnd": "2027-01-27T15:00:00.000Z",
"cancelAtPeriodEnd": false,
"endsAt": null,
"hasCard": true,
"appsClosing": null,
"appDrops": [],
"seasonPause": null,
"hasBackupCard": false,
"billsCopied": false,
"billsToBookkeeper": false,
"updatedAt": "2026-12-28T15:00:00.000Z",
"leaving": null,
"troubleSince": null,
"remindedAt": null,
"noBillingEmail": false,
"language": null,
"province": null,
"lastRunningCost": null,
"currency": "CAD",
"amount": 500
},
"emailLanguage": "en",
"timeZone": "America/Toronto",
"sells": {
"answer": "other",
"words": "Something else",
"books": false,
"services": false,
"expected": "5999",
"stripe": null,
"mismatch": false,
"line": "Something else · a new Stripe account is filed as Specialty retail"
},
"emailSample": {
"kind": "trial-ending",
"language": "en",
"subject": "Your Colophon trial ends on December 28, 2026",
"text": "Hello,\n\nYour free trial for Alder Hair Room ends on December 28, 2026. After that, your card is charged $5.00 a month for the Shop plan, plus what your shop costs to run.\n\nYou can change plan or cancel at any time before then.\n\nManage your plan: https://platform.example/account/billing?shop=alder-hair\n\nSent by Colophon. Reply to this email if you need a hand.\n\nColophon. Contact: support@platform.example."
},
"setup": [
{
"step": 1,
"name": "Reserve the shop id in the registry",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 2,
"name": "Create the Google Cloud project in the shops folder and link billing",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 3,
"name": "Add Firebase to the project",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 4,
"name": "Turn on the services",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 5,
"name": "Create the database and the storage bucket in northamerica-northeast1",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 6,
"name": "Create the web app and write the shop profile",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 7,
"name": "Deploy the security rules and indexes",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 8,
"name": "Write the server details and deploy the server code in northamerica-northeast1",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 9,
"name": "Deploy the pages",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 10,
"name": "Allow the nightly backup and make the first one",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 11,
"name": "Check the shop's stored files are private",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 12,
"name": "Write the starter content and the owner's admin place",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 13,
"name": "Connect the press's payments",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 14,
"name": "Email the owner their sign-in link",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 15,
"name": "Check the shop works and mark it live",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 16,
"name": "Turn on the stockroom link",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 17,
"name": "Cut the idle bill: one scheduled job and a build cleanup rule",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 18,
"name": "Add the shop's spend alert and spend cap",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 19,
"name": "Allow authenticator codes on the shop admin's sign-in",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 20,
"name": "Make the bot check's tokens last longer",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 21,
"name": "Hand over the look and the product file the press chose in setup",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
}
],
"connections": {
"payments": {
"provider": "stripe",
"connected": true,
"payouts": null
},
"domains": null,
"google": null,
"email": null,
"receipts": null,
"bankFeed": null
},
"fee": {
"basisPoints": 0,
"refunded": true,
"next": null,
"defaults": {
"basisPoints": 0,
"refunded": true
}
},
"lastChecks": [],
"health": {
"level": "ok",
"reasons": []
},
"closed": null,
"closing": null,
"google": null,
"history": [],
"delivery": {
"payments": {
"received": 0,
"failed": 0
},
"email": {
"sent": 0,
"bounced": 0,
"complained": 0
}
},
"agreement": {
"current": "2026-12-24.2",
"agreed": true,
"agreedAt": "2026-12-28T15:00:00.000Z",
"earlier": null,
"promised": false,
"needsAgreement": true,
"promise": null,
"entries": [
{
"version": "2026-12-24.2",
"at": "2026-12-28T15:00:00.000Z",
"by": "alder-hair@example.com",
"from": null,
"how": "signup"
}
]
},
"changes": [],
"paymentReviewAvailable": true,
"paymentCheckFailedAt": null,
"paidNoOrder": null,
"bannedScan": null,
"sellerCheck": null
},
"POST /control/shop {\"shopId\":\"driftwood\"}": {
"ok": true,
"shopId": "driftwood",
"pressName": "Driftwood Prints",
"ownerEmail": "dee@example.com",
"plan": "both",
"status": "live",
"testShop": false,
"accessActions": {
"visit": true,
"reset": true,
"safety": true
},
"createdAt": "2026-12-28T15:00:00.000Z",
"siteUrl": "https://driftwood.example",
"region": {
"country": "CA",
"currency": "CAD",
"warnings": [
"Time zone missing or invalid. Reports may use Eastern time. Confirm the shop’s local time below.",
"Server settings unavailable. Verify currency and time zone before taking orders.",
"No tax rates configured. Review Sales tax with the owner if collection is required.",
"Shipping settings unavailable. Review domestic delivery in Shipping.",
"Stockroom settings unavailable. Verify the ledger currency before reporting."
]
},
"version": "1.2.118-g41b7d02e9a51",
"billing": {
"plan": "both",
"status": "trialing",
"access": "open",
"trialEnd": "2027-01-11T15:00:00.000Z",
"trialStart": "2026-12-28T15:00:00.000Z",
"currentPeriodEnd": "2027-01-11T15:00:00.000Z",
"cancelAtPeriodEnd": false,
"endsAt": null,
"hasCard": true,
"appsClosing": null,
"appDrops": [],
"seasonPause": null,
"hasBackupCard": false,
"billsCopied": false,
"billsToBookkeeper": false,
"updatedAt": "2026-12-28T15:00:00.000Z",
"leaving": null,
"troubleSince": null,
"remindedAt": null,
"noBillingEmail": false,
"language": null,
"province": null,
"lastRunningCost": null,
"currency": "CAD",
"amount": 500
},
"emailLanguage": "en",
"timeZone": "America/Toronto",
"sells": {
"answer": "lessons",
"words": "Lessons and tutoring",
"books": false,
"services": true,
"expected": "8299",
"stripe": null,
"mismatch": false,
"line": "Lessons and tutoring · a new Stripe account is filed as Lessons and classes"
},
"emailSample": {
"kind": "trial-ending",
"language": "en",
"subject": "Your Colophon trial ends on January 11, 2027",
"text": "Hello,\n\nYour free trial for Driftwood Prints ends on January 11, 2027. After that, your card is charged $5.00 a month for the Shop plan, plus what your shop costs to run.\n\nYou can change plan or cancel at any time before then.\n\nManage your plan: https://platform.example/account/billing?shop=driftwood\n\nSent by Colophon. Reply to this email if you need a hand.\n\nColophon. Contact: support@platform.example."
},
"setup": [
{
"step": 1,
"name": "Reserve the shop id in the registry",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 2,
"name": "Create the Google Cloud project in the shops folder and link billing",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 3,
"name": "Add Firebase to the project",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 4,
"name": "Turn on the services",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 5,
"name": "Create the database and the storage bucket in northamerica-northeast1",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 6,
"name": "Create the web app and write the shop profile",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 7,
"name": "Deploy the security rules and indexes",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 8,
"name": "Write the server details and deploy the server code in northamerica-northeast1",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 9,
"name": "Deploy the pages",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 10,
"name": "Allow the nightly backup and make the first one",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 11,
"name": "Check the shop's stored files are private",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 12,
"name": "Write the starter content and the owner's admin place",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 13,
"name": "Connect the press's payments",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 14,
"name": "Email the owner their sign-in link",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 15,
"name": "Check the shop works and mark it live",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 16,
"name": "Turn on the stockroom link",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 17,
"name": "Cut the idle bill: one scheduled job and a build cleanup rule",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 18,
"name": "Add the shop's spend alert and spend cap",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 19,
"name": "Allow authenticator codes on the shop admin's sign-in",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 20,
"name": "Make the bot check's tokens last longer",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 21,
"name": "Hand over the look and the product file the press chose in setup",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
}
],
"connections": {
"payments": {
"provider": "stripe",
"connected": true,
"payouts": null
},
"domains": null,
"google": null,
"email": null,
"receipts": null,
"bankFeed": null
},
"fee": {
"basisPoints": 0,
"refunded": true,
"next": null,
"defaults": {
"basisPoints": 0,
"refunded": true
}
},
"lastChecks": [],
"health": {
"level": "problem",
"reasons": [
"in the repair queue: The stockroom hasn't synced for two days",
"the backup check is failing"
]
},
"closed": null,
"closing": null,
"google": null,
"history": [
{
"id": "2026-12-28T15:00:00.000Z-autopilot-50eeb06898",
"at": "2026-12-28T15:00:00.000Z",
"by": "autopilot",
"what": "autopilot",
"shopId": "driftwood",
"detail": {
"job": "repairs-again",
"title": "Fix shops that need a repair",
"words": "Still there: The stockroom hasn't synced for two days",
"thing": "Driftwood Prints"
},
"keepUntil": "2027-12-28T15:00:00.000Z"
}
],
"delivery": {
"payments": {
"received": 0,
"failed": 0
},
"email": {
"sent": 0,
"bounced": 0,
"complained": 0
}
},
"agreement": {
"current": "2026-12-24.2",
"agreed": true,
"agreedAt": "2026-12-28T15:00:00.000Z",
"earlier": null,
"promised": false,
"needsAgreement": true,
"promise": null,
"entries": [
{
"version": "2026-12-24.2",
"at": "2026-12-28T15:00:00.000Z",
"by": "dee@example.com",
"from": null,
"how": "signup"
}
]
},
"changes": [],
"paymentReviewAvailable": true,
"paymentCheckFailedAt": null,
"paidNoOrder": null,
"bannedScan": null,
"sellerCheck": null
},
"POST /control/shop {\"shopId\":\"fieldnote\"}": {
"ok": true,
"shopId": "fieldnote",
"pressName": "Fieldnote Goods",
"ownerEmail": "owner@example.com",
"plan": "both",
"status": "live",
"testShop": false,
"accessActions": {
"visit": true,
"reset": true,
"safety": true
},
"createdAt": "2026-11-02T15:00:00.000Z",
"siteUrl": "https://fieldnote.example",
"region": {
"country": "CA",
"currency": "CAD",
"warnings": [
"Time zone missing or invalid. Reports may use Eastern time. Confirm the shop’s local time below.",
"Server settings unavailable. Verify currency and time zone before taking orders.",
"Shipping settings unavailable. Review domestic delivery in Shipping.",
"Stockroom settings unavailable. Verify the ledger currency before reporting."
]
},
"version": "1.2.131-g7c0e55b1d3f8",
"billing": {
"plan": "both",
"status": "active",
"access": "open",
"trialEnd": null,
"currentPeriodEnd": "2027-01-27T15:00:00.000Z",
"cancelAtPeriodEnd": false,
"endsAt": null,
"hasCard": true,
"appsClosing": null,
"appDrops": [],
"seasonPause": null,
"hasBackupCard": false,
"billsCopied": false,
"billsToBookkeeper": false,
"updatedAt": "2026-12-28T15:00:00.000Z",
"leaving": null,
"troubleSince": null,
"remindedAt": null,
"noBillingEmail": false,
"language": null,
"province": null,
"lastRunningCost": {
"month": "2026-11",
"cents": 620
},
"currency": "CAD",
"amount": 500
},
"emailLanguage": "en",
"timeZone": "America/Toronto",
"sells": {
"answer": "books",
"words": "Books",
"books": true,
"services": false,
"expected": "5942",
"stripe": null,
"mismatch": false,
"line": "Books · a new Stripe account is filed as Book stores"
},
"emailSample": {
"kind": "trial-ending",
"language": "en",
"subject": "Your Colophon trial ends on December 28, 2026",
"text": "Hello,\n\nYour free trial for Fieldnote Goods ends on December 28, 2026. After that, your card is charged $5.00 a month for the Shop plan, plus what your shop costs to run.\n\nYou can change plan or cancel at any time before then.\n\nManage your plan: https://platform.example/account/billing?shop=fieldnote\n\nSent by Colophon. Reply to this email if you need a hand.\n\nColophon. Contact: support@platform.example."
},
"setup": [
{
"step": 1,
"name": "Reserve the shop id in the registry",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 2,
"name": "Create the Google Cloud project in the shops folder and link billing",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 3,
"name": "Add Firebase to the project",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 4,
"name": "Turn on the services",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 5,
"name": "Create the database and the storage bucket in northamerica-northeast1",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 6,
"name": "Create the web app and write the shop profile",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 7,
"name": "Deploy the security rules and indexes",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 8,
"name": "Write the server details and deploy the server code in northamerica-northeast1",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 9,
"name": "Deploy the pages",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 10,
"name": "Allow the nightly backup and make the first one",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 11,
"name": "Check the shop's stored files are private",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 12,
"name": "Write the starter content and the owner's admin place",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 13,
"name": "Connect the press's payments",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 14,
"name": "Email the owner their sign-in link",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 15,
"name": "Check the shop works and mark it live",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 16,
"name": "Turn on the stockroom link",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 17,
"name": "Cut the idle bill: one scheduled job and a build cleanup rule",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 18,
"name": "Add the shop's spend alert and spend cap",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 19,
"name": "Allow authenticator codes on the shop admin's sign-in",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 20,
"name": "Make the bot check's tokens last longer",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 21,
"name": "Hand over the look and the product file the press chose in setup",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
}
],
"connections": {
"payments": {
"provider": "stripe",
"connected": true,
"payouts": null
},
"domains": null,
"google": null,
"email": null,
"receipts": null,
"bankFeed": null
},
"fee": {
"basisPoints": 0,
"refunded": true,
"next": null,
"defaults": {
"basisPoints": 0,
"refunded": true
}
},
"lastChecks": [],
"health": {
"level": "ok",
"reasons": []
},
"closed": null,
"closing": null,
"google": null,
"history": [],
"delivery": {
"payments": {
"received": 0,
"failed": 0
},
"email": {
"sent": 148,
"bounced": 1,
"complained": 0
}
},
"agreement": {
"current": "2026-12-24.2",
"agreed": true,
"agreedAt": "2026-12-28T15:00:00.000Z",
"earlier": null,
"promised": false,
"needsAgreement": true,
"promise": null,
"entries": [
{
"version": "2026-12-24.2",
"at": "2026-12-28T15:00:00.000Z",
"by": "owner@example.com",
"from": null,
"how": "signup"
}
]
},
"changes": [],
"paymentReviewAvailable": true,
"paymentCheckFailedAt": null,
"paidNoOrder": null,
"bannedScan": null,
"sellerCheck": null
},
"POST /control/shop {\"shopId\":\"goldhawk\"}": {
"ok": true,
"shopId": "goldhawk",
"pressName": "Goldhawk Upholstery",
"ownerEmail": "goldhawk@example.com",
"plan": "both",
"status": "live",
"testShop": false,
"accessActions": {
"visit": true,
"reset": true,
"safety": true
},
"createdAt": "2026-12-16T15:00:00.000Z",
"siteUrl": "https://goldhawk.example",
"region": {
"country": "CA",
"currency": "CAD",
"warnings": [
"Time zone missing or invalid. Reports may use Eastern time. Confirm the shop’s local time below.",
"Server settings unavailable. Verify currency and time zone before taking orders.",
"No tax rates configured. Review Sales tax with the owner if collection is required.",
"Shipping settings unavailable. Review domestic delivery in Shipping.",
"Stockroom settings unavailable. Verify the ledger currency before reporting."
]
},
"version": null,
"billing": {
"plan": "both",
"status": "trialing",
"access": "open",
"trialEnd": "2027-01-11T15:00:00.000Z",
"trialStart": "2026-12-28T15:00:00.000Z",
"currentPeriodEnd": "2027-01-11T15:00:00.000Z",
"cancelAtPeriodEnd": false,
"endsAt": null,
"hasCard": true,
"appsClosing": null,
"appDrops": [],
"seasonPause": null,
"hasBackupCard": false,
"billsCopied": false,
"billsToBookkeeper": false,
"updatedAt": "2026-12-28T15:00:00.000Z",
"leaving": null,
"troubleSince": null,
"remindedAt": null,
"noBillingEmail": false,
"language": null,
"province": null,
"lastRunningCost": null,
"currency": "CAD",
"amount": 500
},
"emailLanguage": "en",
"timeZone": "America/Toronto",
"sells": {
"answer": "other",
"words": "Something else",
"books": false,
"services": false,
"expected": "5999",
"stripe": null,
"mismatch": false,
"line": "Something else · a new Stripe account is filed as Specialty retail"
},
"emailSample": {
"kind": "trial-ending",
"language": "en",
"subject": "Your Colophon trial ends on January 11, 2027",
"text": "Hello,\n\nYour free trial for Goldhawk Upholstery ends on January 11, 2027. After that, your card is charged $5.00 a month for the Shop plan, plus what your shop costs to run.\n\nYou can change plan or cancel at any time before then.\n\nManage your plan: https://platform.example/account/billing?shop=goldhawk\n\nSent by Colophon. Reply to this email if you need a hand.\n\nColophon. Contact: support@platform.example."
},
"setup": [
{
"step": 1,
"name": "Reserve the shop id in the registry",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 2,
"name": "Create the Google Cloud project in the shops folder and link billing",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 3,
"name": "Add Firebase to the project",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 4,
"name": "Turn on the services",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 5,
"name": "Create the database and the storage bucket in northamerica-northeast1",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 6,
"name": "Create the web app and write the shop profile",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 7,
"name": "Deploy the security rules and indexes",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 8,
"name": "Write the server details and deploy the server code in northamerica-northeast1",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 9,
"name": "Deploy the pages",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 10,
"name": "Allow the nightly backup and make the first one",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 11,
"name": "Check the shop's stored files are private",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 12,
"name": "Write the starter content and the owner's admin place",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 13,
"name": "Connect the press's payments",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 14,
"name": "Email the owner their sign-in link",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 15,
"name": "Check the shop works and mark it live",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 16,
"name": "Turn on the stockroom link",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 17,
"name": "Cut the idle bill: one scheduled job and a build cleanup rule",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 18,
"name": "Add the shop's spend alert and spend cap",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 19,
"name": "Allow authenticator codes on the shop admin's sign-in",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 20,
"name": "Make the bot check's tokens last longer",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 21,
"name": "Hand over the look and the product file the press chose in setup",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
}
],
"connections": {
"payments": {
"provider": "stripe",
"connected": true,
"payouts": null
},
"domains": null,
"google": null,
"email": null,
"receipts": null,
"bankFeed": null
},
"fee": {
"basisPoints": 0,
"refunded": true,
"next": null,
"defaults": {
"basisPoints": 0,
"refunded": true
}
},
"lastChecks": [],
"health": {
"level": "ok",
"reasons": []
},
"closed": null,
"closing": null,
"google": null,
"history": [],
"delivery": {
"payments": {
"received": 0,
"failed": 0
},
"email": {
"sent": 0,
"bounced": 0,
"complained": 0
}
},
"agreement": {
"current": "2026-12-24.2",
"agreed": true,
"agreedAt": "2026-12-28T15:00:00.000Z",
"earlier": null,
"promised": false,
"needsAgreement": true,
"promise": null,
"entries": [
{
"version": "2026-12-24.2",
"at": "2026-12-28T15:00:00.000Z",
"by": "goldhawk@example.com",
"from": null,
"how": "signup"
}
]
},
"changes": [],
"paymentReviewAvailable": true,
"paymentCheckFailedAt": null,
"paidNoOrder": null,
"bannedScan": null,
"sellerCheck": null
},
"POST /control/shop {\"shopId\":\"marchmount\"}": {
"ok": true,
"shopId": "marchmount",
"pressName": "Marchmount Bread",
"ownerEmail": "kit@example.com",
"plan": "both",
"status": "live",
"testShop": false,
"accessActions": {
"visit": true,
"reset": true,
"safety": true
},
"createdAt": "2026-10-06T15:00:00.000Z",
"siteUrl": "https://marchmount.example",
"region": {
"country": "CA",
"currency": "CAD",
"warnings": [
"Time zone missing or invalid. Reports may use Eastern time. Confirm the shop’s local time below.",
"Server settings unavailable. Verify currency and time zone before taking orders.",
"Shipping settings unavailable. Review domestic delivery in Shipping.",
"Stockroom settings unavailable. Verify the ledger currency before reporting."
]
},
"version": "1.2.131-g7c0e55b1d3f8",
"billing": {
"plan": "both",
"status": "active",
"access": "open",
"trialEnd": null,
"trialStart": "2026-12-28T15:00:00.000Z",
"currentPeriodEnd": "2027-01-27T15:00:00.000Z",
"cancelAtPeriodEnd": false,
"endsAt": null,
"hasCard": true,
"appsClosing": null,
"appDrops": [],
"seasonPause": null,
"hasBackupCard": false,
"billsCopied": false,
"billsToBookkeeper": false,
"updatedAt": "2026-12-28T15:00:00.000Z",
"leaving": null,
"troubleSince": null,
"remindedAt": null,
"noBillingEmail": false,
"language": null,
"province": null,
"lastRunningCost": {
"month": "2026-11",
"cents": 412
},
"currency": "CAD",
"amount": 500
},
"emailLanguage": "en",
"timeZone": "America/Toronto",
"sells": {
"answer": null,
"words": "Not answered (treated as books)",
"books": true,
"services": false,
"expected": "5942",
"stripe": null,
"mismatch": false,
"line": "Not answered (treated as books) · a new Stripe account is filed as Book stores"
},
"emailSample": {
"kind": "trial-ending",
"language": "en",
"subject": "Your Colophon trial ends on December 28, 2026",
"text": "Hello,\n\nYour free trial for Marchmount Bread ends on December 28, 2026. After that, your card is charged $5.00 a month for the Shop plan, plus what your shop costs to run.\n\nYou can change plan or cancel at any time before then.\n\nManage your plan: https://platform.example/account/billing?shop=marchmount\n\nSent by Colophon. Reply to this email if you need a hand.\n\nColophon. Contact: support@platform.example."
},
"setup": [
{
"step": 1,
"name": "Reserve the shop id in the registry",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 2,
"name": "Create the Google Cloud project in the shops folder and link billing",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 3,
"name": "Add Firebase to the project",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 4,
"name": "Turn on the services",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 5,
"name": "Create the database and the storage bucket in northamerica-northeast1",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 6,
"name": "Create the web app and write the shop profile",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 7,
"name": "Deploy the security rules and indexes",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 8,
"name": "Write the server details and deploy the server code in northamerica-northeast1",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 9,
"name": "Deploy the pages",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 10,
"name": "Allow the nightly backup and make the first one",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 11,
"name": "Check the shop's stored files are private",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 12,
"name": "Write the starter content and the owner's admin place",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 13,
"name": "Connect the press's payments",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 14,
"name": "Email the owner their sign-in link",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 15,
"name": "Check the shop works and mark it live",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 16,
"name": "Turn on the stockroom link",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 17,
"name": "Cut the idle bill: one scheduled job and a build cleanup rule",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 18,
"name": "Add the shop's spend alert and spend cap",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 19,
"name": "Allow authenticator codes on the shop admin's sign-in",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 20,
"name": "Make the bot check's tokens last longer",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 21,
"name": "Hand over the look and the product file the press chose in setup",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
}
],
"connections": {
"payments": {
"provider": "stripe",
"connected": true,
"payouts": null
},
"domains": [
{
"name": "marchmountbread.example",
"state": "waiting_dns",
"addedAt": "2026-12-25T15:00:00.000Z",
"connect": {
"seller": "GoDaddy",
"askedAt": "2026-12-25T15:00:00.000Z"
},
"needs": {
"kind": "lines",
"left": 2
},
"reminded": {
"for": "2026-12-25T15:00:00.000Z",
"sent": {
"1": "2026-12-26T15:00:00.000Z"
}
}
}
],
"google": null,
"email": null,
"receipts": null,
"bankFeed": null
},
"fee": {
"basisPoints": 0,
"refunded": true,
"next": null,
"defaults": {
"basisPoints": 0,
"refunded": true
}
},
"lastChecks": [],
"health": {
"level": "ok",
"reasons": []
},
"closed": null,
"closing": null,
"google": null,
"history": [],
"delivery": {
"payments": {
"received": 0,
"failed": 0
},
"email": {
"sent": 292,
"bounced": 12,
"complained": 1
}
},
"agreement": {
"current": "2026-12-24.2",
"agreed": true,
"agreedAt": "2026-12-28T15:00:00.000Z",
"earlier": null,
"promised": false,
"needsAgreement": true,
"promise": null,
"entries": [
{
"version": "2026-12-24.2",
"at": "2026-12-28T15:00:00.000Z",
"by": "kit@example.com",
"from": null,
"how": "signup"
}
]
},
"changes": [],
"paymentReviewAvailable": true,
"paymentCheckFailedAt": null,
"paidNoOrder": null,
"bannedScan": {
"at": "2026-12-27T15:00:00.000Z",
"flags": [
{
"key": "walk-replica:replica",
"productId": "walk-replica",
"title": "Replica enamel mug",
"found": [
{
"group": "Fakes",
"words": [
"replica"
]
}
]
}
]
},
"sellerCheck": null
},
"POST /control/shop {\"shopId\":\"carlaw\"}": {
"ok": true,
"shopId": "carlaw",
"pressName": "Carlaw Ceramics",
"ownerEmail": "lou@example.com",
"plan": "both",
"status": "live",
"testShop": false,
"accessActions": {
"visit": true,
"reset": true,
"safety": true
},
"createdAt": "2026-10-15T15:00:00.000Z",
"siteUrl": "https://carlaw.example",
"region": {
"country": "CA",
"currency": "CAD",
"warnings": [
"Time zone missing or invalid. Reports may use Eastern time. Confirm the shop’s local time below.",
"Server settings unavailable. Verify currency and time zone before taking orders.",
"Shipping settings unavailable. Review domestic delivery in Shipping.",
"Stockroom settings unavailable. Verify the ledger currency before reporting."
]
},
"version": "1.2.131-g7c0e55b1d3f8",
"billing": {
"plan": "both",
"status": "past_due",
"access": "open",
"trialEnd": null,
"trialStart": "2026-12-28T15:00:00.000Z",
"currentPeriodEnd": "2027-01-27T15:00:00.000Z",
"cancelAtPeriodEnd": false,
"endsAt": null,
"hasCard": true,
"appsClosing": null,
"appDrops": [],
"seasonPause": null,
"hasBackupCard": false,
"billsCopied": false,
"billsToBookkeeper": false,
"updatedAt": "2026-12-28T15:00:00.000Z",
"leaving": null,
"troubleSince": "2026-12-28T15:00:00.000Z",
"remindedAt": null,
"noBillingEmail": false,
"language": null,
"province": null,
"lastRunningCost": {
"month": "2026-11",
"cents": 308
},
"currency": "CAD",
"amount": 500
},
"emailLanguage": "en",
"timeZone": "America/Toronto",
"sells": {
"answer": "books",
"words": "Books",
"books": true,
"services": false,
"expected": "5942",
"stripe": null,
"mismatch": false,
"line": "Books · a new Stripe account is filed as Book stores"
},
"emailSample": {
"kind": "trial-ending",
"language": "en",
"subject": "Your Colophon trial ends on December 28, 2026",
"text": "Hello,\n\nYour free trial for Carlaw Ceramics ends on December 28, 2026. After that, your card is charged $5.00 a month for the Shop plan, plus what your shop costs to run.\n\nYou can change plan or cancel at any time before then.\n\nManage your plan: https://platform.example/account/billing?shop=carlaw\n\nSent by Colophon. Reply to this email if you need a hand.\n\nColophon. Contact: support@platform.example."
},
"setup": [
{
"step": 1,
"name": "Reserve the shop id in the registry",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 2,
"name": "Create the Google Cloud project in the shops folder and link billing",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 3,
"name": "Add Firebase to the project",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 4,
"name": "Turn on the services",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 5,
"name": "Create the database and the storage bucket in northamerica-northeast1",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 6,
"name": "Create the web app and write the shop profile",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 7,
"name": "Deploy the security rules and indexes",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 8,
"name": "Write the server details and deploy the server code in northamerica-northeast1",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 9,
"name": "Deploy the pages",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 10,
"name": "Allow the nightly backup and make the first one",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 11,
"name": "Check the shop's stored files are private",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 12,
"name": "Write the starter content and the owner's admin place",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 13,
"name": "Connect the press's payments",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 14,
"name": "Email the owner their sign-in link",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 15,
"name": "Check the shop works and mark it live",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 16,
"name": "Turn on the stockroom link",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 17,
"name": "Cut the idle bill: one scheduled job and a build cleanup rule",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 18,
"name": "Add the shop's spend alert and spend cap",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 19,
"name": "Allow authenticator codes on the shop admin's sign-in",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 20,
"name": "Make the bot check's tokens last longer",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 21,
"name": "Hand over the look and the product file the press chose in setup",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
}
],
"connections": {
"payments": {
"provider": "stripe",
"connected": true,
"payouts": null
},
"domains": [
{
"name": "carlaw.shops.example",
"state": "live",
"free": true,
"addedAt": "2026-12-28T15:00:00.000Z"
},
{
"name": "carlawceramics.example",
"state": "waiting_dns",
"addedAt": "2026-12-28T15:00:00.000Z",
"brokeAt": "2026-12-28T15:00:00.000Z"
},
{
"name": "www.carlawceramics.example",
"state": "live",
"addedAt": "2026-12-28T15:00:00.000Z",
"redirectTo": "carlawceramics.example"
}
],
"google": null,
"email": null,
"receipts": null,
"bankFeed": null
},
"fee": {
"basisPoints": 0,
"refunded": true,
"next": {
"basisPoints": 50,
"refunded": true,
"from": "2027-01-27T15:00:00.000Z",
"by": "admin@example.com",
"reason": "Carlaw Ceramics sells mostly at markets; half a percent online."
},
"defaults": {
"basisPoints": 0,
"refunded": true
}
},
"lastChecks": [],
"health": {
"level": "problem",
"reasons": [
"in the repair queue: carlawceramics.example stopped pointing at the shop"
]
},
"closed": null,
"closing": null,
"google": null,
"history": [
{
"id": "2026-12-28T15:00:00.000Z-fee-change-scheduled-5b2eaeb9bb",
"at": "2026-12-28T15:00:00.000Z",
"by": "admin@example.com",
"what": "fee-change-scheduled",
"shopId": "carlaw",
"detail": {
"by": "admin@example.com",
"reason": "Carlaw Ceramics sells mostly at markets; half a percent online.",
"from": {
"basisPoints": 0,
"refunded": true
},
"to": {
"basisPoints": 50,
"refunded": true
},
"startsAt": "2027-01-27T15:00:00.000Z"
},
"keepUntil": "2027-12-28T15:00:00.000Z"
},
{
"id": "2026-12-28T15:00:00.000Z-autopilot-cc043c8ccf",
"at": "2026-12-28T15:00:00.000Z",
"by": "autopilot",
"what": "autopilot",
"shopId": "carlaw",
"detail": {
"job": "repairs-again",
"title": "Fix shops that need a repair",
"words": "Still there: carlawceramics.example stopped pointing at the shop",
"thing": "Carlaw Ceramics"
},
"keepUntil": "2027-12-28T15:00:00.000Z"
}
],
"delivery": {
"payments": {
"received": 0,
"failed": 0
},
"email": {
"sent": 23,
"bounced": 0,
"complained": 0
}
},
"agreement": {
"current": "2026-12-24.2",
"agreed": true,
"agreedAt": "2026-12-28T15:00:00.000Z",
"earlier": null,
"promised": false,
"needsAgreement": true,
"promise": null,
"entries": [
{
"version": "2026-12-24.2",
"at": "2026-12-28T15:00:00.000Z",
"by": "lou@example.com",
"from": null,
"how": "signup"
}
]
},
"changes": [],
"paymentReviewAvailable": true,
"paymentCheckFailedAt": null,
"paidNoOrder": null,
"bannedScan": null,
"sellerCheck": {
"at": "2026-12-27T15:00:00.000Z",
"missing": [
"address",
"contact"
],
"words": "street address and email or phone"
}
},
"POST /control/shop {\"shopId\":\"lmb-test-shop\"}": {
"ok": true,
"shopId": "lmb-test-shop",
"pressName": "Test Press",
"ownerEmail": "admin@example.com",
"plan": "both",
"status": "live",
"testShop": true,
"accessActions": {
"visit": true,
"reset": true,
"safety": true
},
"createdAt": "2026-12-28T15:00:00.000Z",
"siteUrl": "http://127.0.0.1:5173",
"region": {
"country": "CA",
"currency": "CAD",
"warnings": [
"Time zone missing or invalid. Reports may use Eastern time. Confirm the shop’s local time below.",
"Server settings unavailable. Verify currency and time zone before taking orders.",
"No tax rates configured. Review Sales tax with the owner if collection is required.",
"Shipping settings unavailable. Review domestic delivery in Shipping."
]
},
"version": "1.2.146-g9ad3f1c02b67",
"billing": null,
"emailLanguage": "en",
"timeZone": "America/Toronto",
"sells": {
"answer": null,
"words": "Not answered (treated as books)",
"books": true,
"services": false,
"expected": "5942",
"stripe": null,
"mismatch": false,
"line": "Not answered (treated as books) · a new Stripe account is filed as Book stores"
},
"emailSample": {
"kind": "trial-ending",
"language": "en",
"subject": "Add a card to keep Test Press open after December 28, 2026",
"text": "Hello,\n\nYour free trial for Test Press ends on December 28, 2026.\n\nTo keep it open, add a card. The Shop plan is $5.00 a month plus what your shop costs to run, and you can cancel at any time.\n\nIf there is no card by then, your shop pauses. Everything is kept for 60 days, and adding a card opens it again.\n\nAdd a card: https://platform.example/account/billing?shop=lmb-test-shop\n\nSent by Colophon. Reply to this email if you need a hand.\n\nColophon. Contact: support@platform.example."
},
"setup": [],
"connections": {
"payments": null,
"domains": null,
"google": null,
"email": null,
"receipts": null,
"bankFeed": null
},
"fee": {
"basisPoints": 0,
"refunded": true,
"next": null,
"defaults": {
"basisPoints": 0,
"refunded": true
}
},
"lastChecks": [
{
"ok": true,
"finishedAt": "2026-12-28T15:00:00.000Z",
"version": "demo"
}
],
"health": {
"level": "ok",
"reasons": []
},
"closed": null,
"closing": null,
"google": null,
"history": [],
"delivery": {
"payments": {
"received": 0,
"failed": 0
},
"email": {
"sent": 0,
"bounced": 0,
"complained": 0
}
},
"agreement": {
"current": "2026-12-24.2",
"agreed": false,
"agreedAt": null,
"earlier": null,
"promised": false,
"needsAgreement": true,
"promise": null,
"entries": []
},
"changes": [],
"paymentReviewAvailable": false,
"paymentCheckFailedAt": null,
"paidNoOrder": null,
"bannedScan": null,
"sellerCheck": null
},
"POST /control/shop {\"shopId\":\"lisgar\"}": {
"ok": true,
"shopId": "lisgar",
"pressName": "Lisgar Beauty",
"ownerEmail": "owner@example.com",
"plan": "both",
"status": "live",
"testShop": false,
"accessActions": {
"visit": true,
"reset": true,
"safety": true
},
"createdAt": "2026-12-19T15:00:00.000Z",
"siteUrl": "https://lisgar.example",
"region": {
"country": "CA",
"currency": "CAD",
"warnings": [
"Time zone missing or invalid. Reports may use Eastern time. Confirm the shop’s local time below.",
"Server settings unavailable. Verify currency and time zone before taking orders.",
"Shipping settings unavailable. Review domestic delivery in Shipping.",
"Stockroom settings unavailable. Verify the ledger currency before reporting."
]
},
"version": "1.2.131-g7c0e55b1d3f8",
"billing": {
"plan": "both",
"status": "trialing",
"access": "open",
"trialEnd": "2027-01-11T15:00:00.000Z",
"trialStart": "2026-12-28T15:00:00.000Z",
"currentPeriodEnd": "2027-01-11T15:00:00.000Z",
"cancelAtPeriodEnd": false,
"endsAt": null,
"hasCard": false,
"appsClosing": null,
"appDrops": [],
"seasonPause": null,
"hasBackupCard": false,
"billsCopied": false,
"billsToBookkeeper": false,
"updatedAt": "2026-12-28T15:00:00.000Z",
"leaving": null,
"troubleSince": null,
"remindedAt": null,
"noBillingEmail": false,
"language": null,
"province": null,
"lastRunningCost": null,
"currency": "CAD",
"amount": 500
},
"emailLanguage": "en",
"timeZone": "America/Toronto",
"sells": {
"answer": "books",
"words": "Books",
"books": true,
"services": false,
"expected": "5942",
"stripe": null,
"mismatch": false,
"line": "Books · a new Stripe account is filed as Book stores"
},
"emailSample": {
"kind": "trial-ending",
"language": "en",
"subject": "Add a card to keep Lisgar Beauty open after January 11, 2027",
"text": "Hello,\n\nYour free trial for Lisgar Beauty ends on January 11, 2027.\n\nTo keep it open, add a card. The Shop plan is $5.00 a month plus what your shop costs to run, and you can cancel at any time.\n\nIf there is no card by then, your shop pauses. Everything is kept for 60 days, and adding a card opens it again.\n\nAdd a card: https://platform.example/account/billing?shop=lisgar\n\nSent by Colophon. Reply to this email if you need a hand.\n\nColophon. Contact: support@platform.example."
},
"setup": [
{
"step": 1,
"name": "Reserve the shop id in the registry",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 2,
"name": "Create the Google Cloud project in the shops folder and link billing",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 3,
"name": "Add Firebase to the project",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 4,
"name": "Turn on the services",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 5,
"name": "Create the database and the storage bucket in northamerica-northeast1",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 6,
"name": "Create the web app and write the shop profile",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 7,
"name": "Deploy the security rules and indexes",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 8,
"name": "Write the server details and deploy the server code in northamerica-northeast1",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 9,
"name": "Deploy the pages",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 10,
"name": "Allow the nightly backup and make the first one",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 11,
"name": "Check the shop's stored files are private",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 12,
"name": "Write the starter content and the owner's admin place",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 13,
"name": "Connect the press's payments",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 14,
"name": "Email the owner their sign-in link",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 15,
"name": "Check the shop works and mark it live",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 16,
"name": "Turn on the stockroom link",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 17,
"name": "Cut the idle bill: one scheduled job and a build cleanup rule",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 18,
"name": "Add the shop's spend alert and spend cap",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 19,
"name": "Allow authenticator codes on the shop admin's sign-in",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 20,
"name": "Make the bot check's tokens last longer",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 21,
"name": "Hand over the look and the product file the press chose in setup",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
}
],
"connections": {
"payments": {
"provider": "stripe",
"connected": true,
"payouts": null
},
"domains": null,
"google": null,
"email": null,
"receipts": null,
"bankFeed": null
},
"fee": {
"basisPoints": 0,
"refunded": true,
"next": null,
"defaults": {
"basisPoints": 0,
"refunded": true
}
},
"lastChecks": [],
"health": {
"level": "ok",
"reasons": []
},
"closed": null,
"closing": null,
"google": null,
"history": [],
"delivery": {
"payments": {
"received": 0,
"failed": 0
},
"email": {
"sent": 6,
"bounced": 0,
"complained": 0
}
},
"agreement": {
"current": "2026-12-24.2",
"agreed": true,
"agreedAt": "2026-12-28T15:00:00.000Z",
"earlier": null,
"promised": false,
"needsAgreement": true,
"promise": null,
"entries": [
{
"version": "2026-12-24.2",
"at": "2026-12-28T15:00:00.000Z",
"by": "owner@example.com",
"from": null,
"how": "signup"
}
]
},
"changes": [],
"paymentReviewAvailable": true,
"paymentCheckFailedAt": null,
"paidNoOrder": null,
"bannedScan": null,
"sellerCheck": null
},
"POST /control/shop {\"shopId\":\"northline\"}": {
"ok": true,
"shopId": "northline",
"pressName": "Northline Outfitters",
"ownerEmail": "northline@example.com",
"plan": "both",
"status": "live",
"testShop": false,
"accessActions": {
"visit": true,
"reset": true,
"safety": true
},
"createdAt": "2026-08-19T15:00:00.000Z",
"siteUrl": "https://northline.example",
"region": {
"country": "CA",
"currency": "CAD",
"warnings": [
"Time zone missing or invalid. Reports may use Eastern time. Confirm the shop’s local time below.",
"Server settings unavailable. Verify currency and time zone before taking orders.",
"No tax rates configured. Review Sales tax with the owner if collection is required.",
"Shipping settings unavailable. Review domestic delivery in Shipping.",
"Stockroom settings unavailable. Verify the ledger currency before reporting."
]
},
"version": null,
"billing": {
"plan": "both",
"status": "active",
"access": "open",
"trialEnd": null,
"trialStart": "2026-12-28T15:00:00.000Z",
"currentPeriodEnd": "2027-01-27T15:00:00.000Z",
"cancelAtPeriodEnd": false,
"endsAt": null,
"hasCard": true,
"appsClosing": null,
"appDrops": [],
"seasonPause": null,
"hasBackupCard": false,
"billsCopied": false,
"billsToBookkeeper": false,
"updatedAt": "2026-12-28T15:00:00.000Z",
"leaving": null,
"troubleSince": null,
"remindedAt": null,
"noBillingEmail": false,
"language": null,
"province": null,
"lastRunningCost": null,
"currency": "CAD",
"amount": 500
},
"emailLanguage": "en",
"timeZone": "America/Toronto",
"sells": {
"answer": "other",
"words": "Something else",
"books": false,
"services": false,
"expected": "5999",
"stripe": null,
"mismatch": false,
"line": "Something else · a new Stripe account is filed as Specialty retail"
},
"emailSample": {
"kind": "trial-ending",
"language": "en",
"subject": "Your Colophon trial ends on December 28, 2026",
"text": "Hello,\n\nYour free trial for Northline Outfitters ends on December 28, 2026. After that, your card is charged $5.00 a month for the Shop plan, plus what your shop costs to run.\n\nYou can change plan or cancel at any time before then.\n\nManage your plan: https://platform.example/account/billing?shop=northline\n\nSent by Colophon. Reply to this email if you need a hand.\n\nColophon. Contact: support@platform.example."
},
"setup": [
{
"step": 1,
"name": "Reserve the shop id in the registry",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 2,
"name": "Create the Google Cloud project in the shops folder and link billing",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 3,
"name": "Add Firebase to the project",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 4,
"name": "Turn on the services",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 5,
"name": "Create the database and the storage bucket in northamerica-northeast1",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 6,
"name": "Create the web app and write the shop profile",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 7,
"name": "Deploy the security rules and indexes",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 8,
"name": "Write the server details and deploy the server code in northamerica-northeast1",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 9,
"name": "Deploy the pages",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 10,
"name": "Allow the nightly backup and make the first one",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 11,
"name": "Check the shop's stored files are private",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 12,
"name": "Write the starter content and the owner's admin place",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 13,
"name": "Connect the press's payments",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 14,
"name": "Email the owner their sign-in link",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 15,
"name": "Check the shop works and mark it live",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 16,
"name": "Turn on the stockroom link",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 17,
"name": "Cut the idle bill: one scheduled job and a build cleanup rule",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 18,
"name": "Add the shop's spend alert and spend cap",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 19,
"name": "Allow authenticator codes on the shop admin's sign-in",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 20,
"name": "Make the bot check's tokens last longer",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 21,
"name": "Hand over the look and the product file the press chose in setup",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
}
],
"connections": {
"payments": {
"provider": "stripe",
"connected": true,
"payouts": null
},
"domains": null,
"google": null,
"email": null,
"receipts": null,
"bankFeed": null
},
"fee": {
"basisPoints": 0,
"refunded": true,
"next": null,
"defaults": {
"basisPoints": 0,
"refunded": true
}
},
"lastChecks": [],
"health": {
"level": "ok",
"reasons": []
},
"closed": null,
"closing": null,
"google": null,
"history": [],
"delivery": {
"payments": {
"received": 0,
"failed": 0
},
"email": {
"sent": 0,
"bounced": 0,
"complained": 0
}
},
"agreement": {
"current": "2026-12-24.2",
"agreed": true,
"agreedAt": "2026-12-28T15:00:00.000Z",
"earlier": null,
"promised": false,
"needsAgreement": true,
"promise": null,
"entries": [
{
"version": "2026-12-24.2",
"at": "2026-12-28T15:00:00.000Z",
"by": "northline@example.com",
"from": null,
"how": "signup"
}
]
},
"changes": [],
"paymentReviewAvailable": true,
"paymentCheckFailedAt": null,
"paidNoOrder": null,
"bannedScan": null,
"sellerCheck": null
},
"POST /control/shop {\"shopId\":\"paper-lantern\"}": {
"ok": true,
"shopId": "paper-lantern",
"pressName": "Paper Lantern Toys",
"ownerEmail": "lantern@example.com",
"plan": "both",
"status": "live",
"testShop": false,
"accessActions": {
"visit": true,
"reset": true,
"safety": true
},
"createdAt": "2025-11-03T15:00:00.000Z",
"siteUrl": null,
"region": {
"currency": "CAD",
"warnings": [
"Country and currency need review. Check the original signup before changing prices.",
"Time zone missing or invalid. Reports may use Eastern time. Confirm the shop’s local time below.",
"Shop profile unavailable. Check setup before relying on storefront prices.",
"Server settings unavailable. Verify currency and time zone before taking orders.",
"No tax rates configured. Review Sales tax with the owner if collection is required.",
"Shipping settings unavailable. Review domestic delivery in Shipping."
]
},
"version": "1.2.131-g7c0e55b1d3f8",
"billing": {
"access": "closed"
},
"emailLanguage": "en",
"timeZone": "America/Toronto",
"sells": {
"answer": null,
"words": "Not answered (treated as books)",
"books": true,
"services": false,
"expected": "5942",
"stripe": null,
"mismatch": false,
"line": "Not answered (treated as books) · a new Stripe account is filed as Book stores"
},
"emailSample": {
"kind": "trial-ending",
"language": "en",
"subject": "Add a card to keep Paper Lantern Toys open after December 28, 2026",
"text": "Hello,\n\nYour free trial for Paper Lantern Toys ends on December 28, 2026.\n\nTo keep it open, add a card. The Shop plan is $5.00 a month plus what your shop costs to run, and you can cancel at any time.\n\nIf there is no card by then, your shop pauses. Everything is kept for 60 days, and adding a card opens it again.\n\nAdd a card: https://platform.example/account/billing?shop=paper-lantern\n\nSent by Colophon. Reply to this email if you need a hand.\n\nColophon. Contact: support@platform.example."
},
"setup": [],
"connections": {
"payments": null,
"domains": null,
"google": null,
"email": null,
"receipts": null,
"bankFeed": null
},
"fee": {
"basisPoints": 0,
"refunded": true,
"next": null,
"defaults": {
"basisPoints": 0,
"refunded": true
}
},
"lastChecks": [],
"health": {
"level": "watch",
"reasons": [
"the plan has ended"
]
},
"closed": null,
"closing": {
"stage": "closed",
"closedAt": "2026-09-19T15:00:00.000Z",
"downloadUntil": "2026-12-18T15:00:00.000Z",
"deleteAfter": "2026-12-18T15:00:00.000Z",
"warned30At": "2026-11-18T15:00:00.000Z",
"warned7At": "2026-12-11T15:00:00.000Z",
"hooks": {},
"pending": [],
"problem": null
},
"google": null,
"history": [],
"delivery": {
"payments": {
"received": 0,
"failed": 0
},
"email": {
"sent": 0,
"bounced": 0,
"complained": 0
}
},
"agreement": {
"current": "2026-12-24.2",
"agreed": false,
"agreedAt": null,
"earlier": null,
"promised": false,
"needsAgreement": true,
"promise": null,
"entries": []
},
"changes": [],
"paymentReviewAvailable": true,
"paymentCheckFailedAt": null,
"paidNoOrder": null,
"bannedScan": null,
"sellerCheck": null
},
"POST /control/shop {\"shopId\":\"paper-wasp\"}": {
"ok": true,
"shopId": "paper-wasp",
"pressName": "Paper Wasp Goods",
"ownerEmail": "owner@example.com",
"plan": "both",
"status": "live",
"testShop": false,
"accessActions": {
"visit": true,
"reset": true,
"safety": true
},
"createdAt": "2026-12-17T15:00:00.000Z",
"siteUrl": "https://paper-wasp.example",
"region": {
"country": "CA",
"currency": "CAD",
"warnings": [
"Time zone missing or invalid. Reports may use Eastern time. Confirm the shop’s local time below.",
"Server settings unavailable. Verify currency and time zone before taking orders.",
"No tax rates configured. Review Sales tax with the owner if collection is required.",
"Shipping settings unavailable. Review domestic delivery in Shipping.",
"Stockroom settings unavailable. Verify the ledger currency before reporting."
]
},
"version": "1.2.131-g7c0e55b1d3f8",
"billing": {
"plan": "both",
"status": "incomplete",
"access": "paused",
"trialEnd": null,
"currentPeriodEnd": "2027-01-27T15:00:00.000Z",
"cancelAtPeriodEnd": false,
"endsAt": null,
"hasCard": false,
"appsClosing": null,
"appDrops": [],
"seasonPause": null,
"hasBackupCard": false,
"billsCopied": false,
"billsToBookkeeper": false,
"updatedAt": "2026-12-28T15:00:00.000Z",
"leaving": null,
"troubleSince": "2026-12-28T15:00:00.000Z",
"remindedAt": null,
"noBillingEmail": false,
"language": null,
"province": null,
"lastRunningCost": null,
"currency": "CAD",
"amount": 500
},
"emailLanguage": "en",
"timeZone": "America/Toronto",
"sells": {
"answer": "books",
"words": "Books",
"books": true,
"services": false,
"expected": "5942",
"stripe": null,
"mismatch": false,
"line": "Books · a new Stripe account is filed as Book stores"
},
"emailSample": {
"kind": "trial-ending",
"language": "en",
"subject": "Add a card to keep Paper Wasp Goods open after December 28, 2026",
"text": "Hello,\n\nYour free trial for Paper Wasp Goods ends on December 28, 2026.\n\nTo keep it open, add a card. The Shop plan is $5.00 a month plus what your shop costs to run, and you can cancel at any time.\n\nIf there is no card by then, your shop pauses. Everything is kept for 60 days, and adding a card opens it again.\n\nAdd a card: https://platform.example/account/billing?shop=paper-wasp\n\nSent by Colophon. Reply to this email if you need a hand.\n\nColophon. Contact: support@platform.example."
},
"setup": [
{
"step": 1,
"name": "Reserve the shop id in the registry",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 2,
"name": "Create the Google Cloud project in the shops folder and link billing",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 3,
"name": "Add Firebase to the project",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 4,
"name": "Turn on the services",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 5,
"name": "Create the database and the storage bucket in northamerica-northeast1",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 6,
"name": "Create the web app and write the shop profile",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 7,
"name": "Deploy the security rules and indexes",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 8,
"name": "Write the server details and deploy the server code in northamerica-northeast1",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 9,
"name": "Deploy the pages",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 10,
"name": "Allow the nightly backup and make the first one",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 11,
"name": "Check the shop's stored files are private",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 12,
"name": "Write the starter content and the owner's admin place",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 13,
"name": "Connect the press's payments",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 14,
"name": "Email the owner their sign-in link",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 15,
"name": "Check the shop works and mark it live",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 16,
"name": "Turn on the stockroom link",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 17,
"name": "Cut the idle bill: one scheduled job and a build cleanup rule",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 18,
"name": "Add the shop's spend alert and spend cap",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 19,
"name": "Allow authenticator codes on the shop admin's sign-in",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 20,
"name": "Make the bot check's tokens last longer",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 21,
"name": "Hand over the look and the product file the press chose in setup",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
}
],
"connections": {
"payments": {
"provider": "stripe",
"connected": true,
"payouts": null
},
"domains": null,
"google": null,
"email": null,
"receipts": null,
"bankFeed": null
},
"fee": {
"basisPoints": 0,
"refunded": true,
"next": null,
"defaults": {
"basisPoints": 0,
"refunded": true
}
},
"lastChecks": [],
"health": {
"level": "watch",
"reasons": [
"the plan is paused until a card is added"
]
},
"closed": null,
"closing": null,
"google": null,
"history": [],
"delivery": {
"payments": {
"received": 0,
"failed": 0
},
"email": {
"sent": 0,
"bounced": 0,
"complained": 0
}
},
"agreement": {
"current": "2026-12-24.2",
"agreed": true,
"agreedAt": "2026-12-28T15:00:00.000Z",
"earlier": null,
"promised": false,
"needsAgreement": true,
"promise": null,
"entries": [
{
"version": "2026-12-24.2",
"at": "2026-12-28T15:00:00.000Z",
"by": "owner@example.com",
"from": null,
"how": "signup"
}
]
},
"changes": [],
"paymentReviewAvailable": true,
"paymentCheckFailedAt": null,
"paidNoOrder": null,
"bannedScan": null,
"sellerCheck": null
},
"POST /control/shop {\"shopId\":\"ridgeway-denim\"}": {
"ok": true,
"shopId": "ridgeway-denim",
"pressName": "Ridgeway Denim",
"ownerEmail": "ridgeway-denim@example.com",
"plan": "both",
"status": "live",
"testShop": false,
"accessActions": {
"visit": true,
"reset": true,
"safety": true
},
"createdAt": "2026-10-21T15:00:00.000Z",
"siteUrl": "https://ridgeway-denim.example",
"region": {
"country": "CA",
"currency": "CAD",
"warnings": [
"Time zone missing or invalid. Reports may use Eastern time. Confirm the shop’s local time below.",
"Server settings unavailable. Verify currency and time zone before taking orders.",
"No tax rates configured. Review Sales tax with the owner if collection is required.",
"Shipping settings unavailable. Review domestic delivery in Shipping.",
"Stockroom settings unavailable. Verify the ledger currency before reporting."
]
},
"version": null,
"billing": {
"plan": "both",
"status": "active",
"access": "open",
"trialEnd": null,
"trialStart": "2026-12-28T15:00:00.000Z",
"currentPeriodEnd": "2027-01-27T15:00:00.000Z",
"cancelAtPeriodEnd": false,
"endsAt": null,
"hasCard": true,
"appsClosing": null,
"appDrops": [],
"seasonPause": null,
"hasBackupCard": false,
"billsCopied": false,
"billsToBookkeeper": false,
"updatedAt": "2026-12-28T15:00:00.000Z",
"leaving": null,
"troubleSince": null,
"remindedAt": null,
"noBillingEmail": false,
"language": null,
"province": null,
"lastRunningCost": null,
"currency": "CAD",
"amount": 500
},
"emailLanguage": "en",
"timeZone": "America/Toronto",
"sells": {
"answer": "other",
"words": "Something else",
"books": false,
"services": false,
"expected": "5999",
"stripe": null,
"mismatch": false,
"line": "Something else · a new Stripe account is filed as Specialty retail"
},
"emailSample": {
"kind": "trial-ending",
"language": "en",
"subject": "Your Colophon trial ends on December 28, 2026",
"text": "Hello,\n\nYour free trial for Ridgeway Denim ends on December 28, 2026. After that, your card is charged $5.00 a month for the Shop plan, plus what your shop costs to run.\n\nYou can change plan or cancel at any time before then.\n\nManage your plan: https://platform.example/account/billing?shop=ridgeway-denim\n\nSent by Colophon. Reply to this email if you need a hand.\n\nColophon. Contact: support@platform.example."
},
"setup": [
{
"step": 1,
"name": "Reserve the shop id in the registry",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 2,
"name": "Create the Google Cloud project in the shops folder and link billing",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 3,
"name": "Add Firebase to the project",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 4,
"name": "Turn on the services",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 5,
"name": "Create the database and the storage bucket in northamerica-northeast1",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 6,
"name": "Create the web app and write the shop profile",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 7,
"name": "Deploy the security rules and indexes",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 8,
"name": "Write the server details and deploy the server code in northamerica-northeast1",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 9,
"name": "Deploy the pages",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 10,
"name": "Allow the nightly backup and make the first one",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 11,
"name": "Check the shop's stored files are private",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 12,
"name": "Write the starter content and the owner's admin place",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 13,
"name": "Connect the press's payments",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 14,
"name": "Email the owner their sign-in link",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 15,
"name": "Check the shop works and mark it live",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 16,
"name": "Turn on the stockroom link",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 17,
"name": "Cut the idle bill: one scheduled job and a build cleanup rule",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 18,
"name": "Add the shop's spend alert and spend cap",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 19,
"name": "Allow authenticator codes on the shop admin's sign-in",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 20,
"name": "Make the bot check's tokens last longer",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 21,
"name": "Hand over the look and the product file the press chose in setup",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
}
],
"connections": {
"payments": {
"provider": "stripe",
"connected": true,
"payouts": null
},
"domains": null,
"google": null,
"email": null,
"receipts": null,
"bankFeed": null
},
"fee": {
"basisPoints": 0,
"refunded": true,
"next": null,
"defaults": {
"basisPoints": 0,
"refunded": true
}
},
"lastChecks": [],
"health": {
"level": "ok",
"reasons": []
},
"closed": null,
"closing": null,
"google": null,
"history": [],
"delivery": {
"payments": {
"received": 0,
"failed": 0
},
"email": {
"sent": 0,
"bounced": 0,
"complained": 0
}
},
"agreement": {
"current": "2026-12-24.2",
"agreed": true,
"agreedAt": "2026-12-28T15:00:00.000Z",
"earlier": null,
"promised": false,
"needsAgreement": true,
"promise": null,
"entries": [
{
"version": "2026-12-24.2",
"at": "2026-12-28T15:00:00.000Z",
"by": "ridgeway-denim@example.com",
"from": null,
"how": "signup"
}
]
},
"changes": [],
"paymentReviewAvailable": true,
"paymentCheckFailedAt": null,
"paidNoOrder": null,
"bannedScan": null,
"sellerCheck": null
},
"POST /control/shop {\"shopId\":\"small-hours\"}": {
"ok": true,
"shopId": "small-hours",
"pressName": "Small Hours Prints",
"ownerEmail": "small-hours@example.com",
"plan": "both",
"status": "live",
"testShop": false,
"accessActions": {
"visit": true,
"reset": true,
"safety": true
},
"createdAt": "2026-11-14T15:00:00.000Z",
"siteUrl": "https://small-hours.example",
"region": {
"country": "CA",
"currency": "CAD",
"warnings": [
"Time zone missing or invalid. Reports may use Eastern time. Confirm the shop’s local time below.",
"Server settings unavailable. Verify currency and time zone before taking orders.",
"No tax rates configured. Review Sales tax with the owner if collection is required.",
"Shipping settings unavailable. Review domestic delivery in Shipping.",
"Stockroom settings unavailable. Verify the ledger currency before reporting."
]
},
"version": null,
"billing": {
"plan": "both",
"status": "active",
"access": "open",
"trialEnd": null,
"trialStart": "2026-12-28T15:00:00.000Z",
"currentPeriodEnd": "2027-01-27T15:00:00.000Z",
"cancelAtPeriodEnd": false,
"endsAt": null,
"hasCard": true,
"appsClosing": null,
"appDrops": [],
"seasonPause": null,
"hasBackupCard": false,
"billsCopied": false,
"billsToBookkeeper": false,
"updatedAt": "2026-12-28T15:00:00.000Z",
"leaving": null,
"troubleSince": null,
"remindedAt": null,
"noBillingEmail": false,
"language": null,
"province": null,
"lastRunningCost": null,
"currency": "CAD",
"amount": 500
},
"emailLanguage": "en",
"timeZone": "America/Toronto",
"sells": {
"answer": "other",
"words": "Something else",
"books": false,
"services": false,
"expected": "5999",
"stripe": null,
"mismatch": false,
"line": "Something else · a new Stripe account is filed as Specialty retail"
},
"emailSample": {
"kind": "trial-ending",
"language": "en",
"subject": "Your Colophon trial ends on December 28, 2026",
"text": "Hello,\n\nYour free trial for Small Hours Prints ends on December 28, 2026. After that, your card is charged $5.00 a month for the Shop plan, plus what your shop costs to run.\n\nYou can change plan or cancel at any time before then.\n\nManage your plan: https://platform.example/account/billing?shop=small-hours\n\nSent by Colophon. Reply to this email if you need a hand.\n\nColophon. Contact: support@platform.example."
},
"setup": [
{
"step": 1,
"name": "Reserve the shop id in the registry",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 2,
"name": "Create the Google Cloud project in the shops folder and link billing",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 3,
"name": "Add Firebase to the project",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 4,
"name": "Turn on the services",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 5,
"name": "Create the database and the storage bucket in northamerica-northeast1",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 6,
"name": "Create the web app and write the shop profile",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 7,
"name": "Deploy the security rules and indexes",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 8,
"name": "Write the server details and deploy the server code in northamerica-northeast1",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 9,
"name": "Deploy the pages",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 10,
"name": "Allow the nightly backup and make the first one",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 11,
"name": "Check the shop's stored files are private",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 12,
"name": "Write the starter content and the owner's admin place",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 13,
"name": "Connect the press's payments",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 14,
"name": "Email the owner their sign-in link",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 15,
"name": "Check the shop works and mark it live",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 16,
"name": "Turn on the stockroom link",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 17,
"name": "Cut the idle bill: one scheduled job and a build cleanup rule",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 18,
"name": "Add the shop's spend alert and spend cap",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 19,
"name": "Allow authenticator codes on the shop admin's sign-in",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 20,
"name": "Make the bot check's tokens last longer",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
},
{
"step": 21,
"name": "Hand over the look and the product file the press chose in setup",
"ok": true,
"at": "2026-12-28T15:00:00.000Z",
"error": null
}
],
"connections": {
"payments": {
"provider": "stripe",
"connected": true,
"payouts": null
},
"domains": null,
"google": null,
"email": null,
"receipts": null,
"bankFeed": null
},
"fee": {
"basisPoints": 0,
"refunded": true,
"next": null,
"defaults": {
"basisPoints": 0,
"refunded": true
}
},
"lastChecks": [],
"health": {
"level": "ok",
"reasons": []
},
"closed": null,
"closing": null,
"google": null,
"history": [],
"delivery": {
"payments": {
"received": 0,
"failed": 0
},
"email": {
"sent": 0,
"bounced": 0,
"complained": 0
}
},
"agreement": {
"current": "2026-12-24.2",
"agreed": true,
"agreedAt": "2026-12-28T15:00:00.000Z",
"earlier": null,
"promised": false,
"needsAgreement": true,
"promise": null,
"entries": [
{
"version": "2026-12-24.2",
"at": "2026-12-28T15:00:00.000Z",
"by": "small-hours@example.com",
"from": null,
"how": "signup"
}
]
},
"changes": [],
"paymentReviewAvailable": true,
"paymentCheckFailedAt": null,
"paidNoOrder": null,
"bannedScan": null,
"sellerCheck": null
},
"POST /control/shop {\"shopId\":\"test-goods\"}": {
"ok": true,
"shopId": "test-goods",
"pressName": "Test Goods",
"ownerEmail": "admin@example.com",
"plan": "both",
"status": "live",
"testShop": true,
"accessActions": {
"visit": true,
"reset": true,
"safety": true
},
"createdAt": "2026-12-28T15:00:00.000Z",
"siteUrl": "https://lmb-test-goods.example",
"region": {
"country": "CA",
"currency": "CAD",
"warnings": [
"Time zone missing or invalid. Reports may use Eastern time. Confirm the shop’s local time below.",
"Server settings unavailable. Verify currency and time zone before taking orders.",
"No tax rates configured. Review Sales tax with the owner if collection is required.",
"Shipping settings unavailable. Review domestic delivery in Shipping."
]
},
"version": "1.2.146-g9ad3f1c02b67",
"billing": null,
"emailLanguage": "en",
"timeZone": "America/Toronto",
"sells": {
"answer": "other",
"words": "Something else",
"books": false,
"services": false,
"expected": "5999",
"stripe": null,
"mismatch": false,
"line": "Something else · a new Stripe account is filed as Specialty retail"
},
"emailSample": {
"kind": "trial-ending",
"language": "en",
"subject": "Add a card to keep Test Goods open after December 28, 2026",
"text": "Hello,\n\nYour free trial for Test Goods ends on December 28, 2026.\n\nTo keep it open, add a card. The Shop plan is $5.00 a month plus what your shop costs to run, and you can cancel at any time.\n\nIf there is no card by then, your shop pauses. Everything is kept for 60 days, and adding a card opens it again.\n\nAdd a card: https://platform.example/account/billing?shop=test-goods\n\nSent by Colophon. Reply to this email if you need a hand.\n\nColophon. Contact: support@platform.example."
},
"setup": [],
"connections": {
"payments": null,
"domains": null,
"google": null,
"email": null,
"receipts": null,
"bankFeed": null
},
"fee": {
"basisPoints": 0,
"refunded": true,
"next": null,
"defaults": {
"basisPoints": 0,
"refunded": true
}
},
"lastChecks": [
{
"ok": true,
"finishedAt": "2026-12-28T15:00:00.000Z",
"version": "demo"
}
],
"health": {
"level": "ok",
"reasons": []
},
"closed": null,
"closing": null,
"google": null,
"history": [],
"delivery": {
"payments": {
"received": 0,
"failed": 0
},
"email": {
"sent": 0,
"bounced": 0,
"complained": 0
}
},
"agreement": {
"current": "2026-12-24.2",
"agreed": false,
"agreedAt": null,
"earlier": null,
"promised": false,
"needsAgreement": true,
"promise": null,
"entries": []
},
"changes": [],
"paymentReviewAvailable": false,
"paymentCheckFailedAt": null,
"paidNoOrder": null,
"bannedScan": null,
"sellerCheck": null
},
"POST /control/shop-apps {\"shopId\":\"alder-hair\"}": {
"ok": true,
"shopId": "alder-hair",
"apps": [],
"removed": 0,
"changes": [],
"changeCount": 0,
"refused": 0
},
"POST /control/shop-apps {\"shopId\":\"driftwood\"}": {
"ok": true,
"shopId": "driftwood",
"apps": [
{
"appId": "app_5a4bf71437ef6a0b",
"name": "Stock Counter",
"permissions": [
{
"scope": "write_inventory",
"words": "Change how many of each product you have",
"personal": false
}
],
"installedAt": "2026-12-28T15:00:00.000Z",
"installedBy": null,
"testing": false,
"failedAlerts": 1,
"lastError": "answered 502"
}
],
"removed": 0,
"changes": [],
"changeCount": 0,
"refused": 0
},
"POST /control/shop-apps {\"shopId\":\"fieldnote\"}": {
"ok": true,
"shopId": "fieldnote",
"apps": [],
"removed": 0,
"changes": [],
"changeCount": 0,
"refused": 0
},
"POST /control/shop-apps {\"shopId\":\"goldhawk\"}": {
"ok": true,
"shopId": "goldhawk",
"apps": [],
"removed": 0,
"changes": [],
"changeCount": 0,
"refused": 0
},
"POST /control/shop-apps {\"shopId\":\"marchmount\"}": {
"ok": true,
"shopId": "marchmount",
"apps": [
{
"appId": "app_5a4bf71437ef6a0b",
"name": "Stock Counter",
"permissions": [
{
"scope": "write_inventory",
"words": "Change how many of each product you have",
"personal": false
}
],
"installedAt": "2026-12-28T15:00:00.000Z",
"installedBy": null,
"testing": false,
"failedAlerts": 2,
"lastError": "answered 502"
}
],
"removed": 0,
"changes": [
{
"id": "walk-req-3",
"app": "Stock Counter",
"what": "Took away 2 of salt-and-ink",
"at": "2026-12-28T14:30:00.000Z",
"state": "refused",
"reason": "The stock is now 3, not 4: someone sold one in the meantime."
},
{
"id": "walk-req-2",
"app": "Stock Counter",
"what": "Took away 1 of salt-and-ink",
"at": "2026-12-28T13:00:00.000Z",
"state": "done",
"reason": null
},
{
"id": "walk-req-1",
"app": "Stock Counter",
"what": "Added 3 of the-moth-book",
"at": "2026-12-28T10:00:00.000Z",
"state": "done",
"reason": null
}
],
"changeCount": 3,
"refused": 1
},
"POST /control/shop-apps {\"shopId\":\"carlaw\"}": {
"ok": true,
"shopId": "carlaw",
"apps": [],
"removed": 0,
"changes": [],
"changeCount": 0,
"refused": 0
},
"POST /control/shop-apps {\"shopId\":\"lmb-test-shop\"}": {
"ok": true,
"shopId": "lmb-test-shop",
"apps": [],
"removed": 0,
"changes": [],
"changeCount": 0,
"refused": 0
},
"POST /control/shop-apps {\"shopId\":\"lisgar\"}": {
"ok": true,
"shopId": "lisgar",
"apps": [],
"removed": 0,
"changes": [],
"changeCount": 0,
"refused": 0
},
"POST /control/shop-apps {\"shopId\":\"northline\"}": {
"ok": true,
"shopId": "northline",
"apps": [],
"removed": 0,
"changes": [],
"changeCount": 0,
"refused": 0
},
"POST /control/shop-apps {\"shopId\":\"paper-lantern\"}": {
"ok": true,
"shopId": "paper-lantern",
"apps": [],
"removed": 0,
"changes": [],
"changeCount": 0,
"refused": 0
},
"POST /control/shop-apps {\"shopId\":\"paper-wasp\"}": {
"ok": true,
"shopId": "paper-wasp",
"apps": [],
"removed": 0,
"changes": [],
"changeCount": 0,
"refused": 0
},
"POST /control/shop-apps {\"shopId\":\"ridgeway-denim\"}": {
"ok": true,
"shopId": "ridgeway-denim",
"apps": [],
"removed": 0,
"changes": [],
"changeCount": 0,
"refused": 0
},
"POST /control/shop-apps {\"shopId\":\"small-hours\"}": {
"ok": true,
"shopId": "small-hours",
"apps": [],
"removed": 0,
"changes": [],
"changeCount": 0,
"refused": 0
},
"POST /control/shop-apps {\"shopId\":\"test-goods\"}": {
"ok": true,
"shopId": "test-goods",
"apps": [],
"removed": 0,
"changes": [],
"changeCount": 0,
"refused": 0
},
"POST /control/shop-bills {\"shopId\":\"alder-hair\"}": {
"ok": true,
"invoices": [],
"more": false,
"after": null
},
"POST /control/shop-bills {\"shopId\":\"driftwood\"}": {
"ok": true,
"invoices": [],
"more": false,
"after": null
},
"POST /control/shop-bills {\"shopId\":\"fieldnote\"}": {
"ok": true,
"invoices": [
{
"paper": null,
"id": "in_10",
"number": "COL-0012",
"date": "2026-12-28T15:00:00.000Z",
"covers": null,
"currency": "CAD",
"totalCents": 1120,
"taxCents": 0,
"paidCents": null,
"remainingCents": null,
"backCents": 0,
"canGoBackCents": 0,
"owedCents": 0,
"card": true,
"backup": false,
"back": "",
"amount": "$11.20",
"tax": "",
"status": "paid",
"pdfUrl": "https://pay.stripe.example/invoice/in_10/pdf",
"pageUrl": "https://invoice.stripe.example/in_10"
},
{
"paper": null,
"id": "in_32",
"number": "COL-0033",
"date": "2026-11-27T15:00:00.000Z",
"covers": null,
"currency": "CAD",
"totalCents": 1120,
"taxCents": 0,
"paidCents": 1120,
"remainingCents": null,
"backCents": 0,
"canGoBackCents": 1120,
"owedCents": 0,
"card": true,
"backup": false,
"back": "",
"amount": "$11.20",
"tax": "",
"status": "paid",
"pdfUrl": "https://pay.stripe.example/invoice/in_32/pdf",
"pageUrl": "https://invoice.stripe.example/in_32"
},
{
"paper": null,
"id": "in_31",
"number": "COL-0032",
"date": "2026-10-28T15:00:00.000Z",
"covers": null,
"currency": "CAD",
"totalCents": 1040,
"taxCents": 0,
"paidCents": 1040,
"remainingCents": null,
"backCents": 0,
"canGoBackCents": 1040,
"owedCents": 0,
"card": true,
"backup": false,
"back": "",
"amount": "$10.40",
"tax": "",
"status": "paid",
"pdfUrl": "https://pay.stripe.example/invoice/in_31/pdf",
"pageUrl": "https://invoice.stripe.example/in_31"
}
],
"more": false,
"after": null
},
"POST /control/shop-bills {\"shopId\":\"goldhawk\"}": {
"ok": true,
"invoices": [],
"more": false,
"after": null
},
"POST /control/shop-bills {\"shopId\":\"marchmount\"}": {
"ok": true,
"invoices": [
{
"paper": null,
"id": "in_34",
"number": "COL-0035",
"date": "2026-12-24T15:00:00.000Z",
"covers": null,
"currency": "CAD",
"totalCents": 912,
"taxCents": 0,
"paidCents": 912,
"remainingCents": null,
"backCents": 0,
"canGoBackCents": 912,
"owedCents": 0,
"card": true,
"backup": false,
"back": "",
"amount": "$9.12",
"tax": "",
"status": "paid",
"pdfUrl": "https://pay.stripe.example/invoice/in_34/pdf",
"pageUrl": "https://invoice.stripe.example/in_34"
},
{
"paper": null,
"id": "in_35",
"number": "COL-0036",
"date": "2026-11-24T15:00:00.000Z",
"covers": null,
"currency": "CAD",
"totalCents": 872,
"taxCents": 0,
"paidCents": 872,
"remainingCents": null,
"backCents": 0,
"canGoBackCents": 872,
"owedCents": 0,
"card": true,
"backup": false,
"back": "",
"amount": "$8.72",
"tax": "",
"status": "paid",
"pdfUrl": "https://pay.stripe.example/invoice/in_35/pdf",
"pageUrl": "https://invoice.stripe.example/in_35"
},
{
"paper": null,
"id": "in_36",
"number": "COL-0037",
"date": "2026-10-25T15:00:00.000Z",
"covers": null,
"currency": "CAD",
"totalCents": 832,
"taxCents": 0,
"paidCents": 832,
"remainingCents": null,
"backCents": 0,
"canGoBackCents": 832,
"owedCents": 0,
"card": true,
"backup": false,
"back": "",
"amount": "$8.32",
"tax": "",
"status": "paid",
"pdfUrl": "https://pay.stripe.example/invoice/in_36/pdf",
"pageUrl": "https://invoice.stripe.example/in_36"
}
],
"more": false,
"after": null
},
"POST /control/shop-bills {\"shopId\":\"carlaw\"}": {
"ok": true,
"invoices": [
{
"paper": null,
"id": "in_33",
"number": "COL-0034",
"date": "2026-12-28T15:00:00.000Z",
"covers": null,
"currency": "CAD",
"totalCents": 808,
"taxCents": 0,
"paidCents": null,
"remainingCents": null,
"backCents": 0,
"canGoBackCents": 0,
"owedCents": 808,
"card": true,
"backup": false,
"back": "",
"amount": "$8.08",
"tax": "",
"status": "open",
"pdfUrl": "https://pay.stripe.example/invoice/in_33/pdf",
"pageUrl": "https://invoice.stripe.example/in_33"
},
{
"paper": null,
"id": "in_37",
"number": "COL-0038",
"date": "2026-11-24T15:00:00.000Z",
"covers": null,
"currency": "CAD",
"totalCents": 768,
"taxCents": 0,
"paidCents": 768,
"remainingCents": null,
"backCents": 0,
"canGoBackCents": 768,
"owedCents": 0,
"card": true,
"backup": false,
"back": "",
"amount": "$7.68",
"tax": "",
"status": "paid",
"pdfUrl": "https://pay.stripe.example/invoice/in_37/pdf",
"pageUrl": "https://invoice.stripe.example/in_37"
},
{
"paper": null,
"id": "in_38",
"number": "COL-0039",
"date": "2026-10-25T15:00:00.000Z",
"covers": null,
"currency": "CAD",
"totalCents": 728,
"taxCents": 0,
"paidCents": 728,
"remainingCents": null,
"backCents": 0,
"canGoBackCents": 728,
"owedCents": 0,
"card": true,
"backup": false,
"back": "",
"amount": "$7.28",
"tax": "",
"status": "paid",
"pdfUrl": "https://pay.stripe.example/invoice/in_38/pdf",
"pageUrl": "https://invoice.stripe.example/in_38"
}
],
"more": false,
"after": null
},
"POST /control/shop-bills {\"shopId\":\"lisgar\"}": {
"ok": true,
"invoices": [],
"more": false,
"after": null
},
"POST /control/shop-bills {\"shopId\":\"northline\"}": {
"ok": true,
"invoices": [],
"more": false,
"after": null
},
"POST /control/shop-bills {\"shopId\":\"paper-lantern\"}": {
"ok": true,
"invoices": [],
"more": false,
"after": null
},
"POST /control/shop-bills {\"shopId\":\"paper-wasp\"}": {
"ok": true,
"invoices": [
{
"paper": null,
"id": "in_7",
"number": "COL-0011",
"date": "2026-11-18T15:00:00.000Z",
"covers": null,
"currency": "CAD",
"totalCents": 500,
"taxCents": 0,
"paidCents": null,
"remainingCents": null,
"backCents": 0,
"canGoBackCents": 0,
"owedCents": 500,
"card": false,
"backup": false,
"back": "",
"amount": "$5.00",
"tax": "",
"status": "open",
"pdfUrl": "https://pay.stripe.example/invoice/in_7/pdf",
"pageUrl": "https://invoice.stripe.example/in_7"
}
],
"more": false,
"after": null
},
"POST /control/shop-bills {\"shopId\":\"ridgeway-denim\"}": {
"ok": true,
"invoices": [],
"more": false,
"after": null
},
"POST /control/shop-bills {\"shopId\":\"small-hours\"}": {
"ok": true,
"invoices": [],
"more": false,
"after": null
},
"POST /control/shop-chitchats {\"shopId\":\"alder-hair\"}": {
"ok": true,
"connected": false
},
"POST /control/shop-chitchats {\"shopId\":\"driftwood\"}": {
"ok": true,
"connected": false
},
"POST /control/shop-chitchats {\"shopId\":\"fieldnote\"}": {
"ok": true,
"connected": false
},
"POST /control/shop-chitchats {\"shopId\":\"goldhawk\"}": {
"ok": true,
"connected": false
},
"POST /control/shop-chitchats {\"shopId\":\"marchmount\"}": {
"ok": true,
"connected": true,
"connectedAt": "2026-12-08T15:00:00.000Z",
"waitingDays": 3,
"lastProblem": null,
"waiting": [
{
"order": "1041",
"since": "2026-12-24T15:00:00.000Z",
"late": true
},
{
"order": "1043",
"since": "2026-12-27T15:00:00.000Z",
"late": false
}
],
"waitingCount": 2,
"problems": [
{
"order": "1044",
"words": "The order has no full shipping address.",
"at": "2026-12-26T15:00:00.000Z"
}
],
"problemCount": 1
},
"POST /control/shop-chitchats {\"shopId\":\"carlaw\"}": {
"ok": true,
"connected": false
},
"POST /control/shop-chitchats {\"shopId\":\"lmb-test-shop\"}": {
"ok": true,
"connected": false
},
"POST /control/shop-chitchats {\"shopId\":\"lisgar\"}": {
"ok": true,
"connected": false
},
"POST /control/shop-chitchats {\"shopId\":\"northline\"}": {
"ok": true,
"connected": false
},
"POST /control/shop-chitchats {\"shopId\":\"paper-lantern\"}": {
"ok": true,
"connected": false
},
"POST /control/shop-chitchats {\"shopId\":\"paper-wasp\"}": {
"ok": true,
"connected": false
},
"POST /control/shop-chitchats {\"shopId\":\"ridgeway-denim\"}": {
"ok": true,
"connected": false
},
"POST /control/shop-chitchats {\"shopId\":\"small-hours\"}": {
"ok": true,
"connected": false
},
"POST /control/shop-chitchats {\"shopId\":\"test-goods\"}": {
"ok": true,
"connected": false
},
"POST /control/shop-emails {\"shopId\":\"alder-hair\"}": {
"ok": true,
"shopId": "alder-hair",
"since": "2026-12-01T00:00:00.000Z",
"receiptsThisMonth": 0,
"failedThisMonth": 0,
"sentThisMonth": 1,
"lastReceiptAt": null,
"emails": [
{
"kind": "card-changed",
"words": "Card changed",
"at": "2026-12-28T15:00:00.000Z",
"sent": true,
"subject": "The card that pays for Alder Hair Room changed",
"text": "Hello,\n\nVisa ending 4242 now pays for Alder Hair Room's Colophon plan.\n\nIf you made this change, there's nothing to do.\n\nIf you didn't, sign in and check your billing page now, then reply to this email so we can help straight away.\n\nSee your billing: https://platform.example/account/billing?shop=alder-hair\n\nSent by Colophon.\n\nColophon, 1 Practice Street, Practiceville (practice only, not a real address). Contact: support@platform.example."
}
],
"more": 0
},
"POST /control/shop-emails {\"shopId\":\"driftwood\"}": {
"ok": true,
"shopId": "driftwood",
"since": "2026-12-01T00:00:00.000Z",
"receiptsThisMonth": 0,
"failedThisMonth": 0,
"sentThisMonth": 3,
"lastReceiptAt": null,
"emails": [
{
"kind": "card-changed",
"words": "Card changed",
"at": "2026-12-28T15:00:00.000Z",
"sent": true,
"subject": "The card that pays for Driftwood Prints changed",
"text": "Hello,\n\nVisa ending 4242 now pays for Driftwood Prints's Colophon plan.\n\nIf you made this change, there's nothing to do.\n\nIf you didn't, sign in and check your billing page now, then reply to this email so we can help straight away.\n\nSee your billing: https://platform.example/account/billing?shop=driftwood\n\nSent by Colophon.\n\nColophon, 1 Practice Street, Practiceville (practice only, not a real address). Contact: support@platform.example."
},
{
"kind": "support-received",
"words": "Help request received",
"at": "2026-12-28T15:00:00.000Z",
"sent": true,
"subject": "We have your request: Can I sell prints in two sizes?",
"text": "Hello,\n\nThanks for writing to Colophon support. A person reads every request, and you'll get the answer by email.\n\nYour request (number e31ae8f62b6f):\n\nMost of my prints come in A4 and A3. Can one print have both sizes with their own stock?\n\nSent by Colophon. Reply to this email if you need a hand.\n\nColophon, 1 Practice Street, Practiceville (practice only, not a real address). Contact: support@platform.example."
},
{
"kind": "support-new",
"words": "Help request (to the platform team)",
"at": "2026-12-28T15:00:00.000Z",
"sent": true,
"subject": "New request e31ae8f62b6f: Can I sell prints in two sizes?",
"text": "From dee@example.com (Driftwood Prints):\n\nMost of my prints come in A4 and A3. Can one print have both sizes with their own stock?\n\nAnswer it in the control room, under Support, so the shop gets it by email.\n\nColophon support inbox\n\nColophon, 1 Practice Street, Practiceville (practice only, not a real address). Contact: support@platform.example."
}
],
"more": 0
},
"POST /control/shop-emails {\"shopId\":\"fieldnote\"}": {
"ok": true,
"shopId": "fieldnote",
"since": "2026-12-01T00:00:00.000Z",
"receiptsThisMonth": 0,
"failedThisMonth": 0,
"sentThisMonth": 1,
"lastReceiptAt": null,
"emails": [
{
"kind": "card-changed",
"words": "Card changed",
"at": "2026-12-28T15:00:00.000Z",
"sent": true,
"subject": "The card that pays for Fieldnote Goods changed",
"text": "Hello,\n\nVisa ending 4242 now pays for Fieldnote Goods's Colophon plan.\n\nIf you made this change, there's nothing to do.\n\nIf you didn't, sign in and check your billing page now, then reply to this email so we can help straight away.\n\nSee your billing: https://platform.example/account/billing?shop=fieldnote\n\nSent by Colophon.\n\nColophon, 1 Practice Street, Practiceville (practice only, not a real address). Contact: support@platform.example."
}
],
"more": 0
},
"POST /control/shop-emails {\"shopId\":\"goldhawk\"}": {
"ok": true,
"shopId": "goldhawk",
"since": "2026-12-01T00:00:00.000Z",
"receiptsThisMonth": 0,
"failedThisMonth": 0,
"sentThisMonth": 1,
"lastReceiptAt": null,
"emails": [
{
"kind": "card-changed",
"words": "Card changed",
"at": "2026-12-28T15:00:00.000Z",
"sent": true,
"subject": "The card that pays for Goldhawk Upholstery changed",
"text": "Hello,\n\nVisa ending 4242 now pays for Goldhawk Upholstery's Colophon plan.\n\nIf you made this change, there's nothing to do.\n\nIf you didn't, sign in and check your billing page now, then reply to this email so we can help straight away.\n\nSee your billing: https://platform.example/account/billing?shop=goldhawk\n\nSent by Colophon.\n\nColophon, 1 Practice Street, Practiceville (practice only, not a real address). Contact: support@platform.example."
}
],
"more": 0
},
"POST /control/shop-emails {\"shopId\":\"marchmount\"}": {
"ok": true,
"shopId": "marchmount",
"since": "2026-12-01T00:00:00.000Z",
"receiptsThisMonth": 0,
"failedThisMonth": 0,
"sentThisMonth": 4,
"lastReceiptAt": null,
"emails": [
{
"kind": "card-changed",
"words": "Card changed",
"at": "2026-12-28T15:00:00.000Z",
"sent": true,
"subject": "The card that pays for Marchmount Bread changed",
"text": "Hello,\n\nVisa ending 4242 now pays for Marchmount Bread's Colophon plan.\n\nIf you made this change, there's nothing to do.\n\nIf you didn't, sign in and check your billing page now, then reply to this email so we can help straight away.\n\nSee your billing: https://platform.example/account/billing?shop=marchmount\n\nSent by Colophon.\n\nColophon, 1 Practice Street, Practiceville (practice only, not a real address). Contact: support@platform.example."
},
{
"kind": "support-received",
"words": "Help request received",
"at": "2026-12-28T15:00:00.000Z",
"sent": true,
"subject": "We have your request: Changing the receipt wording",
"text": "Hello,\n\nThanks for writing to Colophon support. A person reads every request, and you'll get the answer by email.\n\nYour request (number 9ff9f26b7180):\n\nWhere do I change the thank-you line on the order email?\n\nSent by Colophon. Reply to this email if you need a hand.\n\nColophon, 1 Practice Street, Practiceville (practice only, not a real address). Contact: support@platform.example."
},
{
"kind": "support-new",
"words": "Help request (to the platform team)",
"at": "2026-12-28T15:00:00.000Z",
"sent": true,
"subject": "New request 9ff9f26b7180: Changing the receipt wording",
"text": "From kit@example.com (Marchmount Bread):\n\nWhere do I change the thank-you line on the order email?\n\nAnswer it in the control room, under Support, so the shop gets it by email.\n\nColophon support inbox\n\nColophon, 1 Practice Street, Practiceville (practice only, not a real address). Contact: support@platform.example."
},
{
"kind": "support-reply",
"words": "Help request answered",
"at": "2026-12-28T15:00:00.000Z",
"sent": true,
"subject": "Re: Changing the receipt wording",
"text": "Hello,\n\nIn your admin: Settings › Email sender › Words. The preview on the right shows the change before you save.\n\nThis answers your request number 9ff9f26b7180. Add to it from your account page if you need more help.\n\nSent by Colophon. Reply to this email if you need a hand.\n\nColophon, 1 Practice Street, Practiceville (practice only, not a real address). Contact: support@platform.example."
}
],
"more": 0
},
"POST /control/shop-emails {\"shopId\":\"carlaw\"}": {
"ok": true,
"shopId": "carlaw",
"since": "2026-12-01T00:00:00.000Z",
"receiptsThisMonth": 1,
"failedThisMonth": 0,
"sentThisMonth": 6,
"lastReceiptAt": "2026-12-28T15:00:00.000Z",
"emails": [
{
"kind": "card-changed",
"words": "Card changed",
"at": "2026-12-28T15:00:00.000Z",
"sent": true,
"subject": "The card that pays for Carlaw Ceramics changed",
"text": "Hello,\n\nVisa ending 4242 now pays for Carlaw Ceramics's Colophon plan.\n\nIf you made this change, there's nothing to do.\n\nIf you didn't, sign in and check your billing page now, then reply to this email so we can help straight away.\n\nSee your billing: https://platform.example/account/billing?shop=carlaw\n\nSent by Colophon.\n\nColophon, 1 Practice Street, Practiceville (practice only, not a real address). Contact: support@platform.example."
},
{
"kind": "bill-paid",
"words": "Bill paid (receipt)",
"at": "2026-12-28T15:00:00.000Z",
"sent": true,
"subject": "Your Colophon receipt for Carlaw Ceramics",
"text": "Hello,\n\nThanks: we received your $2.14 payment for Carlaw Ceramics, Shop plan, on December 28, 2026.\n\nThis bill is kept on your billing page, with all your earlier ones, whenever you need them for your books.\n\nSee your bills: https://platform.example/account/billing?shop=carlaw\n\nSent by Colophon. Reply to this email if you need a hand.\n\nColophon, 1 Practice Street, Practiceville (practice only, not a real address). Contact: support@platform.example."
},
{
"kind": "support-received",
"words": "Help request received",
"at": "2026-12-28T15:00:00.000Z",
"sent": true,
"subject": "We have your request: My web address stopped working",
"text": "Hello,\n\nThanks for writing to Colophon support. A person reads every request, and you'll get the answer by email.\n\nYour request (number 7d8fbdcbf23c):\n\nSince Monday carlawceramics.example shows an error page. The shop's other address still works. Did I break something?\n\nSent by Colophon. Reply to this email if you need a hand.\n\nColophon, 1 Practice Street, Practiceville (practice only, not a real address). Contact: support@platform.example."
},
{
"kind": "support-new",
"words": "Help request (to the platform team)",
"at": "2026-12-28T15:00:00.000Z",
"sent": true,
"subject": "New request 7d8fbdcbf23c: My web address stopped working",
"text": "From lou@example.com (Carlaw Ceramics):\n\nSince Monday carlawceramics.example shows an error page. The shop's other address still works. Did I break something?\n\nAnswer it in the control room, under Support, so the shop gets it by email.\n\nColophon support inbox\n\nColophon, 1 Practice Street, Practiceville (practice only, not a real address). Contact: support@platform.example."
},
{
"kind": "platform-fee-changing",
"words": "Order fee changing",
"at": "2026-12-28T15:00:00.000Z",
"sent": true,
"subject": "A change to Carlaw Ceramics's fee on each order",
"text": "Hello,\n\nFrom January 27, 2027, Colophon's fee on each order Carlaw Ceramics takes will be 0.5% (it is 0% now).\n\nWhen you refund an order, the fee is refunded with it.\n\nNothing changes before that date. Reply to this email if you have a question.\n\nSee your plan: https://platform.example/account/billing?shop=carlaw\n\nSent by Colophon.\n\nColophon, 1 Practice Street, Practiceville (practice only, not a real address). Contact: support@platform.example."
},
{
"kind": "quiet-shop",
"words": "Quiet shop nudge",
"at": "2026-12-28T15:00:00.000Z",
"sent": true,
"subject": "How is Carlaw Ceramics getting on?",
"text": "Hello,\n\nThings have been quiet at Carlaw Ceramics lately, so we wanted to check in. Shops often slow down between seasons, and that's fine.\n\nA few things that tend to bring shoppers back: add a new title or a fresh photo, send your newsletter about it, or put a small discount code on your home page for a week.\n\nIf something in Colophon is getting in your way, reply to this email and tell us what it is. The help pages are always there too: https://platform.example/help/\n\nOpen your shop admin: https://carlaw.example/admin#overview\n\nSent by Colophon.\n\nColophon, 1 Practice Street, Practiceville (practice only, not a real address). Contact: support@platform.example."
}
],
"more": 0
},
"POST /control/shop-emails {\"shopId\":\"lmb-test-shop\"}": {
"ok": true,
"shopId": "lmb-test-shop",
"since": "2026-12-01T00:00:00.000Z",
"receiptsThisMonth": 0,
"failedThisMonth": 0,
"sentThisMonth": 0,
"lastReceiptAt": null,
"emails": [],
"more": 0
},
"POST /control/shop-emails {\"shopId\":\"lisgar\"}": {
"ok": true,
"shopId": "lisgar",
"since": "2026-12-01T00:00:00.000Z",
"receiptsThisMonth": 0,
"failedThisMonth": 0,
"sentThisMonth": 3,
"lastReceiptAt": null,
"emails": [
{
"kind": "invite",
"words": "Team invitation",
"at": "2026-12-28T15:00:00.000Z",
"sent": true,
"subject": "You're invited to join Lisgar Beauty on Colophon",
"withheld": true
},
{
"kind": "support-received",
"words": "Help request received",
"at": "2026-12-28T15:00:00.000Z",
"sent": true,
"subject": "We have your request: Can I sell one hand cream in two sizes?",
"text": "Hello,\n\nThanks for writing to Colophon support. A person reads every request, and you'll get the answer by email.\n\nYour request (number 1fdfc99aa263):\n\nWe make the same cream in a tin and a tall jar. Can they share one page?\n\nSent by Colophon. Reply to this email if you need a hand.\n\nColophon, 1 Practice Street, Practiceville (practice only, not a real address). Contact: support@platform.example."
},
{
"kind": "support-new",
"words": "Help request (to the platform team)",
"at": "2026-12-28T15:00:00.000Z",
"sent": true,
"subject": "New request 1fdfc99aa263: Can I sell one hand cream in two sizes?",
"text": "From owner@example.com (Lisgar Beauty):\n\nWe make the same cream in a tin and a tall jar. Can they share one page?\n\nAnswer it in the control room, under Support, so the shop gets it by email.\n\nColophon support inbox\n\nColophon, 1 Practice Street, Practiceville (practice only, not a real address). Contact: support@platform.example."
}
],
"more": 0
},
"POST /control/shop-emails {\"shopId\":\"northline\"}": {
"ok": true,
"shopId": "northline",
"since": "2026-12-01T00:00:00.000Z",
"receiptsThisMonth": 0,
"failedThisMonth": 0,
"sentThisMonth": 1,
"lastReceiptAt": null,
"emails": [
{
"kind": "card-changed",
"words": "Card changed",
"at": "2026-12-28T15:00:00.000Z",
"sent": true,
"subject": "The card that pays for Northline Outfitters changed",
"text": "Hello,\n\nVisa ending 4242 now pays for Northline Outfitters's Colophon plan.\n\nIf you made this change, there's nothing to do.\n\nIf you didn't, sign in and check your billing page now, then reply to this email so we can help straight away.\n\nSee your billing: https://platform.example/account/billing?shop=northline\n\nSent by Colophon.\n\nColophon, 1 Practice Street, Practiceville (practice only, not a real address). Contact: support@platform.example."
}
],
"more": 0
},
"POST /control/shop-emails {\"shopId\":\"paper-lantern\"}": {
"ok": true,
"shopId": "paper-lantern",
"since": "2026-12-01T00:00:00.000Z",
"receiptsThisMonth": 0,
"failedThisMonth": 0,
"sentThisMonth": 0,
"lastReceiptAt": null,
"emails": [],
"more": 0
},
"POST /control/shop-emails {\"shopId\":\"paper-wasp\"}": {
"ok": true,
"shopId": "paper-wasp",
"since": "2026-12-01T00:00:00.000Z",
"receiptsThisMonth": 0,
"failedThisMonth": 0,
"sentThisMonth": 0,
"lastReceiptAt": null,
"emails": [],
"more": 0
},
"POST /control/shop-emails {\"shopId\":\"ridgeway-denim\"}": {
"ok": true,
"shopId": "ridgeway-denim",
"since": "2026-12-01T00:00:00.000Z",
"receiptsThisMonth": 0,
"failedThisMonth": 0,
"sentThisMonth": 1,
"lastReceiptAt": null,
"emails": [
{
"kind": "card-changed",
"words": "Card changed",
"at": "2026-12-28T15:00:00.000Z",
"sent": true,
"subject": "The card that pays for Ridgeway Denim changed",
"text": "Hello,\n\nVisa ending 4242 now pays for Ridgeway Denim's Colophon plan.\n\nIf you made this change, there's nothing to do.\n\nIf you didn't, sign in and check your billing page now, then reply to this email so we can help straight away.\n\nSee your billing: https://platform.example/account/billing?shop=ridgeway-denim\n\nSent by Colophon.\n\nColophon, 1 Practice Street, Practiceville (practice only, not a real address). Contact: support@platform.example."
}
],
"more": 0
},
"POST /control/shop-emails {\"shopId\":\"small-hours\"}": {
"ok": true,
"shopId": "small-hours",
"since": "2026-12-01T00:00:00.000Z",
"receiptsThisMonth": 0,
"failedThisMonth": 0,
"sentThisMonth": 1,
"lastReceiptAt": null,
"emails": [
{
"kind": "card-changed",
"words": "Card changed",
"at": "2026-12-28T15:00:00.000Z",
"sent": true,
"subject": "The card that pays for Small Hours Prints changed",
"text": "Hello,\n\nVisa ending 4242 now pays for Small Hours Prints's Colophon plan.\n\nIf you made this change, there's nothing to do.\n\nIf you didn't, sign in and check your billing page now, then reply to this email so we can help straight away.\n\nSee your billing: https://platform.example/account/billing?shop=small-hours\n\nSent by Colophon.\n\nColophon, 1 Practice Street, Practiceville (practice only, not a real address). Contact: support@platform.example."
}
],
"more": 0
},
"POST /control/shop-emails {\"shopId\":\"test-goods\"}": {
"ok": true,
"shopId": "test-goods",
"since": "2026-12-01T00:00:00.000Z",
"receiptsThisMonth": 0,
"failedThisMonth": 0,
"sentThisMonth": 0,
"lastReceiptAt": null,
"emails": [],
"more": 0
},
"POST /control/shop-features {\"shopId\":\"alder-hair\"}": {
"ok": true,
"shopId": "alder-hair",
"features": {
"newsletters": null,
"alerts": {
"ordersDigest": true,
"lowStock": true,
"low": 0,
"out": 0
},
"orders": {
"partShipped": 0,
"parts": 0,
"partRefunded": 0,
"itemsAdded": 0,
"paidAdded": 0,
"byCustomer": 0,
"byCustomerPaid": 0
},
"blog": null,
"productFields": null,
"choices": null,
"google": null,
"aiCrawlers": true,
"aiVisits": 0,
"indexNowAt": null,
"filters": {
"on": false,
"changed": false,
"off": 0,
"renamed": 0,
"colours": 0
},
"appBlocks": [],
"forms": {
"forms": [],
"elsewhere": 0
},
"passwordPages": 0,
"comingSoon": {
"on": true,
"look": "poster",
"date": "",
"signup": false
},
"productsRound2": null,
"channels": {
"added": [],
"ads": []
},
"accounts": {
"open": true,
"people": 0,
"off": [],
"codesSent": 0,
"codesFailed": 0
}
}
},
"POST /control/shop-features {\"shopId\":\"driftwood\"}": {
"ok": true,
"shopId": "driftwood",
"features": {
"newsletters": null,
"alerts": {
"ordersDigest": true,
"lowStock": true,
"low": 0,
"out": 0
},
"orders": {
"partShipped": 0,
"parts": 0,
"partRefunded": 0,
"itemsAdded": 0,
"paidAdded": 0,
"byCustomer": 0,
"byCustomerPaid": 0
},
"blog": null,
"productFields": null,
"choices": null,
"google": null,
"aiCrawlers": true,
"aiVisits": 0,
"indexNowAt": null,
"filters": {
"on": false,
"changed": false,
"off": 0,
"renamed": 0,
"colours": 0
},
"appBlocks": [],
"forms": {
"forms": [],
"elsewhere": 0
},
"passwordPages": 0,
"comingSoon": {
"on": true,
"look": "poster",
"date": "",
"signup": false
},
"productsRound2": null,
"channels": {
"added": [],
"ads": []
},
"accounts": {
"open": true,
"people": 0,
"off": [],
"codesSent": 0,
"codesFailed": 0
}
}
},
"POST /control/shop-features {\"shopId\":\"fieldnote\"}": {
"ok": true,
"shopId": "fieldnote",
"features": {
"newsletters": null,
"alerts": {
"ordersDigest": true,
"lowStock": true,
"low": 0,
"out": 0
},
"orders": {
"partShipped": 0,
"parts": 0,
"partRefunded": 0,
"itemsAdded": 0,
"paidAdded": 0,
"byCustomer": 0,
"byCustomerPaid": 0
},
"blog": null,
"productFields": null,
"choices": null,
"google": null,
"aiCrawlers": true,
"aiVisits": 0,
"indexNowAt": null,
"filters": {
"on": false,
"changed": false,
"off": 0,
"renamed": 0,
"colours": 0
},
"appBlocks": [],
"forms": {
"forms": [],
"elsewhere": 0
},
"passwordPages": 0,
"comingSoon": {
"on": false,
"look": "poster",
"date": "",
"signup": false
},
"productsRound2": null,
"channels": {
"added": [],
"ads": []
},
"accounts": {
"open": true,
"people": 0,
"off": [],
"codesSent": 0,
"codesFailed": 0
}
}
},
"POST /control/shop-features {\"shopId\":\"goldhawk\"}": {
"ok": true,
"shopId": "goldhawk",
"features": {
"newsletters": null,
"alerts": {
"ordersDigest": true,
"lowStock": true,
"low": 0,
"out": 0
},
"orders": {
"partShipped": 0,
"parts": 0,
"partRefunded": 0,
"itemsAdded": 0,
"paidAdded": 0,
"byCustomer": 0,
"byCustomerPaid": 0
},
"blog": null,
"productFields": null,
"choices": null,
"google": null,
"aiCrawlers": true,
"aiVisits": 0,
"indexNowAt": null,
"filters": {
"on": false,
"changed": false,
"off": 0,
"renamed": 0,
"colours": 0
},
"appBlocks": [],
"forms": {
"forms": [],
"elsewhere": 0
},
"passwordPages": 0,
"comingSoon": {
"on": true,
"look": "poster",
"date": "",
"signup": false
},
"productsRound2": null,
"channels": {
"added": [],
"ads": []
},
"accounts": {
"open": true,
"people": 0,
"off": [],
"codesSent": 0,
"codesFailed": 0
}
}
},
"POST /control/shop-features {\"shopId\":\"marchmount\"}": {
"ok": true,
"shopId": "marchmount",
"features": {
"newsletters": {
"issues": 3,
"sentIssues": 2,
"people": 250,
"lastSentAt": "2026-12-22T15:00:00.000Z",
"paused": [
{
"id": "n2",
"subject": "Fair weekend",
"status": "paused",
"createdAt": "2026-12-26T15:00:00.000Z",
"finishedAt": null,
"sent": 80,
"skipped": 1,
"failed": 26,
"lastError": "Too many emails bounced, so sending stopped."
}
],
"latest": [
{
"id": "n2",
"subject": "Fair weekend",
"status": "paused",
"createdAt": "2026-12-26T15:00:00.000Z",
"finishedAt": null,
"sent": 80,
"skipped": 1,
"failed": 26,
"lastError": "Too many emails bounced, so sending stopped."
},
{
"id": "n3",
"subject": "A first look, for you",
"status": "sent",
"createdAt": "2026-12-22T15:00:00.000Z",
"finishedAt": "2026-12-22T15:00:00.000Z",
"sent": 38,
"skipped": 0,
"failed": 0,
"lastError": null
},
{
"id": "n1",
"subject": "Autumn loaves are here",
"status": "sent",
"createdAt": "2026-12-08T15:00:00.000Z",
"finishedAt": "2026-12-08T15:00:00.000Z",
"sent": 212,
"skipped": 4,
"failed": 0,
"lastError": null
}
]
},
"alerts": {
"ordersDigest": true,
"lowStock": true,
"low": 2,
"out": 1
},
"orders": {
"partShipped": 1,
"parts": 2,
"partRefunded": 0,
"itemsAdded": 1,
"paidAdded": 1,
"byCustomer": 1,
"byCustomerPaid": 1
},
"blog": {
"posts": 3,
"live": 2,
"scheduled": 1,
"drafts": 0,
"takingComments": 1,
"latest": {
"title": "See us at the fair",
"day": "2026-12-24"
},
"waiting": 1,
"approved": 1,
"lastCommentAt": "2026-12-27T15:00:00.000Z"
},
"productFields": {
"fields": [
{
"label": "Series",
"kind": "words",
"details": true,
"badge": false,
"groups": 0,
"answered": 1
},
{
"label": "Signed copies",
"kind": "yes or no",
"details": true,
"badge": false,
"groups": 1,
"answered": 1
}
],
"products": 5
},
"choices": null,
"google": {
"live": 4,
"ready": 0,
"noPhoto": 4,
"photosNotDescribed": 0,
"missingWords": 4,
"keptOff": 0
},
"aiCrawlers": true,
"aiVisits": 0,
"indexNowAt": null,
"filters": {
"on": true,
"changed": true,
"off": 1,
"renamed": 1,
"colours": 0
},
"appBlocks": [],
"forms": {
"forms": [],
"elsewhere": 0
},
"passwordPages": 0,
"comingSoon": {
"on": false,
"look": "poster",
"date": "",
"signup": false
},
"productsRound2": {
"products": 5,
"withKind": 2,
"kindPicked": 1,
"collections": 2,
"selfFilling": 1,
"hiddenCollections": 0,
"emptyCollections": 0,
"tagged": 1,
"tags": 1,
"goesWellWithPicked": 1,
"launchesAhead": 1,
"nextLaunch": {
"title": "The Winter Novel",
"at": "2027-01-06T15:00:00.000Z"
},
"launchesPassed": 0,
"earlyAhead": 1,
"launched": 1,
"launchedEarly": 1,
"mostWaited": 145,
"limited": 1,
"ownLowPoint": 0,
"tableSaves": 1,
"quickSaves": 0,
"lastTableSave": "2026-12-26T15:00:00.000Z"
},
"channels": {
"added": [],
"ads": []
},
"accounts": {
"open": true,
"people": 0,
"off": [],
"codesSent": 0,
"codesFailed": 0
}
}
},
"POST /control/shop-features {\"shopId\":\"carlaw\"}": {
"ok": true,
"shopId": "carlaw",
"features": {
"newsletters": null,
"alerts": {
"ordersDigest": true,
"lowStock": true,
"low": 0,
"out": 0
},
"orders": {
"partShipped": 0,
"parts": 0,
"partRefunded": 0,
"itemsAdded": 0,
"paidAdded": 0,
"byCustomer": 0,
"byCustomerPaid": 0
},
"blog": null,
"productFields": null,
"choices": null,
"google": null,
"aiCrawlers": true,
"aiVisits": 0,
"indexNowAt": null,
"filters": {
"on": false,
"changed": false,
"off": 0,
"renamed": 0,
"colours": 0
},
"appBlocks": [],
"forms": {
"forms": [],
"elsewhere": 0
},
"passwordPages": 0,
"comingSoon": {
"on": false,
"look": "poster",
"date": "",
"signup": false
},
"productsRound2": null,
"channels": {
"added": [],
"ads": []
},
"accounts": {
"open": true,
"people": 0,
"off": [],
"codesSent": 0,
"codesFailed": 0
}
}
},
"POST /control/shop-features {\"shopId\":\"lmb-test-shop\"}": {
"ok": true,
"shopId": "lmb-test-shop",
"features": {
"newsletters": null,
"alerts": {
"ordersDigest": true,
"lowStock": true,
"low": 0,
"out": 0
},
"orders": {
"partShipped": 0,
"parts": 0,
"partRefunded": 0,
"itemsAdded": 0,
"paidAdded": 0,
"byCustomer": 0,
"byCustomerPaid": 0
},
"blog": null,
"productFields": null,
"choices": null,
"google": null,
"aiCrawlers": true,
"aiVisits": 0,
"indexNowAt": null,
"filters": {
"on": false,
"changed": false,
"off": 0,
"renamed": 0,
"colours": 0
},
"appBlocks": [],
"forms": {
"forms": [],
"elsewhere": 0
},
"passwordPages": 0,
"comingSoon": {
"on": false,
"look": "poster",
"date": "",
"signup": false
},
"productsRound2": null,
"channels": {
"added": [],
"ads": []
},
"accounts": {
"open": true,
"people": 0,
"off": [],
"codesSent": 0,
"codesFailed": 0
}
}
},
"POST /control/shop-features {\"shopId\":\"lisgar\"}": {
"ok": true,
"shopId": "lisgar",
"features": {
"newsletters": null,
"alerts": {
"ordersDigest": true,
"lowStock": true,
"low": 0,
"out": 0
},
"orders": {
"partShipped": 0,
"parts": 0,
"partRefunded": 0,
"itemsAdded": 0,
"paidAdded": 0,
"byCustomer": 0,
"byCustomerPaid": 0
},
"blog": null,
"productFields": null,
"choices": null,
"google": null,
"aiCrawlers": true,
"aiVisits": 0,
"indexNowAt": null,
"filters": {
"on": false,
"changed": false,
"off": 0,
"renamed": 0,
"colours": 0
},
"appBlocks": [],
"forms": {
"forms": [],
"elsewhere": 0
},
"passwordPages": 0,
"comingSoon": {
"on": false,
"look": "poster",
"date": "",
"signup": false
},
"productsRound2": null,
"channels": {
"added": [],
"ads": []
},
"accounts": {
"open": true,
"people": 0,
"off": [],
"codesSent": 0,
"codesFailed": 0
}
}
},
"POST /control/shop-features {\"shopId\":\"northline\"}": {
"ok": true,
"shopId": "northline",
"features": {
"newsletters": null,
"alerts": {
"ordersDigest": true,
"lowStock": true,
"low": 0,
"out": 0
},
"orders": {
"partShipped": 0,
"parts": 0,
"partRefunded": 0,
"itemsAdded": 0,
"paidAdded": 0,
"byCustomer": 0,
"byCustomerPaid": 0
},
"blog": null,
"productFields": null,
"choices": null,
"google": null,
"aiCrawlers": true,
"aiVisits": 0,
"indexNowAt": null,
"filters": {
"on": false,
"changed": false,
"off": 0,
"renamed": 0,
"colours": 0
},
"appBlocks": [],
"forms": {
"forms": [],
"elsewhere": 0
},
"passwordPages": 0,
"comingSoon": {
"on": true,
"look": "poster",
"date": "",
"signup": false
},
"productsRound2": null,
"channels": {
"added": [],
"ads": []
},
"accounts": {
"open": true,
"people": 0,
"off": [],
"codesSent": 0,
"codesFailed": 0
}
}
},
"POST /control/shop-features {\"shopId\":\"paper-lantern\"}": {
"ok": true,
"shopId": "paper-lantern",
"features": {
"newsletters": null,
"alerts": {
"ordersDigest": true,
"lowStock": true,
"low": 0,
"out": 0
},
"orders": {
"partShipped": 0,
"parts": 0,
"partRefunded": 0,
"itemsAdded": 0,
"paidAdded": 0,
"byCustomer": 0,
"byCustomerPaid": 0
},
"blog": null,
"productFields": null,
"choices": null,
"google": null,
"aiCrawlers": true,
"aiVisits": 0,
"indexNowAt": null,
"filters": {
"on": false,
"changed": false,
"off": 0,
"renamed": 0,
"colours": 0
},
"appBlocks": [],
"forms": {
"forms": [],
"elsewhere": 0
},
"passwordPages": 0,
"comingSoon": {
"on": false,
"look": "poster",
"date": "",
"signup": false
},
"productsRound2": null,
"channels": {
"added": [],
"ads": []
},
"accounts": {
"open": true,
"people": 0,
"off": [],
"codesSent": 0,
"codesFailed": 0
}
}
},
"POST /control/shop-features {\"shopId\":\"paper-wasp\"}": {
"ok": true,
"shopId": "paper-wasp",
"features": {
"newsletters": null,
"alerts": {
"ordersDigest": true,
"lowStock": true,
"low": 0,
"out": 0
},
"orders": {
"partShipped": 0,
"parts": 0,
"partRefunded": 0,
"itemsAdded": 0,
"paidAdded": 0,
"byCustomer": 0,
"byCustomerPaid": 0
},
"blog": null,
"productFields": null,
"choices": null,
"google": null,
"aiCrawlers": true,
"aiVisits": 0,
"indexNowAt": null,
"filters": {
"on": false,
"changed": false,
"off": 0,
"renamed": 0,
"colours": 0
},
"appBlocks": [],
"forms": {
"forms": [],
"elsewhere": 0
},
"passwordPages": 0,
"comingSoon": {
"on": false,
"look": "poster",
"date": "",
"signup": false
},
"productsRound2": null,
"channels": {
"added": [],
"ads": []
},
"accounts": {
"open": true,
"people": 0,
"off": [],
"codesSent": 0,
"codesFailed": 0
}
}
},
"POST /control/shop-features {\"shopId\":\"ridgeway-denim\"}": {
"ok": true,
"shopId": "ridgeway-denim",
"features": {
"newsletters": null,
"alerts": {
"ordersDigest": true,
"lowStock": true,
"low": 0,
"out": 0
},
"orders": {
"partShipped": 0,
"parts": 0,
"partRefunded": 0,
"itemsAdded": 0,
"paidAdded": 0,
"byCustomer": 0,
"byCustomerPaid": 0
},
"blog": null,
"productFields": null,
"choices": null,
"google": null,
"aiCrawlers": true,
"aiVisits": 0,
"indexNowAt": null,
"filters": {
"on": false,
"changed": false,
"off": 0,
"renamed": 0,
"colours": 0
},
"appBlocks": [],
"forms": {
"forms": [],
"elsewhere": 0
},
"passwordPages": 0,
"comingSoon": {
"on": true,
"look": "poster",
"date": "",
"signup": false
},
"productsRound2": null,
"channels": {
"added": [],
"ads": []
},
"accounts": {
"open": true,
"people": 0,
"off": [],
"codesSent": 0,
"codesFailed": 0
}
}
},
"POST /control/shop-features {\"shopId\":\"small-hours\"}": {
"ok": true,
"shopId": "small-hours",
"features": {
"newsletters": null,
"alerts": {
"ordersDigest": true,
"lowStock": true,
"low": 0,
"out": 0
},
"orders": {
"partShipped": 0,
"parts": 0,
"partRefunded": 0,
"itemsAdded": 0,
"paidAdded": 0,
"byCustomer": 0,
"byCustomerPaid": 0
},
"blog": null,
"productFields": null,
"choices": null,
"google": null,
"aiCrawlers": true,
"aiVisits": 0,
"indexNowAt": null,
"filters": {
"on": false,
"changed": false,
"off": 0,
"renamed": 0,
"colours": 0
},
"appBlocks": [],
"forms": {
"forms": [],
"elsewhere": 0
},
"passwordPages": 0,
"comingSoon": {
"on": true,
"look": "poster",
"date": "",
"signup": false
},
"productsRound2": null,
"channels": {
"added": [],
"ads": []
},
"accounts": {
"open": true,
"people": 0,
"off": [],
"codesSent": 0,
"codesFailed": 0
}
}
},
"POST /control/shop-features {\"shopId\":\"test-goods\"}": {
"ok": true,
"shopId": "test-goods",
"features": {
"newsletters": null,
"alerts": {
"ordersDigest": true,
"lowStock": true,
"low": 0,
"out": 0
},
"orders": {
"partShipped": 0,
"parts": 0,
"partRefunded": 0,
"itemsAdded": 0,
"paidAdded": 0,
"byCustomer": 0,
"byCustomerPaid": 0
},
"blog": null,
"productFields": null,
"choices": null,
"google": null,
"aiCrawlers": true,
"aiVisits": 0,
"indexNowAt": null,
"filters": {
"on": false,
"changed": false,
"off": 0,
"renamed": 0,
"colours": 0
},
"appBlocks": [],
"forms": {
"forms": [],
"elsewhere": 0
},
"passwordPages": 0,
"comingSoon": {
"on": false,
"look": "poster",
"date": "",
"signup": false
},
"productsRound2": null,
"channels": {
"added": [],
"ads": []
},
"accounts": {
"open": true,
"people": 0,
"off": [],
"codesSent": 0,
"codesFailed": 0
}
}
},
"POST /control/shop-look {\"shopId\":\"alder-hair\"}": {
"ok": true,
"shopId": "alder-hair",
"look": {
"live": null,
"template": null,
"templateDetails": [],
"publishedAt": null,
"samples": 0,
"draft": null,
"welcome": null,
"waiting": false
}
},
"POST /control/shop-look {\"shopId\":\"driftwood\"}": {
"ok": true,
"shopId": "driftwood",
"look": {
"live": null,
"template": null,
"templateDetails": [],
"publishedAt": null,
"samples": 0,
"draft": null,
"welcome": null,
"waiting": false
}
},
"POST /control/shop-look {\"shopId\":\"fieldnote\"}": {
"ok": true,
"shopId": "fieldnote",
"look": {
"live": {
"id": "mix-your-own",
"name": "Mix your own",
"version": 1,
"mix": {
"feel": "bold",
"colour": "forest",
"opening": "photo"
}
},
"template": null,
"templateDetails": [],
"publishedAt": "2026-12-21T15:00:00.000Z",
"samples": 0,
"draft": null,
"welcome": null,
"waiting": false
}
},
"POST /control/shop-look {\"shopId\":\"goldhawk\"}": {
"ok": true,
"shopId": "goldhawk",
"look": {
"live": null,
"template": null,
"templateDetails": [],
"publishedAt": null,
"samples": 0,
"draft": null,
"welcome": null,
"waiting": false
}
},
"POST /control/shop-look {\"shopId\":\"marchmount\"}": {
"ok": true,
"shopId": "marchmount",
"look": {
"live": {
"id": "marquee",
"name": "Marquee",
"version": 1
},
"template": "marquee",
"templateDetails": [],
"publishedAt": "2026-11-28T15:00:00.000Z",
"samples": 0,
"draft": {
"id": "atlas",
"name": "Atlas",
"version": 1
},
"welcome": null,
"waiting": false
}
},
"POST /control/shop-look {\"shopId\":\"carlaw\"}": {
"ok": true,
"shopId": "carlaw",
"look": {
"live": {
"id": "aurel-editorial",
"name": "Aurel Pink",
"version": 1
},
"template": "aurel",
"templateDetails": [],
"publishedAt": "2026-12-18T15:00:00.000Z",
"samples": 1,
"draft": null,
"welcome": null,
"waiting": false
}
},
"POST /control/shop-look {\"shopId\":\"lmb-test-shop\"}": {
"ok": true,
"shopId": "lmb-test-shop",
"look": {
"live": null,
"template": null,
"templateDetails": [],
"publishedAt": null,
"samples": 0,
"draft": null,
"welcome": null,
"waiting": false
}
},
"POST /control/shop-look {\"shopId\":\"lisgar\"}": {
"ok": true,
"shopId": "lisgar",
"look": {
"live": {
"id": "mix-your-own",
"name": "Mix your own",
"version": 1,
"mix": {
"feel": "calm",
"colour": "forest",
"opening": "photo"
}
},
"template": null,
"templateDetails": [],
"publishedAt": "2026-12-23T15:00:00.000Z",
"samples": 0,
"draft": null,
"welcome": null,
"waiting": false
}
},
"POST /control/shop-look {\"shopId\":\"northline\"}": {
"ok": true,
"shopId": "northline",
"look": {
"live": null,
"template": null,
"templateDetails": [],
"publishedAt": null,
"samples": 0,
"draft": null,
"welcome": null,
"waiting": false
}
},
"POST /control/shop-look {\"shopId\":\"paper-lantern\"}": {
"ok": true,
"shopId": "paper-lantern",
"look": {
"live": null,
"template": null,
"templateDetails": [],
"publishedAt": null,
"samples": 0,
"draft": null,
"welcome": null,
"waiting": false
}
},
"POST /control/shop-look {\"shopId\":\"paper-wasp\"}": {
"ok": true,
"shopId": "paper-wasp",
"look": {
"live": {
"id": "mix-your-own",
"name": "Mix your own",
"version": 1,
"mix": {
"feel": "calm",
"colour": "clay",
"opening": "beside"
}
},
"template": null,
"templateDetails": [],
"publishedAt": "2026-12-22T15:00:00.000Z",
"samples": 0,
"draft": null,
"welcome": null,
"waiting": false
}
},
"POST /control/shop-look {\"shopId\":\"ridgeway-denim\"}": {
"ok": true,
"shopId": "ridgeway-denim",
"look": {
"live": null,
"template": null,
"templateDetails": [],
"publishedAt": null,
"samples": 0,
"draft": null,
"welcome": null,
"waiting": false
}
},
"POST /control/shop-look {\"shopId\":\"small-hours\"}": {
"ok": true,
"shopId": "small-hours",
"look": {
"live": null,
"template": null,
"templateDetails": [],
"publishedAt": null,
"samples": 0,
"draft": null,
"welcome": null,
"waiting": false
}
},
"POST /control/shop-look {\"shopId\":\"test-goods\"}": {
"ok": true,
"shopId": "test-goods",
"look": {
"live": null,
"template": null,
"templateDetails": [],
"publishedAt": null,
"samples": 0,
"draft": null,
"welcome": null,
"waiting": false
}
},
"POST /control/shop-social {\"shopId\":\"alder-hair\"}": {
"ok": true,
"shopId": "alder-hair",
"networks": [],
"failed": [],
"failedCount": 0,
"ads": [],
"marketplaces": []
},
"POST /control/shop-social {\"shopId\":\"driftwood\"}": {
"ok": true,
"shopId": "driftwood",
"networks": [],
"failed": [],
"failedCount": 0,
"ads": [],
"marketplaces": []
},
"POST /control/shop-social {\"shopId\":\"fieldnote\"}": {
"ok": true,
"shopId": "fieldnote",
"networks": [],
"failed": [],
"failedCount": 0,
"ads": [],
"marketplaces": []
},
"POST /control/shop-social {\"shopId\":\"goldhawk\"}": {
"ok": true,
"shopId": "goldhawk",
"networks": [],
"failed": [],
"failedCount": 0,
"ads": [],
"marketplaces": []
},
"POST /control/shop-social {\"shopId\":\"marchmount\"}": {
"ok": true,
"shopId": "marchmount",
"networks": [
{
"network": "meta",
"name": "Facebook & Instagram",
"connected": true,
"problem": null,
"lostAt": null,
"lostDetail": null,
"accountName": "Marchmount Bread",
"places": 2,
"takesProducts": true,
"takesPosts": true,
"catalog": {
"sentAt": "2026-12-28T15:00:00.000Z",
"feedUrl": "https://marchmount.example/feed.csv"
},
"connectedAt": "2026-12-28T15:00:00.000Z",
"disconnectedAt": null
},
{
"network": "ebay",
"name": "eBay",
"connected": true,
"problem": null,
"lostAt": null,
"lostDetail": null,
"accountName": "marchmount-books",
"places": 0,
"takesProducts": false,
"takesPosts": false,
"catalog": null,
"connectedAt": "2026-12-28T15:00:00.000Z",
"disconnectedAt": null
},
{
"network": "amazon",
"name": "Amazon",
"connected": true,
"problem": null,
"lostAt": null,
"lostDetail": null,
"accountName": "Marchmount Bread",
"places": 0,
"takesProducts": false,
"takesPosts": false,
"catalog": null,
"connectedAt": "2026-12-28T15:00:00.000Z",
"disconnectedAt": null
}
],
"failed": [
{
"at": "2026-12-28T15:00:00.000Z",
"network": "meta",
"name": "Facebook & Instagram",
"detail": "Instagram turned down the photo: it's smaller than 320 pixels wide."
}
],
"failedCount": 1,
"ads": [
{
"shopId": "marchmount",
"placeName": "Pinterest",
"adId": "walkgiftsads",
"place": "pinterest",
"name": "Gifts under 40",
"products": [
{
"id": "p1",
"title": "A book"
}
],
"words": "",
"audience": "new",
"country": "CA",
"daily": 10,
"total": 70,
"currency": "CAD",
"start": "2026-12-19",
"end": "2027-01-02",
"status": "paused",
"pausedBy": "soldout",
"daysLeft": 6,
"problem": null,
"stillRunning": false,
"days": {
"2026-12-24": {
"spent": 12.4,
"clicks": 9,
"shown": 1240
}
},
"spent": 12.4,
"clicks": 9,
"shown": 1240,
"figuresAt": "2026-12-28T15:00:00.000Z",
"atHome": "https://ads.pinterest.com",
"createdAt": "2026-12-19T15:00:00.000Z"
},
{
"shopId": "marchmount",
"placeName": "Google",
"adId": "walkwinterads",
"place": "google",
"name": "Winter picks",
"products": [
{
"id": "p1",
"title": "A book"
}
],
"words": "",
"audience": "looking",
"country": "CA",
"daily": 10,
"total": 140,
"currency": "CAD",
"start": "2026-12-19",
"end": "2027-01-02",
"status": "on",
"pausedBy": null,
"daysLeft": 6,
"problem": null,
"stillRunning": false,
"days": {
"2026-12-25": {
"spent": 9.8,
"clicks": 21,
"shown": 830
},
"2026-12-26": {
"spent": 10,
"clicks": 24,
"shown": 910
}
},
"spent": 19.8,
"clicks": 45,
"shown": 1740,
"figuresAt": "2026-12-28T15:00:00.000Z",
"atHome": "https://ads.google.com",
"createdAt": "2026-12-19T15:00:00.000Z"
}
],
"marketplaces": [
{
"place": "ebay",
"name": "eBay",
"listed": 2,
"ended": 0,
"problem": null,
"problemAt": null,
"readAt": "2026-12-28T15:00:00.000Z",
"orderAt": "2026-12-26T15:00:00.000Z",
"refused": [
{
"title": "Tide tables tote bag",
"words": "eBay said: The item specific Colour is missing."
}
]
},
{
"place": "amazon",
"name": "Amazon",
"listed": 2,
"ended": 0,
"problem": null,
"problemAt": null,
"readAt": "2026-12-28T15:00:00.000Z",
"orderAt": "2026-12-24T15:00:00.000Z",
"refused": []
}
]
},
"POST /control/shop-social {\"shopId\":\"carlaw\"}": {
"ok": true,
"shopId": "carlaw",
"networks": [
{
"network": "pinterest",
"name": "Pinterest",
"connected": true,
"problem": "lost",
"lostAt": "2026-12-28T15:00:00.000Z",
"lostDetail": "Pinterest said the sign-in was taken back",
"accountName": "carlawceramics",
"places": 1,
"takesProducts": true,
"takesPosts": true,
"catalog": null,
"connectedAt": "2026-12-28T15:00:00.000Z",
"disconnectedAt": null
}
],
"failed": [],
"failedCount": 0,
"ads": [
{
"shopId": "carlaw",
"placeName": "Pinterest",
"adId": "walklanternads",
"place": "pinterest",
"name": "New arrivals",
"products": [
{
"id": "p1",
"title": "A book"
}
],
"words": "",
"audience": "new",
"country": "CA",
"daily": 10,
"total": 56,
"currency": "CAD",
"start": "2026-12-19",
"end": "2027-01-02",
"status": "on",
"pausedBy": null,
"daysLeft": 6,
"problem": "lost",
"stillRunning": false,
"days": {
"2026-12-23": {
"spent": 7.5,
"clicks": 6,
"shown": 700
}
},
"spent": 7.5,
"clicks": 6,
"shown": 700,
"figuresAt": "2026-12-28T15:00:00.000Z",
"atHome": "https://ads.pinterest.com",
"createdAt": "2026-12-19T15:00:00.000Z"
}
],
"marketplaces": []
},
"POST /control/shop-social {\"shopId\":\"lmb-test-shop\"}": {
"ok": true,
"shopId": "lmb-test-shop",
"networks": [],
"failed": [],
"failedCount": 0,
"ads": [],
"marketplaces": []
},
"POST /control/shop-social {\"shopId\":\"lisgar\"}": {
"ok": true,
"shopId": "lisgar",
"networks": [],
"failed": [],
"failedCount": 0,
"ads": [],
"marketplaces": []
},
"POST /control/shop-social {\"shopId\":\"northline\"}": {
"ok": true,
"shopId": "northline",
"networks": [],
"failed": [],
"failedCount": 0,
"ads": [],
"marketplaces": []
},
"POST /control/shop-social {\"shopId\":\"paper-lantern\"}": {
"ok": true,
"shopId": "paper-lantern",
"networks": [],
"failed": [],
"failedCount": 0,
"ads": [],
"marketplaces": []
},
"POST /control/shop-social {\"shopId\":\"paper-wasp\"}": {
"ok": true,
"shopId": "paper-wasp",
"networks": [],
"failed": [],
"failedCount": 0,
"ads": [],
"marketplaces": []
},
"POST /control/shop-social {\"shopId\":\"ridgeway-denim\"}": {
"ok": true,
"shopId": "ridgeway-denim",
"networks": [],
"failed": [],
"failedCount": 0,
"ads": [],
"marketplaces": []
},
"POST /control/shop-social {\"shopId\":\"small-hours\"}": {
"ok": true,
"shopId": "small-hours",
"networks": [],
"failed": [],
"failedCount": 0,
"ads": [],
"marketplaces": []
},
"POST /control/shop-social {\"shopId\":\"test-goods\"}": {
"ok": true,
"shopId": "test-goods",
"networks": [],
"failed": [],
"failedCount": 0,
"ads": [],
"marketplaces": []
},
"POST /control/shop-story {\"shopId\":\"alder-hair\"}": {
"ok": true,
"shopId": "alder-hair",
"owner": "Ines",
"lastSignInAt": null,
"sales": {
"weeks": [
{
"orders": 6,
"cents": 44400
},
{
"orders": 8,
"cents": 58000
},
{
"orders": 9,
"cents": 66600
},
{
"orders": 9,
"cents": 66600
},
{
"orders": 11,
"cents": 80200
},
{
"orders": 10,
"cents": 72800
},
{
"orders": 12,
"cents": 88800
},
{
"orders": 13,
"cents": 95000
},
{
"orders": 12,
"cents": 88800
},
{
"orders": 14,
"cents": 102400
},
{
"orders": 15,
"cents": 111000
},
{
"orders": 18,
"cents": 133200
}
],
"thisWeek": {
"orders": 18,
"cents": 133200
},
"best": true,
"firstOrderOn": "2026-10-07",
"currency": "CAD",
"at": "2026-12-28T07:00:00.000Z"
},
"billsRead": true,
"working": [
{
"state": "good",
"words": "Website opens"
},
{
"state": "good",
"words": "Takes cards"
},
{
"state": "good",
"words": "Backed up last night"
}
],
"lines": [
{
"kind": "orders",
"title": "18 orders this week",
"detail": "Its best week so far, CA$1,332.00 in all",
"at": "2026-12-28T07:00:00.000Z"
},
{
"kind": "first",
"title": "First order",
"detail": "14 days after joining",
"at": "2026-10-07T12:00:00.000Z"
},
{
"kind": "joined",
"title": "Joined Colophon",
"detail": null,
"at": "2026-09-23T15:00:00.000Z"
}
]
},
"POST /control/shop-story {\"shopId\":\"driftwood\"}": {
"ok": true,
"shopId": "driftwood",
"owner": "Dee",
"lastSignInAt": null,
"sales": {
"weeks": [
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
}
],
"thisWeek": {
"orders": 0,
"cents": 0
},
"best": false,
"firstOrderOn": null,
"currency": "CAD",
"at": "2026-12-28T15:00:00.000Z"
},
"billsRead": true,
"working": [
{
"state": "good",
"words": "Website opens"
},
{
"state": "good",
"words": "Takes cards"
},
{
"state": "bad",
"words": "Wasn’t backed up last night"
},
{
"state": "off",
"words": "An update is waiting"
}
],
"lines": [
{
"kind": "question",
"title": "Dee asked: Can I sell prints in two sizes?",
"at": "2026-12-28T15:00:00.000Z",
"ticket": "e31ae8f62b6f",
"detail": "Waiting for your answer"
},
{
"kind": "joined",
"title": "Joined Colophon",
"detail": null,
"at": "2026-12-28T15:00:00.000Z"
}
]
},
"POST /control/shop-story {\"shopId\":\"fieldnote\"}": {
"ok": true,
"shopId": "fieldnote",
"owner": "Ada",
"lastSignInAt": null,
"sales": {
"weeks": [
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 2,
"cents": 8200
},
{
"orders": 5,
"cents": 21400
},
{
"orders": 4,
"cents": 17000
},
{
"orders": 7,
"cents": 30200
},
{
"orders": 6,
"cents": 26400
},
{
"orders": 8,
"cents": 34600
},
{
"orders": 11,
"cents": 47800
}
],
"thisWeek": {
"orders": 11,
"cents": 47800
},
"best": true,
"firstOrderOn": "2026-11-15",
"currency": "CAD",
"at": "2026-12-28T15:00:00.000Z"
},
"billsRead": true,
"working": [
{
"state": "good",
"words": "Website opens"
},
{
"state": "good",
"words": "Takes cards"
},
{
"state": "good",
"words": "Backed up last night"
},
{
"state": "off",
"words": "An update is waiting"
}
],
"lines": [
{
"kind": "orders",
"title": "11 orders this week",
"detail": "Its best week so far, CA$478.00 in all",
"at": "2026-12-28T15:00:00.000Z"
},
{
"kind": "bill",
"title": "Paid its bill, CA$11.20",
"detail": null,
"at": "2026-12-28T15:00:00.000Z"
},
{
"kind": "bill",
"title": "Paid its bill, CA$11.20",
"detail": null,
"at": "2026-11-27T15:00:00.000Z"
},
{
"kind": "first",
"title": "First order",
"detail": "13 days after joining",
"at": "2026-11-15T12:00:00.000Z"
},
{
"kind": "joined",
"title": "Joined Colophon",
"detail": null,
"at": "2026-11-02T15:00:00.000Z"
},
{
"kind": "bill",
"title": "Paid its bill, CA$10.40",
"detail": null,
"at": "2026-10-28T15:00:00.000Z"
}
]
},
"POST /control/shop-story {\"shopId\":\"goldhawk\"}": {
"ok": true,
"shopId": "goldhawk",
"owner": "Sam",
"lastSignInAt": null,
"sales": {
"weeks": [
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 1,
"cents": 64000
}
],
"thisWeek": {
"orders": 1,
"cents": 64000
},
"best": false,
"firstOrderOn": "2026-12-27",
"currency": "CAD",
"at": "2026-12-28T07:00:00.000Z"
},
"billsRead": true,
"working": [
{
"state": "good",
"words": "Website opens"
},
{
"state": "good",
"words": "Takes cards"
},
{
"state": "good",
"words": "Backed up last night"
}
],
"lines": [
{
"kind": "orders",
"title": "1 order this week",
"detail": "CA$640.00 in all",
"at": "2026-12-28T07:00:00.000Z"
},
{
"kind": "first",
"title": "First order",
"detail": "11 days after joining",
"at": "2026-12-27T12:00:00.000Z"
},
{
"kind": "joined",
"title": "Joined Colophon",
"detail": null,
"at": "2026-12-16T15:00:00.000Z"
}
]
},
"POST /control/shop-story {\"shopId\":\"marchmount\"}": {
"ok": true,
"shopId": "marchmount",
"owner": "Kit",
"lastSignInAt": "2026-12-27T15:00:00.000Z",
"sales": {
"weeks": [
{
"orders": 1,
"cents": 2400
},
{
"orders": 2,
"cents": 5400
},
{
"orders": 2,
"cents": 5400
},
{
"orders": 3,
"cents": 9000
},
{
"orders": 4,
"cents": 12000
},
{
"orders": 4,
"cents": 11400
},
{
"orders": 5,
"cents": 14400
},
{
"orders": 6,
"cents": 17400
},
{
"orders": 6,
"cents": 18000
},
{
"orders": 6,
"cents": 17400
},
{
"orders": 11,
"cents": 35200
},
{
"orders": 18,
"cents": 54450
}
],
"thisWeek": {
"orders": 18,
"cents": 54450
},
"best": true,
"firstOrderOn": "2026-10-12",
"currency": "CAD",
"at": "2026-12-28T15:00:00.000Z"
},
"billsRead": true,
"working": [
{
"state": "good",
"words": "Website opens"
},
{
"state": "good",
"words": "Takes cards"
},
{
"state": "good",
"words": "Backed up last night"
},
{
"state": "off",
"words": "An update is waiting"
}
],
"lines": [
{
"kind": "orders",
"title": "18 orders this week",
"detail": "Its best week so far, CA$544.50 in all",
"at": "2026-12-28T15:00:00.000Z"
},
{
"kind": "question",
"title": "Kit asked: Changing the receipt wording",
"at": "2026-12-28T15:00:00.000Z",
"ticket": "9ff9f26b7180",
"detail": "Answered in 1 minute"
},
{
"kind": "address",
"title": "Added its own web address",
"detail": "marchmountbread.example",
"at": "2026-12-25T15:00:00.000Z"
},
{
"kind": "bill",
"title": "Paid its bill, CA$9.12",
"detail": null,
"at": "2026-12-24T15:00:00.000Z"
},
{
"kind": "bill",
"title": "Paid its bill, CA$8.72",
"detail": null,
"at": "2026-11-24T15:00:00.000Z"
},
{
"kind": "bill",
"title": "Paid its bill, CA$8.32",
"detail": null,
"at": "2026-10-25T15:00:00.000Z"
},
{
"kind": "first",
"title": "First order",
"detail": "6 days after joining",
"at": "2026-10-12T12:00:00.000Z"
},
{
"kind": "joined",
"title": "Joined Colophon",
"detail": null,
"at": "2026-10-06T15:00:00.000Z"
}
]
},
"POST /control/shop-story {\"shopId\":\"carlaw\"}": {
"ok": true,
"shopId": "carlaw",
"owner": "Lou",
"lastSignInAt": "2026-11-18T15:00:00.000Z",
"sales": {
"weeks": [
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 4,
"cents": 9600
},
{
"orders": 4,
"cents": 9600
},
{
"orders": 0,
"cents": 0
}
],
"thisWeek": {
"orders": 0,
"cents": 0
},
"best": false,
"firstOrderOn": "2026-11-21",
"currency": "CAD",
"at": "2026-12-28T15:00:00.000Z"
},
"billsRead": true,
"working": [
{
"state": "bad",
"words": "Website is down"
},
{
"state": "good",
"words": "Takes cards"
},
{
"state": "good",
"words": "Backed up last night"
},
{
"state": "off",
"words": "An update is waiting"
}
],
"lines": [
{
"kind": "question",
"title": "Lou asked: My web address stopped working",
"at": "2026-12-28T15:00:00.000Z",
"ticket": "7d8fbdcbf23c",
"detail": "Waiting for your answer"
},
{
"kind": "trouble",
"title": "carlawceramics.example stopped working",
"detail": null,
"at": "2026-12-28T15:00:00.000Z"
},
{
"kind": "bill",
"title": "Paid its bill, CA$7.68",
"detail": null,
"at": "2026-11-24T15:00:00.000Z"
},
{
"kind": "first",
"title": "First order",
"detail": "37 days after joining",
"at": "2026-11-21T12:00:00.000Z"
},
{
"kind": "bill",
"title": "Paid its bill, CA$7.28",
"detail": null,
"at": "2026-10-25T15:00:00.000Z"
},
{
"kind": "joined",
"title": "Joined Colophon",
"detail": null,
"at": "2026-10-15T15:00:00.000Z"
}
]
},
"POST /control/shop-story {\"shopId\":\"lmb-test-shop\"}": {
"ok": true,
"shopId": "lmb-test-shop",
"owner": null,
"lastSignInAt": null,
"sales": {
"weeks": [
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
}
],
"thisWeek": {
"orders": 0,
"cents": 0
},
"best": false,
"firstOrderOn": null,
"currency": "CAD",
"at": "2026-12-28T15:00:00.000Z"
},
"billsRead": true,
"working": [
{
"state": "good",
"words": "Website opens"
},
{
"state": "off",
"words": "Card payments aren’t set up yet"
},
{
"state": "good",
"words": "Backed up last night"
},
{
"state": "good",
"words": "On the newest version"
}
],
"lines": [
{
"kind": "joined",
"title": "Joined Colophon",
"detail": null,
"at": "2026-12-28T15:00:00.000Z"
}
]
},
"POST /control/shop-story {\"shopId\":\"lisgar\"}": {
"ok": true,
"shopId": "lisgar",
"owner": "Ada",
"lastSignInAt": null,
"sales": {
"weeks": [
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 1,
"cents": 4200
}
],
"thisWeek": {
"orders": 1,
"cents": 4200
},
"best": false,
"firstOrderOn": "2026-12-26",
"currency": "CAD",
"at": "2026-12-28T15:00:00.000Z"
},
"billsRead": true,
"working": [
{
"state": "good",
"words": "Website opens"
},
{
"state": "good",
"words": "Takes cards"
},
{
"state": "good",
"words": "Backed up last night"
},
{
"state": "off",
"words": "An update is waiting"
}
],
"lines": [
{
"kind": "orders",
"title": "1 order this week",
"detail": "CA$42.00 in all",
"at": "2026-12-28T15:00:00.000Z"
},
{
"kind": "question",
"title": "Ada asked: Can I sell one hand cream in two sizes?",
"at": "2026-12-28T15:00:00.000Z",
"ticket": "1fdfc99aa263",
"detail": "Waiting for your answer"
},
{
"kind": "first",
"title": "First order",
"detail": "7 days after joining",
"at": "2026-12-26T12:00:00.000Z"
},
{
"kind": "joined",
"title": "Joined Colophon",
"detail": null,
"at": "2026-12-19T15:00:00.000Z"
}
]
},
"POST /control/shop-story {\"shopId\":\"northline\"}": {
"ok": true,
"shopId": "northline",
"owner": "Noor",
"lastSignInAt": null,
"sales": {
"weeks": [
{
"orders": 9,
"cents": 90900
},
{
"orders": 11,
"cents": 109400
},
{
"orders": 10,
"cents": 99300
},
{
"orders": 14,
"cents": 139700
},
{
"orders": 13,
"cents": 129600
},
{
"orders": 17,
"cents": 170000
},
{
"orders": 16,
"cents": 159900
},
{
"orders": 19,
"cents": 190200
},
{
"orders": 22,
"cents": 220500
},
{
"orders": 21,
"cents": 212100
},
{
"orders": 26,
"cents": 260900
},
{
"orders": 31,
"cents": 311400
}
],
"thisWeek": {
"orders": 31,
"cents": 311400
},
"best": true,
"firstOrderOn": "2026-10-07",
"currency": "CAD",
"at": "2026-12-28T07:00:00.000Z"
},
"billsRead": true,
"working": [
{
"state": "good",
"words": "Website opens"
},
{
"state": "good",
"words": "Takes cards"
},
{
"state": "good",
"words": "Backed up last night"
}
],
"lines": [
{
"kind": "orders",
"title": "31 orders this week",
"detail": "Its best week so far, CA$3,114.00 in all",
"at": "2026-12-28T07:00:00.000Z"
},
{
"kind": "first",
"title": "First order",
"detail": "49 days after joining",
"at": "2026-10-07T12:00:00.000Z"
},
{
"kind": "joined",
"title": "Joined Colophon",
"detail": null,
"at": "2026-08-19T15:00:00.000Z"
}
]
},
"POST /control/shop-story {\"shopId\":\"paper-lantern\"}": {
"ok": true,
"shopId": "paper-lantern",
"owner": null,
"lastSignInAt": null,
"sales": null,
"billsRead": true,
"working": [
{
"state": "off",
"words": "Closed to shoppers"
},
{
"state": "off",
"words": "Card payments aren’t set up yet"
},
{
"state": "good",
"words": "Backed up last night"
},
{
"state": "off",
"words": "An update is waiting"
}
],
"lines": [
{
"kind": "trouble",
"title": "Closed",
"detail": null,
"at": "2026-09-19T15:00:00.000Z"
},
{
"kind": "joined",
"title": "Joined Colophon",
"detail": null,
"at": "2025-11-03T15:00:00.000Z"
}
]
},
"POST /control/shop-story {\"shopId\":\"paper-wasp\"}": {
"ok": true,
"shopId": "paper-wasp",
"owner": "Wes",
"lastSignInAt": null,
"sales": {
"weeks": [
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
}
],
"thisWeek": {
"orders": 0,
"cents": 0
},
"best": false,
"firstOrderOn": null,
"currency": "CAD",
"at": "2026-12-28T15:00:00.000Z"
},
"billsRead": true,
"working": [
{
"state": "good",
"words": "Website opens"
},
{
"state": "good",
"words": "Takes cards"
},
{
"state": "good",
"words": "Backed up last night"
},
{
"state": "off",
"words": "An update is waiting"
}
],
"lines": [
{
"kind": "joined",
"title": "Joined Colophon",
"detail": null,
"at": "2026-12-17T15:00:00.000Z"
}
]
},
"POST /control/shop-story {\"shopId\":\"ridgeway-denim\"}": {
"ok": true,
"shopId": "ridgeway-denim",
"owner": "Theo",
"lastSignInAt": null,
"sales": {
"weeks": [
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 1,
"cents": 11800
},
{
"orders": 3,
"cents": 42600
},
{
"orders": 4,
"cents": 54400
},
{
"orders": 6,
"cents": 85200
},
{
"orders": 5,
"cents": 68600
},
{
"orders": 8,
"cents": 111200
},
{
"orders": 9,
"cents": 127800
},
{
"orders": 9,
"cents": 127800
},
{
"orders": 12,
"cents": 170400
},
{
"orders": 14,
"cents": 196400
}
],
"thisWeek": {
"orders": 14,
"cents": 196400
},
"best": true,
"firstOrderOn": "2026-10-26",
"currency": "CAD",
"at": "2026-12-28T07:00:00.000Z"
},
"billsRead": true,
"working": [
{
"state": "good",
"words": "Website opens"
},
{
"state": "good",
"words": "Takes cards"
},
{
"state": "good",
"words": "Backed up last night"
}
],
"lines": [
{
"kind": "orders",
"title": "14 orders this week",
"detail": "Its best week so far, CA$1,964.00 in all",
"at": "2026-12-28T07:00:00.000Z"
},
{
"kind": "first",
"title": "First order",
"detail": "5 days after joining",
"at": "2026-10-26T12:00:00.000Z"
},
{
"kind": "joined",
"title": "Joined Colophon",
"detail": null,
"at": "2026-10-21T15:00:00.000Z"
}
]
},
"POST /control/shop-story {\"shopId\":\"small-hours\"}": {
"ok": true,
"shopId": "small-hours",
"owner": "Mina",
"lastSignInAt": null,
"sales": {
"weeks": [
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 1,
"cents": 2700
},
{
"orders": 3,
"cents": 9600
},
{
"orders": 4,
"cents": 12300
},
{
"orders": 4,
"cents": 12300
},
{
"orders": 6,
"cents": 19200
},
{
"orders": 7,
"cents": 21900
},
{
"orders": 9,
"cents": 28800
}
],
"thisWeek": {
"orders": 9,
"cents": 28800
},
"best": true,
"firstOrderOn": "2026-11-16",
"currency": "CAD",
"at": "2026-12-28T07:00:00.000Z"
},
"billsRead": true,
"working": [
{
"state": "good",
"words": "Website opens"
},
{
"state": "good",
"words": "Takes cards"
},
{
"state": "good",
"words": "Backed up last night"
}
],
"lines": [
{
"kind": "orders",
"title": "9 orders this week",
"detail": "Its best week so far, CA$288.00 in all",
"at": "2026-12-28T07:00:00.000Z"
},
{
"kind": "first",
"title": "First order",
"detail": "2 days after joining",
"at": "2026-11-16T12:00:00.000Z"
},
{
"kind": "joined",
"title": "Joined Colophon",
"detail": null,
"at": "2026-11-14T15:00:00.000Z"
}
]
},
"POST /control/shop-story {\"shopId\":\"test-goods\"}": {
"ok": true,
"shopId": "test-goods",
"owner": null,
"lastSignInAt": null,
"sales": {
"weeks": [
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
},
{
"orders": 0,
"cents": 0
}
],
"thisWeek": {
"orders": 0,
"cents": 0
},
"best": false,
"firstOrderOn": null,
"currency": "CAD",
"at": "2026-12-28T15:00:00.000Z"
},
"billsRead": true,
"working": [
{
"state": "good",
"words": "Website opens"
},
{
"state": "off",
"words": "Card payments aren’t set up yet"
},
{
"state": "good",
"words": "Backed up last night"
},
{
"state": "good",
"words": "On the newest version"
}
],
"lines": [
{
"kind": "joined",
"title": "Joined Colophon",
"detail": null,
"at": "2026-12-28T15:00:00.000Z"
}
]
},
"POST /control/sign-in-safety {\"shopId\":\"alder-hair\"}": {
"ok": true,
"shopId": "alder-hair",
"people": [
{
"email": "alder-hair@example.com",
"found": false,
"twoStep": false,
"codesLeft": null,
"codesMadeAt": null,
"lastSignInAt": null,
"role": "owner",
"roleName": "Owner",
"state": "never"
}
],
"summary": {
"withTwoStep": 0,
"signedIn": 0,
"ownerOff": false,
"lowOnCodes": 0,
"roles": [
{
"role": "owner",
"name": "Owner",
"count": 1
}
]
}
},
"POST /control/sign-in-safety {\"shopId\":\"driftwood\"}": {
"ok": true,
"shopId": "driftwood",
"people": [
{
"email": "dee@example.com",
"found": false,
"twoStep": false,
"codesLeft": null,
"codesMadeAt": null,
"lastSignInAt": null,
"role": "owner",
"roleName": "Owner",
"state": "never"
}
],
"summary": {
"withTwoStep": 0,
"signedIn": 0,
"ownerOff": false,
"lowOnCodes": 0,
"roles": [
{
"role": "owner",
"name": "Owner",
"count": 1
}
]
}
},
"POST /control/sign-in-safety {\"shopId\":\"fieldnote\"}": {
"ok": true,
"shopId": "fieldnote",
"people": [
{
"email": "owner@example.com",
"found": false,
"twoStep": false,
"codesLeft": null,
"codesMadeAt": null,
"lastSignInAt": null,
"role": "owner",
"roleName": "Owner",
"state": "never"
}
],
"summary": {
"withTwoStep": 0,
"signedIn": 0,
"ownerOff": false,
"lowOnCodes": 0,
"roles": [
{
"role": "owner",
"name": "Owner",
"count": 1
}
]
}
},
"POST /control/sign-in-safety {\"shopId\":\"goldhawk\"}": {
"ok": true,
"shopId": "goldhawk",
"people": [
{
"email": "goldhawk@example.com",
"found": false,
"twoStep": false,
"codesLeft": null,
"codesMadeAt": null,
"lastSignInAt": null,
"role": "owner",
"roleName": "Owner",
"state": "never"
}
],
"summary": {
"withTwoStep": 0,
"signedIn": 0,
"ownerOff": false,
"lowOnCodes": 0,
"roles": [
{
"role": "owner",
"name": "Owner",
"count": 1
}
]
}
},
"POST /control/sign-in-safety {\"shopId\":\"marchmount\"}": {
"ok": true,
"shopId": "marchmount",
"people": [
{
"email": "kit@example.com",
"found": true,
"twoStep": true,
"codesLeft": 2,
"codesMadeAt": null,
"lastSignInAt": "2026-12-27T15:00:00.000Z",
"role": "owner",
"roleName": "Owner",
"state": "low"
}
],
"summary": {
"withTwoStep": 1,
"signedIn": 1,
"ownerOff": false,
"lowOnCodes": 1,
"roles": [
{
"role": "owner",
"name": "Owner",
"count": 1
}
]
}
},
"POST /control/sign-in-safety {\"shopId\":\"carlaw\"}": {
"ok": true,
"shopId": "carlaw",
"people": [
{
"email": "lou@example.com",
"found": true,
"twoStep": false,
"codesLeft": 0,
"codesMadeAt": null,
"lastSignInAt": "2026-11-18T15:00:00.000Z",
"role": "owner",
"roleName": "Owner",
"state": "off"
}
],
"summary": {
"withTwoStep": 0,
"signedIn": 1,
"ownerOff": true,
"lowOnCodes": 0,
"roles": [
{
"role": "owner",
"name": "Owner",
"count": 1
}
]
}
},
"POST /control/sign-in-safety {\"shopId\":\"lmb-test-shop\"}": {
"ok": true,
"shopId": "lmb-test-shop",
"people": [
{
"email": "admin@example.com",
"found": false,
"twoStep": false,
"codesLeft": null,
"codesMadeAt": null,
"lastSignInAt": null,
"role": "owner",
"roleName": "Owner",
"state": "never"
}
],
"summary": {
"withTwoStep": 0,
"signedIn": 0,
"ownerOff": false,
"lowOnCodes": 0,
"roles": [
{
"role": "owner",
"name": "Owner",
"count": 1
}
]
}
},
"POST /control/sign-in-safety {\"shopId\":\"lisgar\"}": {
"ok": true,
"shopId": "lisgar",
"people": [
{
"email": "owner@example.com",
"found": false,
"twoStep": false,
"codesLeft": null,
"codesMadeAt": null,
"lastSignInAt": null,
"role": "owner",
"roleName": "Owner",
"state": "never"
}
],
"summary": {
"withTwoStep": 0,
"signedIn": 0,
"ownerOff": false,
"lowOnCodes": 0,
"roles": [
{
"role": "owner",
"name": "Owner",
"count": 1
}
]
}
},
"POST /control/sign-in-safety {\"shopId\":\"northline\"}": {
"ok": true,
"shopId": "northline",
"people": [
{
"email": "northline@example.com",
"found": false,
"twoStep": false,
"codesLeft": null,
"codesMadeAt": null,
"lastSignInAt": null,
"role": "owner",
"roleName": "Owner",
"state": "never"
}
],
"summary": {
"withTwoStep": 0,
"signedIn": 0,
"ownerOff": false,
"lowOnCodes": 0,
"roles": [
{
"role": "owner",
"name": "Owner",
"count": 1
}
]
}
},
"POST /control/sign-in-safety {\"shopId\":\"paper-lantern\"}": {
"ok": true,
"shopId": "paper-lantern",
"people": [
{
"email": "lantern@example.com",
"found": false,
"twoStep": false,
"codesLeft": null,
"codesMadeAt": null,
"lastSignInAt": null,
"role": "owner",
"roleName": "Owner",
"state": "never"
}
],
"summary": {
"withTwoStep": 0,
"signedIn": 0,
"ownerOff": false,
"lowOnCodes": 0,
"roles": [
{
"role": "owner",
"name": "Owner",
"count": 1
}
]
}
},
"POST /control/sign-in-safety {\"shopId\":\"paper-wasp\"}": {
"ok": true,
"shopId": "paper-wasp",
"people": [
{
"email": "owner@example.com",
"found": false,
"twoStep": false,
"codesLeft": null,
"codesMadeAt": null,
"lastSignInAt": null,
"role": "owner",
"roleName": "Owner",
"state": "never"
}
],
"summary": {
"withTwoStep": 0,
"signedIn": 0,
"ownerOff": false,
"lowOnCodes": 0,
"roles": [
{
"role": "owner",
"name": "Owner",
"count": 1
}
]
}
},
"POST /control/sign-in-safety {\"shopId\":\"ridgeway-denim\"}": {
"ok": true,
"shopId": "ridgeway-denim",
"people": [
{
"email": "ridgeway-denim@example.com",
"found": false,
"twoStep": false,
"codesLeft": null,
"codesMadeAt": null,
"lastSignInAt": null,
"role": "owner",
"roleName": "Owner",
"state": "never"
}
],
"summary": {
"withTwoStep": 0,
"signedIn": 0,
"ownerOff": false,
"lowOnCodes": 0,
"roles": [
{
"role": "owner",
"name": "Owner",
"count": 1
}
]
}
},
"POST /control/sign-in-safety {\"shopId\":\"small-hours\"}": {
"ok": true,
"shopId": "small-hours",
"people": [
{
"email": "small-hours@example.com",
"found": false,
"twoStep": false,
"codesLeft": null,
"codesMadeAt": null,
"lastSignInAt": null,
"role": "owner",
"roleName": "Owner",
"state": "never"
}
],
"summary": {
"withTwoStep": 0,
"signedIn": 0,
"ownerOff": false,
"lowOnCodes": 0,
"roles": [
{
"role": "owner",
"name": "Owner",
"count": 1
}
]
}
},
"POST /control/sign-in-safety {\"shopId\":\"test-goods\"}": {
"ok": true,
"shopId": "test-goods",
"people": [
{
"email": "admin@example.com",
"found": false,
"twoStep": false,
"codesLeft": null,
"codesMadeAt": null,
"lastSignInAt": null,
"role": "owner",
"roleName": "Owner",
"state": "never"
}
],
"summary": {
"withTwoStep": 0,
"signedIn": 0,
"ownerOff": false,
"lowOnCodes": 0,
"roles": [
{
"role": "owner",
"name": "Owner",
"count": 1
}
]
}
},
"POST /control/site-past {\"shopId\":\"alder-hair\"}": {
"ok": true,
"at": null,
"home": null,
"phone": null,
"past": []
},
"POST /control/site-past {\"shopId\":\"driftwood\"}": {
"ok": true,
"at": null,
"home": null,
"phone": null,
"past": []
},
"POST /control/site-past {\"shopId\":\"fieldnote\"}": {
"ok": true,
"id": "20261216150000",
"at": "2026-12-16T15:00:00.000Z",
"home": "data:image/jpeg;base64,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bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0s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",
"phone": null,
"past": [
{
"id": "20261216150000",
"at": "2026-12-16T15:00:00.000Z",
"website": {
"starter": "juniper-catalogue",
"style": "acid"
},
"src": "data:image/jpeg;base64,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bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0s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"
},
{
"id": "20261104150000",
"at": "2026-11-04T15:00:00.000Z",
"website": {
"starter": "starter-warehouse",
"style": "signal"
},
"src": null
}
]
},
"POST /control/site-past {\"shopId\":\"goldhawk\"}": {
"ok": true,
"at": null,
"home": null,
"phone": null,
"past": []
},
"POST /control/site-past {\"shopId\":\"marchmount\"}": {
"ok": true,
"id": "20261226150000",
"at": "2026-12-26T15:00:00.000Z",
"home": "data:image/jpeg;base64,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",
"phone": null,
"past": [
{
"id": "20261226150000",
"at": "2026-12-26T15:00:00.000Z",
"website": {
"starter": "juniper-slow-season",
"style": "night"
},
"src": "data:image/jpeg;base64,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"
},
{
"id": "20261205150000",
"at": "2026-12-05T15:00:00.000Z",
"website": {
"starter": "juniper-slow-season",
"style": "ochre"
},
"src": null
},
{
"id": "20261107150000",
"at": "2026-11-07T15:00:00.000Z",
"website": {
"starter": "juniper-catalogue",
"style": "acid"
},
"src": null
},
{
"id": "20261009150000",
"at": "2026-10-09T15:00:00.000Z",
"website": {
"starter": "aurel-editorial",
"style": "sand"
},
"src": null
}
]
},
"POST /control/site-past {\"shopId\":\"carlaw\"}": {
"ok": true,
"at": null,
"home": null,
"phone": null,
"past": []
},
"POST /control/site-past {\"shopId\":\"lmb-test-shop\"}": {
"ok": true,
"at": null,
"home": null,
"phone": null,
"past": []
},
"POST /control/site-past {\"shopId\":\"lisgar\"}": {
"ok": true,
"at": null,
"home": null,
"phone": null,
"past": []
},
"POST /control/site-past {\"shopId\":\"northline\"}": {
"ok": true,
"at": null,
"home": null,
"phone": null,
"past": []
},
"POST /control/site-past {\"shopId\":\"paper-lantern\"}": {
"ok": true,
"at": null,
"home": null,
"phone": null,
"past": []
},
"POST /control/site-past {\"shopId\":\"paper-wasp\"}": {
"ok": true,
"at": null,
"home": null,
"phone": null,
"past": []
},
"POST /control/site-past {\"shopId\":\"ridgeway-denim\"}": {
"ok": true,
"at": null,
"home": null,
"phone": null,
"past": []
},
"POST /control/site-past {\"shopId\":\"small-hours\"}": {
"ok": true,
"at": null,
"home": null,
"phone": null,
"past": []
},
"POST /control/site-past {\"shopId\":\"test-goods\"}": {
"ok": true,
"at": null,
"home": null,
"phone": null,
"past": []
},
"POST /control/site-pictures": {
"ok": true,
"pictures": [
{
"shopId": "fieldnote",
"name": "Fieldnote Goods",
"id": "20261216150000",
"at": "2026-12-16T15:00:00.000Z",
"src": "data:image/jpeg;base64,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bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0sn3E9xjSP4bavpZPuLuiJt9YbLTOF+4xpH8NtX0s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"
},
{
"shopId": "marchmount",
"name": "Marchmount Bread",
"id": "20261226150000",
"at": "2026-12-26T15:00:00.000Z",
"src": "data:image/jpeg;base64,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"
}
],
"now": {
"fieldnote": "20261216150000",
"marchmount": "20261226150000"
}
},
"POST /control/support {\"status\":\"open\"}": {
"ok": true,
"tickets": [
{
"id": "7d8fbdcbf23c",
"email": "lou@example.com",
"shopId": "carlaw",
"pressName": "Carlaw Ceramics",
"subject": "My web address stopped working",
"status": "open",
"openedAt": "2026-12-28T15:00:00.000Z",
"updatedAt": "2026-12-28T15:00:00.000Z",
"messages": [
{
"from": "press",
"by": "lou@example.com",
"body": "Since Monday carlawceramics.example shows an error page. The shop's other address still works. Did I break something?",
"at": "2026-12-28T15:00:00.000Z"
}
],
"revision": 1,
"sla": {
"ageHours": 0,
"state": "ok",
"label": "<1h waiting"
}
},
{
"id": "e31ae8f62b6f",
"email": "dee@example.com",
"shopId": "driftwood",
"pressName": "Driftwood Prints",
"subject": "Can I sell prints in two sizes?",
"status": "open",
"openedAt": "2026-12-28T15:00:00.000Z",
"updatedAt": "2026-12-28T15:00:00.000Z",
"messages": [
{
"from": "press",
"by": "dee@example.com",
"body": "Most of my prints come in A4 and A3. Can one print have both sizes with their own stock?",
"at": "2026-12-28T15:00:00.000Z"
}
],
"revision": 1,
"sla": {
"ageHours": 0,
"state": "ok",
"label": "<1h waiting"
}
},
{
"id": "1fdfc99aa263",
"email": "owner@example.com",
"shopId": "lisgar",
"pressName": "Lisgar Beauty",
"subject": "Can I sell one hand cream in two sizes?",
"status": "open",
"openedAt": "2026-12-28T15:00:00.000Z",
"updatedAt": "2026-12-28T15:00:00.000Z",
"messages": [
{
"from": "press",
"by": "owner@example.com",
"body": "We make the same cream in a tin and a tall jar. Can they share one page?",
"at": "2026-12-28T15:00:00.000Z"
}
],
"revision": 1,
"sla": {
"ageHours": 0,
"state": "ok",
"label": "<1h waiting"
}
}
]
},
"POST /control/support/draft {\"id\":\"7d8fbdcbf23c\"}": {
"ok": true,
"draft": "Hi Lou,\n\nYes. Your pages and emails change their words at once. Products you already made stay as they are. Open Settings › Your shop. Find What you sell. You’ll find it under Settings › Your shop.",
"from": [
"I sell something different now. Can I change what my shop sells?",
"Will links to my old shop still work?",
"Can I sell to other shops at lower prices?",
"Where do I put my shop's name, email and address?"
]
},
"POST /control/took-data {\"shopId\":\"alder-hair\"}": {
"ok": true,
"shopId": "alder-hair",
"downloads": [],
"emailed": [],
"unreadable": false,
"took": false
},
"POST /control/took-data {\"shopId\":\"driftwood\"}": {
"ok": true,
"shopId": "driftwood",
"downloads": [],
"emailed": [],
"unreadable": false,
"took": false
},
"POST /control/took-data {\"shopId\":\"fieldnote\"}": {
"ok": true,
"shopId": "fieldnote",
"downloads": [],
"emailed": [],
"unreadable": false,
"took": false
},
"POST /control/took-data {\"shopId\":\"goldhawk\"}": {
"ok": true,
"shopId": "goldhawk",
"downloads": [],
"emailed": [],
"unreadable": false,
"took": false
},
"POST /control/took-data {\"shopId\":\"marchmount\"}": {
"ok": true,
"shopId": "marchmount",
"downloads": [],
"emailed": [],
"unreadable": false,
"took": false
},
"POST /control/took-data {\"shopId\":\"carlaw\"}": {
"ok": true,
"shopId": "carlaw",
"downloads": [],
"emailed": [],
"unreadable": false,
"took": false
},
"POST /control/took-data {\"shopId\":\"lmb-test-shop\"}": {
"ok": true,
"shopId": "lmb-test-shop",
"downloads": [],
"emailed": [],
"unreadable": false,
"took": false
},
"POST /control/took-data {\"shopId\":\"lisgar\"}": {
"ok": true,
"shopId": "lisgar",
"downloads": [],
"emailed": [],
"unreadable": false,
"took": false
},
"POST /control/took-data {\"shopId\":\"northline\"}": {
"ok": true,
"shopId": "northline",
"downloads": [],
"emailed": [],
"unreadable": false,
"took": false
},
"POST /control/took-data {\"shopId\":\"paper-lantern\"}": {
"ok": true,
"shopId": "paper-lantern",
"downloads": [],
"emailed": [],
"unreadable": false,
"took": false
},
"POST /control/took-data {\"shopId\":\"paper-wasp\"}": {
"ok": true,
"shopId": "paper-wasp",
"downloads": [],
"emailed": [],
"unreadable": false,
"took": false
},
"POST /control/took-data {\"shopId\":\"ridgeway-denim\"}": {
"ok": true,
"shopId": "ridgeway-denim",
"downloads": [],
"emailed": [],
"unreadable": false,
"took": false
},
"POST /control/took-data {\"shopId\":\"small-hours\"}": {
"ok": true,
"shopId": "small-hours",
"downloads": [],
"emailed": [],
"unreadable": false,
"took": false
},
"POST /control/took-data {\"shopId\":\"test-goods\"}": {
"ok": true,
"shopId": "test-goods",
"downloads": [],
"emailed": [],
"unreadable": false,
"took": false
},
"POST /control/usage": {
"ok": true,
"month": "2026-12",
"connected": true,
"shops": [
{
"soFarCents": 475,
"monthEndCents": 533,
"shopId": "fieldnote",
"pressName": "Fieldnote Goods",
"measured": true,
"invocations": 156667,
"computeGbSeconds": 9800,
"egressGb": 6.4,
"fileGb": null,
"storageGb": 4.2,
"emails": 612,
"reconciled": false,
"costCents": null,
"updatedAt": "2026-12-28T07:48:00.000Z",
"texts": 0,
"textCents": 0,
"helperCalls": 12,
"helperCents": 18
},
{
"soFarCents": 277,
"monthEndCents": 311,
"shopId": "marchmount",
"pressName": "Marchmount Bread",
"measured": true,
"invocations": 100222,
"computeGbSeconds": 6100,
"egressGb": 3.1,
"fileGb": null,
"storageGb": 2.8,
"emails": 344,
"reconciled": false,
"costCents": null,
"updatedAt": "2026-12-28T07:48:00.000Z",
"texts": 0,
"textCents": 0,
"helperCalls": 41,
"helperCents": 62
},
{
"soFarCents": 176,
"monthEndCents": 198,
"shopId": "carlaw",
"pressName": "Carlaw Ceramics",
"measured": true,
"invocations": 67111,
"computeGbSeconds": 3900,
"egressGb": 2.2,
"fileGb": null,
"storageGb": 1.9,
"emails": 96,
"reconciled": false,
"costCents": null,
"updatedAt": "2026-12-28T07:48:00.000Z",
"texts": 0,
"textCents": 0,
"helperCalls": 0,
"helperCents": 0
},
{
"soFarCents": 54,
"monthEndCents": 61,
"shopId": "lisgar",
"pressName": "Lisgar Beauty",
"measured": true,
"invocations": 20889,
"computeGbSeconds": 1200,
"egressGb": 0.7,
"fileGb": null,
"storageGb": 0.6,
"emails": 21,
"reconciled": false,
"costCents": null,
"updatedAt": "2026-12-28T07:48:00.000Z",
"texts": 0,
"textCents": 0,
"helperCalls": 0,
"helperCents": 0
},
{
"soFarCents": 29,
"monthEndCents": 32,
"shopId": "paper-wasp",
"pressName": "Paper Wasp Goods",
"measured": true,
"invocations": 10667,
"computeGbSeconds": 700,
"egressGb": 0.3,
"fileGb": null,
"storageGb": 0.4,
"emails": 8,
"reconciled": false,
"costCents": null,
"updatedAt": "2026-12-28T07:48:00.000Z",
"texts": 0,
"textCents": 0,
"helperCalls": 0,
"helperCents": 0
},
{
"soFarCents": null,
"monthEndCents": null,
"shopId": "paper-lantern",
"pressName": "Paper Lantern Toys",
"measured": false,
"invocations": null,
"computeGbSeconds": null,
"egressGb": null,
"fileGb": null,
"storageGb": null,
"emails": null,
"reconciled": false,
"costCents": null,
"updatedAt": null,
"texts": 0,
"textCents": 0,
"helperCalls": 0,
"helperCents": 0
}
],
"helperCeilingCents": 5000,
"aiOff": false,
"reconciled": false,
"totals": {
"invocations": 355556,
"computeGbSeconds": 21700,
"egressGb": 12.7,
"fileGb": 0,
"storageGb": 9.9,
"emails": 1081,
"texts": 0,
"textCents": 0,
"helperCalls": 53,
"helperCents": 80,
"costCents": 0,
"soFarCents": 1011,
"monthEndCents": 1135
}
},
"POST /control/ways {\"shopId\":\"alder-hair\"}": {
"ok": true,
"shopId": "alder-hair",
"ways": [
{
"id": "events",
"label": "Events & tickets",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "classes",
"label": "Classes & workshops",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "digital",
"label": "Digital goods",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "giving",
"label": "Donations & tips",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "memberships",
"label": "Memberships & subscriptions",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "rentals",
"label": "Rentals",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
}
]
},
"POST /control/ways {\"shopId\":\"driftwood\"}": {
"ok": true,
"shopId": "driftwood",
"ways": [
{
"id": "events",
"label": "Events & tickets",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "classes",
"label": "Classes & workshops",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "digital",
"label": "Digital goods",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "giving",
"label": "Donations & tips",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "memberships",
"label": "Memberships & subscriptions",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "rentals",
"label": "Rentals",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
}
]
},
"POST /control/ways {\"shopId\":\"fieldnote\"}": {
"ok": true,
"shopId": "fieldnote",
"ways": [
{
"id": "events",
"label": "Events & tickets",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "classes",
"label": "Classes & workshops",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "digital",
"label": "Digital goods",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "giving",
"label": "Donations & tips",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "memberships",
"label": "Memberships & subscriptions",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "rentals",
"label": "Rentals",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
}
]
},
"POST /control/ways {\"shopId\":\"goldhawk\"}": {
"ok": true,
"shopId": "goldhawk",
"ways": [
{
"id": "events",
"label": "Events & tickets",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "classes",
"label": "Classes & workshops",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "digital",
"label": "Digital goods",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "giving",
"label": "Donations & tips",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "memberships",
"label": "Memberships & subscriptions",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "rentals",
"label": "Rentals",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
}
]
},
"POST /control/ways {\"shopId\":\"marchmount\"}": {
"ok": true,
"shopId": "marchmount",
"ways": [
{
"id": "events",
"label": "Events & tickets",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "classes",
"label": "Classes & workshops",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "digital",
"label": "Digital goods",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "giving",
"label": "Donations & tips",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "memberships",
"label": "Memberships & subscriptions",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "rentals",
"label": "Rentals",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
}
]
},
"POST /control/ways {\"shopId\":\"carlaw\"}": {
"ok": true,
"shopId": "carlaw",
"ways": [
{
"id": "events",
"label": "Events & tickets",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "classes",
"label": "Classes & workshops",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "digital",
"label": "Digital goods",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "giving",
"label": "Donations & tips",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "memberships",
"label": "Memberships & subscriptions",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "rentals",
"label": "Rentals",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
}
]
},
"POST /control/ways {\"shopId\":\"lmb-test-shop\"}": {
"ok": true,
"shopId": "lmb-test-shop",
"ways": [
{
"id": "events",
"label": "Events & tickets",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "classes",
"label": "Classes & workshops",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "digital",
"label": "Digital goods",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "giving",
"label": "Donations & tips",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "memberships",
"label": "Memberships & subscriptions",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "rentals",
"label": "Rentals",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
}
]
},
"POST /control/ways {\"shopId\":\"lisgar\"}": {
"ok": true,
"shopId": "lisgar",
"ways": [
{
"id": "events",
"label": "Events & tickets",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "classes",
"label": "Classes & workshops",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "digital",
"label": "Digital goods",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "giving",
"label": "Donations & tips",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "memberships",
"label": "Memberships & subscriptions",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "rentals",
"label": "Rentals",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
}
]
},
"POST /control/ways {\"shopId\":\"northline\"}": {
"ok": true,
"shopId": "northline",
"ways": [
{
"id": "events",
"label": "Events & tickets",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "classes",
"label": "Classes & workshops",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "digital",
"label": "Digital goods",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "giving",
"label": "Donations & tips",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "memberships",
"label": "Memberships & subscriptions",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "rentals",
"label": "Rentals",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
}
]
},
"POST /control/ways {\"shopId\":\"paper-lantern\"}": {
"ok": true,
"shopId": "paper-lantern",
"ways": [
{
"id": "events",
"label": "Events & tickets",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "classes",
"label": "Classes & workshops",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "digital",
"label": "Digital goods",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "giving",
"label": "Donations & tips",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "memberships",
"label": "Memberships & subscriptions",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "rentals",
"label": "Rentals",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
}
]
},
"POST /control/ways {\"shopId\":\"paper-wasp\"}": {
"ok": true,
"shopId": "paper-wasp",
"ways": [
{
"id": "events",
"label": "Events & tickets",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "classes",
"label": "Classes & workshops",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "digital",
"label": "Digital goods",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "giving",
"label": "Donations & tips",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "memberships",
"label": "Memberships & subscriptions",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "rentals",
"label": "Rentals",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
}
]
},
"POST /control/ways {\"shopId\":\"ridgeway-denim\"}": {
"ok": true,
"shopId": "ridgeway-denim",
"ways": [
{
"id": "events",
"label": "Events & tickets",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "classes",
"label": "Classes & workshops",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "digital",
"label": "Digital goods",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "giving",
"label": "Donations & tips",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "memberships",
"label": "Memberships & subscriptions",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "rentals",
"label": "Rentals",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
}
]
},
"POST /control/ways {\"shopId\":\"small-hours\"}": {
"ok": true,
"shopId": "small-hours",
"ways": [
{
"id": "events",
"label": "Events & tickets",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "classes",
"label": "Classes & workshops",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "digital",
"label": "Digital goods",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "giving",
"label": "Donations & tips",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "memberships",
"label": "Memberships & subscriptions",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "rentals",
"label": "Rentals",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
}
]
},
"POST /control/ways {\"shopId\":\"test-goods\"}": {
"ok": true,
"shopId": "test-goods",
"ways": [
{
"id": "events",
"label": "Events & tickets",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "classes",
"label": "Classes & workshops",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "digital",
"label": "Digital goods",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "giving",
"label": "Donations & tips",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "memberships",
"label": "Memberships & subscriptions",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
},
{
"id": "rentals",
"label": "Rentals",
"built": true,
"on": false,
"ownerOn": false,
"asked": false,
"changedAt": null,
"changedBy": null,
"use": null
}
]
},
"POST /control/week {\"back\":-1}": {
"ok": true,
"from": "2026-12-28",
"to": "2027-01-03",
"back": -1,
"canGoBack": true,
"orders": 15,
"before": 104,
"totals": {
"CAD": 95500
},
"sold": 6,
"bars": [
32,
38,
46,
51,
60,
66,
79,
104,
15
],
"best": false,
"whole": false,
"top": {
"shopId": "northline",
"name": "Northline Outfitters",
"website": {
"starter": "starter-expedition",
"style": "harbour"
},
"orders": 5
},
"moments": [
{
"id": "driftwood/opened/1",
"kind": "opened",
"shopId": "driftwood",
"name": "Driftwood Prints",
"website": null,
"at": "2026-12-28T15:00:00.000Z",
"title": "Open",
"story": "Driftwood Prints opened on Monday.",
"tint": "sky",
"sentAt": null
}
],
"shops": 12
},
"POST /control/week {\"back\":0}": {
"ok": true,
"from": "2026-12-21",
"to": "2026-12-27",
"back": 0,
"canGoBack": true,
"orders": 104,
"before": 79,
"totals": {
"CAD": 846750
},
"sold": 8,
"bars": [
28,
32,
38,
46,
51,
60,
66,
79,
104
],
"best": true,
"whole": false,
"top": {
"shopId": "northline",
"name": "Northline Outfitters",
"website": {
"starter": "starter-expedition",
"style": "harbour"
},
"orders": 31
},
"moments": [
{
"id": "goldhawk/first/1",
"kind": "first",
"shopId": "goldhawk",
"name": "Goldhawk Upholstery",
"website": {
"starter": "starter-commission",
"style": "cedar"
},
"at": "2026-12-27",
"title": "First sale",
"story": "Sunday brought the first order, 10 days after opening.",
"tint": "lilac",
"sentAt": null
},
{
"id": "lisgar/first/1",
"kind": "first",
"shopId": "lisgar",
"name": "Lisgar Beauty",
"website": {
"starter": "starter-ritual",
"style": "apricot"
},
"at": "2026-12-26",
"title": "First sale",
"story": "Saturday brought the first order, 7 days after opening.",
"tint": "lilac",
"sentAt": null
},
{
"id": "fieldnote/orders/100",
"kind": "orders",
"shopId": "fieldnote",
"name": "Fieldnote Goods",
"website": {
"starter": "starter-warehouse",
"style": "signal"
},
"at": "2026-12-27",
"title": "100 orders",
"story": "The 100th order came in on Sunday.",
"tint": "apricot",
"n": 100,
"sentAt": null
},
{
"id": "marchmount/orders/50",
"kind": "orders",
"shopId": "marchmount",
"name": "Marchmount Bread",
"website": {
"starter": "starter-larder",
"style": "harvest"
},
"at": "2026-12-21",
"title": "50 orders",
"story": "The 50th order came in on Monday.",
"tint": "apricot",
"n": 50,
"sentAt": null
},
{
"id": "northline/best/2026-12-21",
"kind": "best",
"shopId": "northline",
"name": "Northline Outfitters",
"website": {
"starter": "starter-expedition",
"style": "harbour"
},
"at": "2026-12-27",
"title": "Best week so far",
"story": "31 orders, more than any week before.",
"tint": "mint",
"n": 31,
"sentAt": null
},
{
"id": "alder-hair/best/2026-12-21",
"kind": "best",
"shopId": "alder-hair",
"name": "Alder Hair Room",
"website": {
"starter": "starter-salon",
"style": "sage"
},
"at": "2026-12-27",
"title": "Best week so far",
"story": "19 orders, more than any week before.",
"tint": "mint",
"n": 19,
"sentAt": null
},
{
"id": "ridgeway-denim/best/2026-12-21",
"kind": "best",
"shopId": "ridgeway-denim",
"name": "Ridgeway Denim",
"website": {
"starter": "starter-wardrobe",
"style": "bone"
},
"at": "2026-12-27",
"title": "Best week so far",
"story": "14 orders, more than any week before.",
"tint": "mint",
"n": 14,
"sentAt": null
},
{
"id": "small-hours/best/2026-12-21",
"kind": "best",
"shopId": "small-hours",
"name": "Small Hours Prints",
"website": {
"starter": "starter-gallery",
"style": "linen"
},
"at": "2026-12-27",
"title": "Best week so far",
"story": "10 orders, more than any week before.",
"tint": "mint",
"n": 10,
"sentAt": null
}
],
"shops": 12
},
"POST /control/week {\"back\":1}": {
"ok": true,
"from": "2026-12-14",
"to": "2026-12-20",
"back": 1,
"canGoBack": true,
"orders": 79,
"before": 66,
"totals": {
"CAD": 626300
},
"sold": 7,
"bars": [
21,
28,
32,
38,
46,
51,
60,
66,
79
],
"best": true,
"whole": false,
"top": {
"shopId": "northline",
"name": "Northline Outfitters",
"website": {
"starter": "starter-expedition",
"style": "harbour"
},
"orders": 25
},
"moments": [
{
"id": "ridgeway-denim/orders/50",
"kind": "orders",
"shopId": "ridgeway-denim",
"name": "Ridgeway Denim",
"website": {
"starter": "starter-wardrobe",
"style": "bone"
},
"at": "2026-12-18",
"title": "50 orders",
"story": "The 50th order came in on Friday.",
"tint": "apricot",
"n": 50,
"sentAt": null
},
{
"id": "northline/best/2026-12-14",
"kind": "best",
"shopId": "northline",
"name": "Northline Outfitters",
"website": {
"starter": "starter-expedition",
"style": "harbour"
},
"at": "2026-12-20",
"title": "Best week so far",
"story": "25 orders, more than any week before.",
"tint": "mint",
"n": 25,
"sentAt": null
},
{
"id": "alder-hair/best/2026-12-14",
"kind": "best",
"shopId": "alder-hair",
"name": "Alder Hair Room",
"website": {
"starter": "starter-salon",
"style": "sage"
},
"at": "2026-12-20",
"title": "Best week so far",
"story": "15 orders, more than any week before.",
"tint": "mint",
"n": 15,
"sentAt": null
},
{
"id": "marchmount/best/2026-12-14",
"kind": "best",
"shopId": "marchmount",
"name": "Marchmount Bread",
"website": {
"starter": "starter-larder",
"style": "harvest"
},
"at": "2026-12-20",
"title": "Best week so far",
"story": "10 orders, more than any week before.",
"tint": "mint",
"n": 10,
"sentAt": null
},
{
"id": "goldhawk/opened/1",
"kind": "opened",
"shopId": "goldhawk",
"name": "Goldhawk Upholstery",
"website": {
"starter": "starter-commission",
"style": "cedar"
},
"at": "2026-12-17T15:00:00.000Z",
"title": "Open",
"story": "Goldhawk Upholstery opened on Thursday.",
"tint": "sky",
"sentAt": null
},
{
"id": "lisgar/opened/1",
"kind": "opened",
"shopId": "lisgar",
"name": "Lisgar Beauty",
"website": {
"starter": "starter-ritual",
"style": "apricot"
},
"at": "2026-12-19T15:00:00.000Z",
"title": "Open",
"story": "Lisgar Beauty opened on Saturday.",
"tint": "sky",
"sentAt": null
},
{
"id": "paper-wasp/opened/1",
"kind": "opened",
"shopId": "paper-wasp",
"name": "Paper Wasp Goods",
"website": {
"starter": "juniper-catalogue",
"style": "acid"
},
"at": "2026-12-17T15:00:00.000Z",
"title": "Open",
"story": "Paper Wasp Goods opened on Thursday.",
"tint": "sky",
"sentAt": null
}
],
"shops": 12
},
"POST /control/week {\"back\":2}": {
"ok": true,
"from": "2026-12-07",
"to": "2026-12-13",
"back": 2,
"canGoBack": true,
"orders": 66,
"before": 60,
"totals": {
"CAD": 512500
},
"sold": 7,
"bars": [
20,
21,
28,
32,
38,
46,
51,
60,
66
],
"best": true,
"whole": false,
"top": {
"shopId": "northline",
"name": "Northline Outfitters",
"website": {
"starter": "starter-expedition",
"style": "harbour"
},
"orders": 21
},
"moments": [
{
"id": "fieldnote/best/2026-12-07",
"kind": "best",
"shopId": "fieldnote",
"name": "Fieldnote Goods",
"website": {
"starter": "starter-warehouse",
"style": "signal"
},
"at": "2026-12-13",
"title": "Best week so far",
"story": "7 orders, more than any week before.",
"tint": "mint",
"n": 7,
"sentAt": null
},
{
"id": "small-hours/best/2026-12-07",
"kind": "best",
"shopId": "small-hours",
"name": "Small Hours Prints",
"website": {
"starter": "starter-gallery",
"style": "linen"
},
"at": "2026-12-13",
"title": "Best week so far",
"story": "6 orders, more than any week before.",
"tint": "mint",
"n": 6,
"sentAt": null
}
],
"shops": 12
},
"POST /control/week {\"back\":3}": {
"ok": true,
"from": "2026-11-30",
"to": "2026-12-06",
"back": 3,
"canGoBack": true,
"orders": 60,
"before": 51,
"totals": {
"CAD": 500000
},
"sold": 6,
"bars": [
20,
21,
28,
32,
38,
46,
51,
60
],
"best": true,
"whole": false,
"top": {
"shopId": "northline",
"name": "Northline Outfitters",
"website": {
"starter": "starter-expedition",
"style": "harbour"
},
"orders": 22
},
"moments": [
{
"id": "small-hours/orders/10",
"kind": "orders",
"shopId": "small-hours",
"name": "Small Hours Prints",
"website": {
"starter": "starter-gallery",
"style": "linen"
},
"at": "2026-12-05",
"title": "10 orders",
"story": "The 10th order came in on Saturday.",
"tint": "apricot",
"n": 10,
"sentAt": null
},
{
"id": "northline/best/2026-11-30",
"kind": "best",
"shopId": "northline",
"name": "Northline Outfitters",
"website": {
"starter": "starter-expedition",
"style": "harbour"
},
"at": "2026-12-06",
"title": "Best week so far",
"story": "22 orders, more than any week before.",
"tint": "mint",
"n": 22,
"sentAt": null
},
{
"id": "alder-hair/best/2026-11-30",
"kind": "best",
"shopId": "alder-hair",
"name": "Alder Hair Room",
"website": {
"starter": "starter-salon",
"style": "sage"
},
"at": "2026-12-06",
"title": "Best week so far",
"story": "13 orders, more than any week before.",
"tint": "mint",
"n": 13,
"sentAt": null
},
{
"id": "ridgeway-denim/best/2026-11-30",
"kind": "best",
"shopId": "ridgeway-denim",
"name": "Ridgeway Denim",
"website": {
"starter": "starter-wardrobe",
"style": "bone"
},
"at": "2026-12-06",
"title": "Best week so far",
"story": "9 orders, more than any week before.",
"tint": "mint",
"n": 9,
"sentAt": null
},
{
"id": "fieldnote/best/2026-11-30",
"kind": "best",
"shopId": "fieldnote",
"name": "Fieldnote Goods",
"website": {
"starter": "starter-warehouse",
"style": "signal"
},
"at": "2026-12-06",
"title": "Best week so far",
"story": "6 orders, more than any week before.",
"tint": "mint",
"n": 6,
"sentAt": null
}
],
"shops": 12
},
"POST /control/week {\"back\":4}": {
"ok": true,
"from": "2026-11-23",
"to": "2026-11-29",
"back": 4,
"canGoBack": true,
"orders": 51,
"before": 46,
"totals": {
"CAD": 416700
},
"sold": 6,
"bars": [
20,
21,
28,
32,
38,
46,
51
],
"best": true,
"whole": false,
"top": {
"shopId": "northline",
"name": "Northline Outfitters",
"website": {
"starter": "starter-expedition",
"style": "harbour"
},
"orders": 18
},
"moments": [
{
"id": "northline/best/2026-11-23",
"kind": "best",
"shopId": "northline",
"name": "Northline Outfitters",
"website": {
"starter": "starter-expedition",
"style": "harbour"
},
"at": "2026-11-29",
"title": "Best week so far",
"story": "18 orders, more than any week before.",
"tint": "mint",
"n": 18,
"sentAt": null
},
{
"id": "ridgeway-denim/best/2026-11-23",
"kind": "best",
"shopId": "ridgeway-denim",
"name": "Ridgeway Denim",
"website": {
"starter": "starter-wardrobe",
"style": "bone"
},
"at": "2026-11-29",
"title": "Best week so far",
"story": "7 orders, more than any week before.",
"tint": "mint",
"n": 7,
"sentAt": null
},
{
"id": "marchmount/best/2026-11-23",
"kind": "best",
"shopId": "marchmount",
"name": "Marchmount Bread",
"website": {
"starter": "starter-larder",
"style": "harvest"
},
"at": "2026-11-29",
"title": "Best week so far",
"story": "6 orders, more than any week before.",
"tint": "mint",
"n": 6,
"sentAt": null
}
],
"shops": 12
},
"POST /control/week {\"back\":5}": {
"ok": true,
"from": "2026-11-16",
"to": "2026-11-22",
"back": 5,
"canGoBack": true,
"orders": 46,
"before": 38,
"totals": {
"CAD": 362700
},
"sold": 6,
"bars": [
20,
21,
28,
32,
38,
46
],
"best": true,
"whole": false,
"top": {
"shopId": "northline",
"name": "Northline Outfitters",
"website": {
"starter": "starter-expedition",
"style": "harbour"
},
"orders": 16
},
"moments": [
{
"id": "carlaw/first/1",
"kind": "first",
"shopId": "carlaw",
"name": "Carlaw Ceramics",
"website": {
"starter": "starter-homeware",
"style": "wine"
},
"at": "2026-11-21",
"title": "First sale",
"story": "Saturday brought the first order, 36 days after opening.",
"tint": "lilac",
"sentAt": null
},
{
"id": "small-hours/first/1",
"kind": "first",
"shopId": "small-hours",
"name": "Small Hours Prints",
"website": {
"starter": "starter-gallery",
"style": "linen"
},
"at": "2026-11-16",
"title": "First sale",
"story": "Monday brought the first order, 1 day after opening.",
"tint": "lilac",
"sentAt": null
},
{
"id": "alder-hair/orders/100",
"kind": "orders",
"shopId": "alder-hair",
"name": "Alder Hair Room",
"website": {
"starter": "starter-salon",
"style": "sage"
},
"at": "2026-11-21",
"title": "100 orders",
"story": "The 100th order came in on Saturday.",
"tint": "apricot",
"n": 100,
"sentAt": null
},
{
"id": "marchmount/best/2026-11-16",
"kind": "best",
"shopId": "marchmount",
"name": "Marchmount Bread",
"website": {
"starter": "starter-larder",
"style": "harvest"
},
"at": "2026-11-22",
"title": "Best week so far",
"story": "5 orders, more than any week before.",
"tint": "mint",
"n": 5,
"sentAt": null
}
],
"shops": 12
},
"POST /control/week {\"back\":6}": {
"ok": true,
"from": "2026-11-09",
"to": "2026-11-15",
"back": 6,
"canGoBack": true,
"orders": 38,
"before": 32,
"totals": {
"CAD": 343800
},
"sold": 5,
"bars": [
20,
21,
28,
32,
38
],
"best": true,
"whole": false,
"top": {
"shopId": "northline",
"name": "Northline Outfitters",
"website": {
"starter": "starter-expedition",
"style": "harbour"
},
"orders": 17
},
"moments": [
{
"id": "fieldnote/first/1",
"kind": "first",
"shopId": "fieldnote",
"name": "Fieldnote Goods",
"website": {
"starter": "starter-warehouse",
"style": "signal"
},
"at": "2026-11-15",
"title": "First sale",
"story": "Sunday brought the first order, 13 days after opening.",
"tint": "lilac",
"sentAt": null
},
{
"id": "northline/orders/100",
"kind": "orders",
"shopId": "northline",
"name": "Northline Outfitters",
"website": {
"starter": "starter-expedition",
"style": "harbour"
},
"at": "2026-11-12",
"title": "100 orders",
"story": "The 100th order came in on Thursday.",
"tint": "apricot",
"n": 100,
"sentAt": null
},
{
"id": "ridgeway-denim/orders/10",
"kind": "orders",
"shopId": "ridgeway-denim",
"name": "Ridgeway Denim",
"website": {
"starter": "starter-wardrobe",
"style": "bone"
},
"at": "2026-11-12",
"title": "10 orders",
"story": "The 10th order came in on Thursday.",
"tint": "apricot",
"n": 10,
"sentAt": null
},
{
"id": "small-hours/opened/1",
"kind": "opened",
"shopId": "small-hours",
"name": "Small Hours Prints",
"website": {
"starter": "starter-gallery",
"style": "linen"
},
"at": "2026-11-15T15:00:00.000Z",
"title": "Open",
"story": "Small Hours Prints opened on Sunday.",
"tint": "sky",
"sentAt": null
}
],
"shops": 12
},
"POST /control/week {\"back\":7}": {
"ok": true,
"from": "2026-11-02",
"to": "2026-11-08",
"back": 7,
"canGoBack": true,
"orders": 32,
"before": 28,
"totals": {
"CAD": 276200
},
"sold": 4,
"bars": [
20,
21,
28,
32
],
"best": true,
"whole": false,
"top": {
"shopId": "northline",
"name": "Northline Outfitters",
"website": {
"starter": "starter-expedition",
"style": "harbour"
},
"orders": 13
},
"moments": [
{
"id": "marchmount/orders/10",
"kind": "orders",
"shopId": "marchmount",
"name": "Marchmount Bread",
"website": {
"starter": "starter-larder",
"style": "harvest"
},
"at": "2026-11-08",
"title": "10 orders",
"story": "The 10th order came in on Sunday.",
"tint": "apricot",
"n": 10,
"sentAt": null
},
{
"id": "alder-hair/best/2026-11-02",
"kind": "best",
"shopId": "alder-hair",
"name": "Alder Hair Room",
"website": {
"starter": "starter-salon",
"style": "sage"
},
"at": "2026-11-08",
"title": "Best week so far",
"story": "11 orders, more than any week before.",
"tint": "mint",
"n": 11,
"sentAt": null
},
{
"id": "fieldnote/opened/1",
"kind": "opened",
"shopId": "fieldnote",
"name": "Fieldnote Goods",
"website": {
"starter": "starter-warehouse",
"style": "signal"
},
"at": "2026-11-02T15:00:00.000Z",
"title": "Open",
"story": "Fieldnote Goods opened on Monday.",
"tint": "sky",
"sentAt": null
}
],
"shops": 12
},
"POST /control/week {\"back\":8}": {
"ok": true,
"from": "2026-10-26",
"to": "2026-11-01",
"back": 8,
"canGoBack": false,
"orders": 28,
"before": 21,
"totals": {
"CAD": 249500
},
"sold": 4,
"bars": [
20,
21,
28
],
"best": true,
"whole": false,
"top": {
"shopId": "northline",
"name": "Northline Outfitters",
"website": {
"starter": "starter-expedition",
"style": "harbour"
},
"orders": 13
},
"moments": [
{
"id": "ridgeway-denim/first/1",
"kind": "first",
"shopId": "ridgeway-denim",
"name": "Ridgeway Denim",
"website": {
"starter": "starter-wardrobe",
"style": "bone"
},
"at": "2026-10-26",
"title": "First sale",
"story": "Monday brought the first order, 4 days after opening.",
"tint": "lilac",
"sentAt": null
},
{
"id": "northline/best/2026-10-26",
"kind": "best",
"shopId": "northline",
"name": "Northline Outfitters",
"website": {
"starter": "starter-expedition",
"style": "harbour"
},
"at": "2026-11-01",
"title": "Best week so far",
"story": "13 orders, more than any week before.",
"tint": "mint",
"n": 13,
"sentAt": null
}
],
"shops": 12
}
}
};
