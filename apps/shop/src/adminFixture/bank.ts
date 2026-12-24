// The fixture's bank lines (Tax & Bookkeeping › Money in and out): `?bank=soon|off|connect|signin|empty|files` (default: a
// connected bank with two accounts, a business card added from a file, and a few lines to sort). In memory; connecting
// answers at once, with no bank window. `files`: the paid live connection is off and everything came from files.
import { bankFeedApi, type AccountLine, type BankAccount, type BankLine, type BankView } from "../app/admin/stockroom/bankFeedApi";

type Row = Record<string, any>;
const day = (ago: number) => new Date(Date.now() - ago * 86_400_000).toLocaleDateString("en-CA");
const dayAfter = (iso: string) => new Date(Date.parse(`${iso}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10);

export function installBank() {
  const mode = new URLSearchParams(window.location.search).get("bank") || "on";
  const none = mode === "soon" || mode === "off" || mode === "connect" || mode === "empty";
  const live = !none && mode !== "files";
  const CHQ = "acc-chequing", SAV = "acc-savings", CARD = "acc-card";
  const names: Record<string, string> = { [CHQ]: "Chequing ••4417", [SAV]: "Savings ••9020", [CARD]: "Business card" };
  const bank = { id: "bank-1", name: "Example Bank", accounts: [names[CHQ], names[SAV]], connectedAt: "2026-11-10T14:00:00.000Z", needsSignIn: mode === "signin" };
  const line = (id: string, accountId: string, date: string, cents: number, name: string, extra: Partial<AccountLine> = {}): AccountLine =>
    ({ id, bankId: accountId === CARD || !live ? "" : "bank-1", date, cents, currency: "CAD", name, account: names[accountId], accountId, state: "waiting", ...extra });

  /** Three months of lines: the sample shop's own payouts and costs, sorted, with this week's still to sort. */
  const sample = async (): Promise<AccountLine[]> => {
    const { reconcileModel } = await import("../app/admin/stockroom/reconcileModel");
    const { getOrdersCached } = await import("../app/admin/ordersCache");
    const { stockroomApi } = await import("../app/admin/stockroom/stockroomData");
    const payouts = reconcileModel(await getOrdersCached().catch(() => [])).payouts.filter((p) => p.date);
    const spent = ((await stockroomApi.load().catch(() => null))?.taxCenter?.businessExpenses || []) as Row[];
    const costs = spent.filter((e) => e && !e.voided && Number(e.amount) > 0 && !e.origCurrency && e.date > day(85) && e.date <= day(5)).slice(0, 24);
    return [
      line("t7", CHQ, day(0), -1820, "EXAMPLE POST #4471", { pending: true }),
      line("t6", CARD, day(1), -1695, "CANVA* 02913-88112"),
      line("t5", CHQ, day(2), 11250, "E-TRANSFER FROM A. EXAMPLE"),
      line("t4", CHQ, day(2), -41250, "EXAMPLE PRINT CO"),
      line("t3", CARD, day(3), -6400, "PAPER SUPPLY EXAMPLE"),
      ...payouts.map((p, i) => line(`p${i}`, CHQ, dayAfter(p.date), p.netCents, "STRIPE PAYOUT", i < 2 ? {} : { state: "payout", ref: p.payoutId })),
      ...costs.map((e, i) => line(`c${i}`, i % 3 === 0 ? CARD : CHQ, e.date, -Math.round(Number(e.amount) * 100), String(e.desc || "A cost").toUpperCase(), { state: "expense", ref: String(e.id) })),
      ...[14, 44, 74].flatMap((ago, i) => [
        line(`s${i}`, CHQ, day(ago), -50000, "TRANSFER TO SAVINGS", { state: "transfer" }), line(`v${i}`, SAV, day(ago), 50000, "TRANSFER FROM CHEQUING", { state: "transfer" }),
        line(`b${i}`, CHQ, day(ago - 2), -1500, "MONTHLY FEE", { state: "other", ref: "Bank fee" })]),
      ...[9, 23, 37, 51, 65, 79].map((ago, i) => line(`m${i}`, CHQ, day(ago), 24000 + i * 6150, "MARKET STALL DEPOSIT", { state: "own" })),
      // One parcel charge came in twice, so the card doesn't agree with the bank.
      line("d1", CARD, day(20), -4800, "EXAMPLE PARCELS", { state: "personal" }), line("d2", CARD, day(20), -4800, "EXAMPLE PARCELS"),
    ].filter((l) => l.date <= day(0));
  };
  const accounts: BankAccount[] = [
    { id: CHQ, name: names[CHQ], kind: "everyday", currency: "CAD", ...(live ? { bankId: "bank-1" } : { file: true }), start: { date: day(92), cents: 482_015 } },
    { id: SAV, name: names[SAV], kind: "savings", currency: "CAD", ...(live ? { bankId: "bank-1" } : { file: true }), start: { date: day(92), cents: 210_000 } },
    { id: CARD, name: names[CARD], kind: "card", currency: "CAD", file: true, start: { date: day(92), cents: -12_040 } },
  ];

  let view: BankView = {
    available: mode !== "soon", addOn: { on: live || mode === "connect" || mode === "empty", price: "CA$4", extraPrice: "CA$1.50", included: 2 },
    banks: live || mode === "empty" ? [bank] : [], checkedAt: new Date(Date.now() - 6 * 60000).toISOString(), waiting: [], matches: [], accounts: [], lines: [],
  };
  const waitingOf = (lines: AccountLine[]): BankLine[] => lines.filter((l) => l.state === "waiting").sort((a, b) => b.date.localeCompare(a.date)).map(({ state: _s, ref: _r, ...l }) => l);
  const set = (patch: Partial<BankView>) => { view = { ...view, ...patch }; view.waiting = waitingOf(view.lines); return view; };
  const fill = async () => {
    const lines = await sample();
    // The bank's own word for each account: right for two, one line out for the card.
    const said = accounts.map((a) => ({ ...a, said: { date: day(1), cents: a.start!.cents + lines.filter((l) => l.accountId === a.id && !l.pending && l.date > a.start!.date && l.date <= day(1)).reduce((t, l) => t + l.cents, 0) + (a.id === CARD ? 4800 : 0) } }));
    return set({ accounts: said, lines, matches: lines.filter((l) => l.state !== "waiting").map((l) => ({ lineId: l.id, kind: l.state as never, ref: l.ref || "" })) });
  };

  let filled = false;
  Object.assign(bankFeedApi, {
    status: async () => { if (!filled) { filled = true; if (!none) await fill(); } return view; },
    check: async () => set({ checkedAt: new Date().toISOString() }),
    connect: async (bankId?: string) => {
      if (bankId) return set({ banks: view.banks.map((b) => ({ ...b, needsSignIn: false })) });
      const more = view.banks.length > 0;
      set({ banks: [...view.banks, more ? { ...bank, id: `bank-${view.banks.length + 1}`, name: "Example Credit Union", accounts: ["Business ••1203"], needsSignIn: false } : { ...bank, needsSignIn: false }] });
      return more ? view : fill();
    },
    disconnect: async (bankId: string) => set({ banks: view.banks.filter((b) => b.id !== bankId), lines: view.lines.filter((l) => l.bankId !== bankId), accounts: view.accounts.filter((a) => a.bankId !== bankId) }),
    decide: async (matches: BankView["matches"]) => {
      const by = new Map(matches.map((m) => [m.lineId, m]));
      return set({ lines: view.lines.map((l) => (by.has(l.id) ? { ...l, state: by.get(l.id)!.kind, ref: by.get(l.id)!.ref } : l)), matches: [...view.matches.filter((m) => !by.has(m.lineId)), ...matches] });
    },
    undecide: async (ids: string[]) => set({ lines: view.lines.map((l) => (ids.includes(l.id) ? { ...l, state: "waiting", ref: undefined } : l)), matches: view.matches.filter((m) => !ids.includes(m.lineId)) }),
    previewFile: async (_to: unknown, lines: Row[]) => ({ fresh: lines.length, already: 0, tooOld: 0 }),
    addFile: async (to: any, lines: Array<{ date: string; cents: number; name: string }>, said?: { date: string; cents: number }) => {
      const id = to.id || `acc-${view.accounts.length + 1}`;
      const account: BankAccount = view.accounts.find((a) => a.id === id) || { id, name: to.name, kind: to.kind, currency: to.currency, file: true };
      const own = lines.map((l, i) => ({ ...l, id: `${id}-${view.lines.length + i}`, bankId: "", currency: account.currency, account: account.name, accountId: id, state: "waiting" }));
      const from = [...own].map((l) => l.date).sort()[0];
      if (said) { account.said = said; account.start ||= { date: new Date(Date.parse(`${from}T12:00:00Z`) - 86_400_000).toISOString().slice(0, 10), cents: said.cents - own.reduce((t, l) => t + (l.date <= said.date ? l.cents : 0), 0) }; }
      return { view: set({ accounts: [...view.accounts.filter((a) => a.id !== id), account], lines: [...view.lines, ...own] }), added: { fresh: own.length, already: 0, tooOld: 0, accountId: id } };
    },
    account: async (id: string, change: Partial<BankAccount>) => set({ accounts: view.accounts.map((a) => (a.id === id ? { ...a, ...change } : a)) }),
    removeLine: async (id: string) => set({ lines: view.lines.filter((l) => l.id !== id) }),
    removeAccount: async (id: string) => set({ accounts: view.accounts.filter((a) => a.id !== id), lines: view.lines.filter((l) => l.accountId !== id) }),
  } satisfies Partial<Record<keyof typeof bankFeedApi, unknown>>);
}
