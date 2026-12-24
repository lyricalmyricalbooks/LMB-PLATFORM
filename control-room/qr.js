// A QR code for a campaign's link, drawn here so no other company is asked for one (ISO/IEC 18004). Text goes in as bytes
// at error level M, versions 1 to 10: up to 213 bytes, far more than any of our links. qr.test.js checks it.
const VERSIONS = [ // version: [error bytes in each block, [blocks, data bytes in each] …], level M
  null, [10, [1, 16]], [16, [1, 28]], [26, [1, 44]], [18, [2, 32]], [24, [2, 43]], [16, [4, 27]], [18, [4, 31]], [22, [2, 38], [2, 39]], [22, [3, 36], [2, 37]], [26, [4, 43], [1, 44]],
];
const ALIGN = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];

const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i += 1) { EXP[i] = x; EXP[i + 255] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; }
const times = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);

/** The error-correction bytes for one block. */
function errorBytes(data, count) {
  let poly = [1];
  for (let i = 0; i < count; i += 1) { const next = Array(poly.length + 1).fill(0); poly.forEach((c, j) => { next[j] ^= c; next[j + 1] ^= times(c, EXP[i]); }); poly = next; }
  const rest = [...data, ...Array(count).fill(0)];
  for (let i = 0; i < data.length; i += 1) { const lead = rest[i]; if (lead) poly.forEach((c, j) => { rest[i + j] ^= times(c, lead); }); }
  return rest.slice(data.length);
}

/** What is left of `value`, shifted up, after dividing by `by`: the check bits of the format and version marks. */
const checkBits = (value, by, bits) => { let rest = value << bits; for (let i = 31; i >= bits; i -= 1) if ((rest >>> i) & 1) rest ^= by << (i - bits); return (value << bits) | rest; };

