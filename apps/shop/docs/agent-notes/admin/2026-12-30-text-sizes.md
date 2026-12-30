# Text sizes and spacing (30 December 2026)

Like the corner sizes: `shared/admin-look/adminThemes.css` holds them, every admin, designer, control room, join and
account-page sheet reads them, and `shared/admin-look/sizes.test.js` fails on a typed one.

- Text: `--rp-type-` tiny 11, small 13, body 15, lead 17, title 20, heading 24, display 28, hero 34.
- Gaps and padding: `--rp-gap-1` to `--rp-gap-12` = 2, 4, 6, 8, 10, 12, 14, 16, 20, 24, 28, 32.
- Left typed: figures over 36px, drawn marks under 9px (the live map's city names), 1px, space over 32px, margins,
  printed pages (`@media print`), emails, the shop website, the separate stockroom app's own sheets, `.tsx` class sizes.
- The older `--rp-text-*` and `--rp-space-*` names in `pressroom.css` now point at these.
- Phone inputs that need 16px to stop the zoom keep `max(16px, 1rem)` or read `--rp-type-lead` (17).
