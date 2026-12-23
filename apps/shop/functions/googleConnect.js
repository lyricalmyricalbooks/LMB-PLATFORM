// Admin: Connect Google (code plan 6.17), for the Overview and Settings › General › Visitors & Google. The platform's
// Google link (LMB-PLATFORM google/, PLATFORM_GOOGLE_URL) does the work: one sign-in with the press's Google account,
// then Analytics, Search Console, Google Shopping and the shop's email sender are linked for the shop, and the
// measurement ID and property number are written into this shop's own settings, where googleAnalytics.js and
// searchConsole.js read them as before. The shop proves who it is with its service key, like the payment, email and
// domain services. Admin-only. A shop without the link answers "not_available", and the admin keeps its older cards.
//
//   body { action: "googleConnect", step: "status" | "connectLink" | "tryAgain" | "disconnect" | "turnOff" | "productProblems" | "sheetSync" | "sheetRead" | "shelf", returnUrl?, extras?, part?, sales?, expenses?,
//          spreadsheetId?, sheet?, gid?, on?, codeDone? }

const STEPS = Object.freeze({ status: "google.status", connectLink: "google.connectLink", tryAgain: "google.tryAgain", disconnect: "google.disconnect", turnOff: "google.turnOff", productProblems: "google.productProblems", sheetSync: "google.sheetSync", sheetRead: "google.sheetRead", shelf: "google.shelf" });
const EXTRAS = Object.freeze(["drive", "youtube", "calendar", "businessProfile", "ads"]);

