// The three windows behind the Points page: what a reward costs and gives, the weeks that count double, and the birthday
// treat. All save by themselves with a button; closing keeps what was there.
import { useState } from "react";
import { Cake, CalendarHeart, Mail, Plus, Star, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import { BIRTHDAY_DAYS, BIRTHDAY_VALUES, MOST_BIRTHDAY_VALUE, type BirthdayChoice } from "../../../shared/birthdayTreat";
import { BONUS_TIMES, MAX_BONUS_WEEKS, REWARD_DAY_CHOICES, type BonusWeek, type LoyaltySettings } from "../../../shared/loyalty";
import { emailDefaultsFor, withShopEmailWords } from "../../../shared/shopSells";
import { pressName } from "../../features/site/shopIdentity";
import { compilePreviewHtml, DEFAULT_SETTINGS, PreviewFrame, type NotificationSettings } from "../customerEmail";
import { openEmailNext } from "../emailMoments";
import { MONEY_SIGN } from "../moneySign";
import { plainError } from "../plainError";
import { Dialog, IconButton, PrimaryButton, SecondaryButton, SelectField, TextField, Toggle } from "../riso/components";
import { useShopSells } from "../shopWords";
import { headline, howLong, pts, spendFor } from "./pointsView";

const whole = (text: string) => (/^\d+$/.test(text.trim()) ? Number(text) : NaN);

/** Runs a save for a window's button: busy while it goes, words when it didn't. */
function useSave(onSave: () => Promise<void>) {
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    try { await onSave(); } catch (err) { toast.error(plainError(err, "That didn't save. Your choices are still on screen")); setBusy(false); }
  };
  return { busy, run };
}

export function RewardWindow({ settings, bookings, onSave, onClose }: { settings: LoyaltySettings; bookings: boolean; onSave: (next: LoyaltySettings) => Promise<void>; onClose: () => void }) {
  const [perDollar, setPerDollar] = useState(settings.perDollar);
  const [spend, setSpend] = useState(String(spendFor(settings) || 100));
  const [at, setAt] = useState(String(settings.rewardPoints));
  const [off, setOff] = useState(String(settings.rewardMinor / 100));
  const [days, setDays] = useState(settings.rewardDays);
  const [visit, setVisit] = useState(String(settings.perVisit));
  const [orders, setOrders] = useState(settings.onOrders);
  const spending = perDollar > 0;
  const needs = spending ? whole(spend) * perDollar : whole(at), offMinor = Math.round(Number(off) * 100), visits = whole(visit || "0");
  const needsWrong = needs >= 10 && needs <= 100000 ? "" : spending ? "Type a whole amount, 10 or more" : "Type 10 points or more";
  const offWrong = offMinor >= 100 && offMinor <= 100000 ? "" : `Between ${MONEY_SIGN}1 and ${MONEY_SIGN}1,000`;
  const visitWrong = visits >= 0 && visits <= 1000 ? "" : "Between 0 and 1,000";
  const wrong = !!(needsWrong || offWrong || visitWrong);
  const next: LoyaltySettings = { ...settings, perDollar, perVisit: visits, onOrders: orders, rewardPoints: needs, rewardMinor: offMinor, rewardDays: days };
  const { busy, run } = useSave(() => onSave(next));
  return (
    <Dialog open onClose={onClose} title="The reward" mark={{ icon: <Star size={20} aria-hidden />, tone: "lilac" }}
      footer={<><SecondaryButton onClick={onClose}>Cancel</SecondaryButton><PrimaryButton disabled={busy || wrong} onClick={() => { void run(); }}>{busy ? "Saving…" : "Save"}</PrimaryButton></>}>
      <div className="pp-form">
        <p className="pp-say" aria-live="polite">{wrong ? "Spend some, get some off" : headline(next)}</p>
        <div className="pp-two">
          {spending ? <TextField label={`They spend (${MONEY_SIGN})`} inputMode="numeric" value={spend} error={needsWrong} onChange={(e) => setSpend(e.target.value)} />
            : <TextField label="They reach (points)" inputMode="numeric" value={at} error={needsWrong} onChange={(e) => setAt(e.target.value)} />}
          <TextField label={`They get off (${MONEY_SIGN})`} inputMode="decimal" value={off} error={offWrong} onChange={(e) => setOff(e.target.value)} />
        </div>
        <SelectField label="The reward works for" value={String(days)} onChange={(e) => setDays(Number(e.target.value))}>
          {REWARD_DAY_CHOICES.map((d) => <option key={d} value={d}>{d === 365 ? "A year" : howLong(d)}</option>)}
        </SelectField>
        <details className="pp-more">
          <summary>How points add up</summary>
          <div>
            <SelectField label={`Points for each ${MONEY_SIGN}1`} value={String(perDollar)} onChange={(e) => { const n = Number(e.target.value); if (!n && Number.isFinite(needs)) setAt(String(needs)); setPerDollar(n); }}>
              {[...new Set([0, 1, 2, 3, 5, 10, settings.perDollar])].sort((a, b) => a - b).map((n) => <option key={n} value={n}>{n === 0 ? "None" : pts(n)}</option>)}
            </SelectField>
            {bookings && <TextField label="Extra points for each visit" inputMode="numeric" value={visit} error={visitWrong} onChange={(e) => setVisit(e.target.value)} />}
            {bookings && <Toggle label="Orders earn points too, not only bookings" checked={orders} onChange={setOrders} />}
          </div>
        </details>
        <p className="pp-hint">Points people already have stay as they are.</p>
      </div>
    </Dialog>
  );
}

