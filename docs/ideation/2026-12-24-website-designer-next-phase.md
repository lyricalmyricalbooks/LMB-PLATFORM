# The website designer: what to build next (24 December 2026)

## Subject

The next phase of the Colophon website designer, after the big designer plan finishes. Seven ideas, best first. Nothing here is approved.

- **Still being built, so not listed:** blog and own-page layouts, finished pages to start from, finishing touches, a clothing shop and a services shop made by hand. After that, three to five real owners try the designer.
- **Passed over for now on 24 December, so not offered again:** the ten bolder ideas in the big designer plan. Where an idea below sits close to one, it says so.
- **What the reading found:**
  - The designer is strong at making a website. It does little to keep one fresh: a part can come and go by date, never because something sold out or an event ended (`apps/shop/src/app/features/site/sectionSchedule.ts:4`).
  - Publishing is all or nothing (`apps/shop/src/app/admin/themeStore.ts:197`).
  - A website can't open by itself on a date (`apps/shop/functions/themeSchedule.js:15`).
  - The shop's look stops at the website. Emails have their own colours and letters (`apps/shop/functions/emailTheme.js:20`).
  - Good photos decide whether a website looks good, and nothing tells an owner which photos to take (`apps/shop/src/app/admin/studio/makeItYours.ts:317`).
- **Limits every idea keeps:** no AI, no new monthly cost, nothing taken out of More choices, and no existing website changes until its owner says so.
- **How it was done:** code and notes were read, nothing was run. 34 ideas from four angles were merged to 27, with a few combinations among them, then a separate reviewer tried to knock each one down. No real owner has used the designer yet, so what owners need is reasoned, not measured.

Sizes: S is about a day's work, M is one release, L is several releases.

## Ranked ideas

### 1. The shop window

**Summary.** Split the front page the way a real shop is split. The shop stays put. The window, meaning the opening and the first row, is dressed again and again: one photo, a few words, up to five products, a colour. Each window goes up on its day and steps aside by itself when its reason ends: the date passed, the product sold out, the event is over. A plain window always waits underneath. A year's strip of windows can follow later.

**Basis.** `direct:`
- Dates are the only reason a part can come or go today: `type Scheduled = { settings?: { showFrom?: string; showUntil?: string } }` (`apps/shop/src/app/features/site/sectionSchedule.ts:4`).
- A finished countdown sits at zero: `const remaining = Math.max(0, target - now);` (`apps/shop/src/app/components/SectionComponents.tsx:3003`). With no date and no launch it starts a new day on each visit (`:2985`).
- Sold-out products are only counted on Home: "live books are sold out" (`apps/shop/src/app/admin/overview/storeHealth.ts:62`).

