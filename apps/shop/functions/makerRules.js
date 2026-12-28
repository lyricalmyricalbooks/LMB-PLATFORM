// GENERATED from src/app/admin/stockroom/makerView.ts by scripts/build-maker-rules.mjs. Do not edit: change the source and run the script.
Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' });
// ../stockroom/src/lib/cents.js
function toCents(amount) {
	const n = Number(amount);
	if (!Number.isFinite(n)) return 0;
	const magnitude = Math.abs(n) * 100;
	const cents = Math.round(magnitude + Math.min(1e-7, magnitude * Number.EPSILON));
	return cents && n < 0 ? -cents : cents;
}
function fromCents(cents) {
	return cents / 100;
}

// ../stockroom/src/lib/shop-profile.js
const DATA_FOLDER = "lyrical";
const defaultProfile = Object.freeze({
	version: 1,
	shopId: "lmb-test-stockroom",
	firebase: Object.freeze({
		apiKey: "AIzaTestStockroomKeyNotReal000000000000",
		authDomain: "lmb-test-stockroom.firebaseapp.com",
		databaseURL: "https://lmb-test-stockroom-default-rtdb.firebaseio.com",
		projectId: "lmb-test-stockroom",
		storageBucket: "lmb-test-stockroom.firebasestorage.app",
		messagingSenderId: "100000000002",
		appId: "1:100000000002:web:0000000000000000000002"
	}),
	functionsRegion: "us-central1",
	siteUrl: "https://lmb-test-stockroom.web.app",
	apps: Object.freeze({
		shop: false,
		stockroom: true
	}),
	stockroom: Object.freeze({
		firestoreDatabase: "stockroom",
		storageBucket: "lmb-test-stockroom-stockroom"
	})
});
const DEFAULT_SHOP_PROFILE = defaultProfile;
const FIREBASE_KEYS = [
	"apiKey",
	"authDomain",
	"projectId",
	"storageBucket",
	"messagingSenderId",
	"appId"
];
const text = (value) => typeof value === "string" && value.trim() !== "";
const DATABASE_ID = /^[a-z][a-z0-9-]{2,61}[a-z0-9]$/;
const BUCKET = /^[a-z0-9][a-z0-9._-]{1,220}[a-z0-9]$/;
function stockroomPlace(value) {
	if (value === void 0) return null;
	if (!value || typeof value !== "object") return void 0;
	if (Object.keys(value).length !== 2 || !DATABASE_ID.test(value.firestoreDatabase ?? "") || !BUCKET.test(value.storageBucket ?? "")) return void 0;
	return {
		firestoreDatabase: value.firestoreDatabase,
		storageBucket: value.storageBucket
	};
}
function paymentMode(value) {
	return value && (value.mode === "own" || value.mode === "platform") ? value.mode : "";
}
const TENANT = /^[a-zA-Z][a-zA-Z0-9-]{3,62}$/;
function parseShopProfile(value) {
	if (!value || typeof value !== "object") return null;
	if (value.version !== 1 || !text(value.shopId) || !text(value.functionsRegion)) return null;
	if (!text(value.siteUrl) || !/^https:\/\/[^/\s]+$/.test(value.siteUrl)) return null;
	const firebase = value.firebase;
	if (!firebase || typeof firebase !== "object" || !FIREBASE_KEYS.every((key) => text(firebase[key]))) return null;
	if (firebase.databaseURL !== void 0 && !/^https:\/\/[^/\s]+\/?$/.test(firebase.databaseURL)) return null;
	const apps = value.apps;
	if (!apps || typeof apps.shop !== "boolean" || typeof apps.stockroom !== "boolean") return null;
	const place = stockroomPlace(value.stockroom);
	if (place === void 0) return null;
	if (value.name !== void 0 && (typeof value.name !== "string" || !value.name.length || value.name.length > 80)) return null;
	if (value.tenant !== void 0 && !(typeof value.tenant === "string" && TENANT.test(value.tenant))) return null;
	return {
		version: 1,
		shopId: value.shopId,
		...value.currency === "USD" ? { currency: "USD" } : {},
		...value.name !== void 0 ? { name: value.name } : {},
		...typeof value.sells === "string" && /^[a-z][a-z-]{1,30}$/.test(value.sells) ? { sells: value.sells } : {},
		firebase: {
			...Object.fromEntries(FIREBASE_KEYS.map((key) => [key, firebase[key]])),
			databaseURL: firebase.databaseURL || `https://${firebase.projectId}-default-rtdb.firebaseio.com`
		},
		...value.tenant !== void 0 ? { tenant: value.tenant } : {},
		functionsRegion: value.functionsRegion,
		siteUrl: value.siteUrl,
		apps: {
			shop: apps.shop,
			stockroom: apps.stockroom
		},
		...place ? { stockroom: place } : {},
		...paymentMode(value.payments) ? { payments: { mode: paymentMode(value.payments) } } : {}
	};
}
function readShopProfile(source = typeof window === "undefined" ? void 0 : window.__SHOP_PROFILE__) {
	if (source === void 0) return DEFAULT_SHOP_PROFILE;
	const parsed = parseShopProfile(source);
	if (!parsed) {
		console.warn("The shop profile could not be read; using the built-in settings.");
		return DEFAULT_SHOP_PROFILE;
	}
	return parsed;
}
const shopProfile = readShopProfile();
const HOME_CURRENCY = shopProfile.currency === "USD" ? "USD" : "CAD";
const SHOP_ID = /^[a-z0-9][a-z0-9-]{0,62}$/;
function shopFolderOf(shopId) {
	if (typeof shopId !== "string" || !SHOP_ID.test(shopId)) throw new Error(`"${String(shopId).slice(0, 80)}" isn't a shop id.`);
	return `shops/${shopId}`;
}
const SHOP_FOLDER = shopFolderOf(shopProfile.shopId);
const DATA_ROOT = `${SHOP_FOLDER}/${DATA_FOLDER}`;
function runsOnColophon(profile = shopProfile) {
	return profile !== DEFAULT_SHOP_PROFILE && profile?.payments?.mode !== "own";
}
if (typeof document !== "undefined" && runsOnColophon()) document.documentElement.setAttribute("data-colophon", "");

