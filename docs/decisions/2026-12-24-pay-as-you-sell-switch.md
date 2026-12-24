# Pay as you sell is off, with a switch in the control room (24 December 2026)

Julian isn't using pay as you sell (a share of website sales instead of the monthly fee) but wants to keep it.

- **Nothing was removed.** The switch is in the control room, Money > Prices > Pay as you sell (`payAsYouSell.on`), off by
  default. Its share stays beside it (2% normally).
- **Off means off everywhere.** Everything that offers it asks `payAsYouSellShare` in `services/settings.js`: the shop
  admin's How you pay card, the account billing page, sign-up's plan list and the test shops' sample billing (which used to
  offer 2% whatever the setting said).
- **A shop already paying this way keeps its terms** until it switches to monthly; it can't come back while the switch is off.
