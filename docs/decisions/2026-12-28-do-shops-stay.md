# Do shops stay? (28 December 2026)

Step four of Julian's approved plan "Run your day from one screen". Marketing › Do shops stay? shows, for the shops that
joined each month, how many are still here one to five months on (`control-room/staying.js`, `ui/stayingPage.js`).

- **Read, never stored.** Everything comes from the shop registry each time the page opens. No new data, timer or cost.
- **Here** means paying or on a trial. A shop left on the day it was paused or closed; one that pays again counts as never
  having left. Test shops, shops Julian closed and shops never finished don't count.
- **A month is judged only once it has begun for that group**, so the newest cell in a row can still drop. The three-month
  figure counts only shops that joined at least three months ago; until there is one it says "Too soon" and from which day.
- **The sentences are counted, not guessed.** With few shops they stay literal ("1 of the 2 that left went then"); "Most go
  when the free trial ends" needs more than half of all that left.
- **The button** starts a letter to the shops on trial. Nothing is sent until Julian sends it.
- No switch line: it is a control room page, and no shop sees anything of it.