// ../stockroom/src/lib/money.js
const CURRENCY_SYMBOL_TO_CODE = {
	"€": "EUR",
	"$": "CAD",
	"CA$": "CAD",
	"US$": "USD",
	"A$": "AUD",
	"£": "GBP",
	"¥": "JPY",
	CHF: "CHF",
	"MX$": "MXN",
	"MEX$": "MXN",
	"$MXN": "MXN"
};
const CODE_TO_SYMBOL = {
	EUR: "€",
	CAD: "CA$",
	USD: "US$",
	GBP: "£",
	JPY: "¥",
	CHF: "CHF",
	AUD: "A$",
	MXN: "MX$"
};
function normalizeCurrencyCode(cur, fallback = "CAD") {
	const raw = String(cur || "").trim();
	if (!raw) return fallback;
	const upper = raw.toUpperCase();
	if (CODE_TO_SYMBOL[upper]) return upper;
	if (CURRENCY_SYMBOL_TO_CODE[raw]) return CURRENCY_SYMBOL_TO_CODE[raw];
	if (upper === "CA$" || upper === "C$") return "CAD";
	if (upper === "US$") return "USD";
	if (upper === "MX$" || upper === "MEX$" || upper === "$MXN") return "MXN";
	if (upper === "€" || upper === "EUR") return "EUR";
	return /^[A-Z]{3}$/.test(upper) ? upper : fallback;
}
const roundCents = (n) => fromCents(toCents(n));
const DATE_FMT = new Intl.DateTimeFormat("en-CA", {
	day: "numeric",
	month: "short",
	year: "numeric"
});
function getBookCurrencyCode(book) {
	return normalizeCurrencyCode(book && book.currency || HOME_CURRENCY, "EUR");
}

