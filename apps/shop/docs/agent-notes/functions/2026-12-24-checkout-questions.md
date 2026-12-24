# Checkout questions (24 December 2026)

Plan step 2 of 11 (https://claude.ai/artifact/C2oyLSVgdg81Z4QBC5WmAK), designs https://claude.ai/artifact/FqW8zkCskfhtfRDyqUd37u.

- One set of rules, `src/shared/checkoutQuestions.ts`: what can be asked, which bags are asked, which days are open and what
  counts as an answer. The page, the settings and the server all use it.
- Questions are public, in settings/website `checkoutQuestions`, written only by `adminApi.saveCheckoutQuestions`.
  Answers live on the order (`answers`) with the question's words, so changing a question never changes an old order.
- The server checks again before it makes an order (`functions/checkoutAnswers.js`, from guestOrders and checkoutPayment)
  and refuses with `question_answers` plus which ones. Today is the shop's own day.
- A date is only asked when something is sent or picked up. One that must be answered but has no open day is not asked, so
  a holiday list can never close the shop; the settings page says so in red.
- An answer never changes the price. Paid extras stay product add-ons.
- Checkout: `CheckoutQuestions.tsx` between Contact and Ship to; words are `coAsk*`; what is typed is kept for the tab.
- Repeat deliveries carry every answer except a date.
- Shown: `admin/questions/OrderAnswers.tsx` above Pack and ship, the packing slip, and the shopper's and shop's emails.
  A privacy erase blanks them.
- Look: `admin-fixture.html?page=settings/questions&busy=1`, and order `busy65` on `page=orders&busy=1`.
