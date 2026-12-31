# A frozen test page is named and opened once more

31 December 2026.

On 30 December `websites-before-after` sat still for 25 minutes, and on 31 December `shop-speed` did the same after 22 of 24
websites. Both held a pull request until GitHub stopped them, and neither log said where. A page in the test browser had
stopped answering, and most Playwright steps wait for that without a limit.

`apps/shop/scripts/frozenPage.mjs` now puts a 90 second limit on every step of a page in those two checks. The website is
named in the log and opened once more in a new window; frozen twice, the check fails. It was tried by pausing a page's own
process mid-check: before, the check never ended; now it finishes, with the freeze in the log.

Why one retry and not none: the same websites passed on the next run and in 24 repeats here, so the freeze is the test
machine's. A page that freezes for shoppers freezes the second time too.

A new browser check that opens many pages should use `limited()` for its windows.
