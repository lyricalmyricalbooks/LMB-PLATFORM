# Pickup and local delivery say what is missing, at the box

- `localProblems.ts` turns what stops a save into plain words for one box. The shared `validateLocalFulfillment` stays the
  judge (checkout uses the same check and offers nothing while anything saved is broken); this file only finds the box.
- Boxes are marked after the first try to save, or straight away when what is saved is already broken. Never while the
  owner first fills one in.
- "Fix before saving" sits under the top tiles. Each line goes to its box.
- `FoldSection` takes `needs`: it opens when something inside must be fixed.
- `TextField`, `TextArea` and `SelectField` let their label follow an `id` the page gives them.
