// Bank files (24 December 2026): the lines in a file the owner downloaded from any bank, kept beside the bank feed's own
// (bankFeed.js) and sorted the same way. Free, with no bank sign-in and nothing asked of the platform. Pure rules only:
// which lines are new, which the shop already has, and how an account's starting balance moves. bankFeed.js reads and saves.
//
// An account ({ id, name, kind, currency, start?, said?, foldedTo? }) lives in bankFeedState/main `accounts`:
//   start    { date, cents }  what was in it at the END of that day; every later line is added to it
//   said     { date, cents }  what the bank last said was in it at the end of that day (the file's own balance, or typed)
//   foldedTo "YYYY-MM-DD"     lines up to here were let go after a year and more, and are counted inside `start`
const { createHash } = require("node:crypto");

const ACCOUNT_KINDS = new Set(["everyday", "savings", "card", "other"]);
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const FILE_MAX = 3000;

const hash = (text) => createHash("sha256").update(text).digest("hex").slice(0, 24);
const realDay = (d) => DAY.test(String(d || "")) && !Number.isNaN(Date.parse(`${d}T00:00:00Z`)) && new Date(`${d}T00:00:00Z`).toISOString().slice(0, 10) === d;
const dayBefore = (d) => new Date(Date.parse(`${d}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
const money = (n) => Number.isSafeInteger(n) && Math.abs(n) <= 1e11;
const words = (name) => String(name || "").toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();
const cleanName = (name) => String(name || "").replace(/\s+/g, " ").trim().slice(0, 140);

/** A connected bank's account, which has no id of its own: the bank and the account's name together. */
const liveAccountId = (bankId, account) => `live-${hash(`${bankId}|${account}`)}`;
/** The account a saved line belongs to. */
const accountOf = (d) => String(d.accountId || "") || liveAccountId(d.bankId, d.account);

/** `{ date, cents }` when it is a real day and a whole number of cents, else null. */
function balance(b) {
  return b && realDay(b.date) && money(b.cents) ? { date: String(b.date), cents: b.cents } : null;
}

/** The file's lines as they may be kept, or null when any of them isn't a line. */
function cleanLines(list) {
  if (!Array.isArray(list) || !list.length || list.length > FILE_MAX) return null;
  const out = [];
  for (const l of list) {
    if (!l || !realDay(l.date) || !money(l.cents) || l.cents === 0) return null;
    out.push({ date: l.date, cents: l.cents, name: cleanName(l.name) || "Bank line" });
  }
  return out;
}

function cleanAccount(a) {
  const name = String(a?.name || "").replace(/\s+/g, " ").trim().slice(0, 60);
  const currency = String(a?.currency || "").toUpperCase();
  return name && ACCOUNT_KINDS.has(a?.kind) && /^[A-Z]{3}$/.test(currency) ? { name, kind: a.kind, currency } : null;
}

/**
 * What a file adds to an account. A line is one the shop already has when the account holds as many lines of that day and
 * amount as the file does: two files that overlap never bring the same line twice, and two coffees on one day both stay.
 * `held`: the account's saved lines. A line's id comes from its own facts, so a retry writes over itself.
 */
function newLines(account, held, incoming) {
  const key = (l) => `${l.date}|${l.cents}`;
  const have = new Map();
  for (const l of held) { const k = key(l); have.set(k, [...(have.get(k) || []), words(l.name)]); }
  const ids = new Set(held.map((l) => l.id));
  const fresh = [];
  let already = 0, tooOld = 0;
  const groups = new Map();
  for (const l of incoming) {
    if (account.foldedTo && l.date <= account.foldedTo) { tooOld += 1; continue; }
    groups.set(key(l), [...(groups.get(key(l)) || []), l]);
  }
  for (const [k, group] of groups) {
    const names = [...(have.get(k) || [])];
    // The ones with the same words go first, so what is left over is the line that is really new.
    const left = group.filter((l) => { const at = names.indexOf(words(l.name)); if (at < 0) return true; names.splice(at, 1); already += 1; return false; });
    for (const l of left) {
      if (names.length) { names.pop(); already += 1; continue; }
      let n = 0, id = "";
      do { id = `f-${hash(`${account.id}|${k}|${words(l.name)}|${n}`)}`; n += 1; } while (ids.has(id));
      ids.add(id);
      fresh.push({ id, ...l });
    }
  }
  return { fresh, already, tooOld };
}

const sumBetween = (lines, after, upTo) => lines.reduce((t, l) => (l.date > after && (!upTo || l.date <= upTo) ? t + l.cents : t), 0);

/**
 * The account after `fresh` lines joined `held` ones, with what the bank said (or null). The first balance the bank gives
 * sets where the account started, so it agrees from the first file. Older lines move the start back by what they add up
 * to: today's balance never changes because November came in after December.
 */
function withLines(account, held, fresh, said) {
  const next = { ...account };
  const all = [...held, ...fresh];
  const first = all.reduce((d, l) => (!d || l.date < d ? l.date : d), "");
  if (next.start && first && first <= next.start.date) {
    const date = dayBefore(first);
    next.start = { date, cents: next.start.cents - sumBetween(fresh, date, next.start.date) };
  }
  return withSaid(next, all, said);
}

/** The account with what the bank says is in it on one day. An older word than the last one changes nothing. */
function withSaid(account, lines, said) {
  if (!said) return account;
  const next = { ...account };
  if (!next.start) {
    const first = lines.reduce((d, l) => (!d || l.date < d ? l.date : d), "");
    const date = first && first <= said.date ? dayBefore(first) : said.date;
    next.start = { date, cents: said.cents - sumBetween(lines, date, said.date) };
  }
  if (!next.said || said.date >= next.said.date) next.said = said;
  return next;
}

/** The account once its lines up to `day` are let go: they are counted inside where it starts. */
function folded(account, lines, day) {
  const next = { ...account, foldedTo: !account.foldedTo || day > account.foldedTo ? day : account.foldedTo };
  if (next.start && next.start.date < day) next.start = { date: day, cents: next.start.cents + sumBetween(lines, next.start.date, day) };
  return next;
}

module.exports = { accountOf, balance, cleanAccount, cleanLines, dayBefore, folded, hash, liveAccountId, newLines, withLines, withSaid };
