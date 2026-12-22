// What's in an update, in the words shop owners read (the admin's What's new notes, apps/shop/src/app/admin/updates).
// Each shared release keeps the newest lines with its record, so the control room can say what the next update brings
// (control-room/sendUpdate.js) without having the shop's code on the server.
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

export const NOTES_KEPT = 60;
const FOLDER = join("apps", "shop", "src", "app", "admin", "updates");
const FILE = /^\d{4}-\d{2}-\d{2}-\d+.*\.ts$/;

/** A field's text from a note's file: `title: "…"`. */
function field(text, name) {
  const found = new RegExp(`^\\s*${name}:\\s*("(?:[^"\\\\\\n]|\\\\.)*")`, "m").exec(text)?.[1];
  try { return found ? JSON.parse(found) : null; } catch { return null; }
}

/** The newest notes of a built release, newest first: [{ id, date, title }]. A folder that can't be read gives none. */
export async function releaseNotes(buildDir, { keep = NOTES_KEPT } = {}) {
  const folder = join(buildDir, FOLDER);
  const files = (await readdir(folder).catch(() => [])).filter((name) => FILE.test(name)).sort().reverse().slice(0, keep);
  const notes = await Promise.all(files.map(async (name) => {
    const text = await readFile(join(folder, name), "utf8").catch(() => "");
    return { id: field(text, "id"), date: field(text, "date"), title: field(text, "title") };
  }));
  return notes.filter((note) => note.id && note.date && note.title).map((note) => ({ ...note, title: note.title.slice(0, 160) }));
}
