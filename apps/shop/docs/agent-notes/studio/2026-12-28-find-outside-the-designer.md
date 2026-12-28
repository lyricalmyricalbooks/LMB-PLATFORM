# Find points outside the designer, and links say where they go (28 December 2026)

- 130 things owners type were tried in Find. Many aren't in the designer (phone number, policies, closing for a holiday, web address, taxes).
  Find now shows **In the rest of your shop** with the page that has it, and opens it; the designer saves first and offers the way back.
- The list is the admin search's own (`searchEverywhere.ts`), handed in by the Dashboard as `findElsewhere` (`outsideDesigner`), so a word taught there works here.
  It comes first only when the words are a place's own name or everyday word and the designer has nothing called that. Never before sign-up.
- Everyday asks with one right answer live in `ANSWERS` (`studioAnswers.ts`): sort products, round buttons, too much space, hamburger…
- A link box takes `empty` in its schema: what really happens while nothing is picked ("Nothing picked: your shop"). Use it for every
  link that has a fallback; the others say "No link yet".
- Bug fixed: the covers slideshow ignored "Button goes to" and always opened the shop.