function argsFor(step, body) {
  if (step === "connectLink") {
    const returnUrl = typeof body.returnUrl === "string" && /^https:\/\/[^\s"'<>]+$/.test(body.returnUrl) ? body.returnUrl.slice(0, 500) : null;
    if (!returnUrl) return null;
    const extras = Array.isArray(body.extras) ? EXTRAS.filter((e) => body.extras.includes(e)) : [];
    return { returnUrl, extras };
  }
  if (step === "turnOff") {
    const extras = Array.isArray(body.extras) ? EXTRAS.filter((e) => body.extras.includes(e)) : [];
    return extras.length ? { extras } : null;
  }
  // A Google Sheet the owner pasted the link of (plan 23.42): its id, and a tab by name or by the link's number.
  if (step === "sheetRead") {
    const id = typeof body.spreadsheetId === "string" && /^[A-Za-z0-9_-]{20,128}$/.test(body.spreadsheetId) ? body.spreadsheetId : null;
    if (!id) return null;
    const sheet = typeof body.sheet === "string" && body.sheet && body.sheet.length <= 100 ? body.sheet : undefined;
    const gid = Number.isInteger(body.gid) && body.gid >= 0 ? body.gid : undefined;
    return { spreadsheetId: id, ...(sheet !== undefined ? { sheet } : {}), ...(gid !== undefined ? { gid } : {}) };
  }
  // Settings › Google › In stock near you: sent on every opening while it is on, so Google's later answers are picked up.
  if (step === "shelf") return typeof body.on === "boolean" ? { do: body.on ? "on" : "off", codeDone: body.codeDone === true } : null;
  if (step === "tryAgain") return typeof body.part === "string" && /^[a-zA-Z]{2,30}$/.test(body.part) ? { step: body.part } : null;
  return {};
}

const HEADINGS = ["Title", "Author", "Code (ISBN)", "Price", "On hand", "Stockroom last updated"];
const cell = (v, max = 200) => (typeof v === "string" ? v.slice(0, max) : "");

/** The stock list for the press's Google Sheet: a heading line and one line per stockroom product (plan 16.1). */
function stockSheetRows(books) {
  const lines = (Array.isArray(books) ? books : []).slice(0, 2000).map((b) => [
    cell(b?.title), cell(b?.author), cell(b?.isbn, 40),
    typeof b?.price === "number" && b.price > 0 ? b.price : "",
    typeof b?.onHand === "number" && Number.isFinite(b.onHand) ? b.onHand : "",
    cell(b?.feedAt, 40),
  ]);
  return [HEADINGS, ...lines];
}

const SALES_HEADINGS = ["Date", "Book", "Order", "Where sold", "Copies", "Price", "Total", "Currency", "Notes"];
const EXPENSES_HEADINGS = ["Date", "Book", "Kind", "Category", "Reference", "Amount", "Currency", "Amount in CAD", "Notes"];
const MAX_LINES = 5000;
const sheetCell = (v) => (typeof v === "number" && Number.isFinite(v) ? v : cell(v, 300));

/**
 * A tab the stockroom sends from the signed-in admin's browser: our headings, then up to 5,000 lines of text and
 * numbers. Null when it sent none, undefined when what it sent can't be read.
 */
function tabRows(headings, lines) {
  if (lines === undefined) return null;
  if (!Array.isArray(lines) || lines.length > MAX_LINES || lines.some((l) => !Array.isArray(l))) return undefined;
  return [headings, ...lines.map((l) => headings.map((_, i) => sheetCell(l[i])))];
}
const salesSheetRows = (lines) => tabRows(SALES_HEADINGS, lines);
const expensesSheetRows = (lines) => tabRows(EXPENSES_HEADINGS, lines);

// Steps that connect or disconnect Google are the owner's; staff may read the status and use the sheet.
const OWNER_STEPS = new Set(["connectLink", "tryAgain", "disconnect", "turnOff", "shelf"]);

function googleConnectActions({ url, shopId, serviceKey, requireAdmin, requireOwner = requireAdmin, readStock = async () => [], fetch = globalThis.fetch, timeoutMs = 60000 }) {
  async function handleGoogleConnect(req, res) {
    if (!await (OWNER_STEPS.has(req.body?.step) ? requireOwner : requireAdmin)(req, res)) return;
    if (!url) {
      res.status(409).json({ error: "Connect Google isn't available for this shop.", code: "not_available" });
      return;
    }
    const step = req.body?.step;
    let args = Object.hasOwn(STEPS, step) ? argsFor(step, req.body) : null;
    if (step === "sheetSync") {
      const sales = salesSheetRows(req.body?.sales);
      const expenses = expensesSheetRows(req.body?.expenses);
      if (sales === undefined || expenses === undefined) {
        res.status(400).json({ error: "The sales or costs list couldn't be read.", code: "bad_request" });
        return;
      }
      let stock;
      try { stock = stockSheetRows(await readStock()); } catch (err) {
        console.error("Stock list for the Google Sheet couldn't be read:", err?.message || err);
        res.status(409).json({ error: "Your stockroom isn't set up in this shop yet, so there is no stock list to send.", code: "no_stockroom" });
        return;
      }
      // The stock counts are always read here, never taken from the browser; the sales are the admin's own records.
      args = sales || expenses ? { tabs: { Stock: stock, ...(sales ? { Sales: sales } : {}), ...(expenses ? { Expenses: expenses } : {}) } } : { rows: stock };
    }
    if (!args) {
      res.status(400).json({ error: "Unknown step.", code: "bad_request" });
      return;
    }
    const key = typeof serviceKey === "function" ? serviceKey() : "";
    if (!key) {
      res.status(503).json({ error: "This shop isn't connected to the platform yet.", code: "not_connected" });
      return;
    }
    let response;
    try {
      response = await fetch(`${url}/shop`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Shop-Id": typeof shopId === "function" ? shopId() : shopId, Authorization: `Bearer ${key}` },
        body: JSON.stringify({ op: STEPS[step], args }),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (err) {
      console.error("Google link unreachable:", err?.message || err);
      res.status(502).json({ error: "The platform didn't answer. Try again in a minute.", code: "unreachable" });
      return;
    }
    let body = null;
    try { body = await response.json(); } catch { body = null; }
    if (!response.ok) {
      const status = response.status >= 400 && response.status < 500 ? response.status : 502;
      res.status(status).json({ error: body?.error?.message || "The platform couldn't do that just now.", code: body?.error?.code || "platform_error" });
      return;
    }
    res.json(body ?? {});
  }
  return { handleGoogleConnect };
}

/**
 * Bookings into Google Calendar (bookings.js): the server's own calls to the platform's Google link, never the browser's.
 * `put(id, event)` answers `{ available, meetUrl }`, `remove(id)` answers `{ available }`; both answer null when the
 * link is down or refuses, so a booking never waits on Google. Short timeout: a customer is waiting for the answer.
 */
/**
 * The shop's calls to the platform's Google link for Bookings: its Colophon calendar (`put`, `remove`) and, for a
 * services shop's team, each person's own calendar link and busy times. Each answers the platform's body, or null when
 * the platform can't be reached or refused (logged, never thrown).
 */
function googleCalendarSync({ url, shopId, serviceKey, fetch = globalThis.fetch, timeoutMs = 8000 }) {
  async function call(op, args) {
    const key = typeof serviceKey === "function" ? serviceKey() : "";
    if (!url || !key) return null;
    try {
      const response = await fetch(`${url}/shop`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Shop-Id": typeof shopId === "function" ? shopId() : shopId, Authorization: `Bearer ${key}` },
        body: JSON.stringify({ op, args }),
        signal: AbortSignal.timeout(timeoutMs),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) { console.warn("Google Calendar refused a booking:", body?.error?.message || response.status); return null; }
      return body;
    } catch (err) {
      console.warn("Google Calendar unreachable:", err?.message || err);
      return null;
    }
  }
  return {
    put: (id, event) => call("google.bookingEvent", { id, ...event }),
    remove: (id) => call("google.bookingEventRemove", { id }),
    // A services shop's team (Services plan 2, B6): each person links their own calendar so their busy times close.
    personLink: (person) => call("google.personLink", { person }),
    peopleStatus: (people) => call("google.peopleStatus", { people }),
    peopleBusy: (people, from, to) => call("google.peopleBusy", { people, from, to }),
    personDisconnect: (person) => call("google.personDisconnect", { person }),
  };
}

module.exports = { googleConnectActions, googleCalendarSync, stockSheetRows, salesSheetRows, expensesSheetRows, STEPS, EXTRAS };