const plus = (today: string, days: number) => new Date(Date.parse(`${today}T12:00:00Z`) + days * 86400000).toISOString().slice(0, 10);

export function BonusWindow({ settings, today, onSave, onClose }: { settings: LoyaltySettings; today: string; onSave: (next: LoyaltySettings) => Promise<void>; onClose: () => void }) {
  const fresh = (): BonusWeek => ({ from: today, to: plus(today, 6), times: 2 });
  const [weeks, setWeeks] = useState<BonusWeek[]>(() => { const left = settings.bonusWeeks.filter((w) => w.to >= today); return left.length ? left : [fresh()]; });
  const set = (i: number, patch: Partial<BonusWeek>) => setWeeks(weeks.map((w, j) => (j === i ? { ...w, ...patch } : w)));
  const wrongOf = (w: BonusWeek) => (!w.from || !w.to ? "Pick both days" : w.to < w.from ? "Ends before it starts" : Date.parse(w.to) - Date.parse(w.from) > 61 * 86400000 ? "Two months at most" : "");
  const { busy, run } = useSave(() => onSave({ ...settings, bonusWeeks: weeks }));
  return (
    <Dialog open onClose={onClose} title="Bonus weeks" description="Points count double or triple on these days." mark={{ icon: <CalendarHeart size={20} aria-hidden />, tone: "lilac" }}
      footer={<><SecondaryButton onClick={onClose}>Cancel</SecondaryButton><PrimaryButton disabled={busy || weeks.some(wrongOf)} onClick={() => { void run(); }}>{busy ? "Saving…" : "Save"}</PrimaryButton></>}>
      <div className="pp-form">
        {weeks.length > 0 ? <ul className="pp-weeks">{weeks.map((w, i) => (
          <li key={i}>
            <TextField label="From" type="date" value={w.from} onChange={(e) => set(i, { from: e.target.value })} />
            <TextField label="To" type="date" value={w.to} min={w.from} error={wrongOf(w)} onChange={(e) => set(i, { to: e.target.value })} />
            <SelectField label="Points" value={String(w.times)} onChange={(e) => set(i, { times: Number(e.target.value) })}>
              {BONUS_TIMES.map((t) => <option key={t} value={t}>{t === 2 ? "Double" : "Triple"}</option>)}
            </SelectField>
            <IconButton label="Take this week off" tone="danger" onClick={() => setWeeks(weeks.filter((_, j) => j !== i))}><Trash2 size={17} aria-hidden /></IconButton>
          </li>
        ))}</ul> : <p className="pp-hint">No bonus weeks. Every day counts the same.</p>}
        {weeks.length < MAX_BONUS_WEEKS && <div><SecondaryButton onClick={() => setWeeks([...weeks, fresh()])}><Plus size={16} aria-hidden /> Add another week</SecondaryButton></div>}
      </div>
    </Dialog>
  );
}

