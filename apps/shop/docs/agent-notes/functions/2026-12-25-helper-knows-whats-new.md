# The helper keeps up with what a shop has (25 December 2026)

Part 1 of "Make the Helper super useful". Written and tested with made-up answers only: no AI was asked, so how well the
model picks these is not measured.

- **`functions/shopDo/has.js` says what this shop has**: the control room's switches (`platform/features`), the owner's
  extra features (`settings/website.extras`) and bookings. `missing(has, name, needs)` gives the words, or "". It is
  asked three times: when the AI is told what it can do, when a change is planned, and when a page or card is opened.
  **A new feature with a switch needs a line in `FEATURE_ACTIONS` or `FEATURE_NAMES`**; `extras.test.js` fails otherwise.
- `fresh` is making something new (gone when the feature is off for new use), `tend` is looking after what was sold.
- An extra that is merely off is not refused flatly: the helper offers `feature.switch`. In one job, `hasFor(db, assume)`
  reads the earlier lines as done, so "turn it on and set it up" is one card.
- **`functions/shopDo/extras.js`** holds the actions for the features of 24 December; `admin/helper/finishExtras.ts`
  finishes the ones about a person, in the owner's own page.
- **A line whose new value is `null` takes the field out.** Where a saved `null` means something ("any time" for the
  welcome code), write the whole object in one line.
- **A changed order is saved only for the amount the owner was shown.** If it moved, nothing is saved.
- A made thing may name its own id (`make.id`, used by campaign links); a taken id is refused, never overwritten.
