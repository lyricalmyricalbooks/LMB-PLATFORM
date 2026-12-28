# Accounts

One account, many shops (code plan 2.7). A person signs in once on the platform, with Google or an emailed link, and
sees every shop they belong to. Owners invite people by email with a role.

## The page (`index.html`, `app.js`)

Plain HTML and browser JavaScript, no framework and no build step, like the sign-up page. It reuses the sign-up page's
settings (`../signup/config.js`) and sign-in.

- **Choose a shop**: each shop with the person's role. **Open** goes to the shop's admin (a bookkeeper sees only its
  Bookkeeping page there), or to the stockroom for an author. A paused or closed plan and a shop still being made are shown in words.
- **Team** (owners only): the people and their roles, invites waiting to be accepted, and **Invite someone** with a
  role. A role changes from its menu; **Remove** asks first.
- **An invite link** (`/accounts/?invite=…`): the page keeps the invite while the person signs in, then accepts it.
  An emailed sign-in link brings them back here (`page: "accounts"` on `POST /api/signin-link`).

- **Get help from Colophon**: a request to the platform team (`services/support/`), about one of the person's shops or
  none, and every earlier request with its answers. Answers also come by email; the person can add to a request.

## Plan & billing (`billing.html`, `billing.js`, `billingWords.js`, `billingRoutes.js`)

The page every billing email links to, `/account/billing?shop=<id>` (Hosting serves `accounts/billing.html` there; its
script loads from `/accounts/billing.js`). Code plan 6.4 and 6.5. The shop card on the account page links to it for
owners.

- The plan and price ("plus tax" when `BILLING_TAX` is on), and where it stands: trial days left, the next payment,
  cancelled until a date, paused, a payment problem or closed.