const MASKS = [(r, c) => (r + c) % 2, (r) => r % 2, (r, c) => c % 3, (r, c) => (r + c) % 3, (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2, (r, c) => ((r * c) % 2) + ((r * c) % 3), (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2, (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2];

/** How hard a pattern is to read, by the standard's four rules: the mask with the least wins. */
function penalty(grid) {
  const size = grid.length;
  let score = 0, dark = 0;
  for (const at of [(a, b) => grid[a][b], (a, b) => grid[b][a]]) for (let a = 0; a < size; a += 1) {
    let run = 0, last = -1, seen = 0;
    for (let b = 0; b < size; b += 1) {
      const v = at(a, b) ? 1 : 0;
      run = v === last ? run + 1 : 1; last = v;
      if (run === 5) score += 3; else if (run > 5) score += 1;
      seen = ((seen << 1) | v) & 0x7ff;
      if (b >= 10 && (seen === 0x5d0 || seen === 0x05d)) score += 40;
    }
  }
  for (let r = 0; r < size; r += 1) for (let c = 0; c < size; c += 1) {
    dark += grid[r][c] ? 1 : 0;
    if (r && c && grid[r][c] === grid[r - 1][c] && grid[r][c] === grid[r][c - 1] && grid[r][c] === grid[r - 1][c - 1]) score += 3;
  }
  return score + Math.floor(Math.abs((dark * 100) / (size * size) - 50) / 5) * 10;
}

/** The code as rows of true (dark) and false. `mask` picks one of the eight patterns; the best is used without it. */
export function qrGrid(text, { mask = null } = {}) {
  const bytes = [...new TextEncoder().encode(text)];
  const room = (v) => VERSIONS[v].slice(1).reduce((n, [blocks, each]) => n + blocks * each, 0);
  let version = 1;
  while (version <= 10 && room(version) < bytes.length + (version < 10 ? 2 : 3)) version += 1;
  if (version > 10) throw new Error("That link is too long for a code.");

  // The bytes with their length in front, filled up to the version's size.
  const bits = [];
  const put = (value, count) => { for (let i = count - 1; i >= 0; i -= 1) bits.push((value >>> i) & 1); };
  put(4, 4); put(bytes.length, version < 10 ? 8 : 16); bytes.forEach((b) => put(b, 8));
  const total = room(version) * 8;
  put(0, Math.min(4, total - bits.length));
  while (bits.length % 8) bits.push(0);
  for (let i = 0; bits.length < total; i += 1) put(i % 2 ? 0x11 : 0xec, 8);
  const data = Array.from({ length: total / 8 }, (_, i) => parseInt(bits.slice(i * 8, i * 8 + 8).join(""), 2));

  // Split in blocks, each with its own error bytes, then woven together.
  const [errors, ...groups] = VERSIONS[version];
  const blocks = [];
  let from = 0;
  for (const [count, each] of groups) for (let i = 0; i < count; i += 1) { blocks.push(data.slice(from, from + each)); from += each; }
  const checks = blocks.map((block) => errorBytes(block, errors));
  const weave = (lists) => Array.from({ length: Math.max(...lists.map((l) => l.length)) }, (_, i) => lists.filter((l) => i < l.length).map((l) => l[i])).flat();
  const stream = [...weave(blocks), ...weave(checks)].flatMap((b) => Array.from({ length: 8 }, (_, i) => (b >>> (7 - i)) & 1));

  const size = 17 + version * 4;
  const fixed = Array.from({ length: size }, () => Array(size).fill(null));
  const set = (r, c, v) => { if (r >= 0 && c >= 0 && r < size && c < size) fixed[r][c] = Boolean(v); };
  for (const [r0, c0] of [[0, 0], [0, size - 7], [size - 7, 0]]) for (let r = -1; r < 8; r += 1) for (let c = -1; c < 8; c += 1) {
    const ring = Math.max(Math.abs(r - 3), Math.abs(c - 3));
    set(r0 + r, c0 + c, ring < 2 || ring === 3);
  }
  for (let i = 8; i < size - 8; i += 1) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  const spots = ALIGN[version];
  for (const r0 of spots) for (const c0 of spots) if (!["6 6", `6 ${spots.at(-1)}`, `${spots.at(-1)} 6`].includes(`${r0} ${c0}`)) for (let r = -2; r < 3; r += 1) for (let c = -2; c < 3; c += 1) set(r0 + r, c0 + c, Math.max(Math.abs(r), Math.abs(c)) !== 1);
  set(size - 8, 8, true);
  const format = (grid, m) => {
    const code = checkBits(m, 0x537, 10) ^ 0x5412; // level M is 00
    const bit = (i) => Boolean((code >>> i) & 1);
    for (let i = 0; i < 15; i += 1) {
      grid[i < 6 ? i : i < 8 ? i + 1 : size - 15 + i][8] = bit(i);
      grid[8][i < 8 ? size - 1 - i : i === 8 ? 7 : 14 - i] = bit(i);
    }
    grid[size - 8][8] = true;
  };
  format(fixed, 0);
  if (version > 6) {
    const code = checkBits(version, 0x1f25, 12);
    for (let i = 0; i < 18; i += 1) { const v = (code >>> i) & 1, a = Math.floor(i / 3), b = size - 11 + (i % 3); set(a, b, v); set(b, a, v); }
  }

  const draw = (m) => {
    const grid = fixed.map((row) => [...row]);
    let i = 0;
    for (let right = size - 1, up = true; right > 0; right -= 2, up = !up) {
      if (right === 6) right = 5;
      for (let n = 0; n < size; n += 1) for (const c of [right, right - 1]) {
        const r = up ? size - 1 - n : n;
        if (grid[r][c] !== null) continue;
        grid[r][c] = Boolean(stream[i]) !== (MASKS[m](r, c) === 0);
        i += 1;
      }
    }
    format(grid, m);
    return grid;
  };
  if (mask !== null) return draw(mask);
  return MASKS.map((_, m) => draw(m)).map((grid) => ({ grid, score: penalty(grid) })).reduce((best, one) => (one.score < best.score ? one : best)).grid;
}

/** The code as one drawing, with the quiet edge a camera needs around it. */
export function qrSvg(text, { ink = "#1f1e1b", paper = null, edge = 2 } = {}) {
  const grid = qrGrid(text);
  const size = grid.length + edge * 2;
  const path = grid.flatMap((row, r) => row.flatMap((dark, c) => (dark ? [`M${c + edge} ${r + edge}h1v1h-1z`] : []))).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges">${paper ? `<rect width="${size}" height="${size}" fill="${paper}"/>` : ""}<path fill="${ink}" d="${path}"/></svg>`;
}
