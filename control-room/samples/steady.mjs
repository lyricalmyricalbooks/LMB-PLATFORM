// Imported first by make.mjs, so making the samples again gives the same file apart from what really changed (30 December
// 2026). Before this, every date and made-up id moved each time, so any two changes that made the file again clashed.
import crypto from "node:crypto";
import { syncBuiltinESMExports } from "node:module";

/** The moment the samples are made at. samples.js moves the dates to today, so this never needs to change. */
export const MADE_AT = "2026-12-28T15:00:00.000Z";

const RealDate = Date;
const at = RealDate.parse(MADE_AT);
globalThis.Date = class extends RealDate {
  constructor(...args) { super(...(args.length ? args : [at])); }
  static now() { return at; }
};

// Each file that makes ids has its own row of them, so a new made-up ticket doesn't also rename every app and message.
const made = new Map();
function steadyBytes(size) {
  const from = /([\w-]+\.m?js):\d+/.exec(new Error().stack.split("\n").filter((line) => !/steady\.mjs|node:/.test(line)).slice(1).join("\n"))?.[1] ?? "";
  const nth = (made.get(from) ?? 0) + 1;
  made.set(from, nth);
  return crypto.createHash("shake256", { outputLength: size }).update(`${from} ${nth}`).digest();
}
crypto.randomBytes = (size, done) => (done ? done(null, steadyBytes(size)) : steadyBytes(size));
crypto.randomUUID = () => steadyBytes(16).toString("hex").replace(/^(.{8})(.{4}).(.{3}).(.{3})(.{12})$/, "$1-$2-4$3-8$4-$5");
crypto.randomInt = (low, high) => (high === undefined ? steadyBytes(6).readUIntBE(0, 6) % low : low + (steadyBytes(6).readUIntBE(0, 6) % (high - low)));
globalThis.crypto.randomUUID = crypto.randomUUID;
Math.random = () => steadyBytes(6).readUIntBE(0, 6) / 2 ** 48;
syncBuiltinESMExports();