`external:` a shop display consultant advises that "each of these factors should run on a different schedule", windows included (https://vmid.squarespace.com/blog/how-often-to-change-up-retail-presentation).

**Why it matters.** It gives owners a reason to open the designer every week, and a sold-out product never fronts the shop. Every shopkeeper already understands changing a window.

**Watch.** Pages drawn by the server are kept for minutes and can be served older for up to a day (`apps/shop/functions/frontDoor.js:50`), so the swap needs a small server step.

**Size.** L. The first release, dressing the window and stepping aside, is M.

**Take it further**

```
/supermatt:grill-with-docs The shop window, for the Colophon website designer (repo LMB-PLATFORM, app in apps/shop).
Idea: the front page's opening and first row become a "window" the owner dresses again and again (one photo, a few words, up to five products, a colour). Each window goes up on a day and steps aside by itself when its reason ends (date passed, product sold out, event over). A plain window is always underneath. Later: a year strip.
Basis: only dates can show or hide a part today (apps/shop/src/app/features/site/sectionSchedule.ts:4). A finished countdown stays at zero (apps/shop/src/app/components/SectionComponents.tsx:3003) and one with no date restarts each visit (:2985). Sold out is only counted on Home (apps/shop/src/app/admin/overview/storeHealth.ts:62). Product rows have no stock rule (apps/shop/src/app/features/site/merchandising.ts:49). The calendar and planned looks exist (apps/shop/src/app/admin/studio/planCalendar.ts:62, apps/shop/functions/themeSchedule.js).
Known trap: server-drawn pages are cached (apps/shop/functions/frontDoor.js:50), so a stock or date swap needs a server step.
Why it matters: owners get a weekly reason to come back, and a sold-out product never fronts the shop.
Limits: no AI, no new running cost, existing websites stay the same until the owner chooses it, designs shown to Julian before any building.
```

### 2. Photo day

**Summary.** The chosen website writes its own shot list from its empty photo spots, such as "Opening photo: wide, leave the left side empty for your headline". The owner opens the list on a phone, sees each shape with an example, and takes the photo with the phone's normal camera. It lands in its spot in the private draft, cropped to fit. At the end they see the whole website with their own pictures.

**Basis.** `direct:`
- The set-up list says only "Replace the sample photos" and "Click one in the preview to change it." (`apps/shop/src/app/admin/studio/makeItYours.ts:317`).
- The guided prompt has one photo step for the whole website (`apps/shop/src/app/admin/studio/yoursPrompt.ts:11`).
- The product editor already opens a phone's camera (`apps/shop/src/app/admin/BookEditor.tsx:1723`).

`external:` Stensa, an iPhone app, sells layout guides and a shot list per product (https://trystensa.com/). It shows people want guidance. It doesn't show that this works inside a website.

**Why it matters.** Strong matched photos are what every website Julian admires has in common, and a starter loses its charm the moment weak photos replace the samples.

**Watch.** Sits near the parked "matching product photos". That one repairs photos afterwards; this one helps before they are taken. A frame drawn over the live camera is left out: on an iPhone it would probably give softer photos (not tested).

**Size.** L. The list and drop-in without per-photo guidance is M.

**Take it further**

```
/supermatt:grill-with-docs Photo day, for the Colophon website designer (repo LMB-PLATFORM, app in apps/shop).
Idea: the chosen website writes a shot list from its own photo spots (shape, where the words sit, an example). The owner opens it on a phone, takes each photo with the phone's normal camera, and it lands in its spot in the private draft, cropped to fit. It ends with the whole website in their own pictures.
Basis: set-up only says "Replace the sample photos" (apps/shop/src/app/admin/studio/makeItYours.ts:317). The guided prompt has one photo step (apps/shop/src/app/admin/studio/yoursPrompt.ts:11). The product editor already opens the phone camera (apps/shop/src/app/admin/BookEditor.tsx:1723). Prior art: https://trystensa.com/ (an iPhone app, not a website).
Known trap: nothing can be drawn over the phone's own camera, and an in-page camera probably gives softer photos on iPhone. Plan for guide first, normal camera second, fit afterwards.
Why it matters: matched photos decide whether a shop's website looks good, and nothing helps the owner take them.
Limits: no AI, no new running cost, near the parked "matching product photos" so say how it differs, designs shown to Julian before any building.
```

### 3. Opening day

**Summary.** Opening a shop becomes an event with a date. The owner picks the day. The coming-soon page counts down in the shop's look and collects names. At that hour the website opens by itself, and the people waiting get one email the owner has already read. If the shop can't take payment yet, it holds and says what is missing.

**Basis.** `direct:`
- The opening date is only words on a page: "Opening date on the coming-soon page (for example 12 January; empty hides it)", a text box (`apps/shop/src/app/admin/studio/styleSchema.ts:1065`).
- A planned publish leaves the coming-soon switch as it is unless the owner changed it inside the plan: `const LIVE_ONLY_KEYS = ["categories", "showUnderConstruction"];` (`apps/shop/functions/themeSchedule.js:15`). There is no "open on this day".

`external:` in a survey of 1,000 US adults, 51% of people who had built a website had abandoned a project at some point (https://allaboutcookies.org/web-builder-statistics).

**Why it matters.** The first invited shops are about to open. A public date gets a website finished, and someone is there on day one.

**Watch.** People who leave their email must confirm it first, so only they get the opening email.

**Size.** M.

**Take it further**

```
/supermatt:grill-with-docs Opening day, for the Colophon website designer (repo LMB-PLATFORM, app in apps/shop).
Idea: the owner picks an opening date. The coming-soon page counts down and collects names, the website opens by itself at that hour, and the people waiting get one email the owner has read first. If the shop can't take payment, it holds and says what is missing.
Basis: the opening date is a text box (apps/shop/src/app/admin/studio/styleSchema.ts:1065), shown as words (apps/shop/src/app/components/UnderConstructionWall.tsx:30). Planned looks leave the coming-soon switch as it is unless the owner changed it inside the plan (apps/shop/functions/themeSchedule.js:15). A launch clock already exists for products (apps/shop/src/shared/launchDay.ts).
Known traps: sign-ups there join the newsletter and must confirm first; opening is a server change; drawn pages lag a few minutes; check it against launches, waitlists and early access, built 24 December 2026.
Why it matters: the first invited shops are about to open, and a public date gets them finished with someone there on day one.
Limits: no AI, no new running cost, designs shown to Julian before any building.
```

### 4. Put just this live

**Summary.** An owner halfway through a redesign needs to change one line, such as "Closed Monday". They pick that part and choose "Put just this live". Before and after shows only that change, and the redesign stays private. Publish gets the same choice: a tick beside each change for what goes now.

**Basis.** `direct:`
- Publishing writes the whole draft as the live website: `const rev = await backend.write(expectedRev, snapshot, snapshot);` (`apps/shop/src/app/admin/themeStore.ts:197`).
- The designer can already move one named change between two designs: `export function restoreItem(draft: any, version: any, item: DiffItem): any` (`apps/shop/src/app/admin/studio/designDiff.ts:225`).

`external:` Webflow publishes a single page "without waiting for unrelated in-progress work to be ready", on its team plans (https://help.webflow.com/hc/en-us/articles/50064706725395-Publish-a-single-page).

**Why it matters.** Today a small fix either waits for the redesign or takes half of it live. With this, an owner can redesign slowly without fear.

**Watch.** A part that uses a new shared colour or font has to say so. Any publish ends a running "Try it first", and a planned look made earlier could undo the fix.

**Size.** M.

**Take it further**

```
/supermatt:grill-with-docs Put just this live, for the Colophon website designer (repo LMB-PLATFORM, app in apps/shop).
Idea: the owner publishes one part or one change while the rest of the redesign stays a private draft. Publish shows each change with a tick.
Basis: publishing writes the whole draft as the live design (apps/shop/src/app/admin/themeStore.ts:197). restoreItem moves one named change between designs (apps/shop/src/app/admin/studio/designDiff.ts:225). Prior art, whole pages only: https://help.webflow.com/hc/en-us/articles/50064706725395-Publish-a-single-page
Known traps: start from the live design and add one change, never the other way round; it needs its own transaction that keeps the draft and bumps the revision; a moved part depends on its neighbours; shared colours and fonts reach every page; any publish ends a running Try it first; a waiting planned look holds an older whole design (apps/shop/functions/themeSchedule.js:15).
Why it matters: a small fix never has to wait for a redesign, or drag half of it live.
Limits: no AI, no new running cost, designs shown to Julian before any building.
```

### 5. The shop's own mark

**Summary.** Ask the owner for one thing nobody else has: a scribble, a stamp, a line of handwriting. They photograph it on paper. Simple rules lift it off the page into one clean colour, with a slider for how much ink to keep. The designer then offers a few quiet places for it, including the empty bag, the thank-you page and the foot of emails.

**Basis.** `direct:`
- The place for it exists: "one picture, uploaded once in Studio › Look › Your drawing", for the footer, the missing page and the phone menu (`apps/shop/src/app/features/site/shopDrawing.tsx:1`).
- The owner has to arrive with a finished picture: "A picture with a see-through background works best." (`apps/shop/src/app/admin/studio/styleSchema.ts:236`).

**Why it matters.** "One thing that belongs only to that shop" is what Julian picked out in the websites he admires. This gives it to any shop in minutes, so two shops with the same starter stop looking alike.

**Watch.** Shadows and lined paper will need a second try. Emails need their own flat copy of the picture.

**Size.** M.

**Take it further**

```
/supermatt:grill-with-docs The shop's own mark, for the Colophon website designer (repo LMB-PLATFORM, app in apps/shop).
Idea: the owner photographs a scribble, stamp or handwriting on paper. Simple rules (no AI) lift it into a clean one-colour drawing, with a slider for how much ink to keep. The designer offers a few quiet places: empty bag, thank-you page, foot of emails, besides today's footer, missing page, phone menu and drawing-only opening.
Basis: the slot exists (apps/shop/src/app/features/site/shopDrawing.tsx:1), but it asks for a finished see-through picture (apps/shop/src/app/admin/studio/styleSchema.ts:236).
Known traps: shadows and lined paper; emails need a flattened picture; keep it restrained.
Why it matters: it gives every shop the one thing that is only theirs, which is what Julian admires in the websites he picked.
Limits: no AI, no new running cost, no existing website changes by itself, designs shown to Julian before any building.
```

### 6. Emails that match your website

**Summary.** Order confirmations, dispatch notes and newsletters take the website's logo, colours, corners and nearest safe letters in one press, with before and after beside the website. A later change of look offers to update the emails too.

**Basis.** `direct:`
- Emails have their own logo, colour and theme setting (`apps/shop/src/app/admin/customerEmail.tsx:16`).
- Every shop's emails use the same letters: `const FONT_BODY = "'Archivo', 'Helvetica Neue', Helvetica, Arial, sans-serif";` (`apps/shop/functions/emailTheme.js:20`), with Colophon's mint as the usual colour (`:16`).

**Why it matters.** Every customer sees the confirmation email, and after a carefully designed website it looks like someone else's shop.

**Watch.** Neighbour of the parked "your look, off the website", which was about printed things and posts, not emails. A shop's own font won't show in many email programs. Existing shops choose it; nothing changes by itself.

**Size.** M.

**Take it further**

```
/supermatt:grill-with-docs Emails that match your website, for the Colophon website designer (repo LMB-PLATFORM, app in apps/shop).
Idea: one press makes order, dispatch and newsletter emails wear the website's logo, colours, corners and nearest safe letters, with before and after. A later change of look offers to update them.
Basis: emails have their own logo, colour and theme (apps/shop/src/app/admin/customerEmail.tsx:16), fixed letters (apps/shop/functions/emailTheme.js:20) and Colophon's mint by default (:16).
Known traps: many email programs ignore a shop's own font; the server's emails and the admin's preview must stay the same; existing shops must choose it.
Why it matters: every customer sees the confirmation email, and today it doesn't look like the shop they bought from.
Limits: no AI, no new running cost, near the parked "your look, off the website" so keep print out, designs shown to Julian before any building.
```

### 7. Turn a website you designed into a starter

**Summary.** A tool for Julian, not for shops. Julian designs a website in the real designer on a test shop and presses one button. Its design, pages and photo spots are exported as the draft of a new starter, and the usual checks and Julian's yes finish it.

**Basis.** `direct:`
- The designer can already make one: "The whole website was rebuilt in Studio from the bakery one, using only its controls. All eight pages matched the starter pixel for pixel" (`apps/shop/docs/agent-notes/studio/2026-12-24-homeware-starter.md:42`). Menu links and sample products were not picked by hand.
- Adding one is still six hand-written steps across many lists (`apps/shop/docs/agent-notes/starter-maker.md:12`).

**Why it matters.** Only the homeware starter has been redone to Julian's taste. This would let Julian shape the others directly instead of describing them.

**Watch.** The button can't make the slow part: at least a dozen sample products, one matched photo shoot, four colour versions and the French words.

**Size.** L.

**Take it further**

```
/supermatt:grill-with-docs Turn a website you designed into a starter, for the Colophon website designer (repo LMB-PLATFORM, app in apps/shop).
Idea: an internal tool. Julian designs a website on a test shop in the real designer and exports it as the draft of a new starter. Checks, a pull request and Julian's yes finish it.
Basis: the homeware website was rebuilt with the designer's own controls (apps/shop/docs/agent-notes/studio/2026-12-24-homeware-starter.md:42). Adding a starter is six hand-written steps (apps/shop/docs/agent-notes/starter-maker.md:12).
Known traps: sample products, one licensed photo shoot, four colour versions and French words still need making; starters are entries in code (apps/shop/src/app/admin/studio/themeLibrary.ts:686); starters never add platform features.
Why it matters: only one starter has been redone to Julian's taste, and Julian could shape the others directly.
Limits: no AI, never offered to shops, no shop already using a starter changes.
```

## Cut

34 ideas came in: six are ranked above, 28 are here. Number 6 was made from the useful half of two of these.

| Idea | Why it was cut |
|---|---|
| A front page that keeps itself current | Duplicate, merged into 1 |
| A front window that is never out of date | Duplicate, merged into 1 |
| Approve a fresh window each Monday | Duplicate, merged into "One minute a month", then cut with it |
| The Big Day | Duplicate, merged into "Moments", then cut with it |
| A second version of photo day | Duplicate, merged into 2 |
| Nothing goes stale: a list of out-of-date parts | Duplicate, merged into 1 |
| Understudies for sold-out products | Inside 1; alone it is a loose end |
| A year of windows | The calendar exists; only useful after 1 |
| One minute a month | Another owner email beside the Monday summary; only useful after 1 |
| Moments: one form for a season | Overlaps 1, and launches, links and planned looks cover most of it since 24 December |
| Fix it on the live website from a phone | Cost over value for now: it needs a second way to save prices and products. 4 comes first |
| Beautiful with no photos | Mostly built: openings and product tiles without photos exist |
| Ten questions that fill the website | Would be a fourth guided start beside Make it yours and Mix your own |
| Start from your best product | Too close to the parked "Show me six" |
| The whole visit as one strip | The page camera only draws shop pages; its useful half is 6 |
| Emails built like website pages | Website parts don't survive in email programs; its useful half is 6 |
| Looks from real shops | No real shops yet, and it lends out what should be only theirs |
| Ask five people | Friends aren't shoppers, and it sits near the parked "Design together" |
| Where owners get stuck | Sound, but watching three to five owners, already planned, teaches more with so few shops |
| The making of, as a film | Basis refuted: the page camera makes pages, not pictures that can be filmed |
| Say it once: shop facts | Hours can rightly differ by place, and it is housekeeping |
| Hand it to someone good | No experts listed yet; the rest sits near the parked "Design together" |
| What came of each publish | Basis refuted: counts are for the whole shop per day, too noisy for a small one |
| What earns its place | Basis refuted: nothing counts how often a product was shown; needs real sales |
| Numbered issues | Basis refuted: the source is about print, and old issues would show sold-out goods |
| A live screen for the real window | Outside the focus: a screen for the pavement, not the designer |
| The twelve-thing shop | Better as a starter's front page than a feature |
| Answer once | Outside the focus: a product page feature, and the questions are private |
