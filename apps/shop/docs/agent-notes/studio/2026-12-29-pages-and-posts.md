# Pages and blog posts lead to the designer, and back (29 December 2026)

Follows `2026-12-29-one-collection.md`.

- `pageInDesigner(page)` (`admin/connections.ts`) is the one way in: a page opens as shoppers see it, a blog post opens on its
  words (`StudioLocation.writing`, `w=<its address>`), since a post is written and published there and has no Publish.
- Online store lists blog posts in their own card (`postRows`, newest five), apart from the pages. Hidden while the blog is off.
- The top search finds pages, posts and collections by name (`matchSite`). Pages are read at each visit to the box, so one
  made a minute ago in the designer is found.
- Reviews › Blog comments: each comment has "Open the post". A saved post that takes comments has "Read the comments", and
  "Back to designer" returns to that post's words (`openAdmin(place, writing)`).

Checked by `scripts/designer-links-check.mjs`; `admin-fixture.html?designer=1` has two posts and one waiting comment.