- The card on file (brand, last four, expiry) with **Add a card** / **Change card** (Stripe's own page).
- **Change plan**: **See what changes** first (apps opening and closing, when, the prorated amount), then **Change my
  plan**.
- Invoices with their PDFs; **Cancel plan** / **Keep my plan**. **Cancel plan** opens a confirmation on the page (what
  happens, then **Cancel my plan** or **Go back**) with one optional question (row 19.8): why they're leaving, as radio
  buttons (`billingWords.js` `LEAVING_CHOICES`, the same ids as `services/billing/leaving.js`) and a box for a few words
  (500 characters at most). Leaving it blank cancels the same way.
- **How you pay** (row 6.19): monthly, or a share of website sales never more than the plan's price, with **Switch to
  pay as you sell** / **Switch to monthly**. Shown when the door is given `paymentWay` (`createPaymentWay` from
  `services/billing`, sharing the payment service's fee ledger); hidden otherwise.
- Loading, error, signed-out and no-plan states.

The calls, each for the shop's owner only (the shop's own team, `accounts.roleIn`), each reaching `services/billing`
once and logged (done, refused or failed) in the registry and the shop's audit log:

| Route | Body | Answer |
| --- | --- | --- |
| `POST /api/billing/status` | `{ shopId }` | `{ billing }` (null: no plan yet) |
| `POST /api/billing/card` | `{ shopId }` | `{ url }`: Stripe's card page, coming back only to this shop's Plan & billing page |
| `POST /api/billing/cancel` | `{ shopId, reason?, words? }` | `{ cancelAtPeriodEnd }`; a reason off the list is refused (400) |
| `POST /api/billing/keep` | `{ shopId }` | `{ cancelAtPeriodEnd }` |
| `POST /api/billing/change-plan` | `{ shopId, plan, preview? }` | `{ preview }`, or `{ plan, changed }` |
| `POST /api/billing/invoices` | `{ shopId }` | `{ invoices }` |

The web door adds them with `routes: { ...accountRoutes(accounts), ...billingRoutes({ billing, accounts, registry,
auditLog, settings }) }`.

## Check my shop (`checkMyShop.js`, plan 14.3)

An owner's **Check my shop** button (`POST /api/accounts/check`) runs six checks on their own shop and answers in plain
words: web address, payments, emails, shop and stockroom joined, saved copies, plan and card. Each is good, needs the
owner (with a button to connect payments, update the card or ask for help) or can't be told yet. It only looks. Saved
copies read `shopBackup(shopId)` when the door is given one; until then they say so.

## Two-step sign-in for owners (`twoStep.js`, plan 14.1)

When a shop's plan is paid, its owner needs a code from an authenticator app (the second step on the sign-in pass) to
change the card, the plan, cancel, switch how the shop pays, or change the team. Looking, previewing a plan change and a
trial need nothing. The page asks for the code at sign-in and has **Set up two-step sign-in** with a QR code. It needs
two-step sign-in turned on in the platform's Firebase project, the same switch as the control room's (9.1).

## Roles

The shop's own roles (`apps/shop/functions/roles.js`), named in `roles.js`:

| Role | Can use |
| --- | --- |
| Owner | everything, including billing and the team |
| Staff | the shop's admin, without billing, payment and email connections, or the team |
| Author | their own books, in the stockroom only |
| Bookkeeper | reads orders, sales, tax collected, payouts and the bookkeeping downloads (the admin's Bookkeeping page), and the stockroom's tax centre expenses; changes nothing, and sees no books, settings, customer list or team |

The shop decides access, not the platform. Accepting an invite writes the person's `members/<email>` document in the
shop's own database, which the shop copies onto their sign-in; changing a role rewrites it, and removing someone deletes
it. The platform keeps its own copy (`memberships`) only to list a person's shops. The account's list of shops started
at sign-up is never trusted for a role.

The shop's own owner address (the person who signed up) is always an owner and can't be invited, changed or removed
here. A shop always keeps at least one owner.

## The server (`accounts.js`, `routes.js`)

`createAccounts({ accounts, memberships, invites, registry, shopData, auditLog, email, settings })`. The calls are added
to the platform's one web door: `createApi({ …, routes: accountRoutes(accounts) })`.

| Route | Who | What |
| --- | --- | --- |
| `GET /api/accounts/shops` | signed in | every shop the person belongs to, with their role |
| `POST /api/accounts/switch` | on the team | `{ shopId }`: the address to open |
| `POST /api/accounts/team` | owner | the team and open invites |
| `POST /api/accounts/invite` | owner | `{ shopId, email, role }`: emails an invite that works for 7 days |
| `POST /api/accounts/cancel-invite` | owner | `{ shopId, id }` |
| `POST /api/accounts/accept` | the invited address, confirmed | `{ invite }` |
| `POST /api/accounts/role` | owner | `{ shopId, email, role }` |
| `POST /api/accounts/remove` | owner | `{ shopId, email }` |

- Only the invited address, confirmed by Google or an email link, can accept. Accepting twice is fine.
- An invite works only while the owner who sent it is still an owner: take them off the team (here or in the shop's
  Settings › Team) or make them staff, and their waiting invites stop working and leave the team page.
- The invite's secret is only in the email: the platform keeps its hash. Inviting the same address again replaces the
  open invite. A shop can have 20 open invites at once.
- Every invite, acceptance, role change and removal is logged in the registry and the shop's audit log.
- The invite email comes from the platform (`services/email`, kind `invite`).

## People added in the shop's own Team (`teamSync.js`)

An owner can also add people in the shop's admin (Settings › Team), which writes `members/<email>` in the shop's own
database. `createTeamSync({ memberships, registry, shopData, auditLog })` makes the switcher's copy match that list,
one shop at a time (code plan 5.11):

- `syncShop(shopId)` reads only that shop's `members` (`shopData.list`) and adds, re-roles or removes that shop's
  `memberships` rows to match. The shop's list is the truth; the copy only feeds the switcher. Every row it writes
  carries that shop id, so one shop's list never touches another shop's people.
- Roles are the shop's own list (`roles.js` `ROLES`, kept equal to `apps/shop/functions/roles.js` by a test): a
  document with any other role is skipped, as the shop skips it. The shop's own owner address is never copied.
- Safe to run again: a second run writes and logs nothing. Each change is logged once in the registry and the shop's
  audit log (`member-added-in-shop`, `role-changed-in-shop`, `member-removed-in-shop`).
- `syncAll()` runs every live shop; one shop that can't be read doesn't stop the others.
- The shop's door, `handleTeamChanged` (`POST /team-changed`, `X-Shop-Id` + the shop's service key): the shop's
  `syncMemberRole` trigger calls it on each Team change when its settings have `PLATFORM_ACCOUNTS_URL`. The body is
  never read; the platform re-reads that shop's list.

A removal ends in both places either way: **Remove** here deletes the shop's document and the copy together; a removal
in the shop deletes the document and the next sync removes the copy.

## New-device alerts (`devices.js`)

Every platform page (sign-up, this page, the control room) keeps a random device id in the browser
(`signup/device.js`) and sends it with each signed-in call as `X-Device-Id`. The web door (`signup/api.js`
`onSignedIn`) hands each signed-in call to `deviceWatch`:

- The first device an account is used from is remembered without an email.
- Each later new device emails the account's address once (kind `new-device`): the browser in plain words and the time.
- Only a hash of the device id is kept (`devices/<accountId>` in the platform project), with when it was first and last
  seen. Last-seen is written at most hourly. The 50 most recent devices are kept.
- A call without a device id counts as one device of its own, so leaving the header off doesn't hide a sign-in.
- A failure here is logged and never stops the call.

## Account recovery (`recovery.js`, `recoveryRoutes.js`)

For someone who has lost the email address their account uses. Nothing moves on a request alone.

1. **Ask.** Signed in with the new address, the person names the old one and says how we can check it's them
   (**Lost access to the email your shops use?** on this page). The old address is emailed at once
   (`recovery-asked`); the person asking gets a copy (`recovery-received`); the support address gets a note
   (`recovery-new`). The person asking is never told whether the old address has an account. Three requests a week
   per person; asking twice for the same address gives the same request.
2. **Stop.** The old address's owner sees a warning at the top of this page with **Stop this request**, any time before
   the move. The person asking can withdraw.
3. **Check.** A platform admin approves (with a note on how they checked) or denies (with the reason the person is
   sent) from the control room's **Account recovery**. Approving starts a 72-hour wait, and both addresses are told.
4. **Move.** After the wait, the admin presses **Move the account** (below). Both addresses are told. The shops the old
   address owns are looked up again at this point.

Every step is kept on the request (`recoveries/<id>`) and logged in the registry and the audit log of each shop the
old address owns.

### Recovery: applying

**Move the account** in the control room does it (`accounts/moveAccount.js`), once the three days are over and nobody
stopped it. The new address signed in to ask, so it has its own account: every shop the old address owns moves to it, and
the old account is left with nothing in it.

- In each shop: the new address is added as owner, the shop's own record names it (what the shop's rules, server and
  stockroom trust), and the old one is taken off.
