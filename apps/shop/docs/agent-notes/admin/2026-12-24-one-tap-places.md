# Channels: one-tap TikTok products, Snapchat and Reddit (24 December 2026)

- `Place.network` is the connection its products go through; `Place.postsNetwork` a second one that only posts (TikTok).
  Social posts lists `CHANNELS` only, so a products-only connection never shows as a place to post.
- `NetworkStatus.canPost === false` means products only: the page names the business that holds them, asks which one when
  there are several, and links to the place's own ads page instead of "Create a post".
- `functions/socialLink.js` picks the file (Reddit takes no CSV) and passes the country and business only to those networks.
- The platform side, rules and settings: `docs/social.md`. Registration words: `docs/social-approvals.md`.
