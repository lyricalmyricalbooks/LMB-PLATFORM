# Short lists on phones (24 December 2026)

Every `DataTable` row was a tall block on a phone (each cell on its own line under its column name). A row is now two
short lines: picture, name and the figure that matters, then the rest small.

- `phonePlaces` (`riso/components.tsx`) picks each cell's place; `Column.phone` overrides it ("end", "sub", "label",
  "act", "hide"). Check a new table at 390px: the figure on line one must be the one the owner looks for.
- A bare count keeps its column name ("Sent 12"); an empty cell ("-", "—") takes no room.
- A lead cell made with `PicName` puts both lines beside the picture.
- Tables with fields to type in pass `stackOnPhone="fields"` and keep one card a row (sizes and colours, receiving stock).
- Hide a cell only when the row says it another way or opens to it (a bill's due date is in its badge).
- Styles: the end of `riso/board.css`.
