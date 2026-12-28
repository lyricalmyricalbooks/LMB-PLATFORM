# Help pages you write yourself (28 December 2026)

Step three of Julian's approved plan "Run your day from one screen". Inbox › Help pages shows what owners looked for in
Help and didn't find, and the answers they said didn't help. A page written there is in every shop's Help at once.

- **No new address, no update needed for new words.** Shops ask through the app store door they already have
  (`services/apps/shopDoor.js`, ops `help.*`). A shop needs this version once; after that every page reaches it by itself.
- **Nothing runs on a timer and nothing is written to shops.** A shop asks when its owner opens Help, and the answer is
  kept a minute on the server and five in the browser. So there is no running cost for shops.
- **Our own answers are never replaced.** "Add to it" puts words under the answer; the count of who it helped starts again.
- **What is kept from a search:** the words, which shops, and when. Never one that holds an email, a phone or an order
  number (refused in the shop and again on the platform). Gone 90 days after the last time.
- **One search in other words is one line** (`lookKey`): "How do I gift wrap?" and "gift wrapping" count together, and a
  question sent to us with those words shows as "1 wrote to you".
- **Who is told:** the shops that looked, each once, only when the button is pressed. Test shops count but are never written to.
- A French shop reads the French words when there are any, else the English ones.
- The public help centre (`/help/`) keeps only what ships. Drafted answers in the Inbox read the written pages too.
- Its switch is What shops get › Features › Colophon itself › Help pages you write.