- On the platform: the new account's own list of shops, the sign-up row, sign-ups and set-ups that aren't a shop yet, the
  teams it was on, who the bill is made out to, and the registry's owner. The old account lets go of the card.
- Everything is checked before the first change. If it stops half way, the request says **Not finished moving** and can
  only be finished: **Finish the move** goes on where it stopped.
- At the front desk of a shop that takes bookings: their entry in the shop's people, their shifts, hours and time off
  (`moveDesk.js`), so they keep their bookings and the daily list of clients never goes to the lost address.
- In each stockroom: the books that name the old address as their author, and the list its rules trust (`moveBooks.js`), in
  both the places a stockroom can keep them. A stockroom left open on somebody's screen shows it after a reload.
- Their own things: conversations with support, which are answered by email, and any apps they registered
  (`movePapers.js`).
- Invites to a team that were waiting at the old address (`moveInvites.js`): cancelled before anything else moves, and offered
  again at the new one for the days they had left. The control room says when that email couldn't go out. Invites the old address sent stop working by themselves, because it owns nothing any more.
- The calendars linked with the old address, where a shop that takes bookings reads busy times: forgotten
  (`google/service.js` `forgetAccount`). They link their calendar again from the shop.
- Left as they were: a shop's own Gmail or Google connected with the old address, so nothing the shop relies on stops
  (the email about the move says to connect them again).

## Support asks before making changes (`accessRequestRoutes.js`, plan 19.6)

When Colophon support wants to make changes in a shop, the control room asks first (`control-room/accessRequests.js`)
and the owner is emailed. On this page each live shop the person owns gets a small **support visits** card: waiting
requests with who and why, **Approve** and **Decline**, and the shop's last 10 support visits (the control room's
act-as entries in the activity log: when, who, looked only or made changes, why).

| Route | What |
| --- | --- |
| `GET /api/account/access-requests?shopId=` | `{ requests, visits }`: the shop's requests, newest first, and its last 10 visits |
| `POST /api/account/access-requests/answer` | `{ id, approve }` -> `{ request }`: approve or decline a waiting request |

Owners only (`roleIn`); anyone else gets the same 403, whether or not the request exists. Only a waiting request that
hasn't run out (24 hours) can be answered; answering the same way twice changes nothing. Each answer is logged in the
registry and the shop's audit log (`support-access-approved` / `support-access-declined`). A yes lets support open the
admin once, for 30 minutes.

## Not yet

- The real store for support-access requests (`supportAccessRequests/<id>` in the platform project, with a
  transaction for `update`).
- The real stores (Firestore in the platform project: `memberships`, `invites`) and the real `shopData` writes into
  each shop's project.
- Wiring the device and recovery stores (`clients/stores.js` `firestoreDevices`, `firestoreRecoveries`) and the
  Firebase account lookup (`findAccount`) into the hosted web door.
- Hosting the team door and running `syncAll` on a schedule (each night, to catch a missed notice), then writing
  `PLATFORM_ACCOUNTS_URL` into the shops' settings (setup step 8 does it once `config.platformAccountsUrl` is set).

## All your data (plan 19.16)

**Download all your data** on an owner's shop card: everything in the shop and its stockroom as spreadsheet files,
emailed to the owner as a link that works 7 days. Owners only (`accounts.roleIn`), at most once a day per shop (the
second ask says when the next one can be made, and that the first link still works). `POST /api/account/export
{ shopId }` -> `{ emailedTo, expiresAt }`; logged in the registry and the shop's audit log. The export itself is
`services/export/README.md`.
