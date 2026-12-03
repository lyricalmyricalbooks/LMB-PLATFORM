# Sizes, colours, adding products and Google (3 December 2026)

Plan: https://claude.ai/artifact/AQxUnErQQEjgKx7nvu4Kcj (16 steps, approved by Julian 3 December 2026 with every
recommended pick: 250 combinations, keep 3 choices, photos per colour, a "Not made" switch, one-page editor).

## Step 1: choices as tags, the table follows as you type
- `ProductOptionsEditor.tsx`: each option is a card (`.be-opt`) with a "What it is" pick list (`nameChoices`: the type's
  own choices, then `OPTION_NAMES`, then a saved unknown name, then Other… with a name box committed on blur/Enter) and
  its choices as removable ovals (`.be-ovals`/`.be-oval`; the old `.be-tags` class belongs to product tags). Enter or a
  comma adds (`addValues`, pasted lists split), Backspace on an empty box removes the last, drag or Alt+arrow reorders
  (`moveValue`). A size-list row keeps its tap-on/off sizes plus an "Add your own" box.
- No more "Make the editions": 250 ms after a change that can be saved the editor calls `onApply(options)`.
  `BookEditor.applyOptions` returns false when the owner declines, and the rows go back to the saved options. It asks
  only when the change would drop stock or a plain edition (`gridStock` of the removed rows).
- `carryRenamedPicks` (shared/productOptions.ts): an option renamed where it stands moves each variant's pick to the new
  name, so its price, stock and SKU survive. A removed or swapped option carries nothing.
