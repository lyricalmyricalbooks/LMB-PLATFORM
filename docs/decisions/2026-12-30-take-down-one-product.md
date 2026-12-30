# Taking one product off a shop's website

30 December 2026. Asked for by the owner: "I need to fully be able to run a platform from it."

The terms say we may hide a product that breaks the rules, tell the shop why in writing, and how to ask us to look again.
Until now the control room could only read the weekly list of products to look at, write to the owner, or close the whole
shop.

**Decided**

- **Inbox › Reports › Taken down** is the one place for it: what the weekly look found, what is off sale, what was put
  back. A report about a shop leads there too, and its answer is ready afterwards ("The product was taken down").
- **One form**: the product, why (a sentence the owner reads on the product's page), and the letter as it will be sent, in
  the owner's language. The letter never says who told us.
- **An appeal is an answer.** The letter is a conversation in Inbox › Questions, so the owner's answer comes back there and
  the list says "They wrote back". No second form to learn, for them or for us.
- **The decision lives outside the shop**, in `takeDowns/`, and the shop's own folder carries a list its owner can read
  and no browser can write (`platform/takenDown`). The shop's rules refuse to publish a listed product; its server archives
  one that any server path published. The product keeps its words, price, photos and orders.
- **Put back means as it was**: on sale again if it was on sale, unless the owner has changed or deleted it since.
- **Nothing takes a product down by itself.** The weekly look only points; the daily look only says when one is on sale
  again (a shop that hasn't had this update yet), and a person presses.
- Only the platform's owner can take down or put back. Helpers can see the list.

- **What it doesn't stop by itself**: a copy under another name, and selling it in person at a fair. The daily look finds a
  published product with the same title ("A copy is on sale") and says so on Today. A set holding the product can't be
  bought or listed on a marketplace until it is put back.
- **An email that can't go yet waits** (services/email/waiting.js); putting the product back takes that letter out of the
  line, so nobody reads old news.

**Not done**: hiding a page or a photo that isn't a product. Closing or pausing the shop is still on the shop's own page.

Code: `control-room/takeDowns.js`, `control-room/ui/takeDownsPage.js`, `apps/shop/src/shared/takenDown.ts`,
`apps/shop/functions/keepDown.js`, `apps/shop/firestore.rules`.
