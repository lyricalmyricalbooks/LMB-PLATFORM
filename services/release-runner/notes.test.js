// What's new in an update, read from the admin's own notes (notes.js).
import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { releaseNotes } from "./notes.js";

test("the newest notes first; other files, half-written notes and a missing folder are left out", async (t) => {
  const build = await mkdtemp(join(tmpdir(), "notes-"));
  t.after(() => rm(build, { recursive: true, force: true }));
  assert.deepEqual(await releaseNotes(build), []);
  const folder = join(build, "apps", "shop", "src", "app", "admin", "updates");
  await mkdir(folder, { recursive: true });
  const note = (id, date, title) => `export default {\n  id: "${id}",\n  date: "${date}",\n  title: ${JSON.stringify(title)},\n} satisfies AppUpdate;\n`;
  await writeFile(join(folder, "2026-12-01-01-one.ts"), note("one", "2026-12-01", 'A "quoted" title'));
  await writeFile(join(folder, "2026-12-03-01-two.ts"), note("two", "2026-12-03", "x".repeat(300)));
  await writeFile(join(folder, "2026-12-04-01-half.ts"), "export default { id: 'half' }");
  await writeFile(join(folder, "index.ts"), note("no", "2026-12-09", "No"));
  const notes = await releaseNotes(build);
  assert.deepEqual(notes.map((n) => n.id), ["two", "one"]);
  assert.equal(notes[0].title.length, 160);
  assert.equal(notes[1].title, 'A "quoted" title');
  assert.equal((await releaseNotes(build, { keep: 1 })).length, 0, "the newest file is the half-written one");
});

test("the shop's real notes can be read", async () => {
  const notes = await releaseNotes(fileURLToPath(new URL("../../", import.meta.url)));
  assert.ok(notes.length > 20, `${notes.length} notes`);
});
