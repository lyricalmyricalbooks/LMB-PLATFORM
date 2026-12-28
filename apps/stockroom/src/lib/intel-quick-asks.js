// @ts-check
// Deterministic zero-AI quick-ask matcher and answer formatter for the
// Stockroom Intelligence panel.
//
// Runs 100% offline with zero network calls and zero runtime dependencies.
// Only matches clear, whole-sentence, read-only questions whose answers come
// directly from src/lib/publisher-intel-tools.js. Anything analytical,
// comparative, generative, multi-condition, write-oriented, or naming an
// unknown book returns null so the AI path (or offline notice) handles it.

import { fmt, roundCents } from './money.js';
import { localDay, localDayPlus } from './calendar-day.js';

/**
 * @typedef {'low_stock' | 'inventory' | 'breakeven' | 'channel_mix' | 'sales_totals' | 'expenses' | 'missing_costs' | 'anomalies' | 'unpaid_consignment'} QuickAskKind
 *
 * @typedef {'queryCatalog' | 'querySales' | 'queryExpenses' | 'findAnomalies' | 'findMissingCosts'} QuickAskTool
 *
 * @typedef {{
 *   bookId?: string,
 *   bookTitle?: string,
 *   channel?: string,
 *   scope?: 'all' | 'business' | 'book',
 *   periodLabel?: string,
 *   dateFrom?: string,
 *   dateTo?: string,
 *   missingReceiptOnly?: boolean,
 *   reimbursementOnly?: boolean,
 *   categoryFocus?: boolean,
 * }} QuickAskMeta
 *
 * @typedef {{
 *   kind: QuickAskKind,
 *   tool: QuickAskTool,
 *   args: Record<string, unknown>,
 *   title: string,
 *   meta?: QuickAskMeta,
 * }} QuickAskMatch
 *
 * @typedef {{
 *   label: string,
 *   value: string,
 *   detail?: string,
 *   tone?: 'neutral' | 'good' | 'warn' | 'danger',
 * }} QuickIntelRow
 *
 * @typedef {{
 *   headline: string,
 *   rows: QuickIntelRow[],
 *   summary: string,
 *   canEscalateToAi: true,
 * }} QuickIntelAnswer
 *
 * @typedef {{
 *   id?: string,
 *   bookId?: string,
 *   title?: string,
 * }} BookLike
 */

const MAX_QUESTION_LEN = 160;

// Analytical, comparative, advisory, or generative phrasing always belongs to AI.
const REJECT_ANALYTICAL = /\b(why|should i|should we|compare|compared|comparing|comparison|versus|vs|forecast|predict|project|projection|recommend|advise|advice|explain|analyse|analyze|analysis|strategy|strategize|plan|suggest|suggestion|draft|write|email|compose|newsletter|what if|how can i|how do i|how should i|pay off|paid off|worth it|margin|margins|profit|profitable|profitability|roi|trend|trends|drop|dropped|dip|dipped|increase|improve|grow|reprint|better|worse|best selling|bestselling)\b/;

// Write / mutation intent must never resolve as a read-only quick ask.
const REJECT_WRITE = /\b(fix|edit|update|change|set|add|create|delete|remove|mark|assign|rename|propose|stage|import|export|send|apply|dismiss|undo|revert|clear|reset|void|recalculate|adjust|correct)\b/;
const REJECT_WRITE_LOG = /(?:^(?:record|log)\b|\b(?:record|log)\s+(?:a|an|the|my|this|that|new|\d+|sale|sales|expense|expenses|cost|costs|payment|consignment|shipment)\b)/;

// Compound clauses and unsupported filters must route to AI.
const REJECT_COMPOUND = /\b(and also|as well as|and then|and what|and how|and which|and show|and check|and find|and list|and tell|plus also|excluding|except|without counting|other than|apart from|instead of|rather than|grouped by|per month|month by month|every month)\b/;

// Unresolved pronoun references to an unnamed book.
const REJECT_PRONOUN_BOOK = /\b(this book|that book|this one|that one|has it|for it|of it)\b/;

/** @type {Record<string, string>} */
const ANOMALY_KIND_LABELS = {
  'missing-exchange-rate': 'Missing exchange rate',
  'amount-unknown': 'Unknown amount',
  'category-alias': 'Inconsistent category spelling',
  'possible-duplicate': 'Possible duplicate',
  'missing-receipt': 'Missing receipt',
};

/** @type {Array<[RegExp, string]>} */
const CHANNEL_TOKENS = [
  [/\bin person\b/, 'In Person'],
  [/\b(?:website|online)\b/, 'Website'],
  [/\bconsignment\b/, 'Consignment'],
  [/\bfairs?\b/, 'Fair'],
  [/\bpos\b/, 'POS'],
  [/\bdirect\b/, 'Direct'],
  [/\bevents?\b/, 'Event'],
];

/**
 * Normalize free text for deterministic whole-sentence matching.
 * Strips diacritics, apostrophes, and punctuation; collapses spaces.
 * @param {unknown} raw
 * @returns {string}
 */
