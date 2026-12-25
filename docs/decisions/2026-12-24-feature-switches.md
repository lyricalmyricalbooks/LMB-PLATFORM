# One switch for every feature (24 December 2026)

Julian: "let's try not to delete all our hard work! if i don't want a feature or anything, let's just be able to turn it on
and off in the control room". He approved the design https://claude.ai/artifact/RVroNM4TKQx9roBJrTqeSH ("Build it").

- One home: What shops get › Features (`control-room/features.js` is the list). The separate Bookings, Ways to sell and "On
  and off" pages, and the pay as you sell tick on Prices, moved there.
- Each feature is for every shop, the first few, test shops or nobody, with a choice of its own for any one shop.
- Off means nobody new. Members, bookings, tickets, repeats, gift cards and links already sold are looked after.
- Turning off something in use asks first and names the shops. Everything else happens at once, with Undo.
- Every switch started as things were that day. Off never deletes anything, code included.
- While Bookings or Classes is closed, a visit already paid for still books online: a pack's own link, or a signed-in member
  whose plan includes visits (`prepaid` in `apps/shop/functions/bookings.js`). Nobody else can, and nothing more is sold.
