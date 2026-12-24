# Add product keeps the name you type (24 December 2026)

- `nameFromTyping` (`src/shared/productTypes.ts`): the words typed in "What is it?" become the new product's title when
  they are a name (two words or more, not one of our types, holding a whole word of the picked type). Start blank keeps
  them too.
- `BookEditor` `onlyStartName`: a carried-over name alone never saves a draft by itself; it does once there is a photo,
  price, description or another name.
- The side list's Price and Stock opened the Basics tab (their section names were missing from `bookEditorTabs.ts`),
  and the customs part showed on every tab.
- `searchTypes` finds the type inside a whole product name ("fig and cedar candle" gives Candles) when nothing matches
  the words as a type; before, a real name found nothing.
- Julian turned down the first redesign of this flow (24 December 2026, start from a product you sell):
  https://claude.ai/artifact/6bchm8UykPmndQyYeSqbS4. Don't build it.