// ../stockroom/src/lib/earnings.js
function tierEffectiveCap(tier, productionCost = 0) {
	const label = (tier.label || "").toLowerCase();
	if (label.includes("break") && !/^\s*post\b/.test(label) && productionCost > 0) return productionCost;
	return Number.isFinite(tier.revenueUpTo) && tier.revenueUpTo > 0 ? tier.revenueUpTo : null;
}
function appliedOffsets(payouts, receivables) {
	const raw = /* @__PURE__ */ new Map();
	for (const p of payouts || []) {
		if (!p || p.voided || !Array.isArray(p.offsets)) continue;
		for (const o of p.offsets) {
			const amt = parseFloat(o && o.amount) || 0;
			if (!o || o.id == null || amt <= 0) continue;
			raw.set(String(o.id), roundCents((raw.get(String(o.id)) || 0) + amt));
		}
	}
	const applied = /* @__PURE__ */ new Map();
	for (const r of receivables || []) {
		if (!r || r.voided) continue;
		const got = raw.get(String(r.id));
		if (got) applied.set(String(r.id), Math.min(got, roundCents(parseFloat(r.amount) || 0)));
	}
	return applied;
}
function receivableOpen(r, applied = 0) {
	if (!r || r.voided) return 0;
	const open = roundCents((parseFloat(r.amount) || 0) - (parseFloat(applied) || 0));
	return open > 0 ? open : 0;
}
function sumOpenReceivables(list, payouts) {
	const applied = appliedOffsets(payouts, list);
	const payments = appliedReceivablePayments(payouts, list);
	let total = 0;
	for (const r of list || []) total = roundCents(total + receivableOpen(r, roundCents((applied.get(String(r.id)) || 0) + (payments.get(String(r.id)) || 0))));
	return total;
}
function appliedReceivablePayments(payouts, receivables) {
	const offsets = appliedOffsets(payouts, receivables);
	const raw = /* @__PURE__ */ new Map();
	for (const p of payouts || []) {
		if (!p || p.voided) continue;
		for (const r of p.receivablePayments || []) {
			const amount = Number(r?.amount);
			if (r?.id == null || !Number.isFinite(amount) || amount <= 0) continue;
			raw.set(String(r.id), roundCents((raw.get(String(r.id)) || 0) + amount));
		}
	}
	const applied = /* @__PURE__ */ new Map();
	for (const r of receivables || []) {
		const room = receivableOpen(r, offsets.get(String(r.id)));
		if (room > 0 && raw.has(String(r.id))) applied.set(String(r.id), Math.min(room, raw.get(String(r.id))));
	}
	return applied;
}
function calcArtistEarnings(book, state) {
	if (!book) return null;
	const s = state || {};
	const tiers = book.profitTiers && book.profitTiers.length > 0 ? [...book.profitTiers].sort((a, b) => (a.revenueUpTo || Infinity) - (b.revenueUpTo || Infinity)) : [];
	if (tiers.length === 0) return null;
	let totalArtistEarned = 0;
	let cumulativeRevenue = 0;
	let heldByArtistGross = 0;
	let heldByArtistShare = 0;
	const perTier = tiers.map((t) => ({
		tier: t,
		revenue: 0,
		artistEarned: 0
	}));
	const capOf = (t) => tierEffectiveCap(t, book.productionCost);
	const hist = s.hist || [];
	for (let i = hist.length - 1; i >= 0; i--) {
		const h = hist[i];
		if (h.voided || h.gratuity || !(h.qty > 0) || !(h.price > 0)) continue;
		const isHeld = !!h.artistPending;
		let revRemaining = roundCents(h.qty * h.price);
		if (isHeld) heldByArtistGross = roundCents(heldByArtistGross + revRemaining);
		while (revRemaining > .001) {
			const tierIdx = tiers.findIndex((t) => capOf(t) !== null && cumulativeRevenue < capOf(t));
			const idx = tierIdx === -1 ? tiers.length - 1 : tierIdx;
			const tier = tiers[idx];
			const tCap = capOf(tier);
			const capacity = idx === tiers.length - 1 || tCap === null ? revRemaining : Math.min(revRemaining, tCap - cumulativeRevenue);
			const earned = roundCents(capacity * (tier.artistPct / 100));
			totalArtistEarned = roundCents(totalArtistEarned + earned);
			if (isHeld) heldByArtistShare = roundCents(heldByArtistShare + earned);
			perTier[idx].revenue = roundCents(perTier[idx].revenue + capacity);
			perTier[idx].artistEarned = roundCents(perTier[idx].artistEarned + earned);
			cumulativeRevenue = roundCents(cumulativeRevenue + capacity);
			revRemaining = roundCents(revRemaining - capacity);
		}
	}
	const payouts = [];
	let sumPayouts = 0;
	for (const p of s.artistPayouts || []) if (!p.voided) {
		payouts.push(p);
		sumPayouts = roundCents(sumPayouts + (parseFloat(p.amount) || 0));
	}
	const totalPaidToArtist = sumPayouts;
	let totalOffset = 0;
	for (const v of appliedOffsets(payouts, s.artistReceivables).values()) totalOffset = roundCents(totalOffset + v);
	const owedToArtist = roundCents(totalArtistEarned - totalPaidToArtist - heldByArtistShare - totalOffset);
	const publisherCutHeldByArtist = roundCents(heldByArtistGross - heldByArtistShare);
	const owedByArtist = sumOpenReceivables(s.artistReceivables, payouts);
	return {
		owedByArtist,
		netPayable: roundCents(owedToArtist - owedByArtist),
		totalOffset,
		totalArtistEarned,
		cumulativeRevenue,
		netPublisher: roundCents((s.revenue || 0) + heldByArtistGross - totalArtistEarned),
		perTier,
		totalPaidToArtist,
		owedToArtist,
		heldByArtistGross,
		heldByArtistShare,
		publisherCutHeldByArtist,
		payouts
	};
}
function describeArtistSettlement(stats = {}, { expenses = [], expensesLeftOut = 0 } = {}) {
	const heldGross = roundCents(stats.heldByArtistGross || 0);
	const heldShare = roundCents(stats.heldByArtistShare || 0);
	const publisherHeld = roundCents(heldGross - heldShare);
	const otherDebt = roundCents(stats.owedByArtist || 0);
	const owed = roundCents(stats.owedToArtist || 0);
	const royaltiesOwed = Math.max(0, owed);
	const overpaid = Math.max(0, roundCents(-owed));
	let expensesOwed = 0;
	for (const e of expenses) expensesOwed = roundCents(expensesOwed + e.amount);
	const netToPublisher = roundCents(roundCents(publisherHeld + otherDebt) - owed - expensesOwed);
	return {
		heldGross,
		heldShare,
		publisherHeld,
		otherDebt,
		royaltiesOwed,
		overpaid,
		expensesOwed,
		expenses: expenses.map((e) => ({ ...e })),
		expensesLeftOut,
		netToPublisher,
		amount: Math.abs(netToPublisher),
		direction: netToPublisher > 0 ? "to-publisher" : netToPublisher < 0 ? "to-artist" : "settled"
	};
}

