# The settings check waits until the page is still

`scripts/studio-control-audit.mjs` compares the page before and after each change and leaves out parts that were moving.
When "Book card shadow" was the first control after a page change, both cards were still settling, so its effect was left
out and the check failed on every pull request that touched the designer (the shopper filters had shifted the order).
`baseline()` now looks again until nothing moves, up to six times.
