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
"applog",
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
"scope": "all",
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
"id": "applog",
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
},
{
"id": "butter",
"name": "Butter and cobalt"
},
{
"id": "lilac",
"name": "Lilac and moss"
},
{
"id": "sky",
"name": "Sky and tomato"
},
{
"id": "peach",
"name": "Peach and teal"
},
{
"id": "pistachio",
"name": "Pistachio and plum"
},
{
"id": "rose",
"name": "Rose and wine"
},
{
"id": "oat",
"name": "Oat"
},
{
"id": "fog",
"name": "Fog"
},
{
"id": "garden",
"name": "Mint and pink"
},
{
"id": "pine",
"name": "Pine and gold"
},
{
"id": "aubergine",
"name": "Aubergine and coral"
},
{
"id": "nightsky",
"name": "Midnight and sky"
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
},
{
"id": "butter",
"name": "Butter and cobalt"
},
{
"id": "lilac",
"name": "Lilac and moss"
},
{
"id": "sky",
"name": "Sky and tomato"
},
{
"id": "peach",
"name": "Peach and teal"
},
{
"id": "pistachio",
"name": "Pistachio and plum"
},
{
"id": "rose",
"name": "Rose and wine"
},
{
"id": "oat",
"name": "Oat"
},
{
"id": "fog",
"name": "Fog"
},
{
"id": "garden",
"name": "Mint and pink"
},
{
"id": "pine",
"name": "Pine and gold"
},
{
"id": "aubergine",
"name": "Aubergine and coral"
},
{
"id": "nightsky",
"name": "Midnight and sky"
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
},
{
"id": "butter",
"name": "Butter and cobalt"
},
{
"id": "lilac",
"name": "Lilac and moss"
},
{
"id": "sky",
"name": "Sky and tomato"
},
{
"id": "peach",
"name": "Peach and teal"
},
{
"id": "pistachio",
"name": "Pistachio and plum"
},
{
"id": "rose",
"name": "Rose and wine"
},
{
"id": "oat",
"name": "Oat"
},
{
"id": "fog",
"name": "Fog"
},
{
"id": "garden",
"name": "Mint and pink"
},
{
"id": "pine",
"name": "Pine and gold"
},
{
"id": "aubergine",
"name": "Aubergine and coral"
},
{
"id": "nightsky",
"name": "Midnight and sky"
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
},
{
"id": "butter",
"name": "Butter and cobalt"
},
{
"id": "lilac",
"name": "Lilac and moss"
},
{
"id": "sky",
"name": "Sky and tomato"
},
{
"id": "peach",
"name": "Peach and teal"
},
{
"id": "pistachio",
"name": "Pistachio and plum"
},
{
"id": "rose",
"name": "Rose and wine"
},
{
"id": "oat",
"name": "Oat"
},
{
"id": "fog",
"name": "Fog"
},
{
"id": "garden",
"name": "Mint and pink"
},
{
"id": "pine",
"name": "Pine and gold"
},
{
"id": "aubergine",
"name": "Aubergine and coral"
},
{
"id": "nightsky",
"name": "Midnight and sky"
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
},
{
"id": "butter",
"name": "Butter and cobalt"
},
{
"id": "lilac",
"name": "Lilac and moss"
},
{
"id": "sky",
"name": "Sky and tomato"
},
{
"id": "peach",
"name": "Peach and teal"
},
{
"id": "pistachio",
"name": "Pistachio and plum"
},
{
"id": "rose",
"name": "Rose and wine"
},
{
"id": "oat",
"name": "Oat"
},
{
"id": "fog",
"name": "Fog"
},
{
"id": "garden",
"name": "Mint and pink"
},
{
"id": "pine",
"name": "Pine and gold"
},
{
"id": "aubergine",
"name": "Aubergine and coral"
},
{
"id": "nightsky",
"name": "Midnight and sky"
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
},
{
"id": "butter",
"name": "Butter and cobalt"
},
{
"id": "lilac",
"name": "Lilac and moss"
},
{
"id": "sky",
"name": "Sky and tomato"
},
{
"id": "peach",
"name": "Peach and teal"
},
{
"id": "pistachio",
"name": "Pistachio and plum"
},
{
"id": "rose",
"name": "Rose and wine"
},
{
"id": "oat",
"name": "Oat"
},
{
"id": "fog",
"name": "Fog"
},
{
"id": "garden",
"name": "Mint and pink"
},
{
"id": "pine",
"name": "Pine and gold"
},
{
"id": "aubergine",
"name": "Aubergine and coral"
},
{
"id": "nightsky",
"name": "Midnight and sky"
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
},
{
"id": "butter",
"name": "Butter and cobalt"
},
{
"id": "lilac",
"name": "Lilac and moss"
},
{
"id": "sky",
"name": "Sky and tomato"
},
{
"id": "peach",
"name": "Peach and teal"
},
{
"id": "pistachio",
"name": "Pistachio and plum"
},
{
"id": "rose",
"name": "Rose and wine"
},
{
"id": "oat",
"name": "Oat"
},
{
"id": "fog",
"name": "Fog"
},
{
"id": "garden",
"name": "Mint and pink"
},
{
"id": "pine",
"name": "Pine and gold"
},
{
"id": "aubergine",
"name": "Aubergine and coral"
},
{
"id": "nightsky",
"name": "Midnight and sky"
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
},
{
"id": "butter",
"name": "Butter and cobalt"
},
{
"id": "lilac",
"name": "Lilac and moss"
},
{
"id": "sky",
"name": "Sky and tomato"
},
{
"id": "peach",
"name": "Peach and teal"
},
{
"id": "pistachio",
"name": "Pistachio and plum"
},
{
"id": "rose",
"name": "Rose and wine"
},
{
"id": "oat",
"name": "Oat"
},
{
"id": "fog",
"name": "Fog"
},
{
"id": "garden",
"name": "Mint and pink"
},
{
"id": "pine",
"name": "Pine and gold"
},
{
"id": "aubergine",
"name": "Aubergine and coral"
},
{
"id": "nightsky",
"name": "Midnight and sky"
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
},
{
"id": "butter",
"name": "Butter and cobalt"
},
{
"id": "lilac",
"name": "Lilac and moss"
},
{
"id": "sky",
"name": "Sky and tomato"
},
{
"id": "peach",
"name": "Peach and teal"
},
{
"id": "pistachio",
"name": "Pistachio and plum"
},
{
"id": "rose",
"name": "Rose and wine"
},
{
"id": "oat",
"name": "Oat"
},
{
"id": "fog",
"name": "Fog"
},
{
"id": "garden",
"name": "Mint and pink"
},
{
"id": "pine",
"name": "Pine and gold"
},
{
"id": "aubergine",
"name": "Aubergine and coral"
},
{
"id": "nightsky",
"name": "Midnight and sky"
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
"invited": false,
"blocked": false
},
{
"email": "tees@example.com",
"name": "Jo",
"press": "Ink & Thread",
"plan": "shop",
"joinedAt": "2026-10-27T19:30:00Z",
"invited": false,
"blocked": false
},
{
"email": "chapbooks@example.com",
"name": "Cy",
"press": "Clover Records",
"plan": "both",
"joinedAt": "2026-10-26T09:30:00Z",
"invited": true,
"blocked": false
},
{
"email": "comics@example.com",
"name": "Marco",
"press": "Gutter Comics",
"plan": "both",
"joinedAt": "2026-10-25T10:05:00Z",
"invited": false,
"blocked": false
},
{
"email": "poems@example.com",
"name": "Priya",
"press": "Small Hours Poetry",
"plan": "shop",
"joinedAt": "2026-10-23T16:45:00Z",
"invited": false,
"blocked": false
},
{
"email": "linocut@example.com",
"name": "Lou",
"press": "Linocut Lane",
"plan": "both",
"joinedAt": "2026-10-21T11:20:00Z",
"invited": false,
"blocked": false
},
{
"email": "riso@example.com",
"name": "Rae",
"press": "Riso Rabbit",
"plan": "shop",
"joinedAt": "2026-10-20T15:00:00Z",
"invited": false,
"blocked": false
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
"home": "data:image/jpeg;base64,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TvRQ+Y++73pYbdT5M1dFtHeih8x993vQYTQg31A9bj70sY26nyZxjlRjc2LCJCPBcZgPVq/eudL9Q41lXBcwtp24pRCdtNpaoCR7NHStfxSOAVT82GTv1P8A2mb411MNjKdKkoNPccLFUp160qi6z86Iv0X82GTv1P8A2mb40+bDJ36n/tM3xqfpGlyf53lfZJ80fnRF+i/mwyd+p/7TN8afNhk79T/2mb406Rpcn+d42SfNH50Rfov5sMnfqf8AtM3xp82GTv1P/aZvjTpGlyf53jZJ80fnRF+i/mwyd+p/7TN8afNhk79T/wBpm+NOkaXJ/neNknzR+dEX6L+bDJ36n/tM3xp82GTv1P8A2mb406Rpcn+d42SfNH50Rfov5sMnfqf+0zfGnzYZO/U/9pm+NOkaXJ/neNknzR+dEX6L+bDJ36n/ALTN8afNhk79T/2mb406Rpcn+d42SfNH50Rfov5sMnfqf+0zfGnzYZO/U/8AaZvjTpGlyf53jZJ80fnRF+i/mwyd+p/7TN8afNhk79T/ANpm+NOkaXJ/neNknzR+dEX6L+bDJ36n/tM3xp82GTv1P/aZvjTpGlyf53jZJ80fnRfpeocYHFh8cKH82GTv1P8A2mb41tE1JBUG8sYceO4ri6ZW2xjq9zV+Pxt6F/Ap4dvPvTKLvpWee+6PcvvfSs8990e5W/euj8z94+9O9dH5n7x964ew47/t836HR19Ds+SKjvpWee+6PcnfSs8990e5W/euj8z94+9O9dH5n7x96bDjv+3zfoNfQ7Pkio76Vnnvuj3J30rPPfdHuVv3ro/M/ePvTvXR+Z+8femw47/t836DX0Oz5IqO+lZ577o9yd9Kzz33R7lb966PzP3j70710fmfvH3psOO/7fN+g19Ds+SNde5z3ue43c43J6V8Wx966PzP3j70710fmfvH3qB6HxD3uS8/Q32ynyZriLY+9dH5n7x96d66PzP3j71joavzXn6DbKfJmuItj710fmfvH3p3ro/M/ePvToavzXn6DbKfJmuItj710fmfvH3p3ro/M/ePvToavzXn6DbKfJmuItj710fmfvH3p3ro/M/ePvToavzXn6DbKfJmuItj710fmfvH3p3ro/M/ePvToavzXn6DbKfJmuKbTU7zSyT22A9nOrYYZRg31P3j71KDWtaGgANHMFawmip0556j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",
"phone": null,
"past": [
{
"id": "20261216150000",
"at": "2026-12-16T15:00:00.000Z",
"website": {
"starter": "juniper-catalogue",
"style": "acid"
},
"src": "data:image/jpeg;base64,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TvRQ+Y++73pYbdT5M1dFtHeih8x993vQYTQg31A9bj70sY26nyZxjlRjc2LCJCPBcZgPVq/eudL9Q41lXBcwtp24pRCdtNpaoCR7NHStfxSOAVT82GTv1P8A2mb411MNjKdKkoNPccLFUp160qi6z86Iv0X82GTv1P8A2mb40+bDJ36n/tM3xqfpGlyf53lfZJ80fnRF+i/mwyd+p/7TN8afNhk79T/2mb406Rpcn+d42SfNH50Rfov5sMnfqf8AtM3xp82GTv1P/aZvjTpGlyf53jZJ80fnRF+i/mwyd+p/7TN8afNhk79T/wBpm+NOkaXJ/neNknzR+dEX6L+bDJ36n/tM3xp82GTv1P8A2mb406Rpcn+d42SfNH50Rfov5sMnfqf+0zfGnzYZO/U/9pm+NOkaXJ/neNknzR+dEX6L+bDJ36n/ALTN8afNhk79T/2mb406Rpcn+d42SfNH50Rfov5sMnfqf+0zfGnzYZO/U/8AaZvjTpGlyf53jZJ80fnRF+i/mwyd+p/7TN8afNhk79T/ANpm+NOkaXJ/neNknzR+dEX6L+bDJ36n/tM3xp82GTv1P/aZvjTpGlyf53jZJ80fnRfpeocYHFh8cKH82GTv1P8A2mb41tE1JBUG8sYceO4ri6ZW2xjq9zV+Pxt6F/Ap4dvPvTKLvpWee+6PcvvfSs8990e5W/euj8z94+9O9dH5n7x964ew47/t836HR19Ds+SKjvpWee+6PcnfSs8990e5W/euj8z94+9O9dH5n7x96bDjv+3zfoNfQ7Pkio76Vnnvuj3J30rPPfdHuVv3ro/M/ePvTvXR+Z+8femw47/t836DX0Oz5IqO+lZ577o9yd9Kzz33R7lb966PzP3j70710fmfvH3psOO/7fN+g19Ds+SNde5z3ue43c43J6V8Wx966PzP3j70710fmfvH3qB6HxD3uS8/Q32ynyZriLY+9dH5n7x96d66PzP3j71joavzXn6DbKfJmuItj710fmfvH3p3ro/M/ePvToavzXn6DbKfJmuItj710fmfvH3p3ro/M/ePvToavzXn6DbKfJmuItj710fmfvH3p3ro/M/ePvToavzXn6DbKfJmuItj710fmfvH3p3ro/M/ePvToavzXn6DbKfJmuKbTU7zSyT22A9nOrYYZRg31P3j71KDWtaGgANHMFawmip0556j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"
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
"home": "data:image/jpeg;base64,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cp5GPSdMOolrHWSaoc1yulbm5qoqZ1m5yKt1bZV40Axn5N4zG2ZzsOnRsKXettCJmo6/hTNVFunBp1HtTk5itNJUMdSOd1OxHyuYt0aipna/Eir4kVS/NlRVS9TtZT08UNM2RkMbUcqNa+NI1S6rddCX8arwaC9HljWQx1CR0tMyWeNY3yMV6K5Fj2tVVM6y6NKIuhF0ogGHJk1i0MVTJNRviSmi22TbFRFzc5G6PCirpTWhqTcVOPuqZK2T3PpI3Vsbmzq3bN85Xtfnpd2hc5qWTV4DTgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAFdo+6d5v6i0fdO839SgAV2j7p3m/qLR907zf1KABXaPuneb+otH3TvN/UoAFdo+6d5v6i0fdO839SgAV2j7p3m/qLR907zf1KABXaPuneb+otH3TvN/UoAFdo+6d5v6i0fdO839SgAV2j7p3m/qLR907zf1KABXaPuneb+otH3TvN/UoAFdo+6d5v6i0fdO839SgAV2j7p3m/qLR907zf1KABXaPuneb+otH3TvN/UoAFdo+6d5v6i0fdO839SgAV2j7p3m/qLR907zf1KABXaPuneb+otH3TvN/UoAFdo+6d5v6i0fdO839SgAV2j7p3m/qLR907zf1KABXaPuneb+otH3TvN/UoAFdo+6d5v6i0fdO839SgAV2j7p3m/qLR907zf1KABXaPuneb+otH3TvN/UoAFdo+6d5v6i0fdO839SgAV2j7p3m/qLR907zf1KABXaPuneb+otH3TvN/UoAFdo+6d5v6i0fdO839SgAV2j7p3m/qLR907zf1KABXaPuneb+otH3TvN/UoAFdo+6d5v6i0fdO839SgAV2j7p3m/qLR907zf1KABXaPuneb+otH3TvN/UoAFdo+6d5v6i0fdO839SgAV2j7p3m/qLR907zf1KABXaPuneb+otH3TvN/UoAFdo+6d5v6i0fdO839SgAV2j7p3m/qLR907zf1KABXaPuneb+otH3TvN/UoAFdo+6d5v6i0fdO839SgAV2j7p3m/qLR907zf1KABXaPuneb+otH3TvN/UoAFdo+6d5v6i0fdO839SgAV2j7p3m/qLR907zf1KABXaPuneb+otH3TvN/UoAFdo+6d5v6i0fdO839SgAV2j7p3m/qLR907zf1KABXaPuneb+otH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",
"phone": null,
"past": [
{
"id": "20261226150000",
"at": "2026-12-26T15:00:00.000Z",
"website": {
"starter": "juniper-slow-season",
"style": "night"
},
"src": "data:image/jpeg;base64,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cp5GPSdMOolrHWSaoc1yulbm5qoqZ1m5yKt1bZV40Axn5N4zG2ZzsOnRsKXettCJmo6/hTNVFunBp1HtTk5itNJUMdSOd1OxHyuYt0aipna/Eir4kVS/NlRVS9TtZT08UNM2RkMbUcqNa+NI1S6rddCX8arwaC9HljWQx1CR0tMyWeNY3yMV6K5Fj2tVVM6y6NKIuhF0ogGHJk1i0MVTJNRviSmi22TbFRFzc5G6PCirpTWhqTcVOPuqZK2T3PpI3Vsbmzq3bN85Xtfnpd2hc5qWTV4DTgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAFdo+6d5v6i0fdO839SgAV2j7p3m/qLR907zf1KABXaPuneb+otH3TvN/UoAFdo+6d5v6i0fdO839SgAV2j7p3m/qLR907zf1KABXaPuneb+otH3TvN/UoAFdo+6d5v6i0fdO839SgAV2j7p3m/qLR907zf1KABXaPuneb+otH3TvN/UoAFdo+6d5v6i0fdO839SgAV2j7p3m/qLR907zf1KABXaPuneb+otH3TvN/UoAFdo+6d5v6i0fdO839SgAV2j7p3m/qLR907zf1KABXaPuneb+otH3TvN/UoAFdo+6d5v6i0fdO839SgAV2j7p3m/qLR907zf1KABXaPuneb+otH3TvN/UoAFdo+6d5v6i0fdO839SgAV2j7p3m/qLR907zf1KABXaPuneb+otH3TvN/UoAFdo+6d5v6i0fdO839SgAV2j7p3m/qLR907zf1KABXaPuneb+otH3TvN/UoAFdo+6d5v6i0fdO839SgAV2j7p3m/qLR907zf1KABXaPuneb+otH3TvN/UoAFdo+6d5v6i0fdO839SgAV2j7p3m/qLR907zf1KABXaPuneb+otH3TvN/UoAFdo+6d5v6i0fdO839SgAV2j7p3m/qLR907zf1KABXaPuneb+otH3TvN/UoAFdo+6d5v6i0fdO839SgAV2j7p3m/qLR907zf1KABXaPuneb+otH3TvN/UoAFdo+6d5v6i0fdO839SgAV2j7p3m/qLR907zf1KABXaPuneb+otH3TvN/UoAFdo+6d5v6i0fdO839SgAV2j7p3m/qLR907zf1KABXaPuneb+otH3TvN/UoAFdo+6d5v6i0fdO839SgAV2j7p3m/qLR907zf1KABXaPuneb+otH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"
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
"src": "data:image/jpeg;base64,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TvRQ+Y++73pYbdT5M1dFtHeih8x993vQYTQg31A9bj70sY26nyZxjlRjc2LCJCPBcZgPVq/eudL9Q41lXBcwtp24pRCdtNpaoCR7NHStfxSOAVT82GTv1P8A2mb411MNjKdKkoNPccLFUp160qi6z86Iv0X82GTv1P8A2mb40+bDJ36n/tM3xqfpGlyf53lfZJ80fnRF+i/mwyd+p/7TN8afNhk79T/2mb406Rpcn+d42SfNH50Rfov5sMnfqf8AtM3xp82GTv1P/aZvjTpGlyf53jZJ80fnRF+i/mwyd+p/7TN8afNhk79T/wBpm+NOkaXJ/neNknzR+dEX6L+bDJ36n/tM3xp82GTv1P8A2mb406Rpcn+d42SfNH50Rfov5sMnfqf+0zfGnzYZO/U/9pm+NOkaXJ/neNknzR+dEX6L+bDJ36n/ALTN8afNhk79T/2mb406Rpcn+d42SfNH50Rfov5sMnfqf+0zfGnzYZO/U/8AaZvjTpGlyf53jZJ80fnRF+i/mwyd+p/7TN8afNhk79T/ANpm+NOkaXJ/neNknzR+dEX6L+bDJ36n/tM3xp82GTv1P/aZvjTpGlyf53jZJ80fnRfpeocYHFh8cKH82GTv1P8A2mb41tE1JBUG8sYceO4ri6ZW2xjq9zV+Pxt6F/Ap4dvPvTKLvpWee+6PcvvfSs8990e5W/euj8z94+9O9dH5n7x964ew47/t836HR19Ds+SKjvpWee+6PcnfSs8990e5W/euj8z94+9O9dH5n7x96bDjv+3zfoNfQ7Pkio76Vnnvuj3J30rPPfdHuVv3ro/M/ePvTvXR+Z+8femw47/t836DX0Oz5IqO+lZ577o9yd9Kzz33R7lb966PzP3j70710fmfvH3psOO/7fN+g19Ds+SNde5z3ue43c43J6V8Wx966PzP3j70710fmfvH3qB6HxD3uS8/Q32ynyZriLY+9dH5n7x96d66PzP3j71joavzXn6DbKfJmuItj710fmfvH3p3ro/M/ePvToavzXn6DbKfJmuItj710fmfvH3p3ro/M/ePvToavzXn6DbKfJmuItj710fmfvH3p3ro/M/ePvToavzXn6DbKfJmuItj710fmfvH3p3ro/M/ePvToavzXn6DbKfJmuKbTU7zSyT22A9nOrYYZRg31P3j71KDWtaGgANHMFawmip0556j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"
},
{
"shopId": "marchmount",
"name": "Marchmount Bread",
"id": "20261226150000",
"at": "2026-12-26T15:00:00.000Z",
"src": "data:image/jpeg;base64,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cp5GPSdMOolrHWSaoc1yulbm5qoqZ1m5yKt1bZV40Axn5N4zG2ZzsOnRsKXettCJmo6/hTNVFunBp1HtTk5itNJUMdSOd1OxHyuYt0aipna/Eir4kVS/NlRVS9TtZT08UNM2RkMbUcqNa+NI1S6rddCX8arwaC9HljWQx1CR0tMyWeNY3yMV6K5Fj2tVVM6y6NKIuhF0ogGHJk1i0MVTJNRviSmi22TbFRFzc5G6PCirpTWhqTcVOPuqZK2T3PpI3Vsbmzq3bN85Xtfnpd2hc5qWTV4DTgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAFdo+6d5v6i0fdO839SgAV2j7p3m/qLR907zf1KABXaPuneb+otH3TvN/UoAFdo+6d5v6i0fdO839SgAV2j7p3m/qLR907zf1KABXaPuneb+otH3TvN/UoAFdo+6d5v6i0fdO839SgAV2j7p3m/qLR907zf1KABXaPuneb+otH3TvN/UoAFdo+6d5v6i0fdO839SgAV2j7p3m/qLR907zf1KABXaPuneb+otH3TvN/UoAFdo+6d5v6i0fdO839SgAV2j7p3m/qLR907zf1KABXaPuneb+otH3TvN/UoAFdo+6d5v6i0fdO839SgAV2j7p3m/qLR907zf1KABXaPuneb+otH3TvN/UoAFdo+6d5v6i0fdO839SgAV2j7p3m/qLR907zf1KABXaPuneb+otH3TvN/UoAFdo+6d5v6i0fdO839SgAV2j7p3m/qLR907zf1KABXaPuneb+otH3TvN/UoAFdo+6d5v6i0fdO839SgAV2j7p3m/qLR907zf1KABXaPuneb+otH3TvN/UoAFdo+6d5v6i0fdO839SgAV2j7p3m/qLR907zf1KABXaPuneb+otH3TvN/UoAFdo+6d5v6i0fdO839SgAV2j7p3m/qLR907zf1KABXaPuneb+otH3TvN/UoAFdo+6d5v6i0fdO839SgAV2j7p3m/qLR907zf1KABXaPuneb+otH3TvN/UoAFdo+6d5v6i0fdO839SgAV2j7p3m/qLR907zf1KABXaPuneb+otH3TvN/UoAFdo+6d5v6i0fdO839SgAV2j7p3m/qLR907zf1KABXaPuneb+otH3TvN/UoAFdo+6d5v6i0fdO839SgAV2j7p3m/qLR907zf1KABXaPuneb+otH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"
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