// ../stockroom/src/lib/merge-state.js
const LIST_PARTS = [
	"hist",
	"ledger",
	"expenses",
	"stores",
	"artistTransfers",
	"artistPayouts",
	"artistReceivables",
	"doneIds"
];
const ALL_PARTS = ["metadata", ...LIST_PARTS];
function emptyPart(name) {
	return name === "metadata" ? {} : [];
}
const ID_KEYED_PARTS = /* @__PURE__ */ new Set([
	"ledger",
	"expenses",
	"stores",
	"artistTransfers",
	"artistPayouts",
	"artistReceivables"
]);
function stableStringify(value) {
	if (value === null || typeof value !== "object") return JSON.stringify(value) ?? "null";
	if (Array.isArray(value)) return "[" + value.map(stableStringify).join(",") + "]";
	return "{" + Object.keys(value).sort().map((k) => JSON.stringify(k) + ":" + stableStringify(value[k])).join(",") + "}";
}
function histContentKey(row) {
	if (!row || typeof row !== "object") return "v:" + stableStringify(row);
	if (row.uid) return "uid:" + row.uid;
	return "c:" + stableStringify({
		num: row.num ?? null,
		chan: row.chan ?? null,
		qty: row.qty ?? null,
		price: row.price ?? null,
		date: row.date ?? null,
		notes: row.notes ?? null,
		sheetsId: row.sheetsId ?? null
	});
}
function baseKeyFor(part, row) {
	if (part === "hist") return histContentKey(row);
	if (ID_KEYED_PARTS.has(part)) {
		if (row && typeof row === "object" && row.id != null) return "id:" + String(row.id);
		return "v:" + stableStringify(row);
	}
	return "v:" + stableStringify(row);
}
function keyRows(part, rows) {
	const seen = /* @__PURE__ */ new Map();
	return (rows || []).map((row) => {
		const k = baseKeyFor(part, row);
		const n = seen.get(k) || 0;
		seen.set(k, n + 1);
		return n === 0 ? k : `${k}#${n}`;
	});
}
function rowsByKey(part, rows) {
	const keys = keyRows(part, rows);
	const map = /* @__PURE__ */ new Map();
	for (let i = 0; i < keys.length; i++) map.set(keys[i], rows[i]);
	return map;
}
function stitchState(parts) {
	const p = parts || {};
	const out = { ...p.metadata && typeof p.metadata === "object" ? p.metadata : {} };
	for (const key of LIST_PARTS) out[key] = Array.isArray(p[key]) ? p[key] : [];
	return out;
}
function assembleParts(raw) {
	const parts = {};
	const present = [];
	for (const name of ALL_PARTS) if (raw && Object.prototype.hasOwnProperty.call(raw, name)) {
		parts[name] = JSON.parse(raw[name]);
		present.push(name);
	} else parts[name] = emptyPart(name);
	return {
		parts,
		present
	};
}

