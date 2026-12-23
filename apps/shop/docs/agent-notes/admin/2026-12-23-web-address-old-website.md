# Web address: a website open there already

Settings › General › Web address, full-screen flow (`WebAddressFlow.tsx`), step five of the "Get your web address" plan.

- `check.move` comes from the platform (`services/domains/README.md`): `ask` is a page of its own with two answers
  (`keepOld`, `switchNow`); `prepare` and `switch` reuse the lines page with their own words; `making`, and `prepare` with
  every line in, show the padlock page. "Switch right away instead" is on every page before the switch.
- `handTitle` counts only what is still to do, so it goes down as lines are found.
- After "Connect with …" the address is kept in this tab (`leaveForSeller`), so coming back opens the flow on it. For an hour
  after a yes the page says it is getting ready rather than asking again.
- Fixture: `admin-fixture.html?page=settings/general&domain=ask` (also `prepare`, `making`, `padlock`, `switch`).
