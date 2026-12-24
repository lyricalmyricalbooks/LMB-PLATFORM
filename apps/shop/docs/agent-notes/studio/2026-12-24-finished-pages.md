# Finished pages, Add a page and the Table part (24 December 2026)

- **Add a page** (`StudioAddPage.tsx`) lies over All pages: opened from All pages › Add a page and from Pages › New page. Each card is
  a real picture: the page doesn't exist yet, so `finishedPicture` hands the camera the page and its parts as if it did.
- `finishedPages.ts` is the list. A page is its own words (`body`, sentences that say what to write, never brackets or made-up facts)
  plus ordinary parts from `readyPart`, in the site's style (`inSiteStyle`). It is created as a draft with `sample: true`; the parts are
  one named change in the design. Submissions only for bookshops, Blog only while there is none.
- **Blank page** opens the plain form under Pages (`newPageRequest`). `pageStarters.ts` still serves Make it yours and the presets.
- A line above the page says when shoppers can't see it, with **Put it online**. The page itself goes online at once; its design with
  the next Publish, which the confirmation says and the notice offers.
- **Content width › In line with the page's own words** (`containerWidth: "page"`, class `.fm-page-col`): PageView sets `--page-col`.
  Every part of a finished page uses it, so all of them start at the same left edge.
- **Table** (`TableSection`): 2 to 6 columns, a row a block, three looks, title above or beside. On a phone it scrolls inside itself.