// ../stockroom/src/lib/receipt-storage.js
function isGratuityExpense(item) {
	if (!item || typeof item !== "object") return false;
	return !!(item.gratuity === true || typeof item.ref === "string" && item.ref.startsWith("GRAT-") || typeof item.desc === "string" && item.desc.toLowerCase().startsWith("gratuity:"));
}
function expensesRepaidBySettlement(payouts) {
	const out = /* @__PURE__ */ new Map();
	for (const p of payouts || []) {
		if (!p || p.voided || !p.settlement) continue;
		for (const link of p.settlement.expenses || []) if (link?.id != null && !out.has(String(link.id))) out.set(String(link.id), {
			settlementId: p.id,
			date: p.date
		});
	}
	return out;
}
function expensesWithSettlements(state) {
	const list = state?.expenses || [];
	const repaid = expensesRepaidBySettlement(state?.artistPayouts);
	if (!repaid.size) return list;
	return list.map((e) => {
		const r = e && !e.received && repaid.get(String(e.id));
		return r ? {
			...e,
			received: true,
			receivedDate: r.date,
			settlementId: r.settlementId
		} : e;
	});
}

// ../stockroom/src/lib/artist-settlement.js
function openAuthorExpenses(state, book) {
	const bookCode = getBookCurrencyCode(book);
	const rows = [];
	let leftOut = 0;
	for (const e of expensesWithSettlements(state)) {
		if (!e || e.received || e.voided || e.pendingAuth || e.amountUnknown || isGratuityExpense(e) || e.id == null) continue;
		if (!((Number(e.amount) || 0) > 0)) continue;
		const amount = expenseInBookCurrency(e, bookCode);
		if (amount == null) {
			leftOut++;
			continue;
		}
		rows.push({
			id: e.id,
			amount,
			desc: String(e.desc || ""),
			date: String(e.date || "")
		});
	}
	rows.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
	return {
		rows,
		leftOut
	};
}
function expenseInBookCurrency(e, bookCode) {
	const raw = Number(e.amount) || 0;
	if (normalizeCurrencyCode(e.currency, bookCode) === bookCode) return roundCents(raw);
	if (bookCode === "CAD" && Number(e.baseAmount) > 0) return roundCents(Number(e.baseAmount));
	if (bookCode === "CAD" && Number(e.fxRate) > 0) return roundCents(raw * Number(e.fxRate));
	return null;
}
function fingerprint(book, state) {
	return stableStringify({
		currency: book.currency,
		tiers: book.profitTiers,
		productionCost: book.productionCost,
		hist: state.hist || [],
		payouts: state.artistPayouts || [],
		debts: state.artistReceivables || [],
		transfers: state.artistTransfers || [],
		expenses: openAuthorExpenses(state, book)
	});
}
function settlementId(value) {
	let a = 2166136261, b = 3339675911;
	for (let i = 0; i < value.length; i++) {
		a = Math.imul(a ^ value.charCodeAt(i), 16777619);
		b = Math.imul(b ^ value.charCodeAt(i), 2246822519);
	}
	return `settlement-${(a >>> 0).toString(16)}-${(b >>> 0).toString(16)}`;
}
function artistSettlementIssues(state) {
	const active = (state.artistPayouts || []).filter((p) => p.settlement && !p.voided);
	const byKey = rowsByKey("hist", state.hist || []);
	const issues = /* @__PURE__ */ new Set();
	const expenseById = new Map((state.expenses || []).filter(Boolean).map((e) => [String(e.id), e]));
	const repaid = expensesRepaidBySettlement(state.artistPayouts);
	for (const p of active) {
		if (p.settlement.heldSales.some((link) => {
			const h = byKey.get(link.key);
			return !h || h.voided || h.artistPending || h.artistSettlementId !== p.id;
		})) issues.add(p.id);
		if ((p.settlement.expenses || []).some((link) => {
			const e = expenseById.get(String(link.id));
			if (!e || e.received || repaid.get(String(link.id))?.settlementId !== p.id) return true;
			const now = expenseInBookCurrency(e, normalizeCurrencyCode(p.settlement.cur, "CAD"));
			return now == null || Math.abs(now - (Number(link.amount) || 0)) > .005;
		})) issues.add(p.id);
	}
	for (let i = 0; i < active.length; i++) for (let j = i + 1; j < active.length; j++) {
		const a = active[i], b = active[j];
		if (!(a.settlement.priorPayoutIds || []).includes(b.id) && !(b.settlement.priorPayoutIds || []).includes(a.id)) {
			issues.add(a.id);
			issues.add(b.id);
		}
	}
	return issues;
}
function planArtistSettlement(book, state) {
	const stats = calcArtistEarnings(book, state);
	if (!stats || state._loadFailed) return null;
	const owedExpenses = openAuthorExpenses(state, book);
	const balance = describeArtistSettlement(stats, {
		expenses: owedExpenses.rows,
		expensesLeftOut: owedExpenses.leftOut
	});
	const keys = keyRows("hist", state.hist || []);
	const heldSales = (state.hist || []).flatMap((h, i) => !h.voided && !h.gratuity && h.artistPending && h.qty > 0 && h.price > 0 ? [{ key: keys[i] }] : []);
	const heldKeys = new Set(heldSales.map((r) => r.key));
	const heldNums = new Set((state.hist || []).filter((h, i) => heldKeys.has(keys[i])).map((h) => h.num));
	const transfers = (state.artistTransfers || []).filter((t) => heldNums.has(t.num));
	const offsets = appliedOffsets(state.artistPayouts, state.artistReceivables);
	const payments = appliedReceivablePayments(state.artistPayouts, state.artistReceivables);
	const receivablePayments = (state.artistReceivables || []).flatMap((r) => {
		const amount = receivableOpen(r, roundCents((offsets.get(String(r.id)) || 0) + (payments.get(String(r.id)) || 0)));
		return amount > 0 ? [{
			id: r.id,
			amount
		}] : [];
	});
	const signature = fingerprint(book, state);
	const error = artistSettlementIssues(state).size ? "review" : "";
	return {
		id: settlementId(signature),
		signature,
		balance,
		heldSales,
		transfers: structuredClone(transfers),
		receivablePayments,
		expenses: owedExpenses.rows.map(({ id, amount }) => ({
			id,
			amount
		})),
		royaltyCredit: roundCents(balance.heldShare + stats.owedToArtist),
		error,
		hasWork: !error && (heldSales.length > 0 || balance.otherDebt > 0 || stats.owedToArtist !== 0 || owedExpenses.rows.length > 0)
	};
}

