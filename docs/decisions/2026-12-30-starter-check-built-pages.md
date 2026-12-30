# The starter checks open a finished build (30 December 2026)

**Why:** Julian kept meeting merge trouble. Beyond the files that clash (`2026-12-30-files-that-clash.md`), a pull request that
stays open longer is overtaken more often. From 29 December to 30 December the median platform pull request took 30 minutes
from opened to merged. The walk through every starter's screens was the largest user of GitHub's machines: 3,552 of 15,591
machine minutes, on five machines per run, the slowest up to 21 minutes. All three repositories share 20 machines.

**Cause:** every screen starts from a fresh page, and each page came from the development server as 544 separate files.
`page.route()` also switched off the browser's memory of files it already had, so all 544 came again every time.

**Decision:**
- `starter-check.mjs` builds `demo.html` once and opens that, as the platform site serves it. The browser refuses every other
  address by itself (`--host-resolver-rules`), so its memory of files keeps working.
- The same screens, sizes, kinds of shop and accessibility rules are checked. The proof that CI's list of files is complete
  (`listCovers`) now reads which source files are in the scripts the pages asked for.
- Four starters at once instead of three, on four machines instead of five. Six at once left the machine so busy that a press
  on the right button took over 5 seconds and failed (first run of #1854), so a press may now take up to 20.

**Checked:** `starter-duo`, every screen: 5m00s before, 3m39s after, with a third of the check's own processor time. An unnamed
button planted in the header and a file missing from CI's list were both still caught.
