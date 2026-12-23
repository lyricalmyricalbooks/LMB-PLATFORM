# Ways to sell and Marketing pages on the board kit (23 December 2026)

Third part of the restyle (before it: `2026-12-23-everyday-boards.md`, `2026-12-23-paperwork-boards.md`).

- **People rows** (`rp-people` / `rp-person` in `riso/board.css`): initials, who and what, then the amount and an `ActionMenu`.
  Used by Donations, Members and Rentals inside a `ListCard`. On a phone the amount and buttons move under the person.
  Only the next step stays a button (Mark sent, Picked up, Returned); refunds and the rest live in the menu.
- **Donations**: `giftMonths` draws six months only when every gift is on the page (the server lists the newest 500), because a
  half-loaded month would be wrong.
- **Search**: the page's one black button is on the "We can fill in" tile, so there is none beside the title. Twelve pages show,
  then Show more.
- **Social posts**: a post that was turned down leads the page for two weeks, then only the list shows it.
- **Rentals**: a booked rental's "Mark returned" is in its menu; "Returned" is a button only once it is out.
- `admin-fixture.html?busy=1` now has posts with photos, gifts over six months and products with search words.
