# Night mode and empty, loading and error screens (30 December 2026)

Checked on the practice copy: every shop admin page and state at night, the designer, the control room, and the
empty (`empty=1`, `new`) and failed states by day. Contrast was measured from the drawn page as well as looked at.

- `styles/adminCompat.css`: the old `.admin-light header input` ink (with `!important`) also reached the designer's
  search boxes (their head is a `<header>`), so typed words were invisible at night. It now skips anything inside `.rp`.
  A new compat rule must skip `.rp` the same way.
- Turned-off Ways to sell pages say "Events aren't on" (not "isn't") with plain words about beta.
- The designer's "uses its own value" line says "a picture" or "a web address" instead of a raw link.
- Practice-copy traps when checking night: flipping `data-rp-appearance` misses pop-ups and pages that draw later
  (they look white). Set `localStorage.adminThemeReso = "dark"` before loading to check the real thing.