export function BirthdayWindow({ choice, saved, settings, onSave, onClose }: { choice: BirthdayChoice; saved: any; settings: any; onSave: (next: BirthdayChoice) => Promise<void>; onClose: () => void }) {
  const [draft, setDraft] = useState(choice);
  const usual = (BIRTHDAY_VALUES as readonly number[]).includes(choice.value);
  const [own, setOwn] = useState<string | null>(usual ? null : String(choice.value));
  const sells = useShopSells();
  const amount = own === null ? draft.value : Math.round(Number(own) * 100) / 100;
  const wrong = amount >= 1 && amount <= MOST_BIRTHDAY_VALUE ? "" : `Between ${MONEY_SIGN}1 and ${MONEY_SIGN}${MOST_BIRTHDAY_VALUE}`;
  const next = { ...draft, value: wrong ? draft.value : amount };
  const { busy, run } = useSave(() => onSave(next));
  const defaults = emailDefaultsFor(sells, DEFAULT_SETTINGS);
  const data = withShopEmailWords(sells, { ...defaults, ...saved, brand: { ...DEFAULT_SETTINGS.brand, ...saved?.brand }, birthday_treat: { ...defaults.birthday_treat, ...saved?.birthday_treat, ...next } } as NotificationSettings, DEFAULT_SETTINGS);
  const shopName = String(settings?.communications?.fromName || "").trim() || pressName(settings);
  return (
    <Dialog open onClose={onClose} size="lg" title="A birthday treat" mark={{ icon: <Cake size={20} aria-hidden />, tone: "lilac" }}
      footer={<><SecondaryButton onClick={onClose}>Cancel</SecondaryButton><PrimaryButton disabled={busy || !!wrong} onClick={() => { void run(); }}>{busy ? "Saving…" : "Save"}</PrimaryButton></>}>
      <div className="pp-bd">
        <div className="pp-form">
          <SelectField label="The treat" value={own === null ? String(draft.value) : "own"} onChange={(e) => { if (e.target.value === "own") setOwn(String(draft.value)); else { setOwn(null); setDraft({ ...draft, value: Number(e.target.value) }); } }}>
            {BIRTHDAY_VALUES.map((v) => <option key={v} value={v}>{MONEY_SIGN}{v} off</option>)}
            <option value="own">Another amount</option>
          </SelectField>
          {own !== null && <TextField label={`How much off (${MONEY_SIGN})`} inputMode="decimal" value={own} error={wrong} onChange={(e) => setOwn(e.target.value)} />}
          <SelectField label="Send it" value={draft.send} onChange={(e) => setDraft({ ...draft, send: e.target.value === "day" ? "day" : "week" })}>
            <option value="week">The Monday of their week</option><option value="day">On the day</option>
          </SelectField>
          <SelectField label="Works for" value={String(draft.days)} onChange={(e) => setDraft({ ...draft, days: Number(e.target.value) })}>
            {BIRTHDAY_DAYS.map((d) => <option key={d} value={d}>{d} days</option>)}
          </SelectField>
          <p className="pp-hint">Customers add the day and month in their account, if they like. Never the year. It goes to people who have bought from you before.</p>
        </div>
        <div className="pp-mail">
          <p><Mail size={16} aria-hidden />The email they get</p>
          <div><PreviewFrame html={compilePreviewHtml("birthday_treat", data, null, shopName, defaults, settings?.design?.language === "fr" ? "fr" : "en")} title="Preview of the birthday email" /></div>
          <button type="button" className="pp-link" onClick={() => { openEmailNext("birthday_treat", { label: "Points", hash: "points" }); window.location.hash = "settings/notifications"; }}>Change the words</button>
        </div>
      </div>
    </Dialog>
  );
}
