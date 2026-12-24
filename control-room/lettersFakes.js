// The pretend stores for letters to shops (letters.js). The real ones are shopLetters/<id> and shopLetterPhotos/<id> in
// the platform project, which no browser can read or write.
export function fakeLetters() {
  const rows = new Map();
  return {
    rows,
    get: async (id) => structuredClone(rows.get(id) ?? null),
    list: async () => structuredClone([...rows.values()]),
    create: async (id, row) => { if (rows.has(id)) return false; rows.set(id, structuredClone(row)); return true; },
    update: async (id, change) => { const next = change(structuredClone(rows.get(id) ?? null)); if (next) rows.set(id, structuredClone(next)); return next ?? null; },
    remove: async (id) => rows.delete(id),
  };
}
export function fakeLetterPhotos() {
  const rows = new Map();
  return { rows, get: async (id) => structuredClone(rows.get(id) ?? null), set: async (id, row) => void rows.set(id, structuredClone(row)) };
}
