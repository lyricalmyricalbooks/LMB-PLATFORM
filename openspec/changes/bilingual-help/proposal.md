# Phase 41 — Bilingual help

Publish Canadian French help alongside the English centre. Keep article IDs stable across languages and preserve business filters. No account data or schema changes.

## Acceptance
Run node --test help/help.test.js and the platform walkthrough. Check /fr/help/ and /help/ at phone and desktop widths. Search for reservations with and without accents, open a booking answer, switch languages and confirm the same answer opens. Check that services exclude shipping.

## Release
Deploy the built platform site with both help pages and shared modules. Verify both routes and the French pricing link. Restore the previous hosting release together if modules or links fail.