// ../stockroom/src/lib/consignment-fx.js
const positive = (v) => {
	const n = Number(v);
	return Number.isFinite(n) && n > 0 ? n : 0;
};
function consignmentSaleAmounts({ qty, unitPrice, commission, saleCur, bookCur, fxRate }) {
	const book = normalizeCurrencyCode(bookCur, "CAD");
	const cur = normalizeCurrencyCode(saleCur || book, book);
	const units = Number(qty) || 0;
	const price = Number(unitPrice) || 0;
	const keep = 1 - (Number(commission) || 0) / 100;
	const foreignGross = roundCents(units * price);
	const foreignDue = roundCents(foreignGross * keep);
	if (cur === book) return {
		gross: foreignGross,
		due: foreignDue,
		sale: null
	};
	const rate = positive(fxRate);
	if (!rate) return null;
	return {
		gross: roundCents(foreignGross * rate),
		due: roundCents(foreignDue * rate),
		sale: {
			currency: cur,
			unitPrice: price,
			gross: foreignGross,
			due: foreignDue,
			rate
		}
	};
}

// src/app/admin/stockroom/stockistShelf.ts
const stockistKey = (name) => String(name ?? "").trim().toLowerCase();
const httpsOnly$1 = (v) => typeof v === "string" && /^https:\/\/[^\s"'<>]+$/.test(v) ? v : "";
function shelfOf(books, states, key, currency) {
	const out = [];
	for (const book of books) {
		const store = (Array.isArray(states[book.id]?.stores) ? states[book.id].stores : []).find((s) => stockistKey(s?.name) === key);
		const had = Math.floor(Number(store?.outstanding) || 0);
		if (!store || had <= 0) continue;
		out.push({
			bookId: String(book.id),
			title: String(book.title || "Untitled"),
			cover: httpsOnly$1(book.coverUrl),
			had,
			price: Math.max(0, roundCents(Number(book.listPrice) || 0)),
			rate: Math.min(100, Math.max(0, Number(store.rate) || 0)),
			currency: getBookCurrencyCode(book.currency ? book : {
				...book,
				currency
			})
		});
	}
	return out.sort((a, b) => a.title.localeCompare(b.title));
}
function countShelf(shelf, left) {
	const lines = [];
	const totals = /* @__PURE__ */ new Map();
	let copies = 0;
	let unpriced = false;
	for (const t of shelf) {
		const n = Object.hasOwn(left, t.bookId) ? left[t.bookId] : null;
		if (typeof n !== "number" || !Number.isInteger(n) || n < 0 || n > t.had) return null;
		const sold = t.had - n;
		if (!sold) continue;
		copies += sold;
		if (!t.price) unpriced = true;
		const amounts = consignmentSaleAmounts({
			qty: sold,
			unitPrice: t.price,
			commission: t.rate,
			saleCur: t.currency,
			bookCur: t.currency,
			fxRate: 1
		});
		lines.push({
			bookId: t.bookId,
			title: t.title,
			had: t.had,
			sold,
			price: t.price,
			rate: t.rate,
			currency: t.currency,
			sales: amounts.gross,
			due: amounts.due
		});
		const sum = totals.get(t.currency) || {
			currency: t.currency,
			sales: 0,
			keep: 0,
			due: 0
		};
		sum.sales = roundCents(sum.sales + amounts.gross);
		sum.due = roundCents(sum.due + amounts.due);
		sum.keep = roundCents(sum.sales - sum.due);
		totals.set(t.currency, sum);
	}
	return {
		copies,
		lines,
		totals: [...totals.values()],
		unpriced
	};
}

// src/app/admin/stockroom/makerView.ts
const makerKey = (name) => String(name ?? "").normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const list = (v) => Array.isArray(v) ? v : [];
const sharesMoney = (book) => list(book.profitTiers).length > 0;
const isSale = (h) => !h.voided && !h.gratuity && h.qty > 0 && h.price > 0;
const byDay = (rows, until) => rows.filter((r) => String(r.date || "") < until);
const httpsOnly = (v) => typeof v === "string" && /^https:\/\/[^\s"'<>]+$/.test(v) ? v : "";
function makersOf(books) {
	const out = /* @__PURE__ */ new Map();
	for (const book of books) {
		const key = makerKey(book.author);
		if (!key || !sharesMoney(book)) continue;
		const maker = out.get(key) || {
			key,
			name: String(book.author).trim().replace(/\s+/g, " "),
			titles: []
		};
		maker.titles.push(String(book.title || book.id));
		out.set(key, maker);
	}
	return [...out.values()].sort((a, b) => a.name.localeCompare(b.name));
}
const booksOf = (books, key) => books.filter((b) => key && makerKey(b.author) === key && sharesMoney(b));
function makerView(books, states, { today, currency, missing = [] }) {
	const year = Number(today.slice(0, 4));
	const from = `${year}-01-01`;
	const until = `${year + 1}-01-01`;
	const months = Array(12).fill(0);
	const titles = [];
	const owed = /* @__PURE__ */ new Map();
	const paid = [];
	let checking = missing.length > 0;
	for (const raw of books) {
		const book = raw.currency ? raw : {
			...raw,
			currency
		};
		const state = {
			hist: [],
			...states[book.id]
		};
		const code = getBookCurrencyCode(book);
		const hist = list(state.hist);
		const earnedBy = (day) => {
			const earned = calcArtistEarnings(book, { hist: byDay(hist, day) });
			return typeof earned === "object" && earned?.totalArtistEarned || 0;
		};
		let copies = 0;
		for (const h of hist) {
			const day = String(h.date || "");
			if (!isSale(h) || day < from || day >= until) continue;
			copies += Number(h.qty);
			const month = Number(day.slice(5, 7)) - 1;
			if (month >= 0 && month < 12) months[month] += Number(h.qty);
		}
		titles.push({
			title: String(book.title || "Untitled"),
			copies,
			earned: roundCents(earnedBy(until) - earnedBy(from)),
			currency: code,
			cover: httpsOnly(book.coverUrl)
		});
		for (const p of list(state.artistPayouts)) {
			const day = String(p.date || "");
			if (p.voided || day < from || day >= until) continue;
			const balance = p.settlement?.balance;
			const amount = roundCents(Number(balance ? balance.direction === "to-artist" ? balance.amount : 0 : p.amount) || 0);
			if (amount > 0) paid.push({
				date: day,
				amount,
				currency: code
			});
		}
		const plan = planArtistSettlement(book, state);
		if (!plan || plan.error) {
			checking = true;
			continue;
		}
		const amount = plan.balance.direction === "to-artist" ? plan.balance.amount : plan.balance.direction === "to-publisher" ? -plan.balance.amount : 0;
		owed.set(code, roundCents((owed.get(code) || 0) + amount));
	}
	titles.sort((a, b) => b.copies - a.copies || a.title.localeCompare(b.title));
	paid.sort((a, b) => b.date.localeCompare(a.date));
	return {
		year,
		copies: titles.reduce((n, t) => n + t.copies, 0),
		months,
		titles,
		paid,
		checking,
		owed: checking ? [] : [...owed].map(([c, amount]) => ({
			currency: c,
			amount
		}))
	};
}
function stateFromParts(raw) {
	const { parts, present } = assembleParts(raw);
	return present.length ? stitchState(parts) : null;
}

exports.booksOf = booksOf;
exports.countShelf = countShelf;
exports.makerKey = makerKey;
exports.makerView = makerView;
exports.makersOf = makersOf;
exports.shelfOf = shelfOf;
exports.stateFromParts = stateFromParts;
exports.stockistKey = stockistKey;