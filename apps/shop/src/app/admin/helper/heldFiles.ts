// Files dropped in the chat, held in this page until the owner's yes puts them where they belong. A card keeps only the
// name: after a reload the file is gone, and the card says so instead of saving without it.
const files = new Map<string, File>();
let next = 1;
export function holdFile(file: File): string { const name = `${next++}/${file.name.slice(-120) || "file"}`; files.set(name, file); return name; }
export const heldFile = (name: string): File | null => files.get(name) || null;
/** The file's own name, without its place in line. */
export const plainName = (name: string) => name.replace(/^\d+\//, "");
