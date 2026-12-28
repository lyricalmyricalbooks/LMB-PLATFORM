// A whole email file (Gmail's format=raw, or an .eml attached to one) as the same tree of parts Gmail's format=full
// gives, so mailbox.js reads both the same way. Written here because the server carries no packages. Only what a
// receipt needs: headers, nested parts, base64 and quoted-printable, character sets. Never throws on a broken email:
// what can't be read comes back empty.
const DEPTH_MAX = 12;
const PARTS_MAX = 12_000;

const bytesOf = (binary) => Buffer.from(binary, "latin1");
const decodeText = (bytes, charset) => {
  try { return new TextDecoder(charset || "utf-8").decode(bytes); } catch { return bytes.toString("utf8"); }
};
const quotedPrintable = (text) => text
  .replace(/[ \t]+(?=\r?\n|$)/g, "").replace(/=\r?\n/g, "")
  .replace(/=([0-9a-f]{2})/gi, (_m, hex) => String.fromCharCode(parseInt(hex, 16)));

/** Encoded words in a header (`=?utf-8?B?...?=`) and raw UTF-8 as plain words. */
export function headerText(value) {
  const joined = String(value ?? "").replace(/(\?=)\s+(?==\?)/g, "$1");
  if (!joined.includes("=?")) return /[\x80-\xff]/.test(joined) ? decodeText(bytesOf(joined)) : joined;
  return joined.replace(/=\?([^?\s]+)\?([bq])\?([^?]*)\?=/gi, (_m, charset, how, data) => {
    const bytes = how.toLowerCase() === "b" ? Buffer.from(data, "base64") : bytesOf(quotedPrintable(data.replace(/_/g, " ")));
    return decodeText(bytes, charset.split("*")[0]);
  });
}

/** `name=value` settings after a header's first word, with quotes, and RFC 2231's `name*=utf-8''...` form. */
function settings(value) {
  const out = {};
  for (const m of String(value ?? "").matchAll(/;\s*([a-z0-9-]+)(\*\d+)?(\*)?\s*=\s*(?:"((?:[^"\\]|\\.)*)"|([^;\s]*))/gi)) {
    let text = m[4] !== undefined ? m[4].replace(/\\(.)/g, "$1") : m[5];
    if (m[3]) {
      const bare = text.replace(/^[^']*'[^']*'/, "");
      try { text = decodeURIComponent(bare); } catch { text = bare; }
    }
    const name = m[1].toLowerCase();
    out[name] = m[2] ? (out[name] ?? "") + text : text;
  }
  return out;
}

/** The lines between one boundary and the next. Walks with indexOf, so a long email costs its length once. */
function sections(body, boundary) {
  const mark = `--${boundary}`;
  const out = [];
  let at = body.startsWith(mark) ? 0 : body.indexOf(`\n${mark}`) + 1;
  if (at === 0 && !body.startsWith(mark)) return out;
  while (out.length < PARTS_MAX) {
    const after = at + mark.length;
    if (body.startsWith("--", after)) break;
    const start = body.indexOf("\n", after) + 1;
    if (!start) break;
    const next = body.indexOf(`\n${mark}`, start - 1);
    out.push(body.slice(start, next < 0 ? undefined : Math.max(start, next)).replace(/\r$/, ""));
    if (next < 0) break;
    at = next + 1;
  }
  return out;
}

function part(binary, depth, budget) {
  budget.left -= 1;
  const gap = /^\r?\n/.test(binary) ? { index: 0, 0: "" } : /\r?\n\r?\n/.exec(binary);
  const head = gap ? binary.slice(0, gap.index) : binary;
  const body = gap ? binary.slice(gap.index + gap[0].length) : "";
  const headers = head.replace(/\r?\n[ \t]+/g, " ").split(/\r?\n/).flatMap((line) => {
    const colon = line.indexOf(":");
    return colon > 0 ? [{ name: line.slice(0, colon).trim(), value: headerText(line.slice(colon + 1).trim()) }] : [];
  });
  const raw = (name) => headers.find((h) => h.name.toLowerCase() === name)?.value ?? "";
  const type = (raw("content-type").split(";")[0].trim().toLowerCase() || "text/plain");
  const typed = settings(raw("content-type"));
  const placed = settings(raw("content-disposition"));
  const filename = headerText(placed.filename ?? typed.name ?? "").slice(0, 200);
  const node = { mimeType: type, filename, headers, body: { size: 0 }, parts: [] };
  if (depth > DEPTH_MAX || budget.left <= 0) return node;
  if (type.startsWith("multipart/")) {
    if (typed.boundary) node.parts = sections(body, typed.boundary).map((s) => part(s, depth + 1, budget));
    return node;
  }
  const how = raw("content-transfer-encoding").trim().toLowerCase();
  const nested = type === "message/rfc822" || /\.eml$/i.test(filename);
  if (how === "base64" && !nested && !type.startsWith("text/")) {
    const data = body.replace(/[^A-Za-z0-9+/]/g, "");
    node.body = { data, size: Math.floor(data.length * 3 / 4) };
    return node;
  }
  const bytes = how === "base64" ? Buffer.from(body, "base64") : how === "quoted-printable" ? bytesOf(quotedPrintable(body)) : bytesOf(body);
  if (nested) {
    node.mimeType = "message/rfc822";
    node.parts = [part(bytes.toString("latin1"), depth + 1, budget)];
    return node;
  }
  const kept = type.startsWith("text/") ? Buffer.from(decodeText(bytes, typed.charset), "utf8") : bytes;
  node.body = { data: kept.toString("base64"), size: kept.length };
  return node;
}

/** The email file's parts, in the shape of a Gmail message's `payload`. */
export const parseEmailFile = (bytes) => part(Buffer.from(bytes).toString("latin1"), 0, { left: PARTS_MAX });
