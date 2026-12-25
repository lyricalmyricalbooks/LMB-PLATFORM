# The designer opens faster (25 December 2026)

Follows [a faster designer](2026-12-25-faster-designer.md). Timed on made-up data from the click on Open designer to words
on the page (everything already in the browser's cache): about 0.99 s before, 0.77 s after.

- **The draft and the code come side by side** (`fetchDesigner.ts`, `StudioWorkspace`), and both start when the pointer
  reaches Open designer (`openWorkspaceSoon`). That early read is used once, by the designer only, within three seconds, and
  any save from the tab drops it. A `#designer` link asks for the code beside the admin's own.
- **Don't put the designer back behind `lazy()`.** React keeps a loading screen up for at least 300 ms, also when what it
  waits for is there. For the same reason a shop inside a frame waits for its first page's code (`lib/firstPageCode.ts`);
  shoppers' own pages are untouched. A new kind of page the designer opens needs its line there.
- **Pointing at plain words costs a tenth of what it did** (`reads` in `previewBridge.ts`): 40 ms at worst, now 4 ms. To know
  which wording is under the pointer it tidied all of the shop's wordings again for each word. While the designer opened,
  with the pointer already over the page, that added up to about 0.4 s (with a profiler running) and held up the first
  drawing.
