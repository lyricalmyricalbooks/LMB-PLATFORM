# The helper tried on a live test shop

What trying it on Test Goods found, and the rule each fix leaves behind.

- **The sign-in addresses for an owner's own AI were missing on the live site.** `site/build.js` writes its own Hosting
  rewrites, so a path added only to `waitlist/firebase.json` works locally and is a 404 live. Paths the server answers are
  listed once in `SERVER_PATHS`; `site/build.test.js` compares the two and `site/check-live.js` asks for both addresses.
- **Google words never talk about today's stock.** Google can show them for weeks. The writer is told so, and `seoItem`
  drops words that say sold out, in stock or only a few left.
- **A note is never empty.** When the model leaves the words out, `readAnswer` keeps the owner's own.
- **The admin sets its own colour scheme.** Without it the scroll bars follow the storefront's dark page.
- **One scroll area in the chat.** Long plans open in full inside `.hp-scroll`.