function normalizeText(raw) {
  return String(raw == null ? '' : raw)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’‘`]/g, '')
    .replace(/[-–—/]/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Escape a literal string for safe insertion into a RegExp.
 * @param {string} s
 * @returns {string}
 */
function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Strip greeting/courtesy words without stripping action verbs.
 * @param {string} text
 * @returns {string}
 */
function stripCourtesy(text) {
  let out = text;
  let prev = '';
  while (out !== prev) {
    prev = out;
    out = out
      .replace(/^(?:hey|hi|hello|please)\s+/, '')
      .replace(/\s+(?:please|thanks|thank you|thx|right now|currently|at the moment|for me|so far|right away)$/, '')
      .trim();
  }
  return out;
}

/**
 * Strip optional polite request prefixes (e.g. "can you show me").
 * @param {string} text
 * @returns {string}
 */
function stripRequestPrefix(text) {
  return text
    .replace(/^(?:(?:can|could|would|will)\s+you\s+)?(?:please\s+)?(?:(?:tell me|show me|give me|pull up|look up|get me|show|list|display|check|find|get|run)\s+)?/, '')
    .trim();
}

/**
 * Collect normalized catalog book entries from either the BOOKS object map
 * (entries may omit `.id` and rely on object property name) or an array.
 * @param {Record<string, BookLike> | BookLike[] | null | undefined} books
 * @returns {Array<{ bookId: string, bookTitle: string, normTitle: string, shortTitle: string }>}
 */
function listBooks(books) {
  if (!books || typeof books !== 'object') return [];
  /** @type {Array<{ bookId: string, bookTitle: string, normTitle: string, shortTitle: string }>} */
  const entries = [];
  const pairs = Array.isArray(books)
    ? books.map((b, idx) => [String((b && (b.id || b.bookId)) || idx), b])
    : Object.entries(books);

  for (const [id, rawBook] of pairs) {
    if (!rawBook || typeof rawBook !== 'object') continue;
    const book = /** @type {BookLike} */ (rawBook);
    const bookId = String(book.id || book.bookId || id || '').trim();
    const bookTitle = String(book.title || '').trim();
    const normTitle = normalizeText(bookTitle);
    if (!bookId || !normTitle) continue;
    const shortTitle = normTitle.startsWith('the ') && normTitle.slice(4).length >= 4
      ? normTitle.slice(4)
      : '';
    entries.push({ bookId, bookTitle, normTitle, shortTitle });
  }
  entries.sort((a, b) => b.normTitle.length - a.normTitle.length);
  return entries;
}

/**
 * Resolve at most one book mentioned in the normalized question and replace its
 * span with `__BOOK__` so anchored intent patterns reject unknown titles.
 * @param {string} text
 * @param {Record<string, BookLike> | BookLike[] | null | undefined} books
 * @returns {{ text: string, bookId?: string, bookTitle?: string, ambiguous: boolean }}
 */
function extractBook(text, books) {
  const catalog = listBooks(books);
  if (!catalog.length) return { text, ambiguous: false };

  /** @type {Array<{ bookId: string, bookTitle: string, pattern: RegExp }>} */
  const matched = [];
  for (const entry of catalog) {
    const fullRe = new RegExp(`(^|\\s)${escapeRegex(entry.normTitle)}(?=$|\\s)`);
    if (fullRe.test(text)) {
      matched.push({ bookId: entry.bookId, bookTitle: entry.bookTitle, pattern: fullRe });
      continue;
    }
    if (entry.shortTitle) {
      const sameShort = catalog.filter(c => c.shortTitle === entry.shortTitle || c.normTitle === entry.shortTitle);
      if (sameShort.length === 1) {
        const shortRe = new RegExp(`(^|\\s)${escapeRegex(entry.shortTitle)}(?=$|\\s)`);
        if (shortRe.test(text)) {
          matched.push({ bookId: entry.bookId, bookTitle: entry.bookTitle, pattern: shortRe });
        }
      }
    }
  }

  if (matched.length === 0) return { text, ambiguous: false };
  if (matched.length > 1) return { text, ambiguous: true };

  const hit = matched[0];
  const replaced = text.replace(hit.pattern, '$1__BOOK__').replace(/\s+/g, ' ').trim();
  return { text: replaced, bookId: hit.bookId, bookTitle: hit.bookTitle, ambiguous: false };
}

/**
 * Extract at most one deterministic calendar period using local time.
 * @param {string} text
 * @param {Date} now
 * @returns {{ text: string, dateFrom?: string, dateTo?: string, periodLabel?: string, hasPeriod: boolean, ambiguous: boolean }}
 */
function extractPeriod(text, now) {
  const ref = now instanceof Date && !Number.isNaN(now.getTime()) ? now : new Date();
  const today = localDay(ref);
  const parts = today.split('-');
  const year = Number(parts[0]);
  const month = Number(parts[1]);

  /** @type {Array<{ re: RegExp, build: (m: RegExpMatchArray) => { dateFrom?: string, dateTo?: string, label: string } }>} */
  const specs = [
    {
      re: /\b(?:(?:in|for|during|over|from)\s+)?(?:the\s+)?(?:past|last)\s+(?:30|thirty)\s+days\b/,
      build: () => ({ dateFrom: localDayPlus(-29, ref), dateTo: today, label: 'the last 30 days' }),
    },
    {
      re: /\b(?:(?:in|for|during|over|from)\s+)?(?:the\s+)?(?:this week|(?:past|last)\s+(?:7|seven)\s+days)\b/,
      build: () => ({ dateFrom: localDayPlus(-6, ref), dateTo: today, label: 'the last 7 days' }),
    },
    {
      re: /\b(?:(?:in|for|during|over|from)\s+)?this month\b/,
      build: () => ({ dateFrom: `${parts[0]}-${parts[1]}-01`, dateTo: today, label: 'this month' }),
    },
    {
      re: /\b(?:(?:in|for|during|over|from)\s+)?last month\b/,
      build: () => {
        const start = new Date(year, month - 2, 1);
        const end = new Date(year, month - 1, 0);
        return { dateFrom: localDay(start), dateTo: localDay(end), label: 'last month' };
      },
    },
    {
      re: /\b(?:(?:in|for|during|over|from)\s+)?(?:this year|year to date|ytd)\b/,
      build: () => ({ dateFrom: `${parts[0]}-01-01`, dateTo: today, label: `this year (${parts[0]})` }),
    },
    {
      re: /\b(?:(?:in|for|during|over|from)\s+)?last year\b/,
      build: () => {
        const y = String(year - 1);
        return { dateFrom: `${y}-01-01`, dateTo: `${y}-12-31`, label: `last year (${y})` };
      },
    },
    {
      re: /\b(?:(?:in|for|during|over|from)\s+)?yesterday\b/,
      build: () => {
        const d = localDayPlus(-1, ref);
        return { dateFrom: d, dateTo: d, label: 'yesterday' };
      },
    },
    {
      re: /\b(?:(?:in|for|during|over|from)\s+)?today\b/,
      build: () => ({ dateFrom: today, dateTo: today, label: 'today' }),
    },
    {
      re: /\b(?:(?:in|for|during|over|from)\s+)?(20\d{2})\b/,
      build: (m) => ({ dateFrom: `${m[1]}-01-01`, dateTo: `${m[1]}-12-31`, label: m[1] }),
    },
    {
      re: /\b(?:(?:of|for)\s+)?all time\b/,
      build: () => ({ dateFrom: undefined, dateTo: undefined, label: 'all time' }),
    },
  ];

  let working = text;
  /** @type {{ dateFrom?: string, dateTo?: string, label: string } | null} */
  let found = null;
  let matchCount = 0;

  for (const spec of specs) {
    const m = working.match(spec.re);
    if (!m) continue;
    matchCount += 1;
    if (!found) found = spec.build(m);
    working = working.replace(spec.re, ' ').replace(/\s+/g, ' ').trim();
    // Check if the same pattern appears a second time (e.g. "2025 2026").
    if (spec.re.test(working)) matchCount += 1;
  }

  if (matchCount > 1) return { text, hasPeriod: true, ambiguous: true };
  if (!found) return { text, hasPeriod: false, ambiguous: false };
  return {
    text: working,
    dateFrom: found.dateFrom,
    dateTo: found.dateTo,
    periodLabel: found.label,
    hasPeriod: true,
    ambiguous: false,
  };
}

/**
 * Test if `body` matches any anchored pattern in `patterns`.
 * @param {string} body
 * @param {RegExp[]} patterns
 * @returns {boolean}
 */
function matchesAny(body, patterns) {
  return patterns.some(re => re.test(body));
}

// ── ANCHORED INTENT PATTERNS ─────────────────────────────────────────────────

const LOW_STOCK_PATTERNS = [
  /^(?:(?:my|the)\s+)?(?:low stock|low on stock)(?:\s+(?:report|alert|alerts|books|titles|list|status|summary))?$/,
  /^(?:which|what)\s+(?:books|titles)\s+(?:are\s+)?(?:low on stock|low stock|running low|running low on stock|out of stock|almost sold out|need reordering|need to reorder)$/,
  /^(?:what is|whats|what)\s+(?:low on stock|low stock|running low|running low on stock|out of stock|almost sold out|needs reordering)$/,
  /^(?:any\s+)?(?:books\s+)?(?:running low(?:\s+on stock)?|out of stock(?:\s+(?:books|titles))?|almost sold out|sold out books)$/,
  /^(?:what do i\s+)?(?:need to reorder|reorder\s+(?:alert|alerts|list|report|status))$/,
  /^(?:is|are)\s+__BOOK__\s+(?:low on stock|low stock|running low|running low on stock|out of stock|almost sold out)$/,
  /^(?:low stock|reorder status)\s+(?:for|of|on)\s+__BOOK__$/,
  /^does\s+__BOOK__\s+need\s+(?:reordering|to be reordered)$/,
];

const INVENTORY_PATTERNS = [
  /^(?:(?:what is|whats|what are)\s+)?(?:(?:my|the)\s+)?(?:current\s+|full\s+)?inventory(?:\s+(?:breakdown|report|status|summary|levels?))?$/,
  /^(?:(?:what is|whats|what are)\s+)?(?:(?:my|the)\s+)?(?:current\s+|catalog\s+|catalogue\s+|book\s+)?stock(?:\s+(?:levels?|breakdown|report|summary|status))?$/,
  /^(?:what is|whats)\s+in stock$/,
  /^books\s+in stock$/,
  /^(?:how much\s+)?stock\s+(?:do i have|is left|on hand)$/,
  /^how much stock$/,
  /^(?:my\s+)?copies on hand$/,
  /^how many\s+(?:copies|books)\s+(?:do i have(?:\s+(?:left|in stock|on hand))?|are\s+(?:left|in stock|on hand)|on hand|in stock)$/,
  /^where are\s+(?:all\s+)?my copies$/,
  // Book-specific inventory
  /^how many\s+(?:copies\s+of\s+)?__BOOK__\s+(?:copies\s+)?(?:do i have(?:\s+(?:left|in stock|on hand))?|are\s+(?:left|in stock|on hand)|in stock|left|on hand)?$/,
  /^how many copies\s+(?:are\s+)?(?:left|in stock|on hand)\s+(?:of|for)\s+__BOOK__$/,
  /^how much\s+(?:stock\s+(?:of|for)\s+__BOOK__|__BOOK__\s+stock)(?:\s+(?:do i have|is left))?$/,
  /^(?:(?:what is|whats)\s+(?:the\s+)?)?(?:stock|inventory|copies on hand)(?:\s+(?:levels?|breakdown|status|report))?\s+(?:for|of)\s+__BOOK__$/,
  /^(?:(?:what is|whats)\s+)?__BOOK__\s+(?:stock(?:\s+(?:levels?|breakdown|status))?|inventory(?:\s+breakdown)?|copies on hand)$/,
  /^copies of\s+__BOOK__\s+on hand$/,
  /^where are\s+(?:my\s+)?copies of\s+__BOOK__$/,
];

const BREAKEVEN_PATTERNS = [
  /^(?:(?:what is|whats)\s+)?(?:(?:my|the)\s+)?break\s?even(?:\s+(?:status|report|summary|progress))?$/,
  /^(?:which|what)\s+(?:books|titles)\s+(?:have\s+broken even|broke even)$/,
  /^(?:have\s+(?:my|any)\s+books\s+broken even|did\s+my\s+books\s+break even)$/,
  /^(?:which\s+book\s+is\s+)?closest to\s+(?:covering its (?:printing|production) cost|break\s?even|breaking even)$/,
  /^(?:printing|production)\s+costs?\s+(?:recovery|status)$/,
  /^have i\s+(?:covered|recovered)\s+(?:my\s+)?(?:printing|production)\s+costs?$/,
  /^how close\s+(?:am i|are my books)\s+to\s+(?:breaking even|break\s?even)$/,
  // Book-specific break-even
  /^(?:has\s+__BOOK__\s+(?:broken even|covered its (?:printing |production )?cost|recovered its (?:printing |production )?cost)|did\s+__BOOK__\s+break even|is\s+__BOOK__\s+at break\s?even)$/,
  /^(?:(?:what is|whats)\s+(?:the\s+)?)?break\s?even(?:\s+(?:status|progress|report))?\s+(?:for|of|on)\s+__BOOK__$/,
  /^__BOOK__\s+break\s?even(?:\s+(?:status|progress))?$/,
  /^how close is\s+__BOOK__\s+to\s+(?:breaking even|break\s?even)$/,
  /^how many\s+(?:more\s+)?copies\s+(?:to break\s?even on\s+__BOOK__|does\s+__BOOK__\s+need to break\s?even)$/,
];

const CHANNEL_MIX_PATTERNS = [
  /^(?:(?:what is|whats)\s+)?(?:(?:my|the)\s+)?(?:sales\s+)?channel\s+(?:mix|breakdown)$/,
  /^(?:(?:what are|what is|whats)\s+)?(?:(?:my|the)\s+)?(?:sales|revenue)\s+(?:breakdown\s+|split\s+)?by channel$/,
  /^breakdown by channel$/,
  /^sales channels$/,
  /^(?:which|what)\s+(?:sales\s+)?channel\s+(?:sells the most|is my top channel|brings in the most|has the most sales)$/,
  /^(?:(?:what is|whats)\s+)?(?:(?:my|the)\s+)?(?:top|best)\s+sales\s+channels?$/,
  /^where\s+(?:are\s+(?:my\s+)?sales coming from|do\s+(?:my\s+)?sales come from)$/,
  // Book-specific channel mix
  /^(?:(?:what is|whats)\s+)?(?:(?:the\s+)?sales\s+)?(?:channel mix|sales by channel|sales breakdown by channel|channel breakdown)\s+(?:for|of)\s+__BOOK__$/,
  /^__BOOK__\s+(?:channel mix|sales by channel)$/,
  /^where\s+(?:are|do)\s+__BOOK__\s+sales\s+(?:coming from|come from)$/,
];

const SALES_TOTALS_PATTERNS = [
  /^(?:(?:what are|what were|what is|whats)\s+)?(?:my\s+)?(?:total\s+)?(?:sales|revenue)(?:\s+(?:totals?|summary|report))?$/,
  /^(?:how much|what)\s+(?:did|have)\s+(?:i|we)\s+(?:sell|sold|make in sales|make in revenue)$/,
  /^how much revenue\s+(?:did|have)\s+(?:i|we)\s+(?:make|made|earn|earned)$/,
  /^(?:how many\s+(?:copies|books)\s+(?:did|have)\s+(?:i|we)\s+(?:sell|sold)|how many\s+(?:copies|books)\s+sold|(?:total\s+)?copies sold)$/,
  // Book-specific sales totals
  /^(?:(?:what are|what were|what is|whats)\s+)?(?:my\s+)?(?:total\s+)?(?:sales|revenue)(?:\s+totals?)?\s+(?:for|of)\s+__BOOK__$/,
  /^(?:total\s+)?__BOOK__\s+(?:sales|revenue)(?:\s+totals?)?$/,
  /^how much\s+(?:did|has)\s+__BOOK__\s+(?:sell|sold|make|made)$/,
  /^how many\s+(?:copies\s+of\s+)?__BOOK__\s+(?:did\s+(?:i|we)\s+sell|have\s+(?:i|we)\s+sold|sold)$/,
];

const EXPENSES_GENERAL_PATTERNS = [
  /^(?:(?:what are|what were|what is|whats)\s+)?(?:my\s+)?(?:total\s+)?(?:business\s+|book\s+)?(?:expenses?|spending|spend)(?:\s+(?:totals?|summary|report))?$/,
  /^(?:how much|what)\s+(?:did|have)\s+(?:i|we)\s+(?:spend|spent)(?:\s+on\s+(?:business|book)\s+expenses)?$/,
  // Book-specific expenses
  /^(?:(?:what are|what were|what is|whats)\s+)?(?:my\s+)?(?:total\s+)?expenses?\s+(?:for|of|on)\s+__BOOK__$/,
  /^(?:total\s+)?__BOOK__\s+expenses?(?:\s+totals?)?$/,
  /^how much\s+(?:did|have)\s+(?:i|we)\s+(?:spend|spent)\s+on\s+__BOOK__$/,
];

const EXPENSES_CATEGORY_PATTERNS = [
  /^(?:(?:what are|what were)\s+)?(?:my\s+)?(?:business\s+|book\s+)?(?:expenses?|spending|spend)\s+(?:breakdown\s+)?by category$/,
  /^(?:my\s+)?(?:business\s+|book\s+)?expenses?\s+(?:breakdown|categories)$/,
  /^(?:expenses?|spending)\s+by category\s+(?:for|of)\s+__BOOK__$/,
];

const EXPENSES_RECEIPT_PATTERNS = [
  /^(?:any\s+|do i have\s+)?(?:expenses?\s+)?(?:missing|without)\s+receipts?$/,
  /^(?:which\s+)?expenses?\s+(?:are\s+missing|have no|dont have)\s+receipts?$/,
  /^unreceipted expenses?$/,
  /^missing receipts?\s+(?:for|of)\s+__BOOK__$/,
];

const EXPENSES_REIMBURSEMENT_PATTERNS = [
  /^(?:my\s+)?(?:book\s+)?(?:expense\s+)?reimbursements?$/,
  /^(?:outstanding|unpaid)\s+(?:book\s+)?(?:expenses?|reimbursements?)$/,
  /^(?:what expenses are owed|who is owed for expenses)$/,
  /^(?:outstanding expenses|reimbursements?)\s+(?:for|of)\s+__BOOK__$/,
];

const MISSING_COSTS_PATTERNS = [
  /^(?:my\s+|any\s+)?(?:missing|unrecorded|forgotten|unlogged)\s+(?:costs?|expenses?|deductions?)$/,
  /^(?:what\s+(?:costs?|expenses?)\s+(?:am i missing|are missing)|what am i missing)$/,
  /^(?:any\s+)?(?:deduction|cost|expense)\s+gaps$/,
  /^costs with no record$/,
];

const ANOMALIES_PATTERNS = [
  /^(?:any\s+|my\s+)?(?:expense\s+|record\s+)?anomalies$/,
  /^(?:for\s+)?anomalies$/,
  /^(?:record|expense)\s+checks$/,
  /^my\s+(?:records|expenses)\s+for anomalies$/,
  /^(?:is\s+)?anything\s+filed under the wrong category$/,
  /^(?:which\s+expenses\s+are\s+(?:in|under)\s+the\s+)?wrong categor(?:y|ies)$/,
  /^(?:any\s+)?(?:miscategorized|miscategorised)\s+expenses$/,
  /^(?:any\s+|possible\s+|for\s+)?duplicate(?:\s+(?:expenses?|entries))?s?$/,
  /^(?:any\s+|expenses?\s+)?missing\s+(?:exchange|fx)\s+rates?$/,
  /^(?:any\s+)?(?:expenses?\s+with\s+)?unknown amounts?$/,
  /^(?:is\s+)?anything\s+(?:wrong with|look wrong in)\s+my\s+(?:expenses|records)$/,
];

const UNPAID_CONSIGNMENT_PATTERNS = [
  /^(?:any\s+|my\s+)?(?:unpaid|outstanding)\s+consignments?(?:\s+(?:sales|balances?))?$/,
  /^(?:my\s+)?consignment\s+(?:balances?|owed|receivables)$/,
  /^(?:my\s+|unpaid\s+|outstanding\s+)?(?:stockist|store|bookshop|shop)\s+balances?$/,
  /^unpaid\s+(?:stockists?|stores?|bookshops?|balances?)$/,
  /^(?:what|how much)\s+do\s+(?:my\s+)?(?:stockists?|stores?|bookshops?|shops?)\s+owe(?:\s+me)?$/,
  /^which\s+(?:stockists?|stores?|bookshops?|shops?)\s+(?:owe me|havent paid(?:\s+me)?)$/,
  /^(?:stockists?|stores?|bookshops?)\s+owe me$/,
  /^(?:who owes me(?:\s+money)?|how much am i owed|who hasnt paid(?:\s+me)?)$/,
  // Book-specific unpaid consignment
  /^(?:unpaid|outstanding)\s+consignments?(?:\s+(?:sales|balances?))?\s+(?:for|of)\s+__BOOK__$/,
  /^consignment balances?\s+(?:for|of)\s+__BOOK__$/,
  /^(?:who owes me|what do (?:stockists?|stores?|bookshops?) owe(?:\s+me)?)\s+(?:for|on)\s+__BOOK__$/,
];

/**
 * Strip a single explicit sales channel token if present (e.g. "website sales",
 * "sales on website"). Returns null channel if none matched.
 * @param {string} text
 * @returns {{ text: string, channel?: string, ambiguous: boolean }}
 */
function extractSalesChannel(text) {
  /** @type {Array<{ channel: string, re: RegExp }>} */
  const found = [];
  for (const [re, channel] of CHANNEL_TOKENS) {
    if (re.test(text)) found.push({ channel, re });
  }
  if (found.length === 0) return { text, ambiguous: false };
  if (found.length > 1) return { text, ambiguous: true };

  const hit = found[0];
  const stripped = text
    .replace(new RegExp(`\\b(?:on|from|via|through|at|for)\\s+(?:the\\s+)?${hit.re.source}\\b`), ' ')
    .replace(hit.re, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return { text: stripped, channel: hit.channel, ambiguous: false };
}

/**
 * Match a publisher's plain-English question to a deterministic zero-AI tool
 * call, or return `null` when the question should go to AI.
 *
 * @param {string} question
 * @param {Record<string, BookLike> | BookLike[] | null | undefined} books
 * @param {Date} [now]
 * @returns {QuickAskMatch | null}
 */
export function matchIntelQuickAsk(question, books, now = new Date()) {
  if (typeof question !== 'string') return null;
  const trimmed = question.trim();
  if (!trimmed || trimmed.length > MAX_QUESTION_LEN) return null;
  if (/[.!?]\s+\S/.test(trimmed)) return null;
  if ((trimmed.match(/\?/g) || []).length > 1) return null;

  const normalized = normalizeText(trimmed);
  if (!normalized) return null;

  // Strip greetings/courtesy first, then reject bare single-word inputs.
  const core = stripCourtesy(normalized);
  const coreWords = core.split(' ').filter(Boolean);
  if (coreWords.length < 2) return null;

  if (REJECT_ANALYTICAL.test(core)) return null;
  if (REJECT_WRITE.test(core) || REJECT_WRITE_LOG.test(core)) return null;
  if (REJECT_COMPOUND.test(core)) return null;

  // Strip polite request verbs ("can you show me", "find", "check", ...).
  const bodyRaw = stripRequestPrefix(core);
  if (!bodyRaw) return null;

  const bookRes = extractBook(bodyRaw, books);
  if (bookRes.ambiguous) return null;
  if (!bookRes.bookId && REJECT_PRONOUN_BOOK.test(bookRes.text)) return null;

  const periodRes = extractPeriod(bookRes.text, now);
  if (periodRes.ambiguous) return null;

  const skeleton = periodRes.text;
  const { bookId, bookTitle } = bookRes;
  const { dateFrom, dateTo, periodLabel, hasPeriod } = periodRes;

  /** @type {QuickAskMatch[]} */
  const candidates = [];

  // 1. Low stock (current state only — never match historical period asks)
  if (!hasPeriod && matchesAny(skeleton, LOW_STOCK_PATTERNS)) {
    candidates.push({
      kind: 'low_stock',
      tool: 'queryCatalog',
      args: { ...(bookId ? { bookId } : {}), includeBreakEven: false },
      title: bookTitle ? `Low-stock check: ${bookTitle}` : 'Low-stock check',
      meta: { ...(bookId ? { bookId, bookTitle } : {}) },
    });
  }

  // 2. Inventory breakdown (current state only)
  if (!hasPeriod && matchesAny(skeleton, INVENTORY_PATTERNS)) {
    candidates.push({
      kind: 'inventory',
      tool: 'queryCatalog',
      args: { ...(bookId ? { bookId } : {}), includeBreakEven: false },
      title: bookTitle ? `Stock breakdown: ${bookTitle}` : 'Inventory breakdown',
      meta: { ...(bookId ? { bookId, bookTitle } : {}) },
    });
  }

  // 3. Break-even status (current cumulative recovery only)
  if (!hasPeriod && matchesAny(skeleton, BREAKEVEN_PATTERNS)) {
    candidates.push({
      kind: 'breakeven',
      tool: 'queryCatalog',
      args: { ...(bookId ? { bookId } : {}), includeBreakEven: true },
      title: bookTitle ? `Break-even: ${bookTitle}` : 'Break-even status',
      meta: { ...(bookId ? { bookId, bookTitle } : {}) },
    });
  }

  // 4. Unpaid consignment (checked before sales_totals so "unpaid consignment sales"
  //    routes cleanly to unpaid_consignment; current unpaid balances only)
  if (!hasPeriod && matchesAny(skeleton, UNPAID_CONSIGNMENT_PATTERNS)) {
    candidates.push({
      kind: 'unpaid_consignment',
      tool: 'querySales',
      args: { channel: 'Consignment', ...(bookId ? { bookId } : {}) },
      title: bookTitle ? `Unpaid consignment: ${bookTitle}` : 'Unpaid consignment balances',
      meta: { ...(bookId ? { bookId, bookTitle } : {}) },
    });
  }

  // 5. Channel mix (supports optional book and optional period)
  if (matchesAny(skeleton, CHANNEL_MIX_PATTERNS)) {
    candidates.push({
      kind: 'channel_mix',
      tool: 'querySales',
      args: {
        ...(bookId ? { bookId } : {}),
        ...(dateFrom ? { dateFrom, dateTo } : {}),
      },
      title: bookTitle ? `Channel mix: ${bookTitle}` : 'Sales by channel',
      meta: {
        ...(bookId ? { bookId, bookTitle } : {}),
        ...(periodLabel ? { periodLabel, dateFrom, dateTo } : {}),
      },
    });
  }

  // 6. Sales totals (supports optional book, optional channel, optional period)
  const chanRes = extractSalesChannel(skeleton);
  if (!chanRes.ambiguous && !/\b(?:unpaid|outstanding)\b/.test(skeleton)) {
    const salesSkeleton = chanRes.text;
    const barePeriodSales = hasPeriod && /^(?:sales|revenue)$/.test(salesSkeleton);
    if (barePeriodSales || matchesAny(salesSkeleton, SALES_TOTALS_PATTERNS)) {
      candidates.push({
        kind: 'sales_totals',
        tool: 'querySales',
        args: {
          ...(bookId ? { bookId } : {}),
          ...(chanRes.channel ? { channel: chanRes.channel } : {}),
          ...(dateFrom ? { dateFrom, dateTo } : {}),
        },
        title: bookTitle ? `Sales totals: ${bookTitle}` : 'Sales totals',
        meta: {
          ...(bookId ? { bookId, bookTitle } : {}),
          ...(chanRes.channel ? { channel: chanRes.channel } : {}),
          ...(periodLabel ? { periodLabel, dateFrom, dateTo } : {}),
        },
      });
    }
  }

  // 7. Expenses (general totals, by category, missing receipts, reimbursements)
  const isBusinessScope = /\bbusiness\b/.test(skeleton);
  const isBookScope = !!bookId || /\bbook\b/.test(skeleton);
  const expenseScope = bookId || isBookScope ? 'book' : (isBusinessScope ? 'business' : 'all');

  if (matchesAny(skeleton, EXPENSES_RECEIPT_PATTERNS)) {
    candidates.push({
      kind: 'expenses',
      tool: 'queryExpenses',
      args: {
        scope: expenseScope,
        ...(bookId ? { bookId } : {}),
        ...(dateFrom ? { dateFrom, dateTo } : {}),
        missingReceiptOnly: true,
      },
      title: 'Expenses missing receipts',
      meta: {
        scope: expenseScope,
        ...(bookId ? { bookId, bookTitle } : {}),
        ...(periodLabel ? { periodLabel, dateFrom, dateTo } : {}),
        missingReceiptOnly: true,
      },
    });
  } else if (matchesAny(skeleton, EXPENSES_REIMBURSEMENT_PATTERNS)) {
    candidates.push({
      kind: 'expenses',
      tool: 'queryExpenses',
      args: {
        scope: 'book',
        ...(bookId ? { bookId } : {}),
        ...(dateFrom ? { dateFrom, dateTo } : {}),
      },
      title: bookTitle ? `Expense reimbursements: ${bookTitle}` : 'Book expense reimbursements',
      meta: {
        scope: 'book',
        ...(bookId ? { bookId, bookTitle } : {}),
        ...(periodLabel ? { periodLabel, dateFrom, dateTo } : {}),
        reimbursementOnly: true,
      },
    });
  } else if (matchesAny(skeleton, EXPENSES_CATEGORY_PATTERNS)) {
    candidates.push({
      kind: 'expenses',
      tool: 'queryExpenses',
      args: {
        scope: expenseScope,
        ...(bookId ? { bookId } : {}),
        ...(dateFrom ? { dateFrom, dateTo } : {}),
      },
      title: bookTitle ? `Expenses by category: ${bookTitle}` : 'Expenses by category',
      meta: {
        scope: expenseScope,
        ...(bookId ? { bookId, bookTitle } : {}),
        ...(periodLabel ? { periodLabel, dateFrom, dateTo } : {}),
        categoryFocus: true,
      },
    });
  } else if ((hasPeriod && /^(?:business\s+|book\s+)?expenses?$/.test(skeleton)) || matchesAny(skeleton, EXPENSES_GENERAL_PATTERNS)) {
    candidates.push({
      kind: 'expenses',
      tool: 'queryExpenses',
      args: {
        scope: expenseScope,
        ...(bookId ? { bookId } : {}),
        ...(dateFrom ? { dateFrom, dateTo } : {}),
      },
      title: bookTitle ? `Expenses: ${bookTitle}` : (expenseScope === 'business' ? 'Business expenses' : 'Expense totals'),
      meta: {
        scope: expenseScope,
        ...(bookId ? { bookId, bookTitle } : {}),
        ...(periodLabel ? { periodLabel, dateFrom, dateTo } : {}),
      },
    });
  }

  // 8. Missing costs / record gaps (whole press, no book/period filter)
  if (!bookId && !hasPeriod && matchesAny(skeleton, MISSING_COSTS_PATTERNS)) {
    candidates.push({
      kind: 'missing_costs',
      tool: 'findMissingCosts',
      args: {},
      title: 'Missing costs in your records',
      meta: {},
    });
  }

  // 9. Expense anomalies / record checks (whole press, optional period)
  if (!bookId && matchesAny(skeleton, ANOMALIES_PATTERNS)) {
    candidates.push({
      kind: 'anomalies',
      tool: 'findAnomalies',
      args: {
        scope: 'all',
        ...(dateFrom ? { dateFrom, dateTo } : {}),
      },
      title: 'Record checks',
      meta: {
        ...(periodLabel ? { periodLabel, dateFrom, dateTo } : {}),
      },
    });
  }

  // Require an unambiguous single-intent match.
  if (candidates.length !== 1) return null;
  return candidates[0];
}

// ── FORMATTING HELPERS ───────────────────────────────────────────────────────

/**
 * @param {unknown} v
 * @returns {number}
 */
function safeNum(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

/**
 * @param {number} n
 * @param {string} singular
 * @param {string} [pluralWord]
 * @returns {string}
 */
function plural(n, singular, pluralWord = `${singular}s`) {
  return `${n} ${n === 1 ? singular : pluralWord}`;
}

/**
 * @param {Record<string, unknown>} toolResult
 * @returns {string}
 */
function truncationNote(toolResult) {
  if (!toolResult || !toolResult.truncated) return '';
  return `Showing ${safeNum(toolResult.returned)} of ${safeNum(toolResult.matched)} matching records.`;
}

/**
 * @param {unknown} paid
 * @returns {boolean}
 */
function isUnpaidConsignmentStatus(paid) {
  const status = String(paid || '').trim().toLowerCase();
  if (status === 'paid' || status === 'settled' || status === 'n/a') return false;
  return !status || status === 'pending' || status === 'unpaid' || status === 'overdue' || status === 'due' || status === 'open';
}

// ── INTENT FORMATTERS ────────────────────────────────────────────────────────

/**
 * @param {QuickAskMatch} match
 * @param {Record<string, any>} res
 * @returns {QuickIntelAnswer}
 */
function formatLowStock(match, res) {
  const list = Array.isArray(res.rows) ? res.rows : [];
  if (!list.length) {
    return {
      headline: 'No books in your catalogue yet',
      rows: [],
      summary: 'Add a book to track stock levels and low-stock alerts.',
      canEscalateToAi: true,
    };
  }

  const flagged = list
    .filter(r => safeNum(r.onHand) === 0 || (safeNum(r.lowStockThreshold) > 0 && safeNum(r.onHand) <= safeNum(r.lowStockThreshold)))
    .sort((a, b) => safeNum(a.onHand) - safeNum(b.onHand) || String(a.title || '').localeCompare(String(b.title || '')));

  if (!flagged.length) {
    if (match.meta?.bookId && list.length === 1) {
      const r = list[0];
      const onHand = safeNum(r.onHand);
      const threshold = safeNum(r.lowStockThreshold);
      return {
        headline: `${r.title} is in stock (${plural(onHand, 'copy', 'copies')} on hand)`,
        rows: [{
          label: String(r.title || 'Book'),
          value: `${onHand} on hand`,
          detail: threshold > 0 ? `Alert threshold ${threshold}` : 'No alert threshold set',
          tone: 'good',
        }],
        summary: threshold > 0
          ? `Above its low-stock threshold of ${threshold}.`
          : 'No low-stock threshold is set for this book.',
        canEscalateToAi: true,
      };
    }
    return {
      headline: 'No books are low on stock',
      rows: [],
      summary: `Checked ${plural(list.length, 'book')}. None are out of stock or at their alert threshold.`,
      canEscalateToAi: true,
    };
  }

  const outCount = flagged.filter(r => safeNum(r.onHand) === 0).length;
  const lowCount = flagged.length - outCount;

  /** @type {QuickIntelRow[]} */
  const rows = flagged.map(r => {
    const onHand = safeNum(r.onHand);
    const threshold = safeNum(r.lowStockThreshold);
    const onConsign = safeNum(r.onConsignment);
    const parts = [];
    if (threshold > 0) parts.push(`threshold ${threshold}`);
    if (onConsign > 0) parts.push(`${onConsign} on consignment`);
    return {
      label: String(r.title || 'Book'),
      value: onHand === 0 ? 'Out of stock (0)' : `${onHand} on hand`,
      detail: parts.join(' · ') || undefined,
      tone: onHand === 0 ? 'danger' : 'warn',
    };
  });

  const headline = match.meta?.bookId && flagged.length === 1
    ? `${flagged[0].title} is ${safeNum(flagged[0].onHand) === 0 ? 'out of stock' : 'low on stock'}`
    : `${plural(flagged.length, 'book')} ${flagged.length === 1 ? 'is' : 'are'} low or out of stock`;

  return {
    headline,
    rows,
    summary: `${plural(outCount, 'book')} out of stock and ${plural(lowCount, 'book')} at or below threshold across ${plural(list.length, 'catalogue title')}.`,
    canEscalateToAi: true,
  };
}

/**
 * @param {QuickAskMatch} match
 * @param {Record<string, any>} res
 * @returns {QuickIntelAnswer}
 */
function formatInventory(match, res) {
  const list = Array.isArray(res.rows) ? res.rows : [];
  if (!list.length) {
    return {
      headline: 'No books in your catalogue yet',
      rows: [],
      summary: 'Once you add books, instant stock breakdowns will appear here.',
      canEscalateToAi: true,
    };
  }

  if (match.meta?.bookId && list.length === 1) {
    const r = list[0];
    const onHand = safeNum(r.onHand);
    const pubOnHand = safeNum(r.publisherOnHand);
    const authorHeld = safeNum(r.authorHeld);
    const directSold = safeNum(r.directSold);
    const consignSold = safeNum(r.consignSold);
    const onConsign = safeNum(r.onConsignment);
    const printed = safeNum(r.printed);
    const gratuities = safeNum(r.gratuities);
    const writtenOff = safeNum(r.writtenOff);
    const unaccounted = safeNum(r.unaccounted);
    const threshold = safeNum(r.lowStockThreshold);

    const runNotes = [
      gratuities ? `${gratuities} gifted` : '',
      writtenOff ? `${writtenOff} written off` : '',
      unaccounted ? `${unaccounted} unaccounted` : '',
    ].filter(Boolean).join(' · ');

    /** @type {QuickIntelRow[]} */
    const rows = [
      {
        label: 'On hand',
        value: String(onHand),
        detail: authorHeld > 0 ? `${pubOnHand} publisher · ${authorHeld} author-held` : 'Publisher stock',
        tone: onHand === 0 ? 'danger' : (threshold > 0 && onHand <= threshold ? 'warn' : 'good'),
      },
      {
        label: 'Sold',
        value: String(directSold + consignSold),
        detail: `${directSold} direct · ${consignSold} consignment`,
        tone: 'neutral',
      },
      {
        label: 'On consignment',
        value: String(onConsign),
        detail: 'At stockists',
        tone: 'neutral',
      },
      {
        label: 'Print run',
        value: String(printed),
        detail: runNotes || 'All copies accounted for',
        tone: 'neutral',
      },
    ];

    return {
      headline: `${r.title}: ${plural(onHand, 'copy', 'copies')} on hand`,
      rows,
      summary: `Derived from your ledger: ${onHand} on hand, ${directSold} direct sold, ${consignSold} consignment sold, ${onConsign} on consignment.`,
      canEscalateToAi: true,
    };
  }

  let totalOnHand = 0;
  let totalDirect = 0;
  let totalConsign = 0;
  let totalAtStores = 0;

  /** @type {QuickIntelRow[]} */
  const rows = list.map(r => {
    const onHand = safeNum(r.onHand);
    const directSold = safeNum(r.directSold);
    const consignSold = safeNum(r.consignSold);
    const onConsign = safeNum(r.onConsignment);
    const printed = safeNum(r.printed);
    const threshold = safeNum(r.lowStockThreshold);
    totalOnHand += onHand;
    totalDirect += directSold;
    totalConsign += consignSold;
    totalAtStores += onConsign;

    const parts = [`${directSold} direct sold`, `${consignSold} consignment sold`];
    if (onConsign > 0) parts.push(`${onConsign} on consignment`);
    if (printed > 0) parts.push(`${printed} printed`);

    return {
      label: String(r.title || 'Book'),
      value: `${onHand} on hand`,
      detail: parts.join(' · '),
      tone: onHand === 0 ? 'danger' : (threshold > 0 && onHand <= threshold ? 'warn' : 'neutral'),
    };
  });

  return {
    headline: `${plural(totalOnHand, 'copy', 'copies')} on hand across ${plural(list.length, 'book')}`,
    rows,
    summary: `Totals: ${totalOnHand} on hand, ${totalDirect + totalConsign} sold (${totalDirect} direct, ${totalConsign} consignment), ${totalAtStores} on consignment.`,
    canEscalateToAi: true,
  };
}

/**
 * @param {QuickAskMatch} match
 * @param {Record<string, any>} res
 * @returns {QuickIntelAnswer}
 */
function formatBreakEven(match, res) {
  const list = Array.isArray(res.rows) ? res.rows : [];
  if (!list.length) {
    return {
      headline: 'No books in your catalogue yet',
      rows: [],
      summary: 'Add a book and its production cost to track break-even progress.',
      canEscalateToAi: true,
    };
  }

  if (match.meta?.bookId && list.length === 1) {
    const r = list[0];
    const be = r.breakEven;
    if (!be) {
      return {
        headline: `${r.title}: production cost not set`,
        rows: [{
          label: String(r.title || 'Book'),
          value: 'Cost not set',
          detail: 'Add a production cost in the catalogue to track break-even.',
          tone: 'neutral',
        }],
        summary: 'Break-even progress appears once a production cost is recorded for this book.',
        canEscalateToAi: true,
      };
    }
    const cur = String(r.currency || 'CAD');
    const pct = safeNum(be.percentRecovered);
    const remaining = roundCents(safeNum(be.stillToRecover));
    const atList = safeNum(be.copiesNeededAtListPrice);
    const atAvg = safeNum(be.copiesNeededAtAveragePrice);
    const cost = roundCents(safeNum(r.productionCost));

    /** @type {QuickIntelRow[]} */
    const rows = [
      {
        label: 'Recovered',
        value: `${pct}%`,
        detail: be.recovered ? 'Printing cost covered' : `${fmt(remaining, cur)} left to recover`,
        tone: be.recovered ? 'good' : 'warn',
      },
    ];
    if (!be.recovered) {
      rows.push({
        label: 'Copies needed at list price',
        value: String(atList),
        detail: atAvg > 0 ? `${atAvg} at average sale price` : undefined,
        tone: 'neutral',
      });
    }
    rows.push({
      label: 'Production cost',
      value: fmt(cost, cur),
      detail: safeNum(r.listPrice) > 0 ? `List price ${fmt(roundCents(safeNum(r.listPrice)), cur)}` : undefined,
      tone: 'neutral',
    });

    return {
      headline: be.recovered
        ? `${r.title} has broken even (${pct}%)`
        : `${r.title} is ${pct}% toward break-even`,
      rows,
      summary: be.recovered
        ? `${r.title} has recovered its ${fmt(cost, cur)} production cost.`
        : `${r.title} still has ${fmt(remaining, cur)} to recover (${plural(atList, 'copy', 'copies')} at list price).`,
      canEscalateToAi: true,
    };
  }

  const tracked = list.filter(r => r && r.breakEven);
  const untracked = list.filter(r => !r || !r.breakEven);
  const inProgress = tracked
    .filter(r => !r.breakEven.recovered)
    .sort((a, b) => safeNum(b.breakEven.percentRecovered) - safeNum(a.breakEven.percentRecovered));
  const recovered = tracked
    .filter(r => r.breakEven.recovered)
    .sort((a, b) => safeNum(b.breakEven.percentRecovered) - safeNum(a.breakEven.percentRecovered));
  const ordered = [...inProgress, ...recovered, ...untracked];

  let headline = 'No production costs recorded yet';
  if (inProgress.length > 0 && recovered.length > 0) {
    headline = `${plural(recovered.length, 'book')} broken even; ${inProgress[0].title} closest at ${safeNum(inProgress[0].breakEven.percentRecovered)}%`;
  } else if (inProgress.length > 0) {
    headline = `${inProgress[0].title} is closest to breaking even (${safeNum(inProgress[0].breakEven.percentRecovered)}%)`;
  } else if (recovered.length > 0) {
    headline = `All ${plural(recovered.length, 'tracked book')} have broken even`;
  }

  /** @type {QuickIntelRow[]} */
  const rows = ordered.map(r => {
    if (!r.breakEven) {
      return {
        label: String(r.title || 'Book'),
        value: 'Production cost not set',
        detail: 'Add a production cost to track break-even',
        tone: 'neutral',
      };
    }
    const be = r.breakEven;
    const cur = String(r.currency || 'CAD');
    const pct = safeNum(be.percentRecovered);
    const remaining = roundCents(safeNum(be.stillToRecover));
    const atList = safeNum(be.copiesNeededAtListPrice);
    const cost = roundCents(safeNum(r.productionCost));
    return {
      label: String(r.title || 'Book'),
      value: be.recovered ? `Broken even (${pct}%)` : `${pct}%`,
      detail: be.recovered
        ? `Covered ${fmt(cost, cur)}`
        : `${fmt(remaining, cur)} left · ${plural(atList, 'copy', 'copies')} at list`,
      tone: be.recovered ? 'good' : 'warn',
    };
  });

  const parts = [
    `${plural(recovered.length, 'book')} broken even`,
    `${plural(inProgress.length, 'book')} still recovering`,
  ];
  if (untracked.length) parts.push(`${plural(untracked.length, 'book')} without a production cost`);

  return {
    headline,
    rows,
    summary: `${parts.join(', ')}.`,
    canEscalateToAi: true,
  };
}

/**
 * @param {QuickAskMatch} match
 * @param {Record<string, any>} res
 * @returns {QuickIntelAnswer}
 */
function formatChannelMix(match, res) {
  const channels = Array.isArray(res.byChannel) ? res.byChannel : [];
  const totals = Array.isArray(res.totalsByCurrency) ? res.totalsByCurrency : [];
  const period = match.meta?.periodLabel || 'all time';
  const subject = match.meta?.bookTitle ? `${match.meta.bookTitle} · ${period}` : period;

  if (!channels.length) {
    return {
      headline: `No sales recorded for ${subject}`,
      rows: [],
      summary: 'No matching sales were found in this period.',
      canEscalateToAi: true,
    };
  }

  const singleOverallCurrency = totals.length === 1;
  const totalOverallRev = singleOverallCurrency ? safeNum(totals[0].revenue) : 0;
  const totalUnits = channels.reduce((n, c) => n + safeNum(c.units), 0);

  const sorted = [...channels].sort((a, b) => (
    singleOverallCurrency
      ? safeNum(b.revenue) - safeNum(a.revenue)
      : safeNum(b.units) - safeNum(a.units)
  ));

  /** @type {QuickIntelRow[]} */
  const rows = sorted.map(ch => {
    const curs = Array.isArray(ch.currencies) ? ch.currencies : [];
    const units = safeNum(ch.units);
    const count = safeNum(ch.count);

    // NEVER sum or print a combined currency amount when a channel spans > 1 currency.
    if (curs.length === 1) {
      const rev = roundCents(safeNum(ch.revenue));
      const revText = fmt(rev, curs[0]);
      const share = singleOverallCurrency && totalOverallRev > 0
        ? Math.round((rev / totalOverallRev) * 100)
        : null;
      return {
        label: String(ch.channel || 'Direct'),
        value: share != null ? `${revText} (${share}%)` : revText,
        detail: `${plural(units, 'copy', 'copies')} across ${plural(count, 'sale')}`,
        tone: 'neutral',
      };
    }

    return {
      label: String(ch.channel || 'Direct'),
      value: plural(units, 'copy', 'copies'),
      detail: `${plural(count, 'sale')} · mixed currencies (${curs.join(', ')})`,
      tone: 'neutral',
    };
  });

  const lead = sorted[0];
  const leadCurs = Array.isArray(lead.currencies) ? lead.currencies : [];
  const headline = singleOverallCurrency && leadCurs.length === 1
    ? `Channel mix (${subject}): ${lead.channel} leads with ${fmt(roundCents(safeNum(lead.revenue)), leadCurs[0])}`
    : `Channel mix (${subject}): ${plural(totalUnits, 'copy', 'copies')} across ${plural(channels.length, 'channel')}`;

  const curSummary = totals
    .map(t => `${fmt(roundCents(safeNum(t.revenue)), t.code)} (${plural(safeNum(t.units), 'copy', 'copies')})`)
    .join(' · ');
  const trunc = truncationNote(res);

  return {
    headline,
    rows,
    summary: `Totals: ${curSummary}.${totals.length > 1 ? ' Currencies are kept separate.' : ''}${trunc ? ` ${trunc}` : ''}`,
    canEscalateToAi: true,
  };
}

/**
 * @param {QuickAskMatch} match
 * @param {Record<string, any>} res
 * @returns {QuickIntelAnswer}
 */
function formatSalesTotals(match, res) {
  const totals = Array.isArray(res.totalsByCurrency) ? res.totalsByCurrency : [];
  const byBook = Array.isArray(res.byBook) ? res.byBook : [];
  const period = match.meta?.periodLabel || 'all time';
  const channelLabel = match.meta?.channel ? `${match.meta.channel} sales` : 'Sales';
  const subject = match.meta?.bookTitle ? `${match.meta.bookTitle} · ${period}` : period;

  if (!totals.length) {
    return {
      headline: `No ${channelLabel.toLowerCase()} for ${subject}`,
      rows: [],
      summary: 'No matching sales were found (voided sales and gifted copies are excluded).',
      canEscalateToAi: true,
    };
  }

  const totalUnits = totals.reduce((n, t) => n + safeNum(t.units), 0);
  const totalCount = totals.reduce((n, t) => n + safeNum(t.count), 0);
  const currencyHeadline = totals
    .map(t => fmt(roundCents(safeNum(t.revenue)), t.code))
    .join(' · ');

  /** @type {QuickIntelRow[]} */
  const rows = totals.map(t => ({
    label: `${t.code} total`,
    value: fmt(roundCents(safeNum(t.revenue)), t.code),
    detail: `${plural(safeNum(t.units), 'copy', 'copies')} across ${plural(safeNum(t.count), 'sale')}`,
    tone: 'good',
  }));

  if (!match.meta?.bookId && byBook.length > 0) {
    const sortedBooks = [...byBook].sort((a, b) => safeNum(b.units) - safeNum(a.units));
    for (const b of sortedBooks) {
      rows.push({
        label: String(b.book || b.bookId || 'Book'),
        value: fmt(roundCents(safeNum(b.revenue)), String(b.currency || 'CAD')),
        detail: plural(safeNum(b.units), 'copy', 'copies'),
        tone: 'neutral',
      });
    }
  }

  const trunc = truncationNote(res);
  return {
    headline: `${channelLabel} (${subject}): ${currencyHeadline}`,
    rows,
    summary: `${plural(totalUnits, 'copy', 'copies')} across ${plural(totalCount, 'sale')} (voided sales and gifted copies excluded; consignment reflects your publisher cut).${totals.length > 1 ? ' Currencies are kept separate.' : ''}${trunc ? ` ${trunc}` : ''}`,
    canEscalateToAi: true,
  };
}

/**
 * @param {QuickAskMatch} match
 * @param {Record<string, any>} res
 * @returns {QuickIntelAnswer}
 */
function formatExpenses(match, res) {
  const totals = Array.isArray(res.totalsByCurrency) ? res.totalsByCurrency : [];
  const byCategory = Array.isArray(res.byCategory) ? res.byCategory : [];
  const reimbursement = Array.isArray(res.reimbursement) ? res.reimbursement : [];
  const rawRows = Array.isArray(res.rows) ? res.rows : [];
  const matched = safeNum(res.matched);
  const rowsWithCad = safeNum(res.rowsWithCadFigure);
  const totalCAD = roundCents(safeNum(res.totalCAD));
  const missingReceipts = safeNum(res.missingReceipts);
  const period = match.meta?.periodLabel || 'all time';
  const trunc = truncationNote(res);

  // Reimbursements view
  if (match.meta?.reimbursementOnly) {
    const open = reimbursement.filter(r => safeNum(r.outstanding) > 0);
    if (!open.length) {
      return {
        headline: 'No outstanding book expense reimbursements',
        rows: reimbursement.map(r => ({
          label: String(r.book || r.bookId || 'Book'),
          value: `${fmt(roundCents(safeNum(r.settled)), String(r.code || 'CAD'))} settled`,
          detail: plural(safeNum(r.settledCount), 'expense'),
          tone: 'good',
        })),
        summary: reimbursement.length
          ? 'All tracked book expenses have been settled.'
          : 'No book expenses needing reimbursement were found.',
        canEscalateToAi: true,
      };
    }
    return {
      headline: `${plural(open.length, 'book')} with outstanding expense reimbursements`,
      rows: open.map(r => {
        const code = String(r.code || 'CAD');
        const settled = roundCents(safeNum(r.settled));
        return {
          label: String(r.book || r.bookId || 'Book'),
          value: `${fmt(roundCents(safeNum(r.outstanding)), code)} owed`,
          detail: `${plural(safeNum(r.outstandingCount), 'open expense')}${settled > 0 ? ` · ${fmt(settled, code)} settled` : ''}`,
          tone: 'warn',
        };
      }),
      summary: 'Figures match the Expenses ledger totals (gifted copies and unapproved author entries excluded).',
      canEscalateToAi: true,
    };
  }

  // Missing receipts view
  if (match.meta?.missingReceiptOnly) {
    if (!matched) {
      return {
        headline: `No expenses missing receipts (${period})`,
        rows: [],
        summary: 'Every recorded expense in this view has a receipt attached.',
        canEscalateToAi: true,
      };
    }
    // NOTE: queryExpenses totalsByCurrency stores summed expense amounts under `.revenue`.
    const currencyStr = totals.map(t => fmt(roundCents(safeNum(t.revenue)), t.code)).join(' · ');
    /** @type {QuickIntelRow[]} */
    const rows = rawRows.slice(0, 10).map(r => ({
      label: String(r.description || r.category || 'Expense'),
      value: fmt(roundCents(safeNum(r.amount)), String(r.currency || 'CAD')),
      detail: [r.date, r.category, r.book || 'Business'].filter(Boolean).join(' · '),
      tone: 'warn',
    }));
    return {
      headline: `${plural(matched, 'expense')} missing a receipt (${period})`,
      rows,
      summary: `Totals without receipts: ${currencyStr}.${trunc ? ` ${trunc}` : ''}`,
      canEscalateToAi: true,
    };
  }

  if (!matched) {
    return {
      headline: `No expenses recorded (${period})`,
      rows: [],
      summary: 'No matching non-voided expenses were found in this scope.',
      canEscalateToAi: true,
    };
  }

  // NOTE: queryExpenses totalsByCurrency stores summed expense amounts under `.revenue`.
  const currencyStr = totals.map(t => fmt(roundCents(safeNum(t.revenue)), t.code)).join(' · ');

  /** @type {QuickIntelRow[]} */
  const rows = [];
  if (totals.length > 1) {
    for (const t of totals) {
      rows.push({
        label: `${t.code} total`,
        value: fmt(roundCents(safeNum(t.revenue)), t.code),
        detail: plural(safeNum(t.count), 'expense'),
        tone: 'neutral',
      });
    }
    if (rowsWithCad > 0) {
      rows.push({
        label: 'Stamped CAD total',
        value: fmt(totalCAD, 'CAD'),
        detail: `${rowsWithCad} of ${matched} expenses have a stamped CAD figure`,
        tone: 'neutral',
      });
    }
  }

  for (const cat of byCategory) {
    const curs = Array.isArray(cat.currencies) ? cat.currencies : [];
    const allStampedCad = rowsWithCad === matched;
    const pureSingleCur = curs.length === 1 && (curs[0] === 'CAD' || rowsWithCad === 0);

    if (allStampedCad) {
      rows.push({
        label: String(cat.category || 'Other'),
        value: fmt(roundCents(safeNum(cat.total)), 'CAD'),
        detail: plural(safeNum(cat.count), 'expense'),
        tone: 'neutral',
      });
    } else if (pureSingleCur) {
      rows.push({
        label: String(cat.category || 'Other'),
        value: fmt(roundCents(safeNum(cat.total)), curs[0]),
        detail: plural(safeNum(cat.count), 'expense'),
        tone: 'neutral',
      });
    } else {
      // Never print a mixed-currency category figure as a single currency when
      // foreign rows lack a stamped CAD conversion.
      rows.push({
        label: String(cat.category || 'Other'),
        value: plural(safeNum(cat.count), 'expense'),
        detail: `Mixed currencies (${curs.join(', ')}) — some rows lack a stamped CAD rate`,
        tone: 'warn',
      });
    }
  }

  const scopePrefix = match.meta?.bookTitle
    ? `${match.meta.bookTitle} expenses`
    : (match.meta?.scope === 'business'
      ? 'Business expenses'
      : (match.meta?.categoryFocus ? 'Expenses by category' : 'Expenses'));

  const summaryParts = [plural(matched, 'expense')];
  if (rowsWithCad > 0 && (rowsWithCad < matched || totals.length > 1)) {
    summaryParts.push(`stamped CAD total ${fmt(totalCAD, 'CAD')} (${rowsWithCad} of ${matched} rows)`);
  }
  if (missingReceipts > 0) {
    summaryParts.push(`${plural(missingReceipts, 'expense')} missing a receipt`);
  }
  const openReimb = reimbursement.filter(r => safeNum(r.outstanding) > 0);
  if (openReimb.length) {
    const reimbText = openReimb
      .map(r => `${r.book}: ${fmt(roundCents(safeNum(r.outstanding)), String(r.code || 'CAD'))}`)
      .join(', ');
    summaryParts.push(`outstanding book reimbursements: ${reimbText}`);
  }
  if (totals.length > 1) summaryParts.push('currencies are kept separate');

  return {
    headline: `${scopePrefix} (${period}): ${currencyStr}`,
    rows,
    summary: `${summaryParts.join(' · ')}.${trunc ? ` ${trunc}` : ''}`,
    canEscalateToAi: true,
  };
}

/**
 * @param {QuickAskMatch} _match
 * @param {Record<string, any>} res
 * @returns {QuickIntelAnswer}
 */
function formatMissingCosts(_match, res) {
  const gaps = Array.isArray(res.rows) ? res.rows : [];
  const totalLikely = roundCents(safeNum(res.totalLikelyAmount));
  const hidden = safeNum(res.snoozedOrDismissed);
  const matched = safeNum(res.matched) || gaps.length;
  const trunc = truncationNote(res);

  if (!gaps.length) {
    return {
      headline: 'No missing cost gaps spotted',
      rows: [],
      summary: hidden > 0
        ? `No open record gaps found (${hidden} snoozed or dismissed).`
        : 'Your recorded activity has matching cost entries.',
      canEscalateToAi: true,
    };
  }

  /** @type {QuickIntelRow[]} */
  const rows = gaps.slice(0, 12).map(g => {
    const est = g.likelyAmount != null ? roundCents(safeNum(g.likelyAmount)) : 0;
    return {
      label: String(g.title || g.category || 'Unrecorded cost'),
      value: est > 0 ? `~${fmt(est, 'CAD')}` : String(g.category || 'Gap'),
      detail: [g.category, g.amountBasis || g.detail].filter(Boolean).join(' · ') || undefined,
      tone: 'warn',
    };
  });

  // Policy: report strictly as gaps in records, never as tax advice or claimability.
  const summaryParts = ['These are gaps in your records based on past activity, not tax guidance.'];
  if (hidden > 0) summaryParts.push(`${hidden} snoozed or dismissed.`);
  if (trunc) summaryParts.push(trunc);

  return {
    headline: totalLikely > 0
      ? `${plural(matched, 'possible missing cost')} (~${fmt(totalLikely, 'CAD')} likely)`
      : `${plural(matched, 'possible missing cost')} spotted in your records`,
    rows,
    summary: summaryParts.join(' '),
    canEscalateToAi: true,
  };
}

/**
 * @param {QuickAskMatch} _match
 * @param {Record<string, any>} res
 * @returns {QuickIntelAnswer}
 */
function formatAnomalies(_match, res) {
  const findings = Array.isArray(res.rows) ? res.rows : [];
  const scanned = safeNum(res.scanned);
  const matched = safeNum(res.matched);
  const byKind = (res.byKind && typeof res.byKind === 'object') ? res.byKind : {};
  const trunc = truncationNote(res);

  if (!matched) {
    return {
      headline: 'No expense anomalies found',
      rows: [],
      summary: `Checked ${plural(scanned, 'expense')} — no missing exchange rates, unknown amounts, duplicates, or category spelling issues found.`,
      canEscalateToAi: true,
    };
  }

  /** @type {QuickIntelRow[]} */
  const rows = findings.slice(0, 10).map(f => {
    const kindLabel = ANOMALY_KIND_LABELS[f.kind] || String(f.kind || 'Check');
    const amount = roundCents(safeNum(f.amount));
    const cur = String(f.currency || 'CAD');
    return {
      label: `${kindLabel}: ${String(f.description || f.date || 'Expense')}`,
      value: amount > 0 ? fmt(amount, cur) : String(f.severity || 'check'),
      detail: [f.date, f.detail].filter(Boolean).join(' · ') || undefined,
      tone: f.severity === 'high' ? 'danger' : (f.severity === 'medium' ? 'warn' : 'neutral'),
    };
  });

  const kindParts = Object.entries(byKind)
    .filter(([, count]) => safeNum(count) > 0)
    .map(([kind, count]) => `${safeNum(count)} ${(ANOMALY_KIND_LABELS[kind] || kind).toLowerCase()}`);

  const summaryParts = [];
  if (kindParts.length) summaryParts.push(`By rule: ${kindParts.join(', ')}.`);
  if (trunc) summaryParts.push(trunc);

  return {
    headline: `${plural(matched, 'anomaly', 'anomalies')} found across ${plural(scanned, 'expense')}`,
    rows,
    summary: summaryParts.join(' ') || `Checked ${plural(scanned, 'expense')}.`,
    canEscalateToAi: true,
  };
}

/**
 * @param {QuickAskMatch} match
 * @param {Record<string, any>} res
 * @returns {QuickIntelAnswer}
 */
function formatUnpaidConsignment(match, res) {
  const allRows = Array.isArray(res.rows) ? res.rows : [];
  const unpaid = allRows.filter(r => (
    r && r.kind === 'consignment' && safeNum(r.revenue) > 0 && isUnpaidConsignmentStatus(r.paid)
  ));

  if (!unpaid.length) {
    const subject = match.meta?.bookTitle ? ` for ${match.meta.bookTitle}` : '';
    return {
      headline: `No unpaid consignment balances${subject}`,
      rows: [],
      summary: res.truncated
        ? `None of the most recent ${safeNum(res.returned)} of ${safeNum(res.matched)} consignment sales are unpaid.`
        : (allRows.length > 0
          ? `All ${plural(allRows.length, 'consignment sale')} checked are marked paid.`
          : 'No consignment sales found.'),
      canEscalateToAi: true,
    };
  }

  /** @type {Map<string, { store: string, currency: string, amount: number, units: number, count: number }>} */
  const byStore = new Map();
  /** @type {Map<string, number>} */
  const byCur = new Map();

  for (const r of unpaid) {
    const store = String(r.store || 'Unnamed stockist');
    const currency = String(r.currency || 'CAD');
    const mapId = `${store}::${currency}`;
    const bucket = byStore.get(mapId) || { store, currency, amount: 0, units: 0, count: 0 };
    bucket.amount = roundCents(bucket.amount + safeNum(r.revenue));
    bucket.units += safeNum(r.qty);
    bucket.count += 1;
    byStore.set(mapId, bucket);
    byCur.set(currency, roundCents((byCur.get(currency) || 0) + safeNum(r.revenue)));
  }

  const buckets = [...byStore.values()].sort((a, b) => b.amount - a.amount || a.store.localeCompare(b.store));
  const curTotals = [...byCur.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  const currencyHeadline = curTotals.map(([code, amt]) => fmt(amt, code)).join(' · ');

  /** @type {QuickIntelRow[]} */
  const rows = buckets.map(b => ({
    label: b.store,
    value: fmt(b.amount, b.currency),
    detail: `${plural(b.units, 'copy', 'copies')} across ${plural(b.count, 'unpaid sale')}`,
    tone: 'warn',
  }));

  const summaryParts = [
    `${plural(buckets.length, 'stockist balance')} unpaid across ${plural(unpaid.length, 'consignment sale')} (publisher cut after store commission).`,
  ];
  if (curTotals.length > 1) summaryParts.push('Currencies are kept separate.');
  if (res.truncated) {
    summaryParts.push(`Based on the most recent ${safeNum(res.returned)} of ${safeNum(res.matched)} consignment sales.`);
  }

  return {
    headline: `Unpaid consignment${match.meta?.bookTitle ? ` (${match.meta.bookTitle})` : ''}: ${currencyHeadline}`,
    rows,
    summary: summaryParts.join(' '),
    canEscalateToAi: true,
  };
}

/**
 * Format a `runIntelTool(...)` result into a structured instant answer card.
 *
 * @param {QuickAskMatch | null | undefined} match
 * @param {Record<string, any> | null | undefined} toolResult
 * @returns {QuickIntelAnswer}
 */
export function formatQuickIntelAnswer(match, toolResult) {
  if (!match) {
    return {
      headline: 'Instant check',
      rows: [],
      summary: 'Could not read your records right now.',
      canEscalateToAi: true,
    };
  }
  if (!toolResult || typeof toolResult !== 'object' || toolResult.error) {
    return {
      headline: match.title || 'Instant check',
      rows: [],
      summary: String((toolResult && toolResult.error) || 'Could not read your records right now.'),
      canEscalateToAi: true,
    };
  }

  switch (match.kind) {
    case 'low_stock': return formatLowStock(match, toolResult);
    case 'inventory': return formatInventory(match, toolResult);
    case 'breakeven': return formatBreakEven(match, toolResult);
    case 'channel_mix': return formatChannelMix(match, toolResult);
    case 'sales_totals': return formatSalesTotals(match, toolResult);
    case 'expenses': return formatExpenses(match, toolResult);
    case 'missing_costs': return formatMissingCosts(match, toolResult);
    case 'anomalies': return formatAnomalies(match, toolResult);
    case 'unpaid_consignment': return formatUnpaidConsignment(match, toolResult);
    default:
      return {
        headline: match.title || 'Instant check',
        rows: [],
        summary: 'Could not read your records right now.',
        canEscalateToAi: true,
      };
  }
}
