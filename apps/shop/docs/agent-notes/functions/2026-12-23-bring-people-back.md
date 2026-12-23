# Bring people back (Marketing, item 39)

`functions/bringBack.js`, run inside `unpaidPaymentSweep`. Two emails in `settings/notifications`, off by default:
`first_hello` (`delayDays` 1, 2 or 7) and `missed_you` (`afterDays` 60, 90 or 180).

- **Who gets one.** On the newsletter list (`mayMail`), not opted out, and the shop has a postal address. Test, sandbox and
  practice orders never count, so a shop in test mode sends nothing.
- **Once, ever.** `returnEmails/{hash of the email}` is claimed in a transaction before the send. Server only.
- **Cheap when quiet.** `returnEmails/_state` keeps how far through `orders.paidAt` each email has read. Turning one on
  looks back 4 days (hello) or 31 days (missed you), never further.
- **"Bought again"** is any paid order within 60 days, noted by the order trigger (`noteCameBack`).
- **Headline.** Both open with their subject as a headline (`emailHeadline`, `compileEmailTemplate({ headline })`). An order
  with no name loses the comma before `{{customer_name}}`.
- **One preview.** `src/app/admin/customerEmail.tsx` holds the default words and preview for Settings › Emails and this page.
  "Change the words" goes through `openEmailNext` (`emailMoments.ts`), and Back returns here.
