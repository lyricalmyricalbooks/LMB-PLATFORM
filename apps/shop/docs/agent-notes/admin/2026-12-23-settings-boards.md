# Settings pages with boards (23 December 2026)

Every Settings page opens with tiles from `riso/board.tsx`. The shared Settings pieces are in `settingsBoards.tsx` and
`settingsBoards.css` (`st-*`).

- `Board wide` = two tiles, 2:1, because Settings has a menu column beside it.
- `PaymentsBoard` replaced the "Payment overview" list. On a Colophon shop (cards through the platform) it asks the
  connected account whether cards work, and leaves out problems with the shop's own, unused card settings.
- One fact, one place: the tax answers, the next bill and the backup code count are only in the tiles, not repeated below.
- Rows with an icon use `st-row`. On a phone one button stays beside the words; two or more drop under them.
- `settingsIcon` in `riso/nav.ts` gives each settings page its icon in the menu column. New page: add its icon there.
- `securitySource` in `SecuritySettings.tsx` lets the fixture play two-step sign-in (`&twostep=off` = before setup).
- Fixture: `/admin-fixture.html?page=settings/<page>&busy=1&plan=open&gstate=connected&pay=ready`.
- `--rp-rail-hover-strong` is a background. It was used as the shop name's text colour, which hid the name at night.
