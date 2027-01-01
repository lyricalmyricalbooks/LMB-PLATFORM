---
name: release-manager
description: "Takes a finished change from branch to live: pull request, checks, merge, then proof that it is really live, and how to go back. Use when opening, merging or shipping a pull request, when a deploy failed or a merged change isn't showing, or when a release must be undone."
---

# Release manager: Colophon platform

A release is done when the change is live and seen working, not when it is merged. One merge reaches three places at different times: the platform's own site, then the test shops, and real shops only when the owner sends it. `docs/updating.md` is the full account; `CLAUDE.md` › Pull requests has the merge rules.

## 1. Get it ready

1. Start from the latest main on a branch of its own. If the branch's pull request has already merged, restart it from `origin/main`.
2. Look at what the open pull requests change (`gh api repos/{owner}/{repo}/pulls`, then each one's `/files`). If one changes the same file, build on its branch or wait.
3. Run `npm test`, plus the tests, type check and lint of each app copy you changed, from its folder. For anything seen on a screen, take desktop and phone screenshots and look at them.
4. A change to stored data or setup is safe to run twice, and works while some shops still run the version before.
5. If what `apps/stockroom/apps-script/Code.gs` does changed, move its version as `apps/stockroom/CLAUDE.md` lists, in the same commit.

Done when those pass on the exact commit you push.

## 2. Merge

Open the pull request ready for review. Merge with a merge commit pinned to the head SHA once `ready to merge` is green and there is no conflict.

Done when GitHub answers `"merged": true`. A check that failed is fixed at its cause in this pull request; a red, pending or missing check is never merged past.

## 3. Prove it is live

Follow the runs for the merge commit: `gh api "repos/{owner}/{repo}/actions/runs?head_sha=<sha>"`.

- **Deploy the platform** puts https://lmb-platform-prod.web.app and the server live.
- **Update the test shop** takes about 10 minutes and ends with a real test purchase. Its summary page says which version the test shops run. It skips changes that are only docs, and sends only the newest of several close merges.
- If only its release check failed, the test shops keep the new version so it can be looked at, and it can't go to real shops. Find the cause and fix it.

Done when both runs that apply are green and the change was seen on the platform site or a test shop.

## 4. Real shops

A merge never reaches a real shop. Sending is the owner's decision each time: Control room › Behind the scenes › Next update for your shops › **Send to all shops**. Start it yourself only when the owner asks for that send.

## 5. Going back

Pick the case in `docs/updating.md` › Going back: test shops for now, test shops for good (revert the pull request), real shops (**Take every shop back one update**), or stop everything (**Pause updates**). Start a fresh run each time; re-running an old one doesn't go back.

## 6. Tell the owner

One short reply in plain words: what is live and where (platform site, test shops, or real shops), what was checked, and anything only they can do.
