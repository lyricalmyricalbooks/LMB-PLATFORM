// Names for what a move makes. The same run and the same product always give the same id, so a move that carries on
// after the page closed can't bring anything over twice, and taking it back knows exactly what it made. Pure.

/** 53-bit string hash (cyrb53), as a short word. */
function hash(text: string, seed: number): string {
  let a = 0xdeadbeef ^ seed, b = 0x41c6ce57 ^ seed;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

export const madeId = (run: string, kind: string, key: string): string => `mv${hash(`${run}|${kind}|${key}`, 1)}${hash(`${kind}|${key}|${run}`, 2)}`;

/** The old address's last word when it can be a product's address here too, or "". */
export function productSlug(oldPath: string | undefined): string {
  const last = String(oldPath || "").split(/[?#]/)[0].split("/").filter(Boolean).pop() || "";
  return /^[a-z0-9]+(-[a-z0-9]+)*$/.test(last) && /[a-z]/.test(last) && last.length <= 120 ? last : "";
}
