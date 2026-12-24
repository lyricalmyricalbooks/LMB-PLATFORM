# Open designer, 24 December 2026

Julian: "i can't get to the shop designer in the online store area". The main Edit button left the live card whenever a
draft was waiting, and the draft's small grey "Edit" didn't say it opened the designer.

- `DesignHome.tsx` puts one black **Open designer** in the page header (`PageActions`), in every state: draft or none, open
  or not, and when the draft can't be read. It is the page's only primary button, so Publish on the draft is secondary.
- Owners read **the designer** everywhere outside it (buttons say "Open designer"). "Studio" stays the name in code. Words
  inside the designer itself belong to the designer's own work.
