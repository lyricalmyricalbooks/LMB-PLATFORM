# A new public website

Julian, 23 December 2026: "Build it, Helper hidden for now" (design round four, after "liked the Colophon bento look, it
just needs to be designed better", "focus on price", and "no random stock photos").

- The website leads with the price, then shows large pieces of the real admin. Colophon is for any kind of shop; books,
  appointments and shops with a counter each have their own page from the footer.
- **The Helper is off everywhere** behind one switch, `site/pages/switches.js`. Turning it on publishes its page and shows
  it in the menu, on the front page and in the pricing questions. That waits for Julian opening the Helper to real shops.
- The pages are drawn at build (`site/pages/`), in English and French from the same files, with no framework. Prices come
  from the platform's settings, so nothing is typed twice, and `/api/plans` corrects them if the control room changes one.
- Every button is "Start your shop" and goes to the front door. While making shops is paused the page says so under the
  button; while sign-up is closed the last tile becomes the waitlist. If the platform doesn't answer, the page stays open.
- "See your own shop" moved from the front page to the Websites page.
- Its look is its own sheet (`waitlist/site.css`), so changes to the shop admin's look never reach it. Help, terms, trust
  and status keep the admin look, with the website's bar on top.
