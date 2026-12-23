# Newsletter results and sending later (23 December 2026, improvement plan items 19 and 43)

Marketing › Newsletter (`#newsletter`, `admin/Newsletter.tsx`, `NewsletterWrite.tsx`, moved off Customers).

- **Send later.** `newsletterIssues.status` gains `scheduled` with `sendAt`. `op: "send"` takes `sendAt`, and `id` to change one that
  still waits (words, time, or go now). `queueDue`, at the top of `runNewsletterIssues`, queues what is due and counts the list
  again, so it starts within 15 minutes of the time. Times are always the shop's clock (`newsletterTimes.ts`).
- **Products.** Up to three (`items`: id, title, url, photo), looked up by the server when saved; the page sends only ids.
- **Clicks** (`newsletterResults.js`). Links to the shop's own site carry `utm_*` and `nl=<optOutId>.<signature>.<link key>`. No
  forwarding address: `lib/newsletterClick.ts` tells the server (`newsletterClick`) and removes `nl` from the address. Links to
  other sites aren't touched or counted. Keys: `b` button, `p0`-`p2` products, `m<n>` addresses typed in the message.
- **Opens.** A picture answered by `downloadDigitalAsset?open=…` (shared so there is no extra function). A guide only: nothing is
  decided on it.
- **Bought.** Worked out when the owner looks (`op: "results"`, kept on the issue for 10 minutes, final 37 days after sending):
  paid, non-test orders within 7 days after a click, goods only, after discount and refund. The last newsletter clicked gets the
  sale. Payment code knows nothing about it. Issues without `tracked` say Not counted.
- **Privacy.** What someone opened and clicked is in their data copy, and removed on erase (the sent mark stays, under the hash).
